// Formatação do comentário do item na hora de desenhar: os comentários do banco são texto corrido de uma linha só e
// continuam assim; aqui o texto ganha respiro sem ser reescrito. Função pura (sem DOM nem estado), testada em
// scripts/formato.test.mjs:
//   - comentário curto (até FMT_CURTO caracteres) sai num parágrafo só, apenas com o veredito inicial em negrito;
//   - veredito inicial ("Errado.", "Certo:", "Letra B."), referências normativas (art., §, inciso, Lei nº) e o termo
//     certo de "não X, e sim Y" vão em negrito, no máximo FMT_MAX_REFS referências por comentário;
//   - citação literal longa entre aspas vira bloco de citação quando fecha a frase, ou itálico no meio dela;
//   - comentário longo (acima de FMT_LONGO) é partido em parágrafos em fim de frase, nunca dentro de aspas ou
//     parênteses, nem depois de abreviação ("art.", "inc.", "nº", "Dr.") ou de inicial;
//   - marcação que o texto já traga é respeitada: quebra de linha é parágrafo, **negrito** e *itálico*;
//   - parágrafo que ainda fica comprido por ser uma enumeração com ponto e vírgula ganha uma linha por item;
//   - tudo é escapado antes: o que vier com cara de HTML aparece como texto.
// `marcas` são trechos que quem chama quer envolver (os termos do glossário): [{ i, len, abre, fecha }], com `abre`
// e `fecha` em HTML já pronto. Negrito que esbarra numa marca cede a vez: o botão do termo não se perde.
const FMT_CURTO = 160, FMT_LONGO = 280, FMT_ALVO = 230, FMT_CITACAO = 80, FMT_MAX_REFS = 4, FMT_ENUM = 330;
const FMT_ABREV = new Set(('art arts inc incs al n nº dr dra sr sra srs prof profa min des rel p pp pág págs fl fls ex cf v vs etc obs cap caps par parág ss seg segs ' +
  'núm num tel av ltda cia dec res port ed vol t org trad ap ac proc reg mín máx aprox ref id ib op cit').split(' '));
const FMT_RE_VEREDITO = /^(?:Errad[oa]|Cert[oa]|Corret[oa]|Incorret[oa]|Letra [A-E])(?=[.:,;!]|\s|$)/;
const FMT_RE_REF = new RegExp([
  '[Aa]rts?\\.\\s?\\d+(?:\\.\\d+)*[º°]?(?:-[A-Z]\\b)?(?:,\\s(?:§§?\\s?\\d+[º°]?|caput|parágrafo único|(?:inciso\\s)?[IVXLC]+\\b(?![.\\/]\\d)))*',
  '§§?\\s?\\d+[º°]?',
  '[Pp]arágrafo único',
  '[Ii]ncisos?\\s[IVXLC]+\\b',
  '(?:Lei Complementar|Decreto-Lei|Emenda Constitucional|Medida Provisória|Súmula Vinculante|Instrução Normativa|Resolução(?:\\sCD\\/ANPD)?|Lei|Decreto|Súmula|Portaria|LC|EC|MP|DL)\\s(?:n[º°.]\\s?)?\\d+(?:\\.\\d+)*(?:\\/\\d{2,4})?'
].join('|'), 'g');
const FMT_RE_SIM = /\bnão\b[^.;:!?“”"]{1,90}?,\s(?:e|mas)\ssim\s(?:d?[aeo]s?\s|em\s|n[ao]s?\s|para\s|por\s|como\s|com\s|ao?s?\s|uma?\s)?([^.,;:!?()“”"]{2,48})(?=[.,;:!?)]|$)/gi;

function fmtEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Com `enumeracao`, devolve em vez disso as posições depois de cada ponto e vírgula (os itens de uma enumeração).
// Posições onde uma frase termina (índice logo depois do ponto), dentro de [a, b): só fora de aspas e parênteses
function fmtFimDeFrase(t, a, b, enumeracao) {
  const fins = [];
  let aspas = 0, retas = false, par = 0;
  for (let i = a; i < b; i++) {
    const c = t[i];
    if (c === '“') aspas++;
    else if (c === '”') aspas = Math.max(0, aspas - 1);
    else if (c === '"') retas = !retas;
    else if (c === '(') par++;
    else if (c === ')') par = Math.max(0, par - 1);
    if (aspas || retas || par) continue;
    if (enumeracao) { if (c === ';' && t[i + 1] === ' ' && i + 2 < b) fins.push(i + 1); continue; }
    if (c !== '.' && c !== '!' && c !== '?') continue;
    const resto = /^(\s+)(\S)/.exec(t.slice(i + 1, Math.min(b, i + 12)));
    if (!resto || !/[A-ZÀ-ÖØ-Þ“"(§]/.test(resto[2])) continue;
    if (c === '.') {
      const antes = /([A-Za-zÀ-ÿº°]+)$/.exec(t.slice(Math.max(a, i - 14), i));
      if (antes && (antes[1].length === 1 || FMT_ABREV.has(antes[1].toLowerCase()))) continue;
    }
    fins.push(i + 1);
  }
  return fins;
}
// Junta as frases de [a, b) em parágrafos perto de FMT_ALVO caracteres; o veredito inicial não fica sozinho numa linha
function fmtParagrafos(t, a, b) {
  const cortes = fmtFimDeFrase(t, a, b), out = [];
  let ini = a, ant = a;
  for (const f of cortes.concat(b)) {
    if (ant > ini && f - ini > FMT_ALVO && ant - ini >= 90) { out.push([ini, ant]); ini = ant; }
    ant = f;
  }
  out.push([ini, b]);
  // resto curto demais no fim volta para o parágrafo anterior
  if (out.length > 1 && out[out.length - 1][1] - out[out.length - 1][0] < 60) { const u = out.pop(); out[out.length - 1][1] = u[1]; }
  return out;
}
function formatarComentario(texto, marcas) {
  const t = String(texto == null ? '' : texto).replace(/\r\n?/g, '\n').trim();
  let ms = (marcas || []).filter((m) => m && m.len > 0).map((m) => ({ i: m.i, f: m.i + m.len, abre: m.abre || '', fecha: m.fecha || '' }));
  // O texto de quem chama pode ter espaços nas pontas: as marcas vêm medidas no original
  const desloc = String(texto == null ? '' : texto).replace(/\r\n?/g, '\n').search(/\S/);
  if (desloc > 0) ms = ms.map((m) => Object.assign(m, { i: m.i - desloc, f: m.f - desloc }));
  const livre = (i, f) => !ms.some((m) => i < m.f && m.i < f);
  const por = (i, f, abre, fecha) => { if (f > i && livre(i, f)) { ms.push({ i, f, abre, fecha }); return true; } return false; };
  const desenhar = (a, b) => {
    let html = '', pos = a;
    for (const m of ms.filter((x) => x.i >= a && x.f <= b).sort((x, y) => x.i - y.i)) {
      if (m.i < pos) continue;
      html += fmtEsc(t.slice(pos, m.i)) + m.abre + (m.oculto ? '' : fmtEsc(t.slice(m.i, m.f))) + m.fecha;
      pos = m.f;
    }
    return (html + fmtEsc(t.slice(pos, b))).trim();
  };
  const marcado = /\n|\*[^\s*]/.test(t);
  // Comentário curto: um parágrafo, só com o veredito inicial em negrito (como nos longos; antes, saía sem nada)
  if (t.length <= FMT_CURTO && !marcado) {
    const vc = FMT_RE_VEREDITO.exec(t);
    if (vc) por(0, vc[0].length, '<strong class="ver">', '</strong>');
    return '<div class="coment"><p>' + desenhar(0, t.length) + '</p></div>';
  }

  // 1. Marcação que o comentário já traz: **negrito** e *itálico* (os asteriscos somem)
  for (const [re, n, abre, fecha] of [[/\*\*([^*\n]+?)\*\*/g, 2, '<strong>', '</strong>'], [/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?![*\w])/g, 1, '<em>', '</em>']]) {
    for (const m of t.matchAll(re)) {
      const i = m.index + (n === 1 ? m[1].length : 0), f = m.index + m[0].length;
      if (!livre(i, f)) continue;
      ms.push({ i, f: i + n, abre: '', fecha: '', oculto: true }, { i: i + n, f: f - n, abre, fecha }, { i: f - n, f, abre: '', fecha: '', oculto: true });
    }
  }
  // 2. Citações literais longas: bloco quando fecham a frase, itálico quando a frase continua depois delas
  const blocos = [];
  for (const m of t.matchAll(/“([^“”\n]+)”|"([^"\n]+)"/g)) {
    if ((m[1] || m[2]).length < FMT_CITACAO) continue;
    const i = m.index, f = i + m[0].length, fecha = /^([.;:]?)(?=\s+[A-ZÀ-ÖØ-Þ“"(§]|\s*\n|\s*$)/.exec(t.slice(f));
    if (fecha) blocos.push([i, f + fecha[1].length]);
    else if (livre(i, f)) ms.push({ i, f, abre: '<em class="cit">', fecha: '</em>', cit: true });
  }
  const emCitacao = (i, f) => blocos.some((c) => i < c[1] && c[0] < f) || ms.some((m) => m.cit && i < m.f && m.i < f);
  // 3. Negrito do que se procura de relance, fora das citações
  const v = FMT_RE_VEREDITO.exec(t);
  if (v) por(0, v[0].length, '<strong class="ver">', '</strong>');
  const vistas = new Set();
  for (const m of t.matchAll(FMT_RE_REF)) {
    if (vistas.size >= FMT_MAX_REFS) break;
    const k = m[0].toLowerCase().replace(/\s+/g, ' ');
    if (vistas.has(k) || emCitacao(m.index, m.index + m[0].length)) continue;
    if (por(m.index, m.index + m[0].length, '<strong>', '</strong>')) vistas.add(k);
  }
  for (const m of t.matchAll(FMT_RE_SIM)) {
    const f = m.index + m[0].length, i = f - m[1].length;
    if (!emCitacao(m.index, f)) por(i, i + m[1].trimEnd().length, '<strong>', '</strong>');
  }
  // 4. Parágrafos: os do próprio texto, quando ele traz quebras; senão, os de fim de frase quando o texto é longo
  const partes = [];
  let pos = 0;
  const prosa = (a, b) => {
    while (a < b && /\s/.test(t[a])) a++;
    while (b > a && /\s/.test(t[b - 1])) b--;
    if (b <= a) return;
    if (marcado && t.includes('\n')) { let p = a; for (const m of t.slice(a, b).matchAll(/\n+/g)) { partes.push(['p', p, a + m.index]); p = a + m.index + m[0].length; } partes.push(['p', p, b]); }
    else if (t.length > FMT_LONGO) for (const [x, y] of fmtParagrafos(t, a, b)) partes.push(['p', x, y]);
    else partes.push(['p', a, b]);
  };
  for (const [i, f] of blocos.sort((x, y) => x[0] - y[0])) { prosa(pos, i); partes.push(['q', i, f]); pos = f; }
  prosa(pos, t.length);
  // Frase única que é uma enumeração comprida: cada item (depois do ponto e vírgula) começa numa linha
  for (const [tipo, a, b] of partes) {
    if (tipo !== 'p' || b - a <= FMT_ENUM) continue;
    const itens = fmtFimDeFrase(t, a, b, true);
    if (itens.length >= 2) for (const i of itens) if (livre(i, i + 1)) ms.push({ i, f: i + 1, abre: '<br>', fecha: '', oculto: true });
  }
  return '<div class="coment">' + partes.map(([tipo, a, b]) => { const h = desenhar(a, b); return h ? (tipo === 'q' ? '<blockquote>' + h + '</blockquote>' : '<p>' + h + '</p>') : ''; }).join('') + '</div>';
}
