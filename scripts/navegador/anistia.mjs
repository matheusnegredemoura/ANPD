// Anistia da fila: na primeira abertura depois da mudança, os dominados vencidos sem erro nem dúvida se espalham
// pelas próximas semanas (uma vez só, marcada no perfil); os errados e os com dúvida não mudam e vêm primeiro na revisão.
import { abrirNavegador, placar } from './comum.mjs';
import { abrirSemeado, banco, responderItem } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const { Q, disc } = banco();

// Referência única: errado com gêmeo seria trocado por ele na revisão, e o teste lê o id da tela
const porRef = new Map();
for (const q of Q) if (q.l && q.r) porRef.set(q.l + '|' + q.r, (porRef.get(q.l + '|' + q.r) || 0) + 1);
const unico = (q) => !q.l || !q.r || porRef.get(q.l + '|' + q.r) === 1;
const livres = Q.filter((q) => !q.al && q.ap == null && disc(q) !== 'linguas');
const usados = new Set();
const pegar = (n, f = () => true) => { const out = []; for (const q of livres) { if (out.length >= n) break; if (!usados.has(q.id) && f(q)) { usados.add(q.id); out.push(q.id); } } return out; };
const errados = pegar(5, unico), duvida = pegar(3, unico), novatos = pegar(4, unico), dominados = pegar(60);

const itens = {};
for (const id of dominados) itens[id] = [4, -5, 3, 0, -20, 0, 0, 1];
for (const id of errados) itens[id] = [3, -2, 2, 1, -10, 0, 0, 1];
for (const id of duvida) itens[id] = [3, -2, 2, 0, -10, 1, 0, 1];
for (const id of novatos) itens[id] = [1, -1, 1, 0, -3, 0, 0, 1]; // vencidos sem erro: entram depois dos prioritários
const prioritarios = new Set(errados.concat(duvida));

const { ctx, p, erros } = await abrirSemeado(browser, { hora: 7, itens, maisDia: true });
const ler = () => p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')));
const hojeN = await p.evaluate(() => { const a = new Date(); return Math.round(Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) / 86400000); });
const hojeIso = new Date(hojeN * 86400000).toISOString().slice(0, 10);

let depois;
await passo('os dominados vencidos se espalham pelas próximas semanas', async () => {
  const s = await ler();
  depois = s.itens;
  const prox = dominados.map((id) => s.itens[id][1] - hojeN);
  conferir('todos entre amanhã e 42 dias', prox.every((d) => d >= 1 && d <= 42), prox.join(','));
  conferir('espalhados (mais de 30 dias diferentes)', new Set(prox).size > 30, String(new Set(prox).size));
  conferir('no máximo 2 por dia', Math.max(...Object.values(prox.reduce((m, d) => ((m[d] = (m[d] || 0) + 1), m), {}))) <= 2);
  conferir('o resto do registro não muda', dominados.every((id) => { const r = s.itens[id]; return r[0] === 4 && r[2] === 3 && r[3] === 0 && r[4] === hojeN - 20; }));
  const iguais = [...prioritarios, ...novatos].every((id) => s.itens[id][1] === hojeN + itens[id][1]);
  conferir('errados, com dúvida e de nível baixo continuam vencidos', iguais);
  conferir('a marca da anistia é a data de hoje', s.perfil.anistia === hojeIso, String(s.perfil.anistia));
});

await passo('recarregar não espalha de novo', async () => {
  // No file://, quando um script de início mexe no armazenamento (a semente mexe), o Chromium às vezes abre o documento
  // seguinte com o armazenamento vazio (ver fria.mjs): o estado guardado volta por um script de início
  const guardado = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
  await ctx.addInitScript((g) => { sessionStorage.setItem('semeado', '1'); for (const [c, v] of Object.entries(g)) localStorage.setItem(c, v); }, guardado);
  await p.reload();
  await p.waitForSelector('.aba');
  await p.waitForTimeout(400);
  const s = await ler();
  conferir('as datas ficam como estavam', dominados.every((id) => s.itens[id][1] === depois[id][1]));
  conferir('a marca continua', s.perfil.anistia === hojeIso);
});

await passo('na revisão, os errados e os com dúvida vêm primeiro', async () => {
  await p.click('[data-acao="iniciar-revisao"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const n = Number(/de (\d+)/.exec(await p.textContent('#sessao .sessao-topo .tit span'))[1]);
  conferir('a revisão tem os 8 prioritários e os 4 de nível baixo', n === 12, String(n));
  const vistos = [];
  for (let i = 0; i < n; i++) {
    vistos.push(await responderItem(p, true));
    await p.click('#sessao [data-acao="proximo"]');
  }
  conferir('os 8 primeiros são os prioritários', vistos.slice(0, 8).every((id) => prioritarios.has(id)), vistos.join(','));
  conferir('nenhum dominado espalhado entrou', !vistos.some((id) => dominados.includes(id)));
  await p.click('#sessao [data-acao="fechar-sessao"]');
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await ctx.close();
await browser.close();
fim(erros);
