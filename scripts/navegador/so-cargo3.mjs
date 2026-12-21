// Só o cargo 3 (edital de 18/12/2026): o painel não trata como estudo ou prova as matérias fora do conteúdo do cargo 3.
// 1) Percorre Hoje, Questões, Cards, Lei seca e as telas de Mais, com tudo aberto, e falha se "inglês" aparecer fora do
//    banco (nome do bloco marcado "fora do cargo 3") ou do histórico (provas anteriores, como a Anatel 2024), ou sem a
//    marca de que não cai.
// 2) O simulado da prova completa (120 itens) não traz microeconomia do bloco de economia (é do cargo 1), nem a Convenção
//    108+ (o edital pede só GDPR, DSA e AI Act), nem itens dos blocos fora do edital; e traz Metodologia de pesquisa.
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros, sairDaSessao } from './comum.mjs';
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

await passo('o simulado da prova completa só traz conteúdo do cargo 3', async () => {
  const d = montarDados();
  const QI = new Map(d.questoes.map((q) => [q.id, q]));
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
  if (await p.locator('button.alt').count()) await p.locator('button.alt').first().click(); else await p.click('.bolha.c');
  await p.waitForTimeout(150);
  await sairDaSessao(p);
  await p.waitForTimeout(300);
  const ids = await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}');
    const ps = Object.values((s.perfil && s.perfil.pausas) || {}).filter((x) => x && x.modo === 'simulado' && x.ids);
    return ps.length ? ps[0].ids : [];
  });
  conferir('o simulado tem 120 itens', ids.length === 120, String(ids.length));
  const itens = ids.map((id) => QI.get(id)).filter(Boolean);
  const FORA = new Set(['ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460']);
  const fora = itens.filter((q) => FORA.has(q.b));
  conferir('nenhum item dos blocos fora do edital', !fora.length, fora.map((q) => q.id).join(','));
  const eco = itens.filter((q) => q.b === 'economia');
  // Microeconomia: os itens de oferta e demanda e de estruturas de mercado, menos os de avaliação (custo-benefício,
  // análise de impacto), que são Metodologia
  const micro = eco.filter((q) => (q.tm === 'ec-mercado' || q.tm === 'ec-estruturas') && !/avalia|impacto|custo-(?:benef|efetiv)/i.test(q.r || ''));
  conferir('nenhuma microeconomia (oferta e demanda, estruturas de mercado)', !micro.length, micro.map((q) => q.id + ' ' + q.r).join(' | '));
  conferir('a Metodologia de pesquisa entra', eco.length >= 5, String(eco.length));
  const conv = itens.filter((q) => q.b === 'gdpr' && /^Conven/i.test(q.r || ''));
  conferir('sem Convenção 108+', !conv.length, conv.map((q) => q.id).join(','));
});

await b.close();
fim(erros);
