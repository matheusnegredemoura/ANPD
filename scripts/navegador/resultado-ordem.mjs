// Resultado (12/2026): no simulado de 30 itens da aba Questões, o resultado abre com "Passaria hoje?" (veredito, projeção
// para a prova inteira e um toque para treinar a disciplina que mais derrubou); depois a nota, onde errou e o Seguir, nessa
// ordem; o tempo por item e o XP ficam no rodapé, depois da lista de itens
import { APP, abrirNavegador, diaDeEstudo, placar, vigiarErros } from './comum.mjs';

const b = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
await diaDeEstudo(ctx);
const p = await ctx.newPage();
p.setDefaultTimeout(8000);
vigiarErros(p, erros);
await p.goto(APP);

await passo('simulado de 30 itens: "Passaria hoje?" no topo, nota, onde errou e Seguir antes dos detalhes', async () => {
  await p.click('.aba[data-vista="questoes"]');
  await p.click('#vista-questoes .escolhas [data-acao="simulado-semana"]');
  await p.waitForSelector('#sessao:not([hidden])');
  const tit = (await p.textContent('#sessao .sessao-topo .tit span')) || '';
  conferir('30 itens', /de 30/.test(tit), tit);
  for (let i = 0; i < 20; i++) {
    if (await p.locator('button.alt').count()) await p.locator('button.alt').first().click();
    else await p.click(i % 2 ? '.bolha.e' : '.bolha.c');
  }
  await p.click('[data-acao="entregar"]');
  await p.click('[data-acao="confirmar-entrega"]');
  await p.waitForSelector('.nota-final');
  const ordem = await p.evaluate(() => {
    const s = document.getElementById('sessao'), pos = (sel) => { const el = s.querySelector(sel); return el ? [...s.querySelectorAll('*')].indexOf(el) : -1; };
    return { passaria: pos('.passaria'), nota: pos('.nota-final'), seguir: pos('.fim-etapa'), revisar: pos('.lista-rev'), rodape: pos('.rodape-resultado') };
  });
  conferir('"Passaria hoje?" antes da nota', ordem.passaria >= 0 && ordem.passaria < ordem.nota, JSON.stringify(ordem));
  conferir('Seguir antes da lista de itens', ordem.seguir > ordem.nota && ordem.seguir < ordem.revisar, JSON.stringify(ordem));
  conferir('rodapé depois da lista', ordem.rodape < 0 || ordem.rodape > ordem.revisar, JSON.stringify(ordem));
  // Ciclo 6: erros e brancos à vista; as certas recolhidas
  const falhas = await p.locator('#sessao .secao > .lista-rev .marca-res:not(.C)').count(), certasVis = await p.locator('#sessao .secao > .lista-rev .marca-res.C').count();
  const det = p.locator('#sessao details.det-certas');
  conferir('certas recolhidas quando há erro', falhas === 0 || (certasVis === 0 && ((await det.count()) === 0 || !(await det.evaluate((d) => d.open)))), falhas + ' falhas, ' + certasVis + ' certas à vista');
  const txt = (await p.textContent('#sessao .passaria')).replace(/\s+/g, ' ');
  conferir('veredito e projeção para a prova inteira', /Passaria hoje\?/.test(txt) && /(Sim|Por pouco|Quase|Ainda não)/.test(txt) && /cerca de -?\d+ de \d+ pontos/.test(txt), txt);
  conferir('XP fora do placar', (await p.locator('#sessao .placar .L').count()) === 0);
  const treinar = p.locator('#sessao .passaria [data-acao="treinar-disciplina"]');
  if (await treinar.count()) {
    const rot = (await treinar.textContent()).trim();
    conferir('treino da pior sem inglês', /^Treinar .+ \(20 itens\)$/.test(rot) && !/ingl/i.test(rot), rot);
  }
});

await ctx.close();
await b.close();
fim(erros);
