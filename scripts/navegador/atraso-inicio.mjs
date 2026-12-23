// Atraso desde o início do plano: com o perfil criado no meio do plano, o cartão explica que os dias anteriores
// ficaram de fora e oferece incluí-los; a revisão perdida de ontem não vira atraso, e o cartão diz por quê.
import { APP, abrirNavegador, placar, vigiarErros } from './comum.mjs';
import { readFileSync } from 'node:fs';

const plano = JSON.parse(readFileSync(new URL('../../dados/cronograma.json', import.meta.url), 'utf8'));
const dias = plano.fases.flatMap((f) => f.semanas.flatMap((s) => s.dias));
// Um dia de revisão sem discursiva que não seja o primeiro do plano: o perfil nasce nele, e o teste olha o dia seguinte.
// O plano refeito pelo edital não herda o atraso do antigo (atrasoDesde): só contam os dias desde então
const piso = plano.atrasoDesde || '';
const i0 = dias.findIndex((d) => d.data >= piso);
const i = dias.findIndex((d, k) => k > i0 + 3 && d.modo === 'revisao' && !d.disc);
const criado = dias[i].data, hoje = new Date(Date.parse(criado + 'T10:00:00') + 864e5);
const antes = dias.slice(i0, i).filter((d) => d.modo !== 'revisao' || d.disc).length;

const browser = await abrirNavegador();
const { conferir, fim } = placar();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
await ctx.clock.install({ time: new Date(criado + 'T10:00:00') });
const p = await ctx.newPage();
const erros = [];
vigiarErros(p, erros);
await p.goto(APP);
await p.waitForTimeout(500);
await ctx.clock.setSystemTime(hoje);
await p.reload();
await p.waitForTimeout(600);

const cartao = async () => ((await p.locator('.cartao.pendencias').textContent().catch(() => '')) || '').replace(/\s+/g, ' ');
let t = await cartao();
conferir('sem atraso, o cartão aparece e explica os dias de fora', new RegExp('Os ' + antes + ' dias do plano').test(t), t.slice(0, 160));
conferir('a revisão perdida de ontem é explicada', /revisão de ontem não vira atraso/.test(t));
await p.click('[data-acao="atraso-desde-inicio"]');
await p.waitForTimeout(400);
t = await cartao();
conferir('incluir traz os dias anteriores para o atraso', /Ver os \d+ dias/.test(t) && !/ficaram fora do atraso/.test(t), t.slice(0, 160));
await p.reload();
await p.waitForTimeout(600);
conferir('a escolha fica gravada', /Ver os \d+ dias/.test(await cartao()));

// Um dia só de fora: o texto concorda no singular (era "Os 1 dia do plano ... ficaram")
{
  const k = dias.findIndex((d, j) => j >= i0 && (d.modo !== 'revisao' || d.disc)), criado1 = dias[k + 1].data;
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx1.clock.install({ time: new Date(criado1 + 'T10:00:00') });
  const p1 = await ctx1.newPage();
  vigiarErros(p1, erros);
  await p1.goto(APP);
  await p1.waitForTimeout(500);
  await ctx1.clock.setSystemTime(new Date(Date.parse(criado1 + 'T10:00:00') + 864e5));
  await p1.reload();
  await p1.waitForTimeout(600);
  const t1 = ((await p1.locator('.cartao.pendencias').textContent().catch(() => '')) || '').replace(/\s+/g, ' ');
  const [, mm, dd] = dias[k].data.split('-');
  conferir('um dia de fora: singular', t1.includes('O dia ' + dd + '/' + mm + ' do plano ficou fora do atraso') && /Incluir esse dia no atraso/.test(t1) && !/Os 1 dia/.test(t1), t1.slice(0, 260));
}

await browser.close();
fim(erros);
