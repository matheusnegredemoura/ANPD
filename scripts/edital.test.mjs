// Edital verticalizado (dados/edital-vertical.json): nenhum item do conteúdo programático do cargo 3 fica de fora, o texto
// é o do edital, e cada tema, bloco e artigo do mapa existe no banco. As lacunas (itens sem questão) ficam contadas aqui,
// para um item novo no banco aparecer como ganho e uma perda aparecer como falha.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lerEdital, questaoDoItem, casaNorma, itemNoEdital, cardNoEdital, FORA, BLOCOS_FORA, RE_METODOLOGIA, RE_FALHAS_MERCADO } from './lib/edital.mjs';
import { LEIS } from './lib/leis.mjs';
import { MAPA } from './lib/edital-mapa.mjs';
import { montarDados } from './build.mjs';

const ev = JSON.parse(readFileSync(new URL('../dados/edital-vertical.json', import.meta.url), 'utf8'));
const edital = lerEdital();
const d = montarDados();

test('todos os itens do edital, na ordem e com o texto do edital', () => {
  assert.equal(edital.length, 220, 'o edital tem 220 itens numerados no 17.2.2 e no cargo 3');
  assert.deepEqual(ev.itens.map((i) => [i.disc, i.num, i.texto]), edital.map((i) => [i.disc, i.num, i.texto]), 'dados/edital-vertical.json desatualizado: rode node scripts/gerar-edital-vertical.mjs');
  const pd = edital.filter((i) => i.disc === 'PD').map((i) => i.num);
  assert.ok(pd.includes('2.8') && pd.includes('5.3') && edital.some((i) => i.disc === 'LP' && i.num === '5.7' && /crase/.test(i.texto)));
});

test('o mapa só cita item, bloco, tema e artigo que existem', () => {
  const chaves = new Set(edital.map((i) => i.disc + ' ' + i.num));
  for (const k of Object.keys(MAPA)) assert.ok(chaves.has(k), 'item inexistente no mapa: ' + k);
  const blocos = new Set(d.blocos.map((b) => b.id)), temas = new Set(d.questoes.map((q) => q.tm).filter(Boolean));
  for (const t of d.trilhas) for (const s of t.subtemas) temas.add(s.id);
  for (const it of ev.itens) {
    const k = it.disc + ' ' + it.num;
    for (const b of it.blocos) assert.ok(blocos.has(b), k + ': bloco inexistente ' + b);
    for (const s of it.subtemas) assert.ok(temas.has(s), k + ': tema inexistente ' + s);
    for (const t of it.termos || []) assert.doesNotThrow(() => new RegExp(t, 'i'), k + ': termo inválido ' + t);
    for (const n of it.normas) {
      const lei = n.split(':')[0];
      assert.ok(d.lei[lei], k + ': norma inexistente ' + n);
      assert.ok(d.lei[lei].artigos.some((a) => casaNorma(n, lei, a.id)), k + ': nenhum artigo em ' + n);
    }
  }
});

test('material por item: nenhum item do edital sem questão, e pelo menos 5 em cada um', () => {
  const ids = new Map(ev.itens.map((it) => [it.disc + ' ' + it.num, d.questoes.filter((q) => itemNoEdital(q) && questaoDoItem(it, q)).length]));
  const total = (it) => ev.itens.filter((f) => f.disc === it.disc && (f.num === it.num || f.num.startsWith(it.num + '.'))).reduce((s, f) => s + ids.get(f.disc + ' ' + f.num), 0);
  const sem = ev.itens.filter((it) => !total(it)).map((it) => it.disc + ' ' + it.num);
  assert.deepEqual(sem, [], 'item do edital ficou sem questão no banco: confira o mapa ou a questão que saiu');
  const poucos = ev.itens.filter((it) => total(it) > 0 && total(it) < 5).map((it) => it.disc + ' ' + it.num + ' (' + total(it) + ')');
  assert.deepEqual(poucos, [], 'item do edital com menos de 5 questões');
});

test('uma régua só: o app e o build usam criterioEdital com dados/fora-do-edital.json, sem cópia', () => {
  const regras = readFileSync(new URL('../src/js/03-regras.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/js/01-dados.js', import.meta.url), 'utf8');
  assert.ok(regras.includes('criterioEdital(D.fora)') && !/const RE_METODOLOGIA|new Set\(\['ingles'/.test(regras), 'o app voltou a ter régua própria');
  assert.deepEqual(d.fora.blocos.map((b) => b.id), BLOCOS_FORA, 'o pacote não leva a régua de dados/fora-do-edital.json');
  assert.ok(itemNoEdital({ b: 'economia', tm: 'mp-pesquisa', r: '' }) && RE_METODOLOGIA.test('estatística') && RE_FALHAS_MERCADO.test('externalidade'), 'metodologia e falhas de mercado ficam');
  assert.ok(!itemNoEdital({ b: 'economia', r: 'Doutrina · elasticidade' }) && !itemNoEdital({ b: 'ingles' }) && !itemNoEdital({ b: 'etica-improbidade', l: 'lei12846', art: '5' }), 'microeconomia, inglês e Lei 12.846 ficam fora');
  // Faixa de artigos: LINDB só 20 a 30 (RA 13); da Constituição, o tema mantido decide e o item sem tema segue a faixa
  assert.ok(itemNoEdital({ b: 'administrativo', l: 'lindb', art: '22', tm: 'adm-lindb' }) && !itemNoEdital({ b: 'administrativo', l: 'lindb', art: '6', tm: 'adm-lindb' }));
  assert.ok(itemNoEdital({ b: 'constitucional', l: 'cf88', art: '37' }) && !itemNoEdital({ b: 'constitucional', l: 'cf88', art: '62' }) && itemNoEdital({ b: 'administrativo', l: 'cf88', art: '84', tm: 'adm-poderes' }));
  assert.ok(itemNoEdital({ b: 'constitucional', l: 'cf88', art: '5', r: 'CF/88, art. 5º, LXXIX', tm: 'const-direitos' }) && !itemNoEdital({ b: 'constitucional', l: 'cf88', art: '5', r: 'CF/88, art. 5º, IV', e: 'livre manifestação', tm: 'const-direitos' }));
});

test('o painel gerado não leva nada que a régua exclui, e toda entrada da régua existe no repositório', () => {
  assert.deepEqual(d.questoes.filter((q) => !itemNoEdital(q)).map((q) => q.id), [], 'questão fora do edital no pacote');
  assert.deepEqual(d.cloze.filter((n) => !cardNoEdital(n)).map((n) => n.id), [], 'card fora do edital no pacote');
  for (const b of FORA.blocos) assert.ok(!d.blocos.some((x) => x.id === b.id), 'bloco fora no pacote: ' + b.id);
  for (const n of FORA.normas) { assert.ok(!d.lei[n.id], 'norma fora no pacote: ' + n.id); assert.ok(LEIS[n.id], 'norma inexistente na régua: ' + n.id); }
  const temas = new Set(d.trilhas.flatMap((t) => t.subtemas.map((s) => s.id)));
  for (const t of FORA.temas) assert.ok(!temas.has(t.id), 'subtema fora no pacote: ' + t.id);
  assert.ok(d.trilhas.every((t) => t.subtemas.length && t.subtemas.every((s) => d.questoes.some((q) => q.tm === s.id))), 'trilha vazia ou subtema sem questão');
  assert.ok(d.disciplinas.every((x) => d.blocos.some((b) => b.disciplina === x.id)) && d.blocos.every((b) => d.questoes.some((q) => q.b === b.id)), 'disciplina ou bloco vazio');
  assert.ok(d.grupos.every((g) => g.ids.length && g.ids.every((id) => d.lei[id])) && !d.grupos.some((g) => /Fora do cargo/.test(g.nome)), 'grupo de consulta na Lei seca');
  // Toda entrada tem motivo e item do edital examinado
  for (const k of ['blocos', 'normas', 'temas', 'temasParciais', 'assuntos', 'faixas']) for (const x of FORA[k]) assert.ok(x.motivo && (x.edital || x.manter), k + ': entrada sem motivo ou item do edital');
  for (const x of FORA.ids.fora.concat(FORA.ids.manter)) assert.ok(x.motivo && x.edital, 'id avulso sem motivo: ' + x.id);
  for (const x of FORA.aulas.concat(FORA.termos, FORA.discursivas)) assert.ok(x.motivo && x.edital, 'entrada sem motivo ou item do edital: ' + (x.id || x.termo || x.t));
  // Aula podada: o trecho de fora não vai no pacote, e o arquivo de origem continua com ele
  const aulas = new Map(d.trilhas.flatMap((t) => [t, ...t.subtemas]).map((x) => [x.id, x]));
  for (const r of FORA.aulas) { const { subtemas, ...x } = aulas.get(r.id); assert.ok(!new RegExp(r.re, 'i').test(JSON.stringify(x)), 'aula ' + r.id + ' ainda traz o trecho fora do edital'); }
  assert.ok(!/"motivo"/.test(JSON.stringify(d.fora)), 'o pacote leva os motivos da régua');
  // Nenhuma referência pendurada: artigo citado, texto de apoio e artigo em português claro existem
  for (const q of d.questoes) { if (q.art) assert.ok(d.lei[q.l].artigos.some((a) => a.id === q.art), q.id + ': artigo retirado ' + q.l + ':' + q.art); if (q.ap != null) assert.ok(d.apoios[q.ap], q.id + ': texto de apoio'); }
  for (const k of Object.keys(d.claro)) { const [l, a] = k.includes(':') ? k.split(':') : ['lgpd', k]; assert.ok(d.lei[l] && d.lei[l].artigos.some((x) => x.id === a), 'claro: ' + k); }
});

test('disciplina do edital (q.ed): toda questão do cargo 3 tem uma, na parte da prova do bloco, e a oferta cobre a cota', () => {
  const P1 = new Set(['LP', 'EP', 'RA', 'DA', 'PD']);
  const BLOCO_P1 = /^(portugues|etica-improbidade|regulacao-teoria|lei-13848|lei-9784|administrativo|lai|eca-digital|marco-civil|lgpd-.*|res-.*)$/;
  const qs = d.questoes.filter(itemNoEdital);
  assert.deepEqual(qs.filter((q) => !q.ed).map((q) => q.id), [], 'questão do edital sem disciplina');
  assert.deepEqual(qs.filter((q) => P1.has(q.ed) !== BLOCO_P1.test(q.b)).map((q) => q.id + ' ' + q.b + ' ' + q.ed), [], 'disciplina em outra parte da prova');
  // Cada disciplina tem itens certo/errado para pelo menos uma prova inteira (a cota da estimativa)
  const COTAS = { LP: 11, EP: 6, RA: 9, DA: 10, PD: 14, GR: 13, MP: 18, PP: 11, GP: 20, DC: 8 };
  for (const [s, k] of Object.entries(COTAS)) assert.ok(qs.filter((q) => q.ed === s && !q.al).length >= k, s);
});

// Ciclo semanal do mentor (dados/mentor.json, metodo.ciclo25h): as horas seguem os pesos da prova do cargo 3. A
// discursiva tem bloco próprio; as outras horas se repartem pelos itens estimados de cada disciplina do painel
// (PADRAO_EDITAL, em src/js/01-dados.js), com folga de meia hora pelo arredondamento.
test('ciclo semanal do mentor: soma 25 h, sem bloco órfão, na proporção dos itens da prova', async () => {
  const fs = await import('node:fs');
  const raiz = new URL('..', import.meta.url);
  const ciclo = JSON.parse(fs.readFileSync(new URL('dados/mentor.json', raiz), 'utf8')).metodo.ciclo25h;
  const fonte = fs.readFileSync(new URL('src/js/01-dados.js', raiz), 'utf8');
  const padrao = new Function('return ' + /const PADRAO_EDITAL = (\{[\s\S]*?\n\});/.exec(fonte)[1])();
  const itens = {};
  for (const parte of [padrao.basica, padrao.especifica]) for (const [d, n] of Object.entries(parte)) itens[d] = (itens[d] || 0) + n;
  const total = Object.values(itens).reduce((a, b) => a + b, 0);
  assert.equal(total, 120);
  assert.equal(ciclo.reduce((n, c) => n + c.horas, 0), 25);
  const blocos = JSON.parse(fs.readFileSync(new URL('questoes/blocos.json', raiz), 'utf8')).blocos;
  const fora = new Set(JSON.parse(fs.readFileSync(new URL('dados/fora-do-edital.json', raiz), 'utf8')).blocos.map((b) => b.id));
  const disc = new Map(blocos.map((b) => [b.id, b.disciplina]));
  for (const c of ciclo) {
    assert.ok(disc.has(c.bloco) && !fora.has(c.bloco), c.id + ': bloco fora do edital ou inexistente');
    assert.equal(disc.get(c.bloco), c.disc, c.id + ': o bloco do botão Treinar não é da disciplina da linha');
  }
  const objetiva = ciclo.filter((c) => c.discs.length), discursiva = ciclo.filter((c) => !c.discs.length);
  assert.equal(discursiva.length, 1);
  assert.ok(discursiva[0].horas >= 2.5 && /[Dd]iscursiva/.test(discursiva[0].materia), 'discursiva com menos de 2h30');
  // toda disciplina com item na prova aparece uma vez, e só elas
  const cobertas = objetiva.flatMap((c) => c.discs);
  assert.deepEqual([...cobertas].sort(), Object.keys(itens).filter((d) => itens[d] > 0).sort());
  const horasObj = objetiva.reduce((n, c) => n + c.horas, 0);
  for (const c of objetiva) {
    const n = c.discs.reduce((s, d) => s + itens[d], 0), devido = (n / total) * horasObj;
    assert.ok(Math.abs(c.horas - devido) <= 0.5, c.id + ': ' + c.horas + ' h para ' + n + ' itens (proporcional: ' + devido.toFixed(2) + ' h)');
  }
});

// 23/12/2026: 'abstract factory', SQL e treino de modelos passavam pela régua, porque estavam em blocos do edital
// (dados e IA) sem tema. O cargo 3 cobra dados e IA como instrumentos de gestão, não a construção de sistemas.
test('nada de programação, banco de dados, mineração ou algoritmo de aprendizado de máquina no painel', () => {
  const TI = /abstract factory|singleton|padr(?:ão|ões) de projeto|microsserviço|docker|kubernetes|\bSQL\b|NoSQL|\bSGBD\b|chave (?:primária|estrangeira)|pandas|scikit|\bPython\b|k-means|DBSCAN|overfitting|sobreajuste|hiperparâmetro|validação cruzada|MLOps|\bCOBIT\b|\bITIL\b|tabela-verdade|minera[çc][ãa]o de dados/i;
  const vazou = [...d.questoes.map((q) => [q.id, q.e]), ...d.cloze.map((n) => [n.id, n.t]), ...d.glossario.map((g) => [g.t, g.d])]
    .filter(([id, t]) => id !== 'pf25-71' && TI.test(t || '')).map(([id]) => id); // pf25-71: conceito de dado estruturado
  assert.deepEqual(vazou, []);
});

// 23/12/2026: auditoria item a item contra o edital. Assuntos que nenhum item do cargo 3 sustenta e que tinham passado
test('nada de Agenda 2030, DMA, auditoria governamental, gestão de pessoas, teoria dos jogos ou estratégia empresarial', () => {
  const FORA_CARGO = /Agenda 2030|\bODS\b|\bESG\b|\bDMA\b|Regulamento dos Mercados Digitais|\bNBASP\b|achados? de auditoria|matriz de planejamento|equil[íi]brio de Nash|dilema do prisioneiro|cinco forças|matriz BCG|Maslow|Herzberg|Fayol|unbundling|gestão por competências/i;
  const vazou = [...d.questoes.map((q) => [q.id, q.e + ' ' + q.c]), ...d.cloze.map((n) => [n.id, n.t]), ...d.glossario.map((g) => [g.t, g.t + ' ' + g.d]), ...d.trilhas.flatMap((t) => t.subtemas.map((s) => [s.id, JSON.stringify(s)]))]
    .filter(([, t]) => FORA_CARGO.test(t || '')).map(([id]) => id);
  assert.deepEqual(vazou, []);
  // Conflito de interesses: só arts. 3º a 5º, 8º e 10 (com as remissões aos arts. 2º e 6º, I)
  assert.deepEqual(d.questoes.filter((q) => q.l === 'lei12813' && !['2', '3', '4', '5', '6', '8', '10'].includes(q.art)).map((q) => q.id), []);
});
