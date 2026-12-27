// Fluxo guiado do dia (12/2026): um botão em Hoje ("Estudar agora") e, no fim de cada etapa, "Seguir" para a próxima da
// fila, direto. Confere a ordem da fila (dose → questões do tema → um artigo crônico → resto do roteiro → dia completo; à noite, a dose mínima), conta os
// toques fora das respostas (1 para começar e 1 por transição) e que "Parar por hoje" e a saída no meio não perdem nada.
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado, responderItem } from './semente.mjs';
import { montarDados } from '../build.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// Dois artigos crônicos (3 erros cada): um por dia entra na fila, depois das questões do tema
const A = 'rv-o16'; // LGPD, art. 2º
const F = 'lgpd2-3-02'; // LGPD, art. 3º
const itens = { [A]: [0, 0, 0, 4, -1, 0, 0, 0], [F]: [0, 0, 0, 3, -1, 0, 0, 0] };
// A fila é a de um dia de questões: no simulado do domingo não há veredito a cada item. Vale o próximo dia assim do plano
const DIAS = montarDados().cronograma.fases.flatMap((f) => f.semanas.flatMap((x) => x.dias));
const treino = DIAS.find((d) => d.data >= iso(0) && d.modo === 'treino'), simulado = DIAS.find((d) => d.data >= iso(0) && d.modo === 'simulado');
const ate = (d) => (d ? Math.round((Date.parse(d.data) - Date.parse(iso(0))) / 864e5) : 0);
const N = ate(treino);
const base = { criado: iso(N - 1) };
const destaque = async (p) => (await p.textContent('#vista-hoje .cartao.hero .dose')).replace(/\s+/g, ' ').trim();
// Responde a sessão aberta até o fim (as respostas e o "próximo" não contam como toque de navegação)
async function responderTudo(p) {
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  for (let i = 0; i < 80; i++) {
    if (await p.locator('#sessao .fim-etapa, #sessao .dia-completo-nota').count()) return;
    await responderItem(p, true);
    await p.click('#sessao [data-acao="proximo"]');
  }
}

// Da primeira sessão da dose até o fim da terceira etapa: segue para a aula, lê até o fim e segue para a fixação
async function restoDaDose(p, seguir) {
  await responderTudo(p);
  await seguir('#sessao .fim-etapa .seguir');
  await p.waitForSelector('#folha:not([hidden]) .licao');
  for (let i = 0; i < 30 && (await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').count()); i++) await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').last().click();
  await seguir('#folha .fim-etapa .seguir');
  await responderTudo(p);
}

await passo('a fila do dia: dose primeiro, depois as questões do tema, depois um artigo crônico; 1 toque para começar e 1 por transição', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { diasAFrente: N, hora: 8, itens, perfilExtra: base });
  let toques = 0;
  const tocar = async (sel) => { toques++; await p.click(sel); };
  const d1 = await destaque(p);
  conferir('um botão só no destaque: Estudar agora', (await p.locator('#vista-hoje .cartao.hero .btn.primario').count()) === 1 && (await p.textContent('#vista-hoje .cartao.hero .btn.primario')).trim() === 'Estudar agora', d1);
  conferir('o quê e o tempo embaixo: a dose', /Dose da manhã · 20 min/.test(d1), d1);
  conferir('o roteiro fica como link', (await p.locator('#vista-hoje .cartao.hero .linkish[data-acao="abrir-roteiro-hoje"]').count()) === 1);

  await tocar('#vista-hoje .cartao.hero .estudar');
  await restoDaDose(p, tocar);
  const seg0 = (await p.textContent('#sessao .fim-etapa .seguir')).trim();
  conferir('fim da dose: Seguir para a matéria do dia, e não para o erro antigo', /^Seguir: .+ · ~\d+ min$/.test(seg0) && !/Ler o art|Revisão/.test(seg0), seg0);
  await tocar('#sessao .fim-etapa .seguir');
  await p.waitForTimeout(300);
  await responderTudo(p);
  const seg1 = (await p.textContent('#sessao .fim-etapa .seguir')).trim();
  conferir('fim do tema: Seguir para um artigo crônico, 2 min', /^Seguir: Ler o art\. \dº da LGPD · ~2 min$/.test(seg1), seg1);
  conferir('Parar por hoje ao lado', (await p.locator('#sessao .fim-etapa [data-acao="fechar-sessao"]').textContent()).trim() === 'Parar por hoje');

  await tocar('#sessao .fim-etapa .seguir');
  await p.waitForSelector('#folha:not([hidden]) .fim-etapa .seguir');
  conferir('a sessão fechou e a leitura abriu direto', await p.locator('#sessao').isHidden() && (await p.locator('#folha .texto-lei').count()) === 1);
  const seg2 = (await p.textContent('#folha .fim-etapa .seguir')).trim();
  conferir('na leitura: Li, seguir para o roteiro, sem o segundo crônico', /^Li, seguir: .+ · ~\d+ min$/.test(seg2) && !/Ler o art/.test(seg2), seg2);

  await tocar('#folha .fim-etapa .seguir');
  await p.waitForTimeout(300);
  const abriu = (await p.locator('#sessao:not([hidden])').count()) + (await p.locator('#folha:not([hidden])').count()) + (await p.evaluate(() => document.querySelector('.aba.ativa, .aba[aria-current]')?.dataset.vista !== 'hoje' ? 1 : 0));
  conferir('o passo do roteiro abriu direto', abriu >= 1);
  conferir('6 toques: 1 para começar e 1 por transição (questões → aula → fixação → tema → artigo → roteiro)', toques === 6, String(toques));
  const feitos = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos);
  conferir('a dose ficou marcada', Object.keys(feitos).some((k) => k.startsWith('dose:')));
  conferir('sem erros na página', !erros.length, erros.join(' | '));
  await ctx.close();
});

// 27/12/2026: no domingo o passo dizia "Questões do tema · ~88 min"
if (simulado) await passo('no dia do simulado, o passo se chama simulado', async () => {
  const n = ate(simulado);
  const { ctx, p } = await abrirSemeado(browser, { diasAFrente: n, hora: 8, perfilExtra: { criado: iso(n - 1) } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  const t = (await p.textContent('#folha')).replace(/\s+/g, ' ');
  conferir('Simulado do dia, com o total de itens', /Simulado do dia/.test(t) && t.includes(simulado.n + ' itens') && !/Questões do tema/.test(t), t.slice(0, 200));
  await ctx.close();
});
await passo('Parar por hoje: volta a Hoje sem perder nada, e o botão aponta a próxima', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { diasAFrente: N, hora: 8, itens, perfilExtra: base });
  await p.click('#vista-hoje .cartao.hero .estudar');
  await restoDaDose(p, (sel) => p.click(sel));
  await p.click('#sessao .fim-etapa [data-acao="fechar-sessao"]');
  await p.waitForTimeout(300);
  conferir('a sessão fechou', await p.locator('#sessao').isHidden());
  const d = await destaque(p);
  conferir('Hoje: Estudar agora aponta a matéria do dia, com a dose feita', !/Ler o art|Revisão/.test(d) && /Dose feita/.test(d), d);
  // Sai no meio de um passo: sem confirmação, a sessão fica guardada e o destaque diz Continuar
  await p.click('#vista-hoje .cartao.hero .estudar');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  await responderItem(p, true);
  await p.click('#sessao [data-acao="proximo"]');
  await p.click('#sessao [data-acao="sair-sessao"]');
  await p.waitForTimeout(300);
  conferir('saiu sem tela de confirmação', await p.locator('#sessao').isHidden());
  const d2 = await destaque(p);
  conferir('o passo guardado aparece como Continuar', /Continuar · faltam/.test(d2), d2);
  conferir('sem erros na página', !erros.length, erros.join(' | '));
  await ctx.close();
});

await passo('à noite, sem a dose: a fila começa pela dose mínima, e a dose inteira fica como link', async () => {
  const { ctx, p } = await abrirSemeado(browser, { diasAFrente: N, hora: 20, itens, perfilExtra: base });
  const d = await destaque(p);
  conferir('Estudar agora → dose mínima, 5 min', (await p.locator('#vista-hoje .cartao.hero .estudar[data-acao="dose-minima"]').count()) === 1 && /Dose mínima · 5 min/.test(d), d);
  conferir('link para a dose inteira', (await p.locator('#vista-hoje .cartao.hero .linkish[data-acao="dose"]').count()) === 1);
  await ctx.close();
});

await passo('tudo feito: dia completo, sem botão de estudar', async () => {
  const hojeDia = { r: 15, c: 12, e: 3, b: 0, xp: 0, k: 0, nc: 0, a: ['x:1', 'x:2', 'x:3'], t: { d: 400 } };
  const { ctx, p } = await abrirSemeado(browser, { diasAFrente: N, hora: 10, perfilExtra: { criado: iso(N - 1), feitos: { 'dose:{hoje}': 1, '{hoje}': 1, 'r:{hoje}': 1, 'aula:{hoje}': 1, 't:{hoje}': 1, 'i:{hoje}': 1 }, dias: { hoje: hojeDia } } });
  const d = await destaque(p);
  const faltam = await p.evaluate(() => document.querySelector('.ver-roteiro')?.textContent || '');
  const m = /(\d+) de (\d+)/.exec(faltam);
  if (m && m[1] === m[2]) {
    conferir('Dia completo. Descanse.', /Dia completo\. Descanse\./.test(d) && (await p.locator('#vista-hoje .cartao.hero .estudar').count()) === 0, d);
  } else {
    conferir('com passo pendente, o botão aponta o passo', (await p.locator('#vista-hoje .cartao.hero .estudar').count()) === 1, d + ' · ' + faltam);
  }
  await ctx.close();
});

await passo('o simulado continua pedindo confirmação para sair (relógio de prova e opção de descartar)', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { diasAFrente: N, hora: 10, perfilExtra: base });
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="simulado"]');
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  await p.locator('#sessao .bolha.c, #sessao button.alt').first().click();
  await p.click('#sessao [data-acao="sair-sessao"]');
  await p.waitForSelector('#sessao [data-acao="confirmar-saida"]');
  conferir('confirmação com Sair e Descartar o simulado', (await p.locator('#sessao [data-acao="sair-descartar"]').count()) === 1);
  await p.click('#sessao [data-acao="confirmar-saida"]');
  await p.waitForTimeout(200);
  conferir('saiu', await p.locator('#sessao').isHidden());
  conferir('sem erros na página', !erros.length, erros.join(' | '));
  await ctx.close();
});

await browser.close();
fim();
