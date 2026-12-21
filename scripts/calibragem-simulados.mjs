// Números de dados/calibragem-simulados.md: oferta, consumo diário e demanda do simulado semanal por disciplina do edital.
// Uso: node scripts/calibragem-simulados.mjs <pasta com itens0..3.json e perfil.json de um backup da conta> [AAAA-MM-DD]
// Imprime só números agregados.
import { montarDados } from './build.mjs';
import { DISCIPLINAS_EDITAL, questaoDoItem, itemNoEdital, RE_METODOLOGIA } from './lib/edital.mjs';
import { readFileSync } from 'node:fs';
const U = (process.argv[2] || '.').replace(/\/?$/, '/');
const itens = {}; for (const f of ['itens0', 'itens1', 'itens2', 'itens3']) Object.assign(itens, JSON.parse(readFileSync(U + f + '.json', 'utf8')).dados.q);
const perfil = JSON.parse(readFileSync(U + 'perfil.json', 'utf8')).dados;
const d = montarDados();
const metEco = (q) => q.tm === 'ec-estatistica' || q.tm === 'ec-avaliacao' || /^mp-/.test(q.tm || '') || RE_METODOLOGIA.test(q.r || '');
const noSim = (q) => itemNoEdital(q) && (q.b !== 'economia' || metEco(q));
const elig = d.questoes.filter((q) => q.ed && noSim(q) && !q.al && /^[CE]$/.test(q.g));
const visto = (q) => itens[q.id] && itens[q.id][0] >= 0;
const COTA = { LP: 11, EP: 6, RA: 9, DA: 10, PD: 14, GR: 13, MP: 18, PP: 11, GP: 20, DC: 8 };
const MAX = { LP: 15, EP: 10, RA: 10, DA: 12, PD: 18, GR: 14, MP: 25, PP: 14, GP: 28, DC: 14 };
const HOJE = process.argv[3] || new Date().toISOString().slice(0, 10), PROVA = '2027-04-18';
const dias = JSON.parse(readFileSync(new URL('../dados/cronograma.json', import.meta.url), 'utf8')).fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((x) => x.data >= HOJE && x.data < PROVA);
const sim = dias.filter((x) => x.modo === 'simulado'), est = dias.filter((x) => x.modo !== 'simulado');
// mistura do plano: peso n por bloco, repartido pela distribuição das disciplinas do edital nos itens do bloco
const porBloco = {}; for (const q of elig) { (porBloco[q.b] ||= {})[q.ed] = (porBloco[q.b][q.ed] || 0) + 1; }
const mix = {}; let tot = 0;
for (const x of est) for (const b of x.blocos || []) { const w = (x.n || 0) / x.blocos.length, dist = porBloco[b]; if (!dist) continue; const s = Object.values(dist).reduce((a, c) => a + c, 0); for (const [e, c] of Object.entries(dist)) { mix[e] = (mix[e] || 0) + w * c / s; } tot += w; }
// ritmo de inéditos: dias com resposta
const L = Object.values(perfil.dias || {}).filter((x) => x.r > 0); const R = L.reduce((a, x) => a + x.r, 0), NI = L.reduce((a, x) => a + (x.ni || 0), 0);
const fracNovo = NI / R;
const ev = d.editalVertical;
const linhas = [];
for (const D of DISCIPLINAS_EDITAL) {
  const e = D.id, qs = elig.filter((q) => q.ed === e);
  const mapa = new Set(); for (const it of ev.itens.filter((i) => i.disc === e)) for (const q of d.questoes) if (itemNoEdital(q) && questaoDoItem(it, q)) mapa.add(q.id);
  const vis = qs.filter(visto).length, ined = qs.length - vis, reais = qs.filter((q) => q.o).length, reaisIn = qs.filter((q) => q.o && !visto(q)).length;
  const share = (mix[e] || 0) / tot;
  const cons = Math.round(68 * est.length * share), consR = Math.round(68 * fracNovo * est.length * share);
  linhas.push({ e, parte: D.parte, cota: COTA[e], max: MAX[e], dem: COTA[e] * sim.length, demMax: MAX[e] * sim.length, mapa: mapa.size, tot: qs.length, reais, aut: qs.length - reais, vis, ined, reaisIn, share, cons, consR });
}
console.log(JSON.stringify({ semanas: sim.length, diasEstudo: est.length, R, NI, dias: L.length, fracNovo, linhas }, null, 1));
