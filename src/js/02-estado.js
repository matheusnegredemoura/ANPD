/* ================= Estado ================= */
function perfilPadrao() {
  return { xp: 0, meta: 30, novosCards: 20, intercaladas: 30, melhorSeq: 0, dias: {}, conq: {}, recordes: { combo: 0, relampago: 0 }, status: {}, feitos: {}, lidos: {}, saidos: 0, criado: hojeISO() };
}
const S = { perfil: perfilPadrao(), itens: {}, cards: {}, simulados: [], pesquisa: {}, disc: {} };
// Último golpe no chefão (a tela da resposta anima o dano) e pendências do plano já calculadas neste desenho da tela
let golpeRecente = null, pendCache = null;
const UI = Object.assign({ lei: 'lgpd', vista: 'hoje', modo: 'treino', n: 20, filtro: 'mistas', prova: 'blocos', blocos: FOCO_EDITAL.slice(), blocosCards: [], faseAberta: null, camadas: { cai: false, num: true, alerta: true, verbo: true, erro: true, v: 2 } }, lerLS(CHAVE_UI) || {});
UI.discTema = null; UI.discFase = null; UI.discAval = {}; UI.discNE = 0; UI.det = {};
UI.artSel = null; UI.busca = ''; UI.mais = 'menu'; UI.leiFila = null; UI.ranking = false; UI.filtroPesq = 'pendentes'; UI.buscaGloss = ''; UI.buscaQ = ''; UI.artInline = null;
if (!UI.camadas) UI.camadas = { cai: true, num: true, alerta: true, verbo: true, erro: true };
// Lei seca com dois sinais só (onde você erra e palavra-chave): "o que cai" passou a vir desligado; quem já tinha as
// camadas gravadas recebe o novo padrão uma vez (a marca v vai junto com as camadas para a conta)
function migrarCamadas() { if (UI.camadas && UI.camadas.v !== 2) { UI.camadas.cai = false; UI.camadas.v = 2; } }
migrarCamadas();
let sessao = null;
// Preferências que acompanham a conta (vão no documento do perfil), para não se perderem quando o navegador
// ou o app do Claude limpam o armazenamento local. A aba aberta (vista) fica só neste aparelho.
// stUltimo: o último subtema aberto, para a página de trilhas oferecer a volta a ele depois de sair do app
const CAMPOS_UI = ['modo', 'n', 'filtro', 'prova', 'blocos', 'blocosCards', 'camadas', 'lei', 'tema', 'som', 'foco', 'stUltimo'];
// Escolhas só deste aparelho (não vão para a conta): a aba aberta, "Explorar" aberto, "Personalizar" de Questões aberto e
// os grupos de blocos abertos nele
function locaisUI() { return { vista: UI.vista, maisDia: UI.maisDia, qPers: UI.qPers, qGrupos: UI.qGrupos, cGrupos: UI.cGrupos, lCaps: UI.lCaps }; }
function gravarLocais() { gravarLS(CHAVE_UI, Object.assign({}, lerLS(CHAVE_UI) || {}, locaisUI())); }
function prefsUI() { const o = {}; for (const k of CAMPOS_UI) if (UI[k] !== undefined) o[k] = UI[k]; return o; }
function salvarUI() {
  const p = prefsUI();
  gravarLS(CHAVE_UI, Object.assign(locaisUI(), p));
  if (JSON.stringify(p) !== JSON.stringify(S.perfil.ui || null)) { S.perfil.ui = p; Store.salvar('perfil'); }
}
// Preferências vindas da conta (outro aparelho, navegador limpo ou versão nova do painel)
function aplicarPrefs() {
  const p = S.perfil.ui;
  if (!p || typeof p !== 'object') return;
  for (const k of CAMPOS_UI) if (p[k] !== undefined) UI[k] = Array.isArray(p[k]) ? p[k].slice() : p[k] && typeof p[k] === 'object' ? Object.assign({}, p[k]) : p[k];
  UI.blocos = (UI.blocos || []).filter((b) => BI.has(b));
  UI.blocosCards = (UI.blocosCards || []).filter((b) => BI.has(b));
  migrarCamadas();
  if (!LEIS[UI.lei]) UI.lei = 'lgpd';
  if (!TEMAS.some(([v]) => v === UI.tema)) UI.tema = 'auto';
  gravarLS(CHAVE_UI, Object.assign(locaisUI(), prefsUI()));
  aplicarTema();
}
// Tema: 'auto' segue o aparelho e o claude.ai; 'horario' fica escuro das 19h às 6h. A escolha acompanha a conta.
const TEMAS = [['auto', 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro'], ['horario', 'Noturno pelo horário']];
function temaDaVez() {
  if (UI.tema === 'claro' || UI.tema === 'escuro') return UI.tema;
  if (UI.tema === 'horario') { const h = new Date().getHours(); return h >= 19 || h < 6 ? 'escuro' : 'claro'; }
  return null;
}
function aplicarTema() {
  const t = temaDaVez(), raiz = document.documentElement;
  if (t) raiz.dataset.tema = t; else delete raiz.dataset.tema;
}
function temaEscuroAtivo() {
  const raiz = document.documentElement;
  if (raiz.dataset.tema) return raiz.dataset.tema === 'escuro';
  if (raiz.dataset.theme) return raiz.dataset.theme === 'dark';
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
// Tonalidade pela hora do dia (data-atmo): manhã das 5h às 12h, tarde até as 18h, noite no resto. Muda só o fundo e o
// degradê do topo de Hoje, nos dois temas; o contraste do texto é o mesmo nas três
function aplicarAtmosfera() {
  const h = new Date().getHours();
  document.documentElement.dataset.atmo = h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite';
}
if (!TEMAS.some(([v]) => v === UI.tema)) UI.tema = 'auto';
aplicarTema();
aplicarAtmosfera();
// Em Automático, o ícone do topo acompanha a troca de tema do aparelho
try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => renderTopo()); } catch (e) { /* navegador antigo */ }
// A cada minuto, confere a hora: tonalidade do fundo e, no modo pelo horário, o tema
function conferirHora() { aplicarAtmosfera(); if (UI.tema === 'horario') { const antes = document.documentElement.dataset.tema; aplicarTema(); if (antes !== document.documentElement.dataset.tema) renderTopo(); } }

/* ================= Persistência ================= */
// Junção de duas cópias do mesmo documento (a da conta e a deste navegador).
// O que só acumula (respostas, cards, dias de estudo, conquistas, simulados, lista de pesquisa) é unido, e em cada
// registro fica o mais recente. O que se liga e desliga (metas, status dos blocos, dias marcados no plano,
// preferências) vem da cópia mais nova, completada pela outra no que faltar.
function mesclarMapa(a, b, escolher) {
  const r = Object.assign({}, a || {});
  for (const [k, v] of Object.entries(b || {})) r[k] = k in r ? escolher(r[k], v) : v;
  return r;
}
function mesclarRPG(velho, novo) {
  if (!velho || !novo) return novo || velho;
  const r = Object.assign({}, velho, novo);
  r.inv = mesclarMapa(velho.inv, novo.inv, (a, b) => (b < a ? b : a));
  r.eq = Object.assign({}, velho.eq, novo.eq);
  r.baus = Math.max(velho.baus || 0, novo.baus || 0);
  const vistos = new Set();
  r.trofeus = (novo.trofeus || []).concat(velho.trofeus || []).filter((t) => { const k = t.sem + '|' + t.bloco; if (vistos.has(k)) return false; vistos.add(k); return true; });
  const a = normalizarChefe(velho.chefe && Object.assign({}, velho.chefe)), b = normalizarChefe(novo.chefe && Object.assign({}, novo.chefe));
  if (a && b && a.sem === b.sem && a.bloco === b.bloco) {
    const dia = (a.dia || '') > (b.dia || '') ? a.dia : b.dia, dd = (x) => (x.dia === dia ? x.danoDia || 0 : 0);
    r.chefe = Object.assign({}, b, { vida: Math.min(a.vida, b.vida), vencido: b.vencido || a.vencido, item: b.item || a.item, dia, danoDia: Math.max(dd(a), dd(b)) });
  }
  // Chefões diferentes na mesma semana (cada aparelho sorteou um): fica o que já foi derrotado ou o mais ferido
  else if (a && b && a.sem === b.sem) r.chefe = a.vencido && !b.vencido ? a : b.vencido && !a.vencido ? b : a.vida / a.max < b.vida / b.max ? a : b;
  else if (a && b) r.chefe = a.sem > b.sem ? a : b;
  r.m = mesclarMapa(velho.m, novo.m, (x, y) => Object.assign({}, x, y, { ok: Object.assign({}, x.ok, y.ok), bau: x.bau || y.bau, item: y.item || x.item }));
  return r;
}
const CAMPOS_RESPOSTA = new Set(['r', 'c', 'e', 'b', 'k', 'n', 'nc', 'sq', 'ni', 'rv', 'm', 'mc', 'mp', 'mpc', 'cz']);
function mesclarDoc(n, nuvem, local, localNovo) {
  nuvem = nuvem || {}; local = local || {};
  const novo = localNovo ? local : nuvem, velho = localNovo ? nuvem : local;
  const num = (x) => Number(x) || 0;
  // Item: [nível, próxima, acertos, erros, último dia, ...]; card: [vence, intervalo, facilidade, repetições, lapsos, último dia]
  if (/^itens/.test(n)) return { q: mesclarMapa(nuvem.q, local.q, (a, b) => (num(b[4]) > num(a[4]) || (num(b[4]) === num(a[4]) && num(b[2]) + num(b[3]) > num(a[2]) + num(a[3])) ? b : a)) };
  if (n === 'cards') return { c: mesclarMapa(nuvem.c, local.c, (a, b) => (num(b[5]) > num(a[5]) || (num(b[5]) === num(a[5]) && num(b[3]) + num(b[4]) > num(a[3]) + num(a[4])) ? b : a)) };
  if (n === 'simulados') {
    const vistos = new Set(), lista = [];
    for (const s of (novo.lista || []).concat(velho.lista || [])) {
      const k = [s.data, s.titulo, s.n, s.c, s.e, s.b, s.seg].join('|');
      if (!vistos.has(k)) { vistos.add(k); lista.push(s); }
    }
    lista.sort((x, y) => (x.data < y.data ? 1 : x.data > y.data ? -1 : 0));
    return { lista };
  }
  if (n === 'pesquisa') return { p: mesclarMapa(velho.p, novo.p, (a, b) => b) };
  // Discursiva, tema a tema: vale o rascunho mexido por último (ts, gravado a cada alteração do texto), mesmo que a
  // cópia como um todo seja a mais antiga; sem essa marca dos dois lados, fica o da cópia mais nova que não esteja vazio
  // (um aparelho com o texto em branco não apaga o do outro). As tentativas dos dois aparelhos são unidas, sem repetir,
  // e ficam as 8 mais recentes (antes ficava só a lista mais longa, e a tentativa feita no outro aparelho se perdia)
  if (n === 'discursivas') return { d: mesclarMapa(velho.d, novo.d, (a, b) => {
    if (!a || !b) return a || b;
    const tsA = num(a.ts), tsB = num(b.ts);
    const ras = tsA !== tsB ? (tsB > tsA ? b : a).rascunho || '' : b.rascunho && b.rascunho.trim() ? b.rascunho : a.rascunho || '';
    const vistos = new Set(), tentativas = [];
    for (const t of (b.tentativas || []).concat(a.tentativas || [])) {
      const k = [t.d, t.nc, t.ne, t.tl, t.nq].join('|');
      if (!vistos.has(k)) { vistos.add(k); tentativas.push(t); }
    }
    tentativas.sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : 0));
    const r = Object.assign({}, a, b, { rascunho: ras, tentativas: tentativas.slice(0, 8) });
    if (tsA || tsB) r.ts = Math.max(tsA, tsB);
    return r;
  }) };
  const atividade = (d) => num(d && d.r) + num(d && d.k) + num(d && d.b);
  const p = Object.assign(perfilPadrao(), velho, novo);
  p.xp = Math.max(num(nuvem.xp), num(local.xp));
  p.saidos = Math.max(num(nuvem.saidos), num(local.saidos));
  p.melhorSeq = Math.max(num(nuvem.melhorSeq), num(local.melhorSeq));
  // Dia: o que vem das respostas e dos cards (contagens, sequência, cansaço) sai inteiro do lado com mais atividade,
  // para os números baterem entre si; o resto junta campo a campo: artigos lidos somados sem repetir, tempos e
  // contadores (XP, roteiro, atraso recuperado, viradas) pelo maior, marcas que valem num aparelho valem no outro
  p.dias = mesclarMapa(nuvem.dias, local.dias, (a, b) => {
    if (!a || !b) return a || b;
    const base = atividade(b) > atividade(a) ? b : a, outro = base === b ? a : b, r = Object.assign({}, outro, base);
    for (const k of Object.keys(outro)) {
      if (CAMPOS_RESPOSTA.has(k)) continue;
      const x = base[k], y = outro[k];
      if (Array.isArray(x) || Array.isArray(y)) r[k] = [...new Set([].concat(x || [], y || []))];
      else if (typeof x === 'number' || typeof y === 'number') r[k] = Math.max(num(x), num(y));
      else if (x && y && typeof x === 'object') r[k] = mesclarMapa(x, y, (u, v) => Math.max(num(u), num(v)));
      else r[k] = x || y;
    }
    return r;
  });
  p.conq = Object.assign({}, velho.conq, novo.conq);
  // Dia, aula ou discursiva dados como feitos num aparelho continuam feitos no outro
  p.feitos = Object.assign({}, velho.feitos, novo.feitos);
  // Dia dispensado num aparelho continua dispensado no outro (antes valia só a lista da cópia mais nova). O recomeço
  // do plano (recomecos) segue a regra do que se liga e desliga: vale a lista da cópia mais nova, e a outra completa
  // quando a mais nova não tem nenhuma
  p.dispensados = Object.assign({}, velho.dispensados, novo.dispensados);
  p.recuperados = Object.assign({}, velho.recuperados, novo.recuperados);
  // Causa do erro marcada em qualquer aparelho; no mesmo item, vale a da cópia mais nova (inclusive a desmarcação, '')
  p.causaErro = Object.assign({}, velho.causaErro, novo.causaErro);
  // Sessões pausadas: cada uma fica com o registro mais recente dos dois aparelhos (um simulado pela metade num deles
  // não some porque o outro gravou depois); a marca de encerrada, mais nova, vence a pausa antiga
  p.pausas = mesclarMapa(velho.pausas, novo.pausas, (a, b) => (num(b && b.ts) >= num(a && a.ts) ? b : a));
  p.cad = mesclarCad(velho.cad, novo.cad);
  p.lidos = mesclarMapa(nuvem.lidos, local.lidos, (a, b) => (b < a ? b : a));
  p.trilha = mesclarMapa(nuvem.trilha, local.trilha, (a, b) => (b < a ? b : a));
  p.recordes = mesclarMapa(nuvem.recordes, local.recordes, (a, b) => Math.max(num(a), num(b)));
  // Padrão detectado: marcas de erro e acerto por ponto e de leitura, a mais recente de cada lado; a anistia feita em
  // qualquer aparelho não se repete no outro
  // As contagens desde a leitura (posições 2 a 4) vêm do lado com a leitura mais recente; na mesma, do que contou mais
  p.pontoMarcas = mesclarMapa(nuvem.pontoMarcas, local.pontoMarcas, (a, b) => {
    if (!a || !b) return a || b;
    const c = num(a[4]) !== num(b[4]) ? (num(a[4]) > num(b[4]) ? a : b) : num(a[2]) >= num(b[2]) ? a : b;
    return [Math.max(num(a[0]), num(b[0])), Math.max(num(a[1]), num(b[1]))].concat(c.length > 2 ? [num(c[2]), num(c[3]), num(c[4])] : []);
  });
  p.leitura = mesclarMapa(nuvem.leitura, local.leitura, (a, b) => Math.max(num(a), num(b)));
  // Parte em que a aula parou: vale a do aparelho que leu por último
  p.aulaPos = mesclarMapa(nuvem.aulaPos, local.aulaPos, (a, b) => (num(b && b[1]) > num(a && a[1]) ? b : a));
  p.anistia = [nuvem.anistia, local.anistia].filter(Boolean).sort()[0];
  if (nuvem.anistiaV || local.anistiaV) p.anistiaV = Math.max(num(nuvem.anistiaV), num(local.anistiaV));
  p.criado = [nuvem.criado, local.criado].filter(Boolean).sort()[0] || hojeISO();
  if (!p.ui && velho.ui) p.ui = velho.ui;
  p.rpg = mesclarRPG(velho.rpg, novo.rpg);
  return p;
}
// Fase, degrau e metas da semana marcadas em qualquer aparelho
function mesclarCad(velho, novo) {
  if (!velho && !novo) return undefined;
  velho = velho || {}; novo = novo || {};
  const r = Object.assign({}, velho, novo);
  r.checkSem = mesclarMapa(velho.checkSem, novo.checkSem, (a, b) => Object.assign({}, a, b));
  return r;
}
// O banco entrega o documento congelado, inclusive por dentro: sem uma cópia, marcar artigo como lido, dar baixa num
// dia ou somar o tempo falharia (às vezes em silêncio) em tudo o que veio da conta
function lerDoc(s) {
  const d = s && s.exists ? s.data() : null;
  return d ? JSON.parse(JSON.stringify(d)) : null;
}
// Cópia do navegador que existe mas não se lê (gravação cortada, disco com defeito): vai inteira para outra chave antes de
// a próxima gravação passar por cima, e o rodapé e os Ajustes oferecem o arquivo
function guardarDanificada() {
  try { const cru = localStorage.getItem(CHAVE_LOCAL); if (cru && cru !== 'null') localStorage.setItem(CHAVE_DANIFICADA, cru); } catch (e) { /* bloqueado ou cheio */ }
}
function copiaDanificada() { try { return localStorage.getItem(CHAVE_DANIFICADA); } catch (e) { return null; } }
// O progresso fica no banco do Artifact (por usuário) e, sempre, também neste navegador.
// Na abertura, a cópia da conta e a deste navegador são mescladas (mesclarDoc): nenhuma apaga a outra.
// Erros da conta que não se resolvem tentando de novo sozinho
const SEM_VOLTA = ['invalid_argument', 'transform_error', 'revoked', 'not_granted', 'capability_disabled', 'capability_removed'];
const Store = {
  modo: 'local', dev: Math.random().toString(36).slice(2, 10), refs: {}, timer: {}, gravando: {}, fila: {}, ultimoT: {}, tGravou: {}, erro: null,
  // Partes do histórico de questões com resposta nova desde a última gravação; tamanho de cada documento enviado
  itensSujos: new Set(), tamanhos: {},
  // Quando cada documento mudou neste navegador; decide qual cópia manda no que liga e desliga (metas, status, preferências)
  tLocal: {},
  // Até a conta ser lida, nada do navegador conta como mais novo que ela: as mudanças ficam marcadas em "sujo"
  carregando: true, sujo: {}, localLido: false, localReal: false,
  diag: { claude: false, db: '—', user: '—', id: '—', leitura: '—', gravacao: '—', navegador: '—' },
  // Escuta de cada documento da conta: a função que a cancela, a marca da escuta que vale (uma notificação de escuta
  // antiga é ignorada), as tentativas seguidas de refazer uma que caiu e o temporizador da próxima
  cancelar: {}, escuta: {}, quedas: {}, timerEscuta: {},
  // Várias mudanças na mesma ação (ou a junção dos documentos na abertura) gravam a cópia do navegador uma vez só, no fim
  emLote: 0, localPendente: false,
  lote(fn) {
    this.emLote++;
    try { return fn(); } finally { if (!--this.emLote && this.localPendente) { this.localPendente = false; this.guardarLocal(); } }
  },
  carregarLocal() {
    this.localLido = true;
    const l = lerLS(CHAVE_LOCAL);
    if (!l) { guardarDanificada(); return false; }
    this.localReal = true;
    if (l.perfil) { S.perfil = Object.assign(perfilPadrao(), l.perfil); podarPerfil(); }
    if (l.itens) S.itens = l.itens;
    if (l.cards) S.cards = l.cards;
    if (l.simulados) S.simulados = l.simulados;
    if (l.pesquisa) S.pesquisa = l.pesquisa;
    if (l.disc) S.disc = l.disc;
    this.tLocal = l.t || {};
    return true;
  },
  guardarLocal() {
    // Antes de ler a cópia do navegador, gravar aqui apagaria o progresso guardado nele
    if (!this.localLido) return;
    if (this.emLote) { this.localPendente = true; return; }
    const ok = gravarLS(CHAVE_LOCAL, { perfil: S.perfil, itens: S.itens, cards: S.cards, simulados: S.simulados, pesquisa: S.pesquisa, disc: S.disc, t: this.tLocal });
    const antes = this.diag.navegador;
    this.diag.navegador = ok ? 'ok' : 'bloqueado';
    if (antes !== this.diag.navegador && typeof atualizarRodapeSync === 'function') atualizarRodapeSync();
  },
  dados(n) {
    if (n === 'perfil') return S.perfil;
    if (PARTES_ITENS.includes(n)) { const q = {}; for (const [id, r] of Object.entries(S.itens)) if (parteItem(id) === n) q[id] = r; return { q }; }
    if (n === 'cards') return { c: S.cards };
    if (n === 'simulados') return { lista: S.simulados };
    if (n === 'discursivas') return { d: S.disc };
    return { p: S.pesquisa };
  },
  definir(n, d) {
    if (n === 'perfil') { S.perfil = Object.assign(perfilPadrao(), d); podarPerfil(); aplicarPrefs(); }
    else if (PARTES_ITENS.includes(n)) {
      for (const id of Object.keys(S.itens)) if (parteItem(id) === n) delete S.itens[id];
      Object.assign(S.itens, (d && d.q) || {});
    }
    else if (n === 'cards') S.cards = d.c || {};
    else if (n === 'simulados') S.simulados = d.lista || [];
    else if (n === 'discursivas') S.disc = d.d || {};
    else S.pesquisa = d.p || {};
  },
  // Adota a cópia da conta inteira (outro aparelho gravou e aqui não há nada pendente)
  aplicar(n, corpo) {
    if (!corpo || !corpo.dados) return;
    if (corpo.t && this.ultimoT[n] && corpo.t <= this.ultimoT[n]) return;
    // O que estava para ser gravado daqui era sobre a cópia antiga: gravá-lo depois desfaria a adoção
    clearTimeout(this.timer[n]); this.timer[n] = null;
    this.ultimoT[n] = corpo.t || Date.now();
    this.tLocal[n] = this.ultimoT[n];
    this.definir(n, corpo.dados);
    this.guardarLocal();
  },
  // Junta a cópia da conta com a deste navegador; se a junção tiver algo que a conta não tinha, grava de volta
  mesclar(n, corpo, localNovo) {
    if (!corpo || !corpo.dados) return;
    const antes = JSON.stringify(corpo.dados);
    this.ultimoT[n] = Math.max(this.ultimoT[n] || 0, corpo.t || 0);
    this.definir(n, mesclarDoc(n, corpo.dados, JSON.parse(JSON.stringify(this.dados(n))), localNovo));
    if (JSON.stringify(this.dados(n)) !== antes) { this.tLocal[n] = Date.now(); this.guardarLocal(); this.gravar(n); }
    else { this.tLocal[n] = corpo.t || this.tLocal[n]; this.guardarLocal(); }
  },
  // Uma escuta por documento: assinar de novo (nova tentativa depois de falha, escuta refeita) cancela a anterior
  desassinar(n) {
    clearTimeout(this.timerEscuta[n]); this.timerEscuta[n] = null;
    const off = this.cancelar[n];
    this.cancelar[n] = null; this.escuta[n] = null;
    if (typeof off === 'function') { try { off(); } catch (e) { /* a escuta já tinha acabado */ } }
  },
  // Cópia de um documento gravada por outro aparelho, vinda da escuta ou da releitura da conta
  receber(n, d) {
    if (!d || d.dev === this.dev) return;
    // Com gravação pendente aqui, ou recém-feita (a do outro aparelho pode ter saído antes de ver a daqui), junta as
    // duas; sem nada recente, adota a do outro aparelho
    const recente = Date.now() - (this.tGravou[n] || 0) < 15000;
    // Mudança daqui que não chegou à conta (a gravação falhou): junta, para a cópia do outro aparelho não apagá-la
    const falta = (this.tLocal[n] || 0) > (this.ultimoT[n] || 0);
    // Cópia de antes de zerar ou restaurar (época mais velha que a daqui) chegando atrasada: fica de fora
    if ((d.ep || 0) < (S.perfil.ep || 0)) return;
    const antes = JSON.stringify(this.dados(n));
    if ((this.timer[n] || this.gravando[n] || recente || falta) && (d.ep || 0) === (S.perfil.ep || 0)) this.mesclar(n, d, true); else this.aplicar(n, d);
    // A primeira notificação repete o que a leitura inicial já trouxe: sem mudança aqui, nada a redesenhar
    if (JSON.stringify(this.dados(n)) !== antes) renderTudo();
  },
  // Relê a conta antes de exportar: a escuta pode ter caído com o painel em segundo plano, e o que foi estudado em outro
  // aparelho ficaria fora do arquivo. Espera no máximo 4 s; devolve false se a conta não respondeu
  async atualizar() {
    const prazo = new Promise((ok) => setTimeout(() => ok(false), 4000));
    const ler = async () => {
      while (this.carregando) await new Promise((ok) => setTimeout(ok, 100));
      if (this.modo !== 'nuvem') return false;
      const snaps = await Promise.all(DOCS.map((n) => this.refs[n].get()));
      this.lote(() => snaps.forEach((s, i) => this.receber(DOCS[i], lerDoc(s))));
      return true;
    };
    try { return await Promise.race([ler(), prazo]); } catch (e) { return false; }
  },
  assinar(n) {
    this.desassinar(n);
    const marca = {};
    this.escuta[n] = marca;
    const off = this.refs[n].onSnapshot((s) => {
      if (this.escuta[n] !== marca) return;
      this.quedas[n] = 0;
      const d = lerDoc(s);
      this.receber(n, d);
    }, (e) => {
      console.warn('assinatura encerrada', n, e && e.code);
      if (this.escuta[n] !== marca) return;
      this.desassinar(n);
      // Escuta que caiu é refeita (a primeira notificação da nova traz o que mudou no intervalo), com espera crescente
      // até um minuto. Sem permissão ou fora da conta, não adianta insistir: a nova tentativa fica com o botão de Ajustes
      if (this.modo !== 'nuvem' || (e && SEM_VOLTA.includes(e.code))) return;
      const k = this.quedas[n] = (this.quedas[n] || 0) + 1;
      this.timerEscuta[n] = setTimeout(() => {
        this.timerEscuta[n] = null;
        if (this.modo !== 'nuvem' || !this.refs[n]) return;
        try { this.assinar(n); } catch (er) { console.warn('assinatura não refeita', n, er && er.code); }
      }, Math.min(60000, 2000 * Math.pow(2, k - 1)) + Math.random() * 1000);
    });
    if (this.escuta[n] === marca) this.cancelar[n] = off;
    else if (typeof off === 'function') { try { off(); } catch (e) { /* idem */ } }
  },
  async iniciar() {
    this.carregando = true;
    // Nova tentativa (botão de Ajustes): as escutas da tentativa anterior saem antes de qualquer outra coisa
    DOCS.forEach((n) => this.desassinar(n));
    if (!this.localLido) this.carregarLocal();
    const c = window.claude;
    this.diag.claude = !!(c && typeof c.use === 'function');
    if (!this.diag.claude) return this.pronto();
    let db = null, user = null;
    try { db = await c.use('db'); this.diag.db = db ? 'ok' : 'indisponível'; } catch (e) { this.diag.db = 'erro ' + ((e && e.code) || ''); }
    try { user = await c.use('user'); this.diag.user = user ? 'ok' : 'indisponível'; } catch (e) { this.diag.user = 'erro ' + ((e && e.code) || ''); }
    if (!db || !user) return this.pronto();
    let uid = null;
    try { uid = await user.id(); } catch (e) { uid = null; }
    this.diag.id = uid ? 'ok' : 'sem identidade (entre na conta)';
    if (!uid) return this.pronto();
    try {
      this.db = db; this.uid = uid;
      const col = db.collection('data/users/' + uid);
      DOCS.forEach((n) => { this.refs[n] = col.doc(n); });
      const snaps = await Promise.all(DOCS.map((n) => this.refs[n].get()));
      this.diag.leitura = 'ok';
      performance.mark('painel:conta');
      this.modo = 'nuvem';
      if (!snaps.some((s) => s.exists)) DOCS.forEach((n) => this.gravar(n));
      else {
        // Zerar ou restaurar backup muda a "época" (perfil.ep): entre épocas diferentes vale a mais nova, inteira
        const epLocal = S.perfil.ep || 0;
        const docs = snaps.map(lerDoc), dp = docs[DOCS.indexOf('perfil')], epNuvem = (dp && dp.dados && dp.dados.ep) || 0;
        this.lote(() => docs.forEach((d, i) => {
          const n = DOCS[i];
          if (epLocal > epNuvem) this.gravar(n);
          // Época mais nova na conta (zerou ou restaurou em outro aparelho): documento que lá não existe conta como vazio,
          // para o que é deste navegador, de antes, não voltar para a conta
          else if (epNuvem > epLocal) { if (d && d.dados) this.aplicar(n, d); else { this.definir(n, {}); this.guardarLocal(); } }
          else if (!d || !d.dados) this.gravar(n);
          else this.mesclar(n, d, this.localReal && !!this.tLocal[n] && !!d.t && this.tLocal[n] > d.t);
        }));
      }
      DOCS.forEach((n) => this.assinar(n));
    } catch (e) {
      console.warn('banco indisponível, usando o navegador', e);
      this.diag.leitura = 'erro ' + ((e && e.code) || '');
      this.modo = 'local';
    }
    this.pronto();
    enviarContestacoesPendentes();
  },
  // "itens" vira as partes com resposta nova (ou todas, se não se sabe quais mudaram)
  expandir(nomes) {
    const out = [];
    for (const n of nomes) {
      if (n !== 'itens') { out.push(n); continue; }
      out.push(...(this.itensSujos.size ? [...this.itensSujos] : PARTES_ITENS));
      this.itensSujos.clear();
    }
    return [...new Set(out)];
  },
  pronto() {
    this.carregando = false;
    // O que mudou enquanto a conta era lida já está mesclado em S: agora vale como mudança deste navegador
    const sujos = Object.keys(this.sujo);
    this.sujo = {};
    if (sujos.length) this.salvar(...sujos);
    // Primeira abertura com preferências na conta: leva as deste navegador
    if (!S.perfil.ui) salvarUI();
    try { migrarAnistia(); aliviarFila(); desfazerBaixaDo30(); } catch (e) { registrarErro('reagendar a revisão (anistia)', e); }
    renderTudo();
  },
  salvar(...nomes) {
    nomes = this.expandir(nomes);
    const agora = Date.now();
    for (const n of nomes) { if (this.carregando) this.sujo[n] = true; else this.tLocal[n] = agora; }
    this.guardarLocal();
    if (this.carregando) return;
    if (this.modo !== 'nuvem') return;
    for (const n of nomes) { clearTimeout(this.timer[n]); this.timer[n] = setTimeout(() => this.gravar(n), 1200); }
  },
  salvarTudo() { this.itensSujos.clear(); this.salvar(...DOCS); },
  descarregar() {
    if (this.modo !== 'nuvem') return;
    for (const n of DOCS) if (this.timer[n]) { clearTimeout(this.timer[n]); this.timer[n] = null; this.gravar(n); }
  },
  async gravar(n) {
    this.timer[n] = null;
    if (this.gravando[n]) { this.fila[n] = true; return; }
    const t = Date.now();
    const corpo = { dev: this.dev, t, v: 3, ep: S.perfil.ep || 0, dados: this.dados(n) };
    const tam = JSON.stringify(corpo).length;
    this.tamanhos[n] = tam;
    if (tam > LIMITE_DOC) {
      this.erro = 'documento ' + n + ' com ' + Math.round(tam / 1024) + ' KB, acima do limite da conta';
      this.diag.gravacao = 'erro: ' + this.erro;
      atualizarRodapeSync();
      return;
    }
    this.gravando[n] = true;
    try {
      await this.refs[n].set(corpo);
      this.ultimoT[n] = t;
      this.tGravou[n] = Date.now();
      this.erro = null;
      this.diag.gravacao = 'ok';
    } catch (e) {
      this.erro = (e && e.code) || 'erro';
      this.diag.gravacao = 'erro ' + this.erro;
      if (e && SEM_VOLTA.includes(e.code)) this.modo = 'local';
      if (e && (e.code === 'unavailable' || e.code === 'resource_exhausted')) setTimeout(() => this.salvar(n), 3000 + Math.random() * 3000);
      atualizarRodapeSync();
    } finally {
      this.gravando[n] = false;
      if (this.fila[n]) { this.fila[n] = false; this.gravar(n); }
    }
  },
};

