// Edital nº 1 – ANPD (cargo 3): o lembrete da inscrição em Hoje anda com as datas do Anexo I e some quando a pessoa
// marca a inscrição e a taxa; o Raio-X mostra a estimativa de itens por disciplina com a faixa e, a um toque, como
// chegamos a ela; o simulado da prova inteira não traz itens de blocos fora do conteúdo do cargo 3; a discursiva
// segue o formato do edital (redação e situação-problema de 20 linhas).
import { readFileSync } from 'node:fs';
import { abrirNavegador, placar, sairDaSessao } from './comum.mjs';
import { abrirSemeado, banco } from './semente.mjs';

const plano = JSON.parse(readFileSync(new URL('../../dados/cronograma.json', import.meta.url), 'utf8'));
const ins = plano.inscricoes;
const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
const hojeLocal = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const ate = (iso) => Math.round((Date.parse(iso) - hojeLocal()) / 864e5);
const texto = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
const FORA = ['ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460'];

await passo('inscrições abertas: lembrete, "Já me inscrevi" e depois a taxa', async () => {
  const n = Math.max(0, ate(ins.inicio) + 3);
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, diasAFrente: n });
  const t = await texto(p, '#vista-hoje .lembrete-inscricao');
  conferir('lembrete das inscrições abertas, com o link do Cebraspe', /Inscrições abertas até 25\/0?1/.test(t) && (await p.getAttribute('#vista-hoje .lembrete-inscricao a', 'href')) === ins.link, t);
  conferir('o lembrete vem logo abaixo do destaque (e do aviso de dados locais, se houver)', await p.evaluate(() => { const h = document.querySelector('#vista-hoje .cartao.hero'), l = document.querySelector('#vista-hoje .lembrete-inscricao'); if (!h || !l) return false; let e = h.nextElementSibling; while (e && e !== l && e.classList.contains('aviso-local')) e = e.nextElementSibling; return e === l; }));
  await p.click('#vista-hoje [data-acao="inscricao"][data-st="feita"]');
  const t2 = await texto(p, '#vista-hoje .lembrete-inscricao');
  conferir('depois da inscrição, o lembrete passa à taxa', /Falta pagar a taxa/.test(t2) && /19\/0?2/.test(t2), t2);
  await p.click('#vista-hoje [data-acao="inscricao"][data-st="paga"]');
  conferir('taxa paga: o lembrete some', (await p.locator('#vista-hoje .lembrete-inscricao').count()) === 0);
  conferir('a escolha fica no perfil', (await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.inscricao)) === 'paga');
  todos.push(...erros);
  await ctx.close();
});

await passo('depois do prazo, sem inscrição marcada: sem lembrete', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, diasAFrente: Math.max(0, ate(ins.taxa) + 1) });
  conferir('sem lembrete depois do prazo da taxa', (await p.locator('#vista-hoje .lembrete-inscricao').count()) === 0);
  todos.push(...erros);
  await ctx.close();
});

await passo('Raio-X: estimativa por disciplina, faixa e como chegamos a ela', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9 });
  await p.click('.aba[data-vista="mais"]');
  await p.click('#vista-mais [data-acao="mais"][data-sub="raiox"]');
  const c = '#vista-mais #estimativa-itens';
  const t = await texto(p, c);
  conferir('tabela com valor adotado e faixa', /Gestão pública\s*20\s*14–28/.test(t) && /Língua Portuguesa\s*11\s*9–15/.test(t), t.slice(0, 300));
  await p.click(c + ' details.doc > summary');
  conferir('o método vem recolhido', !(await p.locator(c + ' details[data-det="como-estimativa"]').evaluate((d) => d.open)));
  await p.click(c + ' details[data-det="como-estimativa"] > summary');
  const m = await texto(p, c + ' details[data-det="como-estimativa"]');
  conferir('um toque abre o método, a sensibilidade e a evidência fraca', /Anatel 2024/.test(m) && /Muda o plano\?/.test(m) && /Evidência fraca/.test(m), m.slice(0, 200));
  const prova = await texto(p, '#vista-mais .cartao:has(h2:text-is("A prova do cargo 3"))');
  conferir('a prova pelo edital, com a citação dos itens', /8\.11\.4/.test(prova) && /item 9/.test(prova) && /3 × discursiva/.test(prova), prova.slice(0, 200));
  todos.push(...erros);
  await ctx.close();
});

await passo('simulado da prova inteira sem blocos fora do edital', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9 });
  await p.click('.aba[data-vista="questoes"]');
  await p.click('[data-acao="set-modo"][data-modo="simulado"]');
  await p.click('[data-acao="set-prova"][data-prova="prova"]');
  await p.click('[data-acao="set-n"][data-n="30"]');
  await p.click('[data-acao="comecar"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  // Lê os itens pela tela (o número de cada item) e acha o bloco no banco
  const { QI } = banco(), blocos = new Set();
  for (let i = 0; i < 30; i++) {
    const id = (await p.textContent('#sessao .item-num')).trim();
    if (QI.get(id)) blocos.add(QI.get(id).b);
    if (i === 29 || !(await p.locator('#sessao [data-acao="proximo"]').count())) break;
    await p.click('#sessao [data-acao="proximo"]');
  }
  conferir('nenhum bloco fora do edital', ![...blocos].some((b) => FORA.includes(b)), [...blocos].join(','));
  await sairDaSessao(p);
  todos.push(...erros);
  await ctx.close();
});

await passo('discursiva no formato do edital: redação e situação-problema de 20 linhas', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9 });
  await p.click('.aba[data-vista="mais"]');
  await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
  await p.click('.menu-mais [data-sub="discursiva"]');
  await p.waitForTimeout(200);
  if (await p.locator('[data-acao="disc-voltar"]').count()) await p.click('[data-acao="disc-voltar"]');
  const grupos = await p.$$eval('#vista-mais .grupo-disc', (gs) => gs.map((g) => ({ t: g.querySelector('.rotulo-secao').textContent, selos: [...g.querySelectorAll('.selo')].map((s) => s.textContent) })));
  conferir('a redação vem primeiro, depois a situação-problema, depois os outros formatos', grupos.length === 3 && /Redação/.test(grupos[0].t) && /Situação-problema/.test(grupos[1].t) && /Outros formatos/.test(grupos[2].t), grupos.map((g) => g.t).join(' | '));
  conferir('as duas partes do edital só têm temas de 20 linhas e 20 pontos', grupos.slice(0, 2).every((g) => g.selos.length >= 5 && g.selos.every((s) => s === '20 linhas · 20 pts')), JSON.stringify(grupos.slice(0, 2).map((g) => g.selos)));
  const cartaoPlano = await texto(p, '#vista-mais .cartao:has(h2:text-is("Discursiva no plano"))');
  conferir('o cartão do plano explica as duas partes', /redação sobre os conhecimentos básicos/.test(cartaoPlano) && /situação-problema do cargo 3/.test(cartaoPlano), cartaoPlano.slice(0, 200));
  await p.locator('#vista-mais .grupo-disc').nth(1).locator('[data-acao="disc-abrir"]').first().click();
  const tema = await texto(p, '#vista-mais .cartao:has(.rotulo)');
  conferir('o tema abre com o limite e a nota do edital', /até 20 linhas · 20 pontos/.test(tema) && /Situação hipotética|situação hipotética/.test(tema), tema.slice(0, 200));
  // As discursivas do plano refeito (texto inteiro em disc, só o esqueleto em esq) são todas desses temas
  const temasEdital = new Set(JSON.parse(readFileSync(new URL('../../dados/discursivas.json', import.meta.url), 'utf8')).temas.filter((t) => t.parte).map((t) => t.id));
  const dias = plano.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).filter((d) => (d.disc || d.esq) && d.data >= plano.replanejado);
  conferir('as discursivas do plano refeito são da redação ou da situação-problema', dias.length > 40 && dias.every((d) => temasEdital.has(d.disc || d.esq)) && dias.filter((d) => d.disc).length >= 30, String(dias.length));
  todos.push(...erros);
  await ctx.close();
});

await browser.close();
fim(todos);
