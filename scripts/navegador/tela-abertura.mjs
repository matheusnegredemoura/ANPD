// Tela de abertura: cobre a tela com o escudo e o nome, some sozinha (sem código), sai antes com um toque, não deixa esse
// toque passar para o botão de baixo e respeita "reduzir movimento".
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const visivel = () => { const a = document.getElementById('abertura'); return getComputedStyle(a).visibility === 'visible'; };
async function abrir(o = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, hasTouch: true }, o));
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  vigiarErros(p, erros);
  return { ctx, p };
}
// Para a animação num instante: a conferência não depende da velocidade da máquina
const parar = (p, ms) => p.evaluate((t) => { for (const a of document.getElementById('abertura').getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; } }, ms);

for (const [w, h] of [[390, 844], [844, 390], [1280, 800]]) await passo('cobre a tela em ' + w + ' x ' + h, async () => {
  const { ctx, p } = await abrir({ viewport: { width: w, height: h } });
  await p.goto(APP);
  await p.evaluate(() => { const a = document.getElementById('abertura'), n = a.cloneNode(true); a.replaceWith(n); });
  await parar(p, 900);
  const m = await p.evaluate(() => { const r = document.getElementById('abertura').getBoundingClientRect(), t = document.querySelector('#abertura span').getBoundingClientRect(), s = document.querySelector('#abertura svg').getBoundingClientRect(); return { cobre: r.width >= innerWidth && r.height >= innerHeight, cabe: s.top >= 0 && t.bottom <= innerHeight && t.right <= innerWidth }; });
  conferir('cobre tudo e o conteúdo cabe', m.cobre && m.cabe, JSON.stringify(m));
  await p.screenshot({ path: foto('tela-abertura-' + w + '.png') });
  await ctx.close();
});
await passo('some sozinha, mesmo com movimento reduzido', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const { ctx, p } = await abrir({ reducedMotion });
    await p.goto(APP);
    await p.waitForFunction(() => getComputedStyle(document.getElementById('abertura')).visibility === 'hidden');
    conferir(reducedMotion + ': saiu e o painel está no lugar', !(await p.evaluate(visivel)) && await p.locator('#vista-hoje .hero').isVisible());
    await ctx.close();
  }
});
await passo('um toque dispensa e não aciona o que está embaixo', async () => {
  const { ctx, p } = await abrir();
  await p.goto(APP);
  await p.waitForFunction(() => document.documentElement.dataset.textos === 'ok');
  await p.evaluate(() => { const a = document.getElementById('abertura'), n = a.cloneNode(true); a.replaceWith(n); for (const x of n.getAnimations()) x.pause(); });
  const alvo = await p.locator('.aba[data-vista="cards"]').boundingBox();
  await p.touchscreen.tap(alvo.x + alvo.width / 2, alvo.y + alvo.height / 2);
  await p.waitForFunction(() => getComputedStyle(document.getElementById('abertura')).visibility === 'hidden');
  conferir('continua em Hoje', (await p.locator('.aba[aria-current="page"]').getAttribute('data-vista')) === 'hoje');
  await ctx.close();
});
await browser.close();
fim(erros);
