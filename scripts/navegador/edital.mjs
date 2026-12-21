// Edital e prova em Ajustes: o padrão é o edital do cargo 3 com a estimativa de itens por disciplina; um edital salvo
// antes do oficial (sem versão) só mantém a data. Itens, pesos e cortes informados trocam a estimativa; a contagem, o
// simulado da prova inteira e a régua seguem o que foi informado. Perto da prova, nenhuma revisão vence depois dela. O ciclo semanal
// do mentor vai para as horas reais de estudo.
import { APP, abrirNavegador, placar, vigiarErros, abrirRoteiro } from './comum.mjs';
import { montarDados } from '../build.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const gab = new Map(montarDados().questoes.map((q) => [q.id, q.g]));
const hojeNum = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const isoMais = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
// Dez dias de estudo nas duas últimas semanas, 1 h cada (5 h por semana)
await ctx.addInitScript(() => {
  if (sessionStorage.getItem('semeado')) return;
  sessionStorage.setItem('semeado', '1');
  const iso = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dias = {};
  for (let n = 1; n <= 10; n++) dias[iso(n)] = { r: 60, t: { q: 3600 } };
  // Edital da época da projeção (Anatel 2024), salvo sem versão: só a data deve valer
  const edital = { basica: { linguas: 21, direito: 19, regulacao: 10 }, especifica: { regulacao: 4, lgpd: 36, eca: 8, seginfo: 8, gestao: 6, contabil: 2, comparado: 3, economia: 3 }, pesoB: 1, pesoE: 1, cortes: { p1: 10, p2: 21, total: 36 }, prova: '2027-04-18' };
  const perfil = { xp: 0, meta: 30, novosCards: 5, intercaladas: 20, melhorSeq: 0, dias, conq: {}, recordes: { combo: 0, relampago: 0 }, status: {}, feitos: {}, lidos: {}, saidos: 0, criado: iso(20), edital };
  localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens: {}, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
});
const p = await ctx.newPage();
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('#vista-hoje .cartao.hero');

await passo('edital antigo salvo: vale a estimativa do cargo 3 e a data', async () => {
  const t = (await p.textContent('#vista-hoje')).replace(/\s+/g, ' ');
  conferir('contagem até a prova do edital', /dias até a prova, 18\/04\/2027/.test(t), t.match(/dias até a prova[^.]*/)?.[0]);
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="ajustes"]');
  await p.waitForSelector('#cartao-edital');
  conferir('tabela com a estimativa (11 de português), não a projeção antiga (21)', (await p.inputValue('.ed-n[data-parte="b"][data-d="linguas"]')) === '11');
  conferir('gestão só nos específicos, com 39', (await p.inputValue('.ed-n[data-parte="e"][data-d="gestao"]')) === '39' && (await p.inputValue('.ed-n[data-parte="b"][data-d="gestao"]')) === '');
  if (await p.locator('[data-acao="mais-voltar"]').count()) await p.click('[data-acao="mais-voltar"]');
});

await passo('ciclo do mentor nas horas reais', async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="metodo"]');
  const t = (await p.textContent('#vista-mais')).replace(/\s+/g, ' ');
  conferir('soma do ciclo = 5h', /Ciclo semanal \(Etapa 2\) ?Soma = 5h00/.test(t), t.match(/Ciclo semanal[^.]{0,80}/)?.[0]);
  conferir('explica a média das duas semanas', /5h00 por semana na média das duas últimas semanas/.test(t));
});

await passo('edital salvo: contagem, simulado e régua seguem o edital', async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="ajustes"]');
  await p.waitForSelector('#cartao-edital');
  await p.fill('#ed-prova', isoMais(6));
  await p.fill('#ed-c1', '5');
  await p.fill('#ed-c2', '12');
  await p.fill('#ed-ct', '25');
  await p.fill('.ed-n[data-parte="b"][data-d="linguas"]', '30');
  await p.click('[data-acao="edital-salvar"]');
  const msg = await p.textContent('#ed-msg');
  conferir('salvo com a nova soma', /Edital salvo: prova de 139 itens e 139 pontos/.test(msg), msg);
  const ed = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.edital);
  conferir('gravado no perfil', ed && ed.v === 2 && ed.basica.linguas === 30 && ed.basica.direito === 13 && ed.especifica.direito === 8 && ed.cortes.p2 === 12 && ed.prova === isoMais(6), JSON.stringify(ed));
  await p.click('.aba[data-vista="hoje"]');
  const h = (await p.textContent('#vista-hoje')).replace(/\s+/g, ' ');
  conferir('contagem com a data do edital', /6 ?dias até a prova, \d\d\/\d\d\/\d{4}\./.test(h), h.match(/.{4}dias até a prova[^.]*/)?.[0]);
  await p.click('[data-acao="abrir-modo"][data-modo="simulado"]');
  const s = (await p.textContent('#vista-questoes')).replace(/\s+/g, ' ');
  conferir('simulado da prova inteira com 139 itens e a régua nova', /139 itens · 4h03/.test(s) && /nota mínima de 5 nos básicos, 12 nos específicos e 25 no conjunto/.test(s), s.match(/Simulado no formato.{0,300}/)?.[0]);
});

await passo('revisão não vence depois da prova', async () => {
  await p.click('.aba[data-vista="questoes"]');
  await p.click('#vista-questoes [data-acao="set-modo"][data-modo="treino"]');
  await p.click('#vista-questoes [data-acao="comecar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const id = (await p.textContent('.item .item-num')).trim();
  if (await p.locator('button.alt').count()) await p.click('button.alt[data-r="' + gab.get(id) + '"]');
  else await p.click('.bolha.' + gab.get(id).toLowerCase());
  await p.waitForTimeout(300);
  const r = await p.evaluate((id) => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens[id], id);
  conferir('acerto de primeira (nível 3, 7 dias) vence 2 dias antes da prova (4 dias)', r && r[0] === 3 && r[1] - hojeNum() === 4, JSON.stringify(r));
  await p.click('[data-acao="sair-sessao"]');
  if (await p.locator('[data-acao="confirmar-saida"]').count()) await p.click('[data-acao="confirmar-saida"]');
});

await passo('voltar à estimativa', async () => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="ajustes"]');
  await p.click('[data-acao="edital-padrao"]');
  const ed = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.edital);
  conferir('edital apagado com null', ed === null, JSON.stringify(ed));
  conferir('tabela volta a 11 itens de português', (await p.inputValue('.ed-n[data-parte="b"][data-d="linguas"]')) === '11');
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await ctx.close();
await browser.close();
fim();
