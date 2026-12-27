// Domingo é dia de simulado completo no plano. Quem faz a prova inteira pela aba Questões (e não pelo roteiro) cumpre o
// simulado do dia: a entrega grava a mesma marca do roteiro (perfil.feitos[data]). Num dia que não é de simulado, a
// prova inteira pela aba Questões não marca o dia do plano.
import { APP, abrirNavegador, placar, vigiarErros, abrirRoteiro } from './comum.mjs';
import { readFileSync } from 'node:fs';

const plano = JSON.parse(readFileSync(new URL('../../dados/cronograma.json', import.meta.url), 'utf8'));
const dias = plano.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias));
const dom = dias.find((x) => x.modo === 'simulado' && !(x.blocos || []).length && x.data >= '2026-12-27');
const [y, m, dd] = dom.data.split('-').map(Number);

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];

async function provaPelaAbaQuestoes(quando, acao = 'simulado-oficial-120') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: quando });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="questoes"]');
  await p.click('#vista-questoes [data-acao="' + acao + '"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  await p.click('#sessao .bolha.c');
  await p.click('[data-acao="entregar"]');
  await p.click('[data-acao="confirmar-entrega"]');
  await p.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}'); return (s.simulados || []).length === 1; });
  const feitos = await p.evaluate(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos || {});
  return { p, ctx, feitos };
}

await passo('prova inteira pela aba Questões no domingo marca o simulado do plano', async () => {
  const { p, ctx, feitos } = await provaPelaAbaQuestoes(new Date(y, m - 1, dd, 10, 0));
  conferir('marca do dia gravada (' + dom.data + ')', feitos[dom.data] === 1, JSON.stringify(feitos));
  await p.reload();
  await p.waitForSelector('.aba');
  await p.click('.aba[data-vista="hoje"]');
  await abrirRoteiro(p);
  const btn = await p.locator('[data-acao="iniciar-dia"][data-dia="' + dom.data + '"]').first().textContent().catch(() => '');
  conferir('o roteiro mostra o simulado como feito', /Outra rodada/.test(btn || ''), btn);
  await ctx.close();
});

await passo('em dia que não é de simulado, a prova inteira não marca o dia do plano', async () => {
  const seg = new Date(y, m - 1, dd + 1, 10, 0);
  const iso = seg.getFullYear() + '-' + String(seg.getMonth() + 1).padStart(2, '0') + '-' + String(seg.getDate()).padStart(2, '0');
  const { ctx, feitos } = await provaPelaAbaQuestoes(seg);
  conferir('sem marca em ' + iso, !feitos[iso] && !feitos[dom.data], JSON.stringify(feitos));
  await ctx.close();
});

const d120 = dias.find((x) => x.modo === 'simulado' && x.n === 120 && x.data > '2026-12-27');
const as10 = (iso) => { const [a, b, c] = iso.split('-').map(Number); return new Date(a, b - 1, c, 10, 0); };
await passo('no domingo de 50 itens, o simulado da semana (30) também dá a baixa do dia', async () => {
  const { p, ctx, feitos } = await provaPelaAbaQuestoes(as10('2026-12-27'), 'simulado-semana');
  conferir('marca do dia gravada', feitos['2026-12-27'] === 1, JSON.stringify(feitos));
  // Entregue antes da regra (sem a marca): a baixa vem na abertura
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('painel-anpd-v3')); delete s.perfil.feitos['2026-12-27'];
    localStorage.setItem('painel-anpd-v3', JSON.stringify(s));
  });
  const p2 = await ctx.newPage();
  await p2.goto(APP); await p2.waitForSelector('.aba');
  await p2.waitForFunction(() => JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.feitos['2026-12-27'] === 1);
  conferir('baixa dada na abertura', true);
  await ctx.close();
});
await passo('no domingo de 120 itens, o de 30 não substitui a prova inteira', async () => {
  const { ctx, feitos } = await provaPelaAbaQuestoes(as10(d120.data), 'simulado-semana');
  conferir('sem marca em ' + d120.data, !feitos[d120.data], JSON.stringify(feitos));
  await ctx.close();
});

conferir('sem erro de página', !erros.length, erros.join(' | '));
await browser.close();
fim(erros);
