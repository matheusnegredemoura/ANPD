// Só o edital: o painel gerado não embute o que está fora do conteúdo programático do cargo 3. A régua é
// dados/fora-do-edital.json, aplicada por criterioEdital (src/js/01a-edital.js, a mesma função do app). Nada sai do
// repositório: PAINEL_TUDO=1 no build embute tudo de novo, para conferência.
import { CRITERIO, FORA } from './edital.mjs';

export const TUDO = process.env.PAINEL_TUDO === '1';
// O que a última montagem deixou de fora, por categoria (o build imprime os totais; scripts/relatorio-edital.mjs detalha)
export const RETIRADO = {};
const anotar = (k, v) => { (RETIRADO[k] = RETIRADO[k] || []).push(...[].concat(v)); };

// Antes de as trilhas puxarem itens para os subtemas: saem os subtemas fora do edital (e as trilhas que ficam vazias)
// e os itens fora por regra que não depende do tema dado no build
// Aula que fica, mas trazia um trecho de matéria fora do edital (FORA.aulas): o trecho sai do painel gerado e o arquivo
// de origem continua inteiro. Saem as partes da lição, os ramos do mapa, os pontos-chave e as armadilhas que casam com
// a expressão, e as frases que casam nos textos corridos; "troca" reescreve os campos que não se resolvem cortando.
// Se sobrar menção, o build para: a regra precisa de uma troca explícita
function podarAula(x, r) {
  const re = new RegExp(r.re, 'i'), casa = (v) => re.test(typeof v === 'string' ? v : JSON.stringify(v));
  for (const [caminho, v] of Object.entries(r.troca || {})) {
    const ks = caminho.split('.'), ult = ks.pop(), alvo = ks.reduce((o, k) => (o ? o[k] : null), x);
    if (!alvo || !(ult in alvo)) throw new Error('fora-do-edital.json, aulas, ' + r.id + ': campo inexistente ' + caminho);
    alvo[ult] = v;
  }
  const frases = (t) => t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú*“"])/).filter((f) => !casa(f)).join(' ');
  for (const k of ['resumo', 'simples']) if (typeof x[k] === 'string') x[k] = frases(x[k]);
  for (const k of ['chave', 'armadilhas']) if (Array.isArray(x[k])) x[k] = x[k].filter((v) => !casa(v));
  const l = x.licao;
  if (l) {
    if (typeof l.ideia === 'string') l.ideia = frases(l.ideia);
    if (Array.isArray(l.partes)) l.partes = l.partes.filter((p) => !casa(p));
    if (l.mapa && Array.isArray(l.mapa.ramos)) l.mapa.ramos = l.mapa.ramos.filter((ramo) => !casa(ramo));
  }
  const resto = Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'subtemas' && k !== 'artigos'));
  if (casa(resto)) throw new Error('fora-do-edital.json, aulas, ' + r.id + ': ainda sobra menção (' + (JSON.stringify(resto).match(new RegExp('.{0,60}(?:' + r.re + ').{0,40}', 'i')) || [''])[0] + ')');
  anotar('aulasPodadas', r.id);
}

export function antesDasTrilhas(lista, trilhas) {
  for (const k of Object.keys(RETIRADO)) delete RETIRADO[k];
  if (TUDO) return;
  for (const t of trilhas) {
    anotar('subtemas', t.subtemas.filter((st) => st.fora || CRITERIO.tema(st.id)).map((st) => st.id));
    t.subtemas = t.subtemas.filter((st) => !st.fora && !CRITERIO.tema(st.id));
  }
  for (const r of FORA.aulas || []) for (const t of trilhas) for (const x of [t, ...t.subtemas]) if (x.id === r.id) podarAula(x, r);
  anotar('trilhas', trilhas.filter((t) => !t.subtemas.length).map((t) => t.id));
  for (let i = trilhas.length - 1; i >= 0; i--) if (!trilhas[i].subtemas.length) trilhas.splice(i, 1);
  const fica = (q) => (q.tm && CRITERIO.tema(q.tm) ? CRITERIO.item(q) : CRITERIO.item(q, true));
  anotar('questoes', lista.filter((q) => !fica(q)));
  for (let i = lista.length - 1; i >= 0; i--) if (!fica(lista[i])) lista.splice(i, 1);
  // Item de tema retirado que fica pelo artigo (o edital cobre o dispositivo) segue sem o tema
  for (const q of lista) if (q.tm && CRITERIO.tema(q.tm)) delete q.tm;
}

// No fim da montagem: questões, cards, normas e artigos, textos em português claro, termos, temas de discursiva e
// toda referência a eles nos demais dados
export function soEdital(d) {
  if (TUDO) return { ...d, fora: FORA };
  const erros = [];
  anotar('questoes', d.questoes.filter((q) => !CRITERIO.item(q)));
  const questoes = d.questoes.filter((q) => CRITERIO.item(q));
  // Textos de apoio: só os que ainda têm item
  const apoios = [], novoAp = new Map();
  for (const q of questoes) if (q.ap != null) { if (!novoAp.has(q.ap)) novoAp.set(q.ap, apoios.push(d.apoios[q.ap]) - 1); q.ap = novoAp.get(q.ap); }
  const ids = new Set(questoes.map((q) => q.id));
  anotar('cards', d.cloze.filter((n) => !CRITERIO.card(n)));
  const cloze = d.cloze.filter((n) => CRITERIO.card(n));
  // Trilhas: subtema que ficou sem nenhuma questão sai com a aula
  const temQ = new Set(questoes.map((q) => q.tm).filter(Boolean));
  const trilhas = d.trilhas.map((t) => {
    anotar('subtemas', t.subtemas.filter((st) => !temQ.has(st.id)).map((st) => st.id));
    return { ...t, subtemas: t.subtemas.filter((st) => temQ.has(st.id)) };
  }).filter((t) => t.subtemas.length || (anotar('trilhas', t.id), false));
  // Normas: sai a norma inteira fora do edital; nas de faixa, ficam os artigos que o edital cobre e os que algum
  // item, card ou aula que ficou ainda cita
  const citados = new Set();
  for (const q of questoes) if (q.art) citados.add(q.l + ':' + q.art);
  for (const n of cloze) { if (n.art) citados.add(n.l + ':' + n.art); for (const [l, a] of n.ar || []) citados.add(l + ':' + a); }
  const lei = {};
  for (const [id, l] of Object.entries(d.lei)) {
    if (CRITERIO.norma(id)) { anotar('normas', id); continue; }
    if (!CRITERIO.temFaixa(id)) { lei[id] = l; continue; }
    const artigos = l.artigos.filter((a) => CRITERIO.artigo(id, a.id) || citados.has(id + ':' + a.id));
    anotar('artigos', l.artigos.filter((a) => !artigos.includes(a)).map((a) => id + ':' + a.id));
    lei[id] = { ...l, artigos };
  }
  const temArt = (k) => { const [l, a] = k.includes(':') ? k.split(':') : ['lgpd', k]; return !!lei[l] && lei[l].artigos.some((x) => x.id === a); };
  for (const t of trilhas) for (const st of t.subtemas) st.arts = (st.arts || []).filter(temArt);
  const claro = {};
  for (const [k, v] of Object.entries(d.claro)) { if (temArt(k)) claro[k] = v; else anotar('claro', k); }
  // Blocos e disciplinas: só os que ainda têm questão
  const chaveArt = (b, a) => (b.lei || 'lgpd') + ':' + a;
  const comQ = new Set(questoes.map((q) => q.b));
  anotar('blocos', d.blocos.filter((b) => !comQ.has(b.id)).map((b) => b.id));
  const blocos = d.blocos.filter((b) => comQ.has(b.id)).map((b) => (b.artigos ? { ...b, artigos: b.artigos.filter((a) => temArt(chaveArt(b, a))) } : b)), idsBlocos = new Set(blocos.map((b) => b.id));
  const discs = new Set(blocos.map((b) => b.disciplina));
  anotar('disciplinas', d.disciplinas.filter((x) => !discs.has(x.id)).map((x) => x.id));
  // Glossário: saem os termos listados; a frequência é recontada nas questões que ficaram
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reTermo = (p) => new RegExp('(?<![\\p{L}\\d])(?:' + p.map(esc).join('|') + ')(?![\\p{L}\\d])', 'iu');
  const textosQ = questoes.map((q) => (q.e + ' ' + q.c).toLowerCase()), termosFora = new Set(FORA.termos.map((x) => x.termo));
  for (const t of termosFora) if (!d.glossario.some((g) => g.t === t)) erros.push(`fora-do-edital.json: termo inexistente ${t}`);
  anotar('termos', d.glossario.filter((g) => termosFora.has(g.t)).map((g) => g.t));
  const glossario = d.glossario.filter((g) => !termosFora.has(g.t)).map((g) => { const re = reTermo(g.p); return { ...g, f: Math.round((textosQ.filter((x) => re.test(x)).length / textosQ.length) * 1000) / 1000 }; });
  // Discursivas
  const discFora = new Set(FORA.discursivas.map((x) => x.id));
  anotar('discursivas', d.discursivas.temas.filter((t) => t.fora || discFora.has(t.id)).map((t) => t.id));
  const discursivas = { ...d.discursivas, temas: d.discursivas.temas.filter((t) => !t.fora && !discFora.has(t.id)) };
  const temasDisc = new Set(discursivas.temas.map((t) => t.id)), subtemas = new Set(trilhas.flatMap((t) => t.subtemas.map((st) => st.id)));
  // Cronograma: nenhum dia pode mandar estudar o que saiu (corrija dados/cronograma.json)
  for (const f of d.cronograma.fases) for (const s of f.semanas) for (const dia of s.dias) {
    for (const b of dia.blocos || []) if (!idsBlocos.has(b)) erros.push(`cronograma.json (${dia.data}): bloco fora do edital ${b}`);
    if (dia.st && !subtemas.has(dia.st)) erros.push(`cronograma.json (${dia.data}): subtema fora do edital ${dia.st}`);
    if (dia.disc && !temasDisc.has(dia.disc)) erros.push(`cronograma.json (${dia.data}): discursiva fora do edital ${dia.disc}`);
  }
  // Referências nos demais dados
  const cebraspe = { ...d.cebraspe, disciplinas: d.cebraspe.disciplinas.filter((x) => discs.has(x.id)).map((x) => ({ ...x, exemplos: x.exemplos.filter((id) => ids.has(id)) })),
    ...(d.cebraspe.padroes ? { padroes: d.cebraspe.padroes.map((p) => ({ ...p, exemplos: p.exemplos.filter((id) => ids.has(id)) })) } : {}) };
  anotar('cebraspe', [...d.cebraspe.disciplinas.flatMap((x) => x.exemplos), ...(d.cebraspe.padroes || []).flatMap((p) => p.exemplos)].filter((id) => !ids.has(id)));
  const armadilhasANPD = d.armadilhasANPD.filter((a) => idsBlocos.has(a.bloco) && temArt(a.art));
  anotar('armadilhasANPD', d.armadilhasANPD.filter((a) => !armadilhasANPD.includes(a)).map((a) => a.id));
  const mentor = JSON.parse(JSON.stringify(d.mentor));
  for (const c of mentor.metodo.ciclo25h) if (!idsBlocos.has(c.bloco) || !discs.has(c.disc)) erros.push(`mentor.json (ciclo ${c.id}): bloco ou disciplina fora do edital`);
  for (const g of mentor.metodo.degrausFoco) g.discs = g.discs.filter((x) => discs.has(x));
  anotar('mentor', mentor.edital.topicos.filter((t) => !idsBlocos.has(t.bloco)).map((t) => t.topico));
  mentor.edital.topicos = mentor.edital.topicos.filter((t) => idsBlocos.has(t.bloco));
  const respostasContest = Object.fromEntries(Object.entries(d.respostasContest).filter(([id]) => ids.has(id)));
  const editalVertical = { ...d.editalVertical, itens: d.editalVertical.itens.map((it) => ({ ...it, blocos: it.blocos.filter((b) => idsBlocos.has(b)), normas: it.normas.filter((n) => lei[n.split(':')[0]]) })) };
  if (erros.length) { for (const e of erros) console.error('ERRO: ' + e); throw new Error(`${erros.length} referência(s) a conteúdo fora do edital.`); }
  // O pacote leva só a régua (ids, faixas e expressões); os motivos e os itens do edital ficam no arquivo
  const { nota, mantidosNaDuvida, termos, aulas: _a, discursivas: _d, ...regua } = FORA;
  const fora = JSON.parse(JSON.stringify(regua, (k, v) => (k === 'motivo' || k === 'edital' ? undefined : v)));
  // aplicada: tudo o que vai no pacote já passou pela régua, e o app não precisa (nem pode, antes de os textos chegarem) reaplicá-la item a item
  fora.aplicada = true;
  return {
    ...d, questoes, apoios, cloze, trilhas, lei, claro, blocos, glossario, discursivas, cebraspe, armadilhasANPD, mentor, respostasContest, editalVertical,
    disciplinas: d.disciplinas.filter((x) => discs.has(x.id)),
    grupos: d.grupos.map((g) => ({ ...g, ids: g.ids.filter((id) => lei[id]) })).filter((g) => g.ids.length),
    fora,
  };
}
