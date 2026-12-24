// Teste da base (24/12/2026): com 100 ou mais revisões de Proteção de Dados vencidas, o roteiro traz um teste de 30 no
// lugar da revisão. Com 85% ou mais, as antigas passam a no máximo 2 por dia; abaixo disso, voltam os blocos com erro.
import { abrirNavegador, placar, abrirRoteiro } from './comum.mjs';
import { abrirSemeado, banco, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const { Q, QI } = banco(), itens = {}, todosErros = [];
const pd = Q.filter((q) => q.ed === 'PD' && !q.al && q.ap == null);
for (let i = 0, k = Math.floor(pd.length / 200); i < 200; i++) itens[pd[i * k].id] = [1, -5, 1, 0, -40, 0, 0, 1];
const outras = Q.filter((q) => q.ed === 'MP' && !q.al && q.ap == null).slice(0, 5);
for (const q of outras) itens[q.id] = [1, -5, 1, 0, -9, 0, 0, 1];

async function fazer(errar) {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, itens, perfilExtra: { feitos: { 'dose:{hoje}': 1 } } });
  await abrirRoteiro(p);
  conferir('o roteiro traz o teste no lugar da revisão', (await p.locator('.roteiro [data-acao="teste-base"]').count()) === 1 && (await p.locator('.roteiro [data-acao="iniciar-revisao"]').count()) === 0);
  await p.click('.roteiro [data-acao="teste-base"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim(), blocos = new Set();
  conferir('30 questões', /de 30\b/.test(cab), cab);
  for (let i = 0; i < 30; i++) {
    const id = await responderItem(p, !errar(i));
    blocos.add(QI.get(id).b);
    if (QI.get(id).ed !== 'PD') conferir('só Proteção de Dados', false, id);
    await p.click('#sessao [data-acao="proximo"]');
  }
  conferir('espalhadas por 10 blocos ou mais', blocos.size >= 10, [...blocos].join(','));
  const feitos = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos).filter((k) => k.startsWith('base-pd')));
  await p.click('#sessao [data-acao="fechar-sessao"]');
  // No dia seguinte: a fila da revisão
  const lista = (await p.evaluate(() => localStorage.getItem('painel-anpd-v3')));
  todosErros.push(...erros);
  await ctx.close();
  return { feitos, estado: JSON.parse(lista) };
}
// Reabre com o estado de depois do teste, no dia seguinte, e conta a revisão oferecida
async function filaAmanha(estado) {
  const h = Math.max(...Object.values(estado.itens).map((r) => r[4])), rel = {};
  for (const [id, r] of Object.entries(estado.itens)) rel[id] = [r[0], r[1] - h - 1, r[2], r[3], r[4] - h - 1, r[5], r[6], r[7]];
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, itens: rel, diasAFrente: 1, perfilExtra: { feitos: Object.assign({ 'dose:{hoje}': 1 }, estado.perfil.feitos) } });
  await p.click('.aba[data-vista="questoes"]');
  await p.locator('#vista-questoes [data-acao="iniciar-revisao"]').first().click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const n = Number(/de (\d+)/.exec(await p.textContent('#sessao .sessao-topo .tit span'))[1]);
  todosErros.push(...erros);
  await ctx.close();
  return n;
}

await passo('tudo certo: a base antiga passa a 2 por dia', async () => {
  const { feitos, estado } = await fazer(() => false);
  conferir('resultado gravado como ok', feitos.length === 1 && /:ok$/.test(feitos[0]), feitos.join(' '));
  const n = await filaAmanha(estado);
  // 5 de Metodologia, mais 2 de Proteção de Dados
  conferir('amanhã: 5 de Metodologia e 2 da base', n === 7, String(n));
});

await passo('metade errada: os blocos com erro continuam na revisão', async () => {
  const { feitos, estado } = await fazer((i) => i % 2 === 0);
  conferir('grava os blocos a rever', feitos.length === 1 && !/:ok$/.test(feitos[0]) && feitos[0].split(':')[2].split(',').length >= 5, feitos.join(' '));
  const n = await filaAmanha(estado);
  conferir('amanhã: a sessão de revisão vem cheia', n === 15 || n === 20, String(n));
});

conferir('sem erro de página', !todosErros.length, todosErros.join(' | '));
await browser.close();
fim(todosErros);
