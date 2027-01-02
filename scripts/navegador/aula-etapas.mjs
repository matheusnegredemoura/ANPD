// Aula longa em etapas (src/js/11c-etapas-aula.js), no celular (390x844): quatro partes ou mais abrem uma parte por
// vez, com "Parte 2 de N", Continuar e Anterior; o que vem depois da aula espera a última parte; a posição é lembrada
// ao recarregar; a aula só conta como lida (subtema estudado, aula do dia, ponto lido) ao chegar ao fim, ou em "Ver a
// aula inteira". Aula curta (até três partes) abre inteira e marca ao abrir, como antes. Na trilha de redação, o
// documento-modelo e os itens respondidos na aula seguem funcionando ao andar pelas partes.
import { readFileSync } from 'node:fs';
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';

const trilhas = JSON.parse(readFileSync(new URL('../../dados/trilhas.json', import.meta.url), 'utf8')).trilhas;
const plano = JSON.parse(readFileSync(new URL('../../dados/cronograma.json', import.meta.url), 'utf8'));
const sts = trilhas.flatMap((t) => t.subtemas), nPartes = (st) => ((st.licao || {}).partes || []).length;
const simples = (st) => st.licao.partes.every((p) => !p.itens);
// Aula longa que é o subtema de um dia do plano (para a marca da aula do dia) e uma curta
const dia = plano.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias)).find((d) => d.modo === 'treino' && d.st && d.data > '2026-12-23' && sts.some((st) => st.id === d.st && nPartes(st) >= 5 && simples(st)));
const longa = sts.find((st) => st.id === dia.st), N = nPartes(longa);
const curta = sts.find((st) => nPartes(st) >= 1 && nPartes(st) <= 3 && !st.fora);
const oficio = sts.find((st) => st.id === 'ro-oficio');
const [y, m, dd] = dia.data.split('-').map(Number);

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
let ctx, p;
// Cada passo que confere as marcas de leitura começa num navegador limpo, no dia do plano da aula longa
async function novoNavegador() {
  if (ctx) await ctx.close();
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date(y, m - 1, dd, 10, 0) });
  p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
}
await novoNavegador();

const perfil = () => p.evaluate(() => (JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}').perfil) || {});
const lida = async (id) => { const pf = await perfil(); return { trilha: !!(pf.trilha || {})[id], dia: !!(pf.feitos || {})['aula:' + dia.data], ponto: !!(pf.leitura || {})['tm:' + id] }; };
async function abrirAula(id) {
  await p.click('.aba[data-vista="mais"]');
  await p.click('.menu-mais [data-sub="trilha"]');
  await p.locator('.lista-st [data-acao="subtema"][data-st="' + id + '"]').click();
  await p.locator('.linha-btns [data-acao="st-aula"][data-st="' + id + '"]').first().click();
  await p.waitForSelector('#aula-' + id + ' .licao');
  return p.locator('#aula-' + id);
}
const visiveis = (aula) => aula.locator('.licao > section.parte').evaluateAll((els) => els.filter((e) => e.offsetParent).length);
const altura = (aula) => aula.evaluate((el) => Math.round(el.getBoundingClientRect().height));

await passo('aula longa (' + longa.id + ', ' + N + ' partes): uma parte por vez', async () => {
  const aula = await abrirAula(longa.id);
  conferir('uma parte à vista, de ' + N, (await visiveis(aula)) === 1 && (await aula.locator('.licao > section.parte').count()) === N);
  conferir('indicador "Parte 1 de ' + N + '"', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 1 de ' + N);
  conferir('a ideia central abre a primeira parte', await aula.locator('.licao > .ideia').isVisible());
  conferir('sem "Anterior" na primeira; "Continuar" diz a próxima', !(await aula.locator('[data-acao="aula-parte"][data-d="-1"]').count()) && /parte 2 de/.test(await aula.locator('[data-acao="aula-parte"][data-d="1"]').textContent()));
  conferir('o fim da aula (Fixar com questões, Seguir) espera a última parte', !(await aula.locator('.fim-aula, .fim-etapa').first().isVisible()));
  conferir('abrir não marca a aula como lida', Object.values(await lida(longa.id)).every((v) => !v), JSON.stringify(await lida(longa.id)));
  const h1 = await altura(aula);
  await p.screenshot({ path: foto('aula-etapas-parte1.png') });
  await aula.locator('[data-acao="aula-parte"][data-d="1"]').click();
  conferir('Continuar: "Parte 2 de ' + N + '", uma parte à vista, sem a ideia central', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 2 de ' + N && (await visiveis(aula)) === 1 && !(await aula.locator('.licao > .ideia').isVisible()));
  const topo = await aula.locator('.etapas-topo').evaluate((el) => el.getBoundingClientRect().top);
  conferir('a parte nova começa no alto da tela', topo >= 0 && topo < 200, String(topo));
  conferir('sem estouro de largura', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: foto('aula-etapas-parte2.png') });
  await aula.locator('[data-acao="aula-inteira"]').click();
  const hTudo = await altura(aula);
  conferir('"Ver a aula inteira" mostra as ' + N + ' partes', (await visiveis(aula)) === N && /Aula inteira/.test(await aula.locator('.etapas-topo').textContent()));
  conferir('em etapas, o cartão da aula é bem mais curto que inteiro', h1 < hTudo * 0.6, h1 + ' de ' + hTudo);
  conferir('ver inteira conta como lida', Object.values(await lida(longa.id)).every(Boolean), JSON.stringify(await lida(longa.id)));
  await aula.locator('[data-acao="aula-em-partes"]').click();
  conferir('"Ler em partes" volta à parte 1', (await visiveis(aula)) === 1 && (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 1 de ' + N);
});

await passo('a posição é lembrada, e a leitura só é marcada no fim', async () => {
  await novoNavegador();
  let aula = await abrirAula(longa.id);
  await aula.locator('[data-acao="aula-parte"][data-d="1"]').click();
  await aula.locator('[data-acao="aula-parte"][data-d="1"]').click();
  conferir('na parte 3', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 3 de ' + N);
  await p.reload();
  await p.waitForSelector('.aba');
  aula = await abrirAula(longa.id);
  conferir('depois de recarregar, a aula abre na parte 3', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 3 de ' + N, await aula.locator('.etapas-ind').textContent());
  // Noutro aparelho chega só o que está na conta (o perfil): a aula abre na mesma parte, e a capa diz onde parou
  await p.evaluate(() => localStorage.removeItem('painel-anpd-aula'));
  await p.reload();
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="hoje"]');
  await p.waitForFunction(() => /O essencial de hoje/i.test(document.getElementById('vista-hoje').innerText), null, { timeout: 8000 });
  conferir('em Hoje, "Continuar a aula" com a parte em que parou', new RegExp('Continuar a aula[\\s\\S]*parte 3 de ' + N).test(await p.locator('#vista-hoje').innerText()), (await p.locator('#vista-hoje').innerText()).slice(0, 200));
  aula = await abrirAula(longa.id);
  conferir('com a posição só na conta, a aula abre na parte 3', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 3 de ' + N);
  conferir('no meio da aula, nada marcado', Object.values(await lida(longa.id)).every((v) => !v), JSON.stringify(await lida(longa.id)));
  await aula.locator('[data-acao="aula-parte"][data-d="-1"]').click();
  conferir('"Anterior" volta à parte 2', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 2 de ' + N);
  for (let k = 2; k < N; k++) await aula.locator('[data-acao="aula-parte"][data-d="1"]').click();
  conferir('na última parte: sem "Continuar", com o fim da aula à vista', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte ' + N + ' de ' + N && !(await aula.locator('[data-acao="aula-parte"][data-d="1"]').count()) && (await aula.locator('.fim-aula, .fim-etapa').first().isVisible()));
  await p.waitForFunction((id) => !!((JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.trilha || {})[id]), longa.id);
  conferir('chegar ao fim marca: subtema estudado, aula do dia e ponto lido', Object.values(await lida(longa.id)).every(Boolean), JSON.stringify(await lida(longa.id)));
  await p.screenshot({ path: foto('aula-etapas-fim.png') });
  await p.reload();
  await p.waitForSelector('.aba');
  aula = await abrirAula(longa.id);
  conferir('aula terminada recomeça da parte 1', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte 1 de ' + N);
});

await passo('aula curta (' + curta.id + ', ' + nPartes(curta) + ' partes) continua inteira e marca ao abrir', async () => {
  const aula = await abrirAula(curta.id);
  conferir('sem etapas: todas as partes à vista, sem indicador', !(await aula.locator('.licao.etapas, .etapas-topo, .etapas-nav').count()) && (await visiveis(aula)) === (await aula.locator('.licao > section.parte').count()));
  const pf = await perfil();
  conferir('abrir marca o subtema e o ponto', !!(pf.trilha || {})[curta.id] && !!(pf.leitura || {})['tm:' + curta.id], JSON.stringify(pf.trilha));
});

await passo('redação oficial em etapas: o modelo e os itens da aula funcionam ao andar', async () => {
  const aula = await abrirAula('ro-oficio');
  const n = await aula.locator('.licao > section.parte').count();
  conferir('ro-oficio em etapas', n >= 4 && (await visiveis(aula)) === 1, String(n));
  const ir = async (alvo) => { for (let k = 0; k < n && !(await alvo.first().isVisible()); k++) await aula.locator('[data-acao="aula-parte"][data-d="1"]').click(); };
  const marca = aula.locator('.modelo:not(.ache) .mod-linha.tem-nota').first();
  await ir(marca);
  await marca.click();
  conferir('o número do documento-modelo abre a regra', await p.locator('#' + (await marca.getAttribute('aria-controls'))).isVisible());
  const id = oficio.licao.partes.at(-1).itens[0], botoes = aula.locator('.item-aula[data-q="' + id + '"] [data-acao="aula-item"]');
  await ir(botoes);
  conferir('a parte dos itens é a última: o fim da aula aparece junto', (await aula.locator('.etapas-ind').textContent()).trim() === 'Parte ' + n + ' de ' + n);
  await botoes.first().click();
  await p.waitForSelector('.item-aula.respondido[data-q="' + id + '"] .veredito');
  await aula.locator('[data-acao="aula-parte"][data-d="-1"]').click();
  await aula.locator('[data-acao="aula-parte"][data-d="1"]').click();
  conferir('o item respondido continua com o comentário ao voltar à parte', await aula.locator('.item-aula.respondido[data-q="' + id + '"] .veredito').isVisible());
  conferir('a resposta foi gravada', !!(await p.evaluate((q) => (JSON.parse(localStorage.getItem('painel-anpd-v3')).itens || {})[q], id)));
  conferir('sem estouro de largura', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

await passo('na folha (aula aberta pelo roteiro ou pela sessão): etapas, e a aula de hoje só é marcada no fim', async () => {
  await novoNavegador();
  // O botão "Abrir aula da trilha" do roteiro (aula-folha com a marca do dia), acionado direto
  await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.acao = 'aula-folha'; b.dataset.st = id; b.dataset.marca = '1'; b.hidden = true; document.body.appendChild(b); b.click(); }, longa.id);
  const folha = p.locator('#folha:not([hidden])');
  await folha.locator('.licao.etapas').waitFor();
  const hoje = 'aula:' + dia.data;
  conferir('uma parte à vista; pontos-chave e armadilhas esperam o fim', (await visiveis(folha)) === 1 && !(await folha.locator('.armadilhas').isVisible()));
  conferir('abrir a folha não marca a aula de hoje', !((await perfil()).feitos || {})[hoje] && !(await lida(longa.id)).trilha);
  for (let k = 1; k < N; k++) await folha.locator('[data-acao="aula-parte"][data-d="1"]').click();
  conferir('no fim: pontos-chave e armadilhas à vista', await folha.locator('.armadilhas').isVisible());
  await p.waitForFunction((k) => !!((JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos || {})[k]), hoje);
  const l = await lida(longa.id);
  conferir('no fim: aula de hoje, subtema e ponto marcados', l.trilha && l.ponto, JSON.stringify(l));
  await p.screenshot({ path: foto('aula-etapas-folha-fim.png') });
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
