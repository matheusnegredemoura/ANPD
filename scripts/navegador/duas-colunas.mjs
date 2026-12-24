// Páginas em duas ou mais colunas (tablet, janela do claude.ai ao lado da conversa, monitor): nenhum bloco sai da coluna
// dele nem cobre o vizinho. Em 24/12/2026, com 842 px, o cartão do Raio-X em Mais cobria o de Plano e cronograma.
import { APP, abrirNavegador, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, fim } = placar();
const erros = [];
const TELAS = [['hoje'], ['questoes'], ['cards'], ['lei'], ['mais'], ...['progresso', 'plano', 'raiox', 'personagem', 'edital', 'metodo', 'trilha', 'cebraspe', 'glossario', 'discursiva', 'ajustes'].map((s) => ['mais', s])];
async function largura(w) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 1000 } }), p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
  const ruins = [];
  for (const [v, sub] of TELAS) {
    await p.click('.aba[data-vista="' + v + '"]');
    if (v === 'mais') {
      if (await p.locator('#vista-mais .voltar').count()) await p.locator('#vista-mais .voltar').first().click();
      if (sub) await p.locator('#vista-mais [data-acao="mais"][data-sub="' + sub + '"]').first().click();
    }
    await p.waitForTimeout(200);
    const r = await p.evaluate((id) => {
      const raiz = document.getElementById('vista-' + id), out = [];
      for (const col of raiz.querySelectorAll('.coluna')) {
        const c = col.getBoundingClientRect();
        for (const x of col.querySelectorAll('.cartao,.menu-mais button,section,details,.modo')) {
          // O que rola dentro da própria caixa (tabela larga) não cobre ninguém
          let rola = false;
          for (let q = x.parentElement; q && q !== col; q = q.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(q).overflowX)) rola = true;
          const b = x.getBoundingClientRect();
          if (!rola && b.width && (b.right > c.right + 1.5 || b.left < c.left - 1.5)) out.push((x.className || x.tagName) + ' +' + Math.round(b.right - c.right));
        }
      }
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('página com rolagem lateral');
      return out.slice(0, 3);
    }, v);
    if (r.length) ruins.push(v + (sub ? '/' + sub : '') + ': ' + r.join(', '));
  }
  conferir(w + ' px: nenhum bloco sai da coluna', !ruins.length, ruins.join(' | '));
  await ctx.close();
}
await Promise.all([744, 842, 1024, 1280].map(largura));
conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
