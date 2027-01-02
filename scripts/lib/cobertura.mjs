// Questões que a aula do tema não ensina (28/12/2026): o painel cobrava o que a pessoa não tinha como saber. A medida é
// aproximada e só serve para ordenar: a aula cobre a questão se cita o artigo dela, se a traz embutida numa parte ou se
// usa 40% ou mais das palavras do enunciado e do comentário. Item de texto de apoio não entra: ali o que se treina é ler
const COMUNS = new Set('para como pela pelo pelos pelas entre sobre quando desde ainda deve devem pode podem sera serao suas seus essa esse esta este isso cada outro outra outros outras mesmo mesma certo errado item artigo porque tambem apenas assim sendo caso casos forma parte'.split(' '));
const limpar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const radicais = (s) => new Set((limpar(s).match(/[a-z]{5,}/g) || []).filter((w) => !COMUNS.has(w)).map((w) => w.slice(0, 6)));

export function foraDaAula(lista, trilhas) {
  const porTema = new Map(), fora = new Set();
  for (const q of lista) if (q.tm && q.ap == null) (porTema.get(q.tm) || porTema.set(q.tm, []).get(q.tm)).push(q);
  for (const st of trilhas.flatMap((t) => t.subtemas)) {
    const texto = JSON.stringify([st.resumo, st.simples, st.licao, st.aula, st.chave, st.armadilhas]), aula = radicais(texto), t = limpar(texto);
    const embutidos = new Set(((st.licao || {}).partes || []).flatMap((p) => p.itens || [])), artigos = new Map();
    const citaArtigo = (n) => {
      if (!artigos.has(n)) artigos.set(n, new RegExp('arts?\\. ?[^"]{0,40}\\b' + n.toLowerCase() + '\\b').test(t));
      return artigos.get(n);
    };
    for (const q of porTema.get(st.id) || []) {
      if (embutidos.has(q.id)) continue;
      const m = /art\. (\d+(?:-[A-Z])?)/.exec(q.r || '');
      if (m && citaArtigo(m[1])) continue;
      const ws = [...radicais(q.e + ' ' + (q.c || ''))];
      if (ws.filter((w) => aula.has(w)).length < ws.length * 0.4) fora.add(q.id);
    }
  }
  return fora;
}

// Aula de quem não tem tema (02/01/2027): 1.658 questões não pertencem a nenhuma lição e valiam como "já dadas" assim que
// qualquer aula do bloco era aberta. Aqui cada uma ganha a lição que cita o artigo dela (ou, sem artigo, a do mesmo bloco)
// e mais usa as palavras dela, a partir de 25%. Sem lição que sirva, segue a regra do bloco.
export function aulaDosSemTema(lista, trilhas) {
  const sts = trilhas.flatMap((t) => t.subtemas).map((st) => ({ id: st.id, arts: new Set(st.arts || []),
    aula: radicais(JSON.stringify([st.resumo, st.simples, st.licao, st.aula, st.chave, st.armadilhas])) }));
  const doBloco = new Map(), de = new Map();
  for (const q of lista) if (q.tm) (doBloco.get(q.b) || doBloco.set(q.b, new Set()).get(q.b)).add(q.tm);
  for (const q of lista) {
    if (q.tm || q.ap != null) continue;
    const k = q.art ? (q.l === 'lgpd' ? q.art : q.l + ':' + q.art) : null, bloco = doBloco.get(q.b) || new Set();
    const citam = k ? sts.filter((s) => s.arts.has(k)) : [], ws = [...radicais(q.e + ' ' + (q.c || ''))];
    let melhor = null, max = 0.25;
    for (const s of citam.length ? citam : sts.filter((x) => bloco.has(x.id))) {
      const v = ws.filter((w) => s.aula.has(w)).length / (ws.length || 1);
      if (v >= max) { max = v; melhor = s.id; }
    }
    if (melhor) de.set(q.id, melhor);
  }
  return de;
}
