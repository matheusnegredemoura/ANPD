// Atraso grande vira recomeço (12/2026): com 7 ou mais dias do plano pendentes, Hoje mostra uma linha só ("Você ficou N
// dias fora...") com o botão de recomeçar, no lugar da lista de dias. Recomeçar zera o atraso (os dias pendentes de antes
// das três semanas ficam dispensados no próprio recomeço) e o Desfazer fica à vista; desfazer traz a linha de volta.
// Abaixo de 7 dias, o cartão com a lista curta continua em Explorar.
import { readFileSync } from 'node:fs';
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// O plano refeito pelo edital não herda o atraso de antes (cronograma.atrasoDesde): o relógio anda o bastante para os
// dias fora caírem todos no plano novo
const plano = JSON.parse(readFileSync(new URL('../../dados/cronograma.json', import.meta.url), 'utf8'));
const aFrente = (n) => Math.max(0, Math.round((Date.parse(plano.atrasoDesde || '2000-01-01') - Date.parse(iso(0))) / 86400000) + n);
const F = aFrente(31), F3 = aFrente(3);
const texto = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();

await passo('30 dias fora: uma linha de recomeço, sem lista', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, maisDia: true, diasAFrente: F, perfilExtra: { criado: iso(F - 31) } });
  const linha = await texto(p, '#vista-hoje .cartao.recomeco-grande');
  conferir('a linha diz quantos dias fora', /Você ficou 31 dias fora\./.test(linha), linha);
  conferir('o plano recomeça e o atrasado volta pela revisão', /O plano recomeça (hoje|amanhã); o que ficou para trás volta pela revisão e pelas cotas do edital\./.test(linha), linha);
  conferir('sem lista de dias nem chips de matérias', (await p.locator('#vista-hoje details[data-det="atraso"], #vista-hoje .chip-atraso, #vista-hoje .cartao.pendencias .pend').count()) === 0);
  conferir('a linha fica fora de Explorar, logo abaixo do destaque', await p.evaluate(() => { const h = document.querySelector('#vista-hoje .cartao.hero'), r = document.querySelector('#vista-hoje .recomeco-grande'), m = document.querySelector('#vista-hoje .mais-do-dia'); return !!(h && r && m) && (h.compareDocumentPosition(r) & 4) && (r.compareDocumentPosition(m) & 4); }));
  conferir('um cartão de atraso só', (await p.locator('#vista-hoje .cartao.pendencias').count()) === 1);
  // Ciclo 7: com o recomeço à vista, o roteiro não manda recuperar dia por dia
  await p.click('#vista-hoje [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  conferir('roteiro sem o passo de recuperar o atraso', (await p.locator('#folha .roteiro .passo', { hasText: 'Recuperar o atraso' }).count()) === 0);
  await p.click('#folha [data-acao="fechar-folha"]');
  await p.click('.recomeco-grande [data-acao="recomecar"]');
  await p.waitForTimeout(500);
  const rc = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.recomecos || []);
  conferir('o recomeço fica gravado', rc.length === 1 && rc[0].para >= iso(F), JSON.stringify(rc));
  conferir('a linha some: o atraso zerou', (await p.locator('#vista-hoje .recomeco-grande').count()) === 0);
  const feito = await texto(p, '#vista-hoje .cartao.recomeco-hoje');
  conferir('o recomeço de hoje fica à vista, com Desfazer', /Atraso do plano\s*0/.test(feito) && /Plano recomeçado em/.test(feito) && (await p.locator('#vista-hoje .recomeco-hoje [data-acao="recomeco-desfazer"]').count()) === 1, feito.slice(0, 200));
  await p.click('#vista-hoje .recomeco-hoje [data-acao="recomeco-desfazer"]');
  await p.waitForTimeout(500);
  conferir('desfazer traz a linha de volta', /Você ficou 31 dias fora/.test(await texto(p, '#vista-hoje .cartao.recomeco-grande')));
  conferir('e apaga o recomeço', (await p.evaluate(() => (JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.recomecos || []).length)) === 0);
  todos.push(...erros);
  await ctx.close();
});

await passo('poucos dias: a lista curta continua em Explorar', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, maisDia: true, diasAFrente: F3, perfilExtra: { criado: iso(F3 - 3) } });
  const n = await p.locator('#vista-hoje .cartao.pendencias').count();
  if (n) {
    const t = await texto(p, '#vista-hoje .cartao.pendencias');
    conferir('cartão com a lista, não a linha de recomeço', /Atraso do plano/.test(t) && !(await p.locator('#vista-hoje .recomeco-grande').count()), t.slice(0, 120));
    conferir('o cartão fica dentro de Explorar', await p.evaluate(() => { const m = document.querySelector('#vista-hoje .mais-do-dia'), c = document.querySelector('#vista-hoje .cartao.pendencias'); return !!(m && c) && !!(m.compareDocumentPosition(c) & 4); }));
  } else conferir('sem atraso nos últimos 3 dias (domingo ou revisão), sem linha de recomeço', !(await p.locator('#vista-hoje .recomeco-grande').count()));
  todos.push(...erros);
  await ctx.close();
});

await browser.close();
fim(todos);
