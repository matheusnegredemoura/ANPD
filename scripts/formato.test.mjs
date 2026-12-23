// Formatação do comentário na hora de desenhar (src/js/03b-formato.js): parágrafos em fim de frase seguro, negrito
// do veredito e das referências, citação longa em bloco, marcação própria respeitada e HTML sempre escapado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lerTodas } from './lib/questoes.mjs';
const fonte = fs.readFileSync(new URL('../src/js/03b-formato.js', import.meta.url), 'utf8');
const { formatarComentario: fmt, fmtFimDeFrase } = new Function(fonte + '\nreturn { formatarComentario, fmtFimDeFrase };')();
const paragrafos = (h) => [...h.matchAll(/<p>(.*?)<\/p>/g)].map((m) => m[1]);
const texto = (h) => h.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
const LONGO = 'Errado. A regra do art. 18, § 2º, da Lei nº 13.709/2018 garante ao titular a oposição ao tratamento feito com dispensa de consentimento, em caso de descumprimento da lei. O item troca o fundamento: fala em revogação, que é própria do consentimento (art. 8º, § 5º). O Dr. Silva, relator no caso citado, lembrou que o inc. III do art. 7º trata da administração pública, e o nº 2 da nota técnica repete a ideia. Quem decide é o controlador, não o operador, e sim nos limites do art. 39.';

test('comentário curto: um parágrafo, só o veredito inicial em negrito', () => {
  const c = 'Errado. O art. 5º, XXV, fala em indenização ulterior, se houver dano.';
  assert.equal(fmt(c), '<div class="coment"><p><strong class="ver">Errado</strong>' + c.slice(6) + '</p></div>');
  assert.equal(fmt('Certo: é a regra do art. 7º.'), '<div class="coment"><p><strong class="ver">Certo</strong>: é a regra do art. 7º.</p></div>');
  // sem veredito no começo, fica como está (nem referência nem "e sim" ganham negrito no curto)
  const s = 'O art. 5º, XXV, fala em indenização ulterior; não é prévia, e sim posterior.';
  assert.equal(fmt(s), '<div class="coment"><p>' + s + '</p></div>');
  assert.equal(fmt('Certamente a regra vale. Errado seria o contrário.'), '<div class="coment"><p>Certamente a regra vale. Errado seria o contrário.</p></div>');
  // o termo do glossário que quem chama marcou no começo não perde o botão para o negrito
  assert.equal(fmt('Errado. Só isso.', [{ i: 0, len: 6, abre: '<button>', fecha: '</button>' }]), '<div class="coment"><p><button>Errado</button>. Só isso.</p></div>');
});
test('comentário longo é partido em parágrafos curtos sem perder nem trocar texto', () => {
  const h = fmt(LONGO), ps = paragrafos(h);
  assert.ok(ps.length >= 2, 'esperava mais de um parágrafo: ' + h);
  assert.equal(texto(ps.join(' ')), LONGO);
  for (const p of ps) assert.ok(texto(p).length <= 330, 'parágrafo longo demais: ' + texto(p).length);
});
test('abreviações, iniciais e números não cortam a frase', () => {
  for (const p of paragrafos(fmt(LONGO))) {
    assert.ok(!/(?:\bart|\binc|\bDr|nº)\.?$/.test(texto(p)), 'cortou numa abreviação: ' + texto(p));
    assert.ok(/[.!?)]$/.test(texto(p)), 'parágrafo não termina em fim de frase: ' + texto(p));
  }
  const t = 'Vale o art. 5º da lei. O Dr. Silva citou o inc. II do nº 3. A Lei 13.848/2019 tem 1.200 dias de uso (ver p. 4. Ali está). J. Souza concorda. Fim';
  assert.deepEqual(fmtFimDeFrase(t, 0, t.length).map((i) => t.slice(0, i).split(' ').pop()), ['lei.', '3.', 'está).', 'concorda.']);
});
test('não corta dentro de aspas nem de parênteses', () => {
  const t = 'O autor afirma “A regra é clara. Ela vale para todos. Sempre” e segue. Depois (ver o caso. É longo) conclui. Fim';
  assert.deepEqual(fmtFimDeFrase(t, 0, t.length).map((i) => t.slice(0, i).split(' ').pop()), ['segue.', 'conclui.']);
});
test('veredito e referências normativas em negrito, com parcimônia', () => {
  const h = fmt(LONGO);
  assert.match(h, /<p><strong class="ver">Errado<\/strong>\. A regra do <strong>art\. 18, § 2º<\/strong>, da <strong>Lei nº 13\.709\/2018<\/strong>/);
  assert.ok((h.match(/<strong>/g) || []).length <= 5, 'negrito demais: ' + h);
  const muitas = 'Certo. ' + Array.from({ length: 12 }, (_, k) => 'O art. ' + (k + 1) + ' trata de um ponto diferente da matéria.').join(' ');
  assert.equal((fmt(muitas).match(/<strong>/g) || []).length, 4);
});
test('"não X, e sim Y" destaca o termo certo', () => {
  const h = fmt('Errado. A concisão não deve ser entendida como economia de pensamento, e sim como eliminação de palavras inúteis e repetições, segundo o Manual de Redação da Presidência da República.');
  assert.match(h, /e sim como <strong>eliminação de palavras inúteis e repetições<\/strong>,/);
});
test('citação longa que fecha a frase vira bloco; no meio da frase, itálico; curta fica no texto', () => {
  const lit = 'perante a agência reguladora e as empresas que compõem o setor regulado, na forma do regulamento próprio';
  const h = fmt('Errado. O art. 16 manda divulgar as atividades da agência e os direitos dos usuários “' + lit + '”. O item corta a segunda parte, a que interessa ao usuário.');
  assert.match(h, new RegExp('</p><blockquote>“' + lit + '”\\.</blockquote><p>O item corta'));
  const meio = fmt('Certo. O caput diz que as entidades são agências "' + lit + '", que é a lei de recursos humanos das agências, e por isso alcança a ANPD.');
  assert.ok(!/blockquote/.test(meio));
  assert.match(meio, /<em class="cit">&quot;perante.*?&quot;<\/em>, que é/);
  const curta = fmt('Errado. O autor diz que “A exigência é correta, mas esbarra num limite”. A crítica não é à exigência em si, mas ao alcance prático dela, porque textos longos demais não informam ninguém.');
  assert.ok(!/blockquote|<em/.test(curta));
});
test('enumeração comprida numa frase só ganha uma linha por item', () => {
  const c = 'Letra B, art. 2º, III. Os fundamentos são: respeito à privacidade; autodeterminação informativa; liberdade de expressão, de informação, de comunicação e de opinião; inviolabilidade da intimidade, da honra e da imagem; desenvolvimento econômico e tecnológico e inovação; livre iniciativa, livre concorrência e defesa do consumidor; e direitos humanos, livre desenvolvimento da personalidade, dignidade e exercício da cidadania.';
  const h = fmt(c);
  assert.equal((h.match(/;<br>/g) || []).length, 6);
  assert.equal(texto(h), c);
});
test('HTML do comentário é escapado, também dentro do negrito e da citação', () => {
  const mal = 'Errado. <img src=x onerror=alert(1)> O art. 5º <script>alert(2)</script> diz “<b onclick="x()">texto literal bem comprido para virar um bloco de citação inteiro, com mais de oitenta caracteres</b>”. Depois vem **<i>negrito</i>** e o resto do comentário, que precisa ser longo o bastante para passar do limite de parágrafo único.';
  const h = fmt(mal);
  assert.ok(!/<(img|script|b |i>)/.test(h), h);
  assert.match(h, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(h, /<strong>&lt;i&gt;negrito&lt;\/i&gt;<\/strong>/);
  assert.equal(fmt('<b>curto</b> & "aspas"'), '<div class="coment"><p>&lt;b&gt;curto&lt;/b&gt; &amp; &quot;aspas&quot;</p></div>');
  assert.equal(fmt(null), '<div class="coment"><p></p></div>');
});
test('marcação que o comentário já traz é respeitada', () => {
  const h = fmt('Primeiro ponto, com **negrito próprio** e *itálico próprio*.\nSegundo ponto, em outra linha.');
  assert.deepEqual(paragrafos(h), ['Primeiro ponto, com <strong>negrito próprio</strong> e <em>itálico próprio</em>.', 'Segundo ponto, em outra linha.']);
});
test('marcas de quem chama (termos do glossário) são mantidas, e o negrito cede a vez', () => {
  const i = LONGO.indexOf('art. 18'), j = LONGO.indexOf('controlador');
  const h = fmt(LONGO, [{ i, len: 7, abre: '<button data-t="1">', fecha: '</button>' }, { i: j, len: 11, abre: '<button data-t="2">', fecha: '</button>' }]);
  assert.match(h, /do <button data-t="1">art\. 18<\/button>, § 2º, da <strong>Lei/);
  assert.match(h, /<button data-t="2">controlador<\/button>/);
  const c = 'Certo. É o controlador.';
  assert.equal(fmt(c, [{ i: 11, len: 11, abre: '<u>', fecha: '</u>' }]), '<div class="coment"><p><strong class="ver">Certo</strong>. É o <u>controlador</u>.</p></div>');
});
test('no banco inteiro: nenhum texto se perde, nenhuma tag fica aberta e nenhum parágrafo sai gigante', () => {
  let n = 0, partidos = 0, maior = 0;
  for (const q of lerTodas(new URL('..', import.meta.url).pathname)) {
    const c = q.comentario || q.c;
    if (!c) continue;
    n++;
    const h = fmt(c);
    assert.equal(texto(h).replace(/\s+/g, ''), c.replace(/\s+/g, ''), 'texto alterado em ' + q.id);
    for (const tag of ['p', 'strong', 'em', 'blockquote']) assert.equal((h.match(new RegExp('<' + tag + '[ >]', 'g')) || []).length, (h.match(new RegExp('</' + tag + '>', 'g')) || []).length, 'tag ' + tag + ' desbalanceada em ' + q.id);
    const ps = paragrafos(h);
    if (ps.length > 1) partidos++;
    for (const p of ps) for (const linha of p.split('<br>')) maior = Math.max(maior, texto(linha).length);
    for (const p of ps.slice(0, -1)) assert.ok(!/\b(arts?|incs?|Dra?|Sra?|n[º°]?|cf|p|pp|ex)\.$/i.test(texto(p)), 'parágrafo de ' + q.id + ' termina em abreviação: ' + texto(p).slice(-40));
  }
  assert.ok(n > 10000, 'banco lido: ' + n);
  assert.ok(partidos > 500, 'comentários partidos: ' + partidos);
  assert.ok(maior <= 480, 'maior parágrafo sem quebra de linha: ' + maior);
});
