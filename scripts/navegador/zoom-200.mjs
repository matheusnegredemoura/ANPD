// Zoom de 200% no celular (o mesmo que uma tela de 195 px) e celular deitado: nenhuma aba estoura a largura e as cinco abas
// da barra continuam à vista.
import { APP, abrirNavegador, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
await Promise.all([[195, 422], [844, 390]].map(([w, h]) => passo(w + ' x ' + h, async () => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  vigiarErros(p, erros);
  await p.goto(APP);
  for (const v of ['hoje', 'questoes', 'cards', 'lei', 'mais']) {
    await p.click('.aba[data-vista="' + v + '"]');
    const m = await p.evaluate(() => ({
      fora: [...document.querySelectorAll('#conteudo .btn, #conteudo .cartao, #conteudo .escolha, #conteudo .dose, .topo button')].filter((x) => x.offsetParent && x.getBoundingClientRect().right > innerWidth).map((x) => x.className),
      abas: [...document.querySelectorAll('.aba')].filter((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.width >= 24; }).length,
    }));
    conferir(v + ': tudo dentro da tela e as cinco abas à vista', !m.fora.length && m.abas === 5, JSON.stringify(m));
  }
  await ctx.close();
})));
await browser.close();
fim(erros);
