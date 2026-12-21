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

test('material por item: as lacunas conhecidas e nada mais', () => {
  const ids = new Map(ev.itens.map((it) => [it.disc + ' ' + it.num, d.questoes.filter((q) => itemNoEdital(q) && questaoDoItem(it, q)).length]));
  const total = (it) => ev.itens.filter((f) => f.disc === it.disc && (f.num === it.num || f.num.startsWith(it.num + '.'))).reduce((s, f) => s + ids.get(f.disc + ' ' + f.num), 0);
  const sem = ev.itens.filter((it) => !total(it)).map((it) => it.disc + ' ' + it.num);
  assert.deepEqual(sem, ['LP 7.2', 'LP 7.4', 'GR 4.2', 'MP 1.1', 'MP 2.1', 'MP 2.2', 'MP 2.3', 'MP 3.3', 'MP 6.3', 'MP 6.4', 'MP 7.3'], 'itens sem questão no banco mudaram: atualize a lista (ganho) ou confira o mapa (perda)');
});

test('a cópia de itemNoEdital é a do app', () => {
  const app = readFileSync(new URL('../src/js/03-regras.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/js/01-dados.js', import.meta.url), 'utf8');
  assert.ok(app.includes('const RE_METODOLOGIA = ' + RE_METODOLOGIA + ';') && app.includes('const RE_FALHAS_MERCADO = ' + RE_FALHAS_MERCADO + ';'), 'expressões de metodologia e falhas de mercado diferentes das de src/js/03-regras.js');
  assert.ok(app.includes("new Set(" + JSON.stringify(BLOCOS_FORA).replace(/"/g, "'").replace(/,/g, ', ') + ")"), 'blocos fora do edital diferentes dos de src/js/01-dados.js');
});
