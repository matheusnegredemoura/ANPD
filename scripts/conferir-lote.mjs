// Confere um lote de itens antes do commit: gabarito, dificuldade, disciplina do edital (q.ed) e em que itens do edital
// verticalizado cada questão cai. Roda a partir da raiz do repositório (ou de um worktree dele):
//   node scripts/conferir-lote.mjs <prefixo de id | questoes/arquivo.txt> [...]     confere os itens do lote
//   node scripts/conferir-lote.mjs --edital GR      material que o banco já tem em cada item do edital
// Imprime só contagens e ids; não altera nada.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const RAIZ = process.cwd();
const imp = (p) => import(pathToFileURL(join(RAIZ, p)).href);
const { montarDados } = await imp('scripts/build.mjs');
const { questaoDoItem, itemNoEdital } = await imp('scripts/lib/edital.mjs');
const { lerTodas } = await imp('scripts/lib/questoes.mjs');
const args = process.argv.slice(2);
const d = montarDados();
const itens = d.editalVertical.itens;
const res = itens.map((it) => (it.termos || []).map((t) => new RegExp(t, 'i')));
const casa = (q) => itens.map((it, i) => (itemNoEdital(q) && questaoDoItem(it, q, res[i]) ? it.disc + ' ' + it.num : null)).filter(Boolean);
if (args[0] === '--edital') {
  const disc = args[1];
  for (const [i, it] of itens.entries()) {
    if (it.disc !== disc) continue;
    const qs = d.questoes.filter((q) => itemNoEdital(q) && questaoDoItem(it, q, res[i]));
    console.log(`${it.disc} ${it.num}\t${qs.length} questões (${qs.filter((q) => q.ed === disc).length} com ed=${disc})\t${it.texto.slice(0, 110)}`);
  }
  console.log('Total com ed=' + disc + ':', d.questoes.filter((q) => q.ed === disc).length);
  process.exit(0);
}
const arquivo = new Map(lerTodas(RAIZ).map((q) => [q.id, q.arquivo.replace(RAIZ + '/', '')]));
const doLote = (q) => args.some((a) => (a.includes('/') ? arquivo.get(q.id) === a.replace(/^\.\//, '') : q.id.startsWith(a)));
const qs = d.questoes.filter(doLote);
if (!qs.length) { console.log('Nenhum item encontrado para', args.join(' ')); process.exit(1); }
const conta = (f) => { const o = {}; for (const q of qs) { const k = f(q); o[k] = (o[k] || 0) + 1; } return Object.fromEntries(Object.entries(o).sort()); };
console.log('Itens:', qs.length, '| gabarito', JSON.stringify(conta((q) => q.g)), '| dificuldade', JSON.stringify(conta((q) => q.d || 2)));
console.log('Disciplina do edital (q.ed):', JSON.stringify(conta((q) => q.ed || 'SEM ed')));
console.log('Bloco:', JSON.stringify(conta((q) => q.b)), '| tema:', JSON.stringify(conta((q) => q.tm || '-')));
console.log('Armadilha:', JSON.stringify(conta((q) => q.a || '-')));
const fora = qs.filter((q) => !itemNoEdital(q)).map((q) => q.id);
if (fora.length) console.log('FORA DO EDITAL (itemNoEdital falso):', fora.join(' '));
const porItem = {}, sem = [];
for (const q of qs) { const c = casa(q); if (!c.length) sem.push(q.id); for (const k of c) (porItem[k] ||= []).push(q.id); }
console.log('Itens do edital em que o lote cai:');
for (const it of itens) { const k = it.disc + ' ' + it.num; if (porItem[k]) console.log(`  ${k}\t${porItem[k].length}`); }
console.log('Sem nenhum item do edital no mapa (' + sem.length + '):', sem.join(' ') || '-');
const tam = (q) => q.e.split(/\s+/).length, med = (a) => (a.length ? Math.round(a.reduce((s, q) => s + tam(q), 0) / a.length) : 0);
console.log('Tamanho médio do enunciado (palavras): C', med(qs.filter((q) => q.g === 'C')), '× E', med(qs.filter((q) => q.g === 'E')));
const casos = qs.filter((q) => /^Situação hipotética/.test(q.e));
console.log('Situações hipotéticas:', casos.length, '| certas:', casos.filter((q) => q.g === 'C').length);
const SINAIS = { dispensa: /dispens/i, qualquer: /\bqualquer\b/i, 'ainda que': /ainda que/i, basta: /\bbasta/i, 'todo(s)': /\btod[oa]s?\b/i, independe: /independ/i, 'desde que': /desde que/i, exclusivo: /exclusiv/i, vedado: /\bvedad[oa]s?\b/i, 'somente/apenas/só': /\b(somente|apenas)\b|\bsó\b/i, integral: /integral/i, imediato: /imediat/i, 'salvo/exceto': /\b(salvo|exceto)\b/i, deve: /\bdev(e|em|erá|erão)\b/i, pode: /\bpod(e|em|erá|erão)\b/i, 'não': /\bnão\b/i, diretamente: /diretamente/i, for: /\bfor\b/i, 'além': /\balém\b/i, conforme: /\bconforme\b/i };
const sinais = [];
for (const [nome, re] of Object.entries(SINAIS)) { const a = qs.filter((q) => re.test(q.e)); if (a.length >= 5) sinais.push(`${nome} ${a.filter((q) => q.g === 'E').length}E/${a.length}`); }
console.log('Palavras-sinal no lote (errados/total; o teste do banco exige 30–70% de errados por palavra):', sinais.join(' · ') || '-');
