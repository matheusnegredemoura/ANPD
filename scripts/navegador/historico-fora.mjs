// Só o edital: o painel gerado não embute o que está fora do conteúdo do cargo 3 (dados/fora-do-edital.json), mas o
// histórico de quem já estudava continua guardado. Com um estado que cita itens, cards, blocos, normas, subtemas e
// discursivas que não existem mais no painel (inglês, segurança da informação, Lei 13.460, Convenção 108+, eficácia das
// normas constitucionais, Lei 12.846), todas as telas abrem sem erro, nada do que saiu aparece como matéria e o histórico
// salvo fica intacto (nada é apagado nem migrado).
import { APP, abrirNavegador, placar, vigiarErros, diaDeEstudo, responder, sairDaSessao } from './comum.mjs';
import { montarDados } from '../build.mjs';
import { fileURLToPath } from 'node:url';
import { lerTodas } from '../lib/questoes.mjs';
import { lerCloze } from '../lib/cloze.mjs';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const d = montarDados(), tudo = { questoes: lerTodas(RAIZ), notas: lerCloze(RAIZ) };
const ficou = new Set(d.questoes.map((q) => q.id)), notas = new Set(d.cloze.map((n) => n.id));
const idsFora = tudo.questoes.filter((q) => !ficou.has(q.id)), notasFora = tudo.notas.filter((n) => !notas.has(n.id));
const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
// 200 itens retirados de blocos variados (respondidos, errados e vencidos), 30 cards retirados e 40 itens que ficaram
const porBloco = new Map();
for (const q of idsFora) { if (!porBloco.has(q.bloco)) porBloco.set(q.bloco, []); porBloco.get(q.bloco).push(q.id); }
const semeados = [...porBloco.values()].flatMap((l) => l.slice(0, 25)).slice(0, 200), dentro = d.questoes.filter((q) => !q.al).slice(0, 40).map((q) => q.id);
await ctx.addInitScript(({ semeados, dentro, cards }) => {
  if (sessionStorage.getItem('semeado')) return;
  sessionStorage.setItem('semeado', '1');
  const agora = new Date(), hoje = Math.round(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 86400000), itens = {}, cs = {};
  const iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10), dias = {};
  // [nível, próxima, acertos, erros, último, dúvidaAcerto, dúvidaErro, primeiroOk]: errados, vencidos e dominados
  semeados.forEach((id, i) => { itens[id] = [i % 4, hoje - 3 + (i % 9), 2, i % 3 ? 0 : 2, hoje - 20, i % 5 ? 0 : 1, 0, i % 3 ? 1 : 0]; });
  dentro.forEach((id, i) => { itens[id] = [i % 4, hoje - 2 + (i % 5), 1, i % 4 ? 0 : 1, hoje - 10, 0, 0, i % 4 ? 1 : 0]; });
  cards.forEach((id, i) => { cs[id] = [hoje - 1 + (i % 3), 2, 2.5, 2, 0, hoje - 6]; });
  for (let k = 1; k < 12; k++) dias[iso(hoje - k)] = { r: 30, c: 20, e: 10, b: 0, xp: 300, k: 5, n: 10, a: ['ingles', 'seginfo', 'lgpd-5-11'] };
  const perfil = { xp: 4000, meta: 30, novosCards: 20, intercaladas: 30, melhorSeq: 6, dias, conq: {}, recordes: { combo: 3, relampago: 5 }, feitos: {}, saidos: 0, criado: '2026-08-01',
    status: { ingles: 'concluido', seginfo: 'andamento', 'lei-13460': 'concluido', orcamento: 'andamento', 'lgpd-5-11': 'andamento' },
    lidos: { 'conv108:1': iso(hoje - 5), 'lei13460:6': iso(hoje - 5), 'cf88:62': iso(hoje - 4), 'nistcsf:GV.OC': iso(hoje - 3), 'lei12846:5': iso(hoje - 3), '6': iso(hoje - 2) },
    dominados: ['ingles', 'contabilidade'], trilha: { 'sg-principios': iso(hoje - 9), 'const-eficacia': iso(hoje - 8), 'adm-servicos': iso(hoje - 7), 'pd-alcance': iso(hoje - 6) },
    pontoMarcas: { 'tm:sg-cripto': [hoje - 4, 1], 'cf88:62': [hoje - 4, 2] }, marcasEdital: { 'GP 4.3': { v: 1 } },
    pausas: { 'blocos:ingles': { modo: 'treino', titulo: 'Inglês', data: iso(hoje - 1), ts: Date.now() - 86400000, ids: semeados.slice(0, 10), feitas: 5, total: 15 },
      'st:sg-cripto': { modo: 'treino', titulo: 'Criptografia', data: iso(hoje - 1), ts: Date.now() - 86400000, st: 'sg-cripto', tipoSubtema: 'pratica', ids: semeados.slice(10, 14).concat(dentro.slice(0, 3)), feitas: 3, total: 10 },
      'blocos:ingles,lgpd-5-11': { modo: 'treino', titulo: 'Inglês e LGPD', data: iso(hoje - 1), ts: Date.now() - 86400000, ids: semeados.slice(20, 26).concat(dentro.slice(5, 8)), feitas: 1, total: 10 } },
    edital: { v: 2, basica: { linguas: 11, direito: 13, regulacao: 12, lgpd: 8, eca: 6 }, especifica: { gestao: 30, economia: 18, direito: 8, comparado: 3, eca: 2, seginfo: 6, contabil: 3 }, pesoB: 1, pesoE: 1, cortes: { p1: 10, p2: 21, total: 36 } } };
  const simulados = [{ data: iso(hoje - 6), n: 120, c: 60, e: 40, b: 20, liq: 20, seg: 9000, titulo: 'Simulado · prova inteira', ni: 100, nc: 20, pt: 20, ptMax: 120, nr: 12, cr: 8 }];
  const disc = { 'oficial-agepar-2026-orcamento': { rascunho: 'rascunho antigo', tentativas: [{ d: iso(hoje - 5), nc: 20, ne: 3, tl: 30, nq: 18.5, q: [1, 1, 0] }] }, 'red-etica': { rascunho: '', tentativas: [{ d: iso(hoje - 4), nc: 22, ne: 2, tl: 30, nq: 20, q: [1, 1, 1] }] } };
  localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens, cards: cs, simulados, pesquisa: { 'Falsos cognatos comuns em textos de regulação': { b: 'ingles', d: hoje - 3 } }, disc, t: {} }));
  localStorage.setItem('painel-anpd-ui', JSON.stringify({ lei: 'conv108', vista: 'hoje', modo: 'treino', n: 20, filtro: 'mistas', prova: 'blocos', blocos: ['ingles', 'seginfo', 'lei-13460'], blocosCards: ['orcamento', 'seginfo'], stUltimo: 'sg-cripto', tema: 'claro' }));
}, { semeados, dentro, cards: notasFora.slice(0, 30).map((n) => n.id + '.1') });
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('.aba');
const salvoAntes = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('painel-anpd-v3')); return { itens: Object.keys(s.itens).length, cards: Object.keys(s.cards).length }; });

// O que não pode aparecer como matéria: nomes dos blocos, das normas e da trilha retirados
const RE_FORA = /Ingl[êe]s técnico|Segurança da informação do zero|Lei nº 13\.460|Convenção 108|NIST CSF|Fora do cargo 3 \(consulta\)|fora do cargo 3\)|Contabilidade e finanças públicas|Poder constituinte, emendas e eficácia|Lei Anticorrupção \(Lei 12\.846/i;
async function conferirTela(onde) {
  await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelectorAll('details').forEach((x) => { x.open = true; }));
  const t = await p.evaluate(() => (document.querySelector('main') || document.body).innerText);
  const m = RE_FORA.exec(t);
  conferir(onde + ': nada do que saiu aparece', !m, m ? t.slice(Math.max(0, m.index - 60), m.index + 80).replace(/\s+/g, ' ') : '');
  conferir(onde + ': sem undefined nem NaN na tela', !/\bundefined\b|\bNaN\b/.test(t), (t.match(/.{0,50}(?:\bundefined\b|\bNaN\b).{0,50}/) || [''])[0].replace(/\s+/g, ' '));
  conferir(onde + ': sem erro de console', !erros.length, erros.join(' | '));
  erros.length = 0;
}

await passo('as abas abrem com o histórico de matéria retirada', async () => {
  for (const v of ['hoje', 'questoes', 'cards', 'lei']) {
    await p.click('.aba[data-vista="' + v + '"]');
    await conferirTela(v);
  }
  // A Lei seca lembrava da Convenção 108+: abre numa norma que existe, e o seletor não tem grupo de consulta
  const sel = await p.evaluate(() => { const s = document.querySelector('#vista-lei select'); return s ? { v: s.value, grupos: [...s.querySelectorAll('optgroup')].map((g) => g.label), n: s.options.length } : null; });
  conferir('a Lei seca abre numa norma do edital', !!sel && sel.v !== 'conv108' && d.lei[sel.v] !== undefined, JSON.stringify(sel && sel.v));
  conferir('o seletor da Lei seca só tem normas do pacote, sem grupo de consulta', !!sel && sel.n === Object.keys(d.lei).length && !sel.grupos.some((g) => /Fora do cargo/.test(g)), JSON.stringify(sel && sel.grupos));
});

await passo('as telas de Mais abrem com o histórico de matéria retirada', async () => {
  for (const sub of ['progresso', 'plano', 'raiox', 'metodo', 'edital', 'trilha', 'cebraspe', 'discursiva', 'ajustes', 'glossario', 'pesquisar']) {
    await p.click('.aba[data-vista="mais"]');
    if (await p.locator('#vista-mais [data-acao="mais"][data-sub="menu"]').count()) await p.locator('#vista-mais [data-acao="mais"][data-sub="menu"]').first().click();
    const bt = p.locator('#vista-mais .menu-mais [data-acao="mais"][data-sub="' + sub + '"]');
    if (!(await bt.count())) { conferir('Mais tem ' + sub, false); continue; }
    await bt.click();
    await conferirTela(sub);
  }
});

await passo('Ajustes não oferece inglês, e Questões só lista blocos do pacote', async () => {
  const chips = await p.evaluate(() => [...document.querySelectorAll('[data-acao="dominado"]')].map((x) => x.dataset.bloco));
  conferir('"Matérias que você já domina" sem inglês', !chips.includes('ingles'), chips.join(','));
  await p.click('.aba[data-vista="questoes"]');
  await p.waitForTimeout(250);
  const blocos = await p.evaluate(() => [...document.querySelectorAll('#vista-questoes [data-bloco]')].map((x) => x.dataset.bloco));
  const ids = new Set(d.blocos.map((x) => x.id));
  conferir('blocos de Questões existem no pacote', blocos.length > 10 && blocos.every((x) => ids.has(x)), blocos.filter((x) => !ids.has(x)).join(','));
});

await passo('a pausa mista volta só com os itens que ficaram, e a de subtema retirado não é oferecida', async () => {
  await p.click('.aba[data-vista="questoes"]');
  await p.waitForTimeout(250);
  const t = (await p.textContent('#vista-questoes')).replace(/\s+/g, ' ');
  conferir('pausa de subtema retirado não aparece', !/Criptografia/.test(t));
  conferir('pausa só de itens retirados não aparece', !/Inglês · faltam/.test(t), (t.match(/.{0,40}faltam.{0,40}/) || [''])[0]);
  conferir('pausa mista conta só os 3 itens que ficaram', /faltam 3 de 10/.test(t), (t.match(/.{0,40}faltam.{0,40}/) || [''])[0]);
  await p.evaluate(() => document.querySelector('#vista-questoes [data-acao="retomar-pausa"]').click());
  await p.waitForSelector('#sessao:not([hidden])');
  await responder(p, 'c');
  await p.waitForSelector('.explica');
  await sairDaSessao(p);
  conferir('sessão retomada sem erro de console', !erros.length, erros.join(' | '));
});

await passo('o histórico salvo continua inteiro', async () => {
  const r = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('painel-anpd-v3'));
    return { itens: Object.keys(s.itens).length, cards: Object.keys(s.cards).length, dom: s.perfil.dominados, st: s.perfil.status.ingles, sim: s.simulados.length, discAntiga: (s.disc['oficial-agepar-2026-orcamento'] || {}).rascunho, pausas: Object.keys(s.perfil.pausas).length };
  });
  conferir('itens e cards salvos intactos', r.itens >= salvoAntes.itens && r.cards >= salvoAntes.cards && salvoAntes.itens === 240 && salvoAntes.cards === 30, JSON.stringify([salvoAntes, r]));
  conferir('perfil, simulados e discursivas antigos intactos', r.dom.includes('ingles') && r.st === 'concluido' && r.sim === 1 && r.discAntiga === 'rascunho antigo' && r.pausas === 3, JSON.stringify(r));
  conferir('sem erro de console no fim', !erros.length, erros.join(' | '));
});

await b.close();
fim();
