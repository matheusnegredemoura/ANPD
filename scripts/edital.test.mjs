// Edital verticalizado (dados/edital-vertical.json): nenhum item do conteúdo programático do cargo 3 fica de fora, o texto
// é o do edital, e cada tema, bloco e artigo do mapa existe no banco. As lacunas (itens sem questão) ficam contadas aqui,
// para um item novo no banco aparecer como ganho e uma perda aparecer como falha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerEdital, questaoDoItem, casaNorma, itemNoEdital, BLOCOS_FORA, RE_METODOLOGIA, RE_FALHAS_MERCADO } from './lib/edital.mjs';
import { MAPA } from './lib/edital-mapa.mjs';
import { montarDados } from './build.mjs';

const ev = JSON.parse(readFileSync(new URL('../dados/edital-vertical.json', import.meta.url), 'utf8'));
const edital = lerEdital();
const d = montarDados();

test('todos os itens do edital, na ordem e com o texto do edital', () => {
  assert.equal(edital.length, 220, 'o edital tem 220 itens numerados no 17.2.2 e no cargo 3');
  assert.deepEqual(ev.itens.map((i) => [i.disc, i.num, i.texto]), edital.map((i) => [i.disc, i.num, i.texto]), 'dados/edital-vertical.json desatualizado: rode node scripts/gerar-edital-vertical.mjs');
  const pd = edital.filter((i) => i.disc === 'PD').map((i) => i.num);
  assert.ok(pd.includes('2.8') && pd.includes('5.3') && edital.some((i) => i.disc === 'LP' && i.num === '5.7' && /crase/.test(i.texto)));
});

test('o mapa só cita item, bloco, tema e artigo que existem', () => {
  const chaves = new Set(edital.map((i) => i.disc + ' ' + i.num));
  for (const k of Object.keys(MAPA)) assert.ok(chaves.has(k), 'item inexistente no mapa: ' + k);
  const blocos = new Set(d.blocos.map((b) => b.id)), temas = new Set(d.questoes.map((q) => q.tm).filter(Boolean));
  for (const t of d.trilhas) for (const s of t.subtemas) temas.add(s.id);
  for (const it of ev.itens) {
    const k = it.disc + ' ' + it.num;
    for (const b of it.blocos) assert.ok(blocos.has(b), k + ': bloco inexistente ' + b);
    for (const s of it.subtemas) assert.ok(temas.has(s), k + ': tema inexistente ' + s);
    for (const t of it.termos || []) assert.doesNotThrow(() => new RegExp(t, 'i'), k + ': termo inválido ' + t);
    for (const n of it.normas) {
      const lei = n.split(':')[0];
      assert.ok(d.lei[lei], k + ': norma inexistente ' + n);
      assert.ok(d.lei[lei].artigos.some((a) => casaNorma(n, lei, a.id)), k + ': nenhum artigo em ' + n);
    }
  }
});

test('material por item: nenhum item do edital sem questão, e pelo menos 5 em cada um', () => {
  const ids = new Map(ev.itens.map((it) => [it.disc + ' ' + it.num, d.questoes.filter((q) => itemNoEdital(q) && questaoDoItem(it, q)).length]));
  const total = (it) => ev.itens.filter((f) => f.disc === it.disc && (f.num === it.num || f.num.startsWith(it.num + '.'))).reduce((s, f) => s + ids.get(f.disc + ' ' + f.num), 0);
  const sem = ev.itens.filter((it) => !total(it)).map((it) => it.disc + ' ' + it.num);
  assert.deepEqual(sem, [], 'item do edital ficou sem questão no banco: confira o mapa ou a questão que saiu');
  const poucos = ev.itens.filter((it) => total(it) > 0 && total(it) < 5).map((it) => it.disc + ' ' + it.num + ' (' + total(it) + ')');
  assert.deepEqual(poucos, [], 'item do edital com menos de 5 questões');
});

test('a cópia de itemNoEdital é a do app', () => {
  const app = readFileSync(new URL('../src/js/03-regras.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/js/01-dados.js', import.meta.url), 'utf8');
  assert.ok(app.includes('const RE_METODOLOGIA = ' + RE_METODOLOGIA + ';') && app.includes('const RE_FALHAS_MERCADO = ' + RE_FALHAS_MERCADO + ';'), 'expressões de metodologia e falhas de mercado diferentes das de src/js/03-regras.js');
  assert.ok(app.includes("/^mp-/.test(q.tm || '')") && itemNoEdital({ b: 'economia', tm: 'mp-pesquisa', r: '' }), 'temas mp-* (metodologia de pesquisa) fora do edital');
  assert.ok(app.includes("new Set(" + JSON.stringify(BLOCOS_FORA).replace(/"/g, "'").replace(/,/g, ', ') + ")"), 'blocos fora do edital diferentes dos de src/js/01-dados.js');
});

test('disciplina do edital (q.ed): toda questão do cargo 3 tem uma, na parte da prova do bloco, e a oferta cobre a cota', () => {
  const P1 = new Set(['LP', 'EP', 'RA', 'DA', 'PD']);
  const BLOCO_P1 = /^(portugues|etica-improbidade|regulacao-teoria|lei-13848|lei-9784|administrativo|lai|eca-digital|marco-civil|lgpd-.*|res-.*)$/;
  const qs = d.questoes.filter(itemNoEdital);
  assert.deepEqual(qs.filter((q) => !q.ed).map((q) => q.id), [], 'questão do edital sem disciplina');
  assert.deepEqual(qs.filter((q) => P1.has(q.ed) !== BLOCO_P1.test(q.b)).map((q) => q.id + ' ' + q.b + ' ' + q.ed), [], 'disciplina em outra parte da prova');
  // Cada disciplina tem itens certo/errado para pelo menos uma prova inteira (a cota da estimativa)
  const COTAS = { LP: 11, EP: 6, RA: 9, DA: 10, PD: 14, GR: 13, MP: 18, PP: 11, GP: 20, DC: 8 };
  for (const [s, k] of Object.entries(COTAS)) assert.ok(qs.filter((q) => q.ed === s && !q.al).length >= k, s);
});
