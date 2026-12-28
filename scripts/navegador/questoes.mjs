// Aba Questões (12/2026): escolhas prontas em cartões (as vazias não aparecem), "Personalizar" recolhido por padrão com o
// resumo do que está escolhido, blocos agrupados por disciplina (grupo recolhível, aberto/fechado lembrado neste
// aparelho) e o botão Começar fixo acima das abas, que diz o que vai começar e não cobre nada no fim da página.
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
await diaDeEstudo(ctx); // no domingo, o cartão é o do simulado do plano (simulado-domingo.mjs)
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
// Sem script de início que grave no armazenamento (no file:// ele às vezes zera o armazenamento na recarga; ver comum.mjs):
// abre a aba e recolhe o Personalizar como a pessoa faria, o que também fica gravado
await p.click('.aba[data-vista="questoes"]');
await p.waitForSelector('#vista-questoes .escolhas');
if (await p.locator('[data-acao="set-modo"]').count()) await p.click('[data-acao="personalizar"]');
await p.waitForSelector('[data-acao="set-modo"]', { state: 'detached' });

await passo('fechada: escolhas prontas no topo, Personalizar recolhido com o resumo', async () => {
  const tits = await p.locator('#vista-questoes .escolha .escolha-txt b').allTextContents();
  conferir('o simulado de 30 itens está entre as escolhas', tits.includes('Simulado'), tits.join(' | '));
  conferir('a prova inteira fica a um toque', (await p.locator('#vista-questoes .escolhas [data-acao="simulado-oficial-120"]').count()) === 1);
  conferir('sem histórico, não há "Minhas erradas" vazia nem "· 0"', !tits.includes('Minhas erradas') && !/· 0\b/.test(await p.textContent('#vista-questoes .escolhas')), tits.join(' | '));
  conferir('a busca continua no topo, antes das escolhas', await p.evaluate(() => { const b = document.getElementById('busca-questoes'), e = document.querySelector('.escolhas'); return !!(b && e && (b.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
  const resumo = (await p.textContent('.pers-resumo')).trim();
  conferir('resumo do que está escolhido', /^Treino · 20 itens · todos os formatos · vencidas e inéditas · \d+ blocos?$/.test(resumo), resumo);
  conferir('recolhido: sem opções nem botão Começar', (await p.locator('[data-acao="set-modo"], [data-acao="comecar"]').count()) === 0);
  conferir('itens reais no fim', await p.evaluate(() => { const r = document.querySelector('.cartao.reais'), s = document.querySelector('.personalizar'); return !!(r && s && (s.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)); }));
});

await passo('Personalizar aberto: opções, grupos por disciplina e Começar fixo que diz o que começa', async () => {
  await p.click('[data-acao="personalizar"]');
  await p.waitForSelector('[data-acao="set-modo"]');
  const btn = (await p.textContent('.comecar-fixo')).trim();
  conferir('Começar diz o que vai começar', btn === 'Começar · 20 itens de treino', btn);
  conferir('enxuto: modo e quantidade à vista, o resto em "Mais opções"', (await p.locator('.personalizar > .campo [data-acao="set-modo"]').count()) === 3 && (await p.locator('.personalizar > .campo [data-acao="set-n"]').count()) >= 3 && (await p.locator('details.mais-opcoes [data-acao="set-banca"]').count()) >= 3 && (await p.locator('details.mais-opcoes [data-acao="preset"]').count()) === 4);
  const grupos = await p.locator('#vista-questoes details.grupo-q').count();
  conferir('blocos agrupados por disciplina, recolhidos', grupos >= 5 && (await p.locator('#vista-questoes details.grupo-q[open]').count()) === 0, String(grupos));
  conferir('presets mantidos', (await p.locator('[data-acao="preset"]').count()) === 4);
  const fixo = await p.locator('.comecar-fixo').boundingBox(), abas = await p.locator('#abas').boundingBox();
  conferir('fixo acima da barra de abas', fixo.y + fixo.height <= abas.y, JSON.stringify([fixo, abas]));
  await p.click('[data-acao="set-n"][data-n="30"]');
  conferir('o rótulo acompanha a escolha', (await p.textContent('.comecar-fixo')).trim() === 'Começar · 30 itens de treino');
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(200);
  const ultimo = await p.locator('#vista-questoes .cartao.reais .linha-btns').boundingBox(), f2 = await p.locator('.comecar-fixo').boundingBox();
  conferir('no fim da página, nada fica por baixo do Começar', ultimo.y + ultimo.height <= f2.y, JSON.stringify([ultimo, f2]));
});

await passo('um grupo aberto continua aberto ao marcar um bloco e depois de recarregar', async () => {
  await p.locator('#vista-questoes details.grupo-q').first().locator('summary').click();
  const disc = await p.locator('#vista-questoes details.grupo-q').first().getAttribute('data-disc');
  const cb = p.locator('#vista-questoes details.grupo-q[data-disc="' + disc + '"] input[data-acao="toggle-bloco"]').first();
  await cb.click();
  await p.waitForTimeout(200);
  conferir('aberto depois de marcar', (await p.locator('#vista-questoes details.grupo-q[data-disc="' + disc + '"][open]').count()) === 1);
  const info = (await p.textContent('#vista-questoes details.grupo-q[data-disc="' + disc + '"] .g-txt')).replace(/\s+/g, ' ');
  conferir('o grupo diz quantos estão marcados e quanto pesa na prova', /% da prova|peso/.test(info) && /marcados|blocos?/.test(info), info);
  await p.reload();
  await p.waitForSelector('#vista-questoes .escolhas');
  conferir('Personalizar e o grupo continuam abertos depois de recarregar', (await p.locator('[data-acao="set-modo"]').count()) === 3 && (await p.locator('#vista-questoes details.grupo-q[data-disc="' + disc + '"][open]').count()) === 1);
});

await passo('Começar abre a sessão; recolher esconde o botão', async () => {
  await p.click('.comecar-fixo');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('30 itens', /de 30\b/.test(cab), cab);
  await p.click('[data-acao="sair-sessao"]');
  await p.waitForTimeout(200);
  await p.click('[data-acao="personalizar"]');
  conferir('recolhido de novo, sem botão', (await p.locator('.comecar-fixo').count()) === 0);
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
