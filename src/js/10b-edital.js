/* ================= Edital verticalizado (cargo 3) ================= */
// O conteúdo programático do Edital nº 1 – ANPD, item a item (17.2.2 e cargo 3), lido do edital pelo build
// (dados/edital-vertical.json) e ligado à mão ao material do painel: temas, blocos (com termos) e artigos da Lei seca.
// Cada item mostra quantas questões já viu, o acerto, o acerto de primeira e a situação, pela mesma régua de domínio
// das trilhas (estadoSubtema); a pessoa pode marcar o item como estudado e como revisado (perfil.marcasEdital), que é o
// checklist do edital, não mecânica de jogo.
const EDV = D.editalVertical || { disciplinas: [], itens: [] };
const EDV_K = (it) => it.disc + ' ' + it.num;
// Mesma regra de scripts/lib/edital.mjs (casaNorma e questaoDoItem): o teste de node usa a de lá
function casaNormaEd(spec, l, art) {
  const i = spec.indexOf(':');
  if (i < 0) return spec === l;
  if (spec.slice(0, i) !== l || art == null) return false;
  const a = spec.slice(i + 1);
  if (!a.includes('..')) return a === String(art);
  const [ini, fim] = a.split('..').map((x) => parseInt(x, 10)), n = parseInt(art, 10);
  return Number.isFinite(n) && n >= ini && n <= fim;
}
// Questões e cards de cada item, calculados uma vez, na primeira abertura da tela. Item com subitens soma os deles.
let EDV_MAT = null;
function materialEdital() {
  if (EDV_MAT) return EDV_MAT;
  const proprio = new Map(), cardsP = new Map();
  for (const it of EDV.itens) {
    const res = (it.termos || []).map((t) => new RegExp(t, 'i'));
    const ok = (q) => res.every((re) => re.test((q.e || '') + ' ' + (q.r || '')));
    const s = new Set();
    for (const b of it.blocos) for (const q of POR_BLOCO.get(b) || []) if (ok(q)) s.add(q.id);
    for (const t of it.subtemas) for (const q of POR_TEMA.get(t) || []) if (ok(q)) s.add(q.id);
    for (const n of it.normas) {
      const lei = n.split(':')[0];
      for (const a of artsDe(lei)) if (casaNormaEd(n, lei, a.id)) for (const q of POR_ART.get(a.k) || []) s.add(q.id);
    }
    proprio.set(EDV_K(it), s);
    // Cards: os dos artigos do item e, quando o bloco entra inteiro (sem termos), os do bloco
    const cs = new Set();
    for (const c of TODOS_CARDS) {
      const nt = c.nota, arts = nt.ar || (nt.art ? [[nt.l || 'lgpd', nt.art]] : []);
      if (arts.some(([l, a]) => it.normas.some((n) => casaNormaEd(n, l, a))) || (!it.termos && it.blocos.includes(nt.b))) cs.add(c.id);
    }
    cardsP.set(EDV_K(it), cs);
  }
  EDV_MAT = new Map();
  for (const it of EDV.itens) {
    const k = EDV_K(it), filhos = EDV.itens.filter((f) => f.disc === it.disc && f.num.startsWith(it.num + '.'));
    const qs = new Set(proprio.get(k)), cs = new Set(cardsP.get(k));
    for (const f of filhos) { for (const x of proprio.get(EDV_K(f))) qs.add(x); for (const x of cardsP.get(EDV_K(f))) cs.add(x); }
    // Só o que o edital cobra: tira microeconomia, Convenção 108+ e os blocos fora do cargo 3 (itemNoEdital)
    EDV_MAT.set(k, { qs: [...qs].map((id) => QI.get(id)).filter((q) => q && itemNoEdital(q)), cards: [...cs].filter((id) => { const c = CI.get(id); return c && cardNoEdital(c); }), filhos: filhos.length });
  }
  return EDV_MAT;
}
// Situação do item pela régua das trilhas: firme com 70% dos itens respondidos (de 10 a 25) e 80% de acerto; fraco com
// cinco ou mais respondidos e acerto abaixo de 60%
const ROTULO_ED = { sem: 'Sem material', nao: 'Não iniciado', curso: 'Em estudo', firme: 'Firme', fraco: 'Fraco' };
function estadoItemEdital(k) {
  const m = materialEdital().get(k), qs = m.qs, n = qs.length;
  let resp = 0, certos = 0, prim = 0, primN = 0;
  for (const q of qs) {
    const r = rec(q.id);
    if (!r || r[0] < 0) continue;
    resp++; if (r[0] >= 1) certos++;
    if (r[7] != null) { primN++; prim += r[7]; }
  }
  const minimo = Math.min(n, Math.max(10, Math.min(25, Math.ceil(n * 0.7)))), acerto = resp ? certos / resp : 0;
  const marca = (S.perfil.marcasEdital || {})[k] || {};
  const status = !n ? 'sem' : !resp ? 'nao' : resp >= minimo && acerto >= 0.8 ? 'firme' : resp >= 5 && acerto < 0.6 ? 'fraco' : 'curso';
  return { n, resp, certos, acerto, prim: primN ? prim / primN : null, primN, minimo, status, cards: m.cards.length, marca, iniciado: resp > 0 || !!marca.e || !!marca.r };
}
// Disciplina do edital ↔ estimativa de itens na prova (mesma ordem em DISCIPLINAS_EDITAL e ESTIMATIVA_ITENS)
function estimativaDaDisc(sigla) { return ESTIMATIVA_ITENS[EDV.disciplinas.findIndex((d) => d.id === sigla)] || null; }
function resumoDiscEdital(sigla) {
  const its = EDV.itens.filter((i) => i.disc === sigla), est = its.map((i) => estadoItemEdital(EDV_K(i)));
  const n = its.length, ini = est.filter((e) => e.iniciado).length, firmes = est.filter((e) => e.status === 'firme').length;
  return { n, ini, firmes, fracos: est.filter((e) => e.status === 'fraco').length, sem: est.filter((e) => e.status === 'sem').length };
}
// A que mais pede atenção: itens estimados na prova × parte que falta firmar
function discPrioritariaEdital() {
  let melhor = null, mv = -1;
  for (const d of EDV.disciplinas) {
    const e = estimativaDaDisc(d.id), r = resumoDiscEdital(d.id), v = (e ? e.n : 1) * (1 - r.firmes / Math.max(1, r.n));
    if (v > mv) { mv = v; melhor = d.id; }
  }
  return melhor;
}
// Primeiro artigo citado no item (para o botão Lei)
function artigoDoItem(it) {
  for (const n of it.normas) {
    const lei = n.split(':')[0];
    const a = artsDe(lei).find((x) => casaNormaEd(n, lei, x.id));
    if (a) return a.k;
  }
  return null;
}
function nomeCurtoDisc(sigla) {
  const e = estimativaDaDisc(sigla);
  return e ? e.nome : sigla;
}
function linhaItemEdital(it, filho) {
  const k = EDV_K(it), e = estadoItemEdital(k), st = it.subtemas.find((s) => SUBTEMAS.has(s) && !SUBTEMAS.get(s).fora), art = artigoDoItem(it);
  const cls = { sem: 'st-sem', nao: 'st-novo', curso: 'st-curso', firme: 'st-dominado', fraco: 'st-fraco' }[e.status];
  const dados = e.resp ? e.resp + ' de ' + e.n + ' vistas · ' + pct(e.certos, e.resp) + '% de acerto' + (e.prim != null ? ' · ' + Math.round(e.prim * 100) + '% de primeira' : '') : e.n ? pl(e.n, 'questão', 'questões') + ' no banco' : 'nenhuma questão no banco';
  const marca = (m, rot) => '<button class="ed-marca" data-acao="ed-marca" data-k="' + esc(k) + '" data-m="' + m + '" aria-pressed="' + !!e.marca[m] + '"' + (e.marca[m] ? ' title="Marcado em ' + esc(fmtData(e.marca[m], { day: '2-digit', month: '2-digit' })) + '"' : '') + '><span class="ed-check" aria-hidden="true"></span>' + rot + '</button>';
  return '<li class="ed-item' + (filho ? ' filho' : ' pai') + '" data-k="' + esc(k) + '" data-st="' + e.status + '">' +
    '<div class="ed-item-tx"><span class="ed-num">' + esc(it.num) + '</span><span class="ed-texto">' + esc(it.texto) + '</span></div>' +
    '<div class="ed-item-meta"><span class="selo ' + cls + '">' + ROTULO_ED[e.status] + '</span><span class="pequeno mudo">' + dados + '</span></div>' +
    (it.obs ? '<p class="pequeno ed-obs">' + esc(it.obs) + '</p>' : '') +
    '<div class="ed-acoes">' +
    (e.n ? '<button class="btn pequeno primario" data-acao="ed-treinar" data-k="' + esc(k) + '">Treinar</button>' : '') +
    (st ? '<button class="linkish ed-link" data-acao="subtema" data-st="' + esc(st) + '">Aula</button>' : '') +
    (art ? '<button class="linkish ed-link" data-acao="abrir-art" data-art="' + esc(art) + '">Lei seca</button>' : '') +
    (e.cards ? '<button class="linkish ed-link" data-acao="ed-cards" data-k="' + esc(k) + '">' + pl(e.cards, 'card', 'cards') + '</button>' : '') +
    '<span class="ed-marcas">' + marca('e', 'Estudado') + marca('r', 'Revisado') + '</span></div></li>';
}
function barraEd(v) { return '<span class="barra ed-barra" aria-hidden="true"><i style="width:' + Math.round(Math.max(0, Math.min(1, v)) * 100) + '%"></i></span>'; }
function renderEditalANPD() {
  const ed = (D.mentor && D.mentor.edital) || {};
  const busca = semAcento((UI.edBusca || '').trim());
  const todos = EDV.itens.map((it) => [it, estadoItemEdital(EDV_K(it))]);
  const N = todos.length, ini = todos.filter(([, e]) => e.iniciado).length;
  const conta = (f) => todos.filter(([, e]) => f(e)).length;
  const nF = conta((e) => e.status === 'fraco'), nN = conta((e) => !e.iniciado && e.status !== 'sem'), nS = conta((e) => e.status === 'sem');
  // Sem lacunas no banco, o filtro "Sem material" some (e quem o tinha escolhido volta a ver todos)
  const filtro = UI.edFiltro === 'sem' && !nS ? 'todos' : UI.edFiltro || 'todos';
  const passa = ([it, e]) => (filtro === 'todos' || (filtro === 'fracos' && e.status === 'fraco') || (filtro === 'nao' && !e.iniciado && e.status !== 'sem') || (filtro === 'sem' && e.status === 'sem')) &&
    (!busca || semAcento(it.disc + ' ' + it.num + ' ' + it.texto + ' ' + nomeCurtoDisc(it.disc)).includes(busca));
  const filtrando = filtro !== 'todos' || !!busca;
  let html = '<div class="cab-grande cab-sub"><h1>Edital verticalizado</h1></div>' +
    '<p class="pequeno mudo ed-fonte">Conteúdo programático do Edital nº 1 – ANPD, de 18/12/2026: conhecimentos básicos (item 17.2.2) e específicos do cargo 3, qualquer formação. Os números e o texto de cada item são os do edital.</p>';

  // Resumo: quanto do edital já começou, por disciplina, com os filtros e a busca
  html += '<div class="cartao ed-resumo ed-fixo"><div class="ed-total"><span class="ed-total-n">' + ini + '<small> de ' + N + '</small></span><span class="pequeno mudo">itens do edital iniciados</span></div>' + barraEd(ini / Math.max(1, N)) +
    '<ul class="ed-discs">' + EDV.disciplinas.map((d) => {
      const r = resumoDiscEdital(d.id);
      return '<li><button class="ed-disc-lin" data-acao="ed-ir" data-disc="' + d.id + '"><span class="ed-sigla">' + d.id + '</span><span class="ed-dnome">' + esc(nomeCurtoDisc(d.id)) + '</span>' + barraEd(r.ini / Math.max(1, r.n)) + '<span class="ed-dnum">' + r.ini + '/' + r.n + '</span></button></li>';
    }).join('') + '</ul>' +
    '<div class="chips ed-filtros" role="group" aria-label="Filtrar itens">' + [['todos', 'Todos'], ['fracos', 'Fracos · ' + nF], ['nao', 'Não iniciados · ' + nN]].concat(nS ? [['sem', 'Sem material · ' + nS]] : []).map(([v, t]) => '<button class="chip" data-acao="ed-filtro" data-v="' + v + '" aria-pressed="' + (filtro === v) + '">' + t + '</button>').join('') + '</div>' +
    '<input class="busca" aria-keyshortcuts="/" id="busca-edital" type="search" autocomplete="off" placeholder="Buscar no edital: crase, encarregado, regressão, BPMN" aria-label="Buscar item do edital" value="' + esc(UI.edBusca || '') + '"></div>';

  // Lacunas: o que o edital pede e o banco ainda não tem (ou tem pouco), no topo, para não passar despercebido
  const lac = todos.filter(([, e]) => e.status === 'sem'), pouco = todos.filter(([, e]) => e.n > 0 && e.n < 5), comObs = todos.filter(([it]) => it.obs);
  if (lac.length || pouco.length || comObs.length) {
    html += '<div class="cartao ed-lacunas ed-fixo"><details data-det="ed-lacunas"' + (UI.det['ed-lacunas'] ? ' open' : '') + '><summary><b>' + (lac.length || pouco.length ? 'Lacunas do banco' : 'Normas fora da Lei seca') + '</b>' + (lac.length ? '<span class="selo st-sem">' + pl(lac.length, 'item sem material', 'itens sem material') + '</span>' : '') + (pouco.length ? '<span class="selo">' + pouco.length + ' com menos de 5 questões</span>' : '') + '</summary>' +
      (lac.length || pouco.length ? '<p class="pequeno mudo">Itens do edital sem questão no banco: estude pela norma ou pelo material do curso e marque como estudado. Os de pouco material servem para checar, não para firmar.</p>' : '') +
      (lac.length ? '<ul class="ed-lac-lista">' + lac.map(([it]) => '<li><b>' + esc(EDV_K(it)) + '</b> ' + esc(it.texto) + '</li>').join('') + '</ul>' : '') +
      (pouco.length ? '<p class="pequeno"><b>Pouco material:</b> ' + pouco.map(([it, e]) => esc(EDV_K(it)) + ' (' + e.n + ')').join(', ') + '.</p>' : '') +
      (comObs.length ? '<p class="pequeno"><b>Norma do edital fora da Lei seca:</b> ' + comObs.map(([it]) => esc(EDV_K(it))).join(', ') + ' (detalhe no item).</p>' : '') +
      '</details></div>';
  }

  // Disciplinas na ordem do edital, recolhíveis; abre a de maior peso × falta (ou, filtrando, as que têm resultado)
  const prio = discPrioritariaEdital(), abertas = UI.edAbertas || {};
  for (const d of EDV.disciplinas) {
    const itens = todos.filter(([it]) => it.disc === d.id), vis = itens.filter(passa);
    if (filtrando && !vis.length) continue;
    const e = estimativaDaDisc(d.id), r = resumoDiscEdital(d.id);
    const aberta = filtrando ? true : abertas[d.id] != null ? abertas[d.id] : d.id === prio;
    const lista = vis.map(([it]) => linhaItemEdital(it, it.num.includes('.'))).join('');
    html += '<section class="cartao ed-disc ed-fixo" id="ed-' + d.id + '"><details class="ed-d" data-disc="' + d.id + '"' + (aberta ? ' open' : '') + '><summary>' +
      '<span class="ed-dcab"><span class="ed-sigla">' + d.id + '</span><span class="ed-dtit"><b>' + esc(nomeCurtoDisc(d.id)) + '</b><span class="pequeno mudo">' + d.parte + (e ? ' · ~' + e.n + ' itens na prova (' + e.min + '–' + e.max + ')' : '') + (d.id === prio && !filtrando ? ' · <b class="ed-foco">maior peso × falta</b>' : '') + '</span></span></span>' +
      '<span class="ed-dprog">' + barraEd(r.ini / Math.max(1, r.n)) + '<span class="pequeno mudo">' + r.ini + ' de ' + r.n + ' iniciados' + (r.firmes ? ' · ' + pl(r.firmes, 'firme', 'firmes') : '') + (r.fracos ? ' · ' + pl(r.fracos, 'fraco', 'fracos') : '') + '</span></span></summary>' +
      '<p class="pequeno mudo ed-titulo-edital">' + esc(d.titulo) + ' · Edital nº 1 – ANPD, ' + (d.parte === 'P1' ? 'item 17.2.2' : 'cargo 3') + '</p>' +
      '<ul class="ed-itens">' + lista + '</ul></details></section>';
  }
  if (filtrando && !todos.some(passa)) html += '<p class="mudo">Nenhum item com esse filtro. <button class="linkish" data-acao="ed-filtro" data-v="todos">Ver todos</button></p>';

  html += cartaoProvaEdital();
  if (ed.provasTCs && ed.provasTCs.length) {
    html += '<div class="cartao"><h2>Espelhos Cebraspe para Especialista em Regulação</h2>' +
      '<div class="tabela-env"><table class="tabela"><thead><tr><th>Prova</th><th>Banca</th><th>Estrutura</th><th>O que sinaliza</th></tr></thead><tbody>' +
      ed.provasTCs.map((p) => '<tr><td><b>' + esc(p.prova) + '</b></td><td class="mono">' + esc(p.banca) + '</td><td class="pequeno">' + esc(p.est) + '</td><td class="pequeno mudo">' + esc(p.sinal) + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  }
  if (ed.naoCaiu && ed.naoCaiu.length) {
    html += '<div class="cartao"><h2>O que não priorizar no estudo</h2><ul class="lista-cb">' + ed.naoCaiu.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></div>';
  }
  return html;
}
// Treinar um item: até 20 questões dele, na ordem de sempre (vencidas, novas, lista curta)
function treinarItemEdital(k) {
  const m = materialEdital().get(k);
  if (!m || !m.qs.length) { avisar('!', 'Sem questões', 'Este item ainda não tem questões no banco.'); return; }
  let ids = selecionar(m.qs, 20, 'mistas').map((q) => q.id);
  if (!ids.length) ids = embaralhar(m.qs.map((q) => q.id)).slice(0, 20);
  iniciarSessao({ modo: 'treino', ids, titulo: 'Edital · ' + k, chave: 'edital:' + k });
}
function cardsItemEdital(k) {
  const m = materialEdital().get(k);
  if (!m || !m.cards.length) return;
  iniciarCards(m.cards, 'Cards · ' + k);
}
function marcarItemEdital(k, m) {
  const ms = (S.perfil.marcasEdital ||= {}), x = (ms[k] ||= {});
  if (x[m]) delete x[m]; else x[m] = hojeISO();
  if (!Object.keys(x).length) delete ms[k];
  Store.salvar('perfil');
}
