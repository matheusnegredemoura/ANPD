// Abertura rápida. O arquivo traz os dados em dois blocos: o núcleo, lido antes da primeira tela, e os textos longos
// (enunciados, comentários, artigos, aulas), lidos com a tela já desenhada. Aqui: a tela de Hoje sai antes de os textos
// chegarem, sem ler nenhum deles; um toque dado nesse intervalo fica guardado e vale quando eles chegam; e quem abre
// na lei seca, que mostra texto logo de cara, espera por eles.
import { APP, abrirNavegador, placar, sairDaSessao, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(() => {
  // No instante em que Hoje é desenhada: os textos já tinham chegado? E um toque dado ali mesmo, muda a aba na hora?
  window.__abertura = null;
  const obs = new MutationObserver(() => {
    const v = document.getElementById('vista-hoje');
    if (window.__abertura || !v || !v.children.length || v.querySelector('.abrindo')) return;
    const a = window.__abertura = { textos: document.documentElement.dataset.textos === 'ok' ? 1 : 0 };
    if (!sessionStorage.getItem('tocar')) return;
    document.querySelector('.aba[data-vista="questoes"]').click();
    a.logoDepois = document.querySelector('.aba[aria-current="page"]').dataset.vista;
  });
  obs.observe(document, { childList: true, subtree: true });
});
const p = await ctx.newPage();
p.setDefaultTimeout(20000);
vigiarErros(p, erros);
const textos = () => p.waitForFunction(() => document.documentElement.dataset.textos === 'ok');

await passo('Hoje é desenhada antes de os textos chegarem', async () => {
  await p.gotoSemEsperar(APP);
  await p.waitForFunction(() => window.__abertura);
  conferir('na primeira tela os textos ainda não tinham sido lidos', (await p.evaluate(() => window.__abertura.textos)) === 0);
  conferir('a primeira tela traz o plano do dia', (await p.locator('#vista-hoje .cartao').count()) > 0);
  await textos();
  conferir('os dois blocos de dados saem da página depois de lidos', (await p.locator('#dados, #dados-textos').count()) === 0);
});

await passo('com os textos no lugar, artigo e questão abrem com o texto', async () => {
  await p.click('.aba[data-vista="lei"]');
  await p.waitForSelector('#vista-lei');
  if (!(await p.locator('.ranking button').count())) await p.click('[data-acao="ranking"]');
  await p.locator('.ranking button').first().click();
  await p.waitForSelector('#vista-lei .texto-lei');
  conferir('o artigo tem texto', (await p.locator('#vista-lei .texto-lei').first().innerText()).length > 40);
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="treino"]');
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao .enunciado');
  const enunciado = await p.locator('#sessao .enunciado').first().innerText();
  conferir('a questão tem enunciado', enunciado.length > 20 && !/undefined/.test(enunciado), enunciado.slice(0, 60));
  await sairDaSessao(p);
  await p.click('.aba[data-vista="hoje"]');
});

await passo('Ajustes mostra os tempos da abertura', async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.locator('[data-acao="mais"][data-sub="ajustes"]').first().click();
  const t = await p.locator('table.diag tr', { hasText: 'Tempo de abertura' }).innerText();
  conferir('código, Hoje e textos em segundos', /código chegou \d+,\d s · Hoje \d+,\d s · textos \d+,\d s/.test(t), t);
  await p.click('.aba[data-vista="hoje"]');
});

await passo('toque dado antes de os textos chegarem vale quando eles chegam', async () => {
  await p.evaluate(() => sessionStorage.setItem('tocar', '1'));
  await p.gotoSemEsperar(APP);
  await p.waitForFunction(() => window.__abertura);
  const a = await p.evaluate(() => window.__abertura);
  conferir('o toque caiu antes dos textos e ficou guardado', a.textos === 0 && a.logoDepois === 'hoje', JSON.stringify(a));
  await textos();
  await p.waitForSelector('.aba[data-vista="questoes"][aria-current="page"]');
  conferir('com os textos, a aba tocada abre', await p.locator('#vista-questoes').isVisible());
  await p.evaluate(() => sessionStorage.removeItem('tocar'));
});

await passo('quem abre na lei seca espera os textos e vê a lei', async () => {
  // A aba aberta fica guardada no aparelho: o app reabre nela
  await p.click('.aba[data-vista="lei"]');
  await p.waitForSelector('#vista-lei:not([hidden])');
  await p.reload();
  await p.waitForSelector('#vista-lei:not([hidden]) .cartao, #vista-lei:not([hidden]) .texto-lei');
  conferir('abriu na lei seca', (await p.locator('.aba[aria-current="page"]').getAttribute('data-vista')) === 'lei');
  conferir('a tela de Hoje não foi desenhada antes', (await p.evaluate(() => window.__abertura)) === null);
});

conferir('sem erro de página (nenhum texto lido antes da hora)', erros.length === 0, erros.join(' | '));
await browser.close();
fim();
