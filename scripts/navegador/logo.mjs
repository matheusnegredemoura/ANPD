// O símbolo do painel aparece no topo de todas as abas, e o nome continua inteiro ao lado das pílulas, mesmo com XP de
// cinco dígitos e sequência de dois, do celular de 360 px ao computador.
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
await Promise.all([[360, 'dark'], [390, 'dark'], [390, 'light'], [1280, 'light']].map(([w, tema]) => passo(w + ' px, ' + tema, async () => {
  const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, colorScheme: tema, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    const dias = {};
    for (let i = 0; i < 12; i++) { const d = new Date(Date.now() - i * 864e5); dias[d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')] = { r: 30, c: 25, e: 5, xp: 300 }; }
    const perfil = { xp: 34247, meta: 20, novosCards: 5, intercaladas: 20, melhorSeq: 12, dias, conq: {}, recordes: { combo: 0, relampago: 0 }, status: {}, feitos: {}, lidos: {}, saidos: 0, criado: '2026-10-01' };
    localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens: {}, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
  });
  const p = await ctx.newPage();
  vigiarErros(p, erros);
  await p.goto(APP);
  for (const vista of ['hoje', 'questoes', 'cards', 'lei', 'mais']) {
    await p.click('.aba[data-vista="' + vista + '"]');
    const m = await p.evaluate(() => {
      const g = document.querySelector('.topo .logo'), b = document.querySelector('.topo .marca b'), r = document.createRange();
      r.selectNodeContents(b);
      const nome = r.getBoundingClientRect(), l = g && g.getBoundingClientRect(), s = document.querySelector('.topo .status').getBoundingClientRect();
      return { logo: l ? Math.round(l.width) : 0, folga: Math.round(s.left - nome.right), antes: l ? Math.round(nome.left - l.right) : -1, sub: (() => { const x = document.querySelector('.topo .marca span'); return x.scrollWidth - x.clientWidth; })(), sobra: document.documentElement.scrollWidth - innerWidth };
    });
    conferir(vista + ': símbolo à vista, nome inteiro e nada estourando', m.logo >= 28 && m.folga >= 0 && m.antes > 0 && m.sub <= 0 && m.sobra <= 0, JSON.stringify(m));
  }
  await p.locator('.topo').screenshot({ path: foto('logo-' + w + '-' + tema + '.png') });
  await ctx.close();
})));
await browser.close();
fim(erros);
