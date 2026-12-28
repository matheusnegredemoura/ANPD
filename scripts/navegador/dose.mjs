// Dose por tema (24/12/2026): em matéria quase nova, a aula e 15 questões; com base, três questões do tema do dia, a aula, e mais 12 (cinco do tema, três de português e quatro
// que voltam, com até dois erros). Perto da prova (menos de 35 dias), uma sessão só, com mais revisão que novidade.
// Feita e depois das 17h, "Hoje já valeu" com 5 minutos de cards; à noite sem ela, a dose mínima, de 3 novas e 2 erradas.
// No dia da prova, nada de dose. A data é fixa (04/01/2027, dia de aula no plano), porque a mistura muda com a fase.
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado, banco, itensDistintos, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todosErros = [];
const { disc, d, Q } = banco();
const ate = (iso) => Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(new Date().toLocaleDateString('sv') + 'T12:00:00Z')) / 864e5);
const DIA = ate('2027-01-04'), MARCO = ate('2027-03-29'), ST = 'gp-politicas';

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
// Base na trilha do tema: 12 itens de outros subtemas, certos e fora da revisão; sem ela, a dose começa pela aula
const trilha = d.trilhas.find((t) => t.subtemas.some((x) => x.id === ST)), irmaos = new Set(trilha.subtemas.map((x) => x.id).filter((x) => x !== ST));
const base = Object.fromEntries(Q.filter((q) => irmaos.has(q.tm) && !q.al && q.ap == null && !semeados.has(q.id)).slice(0, 12).map((q) => [q.id, [3, 9, 1, 0, -5, 0, 0, 1]]));
const errados = new Set(lgpd.concat(outros).map((q) => q.id));

await passo('de manhã, Hoje mostra a dose e recolhe o resto', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens: { ...itens, ...base }, diasAFrente: DIA });
  // Fluxo guiado: um botão só, "Estudar agora", que inicia a dose; o quê e o tempo vêm embaixo
  const btn = (await p.textContent('#vista-hoje .cartao.hero .estudar[data-acao="dose"]')).trim(), sub = (await p.textContent('#vista-hoje .cartao.hero .agora-o-que')).trim();
  conferir('botão da dose da manhã no destaque', btn === 'Estudar agora' && /^Dose da manhã · 20 min$/.test(sub), btn + ' / ' + sub);
  conferir('roteiro fora da tela e Explorar recolhido', (await p.locator('#vista-hoje [data-roteiro], #vista-hoje .passo.atual').count()) === 0 && (await p.locator('[data-acao="mais-do-dia"][aria-expanded="false"]').count()) === 1);
  conferir('sem padrão detectado (cada erro num artigo)', (await p.locator('.cartao.padrao').count()) === 0);
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  conferir('Ver roteiro abre o roteiro na folha', (await p.locator('#folha:not([hidden]) [data-roteiro] .passo').count()) >= 1);
  await p.click('#folha [data-acao="fechar-folha"]');

  conferir('o tema do dia à vista', /3 questões de aquecimento, a aula e mais 12/.test(await p.textContent('#vista-hoje .cartao.hero .dose')));
  await p.click('[data-acao="dose"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = async () => (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('primeira etapa: 3 questões', /de 3\b/.test(await cab()), await cab());
  const { QI } = banco(), ids = [];
  const resolver = async (n) => { for (let i = 0; i < n; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); } };
  await resolver(3);
  conferir('as três são do tema do dia e novas', ids.every((id) => QI.get(id).tm === ST && !semeados.has(id)), ids.join(','));
  const seg = (await p.textContent('#sessao .fim-etapa .seguir')).trim();
  conferir('depois das três, a aula do tema', /^Seguir: Aula da dose · ~6 min$/.test(seg), seg);
  await p.click('#sessao .fim-etapa .seguir');
  await p.waitForSelector('#folha:not([hidden]) .licao');
  for (let i = 0; i < 30 && (await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').count()); i++) await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').last().click();
  await p.locator('#folha .fim-etapa .seguir').click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  conferir('segunda sessão: 12 questões', /de 12\b/.test(await cab()), await cab());
  await resolver(12);
  const fixa = ids.slice(3, 8);
  conferir('cinco do mesmo tema depois da aula', fixa.every((id) => QI.get(id).tm === ST), fixa.map((id) => QI.get(id).tm).join(','));
  conferir('sem repetir questão', new Set(ids).size === 15, ids.join(','));
  conferir('nada fora do edital do cargo 3', ids.every((id) => !['ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460'].includes(QI.get(id).b)), ids.join(','));
  conferir('3 de português', ids.slice(3).filter((id) => QI.get(id).b === 'portugues').length === 3, ids.map((id) => QI.get(id).b).join(','));
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  const vistos = [...semeados].filter((id) => its[id][4] === hoje);
  conferir('quatro que voltam, no fim', vistos.length === 4, vistos.length + ': ' + vistos.join(','));
  conferir('matéria nova primeiro: nenhuma repetida nas 11 primeiras', !ids.slice(0, 11).some((id) => semeados.has(id)), ids.join(','));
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

await passo('aula refeita (31/12): volta no plano, vem antes das questões, e as erradas do tema entram na prática', async () => {
  const doTema = Q.filter((q) => q.tm === 'ec-estatistica' && !q.al), ultimas = doTema.slice(0, -2);
  const vistas = Object.fromEntries(ultimas.map((q, i) => [q.id, i % 4 ? [0, 0, 0, 1, -3, 0, 0, 0] : [1, 9, 1, 0, -3, 0, 0, 1]]));
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens: vistas, diasAFrente: ate('2026-12-31') });
  await p.click('.cartao.hero .estudar[data-acao="dose"]');
  await p.waitForSelector('#folha:not([hidden]) .licao');
  conferir('é a aula de estatística', /Valor típico/.test(await p.textContent('#folha .licao')));
  conferir('com questões dentro das partes', (await p.locator('#folha .item-aula').count()) >= 20, String(await p.locator('#folha .item-aula').count()));
  for (let i = 0; i < 30 && (await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').count()); i++) {
    if (process.env.FOTOS_AULA) await p.screenshot({ path: process.env.FOTOS_AULA + '/' + String(i + 1).padStart(2, '0') + '.png' });
    await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').last().click();
  }
  await p.locator('#folha .fim-etapa .seguir').click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const ids = [];
  for (let i = 0; i < 8; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); }
  const QM = new Map(Q.map((q) => [q.id, q]));
  conferir('oito do tema, com as erradas de antes', ids.every((id) => QM.get(id).tm === 'ec-estatistica') && ids.filter((id) => vistas[id] && vistas[id][0] === 0).length >= 4, ids.join(','));
  todosErros.push(...erros);
  await ctx.close();
});

await passo('matéria quase nova: a aula vem primeiro e as 15 questões depois', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens, diasAFrente: DIA });
  const hero = (await p.textContent('#vista-hoje .cartao.hero .dose')).replace(/\s+/g, ' ');
  conferir('o destaque diz que começa pela aula', /Começar pela aula/.test(hero) && /a aula e, depois, 15 questões/.test(hero), hero);
  await p.click('.cartao.hero .estudar[data-acao="dose"]');
  await p.waitForSelector('#folha:not([hidden]) .licao');
  conferir('abre a aula, sem questão antes', await p.locator('#sessao').isHidden());
  for (let i = 0; i < 30 && (await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').count()); i++) await p.locator('#folha [data-acao="aula-parte"][data-d="1"]:visible').last().click();
  const seg = (await p.textContent('#folha .fim-etapa .seguir')).trim();
  conferir('depois da aula, as questões', /seguir: Questões da dose/i.test(seg), seg);
  await p.locator('#folha .fim-etapa .seguir').click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim(), { QI } = banco(), ids = [];
  conferir('uma sessão de 15', /de 15\b/.test(cab), cab);
  for (let i = 0; i < 15; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); }
  conferir('as oito primeiras são do tema da aula', ids.slice(0, 8).every((id) => QI.get(id).tm === ST), ids.map((id) => QI.get(id).tm).join(','));
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  conferir('a dose conta como feita', /Dose feita/.test(await p.textContent('#vista-hoje .cartao.hero')));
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

await passo('questão nova solta: só de tema com a aula já aberta', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens: {}, perfilExtra: { trilha: { 'const-organizacao': '2026-12-20', 'ec-estatistica': '2026-12-20' } } });
  await p.click('[data-acao="dose-minima"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const { QI } = banco(), tms = [];
  for (let i = 0; i < 5; i++) { const q = QI.get(await responderItem(p, true)); tms.push(q.tm); if (i < 4) await p.click('#sessao [data-acao="proximo"]'); }
  conferir('as cinco são dos dois temas abertos', tms.every((t) => !t || t === 'const-organizacao' || t === 'ec-estatistica') && tms.some(Boolean), tms.join(','));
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

await passo('reta final: sessão única, com mais revisão que novidade, e sem LGPD quando ela já passou do peso', async () => {
  const u = new Set(semeados);
  const muitos = itensDistintos((q) => disc(q) === 'lgpd', 40, u), dom = itensDistintos((q) => disc(q) && !['lgpd', 'linguas'].includes(disc(q)), 15, u);
  const its0 = {};
  muitos.forEach((q, i) => { its0[q.id] = [3, 5, 1, 0, -1 - (i % 5), 0, 0, 1]; });
  for (const q of dom) its0[q.id] = [4, -3, 3, 0, -25, 0, 0, 1];
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens: its0, diasAFrente: MARCO });
  await p.click('[data-acao="dose"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const { QI } = banco(), ids = [];
  for (let i = 0; i < 15; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); }
  conferir('nenhuma de LGPD (passou do dobro do peso)', !ids.some((id) => disc(QI.get(id)) === 'lgpd'), ids.join(','));
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens), hoje = Math.max(...Object.values(its).map((r) => r[4]));
  const n = dom.filter((q) => its[q.id][4] === hoje).length;
  conferir('a revisão é a maior parte (8 ou mais de 15)', n >= 8, String(n));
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
