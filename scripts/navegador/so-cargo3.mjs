// Só o cargo 3 (edital de 18/12/2026): o painel não trata como estudo ou prova as matérias fora do conteúdo do cargo 3.
// 1) Percorre Hoje, Questões, Cards, Lei seca e as telas de Mais, com tudo aberto, e falha se "inglês" aparecer fora do
//    banco (nome do bloco marcado "fora do cargo 3") ou do histórico (provas anteriores, como a Anatel 2024), ou sem a
//    marca de que não cai.
// 2) A dose, um dia do plano com o bloco economia sem subtema e o simulado da prova completa (120 itens) não trazem microeconomia do bloco de economia (é do cargo 1), nem a Convenção
//    108+ (o edital pede só GDPR, DSA e AI Act), nem itens dos blocos fora do edital; e traz Metodologia de pesquisa.
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros, sairDaSessao, abrirRoteiro } from './comum.mjs';
import { montarDados } from '../build.mjs';

const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('.aba');

// Texto que fala de inglês e o contexto que o autoriza: a marca de que não cai, ou o histórico de outra prova
const MARCA = /fora do cargo 3|saem ingl|fora do edital|não cai|não caem|não está no edital|não estão no conteúdo|vai além|já domina|Anatel 2024|referência de banca/i;
async function inglesSemMarca(onde) {
  await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  const achados = await p.evaluate((src) => {
    const marca = new RegExp(src, 'i'), out = [];
    const w = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!/ingl[eê]s/i.test(n.textContent)) continue;
      const el = n.parentElement;
      if (!el || el.closest('[hidden]') || !el.getClientRects().length) continue;
      // O contexto: o parágrafo, item ou linha; e, para um título de seção, a própria seção
      const bloco = el.closest('p,li,tr,summary,button,label,option,dd,.cartao') || el;
      const secao = el.closest('section,details,.cartao,.cb-disc');
      const ctx = bloco.textContent + ' ' + (secao ? (secao.querySelector('h2,h3,summary,.rotulo') || secao).textContent : '');
      if (!marca.test(ctx)) out.push(bloco.textContent.replace(/\s+/g, ' ').trim().slice(0, 160));
    }
    return [...new Set(out)];
  }, MARCA.source);
  conferir(onde + ': sem inglês como matéria do cargo 3', !achados.length, achados.join(' | '));
}

await passo('as abas e as telas de Mais não tratam inglês como matéria do cargo 3', async () => {
  for (const v of ['hoje', 'questoes', 'cards', 'lei']) {
    await p.click('.aba[data-vista="' + v + '"]');
    await p.waitForTimeout(250);
    await inglesSemMarca(v);
  }
  for (const sub of ['progresso', 'plano', 'raiox', 'metodo', 'edital', 'trilha', 'cebraspe', 'discursiva', 'ajustes', 'glossario', 'pesquisar']) {
    await p.click('.aba[data-vista="mais"]');
    await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
    const bt = p.locator('#vista-mais .menu-mais [data-acao="mais"][data-sub="' + sub + '"]');
    if (!(await bt.count())) { conferir('Mais tem ' + sub, false); continue; }
    await bt.click();
    await p.waitForTimeout(250);
    await inglesSemMarca(sub);
  }
});

const d = montarDados();
const QI = new Map(d.questoes.map((q) => [q.id, q]));
const FORA = new Set(['ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460']);
// Microeconomia: os itens de oferta e demanda e de estruturas de mercado, menos os de avaliação (custo-benefício,
// análise de impacto), que são Metodologia, e os de falhas de mercado, que são Regulação (básicos)
const NO_EDITAL = /avalia|impacto|custo-(?:benef|efetiv)|falhas? de|externalidade|bens? (?:p[úu]blico|comu|de clube)|recursos comuns|assimetria|sele[çc][ãa]o adversa|moral|barreira|captura|agente-principal|ag[êe]ncia|pigou|coase|monop[óo]lio natural|regula[çc][ãa]o econ/i;
const ehMicro = (q) => q.b === 'economia' && (q.tm === 'ec-mercado' || q.tm === 'ec-estruturas') && !NO_EDITAL.test(q.r || '');
// Confere os itens de uma sessão guiada: nada fora do edital, nada de microeconomia nem de Convenção 108+
function conferirItens(onde, ids) {
  const itens = ids.map((id) => QI.get(id)).filter(Boolean);
  const fora = itens.filter((q) => FORA.has(q.b));
  conferir(onde + ': nenhum item dos blocos fora do edital', !fora.length, fora.map((q) => q.id).join(','));
  const micro = itens.filter(ehMicro);
  conferir(onde + ': nenhuma microeconomia', !micro.length, micro.map((q) => q.id + ' ' + q.r).join(' | '));
  const conv = itens.filter((q) => q.b === 'gdpr' && /^Conven/i.test(q.r || ''));
  conferir(onde + ': sem Convenção 108+', !conv.length, conv.map((q) => q.id).join(','));
  return itens;
}
// Os itens da sessão aberta: sai dela (antes de responder tudo) e lê a pausa mais recente no armazenamento
async function idsDaSessao(pg, modo) {
  // A pausa só fica gravada depois da primeira resposta: responde um item e sai
  if (await pg.locator('#sessao button.alt').count()) await pg.locator('#sessao button.alt').first().click(); else await pg.click('#sessao .bolha.c');
  await pg.waitForTimeout(150);
  await sairDaSessao(pg);
  await pg.waitForTimeout(300);
  return pg.evaluate((modo) => {
    const s = JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}');
    const ps = Object.values((s.perfil && s.perfil.pausas) || {}).filter((x) => x && x.ids && (!modo || x.modo === modo)).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return ps.length ? ps[0].ids : [];
  }, modo);
}

await passo('a dose da manhã só traz conteúdo do cargo 3', async () => {
  await p.click('.aba[data-vista="hoje"]');
  await p.click('#vista-hoje [data-acao="dose"]');
  // Com erro a reler, a dose começa pelo artigo; sem, vai direto às questões
  await p.waitForSelector('#folha:not([hidden]) [data-acao="dose-comecar"], #sessao:not([hidden]) .item-num');
  if (await p.locator('#folha:not([hidden]) [data-acao="dose-comecar"]').count()) await p.click('[data-acao="dose-comecar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const ids = await idsDaSessao(p, 'treino');
  conferir('a dose tem itens', ids.length >= 9, String(ids.length));
  conferirItens('dose', ids);
});

await passo('um dia do plano com o bloco economia e sem subtema não traz microeconomia', async () => {
  // 07/04/2027: "Reta final: metodologia e avaliação", só o bloco economia, sem subtema
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c2.clock.install({ time: new Date(2027, 3, 7, 10, 0) });
  const p2 = await c2.newPage();
  p2.setDefaultTimeout(8000);
  vigiarErros(p2, erros);
  await p2.goto(APP);
  await p2.waitForSelector('.aba');
  await abrirRoteiro(p2);
  await p2.locator('#folha [data-acao="iniciar-dia"][data-dia="2027-04-07"]').first().click();
  await p2.waitForSelector('#sessao:not([hidden]) .item-num');
  const ids = await idsDaSessao(p2, 'treino');
  conferir('o dia tem itens', ids.length >= 5, String(ids.length));
  const itens = conferirItens('dia 07/04', ids);
  conferir('o dia traz o bloco economia (Metodologia)', itens.length >= 5 && itens.every((q) => q.b === 'economia'), itens.map((q) => q.b).join(','));
  await c2.close();
});

await passo('o simulado da prova completa só traz conteúdo do cargo 3', async () => {
  await p.evaluate(() => {
    const ui = JSON.parse(localStorage.getItem('painel-anpd-ui') || '{}');
    localStorage.setItem('painel-anpd-ui', JSON.stringify(Object.assign(ui, { modo: 'simulado', prova: 'prova', n: 120 })));
  });
  await p.reload();
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="simulado"]').catch(() => {});
  await p.click('[data-acao="set-prova"][data-prova="prova"]').catch(() => {});
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao:not([hidden])');
  const ids = await idsDaSessao(p, 'simulado');
  conferir('o simulado tem 120 itens', ids.length === 120, String(ids.length));
  const itens = conferirItens('simulado', ids);
  const eco = itens.filter((q) => q.b === 'economia');
  conferir('simulado: a Metodologia de pesquisa entra', eco.length >= 5, String(eco.length));
  // No simulado, o bloco economia é só a cota da Metodologia (P2): as falhas de mercado da P1 não entram por ele
  const falhas = eco.filter((q) => (q.tm === 'rg-por-que' || q.tm === 'ec-mercado' || q.tm === 'ec-estruturas') && !/avalia|impacto|custo-|estat|regress|correla/i.test(q.r || ''));
  conferir('simulado: só Metodologia do bloco economia', !falhas.length, falhas.map((q) => q.id + ' ' + q.r).join(' | '));
});

await b.close();
fim(erros);
