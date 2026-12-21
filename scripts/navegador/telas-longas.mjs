// Ciclo 2 (12/2026): as telas longas de Mais encolhem no celular sem perder nada. Em Progresso, os subtemas num cartão
// só; em Plano, o status dos blocos recolhido com o placar no resumo; em Como o Cebraspe cobra, cada armadilha
// recolhida no título; tabelas de números curtos continuam tabela (não viram cartões). Ciclo 3: as telas de leitura
// longa viram índice de seções, e o destaque de Hoje mostra a constância da semana
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros } from './comum.mjs';

const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
const abrir = async (sub) => {
  await p.click('.aba[data-vista="mais"]');
  await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
  await p.click('#vista-mais .menu-mais [data-acao="mais"][data-sub="' + sub + '"]');
  await p.waitForTimeout(300);
};

await passo('Progresso: subtemas num cartão só', async () => {
  await abrir('progresso');
  conferir('um cartão com as trilhas recolhidas', (await p.locator('#vista-mais .subtemas-prog').count()) === 1 && (await p.locator('#vista-mais .subtemas-prog details.det-lista').count()) >= 5);
  // Ciclo 5: três grupos na ordem do que decide o estudo; a prontidão abre o primeiro, os domínios ficam no segundo
  const ordem = await p.evaluate(() => [...document.querySelectorAll('#vista-mais .grupo-tit, #vista-mais .cartao > .secao-cab h2, #vista-mais .cartao > h2')].map((h) => h.textContent.trim()));
  const pos = (t) => ordem.indexOf(t);
  conferir('grupos na ordem', pos('A sua nota') >= 0 && pos('A sua nota') < pos('Onde você perde pontos') && pos('Onde você perde pontos') < pos('Como você estuda'), ordem.join(' | '));
  conferir('prontidão no primeiro grupo, domínio no segundo, tempo no terceiro', pos('A sua nota') < pos('Prontidão para a prova') && pos('Prontidão para a prova') < pos('Onde você perde pontos') && pos('Onde você perde pontos') < pos('Domínio por bloco') && pos('Domínio por bloco') < pos('Como você estuda') && pos('Como você estuda') < pos('Tempo de estudo'), ordem.join(' | '));
});

await passo('Plano: status dos blocos recolhido, com o placar no resumo', async () => {
  await abrir('plano');
  const det = p.locator('#vista-mais details[data-det="status-blocos"]');
  conferir('recolhido', (await det.count()) === 1 && !(await det.evaluate((d) => d.open)));
  conferir('placar no resumo', /\d+ concluídos · \d+ em andamento · \d+ no total/.test(await det.locator('summary').textContent()));
  await det.locator('summary').click();
  conferir('aberto, os botões de status continuam', (await det.locator('[data-acao="status"]').count()) > 10);
  conferir('a tabela de peso fica tabela', (await p.locator('#vista-mais table.tabela:not(.fichas)').count()) >= 1);
});

await passo('Cebraspe: armadilhas recolhidas no título, com o treino dentro', async () => {
  await abrir('cebraspe');
  // A seção das armadilhas também vem recolhida (ciclo 3): abre pelo título
  await p.locator('#cb-armadilhas-anpd details.doc > summary').click();
  const arm = p.locator('#vista-mais details.arm-anpd');
  const n = await arm.count();
  conferir('todas recolhidas', n >= 10 && (await p.locator('#vista-mais details.arm-anpd[open]').count()) === 0, String(n));
  await arm.first().locator('summary').click();
  conferir('aberta, o treino aparece', await arm.first().locator('[data-acao="treinar-bloco"]').isVisible());
});

await passo('Método, Edital, Raio-X e Cebraspe: seções recolhidas no título; o atalho abre e rola', async () => {
  for (const sub of ['metodo', 'edital', 'raiox', 'cebraspe']) {
    await abrir(sub);
    const n = await p.locator('#vista-mais details.doc').count(), abertas = await p.locator('#vista-mais details.doc[open]').count();
    // No Cebraspe, a seção das armadilhas foi aberta no passo anterior e continua aberta (a escolha dura a visita)
    conferir(sub + ': seções recolhidas', n >= 3 && abertas === (sub === 'cebraspe' ? 1 : 0), n + ' seções, ' + abertas + ' abertas');
    conferir(sub + ': ação de estudo à vista', await p.locator('#vista-mais .daqui-para .btn').first().isVisible());
  }
  const antes = await p.locator('#vista-mais details.doc[open]').count();
  await p.locator('#vista-mais .cb-nav [data-acao="rolar"]').first().click();
  await p.waitForTimeout(300);
  conferir('o atalho abre a seção', (await p.locator('#vista-mais details.doc[open]').count()) === antes + 1);
});

await passo('Hoje: a constância da semana no destaque', async () => {
  await p.click('.aba[data-vista="hoje"]');
  conferir('sete dias, hoje marcado', (await p.locator('.cartao.hero .semana-pontos .sp').count()) === 7 && (await p.locator('.cartao.hero .semana-pontos .sp.hoje').count()) === 1);
  conferir('o texto diz quantos dias', /\d+ de \d+ dias?/.test(await p.textContent('.cartao.hero .semana-pontos .sp-txt')));
});

await ctx.close();
await b.close();
fim(erros);
