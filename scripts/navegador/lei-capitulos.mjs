// Lei seca (12/2026): "Onde você erra" logo abaixo da norma, antes das outras formas de ver; os capítulos vêm recolhidos,
// menos o que tem mais artigos em que você erra; "Abrir todos os capítulos" abre todos; o cronômetro de leitura fica na
// própria página, não flutuando sobre a grade
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado, banco } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
// Um item errado de um artigo da LGPD fora do capítulo I (art. 52, sanções)
const { Q } = banco();
const q = Q.find((x) => x.l === 'lgpd' && x.art === '52' && !x.al);

await passo('capítulos recolhidos, com o do erro aberto, e "Onde você erra" antes das vistas', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, itens: { [q.id]: [0, 0, 0, 2, -1] }, ui: { lCaps: {} } });
  await p.click('.aba[data-vista="lei"]');
  await p.waitForSelector('#vista-lei details.capitulo');
  const caps = await p.locator('#vista-lei details.capitulo').count(), abertos = await p.locator('#vista-lei details.capitulo[open]').count();
  conferir('vários capítulos, poucos abertos', caps >= 5 && abertos >= 1 && abertos < caps, abertos + ' de ' + caps);
  const comErro = p.locator('#vista-lei details.capitulo[open]', { has: p.locator('.art-btn[data-art="52"]') });
  conferir('o capítulo do artigo com erro vem aberto', (await comErro.count()) === 1);
  conferir('o resumo do capítulo diz quantos você erra', /1 em que você erra/.test(await comErro.locator('summary').textContent()));
  const ordem = await p.evaluate(() => { const t = document.querySelector('.termometro-card'), v = document.querySelector('.lei-vistas'); return !!(t && v && (t.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING)); });
  conferir('"Onde você erra" antes das vistas', ordem);
  await p.waitForTimeout(1500);
  conferir('cronômetro na página e o flutuante escondido', (await p.locator('#vista-lei .crono-slot:visible').count()) === 1 && (await p.locator('#cronometro').isHidden()));
  // Fechar e reabrir a aba mantém o que a pessoa escolheu
  await comErro.locator('summary').click();
  await p.click('.aba[data-vista="hoje"]');
  await p.click('.aba[data-vista="lei"]');
  conferir('o capítulo fechado continua fechado', (await p.locator('#vista-lei details.capitulo[open]', { has: p.locator('.art-btn[data-art="52"]') }).count()) === 0);
  await p.click('[data-acao="capitulos-todos"]');
  conferir('"Abrir todos os capítulos" abre todos', (await p.locator('#vista-lei details.capitulo:not([open])').count()) === 0);
  todos.push(...erros);
  await ctx.close();
});

await browser.close();
fim(todos);
