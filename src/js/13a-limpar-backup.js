/* ================= Backup recebido: só entra o que tem a forma certa ================= */
// O arquivo pode ter vindo de outra pessoa, ou ter sido editado ou cortado no caminho. Antes de virar progresso, cada campo
// é conferido: chave perigosa ou com marcação sai, número tem de ser número, data tem de ser data. O texto livre (rascunho
// da discursiva, lista de pesquisa, contestação) fica como está, porque a tela o escreve sempre com esc()
const CHAVE_PERIGOSA = /^(__proto__|constructor|prototype)$|[<>"]/;
const ehObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const ehNum = (x) => typeof x === 'number' && Number.isFinite(x);
const ehData = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}/.test(x) && !Number.isNaN(Date.parse(x.slice(0, 10) + 'T12:00:00Z')) && !/[<>"]/.test(x);
function semMarcacao(x, livre) {
  if (typeof x === 'string') return livre ? x : x.replace(/[<>"]/g, '');
  if (Array.isArray(x)) return x.map((y) => semMarcacao(y, livre));
  if (!ehObj(x)) return x;
  const r = {};
  for (const [k, v] of Object.entries(x)) if (livre ? !/^(__proto__|constructor|prototype)$/.test(k) : !CHAVE_PERIGOSA.test(k)) r[k] = semMarcacao(v, livre);
  return r;
}
function soOs(o, serve) { const r = {}; for (const [k, v] of Object.entries(ehObj(o) ? o : {})) if (serve(v, k)) r[k] = v; return r; }
const DATAS_PERFIL = ['criado', 'atrasoDesde', 'anistia', 'backupEm', 'tempoDesde'];
const NUM_PERFIL = ['ep', 'anistiaV'];
function limparPerfil(bruto) {
  const p = semMarcacao(bruto), base = perfilPadrao();
  // Campo de tipo trocado em relação ao perfil novo: sai, e vale o padrão
  for (const [k, v] of Object.entries(base)) if (k in p && (ehObj(v) ? !ehObj(p[k]) : typeof v === 'number' ? !ehNum(p[k]) : typeof v !== typeof p[k])) delete p[k];
  for (const k of DATAS_PERFIL) if (k in p && !ehData(p[k])) delete p[k];
  for (const k of NUM_PERFIL) if (k in p && !ehNum(p[k])) delete p[k];
  p.dias = soOs(p.dias, (d, iso) => ehObj(d) && ehData(iso));
  for (const d of Object.values(p.dias)) {
    for (const [k, v] of Object.entries(d)) if (k === 'a' ? !Array.isArray(v) : k === 'sq' ? typeof v !== 'string' : k === 't' ? !ehObj(v) : k === 'cz' ? false : !ehNum(v)) delete d[k];
    if (d.t) d.t = soOs(d.t, ehNum);
    for (const k of ['r', 'c', 'e', 'b', 'k', 'nc', 'xp']) if (!ehNum(d[k])) d[k] = 0;
  }
  for (const k of ['lidos', 'trilha', 'conq']) if (k in p) p[k] = soOs(p[k], ehData);
  if ('causaErro' in p) p.causaErro = soOs(p.causaErro, (v) => typeof v === 'string');
  if ('pausas' in p) p.pausas = soOs(p.pausas, (v) => ehObj(v) && ehNum(v.ts) && ehData(v.data));
  if ('aulaPos' in p) p.aulaPos = soOs(p.aulaPos, (v) => Array.isArray(v) && v.length === 3 && v.every(ehNum));
  if ('recomecos' in p) p.recomecos = (Array.isArray(p.recomecos) ? p.recomecos : []).filter((x) => ehObj(x) && ehData(x.de) && ehData(x.em));
  for (const k of ['rpg', 'cad', 'edital', 'leitura', 'recuperados', 'dispensados', 'pontoMarcas', 'ui']) if (k in p && !ehObj(p[k])) delete p[k];
  if (p.ui) p.ui = soOs(p.ui, (v, k) => UI[k] === undefined || UI[k] === null || (Array.isArray(UI[k]) === Array.isArray(v) && typeof UI[k] === typeof v));
  return p;
}
function limparEstado(d) {
  const linhas = (x) => ehObj(x) ? x : {}, numeros = (min) => (r, k) => !CHAVE_PERIGOSA.test(k) && Array.isArray(r) && r.length >= min && r.every(ehNum);
  const disc = semMarcacao(linhas(d.disc), true);
  for (const [k, x] of Object.entries(disc)) {
    if (CHAVE_PERIGOSA.test(k) || !ehObj(x)) { delete disc[k]; continue; }
    if (typeof x.rascunho !== 'string') x.rascunho = '';
    x.tentativas = (Array.isArray(x.tentativas) ? x.tentativas : []).filter((t) => ehObj(t) && ehData(t.d) && ['nc', 'ne', 'tl', 'nq'].every((n) => t[n] === undefined || t[n] === null || ehNum(t[n])));
  }
  return Object.assign({}, d, {
    perfil: limparPerfil(linhas(d.perfil)),
    itens: soOs(d.itens, numeros(5)),
    cards: soOs(d.cards, numeros(5)),
    simulados: semMarcacao(Array.isArray(d.simulados) ? d.simulados : []).filter((s) => ehObj(s) && ehData(s.data) && ['n', 'c', 'e'].every((n) => ehNum(s[n]))),
    pesquisa: soOs(semMarcacao(linhas(d.pesquisa), true), (x) => ehObj(x) && typeof x.t === 'string' && (x.d === undefined || ehData(x.d))),
    disc,
    contestacoes: semMarcacao(Array.isArray(d.contestacoes) ? d.contestacoes : [], true).filter((c) => ehObj(c) && typeof c.q === 'string' && !CHAVE_PERIGOSA.test(c.q) && ehData(c.data)),
  });
}
// Rede de segurança: o backup entra, as telas são desenhadas e, se alguma falhar, tudo volta ao que era, sem gravar nada
function aplicarBackup(entrar) {
  const antes = JSON.stringify({ perfil: S.perfil, itens: S.itens, cards: S.cards, simulados: S.simulados, pesquisa: S.pesquisa, disc: S.disc }), vista = UI.vista, mais = UI.mais;
  try {
    entrar();
    for (const v of VISTAS) { UI.vista = v; renderTudo(); }
    for (const sub of ['progresso', 'discursiva', 'pesquisar', 'personagem']) { UI.vista = 'mais'; UI.mais = sub; renderTudo(); }
  } catch (e) {
    Object.assign(S, JSON.parse(antes)); aplicarPrefs();
    UI.vista = vista; UI.mais = mais; renderTudo();
    avisar('!', 'O backup não foi aplicado', 'O arquivo tem dados que o painel não consegue abrir. O seu progresso ficou como estava.');
    return false;
  }
  UI.vista = vista; UI.mais = mais;
  return true;
}
