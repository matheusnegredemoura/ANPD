// Dose da manhã: Hoje enxuto (destaque com a dose, "Mais do dia" recolhido), um toque abre 15 questões, das novas
// para as que voltam (4 de português, 2 ou 3 dominados vencidos, até 3 erradas ou com dúvida, e o resto pelo peso do edital corrigido pela prática dos últimos 14 dias). Feita e depois das 17h, "Hoje já valeu" com
// 5 minutos de cards; à noite sem ela, a dose mínima, de 3 novas e 2 erradas. No dia da prova, nada de dose.
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado, banco, itensDistintos, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todosErros = [];
const { disc } = banco();

// 4 erros de LGPD, 4 de outras disciplinas (fora línguas) e 1 acerto com dúvida, todos vencidos hoje e em pontos
// diferentes (nenhum padrão detectado)
const usados = new Set();
const lgpd = itensDistintos((q) => disc(q) === 'lgpd' && !q.o, 4, usados);
const outros = itensDistintos((q) => disc(q) && disc(q) !== 'lgpd' && disc(q) !== 'linguas' && !q.o, 4, usados);
const duvida = itensDistintos((q) => disc(q) === 'eca' && !q.o, 1, usados);
const itens = {};
lgpd.concat(outros).forEach((q, i) => { itens[q.id] = [0, 0, 0, 1, -1 - (i % 3), 0, 0, 0]; });
for (const q of duvida) itens[q.id] = [2, 0, 1, 0, -2, 1, 0, 1];
const semeados = new Set(Object.keys(itens));
const errados = new Set(lgpd.concat(outros).map((q) => q.id));

await passo('de manhã, Hoje mostra a dose e recolhe o resto', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens });
  // Fluxo guiado: um botão só, "Estudar agora", que inicia a dose; o quê e o tempo vêm embaixo
  const btn = (await p.textContent('#vista-hoje .cartao.hero .estudar[data-acao="dose"]')).trim(), sub = (await p.textContent('#vista-hoje .cartao.hero .agora-o-que')).trim();
  conferir('botão da dose da manhã no destaque', btn === 'Estudar agora' && /^Dose da manhã · 20 min$/.test(sub), btn + ' / ' + sub);
  conferir('roteiro fora da tela e Explorar recolhido', (await p.locator('#vista-hoje [data-roteiro], #vista-hoje .passo.atual').count()) === 0 && (await p.locator('[data-acao="mais-do-dia"][aria-expanded="false"]').count()) === 1);
  conferir('sem padrão detectado (cada erro num artigo)', (await p.locator('.cartao.padrao').count()) === 0);
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  conferir('Ver roteiro abre o roteiro na folha', (await p.locator('#folha:not([hidden]) [data-roteiro] .passo').count()) >= 1);
  await p.click('#folha [data-acao="fechar-folha"]');

  await p.click('[data-acao="dose"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  // O app roda numa função fechada: a sessão se lê pela tela (cabeçalho e item) e o efeito, pelo armazenamento. O item
  // errado pode voltar trocado por um gêmeo inédito; o original então ganha a data de hoje
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('15 questões', /de 15\b/.test(cab), cab);
  const { QI } = banco(), ids = [];
  for (let i = 0; i < 15; i++) {
    ids.push(await responderItem(p, true));
    await p.click('#sessao [data-acao="proximo"]');
  }
  const ds = ids.map((id) => disc(QI.get(id)));
  // Sem prática recente que conte (menos de 20 itens), vale o peso do edital: gestão pública, riscos e políticas
  // digitais tem uns 36% da prova fora português (39 de 109 itens, estimativa do cargo 3)
  const nL = ds.filter((d) => d === 'gestao').length;
  conferir('gestão no peso do edital (3 a 5 das 11 fora português)', nL >= 3 && nL <= 5, ds.join(','));
  conferir('nada fora do edital do cargo 3', ids.every((id) => !['ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460'].includes(QI.get(id).b)), ids.join(','));
  const blocos = ids.map((id) => QI.get(id).b);
  // Inglês vem marcado como dominado (Ajustes): as quatro de línguas são de português
  conferir('4 de português e nenhuma de inglês', blocos.filter((b) => b === 'portugues').length >= 4 && !blocos.includes('ingles'), blocos.join(','));
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  const vistos = [...semeados].filter((id) => its[id][4] === hoje);
  conferir('de 2 a 3 erradas ou com dúvida', vistos.length >= 2 && vistos.length <= 3, vistos.length + ': ' + vistos.join(','));
  conferir('matéria nova primeiro: nenhuma repetida nas 6 primeiras', !ids.slice(0, 6).some((id) => semeados.has(id)), ids.join(','));
  await p.waitForSelector('#sessao [data-acao="fechar-sessao"]');
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  const hero = (await p.textContent('#vista-hoje .cartao.hero')).replace(/\s+/g, ' ');
  conferir('feita de manhã: o destaque diz que o essencial está feito', /Dose feita/.test(hero) && /15 itens hoje · 100% de acerto/.test(hero), hero.slice(0, 160));
  const feito = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos).filter((k) => k.startsWith('dose:')));
  conferir('a dose fica marcada no dia', feito.length === 1, feito.join(','));
  todosErros.push(...erros);
  await ctx.close();
});

await passo('à noite, com a dose feita: "Hoje já valeu" e 5 minutos de cards', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens, perfilExtra: { feitos: { 'dose:{hoje}': 1 }, dias: { hoje: { r: 15, c: 12, e: 3, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} } } } });
  const hero = (await p.textContent('#vista-hoje .cartao.hero')).replace(/\s+/g, ' ');
  conferir('Hoje já valeu, com o resumo', /Hoje já valeu/.test(hero) && /15 itens hoje · 80% de acerto/.test(hero), hero.slice(0, 160));
  conferir('opção de 5 minutos de cards', (await p.locator('.cartao.hero [data-acao="cards-5min"]').count()) === 1);
  conferir('sem botão de dose', (await p.locator('.cartao.hero [data-acao="dose"]').count()) === 0);
  todosErros.push(...erros);
  await ctx.close();
});

await passo('à noite, sem a dose: a dose mínima traz 3 novas e 2 erradas', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens });
  const btn = (await p.textContent('.cartao.hero .estudar[data-acao="dose-minima"]')).trim(), sub = (await p.textContent('.cartao.hero .agora-o-que')).trim();
  conferir('botão da dose mínima', btn === 'Estudar agora' && /Dose mínima · 5 min/.test(sub), btn + ' / ' + sub);
  await p.click('[data-acao="dose-minima"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('5 itens', /de 5\b/.test(cab), cab);
  for (let i = 0; i < 5; i++) { await responderItem(p, true); await p.click('#sessao [data-acao="proximo"]'); }
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  conferir('duas já erradas ou com dúvida e três novas', [...semeados].filter((id) => its[id][4] === hoje).length === 2);
  todosErros.push(...erros);
  await ctx.close();
});

await passo('à noite, sem a dose mas depois do simulado: o dia já rendeu e o anel fecha com o total do dia', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens, perfilExtra: { dias: { hoje: { r: 120, c: 90, e: 30, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} } } } });
  const hero = (await p.textContent('#vista-hoje .cartao.hero')).replace(/\s+/g, ' ');
  conferir('o dia já rendeu, com o resumo', /O dia já rendeu/.test(hero) && /120 itens hoje · 75% de acerto/.test(hero) && !/Cansado/.test(hero), hero.slice(0, 200));
  conferir('a dose mínima fica como opção', (await p.locator('.cartao.hero [data-acao="dose-minima"]').count()) === 1);
  const anel = (await p.textContent('#vista-hoje .anel .meio')).replace(/\s+/g, ' ').trim();
  conferir('anel: 120 itens, fechado, sem "120 de 15"', /^120\s*itens$/.test(anel) && (await p.locator('#vista-hoje .anel circle.cheio').count()) === 1, anel);
  const caixa = await p.evaluate(() => { const m = document.querySelector('#vista-hoje .anel .meio'); return [m.scrollWidth <= m.clientWidth + 1, m.scrollHeight <= m.clientHeight + 1]; });
  conferir('o número cabe dentro do anel', caixa[0] && caixa[1], JSON.stringify(caixa));
  todosErros.push(...erros);
  await ctx.close();
});

await passo('com LGPD praticada demais e a fila de dominados cheia: a dose corrige a mistura e traz 3 dominados', async () => {
  const u = new Set(semeados);
  // 40 de LGPD respondidos nos últimos dias (nível 3, sem vencer) e 15 dominados vencidos de outras disciplinas
  const muitos = itensDistintos((q) => disc(q) === 'lgpd', 40, u), dom = itensDistintos((q) => disc(q) && !['lgpd', 'linguas'].includes(disc(q)), 15, u);
  const its0 = {};
  muitos.forEach((q, i) => { its0[q.id] = [3, 5, 1, 0, -1 - (i % 5), 0, 0, 1]; });
  for (const q of dom) its0[q.id] = [4, -3, 3, 0, -25, 0, 0, 1];
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens: its0 });
  await p.click('[data-acao="dose"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const { QI } = banco(), ids = [];
  for (let i = 0; i < 15; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); }
  const ds = ids.map((id) => disc(QI.get(id)));
  conferir('15 questões', ids.length === 15);
  conferir('nenhuma de LGPD (passou do dobro do peso)', !ds.includes('lgpd'), ds.join(','));
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  const feitos = dom.filter((q) => its[q.id][4] === hoje);
  conferir('3 dominados vencidos dentro da dose', feitos.length === 3, String(feitos.length));
  todosErros.push(...erros);
  await ctx.close();
});

await passo('revisão presa a uma matéria: com 60 de LGPD vencidas e 12 de outras, a sessão alterna pelo peso', async () => {
  const u = new Set(semeados), its0 = {};
  const pd = itensDistintos((q) => q.ed === 'PD', 60, u), mp = itensDistintos((q) => q.ed === 'MP', 6, u), da = itensDistintos((q) => q.ed === 'DA', 6, u);
  for (const q of pd.concat(mp, da)) its0[q.id] = [0, -1, 0, 1, pd.includes(q) ? -1 : -9, 0, 0, 0];
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 10, itens: its0, perfilExtra: { feitos: { 'dose:{hoje}': 1 } } });
  await p.click('.aba[data-vista="questoes"]');
  await p.locator('#vista-questoes [data-acao="iniciar-revisao"]').first().click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('sessão curta, de 15', /de 15\b/.test(cab), cab);
  const { QI } = banco(), eds = [];
  for (let i = 0; i < 15; i++) { eds.push(QI.get(await responderItem(p, true)).ed); await p.click('#sessao [data-acao="proximo"]'); }
  const nPD = eds.filter((e) => e === 'PD').length;
  conferir('LGPD não passa da metade', nPD <= 7 && eds.includes('MP') && eds.includes('DA'), eds.join(','));
  todosErros.push(...erros);
  await ctx.close();
});

await passo('no dia da prova: sem dose, sem "dia livre", uma mensagem calma; no dia seguinte, nada quebra', async () => {
  const d = new Date(), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens, perfilExtra: { edital: { prova: iso } }, maisDia: true });
  const hero = (await p.textContent('#vista-hoje .cartao.hero')).replace(/\s+/g, ' ');
  conferir('mensagem de dia de prova', /Dia da prova/.test(hero) && /Boa prova/.test(hero), hero.slice(0, 200));
  conferir('sem botão de dose nem de dose mínima', (await p.locator('#vista-hoje [data-acao="dose"], #vista-hoje [data-acao="dose-minima"]').count()) === 0);
  const tela = (await p.textContent('#vista-hoje')).replace(/\s+/g, ' ');
  conferir('o dia não aparece como livre', !/Dia livre/.test(tela) && /nada a estudar hoje/.test(tela), tela.slice(0, 300));
  todosErros.push(...erros);
  await ctx.close();
  const ontem = new Date(d.getTime() - 864e5), isoOntem = ontem.getFullYear() + '-' + String(ontem.getMonth() + 1).padStart(2, '0') + '-' + String(ontem.getDate()).padStart(2, '0');
  const depois = await abrirSemeado(browser, { hora: 7, itens, perfilExtra: { edital: { prova: isoOntem } }, maisDia: true });
  const t2 = (await depois.p.textContent('#vista-hoje')).replace(/\s+/g, ' ');
  conferir('depois da prova: a dose volta e a contagem diz que a data passou', (await depois.p.locator('#vista-hoje [data-acao="dose"]').count()) === 1 && /passou/.test(t2) && !/NaN|undefined/.test(t2), t2.slice(0, 200));
  todosErros.push(...depois.erros);
  await depois.ctx.close();
});

conferir('sem erro de página', !todosErros.length, todosErros.join(' | '));
await browser.close();
fim(todosErros);
