import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { validar } from './validar.mjs';
import { montarDados, rotuloRef, copiaDoTrecho } from './build.mjs';
import { jsDoApp } from './lib/fonte.mjs';
import { lacunas } from './lib/cloze.mjs';

test('banco de questões sem erros e com trechos conferidos', () => {
  const { erros, questoes } = validar({ silencioso: true });
  assert.deepEqual(erros, []);
  assert.ok(questoes.length > 300);
});

test('toda questão de LGPD cita trecho literal', () => {
  const { questoes } = validar({ silencioso: true });
  const semTrecho = questoes.filter((q) => q.ref.startsWith('lgpd') && !q.trecho.length);
  assert.deepEqual(semTrecho.map((q) => q.id), []);
});

test('situação hipotética e item de reescrita nunca são dificuldade 1 (docs/padrao-cebraspe.md, protocolo 5)', () => {
  const { questoes } = validar({ silencioso: true });
  const reescrita = /could be replaced|can be replaced|replaced with|substituí|reescrit|mantém(-se)? (a correção|o sentido)|preserva(m)? (a correção|o sentido)|\bretoma\b|o pronome|refers to|refere-se a/i;
  const faceis = questoes.filter((q) => q.origem !== 'real' && q.dif === '1' && (/^situação hipotética/i.test(q.enunciado || '') || reescrita.test(q.enunciado || '')));
  assert.deepEqual(faceis.map((q) => q.id), []);
});

test('item errado autoral tem um único erro: o comentário não admite dois (docs/padrao-cebraspe.md, protocolo 2)', () => {
  const { questoes } = validar({ silencioso: true });
  const re = /errad[oa] duas vezes|erra duas vezes|dois erros|errad[oa] nas duas partes|erra nas duas partes/i;
  const duplos = questoes.filter((q) => q.origem !== 'real' && q.gab === 'E' && re.test(q.comentario || ''));
  assert.deepEqual(duplos.map((q) => q.id), []);
});

test('dados do build cobrem blocos, lei e cronograma', () => {
  const d = montarDados();
  const blocos = new Set(d.blocos.map((b) => b.id));
  for (const q of d.questoes) assert.ok(blocos.has(q.b), q.id);
  for (const f of d.cronograma.fases) for (const s of f.semanas) for (const dia of s.dias) for (const b of dia.blocos) assert.ok(blocos.has(b), dia.data + ' ' + b);
  // Discursiva no plano: uma por semana, duas por semana nas seis últimas antes da prova
  const temas = new Set(d.discursivas.temas.map((t) => t.id));
  const discs = d.cronograma.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((x) => x.disc);
  for (const x of discs) assert.ok(temas.has(x.disc), x.data + ' ' + x.disc);
  // Do plano refeito pelo edital em diante, a discursiva do dia segue o formato da prova (edital, item 9.1): redação
  // (conhecimentos básicos) ou questão com situação-problema (específicos), até 20 linhas e 20 pontos, desconto 4 × NE ÷ TL
  const tema = new Map(d.discursivas.temas.map((t) => [t.id, t]));
  for (const x of discs.filter((y) => y.data >= d.cronograma.atrasoDesde)) {
    const t = tema.get(x.disc);
    assert.ok(['redacao', 'situacao'].includes(t.parte) && t.linhas === 20 && t.pontos === 20 && t.fatorErro === 4 && !t.fora, x.data + ' ' + x.disc + ' fora do formato do edital');
  }
  assert.ok(d.discursivas.temas.filter((t) => t.parte === 'redacao').length >= 2 && d.discursivas.temas.filter((t) => t.parte === 'situacao').length >= 2);
  const semana = (iso) => { const t = Date.parse(iso + 'T12:00:00Z') / 86400000; return Math.floor((t - 4) / 7); };
  const porSemana = new Map();
  for (const x of discs) porSemana.set(semana(x.data), (porSemana.get(semana(x.data)) || 0) + 1);
  const ultima = semana(d.cronograma.prova);
  // Só as semanas que têm dias no plano: o replanejamento de 23/11/2026 deixou sem dias as semanas que andaram para a frente
  const comDias = new Set(d.cronograma.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).map((x) => semana(x.data)));
  for (let w = semana(discs[0].data); w <= ultima; w++) if (comDias.has(w) && w >= semana(d.cronograma.replanejado || '2000-01-01')) assert.ok((porSemana.get(w) || 0) >= (ultima - w < 6 ? 2 : 1), 'semana ' + w + ': ' + (porSemana.get(w) || 0));
  assert.equal(d.lei.lgpd.artigos.length, 80);
});

test('rótulos de referência', () => {
  assert.equal(rotuloRef('lgpd 5, VIII'), 'LGPD, art. 5º, VIII');
  assert.equal(rotuloRef('lgpd 55-J, § 2º'), 'LGPD, art. 55-J, § 2º');
  assert.equal(rotuloRef('res19 Anexo II, cláusula 16.1'), 'Res. CD/ANPD 19/2024, Anexo II, cláusula 16.1');
  assert.equal(rotuloRef('decreto 10411'), 'Decreto nº 10.411/2020');
  assert.equal(rotuloRef('tjue C-311/18'), 'TJUE · C-311/18 (Schrems II)');
  assert.equal(rotuloRef('res15'), 'Res. CD/ANPD 15/2024');
});

test('gabarito equilibrado entre certo e errado', () => {
  const { questoes } = validar({ silencioso: true });
  const c = questoes.filter((q) => q.gab === 'C').length / questoes.length;
  assert.ok(c >= 0.4 && c <= 0.6, 'proporção de C fora de 40–60%: ' + (c * 100).toFixed(1) + '%');
});

test('questões de lei não anexada saem marcadas para conferir', () => {
  const d = montarDados();
  const anexadas = new Set(Object.keys(d.lei));
  for (const q of d.questoes) {
    if (anexadas.has(q.l) || q.l === 'doutrina' || q.l === 'texto') assert.equal(q.v, undefined, q.id);
    else assert.equal(q.v, 0, q.id);
  }
});

test('cards cloze têm ao menos uma lacuna', () => {
  const d = montarDados();
  for (const n of d.cloze) assert.match(n.t, /\{\{[^}]+\}\}/, n.r);
});

test('pacote compactado volta igual ao original no app', async () => {
  const { empacotar, dividir } = await import('./build.mjs');
  const d = montarDados();
  // O pacote vai em dois blocos (núcleo e textos): o app lê o núcleo, desenha a primeira tela e junta os textos depois
  const { nucleo: pacote, textos } = JSON.parse(JSON.stringify(dividir(empacotar(d))));
  assert.ok(JSON.stringify(pacote).length + JSON.stringify(textos).length < JSON.stringify(d).length);
  assert.ok(JSON.stringify(pacote).length < JSON.stringify(textos).length / 3, 'o núcleo precisa ser bem menor que os textos');
  // O mesmo trecho que o app roda logo depois de ler o núcleo; antes de os textos entrarem, ler um deles é erro
  const js = jsDoApp(new URL('..', import.meta.url).pathname);
  const ini = js.indexOf('// O pacote chega enxuto'), fim = js.indexOf('// O bloco dos textos vem depois do código');
  assert.ok(ini > 0 && fim > ini);
  const erro = console.error;
  console.error = () => {};
  try {
    new Function('D', 'T', 'assert', js.slice(ini, fim) + `
      assert.throws(() => D.questoes[0].e, /antes de carregar/);
      assert.throws(() => Object.values(D.lei)[0].artigos[0].texto, /antes de carregar/);
      assert.throws(() => D.claro, /antes de carregar/);
      juntarTextos(T);`)(pacote, textos, assert);
  } finally { console.error = erro; }
  delete pacote.tab;
  delete pacote.mortos;
  const esperado = JSON.parse(JSON.stringify(d));
  // A diferença do banco inteiro de uma vez estoura a memória do processo: aponta o primeiro elemento que difere
  for (const k of Object.keys(esperado)) {
    const a = pacote[k], b = esperado[k];
    if (Array.isArray(b)) b.forEach((x, i) => { if (JSON.stringify(a && a[i]) !== JSON.stringify(x)) assert.deepEqual(a && a[i], x, k + '[' + i + ']'); });
  }
  assert.deepEqual(pacote, esperado);
});

// Um erro de sintaxe em qualquer parte de src/js derruba o painel inteiro; o build não roda o JS e não percebe
test('JS do app compila', () => {
  assert.doesNotThrow(() => new Function(jsDoApp(new URL('..', import.meta.url).pathname)));
});

test('plano do zero: subtemas existem, seguem a ordem da trilha e trazem os blocos dos próprios itens', () => {
  const d = montarDados();
  const dias = d.cronograma.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((x) => x.st);
  // Eram 63: os 4 dias da trilha de segurança da informação (fora do cargo 3) deixaram de ter subtema
  assert.ok(dias.length >= 55, 'poucos dias com subtema: ' + dias.length);
  const pos = new Map(), trilhaDe = new Map();
  for (const t of d.trilhas) t.subtemas.forEach((st, i) => { pos.set(st.id, i); trilhaDe.set(st.id, t.id); });
  const primeiro = new Map();
  for (const x of dias) {
    assert.ok(pos.has(x.st), x.data + ': subtema inexistente ' + x.st);
    assert.equal(x.modo, 'treino', x.data + ': subtema em dia que não é de treino');
    if (!primeiro.has(x.st)) primeiro.set(x.st, x.data);
    // a maior parte dos itens do subtema vem dos blocos do dia (o atraso dá baixa por bloco)
    const itens = d.questoes.filter((q) => q.tm === x.st), noDia = itens.filter((q) => x.blocos.includes(q.b)).length;
    assert.ok(noDia * 2 >= itens.length, x.data + ' ' + x.st + ': só ' + noDia + ' de ' + itens.length + ' itens nos blocos do dia');
  }
  for (const [st, data] of primeiro) for (const [outro, data2] of primeiro) {
    if (trilhaDe.get(st) !== trilhaDe.get(outro) || pos.get(st) >= pos.get(outro)) continue;
    assert.ok(data < data2, 'fora da ordem da trilha: ' + st + ' (' + data + ') depois de ' + outro + ' (' + data2 + ')');
  }
});

test('normas sem redação antiga repetida ao lado da atual (mesmo rótulo, texto quase igual, em linhas seguidas)', () => {
  const d = montarDados();
  const rot = (l) => { const m = /^\s*[“"]?((?:Art\.\s?[\dA-Zº°-]+|§\s?\d+\s?[º°]?(?:-[A-Z])?|Parágrafo único|[IVXLC]+(?:-[A-Z])?\s?[-–]|[a-z]\)))/.exec(l); return m ? m[1].replace(/\s/g, '') : null; };
  const palavras = (s) => new Set(s.toLowerCase().replace(/\([^)]*\)/g, '').split(/[^a-zà-ú0-9]+/).filter((w) => w.length > 3));
  const repetidas = [];
  for (const [id, L] of Object.entries(d.lei)) for (const a of L.artigos) {
    const ls = a.texto.split('\n').filter((x) => x.trim());
    for (let i = 1; i < ls.length; i++) {
      const r = rot(ls[i]);
      if (!r || r !== rot(ls[i - 1])) continue;
      const A = palavras(ls[i - 1]), B = palavras(ls[i]);
      if ([...A].filter((w) => B.has(w)).length / Math.max(1, Math.min(A.size, B.size)) >= 0.5) repetidas.push(id + ':' + a.id + ' ' + r);
    }
  }
  assert.deepEqual(repetidas, []);
});

test('notas de redação, inclusão e revogação nas normas sempre fechadas com parêntese', () => {
  const d = montarDados();
  const abertas = [];
  for (const [id, L] of Object.entries(d.lei)) for (const a of L.artigos) for (const l of a.texto.split('\n')) {
    if (/\((Redação dada|Incluíd[oa]|Revogad[oa])[^)]*$/.test(l)) abertas.push(id + ':' + a.id + ' ' + l.slice(0, 60));
    // rótulo de link do Planalto que não é texto da norma
    if (/[).\d]\s+\(?(?:[Vv]igência|Produção de efeitos?)\)?(\s|$)/.test(l)) abertas.push(id + ':' + a.id + ' Vigência: ' + l.slice(-60));
    // e abertas: "c) Revogada);" sem o parêntese de abertura
    if (/(?:^|[\s)–-])Revogad[oa]\)/.test(l) && !/\(Revogad[oa]\)/.test(l)) abertas.push(id + ':' + a.id + ' ' + l.slice(0, 60));
  }
  assert.deepEqual(abertas, []);
});

test('itens certos: todo número do enunciado está na norma citada (ou foi conferido à mão)', async () => {
  const { auditarNumeros } = await import('./auditar-numeros.mjs');
  const v = validar({ silencioso: true });
  assert.deepEqual(auditarNumeros(v).map((s) => s.id + ' ' + s.faltam.join(',')), []);
  // e a auditoria pega um prazo trocado
  const q = v.questoes.find((x) => x.id === 'air-08');
  const falso = { ...q, id: 'teste', enunciado: q.enunciado.replace('45 dias', '30 dias') };
  assert.equal(auditarNumeros({ questoes: [falso], leis: v.leis }).length, 1);
});

test('comentários: todo prazo ou percentual está em alguma norma anexada ou no enunciado (ou foi conferido à mão)', async () => {
  const { auditarPrazosComentarios } = await import('./auditar-numeros.mjs');
  const v = validar({ silencioso: true });
  assert.deepEqual(auditarPrazosComentarios(v).map((s) => s.id + ' ' + s.faltam.join(',')), []);
  // e a auditoria pega um prazo inventado no comentário
  const q = v.questoes.find((x) => /\b15 dias\b/.test(x.comentario) && !/\b17 dias\b/.test(x.enunciado));
  const falso = { ...q, id: 'teste', comentario: q.comentario.replace(/\b15 dias\b/, '17 dias') };
  assert.equal(auditarPrazosComentarios({ questoes: [falso], leis: v.leis }).length, 1);
});

test('nota interna do arquivo (//) não vaza para o texto do item', () => {
  const vazados = validar({ silencioso: true }).questoes.filter((q) => ['enunciado', 'comentario', 'apoio'].some((k) => /(^|\n)\s*\/\//.test(q[k] || ''))).map((q) => q.id);
  assert.deepEqual(vazados, []);
});

test('comentário em português, também nos itens de inglês (citações entre aspas à parte)', () => {
  const EN = new Set('the and of to is in that it not for are was with as be by this on or from but text its they which only'.split(' '));
  const PT = new Set('o a os as de do da dos das e que é não em no na para por um uma com se ao à pelo pela texto mas'.split(' '));
  const ingles = validar({ silencioso: true }).questoes.filter((q) => {
    let en = 0, pt = 0;
    for (const t of q.comentario.toLowerCase().replace(/[“"][^”"]*[”"]/g, ' ').split(/[^a-zà-ú]+/)) { if (EN.has(t)) en++; if (PT.has(t)) pt++; }
    return en >= 4 && en > pt;
  }).map((q) => q.id);
  assert.deepEqual(ingles, []);
});

test('sem LaTeX cru no texto do item (o painel não renderiza fórmula: vai em texto, com × ÷ √ x̄ Q₁)', () => {
  const comLatex = validar({ silencioso: true }).questoes.filter((q) => [q.enunciado, q.comentario, q.apoio || '', ...(q.alt || [])].some((t) => /\\[a-zA-Z]{2,}|(^|[^R\\])\$(?=\S)/.test(t))).map((q) => q.id);
  assert.deepEqual(comLatex, []);
});

test('item real é da prova: "molde", "inédita" ou "adaptada" na prova vão como origem adaptada', () => {
  const falsos = validar({ silencioso: true }).questoes.filter((q) => q.origem === 'real' && /molde|in[ée]dit|adaptad/i.test(q.prova || '')).map((q) => q.id);
  assert.deepEqual(falsos, []);
});

test('fonte de doutrina com nome de bloco é o bloco do próprio item (o rótulo "Fonte" não aponta outro assunto)', () => {
  const blocos = JSON.parse(readFileSync(new URL('../questoes/blocos.json', import.meta.url), 'utf8')).blocos;
  const nome = new Map(blocos.map((b) => [b.id, b.nome])), nomes = new Set(blocos.map((b) => b.nome));
  const trocadas = validar({ silencioso: true }).questoes.filter((q) => /^doutrina /.test(q.ref || '') && nomes.has(q.ref.slice(9).trim()) && q.ref.slice(9).trim() !== nome.get(q.bloco)).map((q) => q.id);
  assert.deepEqual(trocadas, []);
});

test('sem marcação de markdown no texto do item (crase de código, *ênfase*): o painel mostra como texto', () => {
  const marcados = validar({ silencioso: true }).questoes.filter((q) => [q.enunciado, q.comentario, ...(q.alt || [])].some((t) => /`|(^|[\s(])\*[^*\s][^*]*\*(?=[\s,.;:)]|$)/.test(t))).map((q) => q.id);
  assert.deepEqual(marcados, []);
});

test('glossário: cada padrão marca uma entrada só (o termo grifado não abre a definição de outra)', () => {
  const { glossario } = validar({ silencioso: true });
  const sem = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const dono = new Map(), repetidos = [];
  for (const g of glossario) for (const p of g.padroes) { const k = sem(p); if (dono.has(k) && dono.get(k) !== g.termo) repetidos.push(p + ': ' + dono.get(k) + ' × ' + g.termo); else dono.set(k, g.termo); }
  assert.deepEqual(repetidos, []);
});

test('item autoral não copia 60% ou mais do trecho da norma (padrão Cebraspe)', () => {
  const copiados = validar({ silencioso: true }).questoes
    .filter((q) => q.origem !== 'real' && q.trecho && q.trecho.length && copiaDoTrecho(q.enunciado, q.trecho) >= 0.6)
    .map((q) => q.id);
  assert.deepEqual(copiados, [], 'reescreva em paráfrase ou situação hipotética (docs/padrao-cebraspe.md)');
});

// O tamanho não pode entregar o gabarito: em cada quarto do banco autoral (do item mais curto ao mais longo) e nas
// situações hipotéticas, os certos ficam entre 38% e 62%, como nos itens reais da banca
test('tamanho do item e situação hipotética não entregam o gabarito', () => {
  const qs = validar({ silencioso: true }).questoes.filter((q) => q.origem !== 'real' && !q.alt.length && /^[CE]$/.test(q.gab) && !/^(pt|en)/.test(q.id));
  const tam = (q) => q.enunciado.split(/\s+/).length;
  const ord = qs.slice().sort((a, b) => tam(a) - tam(b)), n = ord.length;
  const certos = (a) => Math.round(100 * a.filter((q) => q.gab === 'C').length / a.length);
  const grupos = [0, 1, 2, 3].map((i) => certos(ord.slice(Math.floor(i * n / 4), Math.floor((i + 1) * n / 4))));
  grupos.push(certos(qs.filter((q) => /^Situação hipotética/.test(q.enunciado))));
  assert.ok(grupos.every((p) => p >= 38 && p <= 62), '% de certos por quarto de tamanho e nos casos: ' + grupos.join(' / '));
});

// Nem palavra solta: "dispensa" chegou a marcar 81% de itens errados (na banca, 63%), e quem treina aqui aprenderia
// a chutar pela palavra. Com 40 itens ou mais, cada sinal fica entre 30% e 70% de errados, como nos itens reais
test('palavras-sinal não entregam o gabarito', () => {
  const qs = validar({ silencioso: true }).questoes.filter((q) => q.origem !== 'real' && !q.alt.length && /^[CE]$/.test(q.gab) && !/^(pt|en)/.test(q.id));
  const SINAIS = { dispensa: /dispens/i, qualquer: /\bqualquer\b/i, 'ainda que': /ainda que/i, basta: /\bbasta/i, 'todo(s)/toda(s)': /\btod[oa]s?\b/i,
    independe: /independ/i, 'desde que': /desde que/i, exclusivo: /exclusiv/i, vedado: /\bvedad[oa]s?\b/i, 'somente/apenas/só': /\b(somente|apenas)\b|\bsó\b/i,
    integral: /integral/i, imediato: /imediat/i, 'salvo/exceto': /\b(salvo|exceto)\b/i, deve: /\bdev(e|em|erá|erão)\b/i, pode: /\bpod(e|em|erá|erão)\b/i, 'não': /\bnão\b/i,
    diretamente: /diretamente/i, 'for (quando for, se for)': /\bfor\b/i, 'além': /\balém\b/i, conforme: /\bconforme\b/i };
  const fora = [];
  for (const [nome, re] of Object.entries(SINAIS)) {
    const a = qs.filter((q) => re.test(q.enunciado)), e = Math.round(100 * a.filter((q) => q.gab === 'E').length / (a.length || 1));
    if (a.length >= 40 && (e < 30 || e > 70)) fora.push(nome + ' ' + e + '% errados em ' + a.length);
  }
  assert.deepEqual(fora, [], 'palavras que entregam o gabarito: ' + fora.join('; '));
});

test('itens do RPG: nove por raridade e encaixe, com o texto literal da LGPD', () => {
  const src = readFileSync(new URL('../src/js/06-jornada.js', import.meta.url), 'utf8');
  const lista = src.slice(src.indexOf('const ITENS_RPG = ['), src.indexOf('];', src.indexOf('const ITENS_RPG = [')));
  const itens = [...lista.matchAll(/id: '([^']+)', slot: '(\w+)', rar: '(\w+)', nome: '([^']+)', lore: '([^']+)', ref: '([^']+)'/g)].map((m) => ({ id: m[1], slot: m[2], rar: m[3], lore: m[5], ref: m[6] }));
  const lgpd = readFileSync(new URL('../fontes/lgpd.txt', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.equal(new Set(itens.map((x) => x.id)).size, itens.length, 'id repetido');
  const pares = {};
  for (const x of itens) pares[x.slot + '/' + x.rar] = (pares[x.slot + '/' + x.rar] || 0) + 1;
  assert.deepEqual(Object.values(pares), Array(12).fill(9), JSON.stringify(pares));
  const fora = itens.filter((x) => !/^LGPD, art\./.test(x.ref) || !lgpd.includes(x.lore)).map((x) => x.id);
  assert.deepEqual(fora, [], 'lore fora do texto da LGPD');
});

test('dificuldade por disciplina: no máximo 35% fáceis e pelo menos 12% difíceis', () => {
  const d = montarDados(), B = new Map(d.blocos.map((b) => [b.id, b])), por = {};
  for (const q of d.questoes) if (!q.o && !q.al) (por[(B.get(q.b) || {}).disciplina] ||= []).push(q);
  const fora = [];
  for (const [disc, qs] of Object.entries(por)) {
    if (qs.length < 100) continue;
    const p = (n) => qs.filter((q) => (q.d || 2) === n).length / qs.length;
    if (p(1) > 0.35 || p(3) < 0.12) fora.push(disc + ' ' + Math.round(p(1) * 100) + '/' + Math.round(p(3) * 100));
  }
  assert.deepEqual(fora, []);
});

test('nenhum nome declarado duas vezes no escopo único do app', () => {
  // Os arquivos de src/js viram um só escopo no build: uma função nova com o nome de outra já existente a substitui
  // em silêncio (e o app para de abrir); const ou let repetidos quebram o script inteiro
  const vistos = new Map(), repetidos = [];
  for (const f of readdirSync('src/js').filter((x) => x.endsWith('.js')).sort()) {
    for (const [n, linha] of readFileSync('src/js/' + f, 'utf8').split('\n').entries()) {
      const m = /^(?:async\s+)?(?:function\s*\*?\s*([\p{L}_$][\p{L}\d_$]*)|(?:const|let|var)\s+([\p{L}_$][\p{L}\d_$]*))/u.exec(linha);
      if (!m) continue;
      const nome = m[1] || m[2], onde = f + ':' + (n + 1);
      if (vistos.has(nome)) repetidos.push(nome + ' em ' + vistos.get(nome) + ' e ' + onde); else vistos.set(nome, onde);
    }
  }
  assert.deepEqual(repetidos, []);
});

// As três aulas de redação oficial (item 7 de Língua Portuguesa no edital) têm dia no plano: o dia aponta a aula no campo
// st, num bloco longo de português, e o subtema existe na trilha.
test('redação oficial: cada aula da trilha tem um dia de português no plano', () => {
  const d = montarDados();
  const ids = [];
  (function varrer(o) { if (Array.isArray(o)) o.forEach(varrer); else if (o && typeof o === 'object') { if (typeof o.id === 'string' && /^ro-/.test(o.id)) ids.push(o.id); Object.values(o).forEach(varrer); } })(JSON.parse(readFileSync(new URL('../dados/trilhas.json', import.meta.url), 'utf8')));
  assert.deepEqual([...new Set(ids)].sort(), ['ro-atributos', 'ro-oficio', 'ro-tratamento']);
  const dias = d.cronograma.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias));
  for (const id of new Set(ids)) {
    const doPlano = dias.filter((x) => x.st === id);
    assert.equal(doPlano.length, 1, id + ': ' + doPlano.length + ' dias no plano');
    assert.ok(doPlano[0].blocos.includes('portugues') && doPlano[0].data >= d.cronograma.atrasoDesde, id + ' fora de um dia de português do plano refeito');
  }
});

// Português do zero: uma aula por tema do edital (LP 1 a 6), e o plano reserva dias bastantes (campo trilha) para todas
test('português do zero: as 13 aulas têm questões e cabem nos dias que o plano reserva', () => {
  const d = montarDados(), t = d.trilhas.find((x) => x.id === 'portugues');
  assert.deepEqual(t.subtemas.map((s) => s.id).sort(), ['classes', 'coesao', 'colocacao', 'concordancia', 'crase', 'interpretacao', 'ortografia', 'pontuacao', 'reescrita', 'regencia', 'semantica', 'sintaxe', 'verbos'].map((x) => 'pt-' + x));
  const porTema = (id) => d.questoes.filter((q) => q.tm === id).length;
  assert.deepEqual(t.subtemas.filter((s) => porTema(s.id) < 15).map((s) => s.id + ' ' + porTema(s.id)), [], 'aula de português com menos de 15 questões');
  const dias = d.cronograma.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((x) => x.trilha);
  assert.ok(dias.every((x) => d.trilhas.some((y) => y.id === x.trilha) && !x.st && x.modo !== 'simulado'), 'dia com trilha inexistente, com subtema fixo ou de simulado');
  assert.ok(dias.filter((x) => x.trilha === 'portugues').length >= t.subtemas.length);
});

const TETO_HTML = 49;
// Catraca: cada escrita de HTML montado em texto é um lugar em que faltar esc() vira brecha. O número só pode cair; para
// subir, confira que todo dado que entra passa por esc() e mude o teto aqui, de propósito
test('pontos de escrita de HTML não aumentam sem revisão', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const pasta = new URL('../src/js/', import.meta.url);
  const n = readdirSync(pasta).reduce((s, f) => s + (readFileSync(new URL(f, pasta), 'utf8').match(/\.(inner|outer)HTML\s*\+?=(?!=)|insertAdjacentHTML\(/g) || []).length, 0);
  assert.ok(n <= TETO_HTML, n + ' pontos (teto ' + TETO_HTML + ')');
});

test('card com contexto diz o que cada lacuna pede, sem entregar a resposta', () => {
  const ruins = [], min = (t) => t.toLowerCase();
  for (const n of montarDados().cloze.filter((x) => !x.art)) {
    const ls = lacunas(n.t), ds = (n.dc || '').split(' // ').filter(Boolean);
    const nums = [...new Set(ls.map((l) => l.n))];
    if (ds.length !== nums.length) ruins.push(`${n.id}: ${ds.length} dica(s) para ${nums.length} lacuna(s)`);
    // Dica de escolha ("obrigatória ou facultativa?") mostra as duas opções; as outras não podem repetir a resposta
    nums.forEach((k, i) => { const r = min(ls.find((l) => l.n === k).t), d = min(ds[i] || ''); if (r.length > 2 && d.includes(r) && !/ ou /.test(d)) ruins.push(`${n.id}: a dica contém "${r}"`); });
  }
  assert.deepEqual(ruins, []);
});

test('aviso de "Estados" (unidade da federação): sai nos itens de federação, e não nos de país ou poder público', () => {
  const js = readFileSync(new URL('../src/js/07-sessao-tela.js', import.meta.url), 'utf8');
  const nota = new Function(js.slice(js.indexOf('const RE_ESTADO_UF'), js.indexOf('function renderComando')) + '; return notaEstadosItem;')();
  const QM = new Map(montarDados().questoes.map((q) => [q.id, q]));
  for (const id of ['w7oe-30', 'w7oe-39', 'dc-org-04']) assert.match(nota(QM.get(id)), /unidade da federação/, id);
  for (const id of ['r32d-08', 'ppa-12', 'cx2-11', 'dc-pri-16']) assert.equal(nota(QM.get(id)), '', id);
});

test('questão nova solta: tema já dado (aula aberta, ou 10 respostas com 60% certas) vem antes do que nunca foi visto', () => {
  const js = readFileSync(new URL('../src/js/03-regras.js', import.meta.url), 'utf8');
  const its = { a1: 'aberta', b1: 'nunca', c1: 'boa', d1: 'ruim' }, Q = Object.entries(its).map(([id, tm]) => ({ id, tm, b: 'x' })), S = {};
  const POR_TEMA = new Map([['aberta', [Q[0]]], ['nunca', [Q[1]]], ['boa', [Q[2]]], ['ruim', [Q[3]]]]);
  for (let i = 0; i < 10; i++) for (const [tm, certas] of [['boa', 6], ['ruim', 5]]) { const id = tm + i; POR_TEMA.get(tm).push({ id, tm, b: 'x' }); S[id] = [i < certas ? 1 : 0]; }
  const f = new Function('POR_TEMA', 'POR_BLOCO', 'rec', 'vistoEm', js.slice(js.indexOf('function temaDado'), js.indexOf('// prova: simulado mede')) + '; return { temaDado, dadosPrimeiro };')(
    POR_TEMA, new Map([['x', Q], ['y', [{ id: 'z', tm: 'nunca', b: 'y' }]], ['z', [{ id: 'w', b: 'z' }]]]), (id) => S[id], (tm) => (tm === 'aberta' ? '2026-12-20' : null));
  assert.deepEqual(f.dadosPrimeiro([Q[1], Q[3], Q[0], Q[2]]).map((q) => q.id), ['a1', 'c1', 'b1', 'd1']);
  const dado = f.temaDado();
  assert.deepEqual([{ b: 'x' }, { b: 'y' }, { b: 'z' }].map(dado), [true, false, true], 'item sem tema segue o bloco');
  assert.deepEqual([{ b: 'x', ta: 'nunca' }, { b: 'y', ta: 'aberta' }].map(dado), [false, true], 'item sem tema com aula (ta) segue a aula');
});

test('questão sem tema leva a aula que cita o artigo dela', () => {
  const d = montarDados(), sts = new Map(d.trilhas.flatMap((t) => t.subtemas).map((s) => [s.id, s])), sem = d.questoes.filter((q) => !q.tm && q.ap == null);
  const com = sem.filter((q) => q.ta);
  for (const q of com) assert.ok(sts.has(q.ta), q.id + ': aula inexistente ' + q.ta);
  assert.ok(d.questoes.every((q) => !(q.tm && q.ta)), 'ta só em quem não tem tema');
  assert.ok(com.length >= sem.length * 0.8, `${com.length} de ${sem.length} sem tema com aula`);
});

test('questão que a aula não ensina (na): a embutida na aula e a do artigo citado não levam a marca', () => {
  const QM = new Map(montarDados().questoes.map((q) => [q.id, q]));
  for (const id of ['w7oe-35', 'w7oe-28']) assert.equal(QM.get(id).na, undefined, id);
  const n = [...QM.values()].filter((q) => q.na).length;
  assert.ok(n > 0 && n <= 222, `${n} questões sem aula que as ensine: a conta só pode cair`);
});
