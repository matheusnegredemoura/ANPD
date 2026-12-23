// Português do zero: as 13 aulas abrem no celular sem estourar a largura; na sexta de pôr o plano em dia, o roteiro traz
// a próxima aula de português ainda não vista, e quem já viu a primeira recebe a segunda.
import { APP, abrirNavegador, placar, vigiarErros, abrirRoteiro, foto } from './comum.mjs';
import { banco } from './semente.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [], aulas = banco().d.trilhas.find((t) => t.id === 'portugues').subtemas;

async function abrir(data, trilha = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date(data + 'T10:00:00') });
  await ctx.addInitScript((trilha) => {
    const perfil = { xp: 0, meta: 30, novosCards: 20, intercaladas: 30, melhorSeq: 0, dias: {}, conq: {}, recordes: { combo: 0, relampago: 0 }, status: {}, feitos: {}, lidos: {}, saidos: 0, criado: '2026-12-20', trilha };
    localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens: {}, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
  }, trilha);
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForFunction(() => document.documentElement.dataset.textos === 'ok');
  return { ctx, p };
}

for (const [visto, esperada] of [[{}, aulas[0]], [{ [aulas[0].id]: '2027-01-02' }, aulas[1]]]) await passo('sexta de português: ' + esperada.id, async () => {
  const { ctx, p } = await abrir('2027-01-08', visto);
  await abrirRoteiro(p);
  const t = await p.locator('.roteiro .passo', { hasText: 'Aula da trilha' }).innerText();
  conferir('o passo traz a próxima aula ainda não vista', t.includes(esperada.nome), t.slice(0, 160));
  await ctx.close();
});

await passo('as aulas cabem no celular', async () => {
  const { ctx, p } = await abrir('2027-01-08');
  for (const a of aulas) {
    await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.acao = 'aula-folha'; b.dataset.st = id; document.querySelector('#conteudo').appendChild(b); b.click(); b.remove(); }, a.id);
    await p.waitForSelector('#folha:not([hidden]) .licao, #folha:not([hidden]) h2');
    const m = await p.evaluate(() => { const f = document.querySelector('#folha'); return { sobra: f.scrollWidth - f.clientWidth, texto: f.innerText.length }; });
    conferir(a.id + ': texto na tela, sem estourar a largura', m.texto > 400 && m.sobra <= 1, JSON.stringify(m));
    if (['pt-classes', 'pt-interpretacao'].includes(a.id)) await p.screenshot({ path: foto('aula-' + a.id + '.png') });
    await p.keyboard.press('Escape');
    await p.waitForSelector('#folha', { state: 'hidden' });
  }
  await ctx.close();
});

await browser.close();
fim(erros);
