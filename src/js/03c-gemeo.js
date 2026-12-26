// Gêmeo: quem pode voltar no lugar de quem (usado por gemeoDe, em 03-regras.js). Só funções, sem estado: o arquivo
// entra depois de 03-regras.js na junção, e as declarações valem no escopo inteiro.
//
// Critério (auditoria de 12/2026): "cobra a mesma regra" exige o mesmo dispositivo. Com norma, é a mesma referência
// (artigo, inciso). Doutrina não tem dispositivo: só vale quando a referência nomeia um assunto (não vazia, nem o nome
// de um bloco inteiro, como "Língua portuguesa") e reúne poucos itens do mesmo bloco e tema; rótulo com mais de
// GEMEO_DOUTRINA_MAX itens é rótulo de matéria, não de regra. Texto de apoio nunca. Múltipla escolha e item preso a
// texto ficam fora dos dois lados (o errado e o que entra no lugar). Antes, as 306 referências "doutrina" sem assunto
// formavam um grupo só (7 blocos, 25 temas), e uma múltipla escolha errada voltava trocada por um certo/errado de
// outro tema (pss-200-47 por dd-01).
function gemeoSemAcento(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
function chaveGemeo(q, nomes) {
  if (!q.l || !q.r || q.al || q.ap != null || q.l === 'texto') return null;
  if (q.l !== 'doutrina') return q.l + '|' + q.r;
  const assunto = gemeoSemAcento(q.r.replace(/^Doutrina(\s*·)?\s*/, ''));
  if (!assunto || nomes.has(assunto)) return null;
  return q.l + '|' + q.r + '|' + q.b + '|' + (q.tm || '');
}
// Map chave -> itens; em .nomes, os nomes dos blocos já normalizados (para chaveGemeo)
function gruposGemeo(questoes, nomesDeBloco) {
  const GEMEO_DOUTRINA_MAX = 12;
  const nomes = new Set(nomesDeBloco.map(gemeoSemAcento)), grupos = new Map();
  for (const q of questoes) { const k = chaveGemeo(q, nomes); if (k) (grupos.get(k) || grupos.set(k, []).get(k)).push(q); }
  for (const [k, g] of grupos) if (g[0].l === 'doutrina' && g.length > GEMEO_DOUTRINA_MAX) grupos.delete(k);
  grupos.nomes = nomes;
  return grupos;
}
