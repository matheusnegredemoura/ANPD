// Reserva de simulado (dados/calibragem-simulados.md): a prova inteira de 120 itens sai com exatamente as cotas da
// estimativa por disciplina do edital (LP 11, EP 6, RA 9, DA 10, PD 14; GR 13, MP 18, PP 11, GP 20, DC 8), na ordem do
// caderno (P1 com Português primeiro, depois a P2) e só com itens da reserva, que a dose do dia não usa. O Raio-X
// mostra quantas semanas a reserva garante. A reserva é recalculada aqui pela mesma regra do app (perfil zerado).
import { APP, abrirNavegador, placar, vigiarErros, sairDaSessao } from './comum.mjs';
import { montarDados } from '../build.mjs';
import { itemNoEdital, RE_METODOLOGIA } from '../lib/edital.mjs';

const COTAS = { LP: 11, EP: 6, RA: 9, DA: 10, PD: 14, GR: 13, MP: 18, PP: 11, GP: 20, DC: 8 };
const SIGLAS = Object.keys(COTAS);
const d = montarDados(), QI = new Map(d.questoes.map((q) => [q.id, q]));
const hashTxt = (t) => { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const metEco = (q) => q.tm === 'ec-estatistica' || q.tm === 'ec-avaliacao' || /^mp-/.test(q.tm || '') || RE_METODOLOGIA.test(q.r || '');
// Reserva com o perfil zerado: tudo inédito, 16 domingos de 21/12/2026 à véspera da prova (18/04/2027)
const grupos = new Map();
for (const q of d.questoes) {
  if (!q.ed || q.al || !itemNoEdital(q) || (q.b === 'economia' && !metEco(q))) continue;
  const k = (q.ap != null ? 'ap:' + q.ap : q.id) + '|' + q.ed;
  if (!grupos.has(k)) grupos.set(k, { ed: q.ed, real: !!q.o, h: hashTxt('simulado:' + k), qs: [] });
  grupos.get(k).qs.push(q.id);
}
const RESERVA = new Set();
for (const s of SIGLAS) {
  const gs = [...grupos.values()].filter((g) => g.ed === s).sort((a, b) => a.h - b.h);
  const reais = gs.filter((g) => g.real), aut = gs.filter((g) => !g.real), lista = [];
  while (reais.length || aut.length) { if (reais.length) lista.push(...reais.shift().qs); if (aut.length) lista.push(...aut.shift().qs); }
  lista.slice(0, Math.min(COTAS[s] * 16, Math.floor(lista.length / 2))).forEach((id) => RESERVA.add(id));
}

const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await ctx.clock.install({ time: new Date(2026, 11, 21, 10, 0) });
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('.aba');

async function idsDaSessao(modo) {
  if (await p.locator('#sessao button.alt').count()) await p.locator('#sessao button.alt').first().click(); else await p.click('#sessao .bolha.c');
  await p.waitForTimeout(150);
  await sairDaSessao(p);
  await p.waitForTimeout(300);
  return p.evaluate((modo) => {
    const s = JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}');
    const ps = Object.values((s.perfil && s.perfil.pausas) || {}).filter((x) => x && x.ids && x.modo === modo).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return ps.length ? ps[0].ids : [];
  }, modo);
}

await passo('a prova inteira: cotas da estimativa, ordem do caderno e itens da reserva', async () => {
  await p.click('.aba[data-vista="questoes"]');
  await p.click('#vista-questoes [data-acao="simulado-oficial-120"]');
  await p.waitForSelector('#sessao:not([hidden])');
  const ids = await idsDaSessao('simulado');
  const itens = ids.map((id) => QI.get(id));
  conferir('120 itens, sem repetir', ids.length === 120 && new Set(ids).size === 120, String(ids.length));
  const por = {};
  for (const q of itens) por[q.ed] = (por[q.ed] || 0) + 1;
  conferir('cotas exatas por disciplina do edital', SIGLAS.every((s) => por[s] === COTAS[s]), JSON.stringify(por));
  const seq = itens.map((q) => SIGLAS.indexOf(q.ed));
  conferir('na ordem da prova: P1 (Português primeiro) e depois P2', seq.every((x, i) => !i || x >= seq[i - 1]) && itens[0].ed === 'LP' && itens[119].ed === 'DC', itens.map((q) => q.ed).join(','));
  const fora = ids.filter((id) => !RESERVA.has(id));
  conferir('todos os itens da reserva de simulado', !fora.length, fora.join(','));
  conferir('com itens reais e autorais', itens.some((q) => q.o) && itens.some((q) => !q.o));
});

await passo('a dose do dia não usa a reserva', async () => {
  await p.click('.aba[data-vista="hoje"]');
  await p.click('#vista-hoje [data-acao="dose"]');
  await p.waitForSelector('#folha:not([hidden]) [data-acao="dose-comecar"], #sessao:not([hidden]) .item-num');
  if (await p.locator('#folha:not([hidden]) [data-acao="dose-comecar"]').count()) await p.click('[data-acao="dose-comecar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const ids = await idsDaSessao('treino');
  conferir('a dose tem itens', ids.length >= 5, String(ids.length));
  const na = ids.filter((id) => RESERVA.has(id));
  conferir('nenhum item da reserva', !na.length, na.join(','));
});

await passo('o Raio-X mostra as semanas garantidas', async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
  await p.click('#vista-mais .menu-mais [data-acao="mais"][data-sub="raiox"]');
  const t = await p.locator('#vista-mais .reserva-sim').first().textContent();
  conferir('linha da reserva', /Reserva de simulado: 16 semanas garantidas por disciplina/.test(t), t);
});

conferir('sem erros de página', !erros.length, erros.join(' | '));
await b.close();
fim();
