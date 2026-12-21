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
  // "Mais do dia" (o roteiro, a semana, a Jornada e o resto de Hoje) fica recolhido no celular. Os testes que clicam
  // nesses cartões abrem com ele aberto, como quem já o abriu uma vez; os testes da tela de Hoje enxuta (dose.mjs,
  // padrao.mjs) gravam maisDia: false, e o que o teste grava prevalece. A leitura é que leva o padrão, sem gravar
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
        try { const u = JSON.parse(v || '{}') || {}; if (u.maisDia === undefined) u.maisDia = true; return JSON.stringify(u); } catch (e) { return v; }
      };
    });
    return ctx;
  };
  return browser;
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

export async function sairDaSessao(p) {
  // Sessão que já chegou ao resultado fecha pelo botão do resultado
  if (await p.locator('#sessao [data-acao="fechar-sessao"]').count()) return p.click('#sessao [data-acao="fechar-sessao"]');
  await p.click('[data-acao="sair-sessao"]');
  if (await p.locator('[data-acao="confirmar-saida"]').count()) await p.click('[data-acao="confirmar-saida"]');
}
