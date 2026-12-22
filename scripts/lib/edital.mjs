// Conteúdo programático do Edital nº 1 – ANPD, de 18/12/2026 (DOU de 21/12/2026), lido de fontes/edital-anpd-2026.txt:
// os conhecimentos básicos do item 17.2.2 e os específicos do cargo 3 (qualquer formação), item a item, com o número e
// o texto do edital. É a base de dados/edital-vertical.json, e o teste usa a mesma leitura para garantir que nenhum
// item do edital ficou de fora do painel.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// Disciplinas na ordem do edital: sigla curta para a tela ("LP 5.7") e o título como o edital escreve
export const DISCIPLINAS_EDITAL = [
  { id: 'LP', parte: 'P1', titulo: 'LÍNGUA PORTUGUESA' },
  { id: 'EP', parte: 'P1', titulo: 'ÉTICA PÚBLICA E RESPONSABILIDADE PROFISSIONAL' },
  { id: 'RA', parte: 'P1', titulo: 'NOÇÕES DE REGULAÇÃO E AGÊNCIAS REGULADORAS' },
  { id: 'DA', parte: 'P1', titulo: 'NOÇÕES DE DIREITO ADMINISTRATIVO' },
  { id: 'PD', parte: 'P1', titulo: 'NOÇÕES DE PROTEÇÃO DE DADOS PESSOAIS, PROTEÇÃO DE CRIANÇAS E ADOLESCENTES NO AMBIENTE DIGITAL E OBRIGAÇÕES DAS PLATAFORMAS DIGITAIS' },
  { id: 'GR', parte: 'P2', titulo: 'GESTÃO DE RISCOS, GOVERNANÇA E CONFORMIDADE' },
  { id: 'MP', parte: 'P2', titulo: 'METODOLOGIA DE PESQUISA E PRODUÇÃO DE CONHECIMENTO' },
  { id: 'PP', parte: 'P2', titulo: 'POLÍTICAS PÚBLICAS DIGITAIS' },
  { id: 'GP', parte: 'P2', titulo: 'GESTÃO PÚBLICA' },
  { id: 'DC', parte: 'P2', titulo: 'DIREITO CONSTITUCIONAL E ADMINISTRATIVO' },
];

// Próximo número válido depois de "ant" ("1" → "1.1" ou "2"; "1.3" → "1.4" ou "2")
function proximo(ant, num) {
  if (!ant) return num === '1';
  const [a, b] = ant.split('.').map(Number), [x, y] = num.split('.').map(Number);
  if (y == null) return x === a + 1;
  return (b == null ? x === a && y === 1 : x === a && y === b + 1);
}

export function lerEdital(texto = readFileSync(join(RAIZ, 'fontes', 'edital-anpd-2026.txt'), 'utf8')) {
  const ls = texto.split('\n');
  const ini = ls.findIndex((l) => l.startsWith('17.2.2 CONHECIMENTOS BÁSICOS'));
  const fim = ls.findIndex((l, i) => i > ini && l.startsWith('# Anexo I'));
  // Corpo corrido, sem o rodapé do DOU que cai no meio da página e sem as linhas de comentário (#)
  const corpo = ls.slice(ini + 1, fim)
    .filter((l) => l.trim() && !l.startsWith('#') && !/^Este documento pode ser verificado|^http:\/\/www\.in\.gov\.br|^Nº \d+, .*-feira|^CARGO 3: ESPECIALISTA/.test(l))
    .join('\n')
    .replace(/-\n(?=[a-zà-ú])/g, '-')
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ');
  const itens = [];
  DISCIPLINAS_EDITAL.forEach((d, k) => {
    const i = corpo.indexOf(d.titulo + ':');
    if (i < 0) throw new Error('disciplina não achada no edital: ' + d.titulo);
    const prox = DISCIPLINAS_EDITAL[k + 1], j = prox ? corpo.indexOf(prox.titulo + ':') : corpo.length;
    const trecho = corpo.slice(i + d.titulo.length + 1, j).trim();
    // Candidatos a número: no começo ou depois de ponto, dois-pontos ou parêntese; só vale o que segue a numeração
    const re = /(?:^|(?<=[.:;)]\s))(\d+(?:\.\d+)?)\.?\s/g;
    let m, ant = null;
    const cortes = [];
    while ((m = re.exec(trecho))) if (proximo(ant, m[1])) { cortes.push([m.index, m[0].length, m[1]]); ant = m[1]; }
    cortes.forEach(([pos, tam, num], n) => {
      const ate = n + 1 < cortes.length ? cortes[n + 1][0] : trecho.length;
      itens.push({ disc: d.id, num, texto: trecho.slice(pos + tam, ate).trim() });
    });
  });
  return itens;
}

// ---------- Material de cada item (mesma regra de src/js/10b-edital.js) ----------
// Norma: "lei" inteira, "lei:art" exato ou "lei:ini..fim" (pelo número do artigo, com os de letra dentro da faixa)
export function casaNorma(spec, l, art) {
  const i = spec.indexOf(':');
  if (i < 0) return spec === l;
  if (spec.slice(0, i) !== l || art == null) return false;
  const a = spec.slice(i + 1);
  if (!a.includes('..')) return a === String(art);
  const [ini, fim] = a.split('..').map((x) => parseInt(x, 10)), n = parseInt(art, 10);
  return Number.isFinite(n) && n >= ini && n <= fim;
}
// A questão é do item: cita um artigo das normas, ou é de um tema ou bloco do item e traz todos os termos
export function questaoDoItem(it, q, res = it.termos ? it.termos.map((t) => new RegExp(t, 'i')) : []) {
  if ((it.normas || []).some((n) => casaNorma(n, q.l, q.art))) return true;
  if (!((it.blocos || []).includes(q.b) || (q.tm && (it.subtemas || []).includes(q.tm)))) return false;
  const txt = (q.e || '') + ' ' + (q.r || '');
  return res.every((re) => re.test(txt));
}
// O que o cargo 3 cobra: a régua é dados/fora-do-edital.json, aplicada pela função do próprio app
// (src/js/01a-edital.js, criterioEdital). O build e os scripts carregam a função desse arquivo: não há cópia.
export const FORA = JSON.parse(readFileSync(join(RAIZ, 'dados', 'fora-do-edital.json'), 'utf8'));
export const CRITERIO = new Function(readFileSync(join(RAIZ, 'src', 'js', '01a-edital.js'), 'utf8') + '\nreturn criterioEdital;')()(FORA);
export const BLOCOS_FORA = FORA.blocos.map((b) => b.id);
export const RE_METODOLOGIA = CRITERIO.metodologia;
export const RE_FALHAS_MERCADO = CRITERIO.falhas;
export function itemNoEdital(q) { return CRITERIO.item(q); }
export function cardNoEdital(n) { return CRITERIO.card(n); }

// ---------- Disciplina do edital de cada questão (simulado com as cotas da estimativa) ----------
// Cada bloco cai numa parte da prova (P1 ou P2, como em src/js/01-dados.js) e tem uma disciplina do edital padrão. A
// questão fica com a disciplina padrão quando algum item dela a casa (ou quando nenhum item a casa); se só itens de
// outra disciplina da mesma parte a casam, fica com a que mais itens casam (empate: a primeira na ordem do edital).
// Nunca muda de parte, para a nota da P1 e da P2 continuar a mesma do painel.
export const BLOCO_ED = {
  portugues: 'LP', 'etica-improbidade': 'EP', 'regulacao-teoria': 'RA', 'lei-13848': 'RA', 'lei-9784': 'RA',
  administrativo: 'DA', lai: 'DA', 'eca-digital': 'PD', 'marco-civil': 'PD',
  riscos: 'GR', economia: 'MP', ia: 'PP', gdpr: 'PP', 'gestao-publica': 'GP', 'dados-bi': 'GP', constitucional: 'DC',
};
export function edPadrao(b) { return BLOCO_ED[b] || (/^(lgpd|res)-/.test(b) ? 'PD' : null); }
// Tema de trilha de uma disciplina do edital (pelo prefixo: gr- riscos, ge- gestão pública, pp- políticas públicas digitais,
// ep- ética pública) decide a disciplina da questão quando o bloco é da mesma parte da prova: o item de políticas digitais
// escrito no bloco de gestão pública conta para PP, não para GP
export const TEMA_ED = { gr: 'GR', ge: 'GP', pp: 'PP', ep: 'EP' };
export function edDoTema(tm) { return tm ? TEMA_ED[tm.split('-')[0]] || null : null; }
const PARTE_ED = Object.fromEntries(DISCIPLINAS_EDITAL.map((d) => [d.id, d.parte]));
export function disciplinasEdital(questoes, itens) {
  const res = itens.map((it) => (it.termos || []).map((t) => new RegExp(t, 'i')));
  const ordem = DISCIPLINAS_EDITAL.map((d) => d.id), out = new Map();
  for (const q of questoes) {
    if (!itemNoEdital(q)) continue;
    const pad = edPadrao(q.b);
    if (!pad) continue;
    const porTema = edDoTema(q.tm);
    if (porTema && PARTE_ED[porTema] === PARTE_ED[pad]) { out.set(q.id, porTema); continue; }
    const conta = {};
    itens.forEach((it, i) => { if (PARTE_ED[it.disc] === PARTE_ED[pad] && questaoDoItem(it, q, res[i])) conta[it.disc] = (conta[it.disc] || 0) + 1; });
    const ks = Object.keys(conta);
    out.set(q.id, !ks.length || conta[pad] ? pad : ks.sort((a, b) => conta[b] - conta[a] || ordem.indexOf(a) - ordem.indexOf(b))[0]);
  }
  return out;
}
