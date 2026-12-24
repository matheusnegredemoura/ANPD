// Tablet e celular dobrável aberto: duas colunas iguais, com a calha no meio da tela e nada estourando; sessão impressa
// sem a tela de trás; relógio de 1 s parado fora da leitura.
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
await Promise.all([[744, 1133], [800, 700], [1024, 768], [1180, 820]].map(([w, h]) => passo(w + ' x ' + h, async () => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  vigiarErros(p, erros);
  await p.goto(APP);
  for (const v of ['hoje', 'questoes', 'cards', 'lei', 'mais']) {
    await p.click('.aba[data-vista="' + v + '"]');
    await p.waitForTimeout(150);
    const m = await p.evaluate((v) => {
      const c = [...document.querySelectorAll('#vista-' + v + ' > .colunas')].map((g) => [...g.children].map((x) => x.getBoundingClientRect()));
      return { n: c.map((x) => x.length), meio: c.every(([a, b]) => a.right <= innerWidth / 2 + 1 && b.left >= innerWidth / 2 - 1 && b.left - a.right >= 23),
        fora: [...document.querySelectorAll('#conteudo *, .topo *')].filter((x) => x.offsetParent && !x.closest('.tabela-env,svg') && x.getBoundingClientRect().right > innerWidth + 1).length };
    }, v);
    conferir(v + ': colunas dos dois lados do meio e nada estourando', m.meio && !m.fora && (v !== 'hoje' || m.n.includes(2)), JSON.stringify(m));
    await p.screenshot({ path: foto('media-' + w + '-' + v + '.png') });
  }
  await ctx.close();
})));
await passo('impressão com a sessão aberta mostra só a sessão', async () => {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 1000 } });
  const p = await ctx.newPage();
  await p.goto(APP);
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="treino"]');
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao .enunciado');
  await p.emulateMedia({ media: 'print' });
  const m = await p.evaluate(() => [getComputedStyle(document.getElementById('sessao')).position, getComputedStyle(document.getElementById('conteudo')).display]);
  conferir('sessão no fluxo e fundo fora', m[0] === 'static' && m[1] === 'none', m.join());
  await ctx.close();
});
await passo('fora da leitura, nenhum relógio de 1 s', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => { const o = window.setInterval; window.__um = new Set(); window.setInterval = (f, t, ...r) => { const i = o(f, t, ...r); if (t === 1000) window.__um.add(i); return i; }; const c = window.clearInterval; window.clearInterval = (i) => { window.__um.delete(i); return c(i); }; });
  await p.goto(APP);
  await p.waitForTimeout(700);
  const hora = () => p.locator('#vista-lei .crono-slot b').first().innerText();
  const n = () => p.evaluate(() => window.__um.size);
  conferir('Hoje: parado', (await n()) === 0);
  await p.click('.aba[data-vista="lei"]');
  await p.waitForSelector('#vista-lei .crono-slot b');
  await p.waitForTimeout(400);
  conferir('Lei seca: andando', (await n()) === 1);
  const antes = await hora();
  await p.waitForTimeout(1600);
  conferir('o tempo de leitura corre na tela', (await hora()) !== antes);
  await p.click('.aba[data-vista="hoje"]');
  await p.waitForTimeout(1500);
  conferir('de volta a Hoje: parado e escondido', (await n()) === 0 && await p.locator('#cronometro').isHidden());
  await ctx.close();
});
await browser.close();
fim(erros);
