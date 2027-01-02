// Partes novas da aula (src/js/11b-partes-aula.js), usadas pela trilha de redação oficial: o par "assim não / assim
// sim", o documento-modelo anotado (com o exercício "ache o erro") e os itens do banco respondíveis dentro da aula.
// Aula que não usa esses campos sai igual a antes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ler = (f) => fs.readFileSync(new URL('../src/js/' + f, import.meta.url), 'utf8');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BANCO = [
  { id: 'q-1', e: 'Enunciado <um>.', g: 'C', c: 'Certo. Comentário do item.', r: 'MRPR, item 5', o: 1, pv: 'Cebraspe · Prova X' },
  { id: 'q-2', e: 'Enunciado dois.', g: 'E', c: 'Errado. Outro comentário.', r: 'MRPR, item 4.4' },
  { id: 'q-me', e: 'Múltipla escolha.', g: 'B', al: ['a', 'b'], c: 'Letra B.', r: 'x' }
];
function carregar(sessao) {
  const stubs = {
    D: { trilhas: [] }, AO_JUNTAR: [], Q: [], agrupar: () => new Map(), esc, grifarProsa: (t) => esc(t), notaEstadosItem: () => '', QI: new Map(BANCO.map((q) => [q.id, q])), ARTI: new Map(),
    comentarioHtml: (t) => '<div class="coment"><p>' + esc(t) + '</p></div>', seloReal: (q) => (q.o ? '<span class="selo real">Item real</span>' : ''),
    nomeResp: (q, r) => (r === 'C' ? 'CERTO' : 'ERRADO'), nomeGab: (q) => (q.g === 'C' ? 'certo' : 'errado')
  };
  const nomes = Object.keys(stubs);
  return new Function(...nomes, 'let nCaixaArt = 0, sessao = ' + JSON.stringify(sessao || null) + ';\n' + ler('11-trilhas.js') + '\n' + ler('11b-partes-aula.js') +
    '\nreturn { htmlParteAula, htmlParAula, htmlModeloAula, htmlItensAula, htmlItemAula };')(...nomes.map((k) => stubs[k]));
}
const base = { mapa: new Map(), lei: null };

test('aula antiga, sem os campos novos, sai idêntica', () => {
  const { htmlParteAula } = carregar();
  const p = { t: 'Título', texto: 'Um texto.', lista: ['a', 'b'], tabela: { cab: ['A', 'B'], linhas: [['1', '2']] }, depois: 'Depois.', mnemo: 'Lembre' };
  assert.equal(htmlParteAula(p, 0, base),
    '<section class="parte"><h3><span class="parte-n">1</span><span>Título</span></h3><p>Um texto.</p><ul class="lista-chave"><li>a</li><li>b</li></ul>' +
    '<div class="tabela-env"><table class="tab-aula"><thead><tr><th scope="col">A</th><th scope="col">B</th></tr></thead><tbody><tr><th scope="row">1</th><td data-c="B">2</td></tr></tbody></table></div>' +
    '<p>Depois.</p><div class="caixa cx-mnemo"><span class="rotulo">Para lembrar</span><p>Lembre</p></div><div class="art-inline" id="art-1" hidden></div></section>');
});

test('par: dois cartões rotulados e o porquê, com o texto escapado', () => {
  const { htmlParAula, htmlParteAula } = carregar();
  const h = htmlParAula([{ nao: 'Tenho a honra de <informar>', sim: 'Informo', porque: 'Forma direta.' }]);
  assert.match(h, /class="par-aula"/);
  assert.match(h, /par-nao[^>]*>.*Assim não.*Tenho a honra de &lt;informar&gt;/s);
  assert.match(h, /par-sim[^>]*>.*Assim sim.*Informo/s);
  assert.match(h, /par-porque[^>]*>.*Forma direta\./s);
  assert.ok(!/<informar>/.test(h), 'texto sem escapar');
  assert.ok(h.indexOf('par-nao') < h.indexOf('par-sim'));
  assert.equal(htmlParAula([]), '');
  assert.match(htmlParteAula({ t: 'T', par: [{ nao: 'a', sim: 'b', porque: 'c' }] }, 0, base), /class="par-aula"/);
});

const MODELO = { linhas: [
  { n: 1, texto: 'OFÍCIO Nº 1/2026/X', alinh: 'esq', nota: 'Tipo em maiúsculas.' },
  { n: null, texto: 'Linha sem <nota>', alinh: 'dir', nota: null },
  { n: 2, texto: '**Assunto: Pedido.**', alinh: 'esq', nota: 'Em negrito.', erro: 'O assunto não leva verbo.' }
] };

test('modelo anotado: marcador numerado abre a nota; linha sem número não é botão', () => {
  const { htmlModeloAula } = carregar();
  const h = htmlModeloAula(MODELO, false);
  assert.match(h, /class="modelo"/);
  assert.equal((h.match(/data-acao="modelo-nota"/g) || []).length, 2);
  assert.ok(!/modelo-ache/.test(h));
  assert.match(h, /al-dir/);
  assert.match(h, /Linha sem &lt;nota&gt;/);
  assert.match(h, /<strong>Assunto: Pedido\.<\/strong>/);
  // cada botão aponta para a própria nota, que começa escondida
  for (const m of h.matchAll(/aria-controls="([^"]+)"/g)) assert.match(h, new RegExp('id="' + m[1] + '"[^>]* hidden'));
  assert.match(h, /Tipo em maiúsculas\./);
  // fora do exercício, a explicação do erro não aparece
  assert.ok(!/não leva verbo/.test(h));
});

test('ache o erro: toda linha é tocável, a errada traz a explicação e o placar conta os erros', () => {
  const { htmlModeloAula, htmlParteAula } = carregar();
  const h = htmlModeloAula(MODELO, true);
  assert.match(h, /class="modelo ache"/);
  assert.equal((h.match(/data-acao="modelo-ache"/g) || []).length, 3);
  assert.equal((h.match(/data-erro="1"/g) || []).length, 1);
  assert.match(h, /0 de 1/);
  assert.match(h, /O assunto não leva verbo\./);
  assert.match(h, /Aqui está certo/);
  // sem nenhuma linha com erro, o exercício não existe: sai o modelo comum
  const sem = htmlModeloAula({ linhas: MODELO.linhas.slice(0, 2) }, true);
  assert.ok(!/modelo-ache/.test(sem) && /class="modelo"/.test(sem));
  assert.match(htmlParteAula({ t: 'T', modelo: MODELO, ache: true }, 0, base), /modelo ache/);
  assert.match(htmlParteAula({ t: 'T', modelo: MODELO }, 0, base), /class="modelo"/);
});

test('itens embutidos: respondíveis em C/E; id inexistente some sem erro', () => {
  const { htmlItensAula, htmlItemAula, htmlParteAula } = carregar();
  const h = htmlItensAula(['q-1', 'nao-existe', 'q-2', 'q-me']);
  assert.equal((h.match(/class="item-aula"/g) || []).length, 2, 'só os itens C/E que existem');
  assert.equal((h.match(/data-acao="aula-item"/g) || []).length, 4);
  assert.match(h, /data-q="q-1" data-r="C"/);
  assert.match(h, /Enunciado &lt;um&gt;\./);
  assert.ok(!/Comentário do item/.test(h), 'o comentário só aparece depois da resposta');
  assert.equal(htmlItensAula(['nao-existe']), '');
  assert.equal(htmlItensAula([]), '');
  assert.equal(htmlItensAula(undefined), '');
  // parte só com itens que não existem mais: a parte inteira some
  assert.equal(htmlParteAula({ t: 'Agora você', itens: ['nao-existe'] }, 0, base), '');
  assert.match(htmlParteAula({ t: 'Agora você', itens: ['q-1'] }, 0, base), /item-aula/);
  // respondido: veredito, gabarito e comentário, sem botões de resposta
  const r = htmlItemAula(BANCO[0], 'E');
  assert.match(r, /veredito no/);
  assert.match(r, /Comentário do item/);
  assert.ok(!/data-acao="aula-item"/.test(r));
  assert.match(htmlItemAula(BANCO[0], 'C'), /veredito ok/);
});

test('com sessão aberta (aula revista no meio da sessão), os itens embutidos não aparecem', () => {
  const { htmlParteAula } = carregar({ modo: 'treino' });
  assert.equal(htmlParteAula({ t: 'Agora você', itens: ['q-1'] }, 0, base), '');
  assert.match(htmlParteAula({ t: 'T', texto: 'x', itens: ['q-1'] }, 0, base), /<p>x<\/p>/);
});

test('"art. N" na aula abre o artigo da norma citada, e não o de mesmo número na norma da aula', () => {
  const fonte = ler('09-lei.js');
  const codigo = fonte.slice(fonte.indexOf('const NOMES_NORMA = '), fonte.indexOf('function grifarProsa('));
  const LEIS = {
    lgpd: { nome: 'LGPD — Lei nº 13.709/2018' }, lei9784: { nome: 'Lei nº 9.784/1999 — Processo Administrativo' }, cf88: { nome: 'Constituição Federal de 1988' },
    res1: { nome: 'Resolução CD/ANPD nº 1/2021 — Fiscalização' }, inmpcgu1: { nome: 'IN Conjunta MP/CGU nº 1/2016' },
    res36: { nome: 'Resolução CD/ANPD nº 36/2026 — aprova o Regimento Interno' }, regimento: { nome: 'Regimento Interno da ANPD — Anexo da Resolução CD/ANPD nº 36/2026' },
  };
  const ch = (l, a) => (l === 'lgpd' ? a : l + ':' + a), ARTI = new Map();
  for (const l of Object.keys(LEIS)) for (const a of ['2', '2-A', '5', '52']) ARTI.set(ch(l, a), { lei: l, id: a });
  const ref = new Function('LEIS', 'ARTI', 'chave', 'artigoVivo', codigo + ';return refDeArtigo;')(LEIS, ARTI, ch, () => true);
  const aula = { mapa: new Map([['52', 'lei9784:52']]), lei: 'lei9784' }, parte = { mapa: new Map(), lei: 'regimento' };
  const casos = [
    [aula, 'extingue o processo (', 'art. 52', ').', 'lei9784:52'],
    [aula, 'as sanções do ', 'art. 52', ' da LGPD', '52'],
    [aula, 'na Lei 13.709, ', 'art. 52', '', '52'],
    [aula, 'o ', 'art. 5º, LXXII', ', da Constituição', 'cf88:5'],
    [aula, 'segue a Lei 1.234 (', 'art. 52', ')', null],
    [parte, 'o que ele traz (', 'art. 5º', ')', 'regimento:5'],
    [parte, '(Resolução 36, ', 'art. 2º', ')', 'res36:2'],
    [aula, 'interrompe (', 'art. 2º-A', ')', 'lei9784:2-A'],
    [aula, '(Res. 1/2021, ', 'art. 5º', ')', 'res1:5'],
  ];
  for (const [refs, antes, txt, depois, quer] of casos) assert.equal(ref(refs, txt, antes, depois), quer, antes + txt + depois);
});
