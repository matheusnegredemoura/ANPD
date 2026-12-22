// Cansaço na sessão: com 15 respostas ou mais e acerto de 50% ou menos nas últimas 10, a sessão avisa uma vez que
// parar rende mais que continuar. Continuar esconde o aviso de vez; Encerrar fecha a sessão com o que foi respondido.
import { abrirNavegador, placar, abrirRoteiro } from './comum.mjs';
import { abrirSemeado, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
// Ritmo de 100 itens por dia nos 5 dias anteriores: o treino intercalado passa a ter 20 itens
const dias = {};
for (let k = 1; k <= 5; k++) { const d = new Date(); d.setDate(d.getDate() - k); dias[d.toISOString().slice(0, 10)] = { r: 100, a: [] }; }
const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, maisDia: true, perfilExtra: { dias } });
const aviso = () => p.locator('#sessao .cartao.cansaco-sessao').count();

async function abrirIntercaladas() {
  await abrirRoteiro(p);
  await p.click('#folha [data-acao="intercaladas"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  return Number(/de (\d+)/.exec(await p.textContent('#sessao .sessao-topo .tit span'))[1]);
}
// Responde 10 certos e depois erra: devolve em que resposta o aviso apareceu
async function ate15() {
  let em = 0, texto = '';
  for (let i = 1; i <= 15; i++) {
    await responderItem(p, i <= 10);
    if (!em && (await aviso())) { em = i; texto = (await p.textContent('#sessao .cartao.cansaco-sessao')).replace(/\s+/g, ' '); }
    if (i < 15) await p.click('#sessao [data-acao="proximo"]');
  }
  return { em, texto };
}

await passo('o aviso aparece na 15ª resposta, e não antes', async () => {
  const n = await abrirIntercaladas();
  conferir('sessão com mais de 15 itens', n > 15, String(n));
  const { em, texto } = await ate15();
  conferir('aparece na 15ª', em === 15, String(em));
  conferir('texto com o acerto das últimas 10', /Seus últimos 10 caíram para 50%/.test(texto) && /Parar agora rende mais que continuar/.test(texto), texto);
  conferir('botões Encerrar e Continuar', (await p.locator('#sessao [data-acao="cansaco-encerrar"]').count()) === 1 && (await p.locator('#sessao [data-acao="cansaco-continuar"]').count()) === 1);
});

await passo('Continuar esconde o aviso, e ele não volta', async () => {
  await p.click('#sessao [data-acao="cansaco-continuar"]');
  await p.waitForTimeout(150);
  conferir('o aviso some', (await aviso()) === 0);
  conferir('a resposta continua na tela', (await p.locator('#sessao .veredito').count()) === 1);
  let voltou = false;
  for (let k = 0; k < 3; k++) {
    await p.click('#sessao [data-acao="proximo"]');
    await responderItem(p, false);
    if (await aviso()) voltou = true;
  }
  conferir('mais erros não trazem o aviso de novo', !voltou);
  // fecha a sessão pelo caminho normal: responde o que falta
  while (!(await p.locator('#sessao [data-acao="fechar-sessao"]').count())) {
    await p.click('#sessao [data-acao="proximo"]');
    if (await p.locator('#sessao [data-acao="fechar-sessao"]').count()) break;
    await responderItem(p, true);
  }
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
});

await passo('Encerrar fecha a sessão com as 15 respostas', async () => {
  const n = await abrirIntercaladas();
  conferir('nova sessão longa', n > 15, String(n));
  const { em } = await ate15();
  conferir('o aviso volta na sessão nova', em === 15, String(em));
  await p.click('#sessao [data-acao="cansaco-encerrar"]');
  await p.waitForSelector('#sessao [data-acao="fechar-sessao"]');
  const t = (await p.textContent('#sessao')).replace(/\s+/g, ' ');
  conferir('o resultado conta 15 itens', /de 15 possíveis/.test(t) && /10\s*certas/.test(t) && /5\s*erradas/.test(t), t.slice(0, 240));
  await p.click('#sessao [data-acao="fechar-sessao"]');
  await p.waitForTimeout(200);
  conferir('volta para Hoje', (await p.locator('#vista-hoje .cartao.hero').count()) === 1);
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await ctx.close();
await browser.close();
fim(erros);
