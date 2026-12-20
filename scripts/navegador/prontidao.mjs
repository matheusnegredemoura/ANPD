// Prontidão medida com itens reais: o Progresso separa o acerto inédito em itens reais e itens do banco, e o botão de
// treino traz só itens reais ainda não respondidos. Com o mesmo acerto, quem viu pouco do banco tem nota menor e faixa
// mais larga, e Hoje diz qual disciplina mais tira pontos.
import { APP, abrirNavegador, foto, placar, responder, vigiarErros } from './comum.mjs';
import { abrirSemeado, banco } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const erros = [];
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForTimeout(500);

const abrirProgresso = async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
  await p.click('.menu-mais [data-sub="progresso"]');
  await p.waitForTimeout(200);
  return p.locator('.cartao', { hasText: 'Prontidão para a prova' }).first();
};

let card = await abrirProgresso();
conferir('cartão de prontidão aparece no Progresso', (await card.count()) === 1);
let txt = (await card.textContent()).replace(/\s+/g, ' ');
conferir('sem respostas, pede itens reais para medir', /faltam 100/.test(txt), txt.slice(0, 160));
conferir('oferece 20 itens reais inéditos', /Treinar 20 itens reais inéditos/.test(txt));

await card.locator('[data-acao="treinar-reais"]').click();
await p.waitForSelector('#sessao:not([hidden])');
const total = Number(/de (\d+)/.exec(await p.textContent('.sessao-topo .tit span'))[1]);
conferir('sessão tem 20 itens', total === 20, String(total));
let reais = 0;
for (let i = 0; i < total; i++) {
  if (await p.locator('#sessao .selo.real').count()) reais++;
  await responder(p, i % 4 ? 'c' : 'e');
  await p.waitForSelector('.veredito');
  await p.click('[data-acao="proximo"]');
}
conferir('todos os itens são reais', reais === total, reais + ' de ' + total);
await p.waitForSelector('.placar');
await p.click('[data-acao="fechar-sessao"]');

card = await abrirProgresso();
txt = (await card.textContent()).replace(/\s+/g, ' ');
conferir('conta as 20 primeiras respostas em itens reais', /Itens reais de prova · 20 primeiras respostas/.test(txt), txt.slice(0, 200));
conferir('faltam 80 para a medida ficar confiável', /faltam 80/.test(txt));
const lista = txt.match(/Itens reais ainda inéditos[^:]*:([^.]*)\./)?.[1] || '';
const pares = [...lista.matchAll(/(\d+) de (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const vistos = pares.reduce((a, [i, n]) => a + n - i, 0);
conferir('inéditos por disciplina descontam os 20 respondidos, da mais perto do fim para a mais folgada', pares.length >= 5 && vistos === 20 && pares.every(([i, n], k) => !k || i / n >= pares[k - 1][0] / pares[k - 1][1]), lista.slice(0, 160));
await card.screenshot({ path: foto('prontidao.png') });

// Mesmo acerto de primeira (80%), coberturas diferentes: 30% do banco de cada disciplina contra 40 itens de cada
const { Q, disc } = banco();
const porD = {};
for (const q of Q) if (!q.al && disc(q)) (porD[disc(q)] ||= []).push(q);
for (const qs of Object.values(porD)) qs.sort((a, b) => !!b.o - !!a.o); // itens reais primeiro
const semear = (frac, fixo) => {
  const its = {};
  for (const qs of Object.values(porD)) qs.slice(0, fixo || Math.ceil(qs.length * frac)).forEach((q, i) => { its[q.id] = [3, 5, 1, i % 5 ? 0 : 1, -2, 0, 0, i % 5 ? 1 : 0]; });
  return its;
};
const nota = async (its) => {
  const r = await abrirSemeado(browser, { hora: 7, itens: its, maisDia: true });
  const t = (await r.p.textContent('#vista-hoje .pront-topo')).replace(/\s+/g, ' ');
  erros.push(...r.erros);
  await r.ctx.close();
  const m = /Prontidão: (-?\d+) de \d+ pontos líquidos \(provavelmente entre (-?\d+) e (-?\d+)\)/.exec(t);
  return { t, n: m && Number(m[1]), larg: m && Number(m[3]) - Number(m[2]) };
};
await passo('com o mesmo acerto, pouca cobertura baixa a nota e alarga a faixa', async () => {
  const amplo = await nota(semear(0.3)), estreito = await nota(semear(0, 40));
  conferir('as duas notas aparecem', amplo.n != null && estreito.n != null, amplo.t.slice(0, 120) + ' | ' + estreito.t.slice(0, 120));
  conferir('nota menor com pouca cobertura', estreito.n < amplo.n - 10, amplo.n + ' contra ' + estreito.n);
  conferir('faixa mais larga com pouca cobertura', estreito.larg > amplo.larg, amplo.larg + ' contra ' + estreito.larg);
  conferir('uma linha com a disciplina que mais tira pontos', /Mais tira pontos: [^,]+, cerca de \d+ dos \d+/.test(estreito.t) && /pouco vista/.test(estreito.t), estreito.t);
});

await browser.close();
fim(erros);
