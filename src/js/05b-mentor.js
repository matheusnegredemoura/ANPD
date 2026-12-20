/* ================= Mentor: padrão de erro, dose da manhã, anistia e carta ================= */
// Pedido de 12/2026, guiado pelos dados de uso: 1.446 de 1.448 itens vencidos (1.117 deles nunca errados, no nível 3
// ou mais), 57 itens errados três vezes ou mais, quase sempre no mesmo artigo, acerto caindo de 76% para 68% do 21º
// item do dia em diante e estudo à noite, cansado. Quatro respostas: a anistia (os dominados nunca errados saem da
// fila de uma vez e voltam espalhados), o padrão detectado (erro crônico pede o artigo, não mais uma volta do item), a
// dose da manhã (20 minutos de um toque, na hora de mais energia) e a carta do mentor no topo de Hoje.

// Tempo em milissegundos contados no mesmo eixo de HOJE() (dia local como número): marcas de erro, de acerto e de
// leitura comparáveis entre si e com os registros antigos, que só guardam o dia
const DIA_MS = 864e5;
function agoraT() { const n = new Date(); return HOJE() * DIA_MS + (((n.getHours() * 60 + n.getMinutes()) * 60 + n.getSeconds()) * 1000 + n.getMilliseconds()); }

/* ---------- Anistia da revisão ---------- */
// Uma vez só (marca em S.perfil.anistia): os dominados nunca errados e sem dúvida que venceram ganham uma nova data,
// espalhada por igual nos 42 dias seguintes (ou até a véspera da prova, se vier antes), na ordem em que venceram. A
// fila de mais de mil itens deixava de lado os 300 erros, que são o que mais rende rever. Com menos de ANISTIA_MIN
// elegíveis a fila não está travada e nada muda (a marca fica do mesmo jeito: a migração não volta).
const ANISTIA_DIAS = 42, ANISTIA_MIN = 50;
function migrarAnistia() {
  if (S.perfil.anistia) return 0;
  const hoje = HOJE();
  const el = Object.entries(S.itens).filter(([id, r]) => r && r[0] >= 3 && !(r[3] > 0) && !(r[5] > 0) && !(r[6] > 0) && r[1] <= hoje && QI.has(id) && !SEM_REPETICAO.has(id));
  S.perfil.anistia = hojeISO();
  if (el.length >= ANISTIA_MIN) {
    const falta = diaNum(dataProva()) - hoje - 3, dias = Math.max(1, falta >= 7 ? Math.min(ANISTIA_DIAS, falta) : ANISTIA_DIAS);
    el.sort((a, b) => a[1][1] - b[1][1]);
    el.forEach(([id, r], i) => {
      const x = r.slice();
      x[1] = hoje + 1 + Math.floor((i * dias) / el.length);
      S.itens[id] = x;
      Store.itensSujos.add(parteItem(id));
    });
    Store.salvar('itens');
  }
  Store.salvar('perfil');
  return el.length >= ANISTIA_MIN ? el.length : 0;
}
// Errado ou respondido com dúvida: na revisão do dia, vem antes dos outros
function prioritario(q) { const r = rec(q.id); return !!r && (r[3] > 0 || r[5] > 0 || r[6] > 0); }

/* ---------- Padrão detectado ---------- */
// Ponto: o artigo do item (ou, sem artigo, a aula do subtema). Ponto crônico: tem item errado três vezes ou mais, ou
// dois itens diferentes errados. Estado: "ler" (o último erro veio depois da última leitura), "refazer" (leu depois do
// erro e ainda não acertou nada dele) e "resolvido" (acertou depois de ler). Item crônico de ponto em "ler" sai da
// revisão até a leitura: repetir o item que você erra três vezes treina a lembrança da frase, e não a regra.
const CRONICO = 3;
function pontoDe(q) {
  if (!q || SEM_REPETICAO.has(q.id)) return null;
  if (q.art && LEIS[q.l] && ARTI.get(chave(q.l, q.art))) return chave(q.l, q.art);
  if (q.tm && SUBTEMAS.get(q.tm)) return 'tm:' + q.tm;
  return null;
}
function tituloPonto(k) {
  if (k.startsWith('tm:')) { const st = SUBTEMAS.get(k.slice(3)); return 'Aula ' + (st ? st.nome : k.slice(3)); }
  const a = ARTI.get(k);
  return rotuloArt(k) + (a ? (a.lei === 'lgpd' ? ' da LGPD' : ' · ' + LEIS[a.lei].curto) : '');
}
// Marcas com hora: erro e acerto por ponto (registrar), leitura por ponto (marcarLido, aula aberta)
function notarPonto(q, ok) {
  const k = pontoDe(q);
  if (!k || ok == null) return;
  const m = S.perfil.pontoMarcas || {}, x = m[k] ? m[k].slice() : [0, 0];
  // Acerto só importa em ponto com erro (marcado aqui ou nos registros dos itens): o mapa não cresce com todo artigo
  if (ok) { if (!x[0] && !pontos().has(k)) return; x[1] = agoraT(); } else x[0] = agoraT();
  S.perfil.pontoMarcas = Object.assign({}, m, { [k]: x });
  pontosCache = null;
}
function notarLeitura(k) {
  if (!k) return;
  S.perfil.leitura = Object.assign({}, S.perfil.leitura, { [k]: agoraT() });
  pontosCache = null;
}
// Marcas com mais de 90 dias saem (o ponto continua calculado pelos registros dos itens)
function podarMarcas() {
  const limite = (HOJE() - 90) * DIA_MS;
  for (const campo of ['pontoMarcas', 'leitura']) {
    const m = S.perfil[campo];
    if (!m) continue;
    const vivo = Object.entries(m).filter(([, v]) => Math.max(...[].concat(v)) >= limite);
    if (vivo.length < Object.keys(m).length) S.perfil[campo] = Object.fromEntries(vivo);
  }
}
let pontosCache = null;
function pontos() {
  if (pontosCache) return pontosCache;
  const por = new Map();
  for (const [id, r] of Object.entries(S.itens)) {
    if (!r || !(r[3] > 0)) continue;
    const q = QI.get(id), k = q && pontoDe(q);
    if (k) (por.get(k) || por.set(k, []).get(k)).push([q, r]);
  }
  // Último dia de leitura de cada artigo pelos registros sem hora: a lista do dia (14 dias) e a primeira leitura
  const diaLido = new Map(), marca = (k, d) => { if (!(diaLido.get(k) >= d)) diaLido.set(k, d); };
  for (const [k, iso] of Object.entries(S.perfil.lidos || {})) marca(k, diaNum(iso));
  for (const [iso, d] of Object.entries(S.perfil.dias || {})) for (const k of (d && d.a) || []) marca(k, diaNum(iso));
  for (const [st, iso] of Object.entries(S.perfil.trilha || {})) marca('tm:' + st, diaNum(iso));
  const out = new Map(), marcas = S.perfil.pontoMarcas || {}, leit = S.perfil.leitura || {};
  for (const [k, xs] of por) {
    const cron = xs.filter(([, r]) => r[3] >= CRONICO).length;
    if (!cron && xs.length < 2) continue;
    const m = marcas[k] || [0, 0];
    let erroT = m[0] || 0, acertoT = m[1] || 0;
    for (const [, r] of xs) {
      // Sem marca com hora: o erro foi no último dia respondido (nível 0) ou antes dele; o acerto, no último dia
      erroT = Math.max(erroT, (r[0] === 0 ? r[4] : r[4] - 1) * DIA_MS);
      if (r[0] >= 1) acertoT = Math.max(acertoT, r[4] * DIA_MS + 1);
    }
    // Leitura só com o dia conta como do fim dele: no mesmo dia do erro, vale como lida depois
    let lerT = leit[k] || 0;
    const dl = diaLido.get(k);
    if (dl != null && dl > Math.floor(lerT / DIA_MS)) lerT = Math.max(lerT, (dl + 1) * DIA_MS - 1);
    const estado = erroT > lerT ? 'ler' : acertoT > lerT ? 'resolvido' : 'refazer';
    xs.sort((a, b) => b[1][3] - a[1][3]);
    out.set(k, { k, estado, erros: xs.reduce((s, [, r]) => s + r[3], 0), n: xs.length, cron, itens: xs.map(([q]) => q.id), erroT, titulo: tituloPonto(k) });
  }
  pontosCache = out;
  if (typeof queueMicrotask === 'function') queueMicrotask(() => { pontosCache = null; }); else setTimeout(() => { pontosCache = null; }, 0);
  return out;
}
// Item crônico de ponto ainda não lido depois do último erro: fora da revisão e das sessões
function foraAteLer(id) {
  const r = rec(id);
  if (!r || !(r[3] >= CRONICO)) return false;
  const p = pontos().get(pontoDe(QI.get(id)));
  return !!p && p.estado === 'ler';
}
const ORDEM_ESTADO = { ler: 0, refazer: 1, resolvido: 2 };
function pontosOrdenados() { return [...pontos().values()].sort((a, b) => b.erros - a.erros || b.erroT - a.erroT); }
function pontoUrgente() {
  return [...pontos().values()].filter((p) => p.estado !== 'resolvido').sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || b.cron - a.cron || b.erros - a.erros || b.erroT - a.erroT)[0] || null;
}
const ROTULO_ESTADO = { ler: 'Ler', refazer: 'Refazer', resolvido: 'Resolvido' };
function frasePonto(p) { return p.titulo + ': ' + pl(p.erros, 'erro', 'erros') + ' em ' + pl(p.n, 'item', 'itens'); }
function cartaoPadrao() {
  const p = pontoUrgente();
  if (!p) return '';
  const abertos = [...pontos().values()].filter((x) => x.estado !== 'resolvido').length, total = pontos().size;
  const ler = p.estado === 'ler';
  return '<div class="cartao padrao" data-ponto="' + esc(p.k) + '"><span class="rotulo">Padrão detectado</span>' +
    '<h2>' + esc(frasePonto(p)) + '</h2>' +
    '<p>' + (ler ? 'Repetir não está resolvendo. Leia o ' + (p.k.startsWith('tm:') ? 'resumo da aula' : 'artigo') + ' (2 min) e depois refaça.' : 'Você já leu. Agora refaça ' + (p.n === 1 ? 'o item' : 'os ' + p.n + ' itens') + ', em questões novas quando houver.') + '</p>' +
    '<div class="linha-btns">' + (ler
      ? '<button class="btn primario" data-acao="ponto-ler" data-k="' + esc(p.k) + '">' + (p.k.startsWith('tm:') ? 'Ler a aula' : 'Ler o artigo') + '</button>'
      : '<button class="btn primario" data-acao="ponto-refazer" data-k="' + esc(p.k) + '">' + esc(rotuloPausa('ponto:' + p.k, 'Refazer agora · ' + pl(p.n, 'item', 'itens'))) + '</button>') +
    (total > 1 ? '<button class="linkish" data-acao="pontos-folha">Ver os ' + total + ' pontos</button>' : '') + '</div>' +
    (abertos > 1 ? '<p class="pequeno mudo">' + pl(abertos - 1, 'outro ponto espera', 'outros pontos esperam') + ' leitura ou nova tentativa.</p>' : '') + '</div>';
}
function folhaPontos() {
  const ps = pontosOrdenados();
  const n = (e) => ps.filter((p) => p.estado === e).length;
  let html = cabFolha('Padrão detectado', pl(ps.length, 'ponto', 'pontos') + ' onde o erro se repete') +
    '<p class="mudo">Ordenados pelo número de erros. Item errado ' + CRONICO + ' vezes ou mais sai da revisão até você ler o ponto; depois da leitura ele volta, e o acerto resolve o ponto.</p>' +
    '<p class="pequeno">' + n('ler') + ' para ler · ' + n('refazer') + ' para refazer · ' + n('resolvido') + ' ' + (n('resolvido') === 1 ? 'resolvido' : 'resolvidos') + '</p><ol class="lista-pontos">';
  for (const p of ps) {
    html += '<li class="ponto-' + p.estado + '"><div><b>' + esc(p.titulo) + '</b><span class="pequeno mudo">' + pl(p.erros, 'erro', 'erros') + ' em ' + pl(p.n, 'item', 'itens') + (p.cron ? ' · ' + pl(p.cron, 'crônico', 'crônicos') : '') + '</span></div>' +
      '<span class="estado-ponto">' + ROTULO_ESTADO[p.estado] + '</span>' +
      (p.estado === 'resolvido' ? '' : '<button class="btn pequeno' + (p.estado === 'ler' ? '' : ' primario') + '" data-acao="' + (p.estado === 'ler' ? 'ponto-ler' : 'ponto-refazer') + '" data-k="' + esc(p.k) + '">' + (p.estado === 'ler' ? 'Ler' : 'Refazer') + '</button>') + '</li>';
  }
  abrirFolha(html + '</ol>', 'Padrão detectado');
}
// Ler o ponto: o artigo numa folha por cima de Hoje (com seus erros grifados) e o botão para refazer em seguida; sem
// artigo, a aula do subtema
function lerPonto(k) {
  const p = pontos().get(k);
  if (k.startsWith('tm:')) { notarLeitura(k); Store.salvar('perfil'); folhaAula(k.slice(3)); if (UI.vista === 'hoje') renderHoje(); return; }
  if (!ARTI.get(k)) return;
  marcarLido(k);
  const n = p ? p.n : 0;
  abrirFolha(cabFolha('Padrão detectado', p ? frasePonto(p) : tituloPonto(k)) + htmlArtInline(k, p ? p.itens[0] : null, null, 'folha-ponto') +
    (n ? '<div class="linha-btns fim-folha"><button class="btn primario" data-acao="ponto-refazer" data-k="' + esc(k) + '">Li. Refazer ' + (n === 1 ? 'o item' : 'os ' + n + ' itens') + '</button></div>' : ''), 'Leitura: ' + tituloPonto(k));
  // Por trás da folha, Hoje já mostra o ponto como lido (o item crônico volta à revisão)
  if (UI.vista === 'hoje') renderHoje();
}
// Da folha direto para a sessão: a camada troca sem passar pelo histórico (fechar a folha pede uma volta assíncrona,
// e a sessão aberta no mesmo toque empilhava outra; ao concluir, a volta extra saía do painel)
function daFolhaParaSessao(abrir) {
  const f = document.getElementById('folha');
  if (!f.hidden) { f.hidden = true; f.innerHTML = ''; UI.folhaAula = null; }
  abrir();
  trancarFundo();
  sincronizarHistorico();
}
function refazerPonto(k) {
  const p = pontos().get(k);
  if (!p) { fecharFolha(); return; }
  daFolhaParaSessao(() => iniciarSessao({ modo: 'treino', ids: embaralhar(p.itens.slice()), gemeos: true, titulo: 'Refazer · ' + p.titulo, chave: 'ponto:' + k }));
}
// Nota depois de errar um item crônico ainda não lido: ele sai da revisão até a leitura
function notaPadrao(q) {
  const orig = (sessao && sessao.gemeos && sessao.gemeos[q.id]) || q.id, r = rec(orig) || rec(q.id);
  const k = pontoDe(QI.get(orig) || q), p = k && pontos().get(k);
  if (!r || !(r[3] >= CRONICO) || !p || p.estado !== 'ler') return '';
  const btn = k.startsWith('tm:') ? '<button class="btn pequeno" data-acao="aula-folha" data-id="' + esc(k.slice(3)) + '">Ler a aula</button>' : botaoArt(k, q.id, 'Ler o artigo agora');
  return '<div class="nota-padrao" role="status"><b>' + pl(r[3], 'erro', 'erros') + ' neste item.</b> Ele sai da revisão até você ler ' + (k.startsWith('tm:') ? 'a aula' : 'o ' + esc(nomeArt(k))) + ': repetir não está resolvendo. Depois da leitura ele volta.<div class="linha-btns">' + btn + '</div></div>';
}

/* ---------- Dose da manhã ---------- */
// Um toque: o artigo do ponto mais urgente (ou do erro mais recente) e 15 questões. Até 7 erradas ou com dúvida já
// vencidas; o resto, inéditas, repartidas pelo peso da disciplina na prova vezes o quanto dela ainda não foi visto,
// com pelo menos 4 de línguas (dois itens de um texto de português e dois de um de inglês) e no máximo 2 de LGPD, que
// já tem 62% das respostas. Itens reais primeiro. À noite, sem a dose feita, a versão mínima: 5 erradas.
const DOSE_N = 15, DOSE_ERROS = 7, DOSE_LINGUAS = 4, DOSE_LGPD = 2, DOSE_MIN = 5, HORA_NOITE = 17;
function chaveDose(h) { return 'dose:' + (h || hojeISO()); }
function chaveDoseMin(h) { return 'dose-min:' + (h || hojeISO()); }
function doseFeita() { return !!(S.perfil.feitos[chaveDose()] || S.perfil.feitos[chaveDoseMin()]); }
function discDe(q) { return (BI.get(q.b) || {}).disciplina; }
function livreParaDose(q) { const r = rec(q.id); return (!r || r[0] < 0) && !RESERVA_MEDIDA.has(q.id) && !q.al; }
function errosParaDose(n, usados, soVencidos) {
  const hoje = HOJE();
  return Q.filter((q) => {
    const r = rec(q.id);
    if (!r || usados.has(q.id) || SEM_REPETICAO.has(q.id) || !(r[3] > 0 || r[5] > 0 || r[6] > 0) || foraAteLer(q.id)) return false;
    return !soVencidos || r[1] <= hoje;
  }).sort((a, b) => rec(b.id)[3] - rec(a.id)[3] || rec(b.id)[4] - rec(a.id)[4]).slice(0, n);
}
// Dois itens de um mesmo texto do bloco (preferindo texto de prova real e ainda não lido)
function textoDaDose(bloco, k, usados) {
  const livres = (POR_BLOCO.get(bloco) || []).filter((q) => livreParaDose(q) && !usados.has(q.id));
  const grupos = new Map();
  for (const q of livres) if (q.ap != null) (grupos.get(q.ap) || grupos.set(q.ap, []).get(q.ap)).push(q);
  const textos = embaralhar([...grupos.values()].filter((g) => g.length >= k)).sort((a, b) => b.some((q) => q.o) - a.some((q) => q.o));
  const out = textos.length ? textos[0].slice(0, k) : embaralhar(livres).sort((a, b) => !!b.o - !!a.o).slice(0, k);
  out.forEach((q) => usados.add(q.id));
  return out;
}
function selecionarDose() {
  const usados = new Set(), out = [];
  const erros = errosParaDose(DOSE_ERROS * 3, usados, true);
  let lgpd = 0;
  for (const q of erros) {
    if (out.length >= DOSE_ERROS) break;
    if (discDe(q) === 'lgpd') { if (lgpd >= DOSE_LGPD) continue; lgpd++; }
    out.push(q); usados.add(q.id);
  }
  const linguas = textoDaDose('portugues', DOSE_LINGUAS / 2, usados).concat(textoDaDose('ingles', DOSE_LINGUAS / 2, usados));
  const resto = DOSE_N - out.length - linguas.length;
  // Prioridade de cada disciplina: peso na prova × (1 − parte do banco dela já vista)
  const vistos = {}, total = {};
  for (const q of Q) { const d = discDe(q); if (!d || d === 'linguas' || q.al) continue; total[d] = (total[d] || 0) + 1; const r = rec(q.id); if (r && r[0] >= 0) vistos[d] = (vistos[d] || 0) + 1; }
  const pesos = Object.keys(total).filter((d) => d !== 'lgpd' || lgpd < DOSE_LGPD).map((d) => [d, ((PONTOS_DISC[d] || 0) / (PONTOS_PROVA || 1)) * (1 - (vistos[d] || 0) / total[d])]).filter(([, w]) => w > 0);
  const cotas = repartir(resto, pesos);
  if (cotas.lgpd > DOSE_LGPD - lgpd) {
    const sobra = cotas.lgpd - (DOSE_LGPD - lgpd), alvo = pesos.filter(([d]) => d !== 'lgpd').sort((a, b) => b[1] - a[1])[0];
    cotas.lgpd = DOSE_LGPD - lgpd;
    if (alvo) cotas[alvo[0]] = (cotas[alvo[0]] || 0) + sobra;
  }
  const estudados = blocosEstudados(), ineditos = [];
  const daDisc = (d) => { const de = (b) => (BI.get(b) || {}).disciplina === d, bs = estudados.concat(BLOCOS_BASICOS).filter(de); return [...new Set(bs.length ? bs : BLOCOS.map((b) => b.id).filter(de))].flatMap((b) => POR_BLOCO.get(b) || []); };
  for (const [d, k] of Object.entries(cotas)) {
    if (k <= 0) continue;
    let pool = daDisc(d).filter((q) => livreParaDose(q) && !usados.has(q.id));
    if (pool.length < k) pool = pool.concat(Q.filter((q) => discDe(q) === d && livreParaDose(q) && !usados.has(q.id) && !pool.includes(q)));
    embaralhar(pool).sort((a, b) => !!b.o - !!a.o).slice(0, k).forEach((q) => { usados.add(q.id); ineditos.push(q); });
  }
  // Faltou inédito (banco visto): completa com mais erros, sem passar do teto de LGPD
  let falta = DOSE_N - out.length - linguas.length - ineditos.length;
  if (falta > 0) for (const q of errosParaDose(falta * 3, usados, false)) {
    if (falta <= 0) break;
    if (discDe(q) === 'lgpd' && lgpd >= DOSE_LGPD) continue;
    if (discDe(q) === 'lgpd') lgpd++;
    out.push(q); usados.add(q.id); falta--;
  }
  return embaralhar(out).concat(embaralhar(ineditos), linguas);
}
// Artigo da dose: o do ponto mais urgente com artigo; senão, o do erro mais recente
function artigoDaDose() {
  const p = [...pontos().values()].filter((x) => x.estado === 'ler' && !x.k.startsWith('tm:')).sort((a, b) => b.cron - a.cron || b.erros - a.erros || b.erroT - a.erroT)[0];
  if (p) return { k: p.k, q: p.itens[0], motivo: frasePonto(p) };
  let melhor = null;
  for (const [id, r] of Object.entries(S.itens)) {
    if (!r || !(r[3] > 0) || r[0] !== 0) continue;
    const q = QI.get(id), k = q && pontoDe(q);
    if (k && !k.startsWith('tm:') && (!melhor || r[4] > melhor.d)) melhor = { k, q: id, d: r[4] };
  }
  return melhor ? { k: melhor.k, q: melhor.q, motivo: 'Seu erro mais recente' } : null;
}
function abrirDose() {
  const k = chaveDose();
  if (pausaDe(k) && retomarPausa(k)) return;
  const a = artigoDaDose();
  if (!a) { comecarDose(); return; }
  marcarLido(a.k);
  abrirFolha(cabFolha('Dose da manhã · 1 de 2', 'Antes das questões: ' + nomeArt(a.k)) + '<p class="pequeno mudo">' + esc(a.motivo) + '. Dois minutos de leitura; as questões vêm em seguida.</p>' +
    htmlArtInline(a.k, a.q, null, 'folha-dose') +
    '<div class="linha-btns fim-folha"><button class="btn primario" data-acao="dose-comecar">Começar as ' + DOSE_N + ' questões</button></div>', 'Dose da manhã: leitura');
}
function comecarDose() {
  const itens = selecionarDose();
  if (!itens.length) { fecharFolha(); avisar('!', 'Sem itens', 'Não há questões para a dose agora.'); return; }
  daFolhaParaSessao(() => iniciarSessao({ modo: 'treino', ids: itens.map((q) => q.id), gemeos: true, titulo: 'Dose da manhã', dia: chaveDose(), novo: true }));
}
function comecarDoseMinima() {
  const k = chaveDoseMin();
  if (pausaDe(k) && retomarPausa(k)) return;
  const itens = errosParaDose(DOSE_MIN, new Set(), true);
  if (itens.length < DOSE_MIN) errosParaDose(DOSE_MIN - itens.length, new Set(itens.map((q) => q.id)), false).forEach((q) => itens.push(q));
  if (!itens.length) { comecarDose(); return; }
  iniciarSessao({ modo: 'treino', ids: embaralhar(itens).map((q) => q.id), gemeos: true, titulo: 'Dose mínima', dia: k, novo: true });
}
function cards5min() {
  const ids = cardsVencidos().slice(0, 12).map((c) => c.id);
  if (!ids.length) { avisar('C', 'Nenhum card vencido', 'Os cards de hoje já estão em dia. Descanse.'); return; }
  iniciarCards(ids, '5 minutos de cards');
}
// Área da dose no topo de Hoje: de manhã e à tarde, o botão grande; feita e depois das 17h, "Hoje já valeu"; à noite
// sem ela, a versão mínima
function areaDose() {
  const hora = new Date().getHours(), feita = doseFeita(), d = S.perfil.dias[hojeISO()] || {};
  const resumo = (d.r || 0) ? pl(d.r, 'item', 'itens') + ' hoje · ' + pct(d.c || 0, d.r) + '% de acerto' : '';
  if (feita && hora >= HORA_NOITE) {
    return '<div class="dose feita"><span class="rotulo">Hoje já valeu</span><b class="dose-tit">Dose feita.</b>' + (resumo ? '<span class="dose-sub">' + resumo + '</span>' : '') +
      '<span class="dose-sub">Descanse: amanhã cedo rende mais que agora.</span><div class="linha-btns"><button class="btn" data-acao="cards-5min">5 minutos de cards</button></div></div>';
  }
  if (feita) {
    return '<div class="dose feita"><span class="rotulo">Dose feita</span><b class="dose-tit">O essencial de hoje está feito.</b>' + (resumo ? '<span class="dose-sub">' + resumo + '</span>' : '') +
      '<span class="dose-sub">Sobrou energia? O roteiro do plano está em Mais do dia.</span></div>';
  }
  const pDose = pausaDe(chaveDose()), pMin = pausaDe(chaveDoseMin());
  // Noite de um dia que já rendeu sem a dose (o simulado do sábado, uma sessão do plano): nada de "Cansado? Cinco
  // itens bastam" depois de 120 itens; a dose mínima fica como opção
  if (hora >= HORA_NOITE && !pDose && !pMin && (d.r || 0) >= DOSE_N) {
    return '<div class="dose rendeu"><span class="rotulo">Noite</span><b class="dose-tit">O dia já rendeu.</b><span class="dose-sub">' + resumo + '</span>' +
      '<span class="dose-sub">Descanse: amanhã cedo, a dose inteira.</span><button class="linkish dose-alt" data-acao="dose-minima">Ainda assim, 5 dos que você errou</button></div>';
  }
  if (hora >= HORA_NOITE && !pDose) {
    return '<div class="dose noite"><span class="rotulo">Noite</span><b class="dose-tit">Cansado? Cinco itens bastam.</b><span class="dose-sub">Só os que você errou. Amanhã cedo, a dose inteira.</span>' +
      '<button class="btn primario dose-btn" data-acao="dose-minima">' + esc(pMin ? 'Continuar · ' + resumoPausa(pMin) : 'Dose mínima · 5 itens') + '</button>' +
      '<button class="linkish dose-alt" data-acao="dose">Prefiro a dose inteira (20 min)</button></div>';
  }
  return '<div class="dose"><button class="btn primario dose-btn" data-acao="dose">' + esc(pDose ? 'Continuar a dose · ' + resumoPausa(pDose) : (hora < 12 ? 'Dose da manhã' : 'Dose de hoje') + ' · 20 min') + '</button>' +
    '<span class="dose-sub">1 artigo, ' + DOSE_N + ' questões e línguas, num toque.</span></div>';
}

// "Mais do dia" aberto ou recolhido: escolha deste aparelho (fica no armazenamento local, não na conta); sem escolha,
// aberto no monitor, onde há espaço para as colunas, e recolhido no celular
function maisDoDiaAberto() { return UI.maisDia != null ? !!UI.maisDia : TELA_LARGA.matches; }

/* ---------- Carta do mentor ---------- */
// dados/carta.json, embutida pelo build: aparece no topo de Hoje no dia da data e no seguinte
function cartaMentor() {
  const c = D.carta;
  if (!c || !Array.isArray(c.linhas) || !c.linhas.length) return '';
  const h = HOJE(), d = diaNum(c.data);
  if (!(d === h || d === h - 1)) return '';
  return '<div class="cartao carta"><span class="rotulo">Carta do mentor · ' + esc(fmtData(c.data, { day: 'numeric', month: 'long' })) + '</span><ul>' + c.linhas.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul></div>';
}

/* ---------- Cansaço na sessão ---------- */
// Depois de 15 respostas na sessão, se os últimos 10 tiverem 50% de acerto ou menos, um aviso (uma vez por sessão)
const CANSACO_SESSAO_MIN = 15, CANSACO_SESSAO_JANELA = 10, CANSACO_SESSAO_LIMITE = 0.5;
function notarCansacoSessao(id, ok) {
  if (!sessao || ok == null) return;
  sessao.hist = ((sessao.hist || '') + (ok ? '1' : '0')).slice(-40);
  sessao.nResp = (sessao.nResp || 0) + 1;
  if (sessao.cansouEm || sessao.nResp < CANSACO_SESSAO_MIN) return;
  const u = sessao.hist.slice(-CANSACO_SESSAO_JANELA), ac = u.split('1').length - 1;
  if (ac / CANSACO_SESSAO_JANELA <= CANSACO_SESSAO_LIMITE) sessao.cansouEm = { id, pct: Math.round((ac / CANSACO_SESSAO_JANELA) * 100) };
}
function avisoCansacoSessao(id) {
  const c = sessao && sessao.cansouEm;
  if (!c || c.id !== id || sessao.cansouFechado) return '';
  return '<div class="cartao cansaco-sessao" role="status"><b>Seus últimos 10 caíram para ' + c.pct + '%.</b><p>Parar agora rende mais que continuar. O que você respondeu já está salvo.</p>' +
    '<div class="linha-btns"><button class="btn primario" data-acao="cansaco-encerrar">Encerrar</button><button class="btn" data-acao="cansaco-continuar">Continuar</button></div></div>';
}
function encerrarPorCansaco() {
  if (!sessao) return;
  sessao.ids = sessao.ids.slice(0, sessao.i + 1);
  finalizar();
}
