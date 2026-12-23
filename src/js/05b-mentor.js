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
// espalhada por igual nos dias seguintes, na ordem em que venceram. A fila de mais de mil itens deixava de lado os
// 300 erros, que são o que mais rende rever. Com menos de ANISTIA_MIN elegíveis a fila não está travada e nada muda (a
// marca fica do mesmo jeito: a migração não volta).
// Versão 2 (auditoria de 4 meses simulados, 12/2026): a primeira anistia espalhava em 42 dias, uns 25 itens por dia,
// mas o teto de manutenção é de uns 10: os dominados vencidos foram de 207 a 2.737. Agora os dias são os que cabem no
// teto (itens ÷ teto, no mínimo 42), até 3 dias antes da prova. Quem já passou pela primeira (anistiaV menor que 2)
// tem os dominados nunca errados dos próximos 42 dias reespalhados, só se passarem do teto diário.
const ANISTIA_DIAS = 42, ANISTIA_MIN = 50, ANISTIA_VERSAO = 2;
function diasParaEspalhar(n, teto) {
  const falta = diaNum(dataProva()) - HOJE() - 3, precisa = Math.max(ANISTIA_DIAS, Math.ceil(n / Math.max(1, teto)));
  return Math.max(1, falta >= 7 ? Math.min(precisa, falta) : precisa);
}
function migrarAnistia() {
  if (S.perfil.anistia && (S.perfil.anistiaV || 0) >= ANISTIA_VERSAO) return 0;
  const hoje = HOJE(), teto = tetoManutencao(), primeira = !S.perfil.anistia;
  const dominado = ([id, r]) => r && r[0] >= 3 && !(r[3] > 0) && !(r[5] > 0) && !(r[6] > 0) && QI.has(id) && !SEM_REPETICAO.has(id);
  const el = Object.entries(S.itens).filter((x) => dominado(x) && x[1][1] <= hoje + (primeira ? 0 : ANISTIA_DIAS));
  if (primeira) S.perfil.anistia = hojeISO();
  S.perfil.anistiaV = ANISTIA_VERSAO;
  const espalha = primeira ? el.length >= ANISTIA_MIN : el.length > teto * ANISTIA_DIAS;
  if (espalha) {
    const dias = diasParaEspalhar(el.length, teto);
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
  return espalha ? el.length : 0;
}
// Fila de manutenção sem acúmulo: a cada abertura, os dominados vencidos que passam de FILA_DIAS dias de teto ganham
// uma nova data, espalhada a partir de uma semana, no ritmo do teto (e até 2 dias antes da prova). Foram acertados três
// vezes ou mais: esperar mais uns dias custa pouco, e uma fila de milhares escondia os erros. Ficam na fila os que já
// foram errados ou respondidos com dúvida e, entre os outros, os que venceram há menos tempo (os mais frescos rendem
// mais por revisão). Devolve quantos foram reagendados.
const FILA_DIAS = 3, FILA_FOLGA = 7;
function aliviarFila() {
  const teto = tetoManutencao(), cabe = teto * FILA_DIAS, hoje = HOJE();
  const fila = Q.filter((q) => itemNoEdital(q) && dominadoVencido(q.id));
  if (fila.length <= cabe) return 0;
  fila.sort((a, b) => prioritario(b) - prioritario(a) || rec(b.id)[1] - rec(a.id)[1]);
  const sai = fila.slice(cabe), lim = diaNum(dataProva()) - hoje - 2;
  let dias = Math.max(14, Math.ceil(sai.length / teto));
  if (lim > FILA_FOLGA) dias = Math.min(dias, lim - FILA_FOLGA + 1);
  // perto da prova (ou depois dela), a folga é a de sempre
  sai.sort((a, b) => rec(a.id)[1] - rec(b.id)[1]).forEach((q, i) => {
    const x = rec(q.id).slice();
    x[1] = hoje + FILA_FOLGA + Math.floor((i * dias) / sai.length);
    if (lim >= 1 && lim <= FILA_FOLGA) x[1] = hoje + lim;
    S.itens[q.id] = x;
    Store.itensSujos.add(parteItem(q.id));
  });
  Store.salvar('itens');
  return sai.length;
}
// Errado ou respondido com dúvida: na revisão do dia, vem antes dos outros
function prioritario(q) { const r = rec(q.id); return !!r && (r[3] > 0 || r[5] > 0 || r[6] > 0); }

/* ---------- Padrão detectado ---------- */
// Ponto: o artigo do item (ou, sem artigo, a aula do subtema). Ponto crônico: tem item errado três vezes ou mais, ou
// dois itens diferentes errados. Estado: "ler" (errou e ainda não leu), "refazer" (leu e ainda não respondeu o
// bastante) e "resolvido". Item crônico de ponto em "ler" sai da revisão até a leitura: repetir o item que você erra
// três vezes treina a lembrança da frase, e não a regra.
// Depois de uma leitura contam só as respostas dadas desde ela (12/2026: na simulação de 4 meses, um ponto voltava a
// "ler" a cada nova errada e só se resolvia acertando todos os itens; houve ponto lido 13 vezes, com "70 erros em 15
// itens" no título): PONTO_ACERTO de acerto em pelo menos PONTO_MIN respostas resolve; PONTO_RELER erros pedem nova
// leitura. Leitura sem contagem (marcas antigas) segue a regra anterior: errou depois de ler, ler de novo.
const CRONICO = 3, PONTO_MIN = 4, PONTO_ACERTO = 0.8, PONTO_RELER = 3;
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
// Momento da última leitura do ponto: a marca com hora (marcarLido, aula aberta) ou, nos registros só com o dia (a lista
// do dia, a primeira leitura, a trilha), o fim do dia: no mesmo dia do erro, vale como lida depois
function momentoLeitura(k) {
  let t = (S.perfil.leitura || {})[k] || 0, dl = -Infinity;
  const marca = (iso) => { const d = diaNum(iso); if (d > dl) dl = d; };
  const lidos = S.perfil.lidos || {};
  if (lidos[k]) marca(lidos[k]);
  for (const [iso, d] of Object.entries(S.perfil.dias || {})) if (d && Array.isArray(d.a) && d.a.includes(k)) marca(iso);
  if (k.startsWith('tm:') && (S.perfil.trilha || {})[k.slice(3)]) marca(S.perfil.trilha[k.slice(3)]);
  if (Number.isFinite(dl) && dl > Math.floor(t / DIA_MS)) t = Math.max(t, (dl + 1) * DIA_MS - 1);
  return t;
}
// Marcas com hora por ponto: [último erro, último acerto, respostas e erros desde a leitura, leitura de referência]
function notarPonto(q, ok) {
  const k = pontoDe(q);
  if (!k || ok == null) return;
  const m = S.perfil.pontoMarcas || {}, x = m[k] ? m[k].slice() : [0, 0];
  // Acerto só importa em ponto com erro (marcado aqui ou nos registros dos itens): o mapa não cresce com todo artigo
  if (ok) { if (!x[0] && !pontoExiste(k)) return; x[1] = agoraT(); } else x[0] = agoraT();
  const lt = momentoLeitura(k);
  if (!(x[4] >= lt)) { x[2] = 0; x[3] = 0; x[4] = lt; }
  x[2] = (x[2] || 0) + 1;
  x[3] = (x[3] || 0) + (ok ? 0 : 1);
  // No próprio mapa (o registro do ponto, x, já é cópia): refazer o mapa a cada resposta pesava na entrega do simulado
  if (S.perfil.pontoMarcas && Object.isExtensible(S.perfil.pontoMarcas)) S.perfil.pontoMarcas[k] = x; else S.perfil.pontoMarcas = Object.assign({}, m, { [k]: x });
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
    const vivo = Object.entries(m).filter(([, v]) => Math.max(...[].concat(v).slice(0, 2)) >= limite);
    if (vivo.length < Object.keys(m).length) S.perfil[campo] = Object.fromEntries(vivo);
  }
}
// O ponto k existe (mesma regra de pontos(): algum item crônico, ou dois ou mais itens com erro)? Olha só os itens do
// ponto, por um índice montado no primeiro uso. notarPonto perguntava a pontos(), que varre o histórico inteiro e era
// refeito a cada acerto: na entrega de um simulado, o custo crescia com itens da prova x itens do histórico.
let itensDoPonto = null;
function pontoExiste(k) {
  if (!itensDoPonto) {
    itensDoPonto = new Map();
    for (const q of Q) { const p = pontoDe(q); if (p) (itensDoPonto.get(p) || itensDoPonto.set(p, []).get(p)).push(q.id); }
  }
  let n = 0;
  for (const id of itensDoPonto.get(k) || []) {
    const r = S.itens[id];
    if (!r || !(r[3] > 0)) continue;
    if (r[3] >= CRONICO || ++n >= 2) return true;
  }
  return false;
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
  const out = new Map(), marcas = S.perfil.pontoMarcas || {};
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
    const lerT = momentoLeitura(k);
    // Contagem desde a leitura: vale se nenhuma leitura veio depois da que ela tomou como referência
    const desde = lerT > 0 && m[4] >= lerT ? { n: m[2] || 0, e: m[3] || 0 } : lerT > 0 && erroT <= lerT ? { n: 0, e: 0 } : null;
    let estado;
    if (!lerT) estado = 'ler';
    else if (desde) estado = desde.n >= PONTO_MIN && (desde.n - desde.e) / desde.n >= PONTO_ACERTO ? 'resolvido' : desde.e >= PONTO_RELER ? 'ler' : 'refazer';
    else estado = erroT > lerT ? 'ler' : acertoT > lerT ? 'resolvido' : 'refazer';
    // marca antiga de acerto depois da leitura, sem contagem: continua resolvido
    if (desde && !desde.n && acertoT > lerT && erroT <= lerT && !(m[4] >= lerT)) estado = 'resolvido';
    xs.sort((a, b) => b[1][3] - a[1][3]);
    out.set(k, { k, estado, erros: xs.reduce((s, [, r]) => s + r[3], 0), n: xs.length, cron, itens: xs.map(([q]) => q.id), erroT, lerT, desde, titulo: tituloPonto(k) });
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
// Erros que contam agora: desde a última leitura, quando houve uma; senão, todos
function errosRecentes(p) { return p.desde ? p.desde.e : p.erros; }
function pontosOrdenados() { return [...pontos().values()].sort((a, b) => errosRecentes(b) - errosRecentes(a) || b.erros - a.erros || b.erroT - a.erroT); }
function pontoUrgente() {
  return [...pontos().values()].filter((p) => p.estado !== 'resolvido').sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || b.cron - a.cron || errosRecentes(b) - errosRecentes(a) || b.erroT - a.erroT)[0] || null;
}
const ROTULO_ESTADO = { ler: 'Ler', refazer: 'Refazer', resolvido: 'Resolvido' };
// Resumo do ponto: antes da leitura, os erros nos itens; depois dela, só as respostas dadas desde então
function resumoPonto(p) {
  if (!p.desde) return pl(p.erros, 'erro', 'erros') + ' em ' + pl(p.n, 'item', 'itens');
  const { n, e } = p.desde;
  if (!n) return 'lido, falta refazer';
  return (e ? pl(e, 'erro', 'erros') + ' em ' + pl(n, 'resposta', 'respostas') : n === 1 ? '1 certa' : n + ' de ' + n + ' certas') + ' desde a leitura';
}
function frasePonto(p) { return p.titulo + ': ' + resumoPonto(p); }
// Padrão detectado, compacto (fluxo guiado de 12/2026): a leitura do artigo crônico já entra na fila do dia ("Estudar
// agora"); aqui fica a informação numa linha, com o atalho para refazer ou ler e a lista de pontos
function cartaoPadrao(at) {
  const p = diaDaProva() ? null : pontoUrgente();
  if (!p) return '';
  // A leitura que já é o "Estudar agora" do destaque não ganha um segundo botão aqui
  const naFila = !!at && at.id === 'ponto' && at.dados && at.dados.k === p.k;
  // A dose abre com a leitura deste mesmo artigo: o cartão não oferece a leitura de novo
  const naDose = !naFila && !!at && at.id === 'dose' && !pausaDe(chaveDose()) && (artigoDaDose() || {}).k === p.k;
  const abertos = [...pontos().values()].filter((x) => x.estado !== 'resolvido').length, total = pontos().size;
  const ler = p.estado === 'ler';
  return '<div class="cartao padrao compacto" data-ponto="' + esc(p.k) + '"><div class="padrao-linha"><span class="rotulo">Padrão detectado</span>' +
    '<p><b>' + esc(p.titulo) + '</b>: ' + esc(resumoPonto(p)) + '. ' + (ler ? (p.desde ? 'Os erros voltaram depois da leitura.' : 'Repetir não está resolvendo: leia antes de refazer.')
      : 'Já lido: refaça; ' + Math.round(PONTO_ACERTO * 100) + '% em ' + PONTO_MIN + ' respostas ou mais resolve.') + (abertos > 1 ? ' <span class="mudo">' + pl(abertos - 1, 'outro ponto espera', 'outros pontos esperam') + '.</span>' : '') + '</p></div>' +
    '<div class="linha-btns">' + (naFila ? '<span class="pequeno mudo">A leitura é o próximo passo do Estudar agora.</span>' : naDose ? '<span class="pequeno mudo">A ' + esc(at.titulo.charAt(0).toLowerCase() + at.titulo.slice(1)) + ' começa por este artigo.</span>' : ler
      ? '<button class="btn pequeno" data-acao="ponto-ler" data-k="' + esc(p.k) + '">' + (p.k.startsWith('tm:') ? 'Ler a aula' : 'Ler o artigo') + ' · 2 min</button>'
      : '<button class="btn pequeno" data-acao="ponto-refazer" data-k="' + esc(p.k) + '">' + esc(rotuloPausa('ponto:' + p.k, 'Refazer · ' + pl(p.n, 'item', 'itens'))) + '</button>') +
    (total > 1 ? '<button class="linkish pequeno" data-acao="pontos-folha">Ver os ' + total + ' pontos</button>' : '') + '</div></div>';
}
function folhaPontos() {
  const ps = pontosOrdenados();
  const n = (e) => ps.filter((p) => p.estado === e).length;
  let html = cabFolha('Padrão detectado', pl(ps.length, 'ponto', 'pontos') + ' onde o erro se repete') +
    '<details class="como-funciona"><summary>Como um ponto se resolve</summary><p class="mudo">Ordenados pelos erros recentes. Item errado ' + CRONICO + ' vezes ou mais sai da revisão até você ler o ponto; depois da leitura ele volta. Dali em diante contam só as respostas novas: ' + Math.round(PONTO_ACERTO * 100) + '% de acerto em pelo menos ' + PONTO_MIN + ' resolve o ponto, e ' + PONTO_RELER + ' erros pedem outra leitura.</p></details>' +
    '<p class="pequeno">' + n('ler') + ' para ler · ' + n('refazer') + ' para refazer · ' + n('resolvido') + ' ' + (n('resolvido') === 1 ? 'resolvido' : 'resolvidos') + '</p><ol class="lista-pontos">';
  for (const p of ps) {
    html += '<li class="ponto-' + p.estado + '"><div><b>' + esc(p.titulo) + '</b><span class="pequeno mudo">' + esc(resumoPonto(p)) + (p.cron ? ' · ' + pl(p.cron, 'crônico', 'crônicos') : '') + '</span></div>' +
      // O botão já diz o que fazer (Ler, Refazer); o selo de estado fica só para o resolvido
      (p.estado === 'resolvido' ? '<span class="estado-ponto">' + ROTULO_ESTADO[p.estado] + '</span>' : '') +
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
  abrirFolha(cabFolha('Padrão detectado', p ? frasePonto(p) : tituloPonto(k)) + '<div class="folha-ponto">' + htmlArtInline(k, p ? p.itens[0] : null, null, 'folha-ponto') + '</div>' +
    // Fluxo guiado: "Li, seguir" abre a próxima da fila; refazer agora e parar ficam ao lado
    '<div class="linha-btns fim-folha fim-etapa">' + (sessao ? '' : botaoSeguir({ lido: true })) +
    (n ? '<button class="btn' + (sessao || !proximaAtividade() ? ' primario' : '') + '" data-acao="ponto-refazer" data-k="' + esc(k) + '">Li. Refazer ' + (n === 1 ? 'o item' : 'os ' + n + ' itens') + '</button>' : '') +
    '<button class="btn" data-acao="fechar-folha">' + (sessao ? 'Voltar' : 'Parar por hoje') + '</button></div>', 'Leitura: ' + tituloPonto(k));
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
  daFolhaParaSessao(() => iniciarSessao({ modo: 'treino', ids: embaralhar(p.itens.slice()), gemeos: true, titulo: 'Refazer · ' + p.titulo.replace(/^Art\. (\S+) d[aoe]s? (.+)$/, '$2, art. $1'), chave: 'ponto:' + k }));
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
// Um toque: o artigo do ponto mais urgente (ou do erro mais recente) e 15 questões. Quatro de línguas (dois itens de um
// texto de português e dois de um de inglês), DOSE_MANUT dominados vencidos (um a mais com a fila acima do teto do
// dia) e o resto repartido entre as outras disciplinas pelo peso delas no edital, corrigido pelo desvio da prática dos
// últimos 14 dias: a que está abaixo do peso ganha mais, a que passou do dobro não ganha nada. Em cada disciplina, até
// DOSE_ERROS erradas ou com dúvida já vencidas no total da dose e, no resto, inéditas, com itens reais primeiro. À
// noite, sem a dose feita, a versão mínima: 5 erradas.
// Antes (até 12/2026) a dose tinha um teto fixo de 2 de LGPD e nenhum dominado: na simulação de 4 meses, LGPD ficou
// com 20% das respostas para 32% da prova, e línguas e direito com 21% e 23% para 11% cada.
const DOSE_N = 15, DOSE_ERROS = 5, DOSE_MANUT = 2, DOSE_LINGUAS = 4, DOSE_MIN = 5, HORA_NOITE = 17;
function chaveDose(h) { return 'dose:' + (h || hojeISO()); }
function chaveDoseMin(h) { return 'dose-min:' + (h || hojeISO()); }
function doseFeita() { return !!(S.perfil.feitos[chaveDose()] || S.perfil.feitos[chaveDoseMin()]); }
function discDe(q) { return (BI.get(q.b) || {}).disciplina; }
function livreParaDose(q) { const r = rec(q.id); return (!r || r[0] < 0) && !naReserva(q.id) && !q.al && itemNoEdital(q); }
function errosParaDose(n, usados, soVencidos, d) {
  const hoje = HOJE();
  return Q.filter((q) => {
    const r = rec(q.id);
    if (!r || usados.has(q.id) || SEM_REPETICAO.has(q.id) || !itemNoEdital(q) || !(r[3] > 0 || r[5] > 0 || r[6] > 0) || foraAteLer(q.id)) return false;
    return (!d || discDe(q) === d) && (!soVencidos || r[1] <= hoje);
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
// Peso de cada disciplina (fora línguas) na dose: o do edital, corrigido pelo desvio da prática recente. Com p = parte
// do edital e x = parte praticada nos últimos 14 dias (as duas sem línguas), o peso é max(0, 2p − x): igual a p quando
// a prática bate com o edital, maior quando falta, zero quando passou do dobro
function pesosDose() {
  const m = misturaPraticada(), ls = m.linhas.filter((l) => l.d !== 'linguas' && l.peso > 0), est = estatDisciplinas();
  const somaP = ls.reduce((a, l) => a + l.peso, 0), tot = ls.reduce((a, l) => a + ((est[l.d] || {}).rec || 0), 0);
  return ls.map((l) => { const p = l.peso / somaP, x = tot >= 20 ? ((est[l.d] || {}).rec || 0) / tot : p; return [l.d, Math.max(0, 2 * p - x)]; }).filter(([, w]) => w > 0);
}
function selecionarDose() {
  const usados = new Set(), erros = [], ineditos = [];
  const bsL = ['portugues', 'ingles'].filter((b) => !blocoForaDoFoco(b));
  const linguas = bsL.flatMap((b) => textoDaDose(b, DOSE_LINGUAS / bsL.length, usados));
  const fila = manutencaoHoje(), nManut = fila.length >= tetoManutencao() ? DOSE_MANUT + 1 : DOSE_MANUT;
  const manut = fila.filter((q) => !usados.has(q.id)).slice(0, nManut);
  manut.forEach((q) => usados.add(q.id));
  const pesos = pesosDose(), cotas = repartir(DOSE_N - linguas.length - manut.length, pesos);
  const estudados = blocosEstudados();
  const daDisc = (d) => { const de = (b) => (BI.get(b) || {}).disciplina === d, bs = estudados.concat(BLOCOS_BASICOS).filter(de); return [...new Set(bs.length ? bs : BLOCOS.map((b) => b.id).filter((b) => de(b) && !foraDoEdital(b)))].flatMap((b) => POR_BLOCO.get(b) || []); };
  const ineditosDe = (d, k) => {
    let pool = daDisc(d).filter((q) => livreParaDose(q) && !usados.has(q.id));
    if (pool.length < k) pool = pool.concat(Q.filter((q) => discDe(q) === d && livreParaDose(q) && !usados.has(q.id) && !pool.includes(q)));
    const out = embaralhar(pool).sort((a, b) => !!b.o - !!a.o).slice(0, k);
    out.forEach((q) => { usados.add(q.id); ineditos.push(q); });
    return out.length;
  };
  // Cada disciplina enche a cota com as erradas vencidas dela (até DOSE_ERROS na dose toda) e depois com inéditas
  for (const [d, k] of Object.entries(cotas).sort((a, b) => b[1] - a[1])) {
    if (k <= 0) continue;
    const e = errosParaDose(Math.min(k, DOSE_ERROS - erros.length), usados, true, d);
    e.forEach((q) => { usados.add(q.id); erros.push(q); });
    ineditosDe(d, k - e.length);
  }
  // Faltou (banco visto numa disciplina): completa pela ordem dos pesos, com erradas e depois inéditas de outra
  let falta = DOSE_N - linguas.length - manut.length - erros.length - ineditos.length;
  const ordem = pesos.slice().sort((a, b) => b[1] - a[1]).map(([d]) => d);
  for (const q of errosParaDose(Math.max(0, Math.min(falta, DOSE_ERROS - erros.length)), usados, true)) { usados.add(q.id); erros.push(q); falta--; }
  for (const d of ordem) if (falta > 0) falta -= ineditosDe(d, falta);
  if (falta > 0) for (const q of errosParaDose(falta, usados, false)) { usados.add(q.id); erros.push(q); }
  return embaralhar(erros.concat(manut)).concat(embaralhar(ineditos), linguas);
}
// Artigo da dose: o do ponto mais urgente com artigo; senão, o do erro mais recente
function artigoDaDose() {
  const p = [...pontos().values()].filter((x) => x.estado === 'ler' && !x.k.startsWith('tm:') && x.itens.some((id) => { const q = QI.get(id); return q && itemNoEdital(q); })).sort((a, b) => b.cron - a.cron || b.erros - a.erros || b.erroT - a.erroT)[0];
  if (p) return { k: p.k, q: p.itens[0], motivo: frasePonto(p) };
  let melhor = null;
  for (const [id, r] of Object.entries(S.itens)) {
    if (!r || !(r[3] > 0) || r[0] !== 0) continue;
    const q = QI.get(id), k = q && itemNoEdital(q) && pontoDe(q);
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
// Passo de cards do roteiro: os vencidos, até CARDS_DIA por vez
const CARDS_DIA = 20;
function cardsDoDia() {
  const ids = cardsVencidos(null, true).slice(0, CARDS_DIA).map((c) => c.id);
  if (!ids.length) { avisar('C', 'Nenhum card vencido', 'Os cards de hoje já estão em dia.'); return; }
  iniciarCards(ids, 'Cards vencidos');
}
function cards5min() {
  const ids = cardsVencidos(null, true).slice(0, 12).map((c) => c.id);
  if (!ids.length) { avisar('C', 'Nenhum card vencido', 'Os cards de hoje já estão em dia. Descanse.'); return; }
  iniciarCards(ids, '5 minutos de cards');
}
// Área da dose no topo de Hoje: de manhã e à tarde, o botão grande; feita e depois das 17h, "Hoje já valeu"; à noite
// sem ela, a versão mínima
// Dia da prova: nada de dose nem de "dia livre"; uma mensagem calma no lugar (a auditoria de 12/2026 achou a dose da
// manhã oferecida na manhã da prova)
function diaDaProva() { return diaNum(dataProva()) === HOJE(); }
// Fluxo guiado (12/2026): um botão só, "Estudar agora", que inicia direto o que a fila do dia (proximaAtividade) manda
// fazer, com o quê e o tempo embaixo. A dose continua sendo o essencial (ela vem primeiro); feita, o botão passa ao
// ponto crônico e ao roteiro, sem a pessoa abrir lista nenhuma. À noite, a dose mínima, e as saídas leves ficam como links
function areaDose(at) {
  if (diaDaProva()) {
    return '<div class="dose feita prova"><span class="rotulo">Dia da prova</span><b class="dose-tit">Hoje é a prova. O estudo está feito.</b>' +
      '<span class="dose-sub">Nada de questão hoje: o que você sabe já está aí. Coma bem, saia com folga e leve o documento com foto e a caneta.</span>' +
      '<span class="dose-sub">Na prova, as básicas primeiro e, sem base nenhuma, branco. Boa prova.</span></div>';
  }
  const hora = new Date().getHours(), feita = doseFeita(), noite = hora >= HORA_NOITE, d = S.perfil.dias[hojeISO()] || {};
  const resumo = (d.r || 0) ? pl(d.r, 'item', 'itens') + ' hoje · ' + pct(d.c || 0, d.r) + '% de acerto' : '';
  // Saídas leves, como links: a dose inteira em vez da mínima; à noite de um dia que já rendeu, cinco erros; com a dose
  // feita à noite, cinco minutos de cards
  const alt = !feita && noite && at && at.id === 'dose-min' ? '<button class="linkish dose-alt" data-acao="dose">Prefiro a dose inteira (20 min)</button>'
    : !feita && noite && (!at || at.id !== 'dose') ? '<button class="linkish dose-alt" data-acao="dose-minima">Ainda assim, 5 dos que você errou</button>' : '';
  const cards = feita && noite ? '<button class="linkish dose-alt" data-acao="cards-5min">5 minutos de cards</button>' : '';
  if (!at) {
    // Noite de um dia que já rendeu sem a dose (o simulado do sábado): nada de "cinco itens bastam" depois de 120 itens
    if (!feita) return '<div class="dose rendeu"><span class="rotulo">Noite</span><b class="dose-tit">O dia já rendeu.</b>' + (resumo ? '<span class="dose-sub">' + resumo + '</span>' : '') +
      '<span class="dose-sub">Descanse: amanhã cedo, a dose inteira.</span>' + alt + '</div>';
    return '<div class="dose feita completo"><span class="rotulo">Dia completo</span><b class="dose-tit">Dia completo. Descanse.</b>' + (resumo ? '<span class="dose-sub">' + resumo + '</span>' : '') +
      '<span class="dose-sub">A dose e o roteiro de hoje estão feitos. Amanhã o plano continua daqui.</span>' + cards + '</div>';
  }
  // Feita a dose (ou rendido o dia, à noite), o destaque diz isso junto do botão: seguir é escolha, parar também vale
  const nota = feita && noite ? '<span class="dose-sub"><b>Hoje já valeu</b>' + (resumo ? ' · ' + resumo : '') + '. Parar aqui também está ótimo.</span>'
    : feita ? '<span class="dose-sub">Dose feita' + (resumo ? ' · ' + resumo : '') + '.</span>'
    : noite && at.id !== 'dose-min' && at.id !== 'dose' ? '<span class="dose-sub"><b>O dia já rendeu</b>' + (resumo ? ' · ' + resumo : '') + '. Parar aqui também está ótimo; amanhã cedo, a dose inteira.</span>' : '';
  // Ordem (12/2026, print do iPhone): o rótulo diz o que é; o título e o tempo vêm antes do botão, que só inicia
  return '<div class="dose agora' + (feita ? ' feita' : '') + '"><span class="rotulo">' + esc(at.kicker) + '</span>' +
    '<span class="dose-sub agora-o-que"><b>' + esc(at.titulo) + '</b> · ' + at.min + ' min</span>' + (at.sub ? '<span class="dose-sub agora-sub">' + esc(at.sub) + '</span>' : '') +
    '<button class="btn primario dose-btn estudar" data-acao="' + at.acao + '"' + dadosAttr(at.dados) + '>Estudar agora</button>' + nota + alt + cards + '</div>';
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
  // Compacta (12/2026): a primeira linha à vista e o resto num toque, para a carta informar sem disputar com o "Estudar agora"
  return '<details class="cartao carta"><summary><span class="rotulo">Carta do mentor · ' + esc(fmtData(c.data, { day: 'numeric', month: 'long' })) + '</span><span class="carta-1">' + esc(c.linhas[0]) + '</span></summary>' +
    (c.linhas.length > 1 ? '<ul>' + c.linhas.slice(1).map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>' : '') + '</details>';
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
