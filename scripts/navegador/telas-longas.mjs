// Ciclo 2 (12/2026): as telas longas de Mais encolhem no celular sem perder nada. Em Progresso, os subtemas num cartão
// só; em Plano, o status dos blocos recolhido com o placar no resumo; em Como o Cebraspe cobra, cada armadilha
// recolhida no título; tabelas de números curtos continuam tabela (não viram cartões)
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
  const arm = p.locator('#vista-mais details.arm-anpd');
  const n = await arm.count();
  conferir('todas recolhidas', n >= 10 && (await p.locator('#vista-mais details.arm-anpd[open]').count()) === 0, String(n));
  await arm.first().locator('summary').click();
  conferir('aberta, o treino aparece', await arm.first().locator('[data-acao="treinar-bloco"]').isVisible());
});

await ctx.close();
await b.close();
fim(erros);
