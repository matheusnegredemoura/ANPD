// Blindagem do progresso (auditoria de 12/2026): a cópia do navegador que não se lê é separada antes de ser sobrescrita; um
// backup com marcação ou dados de tipo trocado não executa nada nem trava o painel; o backup bom entra igual ao que saiu; e a
// versão fora do claude.ai tem política que barra a rede, inclusive com as telas todas abertas.
import { APP, abrirNavegador, placar, vigiarErros } from './comum.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [], K = 'painel-anpd-v3';
const perfil = (o = {}) => Object.assign({ xp: 900, meta: 20, novosCards: 5, intercaladas: 20, melhorSeq: 2, dias: { '2026-12-22': { r: 30, c: 20, e: 10, b: 0, k: 0, nc: 0, xp: 300, a: ['5'], sq: 'cce', t: { q: 900 } } }, conq: {}, recordes: { combo: 3, relampago: 0 }, status: {}, feitos: { 'dose:2026-12-22': 1 }, lidos: { 5: '2026-12-22' }, saidos: 0, criado: '2026-10-01' }, o);
async function abrir(inicial) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(([k, v]) => { if (v && !sessionStorage.getItem('ja')) { sessionStorage.setItem('ja', '1'); localStorage.setItem(k, v); } }, [K, inicial]);
  const p = await ctx.newPage(), rede = [];
  p.setDefaultTimeout(9000);
  p.on('request', (r) => { if (/^(https?|wss?):/.test(r.url())) rede.push(r.url()); });
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('#vista-hoje .hero');
  return { ctx, p, rede };
}
async function restaurar(p, texto, botoes) {
  await p.click('.aba[data-vista="mais"]');
  await p.locator('.menu-mais [data-sub="ajustes"]').click();
  await p.locator('summary', { hasText: 'Backup' }).first().click({ timeout: 400 }).catch(() => {});
  await p.evaluate((t) => { document.getElementById('texto-backup').value = t; }, texto);
  await p.locator('[data-acao="backup-colado"]').evaluate((b) => b.click());
  for (const b of botoes) await p.locator('[data-acao="' + b + '"]').first().evaluate((x) => x.click());
}
const guardado = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), K);

await Promise.all([
  passo('cópia ilegível do navegador é separada, com aviso', async () => {
    const ruim = '{"perfil":{"xp":900},"itens":{"a":[1,2';
    const { ctx, p } = await abrir(ruim);
    conferir('a cópia inteira foi para outra chave', (await p.evaluate(() => localStorage.getItem('painel-anpd-danificado'))) === ruim);
    conferir('o rodapé avisa e oferece a cópia', await p.locator('#sync [data-acao="danificado-baixar"]').count() === 1);
    await ctx.close();
  }),
  passo('backup hostil não executa nada nem trava', async () => {
    const x = '<img src=x onerror="window.__xss=1">', dia = '2026-12-22';
    const d = { app: 'painel-anpd', versao: 3, exportado: dia, perfil: perfil({ xp: x, meta: x, criado: x, status: { [x]: x }, recordes: { combo: x }, pausas: { [x]: { ts: 1, titulo: x } }, trilha: { 'pd-bases': x }, causaErro: { [x]: x }, rpg: { inv: { [x]: x }, eq: { arma: x }, trofeus: [{ sem: x, bloco: x }], chefe: { sem: x, bloco: x, vida: x } }, edital: { prova: x }, cad: { [x]: x }, recomecos: [x], ui: { tema: x, lei: x, n: x, blocos: x }, dias: { [dia]: { r: x, xp: x, sq: 5, a: x, t: { q: x } }, [x]: {} } }),
      itens: { [x]: [1, 2, 3, 4, 5], 'lgpd-21-01': [x, x, x, x, x] }, cards: { [x]: [x] }, simulados: [{ data: x, titulo: x, n: x }, { data: dia, titulo: x, n: 10, c: 5, e: 2, b: 3, liq: 3, seg: 60 }],
      pesquisa: { a: { t: x, o: x, d: dia, s: 0 } }, disc: { 'red-etica': { rascunho: x, tentativas: [{ d: dia, nc: 5, ne: 1, tl: 20, nq: 4 }, { d: x, nc: x }] } }, contestacoes: [{ q: 'lgpd-21-01', motivo: x, texto: x, data: dia, status: x }] };
    const texto = JSON.stringify(d).replace('"perfil":{', '"perfil":{"__proto__":{"poluido":1},');
    const { ctx, p } = await abrir(JSON.stringify({ perfil: perfil(), itens: {}, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
    await restaurar(p, texto, ['backup-substituir', 'backup-confirmar']);
    const ver = async (quando) => {
      for (const v of ['hoje', 'questoes', 'cards', 'lei', 'mais']) { await p.click('.aba[data-vista="' + v + '"]'); }
      for (const s of ['progresso', 'pesquisar', 'discursiva', 'personagem', 'contestacoes']) { await p.click('.aba[data-vista="mais"]'); const b = p.locator('.menu-mais [data-sub="' + s + '"]'); if (await b.count()) await b.evaluate((e) => e.click()); }
      await p.waitForTimeout(200);
      conferir(quando + ': nenhum código do arquivo rodou', !(await p.evaluate(() => window.__xss || ({}).poluido || document.querySelectorAll('img[src="x"]').length)));
    };
    await ver('ao restaurar');
    await p.reload();
    await p.waitForSelector('#vista-hoje:not([hidden]) .hero, .menu-mais, #vista-mais:not([hidden]) .cartao');
    await ver('depois de recarregar');
    await ctx.close();
  }),
  passo('backup bom entra sem perder nada', async () => {
    const bom = { app: 'painel-anpd', versao: 3, exportado: '2026-12-22T10:00:00Z', perfil: perfil({ xp: 1234 }), itens: { 'lgpd-21-01': [2, 20811, 3, 1, 20809, 0, 0, 0] }, cards: {}, simulados: [{ data: '2026-12-20', titulo: 'Simulado', n: 120, c: 70, e: 30, b: 20, liq: 40, seg: 9000 }], pesquisa: { 'a < b': { t: 'a < b', o: '', s: 0, d: '2026-12-20' } }, disc: { 'red-etica': { rascunho: 'se x < y, então "z"', tentativas: [{ d: '2026-12-20', nc: 5, ne: 1, tl: 20, nq: 4 }] } }, contestacoes: [] };
    const { ctx, p } = await abrir('');
    await restaurar(p, JSON.stringify(bom), ['backup-substituir', 'backup-confirmar']);
    await p.waitForTimeout(300);
    const g = await guardado(p);
    conferir('XP, item, dia e simulado iguais', g.perfil.xp === 1234 && g.itens['lgpd-21-01'].join() === bom.itens['lgpd-21-01'].join() && g.perfil.dias['2026-12-22'].r === 30 && g.simulados[0].c === 70, JSON.stringify([g.perfil.xp, g.itens, g.simulados]).slice(0, 200));
    conferir('texto livre com < e aspas intacto', g.disc['red-etica'].rascunho === bom.disc['red-etica'].rascunho && !!g.pesquisa['a < b']);
    await ctx.close();
  }),
  passo('limpar este aparelho tira tudo do navegador', async () => {
    const { ctx, p } = await abrir('');
    await restaurar(p, 'x', []);
    await p.locator('[data-acao="limpar-aparelho"]').evaluate((b) => b.click());
    await p.locator('[data-acao="confirmar-limpar"]').evaluate((b) => b.click());
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await p.waitForTimeout(400);
    conferir('nenhuma chave do painel sobra', (await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('painel-anpd')))).length === 0);
    await ctx.close();
  }),
  passo('nada sai para a rede', async () => {
    const { ctx, p, rede } = await abrir('');
    for (const v of ['questoes', 'cards', 'lei', 'mais', 'hoje']) await p.click('.aba[data-vista="' + v + '"]');
    const barrou = await p.evaluate(() => fetch('https://example.com/').then(() => false, () => true));
    conferir('a política barra a rede e nenhuma tela pede nada', barrou && !rede.length && await p.locator('meta[http-equiv="Content-Security-Policy"]').count() === 1, rede.join(' '));
    await ctx.close();
  }),
]);
await browser.close();
fim(erros.filter((e) => !/Content Security Policy|example\.com/.test(String(e))));
