// Padrão detectado: item errado três vezes ou mais pede o artigo, e não mais uma volta. O cartão de Hoje aponta o
// ponto (artigo) com mais erros; o item crônico sai da revisão até a leitura e volta depois dela; errar pela terceira
// vez avisa na própria resposta; a folha lista todos os pontos com o estado de cada um. Depois da leitura contam só as
// respostas novas: 80% de acerto em 4 ou mais resolve, 3 erros pedem outra leitura, e o título mostra esses números.
import { abrirNavegador, placar, abrirRoteiro } from './comum.mjs';
import { abrirSemeado, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();

// Itens sem gêmeo (nenhum outro item cobra a mesma referência), para a sessão mostrar o próprio item
const A = 'rv-o16', B = 'rv-o23'; // LGPD, art. 2º: A crônico (3 erros), B com 2
const F = 'lgpd2-3-02'; // LGPD, art. 3º: 2 erros; o terceiro o torna crônico
const D = 'lgpd2-6-01', E = 'lgpd2-6-02'; // LGPD, art. 6º: dois itens errados uma vez, fora da revisão de hoje
const itens = {
  [A]: [0, 0, 1, 3, -1, 0, 0, 0], [B]: [0, 0, 0, 2, -1, 0, 0, 0], [F]: [0, 0, 0, 2, -1, 0, 0, 0],
  [D]: [1, 3, 1, 1, -2, 0, 0, 0], [E]: [1, 3, 1, 1, -2, 0, 0, 0],
};
const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens, maisDia: true });
const lerItens = () => p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).itens);
const folhaPontos = async () => {
  await p.click('.cartao.padrao [data-acao="pontos-folha"]');
  await p.waitForSelector('#folha:not([hidden]) .lista-pontos');
  const li = await p.locator('#folha .lista-pontos li').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  await p.click('#folha [data-acao="fechar-folha"]');
  return li;
};
// Revisão do dia: responde tudo (F errado, o resto certo) e devolve os itens que apareceram e as notas de padrão
async function revisar(errar) {
  await abrirRoteiro(p);
  await p.click('#folha [data-acao="iniciar-revisao"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const n = Number(/de (\d+)/.exec(await p.textContent('#sessao .sessao-topo .tit span'))[1]), vistos = [], notas = {};
  for (let i = 0; i < n; i++) {
    const id = (await p.textContent('#sessao .item-num')).trim();
    await responderItem(p, !errar.has(id));
    vistos.push(id);
    notas[id] = ((await p.locator('#sessao .nota-padrao').textContent().catch(() => '')) || '').replace(/\s+/g, ' ');
    await p.click('#sessao [data-acao="proximo"]');
  }
  await p.waitForSelector('#sessao [data-acao="fechar-sessao"]');
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  return { vistos, notas };
}

await passo('o cartão aponta o artigo com mais erros', async () => {
  const t = (await p.textContent('.cartao.padrao')).replace(/\s+/g, ' ');
  conferir('título com artigo, erros e itens', /Padrão detectado/.test(t) && /Art\. 2º da LGPD: 5 erros em 2 itens/.test(t), t.slice(0, 160));
  conferir('pede leitura antes de repetir', /Repetir não está resolvendo: leia antes de refazer\./.test(t), t);
  // Ciclo 7: quando a dose do destaque abre com este mesmo artigo, o cartão diz isso em vez de repetir o botão de leitura
  const naDose = /dose (da manhã|de hoje) começa por este artigo/.test(t);
  conferir('leitura a um toque (botão, ou a dose que começa por ele) e link para os 2 pontos', (naDose ? (await p.locator('.cartao.padrao [data-acao="ponto-ler"]').count()) === 0 : (await p.locator('.cartao.padrao [data-acao="ponto-ler"]').count()) === 1 && /Ler o artigo · 2 min/.test(t)) && /Ver os 2 pontos/.test(t), t);
  const ordem = await p.locator('#vista-hoje > *').evaluateAll((els) => els.map((e) => e.className));
  conferir('o padrão vem antes de Mais do dia', ordem.findIndex((c) => /padrao/.test(c)) < ordem.findIndex((c) => /mais-do-dia/.test(c)), ordem.join(' | '));
});

await passo('a folha lista os pontos por número de erros, com o estado', async () => {
  const li = await folhaPontos();
  conferir('dois pontos', li.length === 2, li.join(' / '));
  conferir('art. 2º primeiro, depois art. 6º, os dois para ler', /Art\. 2º/.test(li[0]) && /5 erros/.test(li[0]) && /Art\. 6º/.test(li[1]) && li.every((x) => /Ler/.test(x)), li.join(' / '));
});

await passo('o item crônico fica fora da revisão; o terceiro erro avisa na resposta', async () => {
  const { vistos, notas } = await revisar(new Set([F]));
  conferir('o crônico (A) não entra na revisão', !vistos.includes(A), vistos.join(','));
  conferir('B e F entram', vistos.includes(B) && vistos.includes(F), vistos.join(','));
  conferir('o terceiro erro de F avisa que ele sai da revisão até a leitura', /3 erros neste item/.test(notas[F]) && /sai da revisão até você ler o art\. 3º/.test(notas[F]), notas[F]);
  conferir('acerto de B não traz aviso', !notas[B]);
});

// Refaz o ponto pela folha (Refazer), respondendo certo ou errado conforme a lista
async function refazer(k, certos) {
  await p.click('.cartao.padrao [data-acao="pontos-folha"]');
  await p.waitForSelector('#folha:not([hidden]) .lista-pontos');
  await p.locator('#folha .lista-pontos li', { hasText: k }).locator('[data-acao="ponto-refazer"]').click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const n = Number(/de (\d+)/.exec(await p.textContent('#sessao .sessao-topo .tit span'))[1]);
  for (let i = 0; i < n; i++) { await responderItem(p, certos[i % certos.length]); await p.click('#sessao [data-acao="proximo"]'); }
  await p.waitForSelector('#sessao [data-acao="fechar-sessao"]');
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  return n;
}
const doArt2 = (li) => li.find((x) => /Art\. 2º/.test(x)) || '';

await passo('ler o artigo devolve o crônico à revisão; depois dela, só as respostas novas contam', async () => {
  // Com a dose começando por este artigo, o cartão não repete o botão: a leitura sai da lista de pontos
  if (await p.locator('.cartao.padrao [data-acao="ponto-ler"]').count()) await p.click('.cartao.padrao [data-acao="ponto-ler"]');
  else {
    await p.click('.cartao.padrao [data-acao="pontos-folha"]');
    await p.waitForSelector('#folha:not([hidden]) .lista-pontos');
    await p.locator('#folha .lista-pontos li', { hasText: 'Art. 2º' }).locator('[data-acao="ponto-ler"]').click();
  }
  await p.waitForSelector('#folha:not([hidden]) .texto-lei');
  conferir('a folha traz o artigo e o botão de refazer', /Li\. Refazer os 2 itens/.test(await p.textContent('#folha')));
  // Lei seca com dois sinais: onde você erra (sublinhado, sem fundo) e palavra-chave; a legenda cabe numa linha
  const lei = await p.evaluate(() => {
    const erro = document.querySelector('#folha .texto-lei .g-erro'), leg = document.querySelector('#folha .legenda-fixa');
    const cs = erro && getComputedStyle(erro);
    return { erro: !!erro, fundo: cs && cs.backgroundColor, sub: cs && cs.textDecorationLine, leg: leg && leg.textContent, linha: leg && leg.scrollWidth <= leg.clientWidth + 1 && leg.getBoundingClientRect().height < 30 };
  });
  conferir('erro sublinhado sem fundo e legenda de dois sinais numa linha', lei.erro && /rgba\(0, 0, 0, 0\)|transparent/.test(lei.fundo) && /underline/.test(lei.sub) && /onde você erra.*palavra-chave/.test(lei.leg) && lei.linha, JSON.stringify(lei));
  await p.click('#folha [data-acao="fechar-folha"]');
  const li = await folhaPontos();
  conferir('art. 2º passa a Refazer, sem os erros antigos no título, e o art. 3º entra para ler', li.length === 3 && /Art\. 2º.*lido, falta refazer.*Refazer/.test(doArt2(li)) && li.some((x) => /Art\. 3º.*Ler/.test(x)), li.join(' / '));
  const { vistos } = await revisar(new Set());
  conferir('depois da leitura, o crônico volta à revisão', vistos.includes(A), vistos.join(','));
  const li2 = await folhaPontos();
  conferir('uma resposta certa ainda não resolve (mínimo de 4)', /Art\. 2º.*1 certa desde a leitura.*Refazer/.test(doArt2(li2)), li2.join(' / '));
  // Refazer: um erro e um acerto (2 de 3 certas: ainda Refazer), depois dois acertos (4 de 5: 80%, resolvido)
  await refazer('Art. 2º', [false, true]);
  const li3 = await folhaPontos();
  conferir('um erro depois da leitura não pede nova leitura', /Art\. 2º.*1 erro em 3 respostas desde a leitura.*Refazer/.test(doArt2(li3)), doArt2(li3));
  await refazer('Art. 2º', [true]);
  const li4 = await folhaPontos();
  conferir('80% de acerto em 5 respostas resolve o ponto', /Art\. 2º.*Resolvido/.test(doArt2(li4)), doArt2(li4));
});

await passo('três erros depois da leitura pedem outra leitura, e o título mostra só os erros recentes', async () => {
  // art. 3º: ler, e errar três vezes desde a leitura
  await p.click('.cartao.padrao [data-acao="pontos-folha"]');
  await p.waitForSelector('#folha:not([hidden]) .lista-pontos');
  await p.locator('#folha .lista-pontos li', { hasText: 'Art. 3º' }).locator('[data-acao="ponto-ler"]').click();
  await p.waitForSelector('#folha:not([hidden]) .texto-lei');
  await p.click('#folha [data-acao="fechar-folha"]');
  for (let i = 0; i < 3; i++) await refazer('Art. 3º', [false]);
  const li = await folhaPontos(), a3 = li.find((x) => /Art\. 3º/.test(x)) || '';
  conferir('volta a Ler com os 3 erros desde a leitura (não os 6 do item)', /3 erros em 3 respostas desde a leitura/.test(a3) && /Ler/.test(a3), a3);
  const t = (await p.textContent('.cartao.padrao')).replace(/\s+/g, ' ');
  conferir('o cartão diz que os erros voltaram depois da leitura', /Art\. 3º da LGPD: 3 erros em 3 respostas desde a leitura/.test(t) && /voltaram depois da leitura/.test(t), t.slice(0, 200));
});

await passo('refazer um ponto lido abre uma sessão só com os itens dele', async () => {
  await p.click('.cartao.padrao [data-acao="pontos-folha"]');
  await p.waitForSelector('#folha:not([hidden]) .lista-pontos');
  await p.locator('#folha .lista-pontos li', { hasText: 'Art. 6º' }).locator('[data-acao="ponto-ler"]').click();
  await p.waitForSelector('#folha:not([hidden]) .texto-lei');
  await p.click('#folha [data-acao="ponto-refazer"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const cab = (await p.textContent('#sessao .sessao-topo')).replace(/\s+/g, ' '), cont = (await p.textContent('#sessao .sessao-topo .tit span')).trim();
  conferir('sessão Refazer · LGPD, art. 6º com 2 itens', /Refazer · LGPD, art\. 6º/.test(cab) && /^Item 1 de 2$/.test(cont), cab.slice(0, 120));
  const ids = [];
  for (let i = 0; i < 2; i++) { ids.push(await responderItem(p, true)); await p.click('#sessao [data-acao="proximo"]'); }
  conferir('os itens são os do ponto (ou gêmeos do mesmo artigo)', ids.every((id) => [D, E].includes(id) || /^lgpd2?-6-/.test(id)), ids.join(','));
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  conferir('a sessão volta para Hoje', (await p.locator('#vista-hoje .cartao.hero').count()) === 1);
  const its = await lerItens();
  conferir('os originais do ponto andaram hoje', its[D][4] === its[A][4] && its[E][4] === its[A][4]);
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await ctx.close();
await browser.close();
fim(erros);
