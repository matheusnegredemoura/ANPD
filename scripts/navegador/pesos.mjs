// Pesos da prova: o simulado de prova completa mostra os pontos (cada item vale 1, edital da ANPD, item 8.11.2) e o
// plano mostra quanto cada disciplina vale na nota, pela estimativa de itens do cargo 3.
import { APP, abrirNavegador, foto, placar, responder, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, fim } = placar();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const erros = [];
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForTimeout(500);

await p.click('[data-acao="ir"][data-vista="questoes"]');
await p.click('[data-acao="set-modo"][data-modo="simulado"]');
await p.click('[data-acao="set-prova"][data-prova="prova"]');
await p.click('[data-acao="set-n"][data-n="30"]');
const aviso = (await p.textContent('#vista-questoes')).replace(/\s+/g, ' ');
conferir('a prova completa explica os pesos', /120 itens e 120 pontos/.test(aviso), (/Numa prova[^.]*\./.exec(aviso) || [''])[0]);
await p.click('[data-acao="comecar"]');
await p.waitForSelector('#sessao:not([hidden])');

// Marca os 12 primeiros (um erro anula um acerto) e entrega o resto em branco
let reais = 0;
for (let i = 0; i < 12; i++) {
  if (await p.locator('#sessao .selo.real').count()) reais++;
  await responder(p, i % 3 ? 'c' : 'e');
  await p.click('[data-acao="proximo"]');
}
// A amostra (itens ímpares, 1 a 23) entra na P2, em que Riscos e Metodologia têm poucos itens reais e a reserva do
// simulado semanal fica com parte deles. Com a saída do que está fora do edital (itens reais de Constitucional, de
// concessões e de inglês entre eles), a amostra do simulado curto passou de 3 para 2 itens reais em 12; no banco de
// 22/12/2026, o sorteio (fixo pelo id) dá 1 em 12
conferir('simulado traz itens reais', reais >= 1, reais + ' de 12');
await p.click('[data-acao="entregar"]');
await p.click('[data-acao="confirmar-entrega"]');
await p.waitForSelector('.placar');
const res = (await p.textContent('#sessao')).replace(/\s+/g, ' ');
// Todo item vale 1 (edital, item 8.11.2): a nota é a líquida e não há linha de nota ponderada
conferir('sem nota ponderada quando todo item vale 1', !/Nota com os pesos da prova/.test(res), res.slice(0, 200));
const m = [null, null, '30'];
const cab = await p.locator('#sessao table.tabela thead').first().textContent();
conferir('tabela por disciplina tem a coluna Pontos', /Pontos/.test(cab || ''), cab);
const linhas = await p.locator('#sessao table.tabela tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent.trim())));
const soma = linhas.reduce((a, l) => a + Number((/de (\d+)/.exec(l[5] || '') || [0, 0])[1]), 0);
conferir('pontos por disciplina somam o total', m && soma === Number(m[2]), soma + ' de ' + (m ? m[2] : '?'));
await p.screenshot({ path: foto('pesos-resultado.png'), fullPage: true });
await p.click('[data-acao="fechar-sessao"]');

await p.click('.aba[data-vista="mais"]');
await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
await p.click('.menu-mais [data-sub="plano"]');
await p.waitForTimeout(200);
const peso = p.locator('.cartao', { hasText: 'Peso por disciplina' }).first();
const tab = await peso.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent.trim())));
conferir('gestão vem primeiro e vale 32,5% da nota (39 de 120 itens, estimativa)', /^Gestão pública/.test(tab[0][0]) && tab[0][1] === '32,5%', tab[0].join(' | '));
// O que está fora do edital não entra mais no painel: a tabela não tem linha de matéria fora
conferir('a tabela não tem matéria fora do edital', !tab.some((l) => /FORA/.test(l[2]) || l[1] === '—'), tab.at(-1).join(' | '));
const total = tab.reduce((a, l) => a + (parseFloat((l[1] || '0').replace(',', '.')) || 0), 0);
conferir('as fatias da nota somam 100%', Math.abs(total - 100) < 0.3, total.toFixed(1));
await peso.screenshot({ path: foto('pesos-plano.png') });

await browser.close();
fim(erros);
