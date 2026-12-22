// Causa do erro e estratégia de prova. Depois de errar um item de certo ou errado, a barra "Por que errei?" aparece
// com as causas; tocar marca (aria-pressed), tocar de novo desmarca, e a marca fica em S.perfil.causaErro, sobrevive
// à recarga e entra no cartão "Causas dos seus erros" do Progresso. Longe da prova, o cartão de estratégia só abre
// como prévia, pelo cartão do edital; nas três últimas semanas, entra sozinho em Hoje.
import { APP, abrirNavegador, diaDeEstudo, placar, sairDaSessao, vigiarErros, abrirRoteiro } from './comum.mjs';
import { montarDados } from '../build.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const GAB = new Map(montarDados().questoes.map((q) => [q.id, q.g]));
const guardado = (p) => p.evaluate(() => (JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}').perfil || {}).causaErro || {});

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForSelector('#vista-hoje .cartao.hero');

let id = '';
await passo('errar um item mostra a barra de causas', async () => {
  await abrirRoteiro(p);
  await p.click('#folha [data-acao="iniciar-dia"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  // Múltipla escolha passa adiante: a barra é testada num item de certo ou errado respondido ao contrário
  for (let i = 0; i < 15 && !id; i++) {
    const atual = (await p.textContent('#sessao .item-num')).trim();
    const g = GAB.get(atual);
    if (g === 'C' || g === 'E') {
      await p.click(g === 'C' ? '#sessao .bolha.e' : '#sessao .bolha.c');
      id = atual;
    } else await p.locator('#sessao button.alt').first().click();
    await p.waitForSelector('#sessao .veredito');
    if (!id) await p.click('[data-acao="proximo"]');
  }
  if (!id) throw new Error('nenhum item de certo ou errado nos 15 primeiros');
  conferir('barra de causas aparece', (await p.locator('#sessao .autopsia-bar').count()) === 1);
  conferir('cinco causas, nenhuma marcada', (await p.locator('#sessao .autopsia-pill[aria-pressed="false"]').count()) === 5);
});

await passo('tocar marca, tocar de novo desmarca', async () => {
  const pill = (c) => p.locator('#sessao .autopsia-pill[data-c="' + c + '"]');
  await pill('confusao').click();
  conferir('confusão marcada', (await pill('confusao').getAttribute('aria-pressed')) === 'true');
  conferir('guardada no perfil', (await guardado(p))[id] === 'confusao', JSON.stringify(await guardado(p)));
  await pill('confusao').click();
  conferir('desmarcada', (await pill('confusao').getAttribute('aria-pressed')) === 'false');
  conferir('desmarcar deixa a marca vazia (vale na sincronização)', (await guardado(p))[id] === '', JSON.stringify(await guardado(p)));
  await pill('memoria').click();
  conferir('só uma causa marcada', (await p.locator('#sessao .autopsia-pill[aria-pressed="true"]').count()) === 1);
  await sairDaSessao(p);
});

await passo('a marca sobrevive à recarga e entra no Progresso', async () => {
  await p.reload();
  await p.waitForSelector('#vista-hoje .cartao.hero');
  conferir('marca guardada depois de recarregar', (await guardado(p))[id] === 'memoria');
  await p.click('.aba[data-vista="mais"]');
  await p.click('.menu-mais [data-sub="progresso"]');
  await p.waitForSelector('.causas-erro');
  const txt = (await p.textContent('.causas-erro')).replace(/\s+/g, ' ');
  conferir('cartão mostra a causa e o remédio', /Esqueci prazo ou número \(1\)/.test(txt) && /causa mais frequente/.test(txt), txt.slice(0, 200));
});

await passo('longe da prova, a estratégia só abre como prévia', async () => {
  await p.click('.aba[data-vista="hoje"]');
  conferir('sem cartão de estratégia em Hoje', !(await p.locator('#vista-hoje .estrategia-box').count()));
  await p.click('#vista-hoje [data-acao="toggle-tapering"]');
  await p.waitForSelector('#vista-hoje .estrategia-box .previa');
  const txt = (await p.textContent('#vista-hoje .estrategia-box')).replace(/\s+/g, ' ');
  conferir('prévia fala dos 120 itens, das básicas e da anulação', /120 itens de certo ou errado em 4h30/.test(txt) && /Básicas primeiro/.test(txt) && /Uma errada anula uma certa/.test(txt), txt.slice(0, 240));
  conferir('prévia traz o erro mais comum', /Seu erro mais comum: esqueci prazo ou número/.test(txt));
  await p.click('#vista-hoje .estrategia-box [data-acao="toggle-tapering"]');
  conferir('fechar a prévia tira o cartão', !(await p.locator('#vista-hoje .estrategia-box').count()));
});
await ctx.close();

await passo('nas três últimas semanas, a estratégia entra sozinha', async () => {
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c2.clock.install({ time: new Date('2027-04-05T09:00:00') });
  const q = await c2.newPage();
  vigiarErros(q, erros);
  await q.goto(APP);
  await q.waitForSelector('#vista-hoje .aba, .aba');
  await q.waitForSelector('#vista-hoje .estrategia-box');
  const txt = (await q.textContent('#vista-hoje .estrategia-box')).replace(/\s+/g, ' ');
  conferir('cartão em modo reta final, sem prévia', /Reta final · faltam 13 dias/.test(txt) && !(await q.locator('#vista-hoje .estrategia-box .previa').count()), txt.slice(0, 160));
  await c2.close();
});

await passo('na reta final, a estratégia aparece com Mais do dia recolhido (celular)', async () => {
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c3.clock.install({ time: new Date('2027-04-05T09:00:00') });
  await c3.addInitScript(() => { if (!sessionStorage.getItem('ui')) { sessionStorage.setItem('ui', '1'); localStorage.setItem('painel-anpd-ui', JSON.stringify({ vista: 'hoje', maisDia: false })); } });
  const q = await c3.newPage();
  vigiarErros(q, erros);
  await q.goto(APP);
  await q.waitForSelector('#vista-hoje [data-acao="mais-do-dia"][aria-expanded="false"]');
  conferir('cartão de estratégia visível com Mais do dia fechado', (await q.locator('#vista-hoje .estrategia-box').count()) === 1);
  await q.click('#vista-hoje [data-acao="mais-do-dia"]');
  conferir('abrir Mais do dia não duplica o cartão', (await q.locator('#vista-hoje .estrategia-box').count()) === 1);
  await c3.close();
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
