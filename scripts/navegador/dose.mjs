// Dose da manhã: Hoje enxuto (destaque com a dose, "Mais do dia" recolhido), um toque abre o artigo do erro mais
// recente e depois 15 questões (até 7 erradas ou com dúvida, no máximo 2 de LGPD, pelo menos 4 de línguas). Feita e
// depois das 17h, "Hoje já valeu" com 5 minutos de cards; à noite sem ela, a dose mínima de 5 erradas.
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
  const btn = (await p.textContent('#vista-hoje .cartao.hero [data-acao="dose"]')).trim();
  conferir('botão da dose da manhã no destaque', /^Dose da manhã · 20 min$/.test(btn), btn);
  conferir('roteiro recolhido em Mais do dia', (await p.locator('#vista-hoje .roteiro').count()) === 0 && (await p.locator('[data-acao="mais-do-dia"][aria-expanded="false"]').count()) === 1);
  conferir('sem padrão detectado (cada erro num artigo)', (await p.locator('.cartao.padrao').count()) === 0);
  await p.click('[data-acao="mais-do-dia"]');
  conferir('Mais do dia abre o roteiro', (await p.locator('#vista-hoje .roteiro').count()) >= 1);
  await p.click('[data-acao="mais-do-dia"]');

  await p.click('[data-acao="dose"]');
  await p.waitForSelector('#folha:not([hidden]) [data-acao="dose-comecar"]');
  const folha = (await p.textContent('#folha')).replace(/\s+/g, ' ');
  conferir('a dose começa pelo artigo', /Dose da manhã · 1 de 2/.test(folha) && (await p.locator('#folha .texto-lei').count()) === 1, folha.slice(0, 120));
  await p.click('[data-acao="dose-comecar"]');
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
  conferir('no máximo 2 de LGPD', ds.filter((d) => d === 'lgpd').length <= 2, ds.join(','));
  conferir('pelo menos 4 de línguas', ds.filter((d) => d === 'linguas').length >= 4, ds.join(','));
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  const vistos = [...semeados].filter((id) => its[id][4] === hoje);
  conferir('até 7 erradas ou com dúvida (todas as que cabem no teto de LGPD)', vistos.length === 7, vistos.length + ': ' + vistos.join(','));
  conferir('das erradas de LGPD, só 2', vistos.filter((id) => disc(QI.get(id)) === 'lgpd').length === 2);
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

await passo('à noite, sem a dose: a dose mínima traz 5 erradas', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens });
  const btn = (await p.textContent('.cartao.hero [data-acao="dose-minima"]')).trim();
  conferir('botão da dose mínima', /Dose mínima · 5 itens/.test(btn), btn);
  await p.click('[data-acao="dose-minima"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('5 itens', /de 5\b/.test(cab), cab);
  for (let i = 0; i < 5; i++) { await responderItem(p, true); await p.click('#sessao [data-acao="proximo"]'); }
  const its = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
  const hoje = Math.max(...Object.values(its).map((r) => r[4]));
  conferir('todos já errados ou com dúvida', [...semeados].filter((id) => its[id][4] === hoje).length === 5);
  todosErros.push(...erros);
  await ctx.close();
});

await passo('à noite, sem a dose mas depois do simulado: o dia já rendeu e o anel diz meta batida', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 20, itens, perfilExtra: { dias: { hoje: { r: 120, c: 90, e: 30, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} } } } });
  const hero = (await p.textContent('#vista-hoje .cartao.hero')).replace(/\s+/g, ' ');
  conferir('o dia já rendeu, com o resumo', /O dia já rendeu/.test(hero) && /120 itens hoje · 75% de acerto/.test(hero) && !/Cansado/.test(hero), hero.slice(0, 200));
  conferir('a dose mínima fica como opção', (await p.locator('.cartao.hero [data-acao="dose-minima"]').count()) === 1);
  const anel = (await p.textContent('#vista-hoje .anel .meio')).replace(/\s+/g, ' ').trim();
  conferir('anel: 120 e meta batida, sem "120 de 20"', /^120\s*meta batida$/.test(anel), anel);
  todosErros.push(...erros);
  await ctx.close();
});

conferir('sem erro de página', !todosErros.length, todosErros.join(' | '));
await browser.close();
fim(todosErros);
