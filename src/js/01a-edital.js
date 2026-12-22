/* ================= O que está no edital do cargo 3 ================= */
// Fonte única: dados/fora-do-edital.json (blocos, normas, faixas de artigos, temas, assuntos e itens avulsos fora do
// conteúdo programático, cada entrada com o motivo e o item do edital examinado). O build usa esta mesma função
// (scripts/lib/edital.mjs a carrega deste arquivo) para não embutir o que está fora; no app, ela responde por
// itemNoEdital, cardNoEdital e foraDoEdital. Função pura: só depende do objeto F.
function criterioEdital(F) {
  const re = (s) => new RegExp(s, 'i');
  const blocos = new Set(F.blocos.map((x) => x.id)), normas = new Set(F.normas.map((x) => x.id));
  const temasFora = new Set(F.temas.map((x) => x.id)), temasParciais = new Map(F.temasParciais.map((x) => [x.id, re(x.termos)]));
  const assuntos = F.assuntos.map((x) => re(x.ref));
  const idsFora = new Set(F.ids.fora.map((x) => x.id)), idsManter = new Set(F.ids.manter.map((x) => x.id));
  const faixas = new Map(F.faixas.map((f) => [f.norma, { estrita: !!f.estrita, manter: f.manter.map((m) => ({ arts: m.arts, termos: m.termos ? re(m.termos) : null })) }]));
  const metodologia = re(F.economia.metodologia), falhas = re(F.economia.falhas), temasEco = new Set(F.economia.temas);
  // "ini..fim" pelo número do artigo (55-A fica dentro de 55); um artigo só, pelo id exato
  const naFaixa = (spec, art) => {
    if (!spec.includes('..')) return spec === String(art);
    const [a, b] = spec.split('..').map((x) => parseInt(x, 10)), n = parseInt(art, 10);
    return Number.isFinite(n) && n >= a && n <= b;
  };
  // Artigo de norma com faixa: true (o edital cobre), false (fora) ou undefined (norma sem faixa, ou item sem artigo)
  function artigo(l, art, txt) {
    const f = faixas.get(l);
    if (!f || art == null) return undefined;
    return f.manter.some((m) => naFaixa(m.arts, art) && (!m.termos || txt == null || m.termos.test(txt)));
  }
  function metodologiaEco(q) { return temasEco.has(q.tm) || /^mp-/.test(q.tm || '') || metodologia.test(q.r || ''); }
  // pre: só as regras que não dependem do tema (o build as aplica antes de as trilhas puxarem itens para os subtemas).
  // Item sem enunciado (q.e ausente: o app, antes de os textos longos chegarem) não é julgado pelos termos da faixa nem do tema parcial: fica
  function item(q, pre) {
    if (idsManter.has(q.id)) return true;
    if (idsFora.has(q.id) || blocos.has(q.b) || normas.has(q.l)) return false;
    const r = q.r || '', txt = q.e == null ? null : r + ' ' + q.e;
    if (assuntos.some((x) => x.test(r))) return false;
    const fx = artigo(q.l, q.art, txt), f = faixas.get(q.l);
    if (fx === false && f.estrita) return false;
    if (pre) return true;
    if (q.b === 'economia' && !(metodologiaEco(q) || q.tm === 'rg-por-que' || falhas.test(r))) return false;
    if (temasFora.has(q.tm)) return fx === true;
    if (temasParciais.has(q.tm)) return fx === true || txt == null || temasParciais.get(q.tm).test(txt);
    // Tema mantido decide; item sem tema segue a faixa de artigos da norma
    return q.tm ? true : fx !== false;
  }
  // Card (nota cloze): não tem tema; segue bloco, norma, faixa e assunto
  function card(n) {
    if (idsManter.has(n.id)) return true;
    if (idsFora.has(n.id) || blocos.has(n.b) || normas.has(n.l)) return false;
    const r = n.r || '', s = r + ' ' + (n.t || '');
    if (assuntos.some((x) => x.test(r))) return false;
    if (artigo(n.l, n.art, s) === false) return false;
    if (n.b === 'economia') return metodologia.test(s) || falhas.test(s);
    return true;
  }
  return { item, card, artigo, metodologiaEco, bloco: (b) => blocos.has(b), norma: (l) => normas.has(l), tema: (t) => temasFora.has(t), temFaixa: (l) => faixas.has(l), metodologia, falhas };
}
