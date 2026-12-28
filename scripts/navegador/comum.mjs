// Apoio aos testes de navegador (npm run test:navegador).
//
// Os testes abrem dist/index.html num Chromium de verdade e clicam no app como uma pessoa faria. Eles não fazem
// parte de npm test porque precisam do pacote playwright, que o projeto não instala: rode antes
// `npm install --no-save playwright` (e `npx playwright install chromium`, se não houver um Chromium na máquina).
//
// Variáveis de ambiente:
//   CHROMIUM  caminho do executável do Chromium (sem ela, usa o do Playwright)
//   APP       endereço do app (padrão: dist/index.html deste repositório; aceita outro arquivo, para comparar versões)
//   FOTOS     pasta das capturas de tela (padrão: pasta temporária do sistema)
import { mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const APP = process.env.APP || pathToFileURL(join(RAIZ, 'dist', 'index.html')).href;
export const FOTOS = process.env.FOTOS || join(tmpdir(), 'painel-anpd-fotos');
mkdirSync(FOTOS, { recursive: true });
export const foto = (nome) => join(FOTOS, nome);

export async function abrirNavegador() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    console.error('Falta o pacote playwright. Rode: npm install --no-save playwright');
    process.exit(2);
  }
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  // "Explorar" (a semana, o atraso, a Jornada e o resto de Hoje; antes "Mais do dia") fica recolhido no celular. Os testes que clicam
  // nesses cartões abrem com ele aberto, como quem já o abriu uma vez; os testes da tela de Hoje enxuta (dose.mjs,
  // padrao.mjs) gravam maisDia: false, e o que o teste grava prevalece. O mesmo vale para o "Personalizar" de Questões
  // (qPers), o "Mais opções" dele (qGrupos com '_opcoes') e os capítulos da lei seca (lCaps, todos abertos): os testes que
  // montam sessão ou abrem artigo os encontram abertos; questoes.mjs e lei-capitulos.mjs conferem o recolhido. A leitura é que leva o padrão, sem gravar
  // nada: no file://, script de início que grava no armazenamento faz o Chromium às vezes abrir o documento seguinte
  // com o armazenamento vazio (ver fria.mjs), e os testes que recarregam a página perdiam o estado
  const novoContexto = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const ctx = await novoContexto(...args);
    await ctx.addInitScript(() => {
      const ler = Storage.prototype.getItem;
      Storage.prototype.getItem = function (k) {
        const v = ler.call(this, k);
        if (k !== 'painel-anpd-ui' || this !== window.localStorage) return v;
        try { const u = JSON.parse(v || '{}') || {}; if (u.maisDia === undefined) u.maisDia = true; if (u.qPers === undefined) u.qPers = true; if (u.qGrupos === undefined) u.qGrupos = ['_opcoes']; if (u.lCaps === undefined) u.lCaps = { todas: true }; return JSON.stringify(u); } catch (e) { return v; }
      };
    });
    // A folha do roteiro (aberta por abrirRoteiro) é modal: um clique fora dela, numa aba ou num cartão de Hoje, primeiro
    // a fecha, como a pessoa faria. Cliques no próprio roteiro seguem direto
    const novaPagina = ctx.newPage.bind(ctx);
    ctx.newPage = async (...a) => { const p = await novaPagina(...a); soltarRoteiroAoClicar(p); esperarTextosAoAbrir(p); return p; };
    return ctx;
  };
  return browser;
}
// Abertura rápida: o app desenha a primeira tela só com o núcleo dos dados e lê os textos (enunciados, artigos, aulas)
// logo depois; até lá, os toques ficam guardados (src/js/01-dados.js). Os testes abrem a página e já saem clicando com
// prazos curtos: aqui, abrir ou recarregar só termina com os textos no lugar (data-textos="ok" no <html>). O intervalo
// entre a primeira tela e os textos é conferido por abertura.mjs, que abre com gotoSemEsperar.
function esperarTextosAoAbrir(p) {
  const pronto = () => p.waitForFunction(() => document.documentElement.dataset.textos === 'ok', null, { timeout: 60000 }).catch(() => {});
  p.gotoSemEsperar = p.goto.bind(p);
  for (const m of ['goto', 'reload', 'goBack']) {
    const orig = p[m].bind(p);
    p[m] = async (...a) => { const r = await orig(...a); if (p.url() !== 'about:blank') await pronto(); return r; };
  }
}
const NO_ROTEIRO = /roteiro|descartar-pausa|#folha|fechar-folha|\.passo|iniciar-dia|iniciar-revisao|intercaladas|st-lei|st-aula|recuperar|ler-dia|dia-curto|disc-dia|aula-folha|trilha-sessao|metodo/;
async function soltarRoteiro(page, sel) {
  if (NO_ROTEIRO.test(String(sel || ''))) return;
  if (await page.locator('#folha:not([hidden]) .roteiro').count()) await page.locator('#folha [data-acao="fechar-folha"]').click();
}
function soltarRoteiroAoClicar(p) {
  for (const m of ['click', 'tap']) {
    const orig = p[m].bind(p);
    p[m] = async (sel, ...r) => { await soltarRoteiro(p, sel); return orig(sel, ...r); };
  }
  const L = Object.getPrototypeOf(p.locator('body'));
  if (L.__soltaRoteiro) return;
  L.__soltaRoteiro = true;
  for (const m of ['click', 'tap']) {
    const orig = L[m];
    L[m] = async function (...r) { await soltarRoteiro(this.page(), this._selector); return orig.apply(this, r); };
  }
}

// Só os dias de questões do plano têm sessão de blocos e leitura do dia: domingo é livre, e dia de revisão ou de
// simulado não tem leitura. Os testes que dependem delas abrem o app no próximo dia de questões do plano (hoje, se for
// um), à mesma hora; o relógio instalado continua correndo normalmente a partir dali.
const isoLocal = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export async function diaDeEstudo(ctx) {
  const d = new Date(), hoje = isoLocal(d);
  const plano = JSON.parse(readFileSync(join(RAIZ, 'dados', 'cronograma.json'), 'utf8'));
  const prox = plano.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((x) => x.modo === 'treino' && x.data >= hoje).map((x) => x.data).sort()[0];
  if (!prox || prox === hoje) return;
  const [y, m, dd] = prox.split('-').map(Number);
  d.setFullYear(y, m - 1, dd);
  await ctx.clock.install({ time: d });
}

// Erros de página e de console do próprio app. Falha ao baixar recurso externo (sem rede) não conta: o app usa a fonte
// do sistema e funciona sem nada de fora.
export function vigiarErros(p, erros) {
  p.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (/^https?:/.test(m.location().url || '') || /Failed to load resource/.test(m.text())) return;
    erros.push('console: ' + m.text());
  });
}

// Placar: conferir(nome, ok, extra) para verificações simples, passo(nome, fn) para um roteiro que pode lançar.
export function placar() {
  const pl = { falhas: 0 };
  pl.conferir = (nome, ok, extra) => {
    if (!ok) pl.falhas++;
    console.log((ok ? 'ok    ' : 'FALHA ') + nome + (extra ? ' :: ' + extra : ''));
  };
  pl.passo = async (nome, fn) => {
    try {
      await fn();
      console.log('ok    ' + nome);
    } catch (e) {
      pl.falhas++;
      console.log('FALHA ' + nome + ' :: ' + e.message.split('\n').slice(0, 3).join(' | '));
    }
  };
  pl.fim = (erros = []) => {
    if (erros.length) {
      pl.falhas++;
      console.log('FALHA erros de página:\n  ' + erros.join('\n  '));
    }
    console.log(pl.falhas ? pl.falhas + ' falha(s)' : 'tudo certo');
    process.exit(pl.falhas ? 1 : 0);
  };
  return pl;
}

// Responde o item da tela: na múltipla escolha, a primeira alternativa; no certo/errado, a bolha pedida.
export async function responder(p, bolha = 'c') {
  if (await p.locator('button.alt').count()) await p.locator('button.alt').first().click();
  else await p.click('.bolha.' + bolha);
}

// Matéria nova: a dose abre pela aula. Lê até o fim e segue para as questões (seguir: como tocar no botão)
export async function lerAula(p, seguir = (sel) => p.click(sel)) {
  await p.waitForSelector('#folha:not([hidden]) .licao');
  const avancar = p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible');
  for (let i = 0; i < 30 && (await avancar.count()); i++) await avancar.last().click();
  await seguir('#folha .fim-etapa .seguir');
}
// Começa a dose por Hoje e chega às questões, com ou sem aula antes
export async function abrirDoseNasQuestoes(p) {
  await p.click('#vista-hoje [data-acao="dose"]');
  await p.waitForSelector('#folha:not([hidden]) .licao, #sessao:not([hidden]) .item-num');
  if (await p.locator('#sessao').isHidden()) await lerAula(p);
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
}

export async function sairDaSessao(p) {
  // Sessão que já chegou ao resultado fecha pelo botão do resultado
  if (await p.locator('#sessao [data-acao="fechar-sessao"]').count()) return p.click('#sessao [data-acao="fechar-sessao"]');
  await p.click('[data-acao="sair-sessao"]');
  if (await p.locator('[data-acao="confirmar-saida"]').count()) await p.click('[data-acao="confirmar-saida"]');
}

// O roteiro de hoje abre numa folha por cima de Hoje ("Ver roteiro" no destaque). Abre a folha, se ainda não estiver
// aberta, e espera o roteiro nela. Um botão do roteiro fecha a folha antes da ação: para olhar o roteiro de novo,
// chame de novo.
export async function abrirRoteiro(p) {
  if (await p.locator('#folha:not([hidden]) .roteiro').count()) return;
  await p.click('#vista-hoje [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) .roteiro');
}
export async function fecharRoteiro(p) {
  if (await p.locator('#folha:not([hidden]) .roteiro').count()) await p.click('#folha [data-acao="fechar-folha"]');
}
