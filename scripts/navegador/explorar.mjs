// "Explorar" (antes "Mais do dia") e a organização das abas Mais e Questões (12/2026). Explorar fica recolhido no
// celular e guarda só o secundário (semana, tempo, Jornada, modos, edital); o roteiro não está nele. Mais abre com
// título grande, filtro, quatro painéis vivos e dez ferramentas: as mesmas 14 entradas de antes, todas alcançáveis.
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, maisDia: false, perfilExtra: { criado: iso(-2) } });

await passo('Explorar recolhido e, aberto, só o secundário', async () => {
  const btn = (await p.textContent('[data-acao="mais-do-dia"] b')).trim();
  conferir('chama-se Explorar', btn === 'Explorar', btn);
  conferir('o nome antigo sumiu', !/Mais do dia/.test(await p.textContent('#vista-hoje')));
  conferir('recolhido no celular', (await p.locator('[data-acao="mais-do-dia"][aria-expanded="false"]').count()) === 1 && (await p.locator('#vista-hoje .cartao.semana').count()) === 0);
  await p.click('[data-acao="mais-do-dia"]');
  conferir('aberto: semana, modos e prontidão', (await p.locator('#vista-hoje .cartao.semana').count()) === 1 && (await p.locator('#vista-hoje .grade-modos').count()) === 1 && (await p.locator('#vista-hoje .pront-topo').count()) === 1);
  conferir('aberto: sem o roteiro', (await p.locator('#vista-hoje [data-roteiro], #vista-hoje .passo.atual').count()) === 0);
  await p.click('[data-acao="mais-do-dia"]');
  conferir('fecha de novo', (await p.locator('#vista-hoje .cartao.semana').count()) === 0);
});

const ENTRADAS = ['progresso', 'plano', 'raiox', 'personagem', 'trilha', 'metodo', 'edital', 'cebraspe', 'discursiva', 'pesquisar', 'glossario', 'contestacoes', 'ajustes'];
await passo('Mais: título grande, quatro grupos, todas as 14 entradas', async () => {
  await p.click('.aba[data-vista="mais"]');
  conferir('título grande', (await p.textContent('#vista-mais .cab-grande h1')).trim() === 'Mais');
  const paineis = await p.locator('#vista-mais .menu-mais.paineis > button').evaluateAll((bs) => bs.map((b) => b.dataset.sub));
  conferir('quatro painéis com número', paineis.join(',') === 'progresso,raiox,plano,personagem', paineis.join(','));
  const grupos = await p.locator('#vista-mais .grupo-mais > .rotulo-secao').allTextContents();
  conferir('quatro grupos, Conta no fim', grupos.join(',') === 'Diagnóstico,Plano,Referência,Conta', grupos.join(','));
  const ultimo = await p.locator('#vista-mais .grupo-mais').last().locator('button').evaluateAll((bs) => bs.map((b) => b.dataset.sub));
  conferir('o personagem é a última entrada', ultimo[ultimo.length - 1] === 'personagem', ultimo.join(','));
  const ferr = await p.locator('#vista-mais .menu-mais:not(.paineis) > button').count();
  conferir('dez ferramentas', ferr === 10, String(ferr));
  for (const s of ENTRADAS) conferir('entrada ' + s, (await p.locator('#vista-mais .menu-mais [data-acao="mais"][data-sub="' + s + '"]').count()) === 1);
  conferir('entrada da folha de véspera', (await p.locator('#vista-mais .menu-mais [data-acao="imprimir-folha-vespera"]').count()) === 1);
  conferir('painel de progresso com número', /\d/.test(await p.textContent('#vista-mais [data-sub="progresso"] .painel-num')));
  await p.fill('#busca-mais', 'gloss');
  await p.waitForTimeout(150);
  const vis = await p.locator('#vista-mais .menu-mais button').evaluateAll((bs) => bs.map((b) => b.dataset.sub || b.dataset.acao));
  conferir('o filtro deixa só o que bate', vis.join(',') === 'glossario', vis.join(','));
  conferir('o foco fica no filtro', await p.evaluate(() => document.activeElement && document.activeElement.id === 'busca-mais'));
  await p.fill('#busca-mais', 'xyzxyz');
  await p.waitForTimeout(150);
  await p.click('[data-acao="limpar-busca-mais"]');
  conferir('limpar volta às 14', (await p.locator('#vista-mais .menu-mais button').count()) === 14);
  await p.click('#vista-mais [data-acao="mais"][data-sub="glossario"]');
  conferir('a entrada abre a página', (await p.locator('#vista-mais [data-acao="mais"][data-sub="menu"]').count()) === 1);
});

// As telas de diagnóstico e de plano levam ao estudo: um cartão "Daqui para o estudo" com o Estudar agora
await passo('Mais: diagnóstico e plano terminam com uma ação de estudo', async () => {
  for (const sub of ['progresso', 'plano', 'raiox', 'edital', 'metodo', 'cebraspe']) {
    await p.click('.aba[data-vista="mais"]');
    await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
    await p.click('#vista-mais .menu-mais [data-acao="mais"][data-sub="' + sub + '"]');
    conferir(sub + ': cartão com a ação de estudo', (await p.locator('#vista-mais .daqui-para .btn').count()) >= 1);
  }
  await p.click('#vista-mais .daqui-para .btn.primario');
  await p.waitForTimeout(400);
  conferir('o toque começa o estudo', (await p.locator('#sessao:not([hidden]), #folha:not([hidden]), #vista-lei:not([hidden])').count()) >= 1);
  await p.goto(p.url().split('#')[0]);
  await p.waitForSelector('.aba');
});

await passo('Questões: título grande com a contagem do banco', async () => {
  await p.click('.aba[data-vista="questoes"]');
  conferir('título grande', (await p.textContent('#vista-questoes .cab-grande h1')).trim() === 'Questões');
  conferir('contagem do banco na linha de cima', /Banca Cebraspe · [\d.]+ questões no banco/.test(await p.textContent('#vista-questoes .cab-grande .olho-cab')));
  conferir('busca, escolhas prontas e montar sessão continuam', (await p.locator('#busca-questoes').count()) === 1 && (await p.locator('.escolhas').count()) === 1 && (await p.locator('[data-acao="comecar"]').count()) === 1);
});

todos.push(...erros);
await ctx.close();
await browser.close();
fim(todos);
