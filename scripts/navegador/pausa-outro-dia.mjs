// Sessão pausada num dia e retomada no outro (a chave da pausa não leva a data): cada resposta conta no dia em que
// foi dada. As de ontem ficam em ontem; a meta de hoje só anda com as de hoje, e o título mostra o total da sessão.
import { APP, abrirNavegador, placar, responder, vigiarErros } from './comum.mjs';
import { montarDados } from '../build.mjs';

const d = montarDados();
const qs = d.questoes.filter((q) => q.l === 'lgpd' && !q.al && q.ap == null && !q.o).slice(0, 8);
const ONTEM = '2026-12-01', HOJE_ISO = '2026-12-02', nOntem = Math.round(Date.UTC(2026, 11, 1) / 864e5);
// Ontem: 3 respondidas (erradas, na lista) e a sessão "Minhas erradas" guardada com 5 por fazer
const itens = Object.fromEntries(qs.map((q, i) => [q.id, i < 3 ? [0, nOntem + 1, 0, 2, nOntem, 0, 0, 0] : [0, nOntem, 0, 1, nOntem - 2, 0, 0, 0]]));
const pausa = { modo: 'treino', titulo: 'Minhas erradas', data: ONTEM, ts: Date.UTC(2026, 11, 1, 22), ids: qs.slice(3).map((q) => q.id), feitas: 3, total: 8 };
const perfil = { criado: '2026-10-05', meta: 30, feitos: {}, pausas: { erradas: pausa }, dias: { [ONTEM]: { r: 3, c: 0, e: 3, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} } } };

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.clock.install({ time: new Date(2026, 11, 2, 10, 0) });
await ctx.addInitScript(([perfil, itens]) => {
  if (location.protocol === 'about:' || window.name === 'semeado') return;
  window.name = 'semeado';
  localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
}, [perfil, itens]);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('.aba');
const dias = () => p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.dias);

await passo('retomar hoje a sessão pausada ontem: as respostas de hoje contam hoje, as de ontem ficam em ontem', async () => {
  await p.click('[data-acao="ir"][data-vista="questoes"]');
  await p.locator('.escolhas [data-acao="treinar-erradas"]').click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const tit = ((await p.textContent('#sessao .tit')) || '').replace(/\s+/g, ' ');
  conferir('a sessão volta de onde parou (item 4 de 8)', /Item 4 de 8/.test(tit), tit);
  conferir('antes de responder, hoje não tem nenhuma resposta', !((await dias())[HOJE_ISO] || {}).r, JSON.stringify((await dias())[HOJE_ISO]));
  for (let i = 0; i < 2; i++) {
    const id = ((await p.textContent('#sessao .item-num')) || '').trim();
    await responder(p, d.questoes.find((q) => q.id === id).g.toLowerCase());
    await p.waitForSelector('#sessao .veredito');
    await p.locator('#sessao [data-acao="proximo"]').click();
  }
  const ds = await dias();
  conferir('hoje: 2 respostas (só as dadas hoje)', (ds[HOJE_ISO] || {}).r === 2 && ds[HOJE_ISO].c === 2, JSON.stringify(ds[HOJE_ISO]));
  conferir('ontem: continua com 3', ds[ONTEM].r === 3 && ds[ONTEM].e === 3, JSON.stringify(ds[ONTEM]));
  conferir('a meta de hoje não foi dada por cumprida com as respostas de ontem', !ds[HOJE_ISO].metaOk);
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
