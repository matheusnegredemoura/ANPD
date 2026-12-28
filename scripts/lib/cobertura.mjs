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
