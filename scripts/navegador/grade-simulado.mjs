// Simulado (12/2026): a tira do topo é só a barra de progresso; "Itens · n de N marcados" abre uma folha com a grade
// numerada (alvos de 44 px ou mais), o estado de cada item e o atual em destaque; tocar num item leva a ele e fecha a folha
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros } from './comum.mjs';

const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
const itemAtual = async () => Number(((await p.locator('#sessao .sessao-topo .tit span').innerText()).match(/Item (\d+)/) || [])[1]);
const marcar = async () => { if (await p.locator('button.alt').count()) await p.locator('button.alt').first().click(); else await p.click('.bolha.c'); };

await passo('a tira é só progresso e o botão diz quantos estão marcados', async () => {
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="simulado"]');
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao:not([hidden])');
  await marcar();
  await p.waitForTimeout(150);
  conferir('sem botões minúsculos na tira', (await p.locator('#sessao .tira button').count()) === 0);
  const t = (await p.textContent('#sessao [data-acao="grade-itens"]')).trim();
  conferir('Itens · 1 de N marcados', /^Itens · 1 de \d+ marcados$/.test(t), t);
});

await passo('a folha mostra a grade com estado, atual e alvos grandes; tocar leva ao item', async () => {
  const antes = await itemAtual();
  await p.click('#sessao [data-acao="grade-itens"]');
  await p.waitForSelector('#folha:not([hidden]) .grade-itens');
  const n = await p.locator('#folha .gi').count();
  conferir('uma célula por item', n >= 10, String(n));
  conferir('o item marcado aparece marcado', (await p.locator('#folha .gi.marcado').count()) === 1);
  const atual = await p.locator('#folha .gi.atual').textContent();
  conferir('o atual em destaque', Number(atual) === antes, atual + ' / ' + antes);
  const caixa = await p.locator('#folha .gi').first().boundingBox();
  conferir('alvo de 44 px ou mais', caixa.height >= 44 && caixa.width >= 44, JSON.stringify(caixa));
  await p.click('#folha .gi[data-i="6"]');
  await p.waitForSelector('#folha', { state: 'hidden' });
  conferir('foi ao item 7 e fechou a folha', (await itemAtual()) === 7, String(await itemAtual()));
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await b.close();
fim(erros);
