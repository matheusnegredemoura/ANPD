// Edital verticalizado (Mais → Edital): os 220 itens do 17.2.2 e do cargo 3 por disciplina, com a estimativa de itens na
// prova, o progresso de cada item pelos dados de uso (vistas, acerto, acerto de primeira e situação), a marca manual de
// estudado e revisado, os filtros (fracos, não iniciados, sem material) e a busca; no celular, só a disciplina de maior
// peso × falta abre. Treinar, Lei seca e Cards de um item abrem o material dele. E os cards guiados (passo "Cards
// vencidos" do roteiro) seguem o mesmo filtro do edital: Convenção 108+ e microeconomia não entram.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lerCloze } from '../lib/cloze.mjs';
import { abrirNavegador, placar, sairDaSessao, abrirRoteiro } from './comum.mjs';
import { abrirSemeado, banco } from './semente.mjs';
import { questaoDoItem, itemNoEdital } from '../lib/edital.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
const { d, Q } = banco();
const ev = JSON.parse(readFileSync(new URL('../../dados/edital-vertical.json', import.meta.url), 'utf8'));
const texto = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

// Material de cada item, como o app calcula (com os subitens)
const QE = Q.filter(itemNoEdital);
const proprio = new Map(ev.itens.map((it) => [it.disc + ' ' + it.num, QE.filter((q) => questaoDoItem(it, q)).map((q) => q.id)]));
const pool = (k) => { const [dd, num] = k.split(' '), s = new Set(); for (const it of ev.itens) if (it.disc === dd && (it.num === num || it.num.startsWith(num + '.'))) for (const x of proprio.get(it.disc + ' ' + it.num)) s.add(x); return s; };

// 26 de crase certos (LP 5.7 firme) e 6 de concordância errados (LP 5.5 fraco)
const crase = Q.filter((q) => q.tm === 'pt-crase').slice(0, 26), conc = Q.filter((q) => q.tm === 'pt-concordancia').slice(0, 6);
const itens = {};
for (const q of crase) itens[q.id] = [2, 3, 1, 0, -1, 0, 0, 1];
for (const q of conc) itens[q.id] = [0, 0, 0, 1, -1, 0, 0, 0];
const respondidos = new Set(Object.keys(itens));
const iniciados = ev.itens.filter((it) => [...pool(it.disc + ' ' + it.num)].some((id) => respondidos.has(id))).length;
// Cards vencidos: um da Convenção 108+ (saiu do painel por estar fora do edital; o histórico dele continua salvo) e um da
// LGPD; o guiado só conta o da LGPD
const notaConv = lerCloze(fileURLToPath(new URL('../..', import.meta.url))).find((n) => /^conv108 /.test(n.ref || '')), notaLgpd = d.cloze.find((n) => n.b === 'lgpd-5-11' && !n.art);
const cards = { [notaConv.id + '.1']: [-2, 2, 2.5, 2, 0, -6], [notaLgpd.id + '.1']: [-2, 2, 2.5, 2, 0, -6] };

async function abrirEdital(p) {
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="edital"]');
  await p.waitForSelector('#vista-mais .ed-resumo');
}

const { ctx, p, erros } = await abrirSemeado(browser, { hora: 10, itens, cards, largura: 390, altura: 844 });

await passo('estrutura literal: 220 itens, 10 disciplinas na ordem do edital, com a estimativa e a citação', async () => {
  await abrirEdital(p);
  conferir('220 itens na tela', (await p.locator('#vista-mais .ed-item').count()) === 220, String(await p.locator('#vista-mais .ed-item').count()));
  const siglas = await p.$$eval('#vista-mais details.ed-d', (ds) => ds.map((x) => x.dataset.disc));
  conferir('disciplinas na ordem do edital', siglas.join(',') === 'LP,EP,RA,DA,PD,GR,MP,PP,GP,DC', siglas.join(','));
  const lp = await texto(p, '#ed-LP summary');
  conferir('peso estimado no cabeçalho (valor e faixa)', /~11 itens na prova \(9–15\)/.test(lp), lp);
  const crs = await texto(p, '#vista-mais .ed-item[data-k="LP 5.7"]');
  conferir('item com número e texto do edital', /^5\.7\s*Emprego do sinal indicativo de crase\./.test(crs), crs.slice(0, 80));
  const cit = await texto(p, '#ed-PD .ed-titulo-edital') + ' | ' + await texto(p, '#ed-GP .ed-titulo-edital');
  conferir('citação do 17.2.2 nos básicos e do cargo 3 nos específicos', /item 17\.2\.2/.test(cit.split('|')[0]) && /cargo 3/.test(cit.split('|')[1]), cit);
});

await passo('progresso: iniciados, firme, fraco e acerto de primeira', async () => {
  const tot = await texto(p, '#vista-mais .ed-total');
  conferir('X de 220 iniciados', tot.startsWith(iniciados + ' de 220'), tot + ' (esperado ' + iniciados + ')');
  const f = await p.getAttribute('#vista-mais .ed-item[data-k="LP 5.7"]', 'data-st'), fr = await p.getAttribute('#vista-mais .ed-item[data-k="LP 5.5"]', 'data-st');
  conferir('crase firme, concordância fraca', f === 'firme' && fr === 'fraco', f + ' / ' + fr);
  const c = await texto(p, '#vista-mais .ed-item[data-k="LP 5.7"] .ed-item-meta');
  conferir('vistas, acerto e acerto de primeira', new RegExp('26 de ' + pool('LP 5.7').size + ' vistas · 100% de acerto · 100% de primeira').test(c), c);
  const n = await texto(p, '#vista-mais .ed-item[data-k="LP 5.5"] .ed-item-meta');
  conferir('fraco com 0% de primeira', /6 de \d+ vistas · 0% de acerto · 0% de primeira/.test(n), n);
});

await passo('celular leve: só a disciplina de maior peso × falta aberta', async () => {
  const abertas = await p.$$eval('#vista-mais details.ed-d[open]', (ds) => ds.map((x) => x.dataset.disc));
  conferir('uma aberta', abertas.length === 1, abertas.join(','));
  conferir('com o selo de maior peso × falta', /maior peso × falta/.test(await texto(p, '#ed-' + abertas[0] + ' summary')));
  conferir('as seções de apoio recolhidas no fim (prova, espelhos, o que não priorizar)', (await p.locator('#vista-mais details.doc').count()) >= 3 && (await p.locator('#vista-mais details.doc[open]').count()) === 0);
});

await passo('filtros e busca', async () => {
  conferir('sem lacunas no banco, sem o filtro "Sem material"', !(await p.locator('#vista-mais [data-acao="ed-filtro"][data-v="sem"]').count()));
  await p.click('#vista-mais [data-acao="ed-filtro"][data-v="fracos"]');
  const fr = await p.$$eval('#vista-mais .ed-item', (xs) => xs.map((x) => x.dataset.k));
  conferir('fracos: concordância', fr.includes('LP 5.5') && !fr.includes('LP 5.7'), fr.join(','));
  await p.click('#vista-mais [data-acao="ed-filtro"][data-v="nao"]');
  const nao = await p.locator('#vista-mais .ed-item').count();
  conferir('não iniciados: o resto', nao === 220 - iniciados, String(nao));
  await p.click('#vista-mais [data-acao="ed-filtro"][data-v="todos"]');
  await p.fill('#busca-edital', 'crase');
  const bs = await p.$$eval('#vista-mais .ed-item', (xs) => xs.map((x) => x.dataset.k));
  conferir('busca acha o item', bs.join(',') === 'LP 5.7', bs.join(','));
  await p.fill('#busca-edital', '');
  const topo = (await p.locator('#vista-mais .ed-lacunas summary').count()) ? await texto(p, '#vista-mais .ed-lacunas summary') : '';
  conferir('no topo, nenhuma lacuna nem item com pouco material (o cartão some quando toda norma está na Lei seca)', !/sem material|menos de 5/.test(topo), topo);
});

await passo('marca manual de estudado conta como iniciado e fica no perfil', async () => {
  conferir('fora do filtro, a disciplina volta recolhida', !(await p.locator('#ed-EP details.ed-d[open]').count()));
  await p.click('#ed-EP summary');
  await p.click('#vista-mais .ed-item[data-k="EP 3.1"] [data-acao="ed-marca"][data-m="e"]');
  const m = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.marcasEdital);
  conferir('gravada no perfil com a data', m && /^\d{4}-\d\d-\d\d$/.test((m['EP 3.1'] || {}).e || ''), JSON.stringify(m));
  conferir('o total sobe um', (await texto(p, '#vista-mais .ed-total')).startsWith((iniciados + 1) + ' de 220'));
  conferir('o botão fica marcado', (await p.getAttribute('#vista-mais .ed-item[data-k="EP 3.1"] [data-m="e"]', 'aria-pressed')) === 'true');
  conferir('a disciplina continua aberta depois do redesenho', await p.locator('#ed-EP details.ed-d[open]').count() === 1);
});

await passo('ações do item: Treinar, Lei seca e Cards', async () => {
  await p.click('#vista-mais .ed-item[data-k="EP 3.2"] [data-acao="ed-treinar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const id = (await p.textContent('#sessao .item .item-num')).trim();
  conferir('a sessão traz questão do item (impedimento e suspeição)', pool('EP 3.2').has(id), id);
  await sairDaSessao(p);
  await abrirEdital(p);
  if (!(await p.locator('#ed-EP details.ed-d[open]').count())) await p.click('#ed-EP summary');
  await p.click('#vista-mais .ed-item[data-k="EP 3.2"] [data-acao="abrir-art"]');
  await p.waitForSelector('#vista-lei:not([hidden])');
  const lei = await texto(p, '#vista-lei');
  conferir('Lei seca no art. 18 da Lei 9.784', /Art\. 18/.test(lei) && /impedido/.test(lei), lei.slice(0, 120));
  await abrirEdital(p);
  if (!(await p.locator('#ed-PD details.ed-d[open]').count())) await p.click('#ed-PD summary');
  await p.click('#vista-mais .ed-item[data-k="PD 2.8"] [data-acao="ed-cards"]');
  await p.waitForSelector('#sessao:not([hidden])');
  conferir('Cards do item (Resolução 18)', /Cards · PD 2\.8/.test(await texto(p, '#sessao')));
  await sairDaSessao(p);
});

await passo('cards guiados pelo filtro do edital; a aba Cards segue livre', async () => {
  await p.click('.aba[data-vista="hoje"]');
  await abrirRoteiro(p);
  const r = await texto(p, '#folha .roteiro');
  conferir('o passo "Cards vencidos" não conta o card da Convenção 108+', /1 card vencido/.test(r) && !/2 cards vencidos/.test(r), (r.match(/Cards vencidos.{0,80}/) || [''])[0]);
});

todos.push(...erros);
await ctx.close();

await passo('tela larga: o resumo ao lado das lacunas e as disciplinas na largura toda', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 10, itens, largura: 1280, altura: 900 });
  await abrirEdital(p);
  const w = await p.$$eval('#vista-mais .ed-disc', (xs) => xs.map((x) => x.getBoundingClientRect().width));
  const r = await p.$eval('#vista-mais .ed-resumo', (x) => x.getBoundingClientRect().width);
  conferir('disciplina mais larga que o resumo', w.every((x) => x > r * 1.5), w[0] + ' vs ' + r);
  todos.push(...erros);
  await ctx.close();
});

await browser.close();
fim(todos);
