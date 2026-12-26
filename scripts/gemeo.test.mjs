// Critério do gêmeo (src/js/03c-gemeo.js): um item errado só pode voltar trocado por outro que cobra a mesma regra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { montarDados } from './build.mjs';
const fonte = fs.readFileSync(new URL('../src/js/03c-gemeo.js', import.meta.url), 'utf8');
const { chaveGemeo, gruposGemeo } = new Function(fonte + '\nreturn { chaveGemeo, gruposGemeo };')();
const d = montarDados(), QI = new Map(d.questoes.map((q) => [q.id, q]));
const G = gruposGemeo(d.questoes, d.blocos.map((b) => b.nome));
const grupoDe = (id) => G.get(chaveGemeo(QI.get(id), G.nomes)) || null;

test('todo grupo é de certo/errado sem texto de apoio, com a mesma norma e a mesma referência', () => {
  assert.ok(G.size > 500, 'poucos grupos: ' + G.size);
  for (const [k, g] of G) {
    assert.ok(g.every((q) => !q.al && q.ap == null && q.l !== 'texto'), k);
    assert.equal(new Set(g.map((q) => q.l + '|' + q.r)).size, 1, k);
  }
});
test('doutrina só pareia com assunto nomeado, no mesmo bloco e tema, em grupo pequeno', () => {
  const blocos = new Set(d.blocos.map((b) => b.nome.toLowerCase()));
  let n = 0;
  for (const [k, g] of G) {
    if (g[0].l !== 'doutrina') continue;
    n++;
    const assunto = g[0].r.replace(/^Doutrina(\s*·)?\s*/, '').trim();
    assert.ok(assunto && !blocos.has(assunto.toLowerCase()), 'rótulo de matéria: ' + k);
    assert.equal(new Set(g.map((q) => q.b + '|' + q.tm)).size, 1, k);
    assert.ok(g.length <= 12, k + ': ' + g.length);
  }
  assert.ok(n > 100, 'grupos de doutrina: ' + n);
});
test('o caso da auditoria: pss-200-47 (múltipla escolha) e dd-01 (doutrina sem assunto) não têm gêmeo', () => {
  for (const id of ['pss-200-47', 'dd-01']) { assert.ok(QI.has(id), id); assert.equal(grupoDe(id), null, id); }
  assert.ok(!chaveGemeo({ l: 'doutrina', r: 'Doutrina · ', b: 'x' }, G.nomes));
  assert.ok(!chaveGemeo({ l: 'doutrina', r: 'Doutrina', b: 'x' }, G.nomes));
  assert.ok(!chaveGemeo({ l: 'lgpd', r: 'LGPD, art. 5º', al: ['a'] }, G.nomes));
  assert.ok(!chaveGemeo({ l: 'texto', r: 'Texto de apoio' }, G.nomes));
  assert.equal(chaveGemeo({ l: 'lgpd', r: 'LGPD, art. 18, II', b: 'x' }, G.nomes), 'lgpd|LGPD, art. 18, II');
});
test('itens da mesma norma e referência continuam pareados', () => {
  const lgpd = [...G].filter(([k]) => k.startsWith('lgpd|'));
  assert.ok(lgpd.length > 100 && lgpd.some(([, g]) => g.length >= 3 && new Set(g.map((q) => q.g)).size === 2));
});
