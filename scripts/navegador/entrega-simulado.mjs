// Entrega de simulado grande (auditoria de 12/2026): a correção registra cada item sem varrer o histórico inteiro a
// cada acerto, e a cópia do navegador é gravada uma vez só, pelo botão ou pelo relógio. O resultado não muda: placar
// conferido contra o gabarito, e as marcas de ponto seguem a regra de pontos() (acerto só marca ponto que já existe:
// um item crônico, ou dois itens com erro).
import { APP, abrirNavegador, placar, vigiarErros } from './comum.mjs';
import { montarDados } from '../build.mjs';

const d = montarDados();
const HOJE = Math.round(Date.UTC(2026, 11, 27) / 864e5);
// Artigos da LGPD com quatro ou mais itens certo/errado sem texto de apoio: um para cada situação de ponto
const porArt = new Map();
for (const q of d.questoes) if (q.l === 'lgpd' && q.art && !q.al && q.ap == null) (porArt.get(q.art) || porArt.set(q.art, []).get(q.art)).push(q);
const arts = [...porArt].filter(([, g]) => g.length >= 4).slice(0, 4);
const [[kDois, gDois], [kUm, gUm], [kCron, gCron], [kErro, gErro]] = arts;
const errado = (n) => [0, HOJE - 1, 0, n, HOJE - 3, 0, 0, 0];
const itens = {
  [gDois[0].id]: errado(1), [gDois[1].id]: errado(1), // dois itens com erro: o ponto existe
  [gUm[0].id]: errado(1), // um item com um erro: ainda não é ponto
  [gCron[0].id]: errado(3), // um item crônico: o ponto existe
};
// O simulado: um item de cada artigo acima e mais itens até 300, todos certo/errado
const alvo = [gDois[2], gUm[2], gCron[2], gErro[2]];
const usados = new Set(Object.keys(itens).concat(alvo.map((q) => q.id)));
const resto = d.questoes.filter((q) => !q.al && !usados.has(q.id) && !arts.some(([k]) => q.l === 'lgpd' && q.art === k)).slice(0, 296);
const prova = alvo.concat(resto), ids = prova.map((q) => q.id);
const oposto = (g) => (g === 'C' ? 'E' : 'C');
const resp = {};
prova.forEach((q, i) => {
  if (i < 3) resp[q.id] = q.g; // acertos nos três primeiros artigos
  else if (i === 3) resp[q.id] = oposto(q.g); // erro no quarto
  else if (i % 5 === 4) return; // em branco
  else resp[q.id] = i % 2 ? q.g : oposto(q.g);
});
const esperado = { c: 0, e: 0, b: 0 };
prova.forEach((q) => { const r = resp[q.id]; if (!r) esperado.b++; else if (r === q.g) esperado.c++; else esperado.e++; });
const pausa = (gasto, limite) => ({ modo: 'simulado', titulo: 'Simulado · prova inteira', data: '2026-12-27', ts: Date.now(), ids, resp, duv: {}, i: 0, gasto, limite, total: ids.length, prova: true });

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];

async function abrir(p0) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date(2026, 11, 27, 10, 0) });
  await ctx.addInitScript(([itens, pausa]) => {
    if (location.protocol === 'about:' || window.name === 'semeado') return;
    window.name = 'semeado';
    localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil: { criado: '2026-10-05', feitos: {}, pausas: { 'sim:prova': pausa } }, itens, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
  }, [itens, p0]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="questoes"]');
  await p.click('#vista-questoes [data-acao="simulado-oficial-120"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  // Conta as gravações da cópia do navegador daqui em diante
  await p.evaluate(() => { window.__ls = 0; const g = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'painel-anpd-v3') window.__ls++; return g.call(this, k, v); }; });
  return { ctx, p };
}
const estado = (p) => p.evaluate(() => ({ s: JSON.parse(localStorage.getItem('painel-anpd-v3')), ls: window.__ls }));

await passo('entrega pelo botão: placar, marcas de ponto e uma gravação só', async () => {
  const { ctx, p } = await abrir(pausa(100, 99999));
  await p.click('[data-acao="entregar"]');
  await p.evaluate(() => { window.__ls = 0; });
  await p.click('[data-acao="confirmar-entrega"]');
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('painel-anpd-v3')).simulados || []).length === 1);
  const { s, ls } = await estado(p);
  const sim = s.simulados[0];
  conferir('placar igual ao gabarito', sim.n === ids.length && sim.c === esperado.c && sim.e === esperado.e && sim.b === esperado.b, JSON.stringify(sim) + ' · esperado ' + JSON.stringify(esperado));
  conferir('todos os itens registrados', ids.every((id) => s.itens[id] && s.itens[id][4] === HOJE), String(ids.filter((id) => !s.itens[id]).length));
  conferir('uma gravação da cópia do navegador na entrega', ls === 1, String(ls));
  const m = s.perfil.pontoMarcas || {};
  conferir('acerto em ponto com dois itens errados: marcado', m[kDois] && m[kDois][1] > 0 && !m[kDois][0], JSON.stringify(m[kDois]));
  conferir('acerto em artigo com um erro só (ainda não é ponto): sem marca', !m[kUm], JSON.stringify(m[kUm]));
  conferir('acerto em ponto com item crônico: marcado', m[kCron] && m[kCron][1] > 0, JSON.stringify(m[kCron]));
  conferir('erro: marcado sempre', m[kErro] && m[kErro][0] > 0 && m[kErro][3] === 1, JSON.stringify(m[kErro]));
  conferir('o resultado aparece', /Resultado/.test(await p.textContent('#sessao')));
  await ctx.close();
});

await passo('entrega pelo relógio: mesmo placar, uma gravação só', async () => {
  const { ctx, p } = await abrir(pausa(100, 103));
  await p.waitForFunction(() => (JSON.parse(localStorage.getItem('painel-anpd-v3')).simulados || []).length === 1);
  const { s, ls } = await estado(p);
  const sim = s.simulados[0];
  conferir('placar igual ao gabarito', sim.c === esperado.c && sim.e === esperado.e && sim.b === esperado.b, JSON.stringify(sim));
  conferir('uma gravação na entrega pelo relógio (antes, uma a cada termo novo na lista de pesquisa)', ls === 1, String(ls));
  await ctx.close();
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
