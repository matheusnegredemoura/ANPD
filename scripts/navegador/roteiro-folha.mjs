// Hoje com o roteiro numa folha (12/2026): o destaque traz "Ver roteiro · feitos de total", que abre o roteiro inteiro por
// cima da tela; um botão do roteiro fecha a folha e segue para a ação (sem sair do app pelo histórico). Feita a dose, o
// bloco "Se tiver mais 15 min" abre questões da disciplina que mais tira pontos (sem inglês, que a pessoa já domina); com a dose e o roteiro feitos, o destaque
// diz "Dia completo. Descanse." sem oferecer outra tarefa. A saudação segue a hora.
import { abrirNavegador, placar, sairDaSessao } from './comum.mjs';
import { abrirSemeado, banco, responderItem } from './semente.mjs';
import { montarDados } from '../build.mjs';

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const todos = [];
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const diaHoje = { r: 15, c: 12, e: 3, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} };
const hero = async (p) => ((await p.textContent('#vista-hoje .cartao.hero')) || '').replace(/\s+/g, ' ');

await passo('antes da dose: saudação, dose no destaque e "Ver roteiro", sem a linha do maior retorno', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, perfilExtra: { criado: iso(-1) } });
  const t = await hero(p);
  conferir('saudação da manhã', /^Bom dia/.test(t.trim()), t.slice(0, 60));
  conferir('dose no destaque', (await p.locator('.cartao.hero [data-acao="dose"]').count()) === 1);
  conferir('sem "mais 15 min" antes da dose', (await p.locator('.cartao.hero .mais15').count()) === 0);
  const btn = ((await p.textContent('.cartao.hero [data-acao="abrir-roteiro-hoje"]')) || '').trim();
  const m = /^Ver roteiro do plano · (\d+) de (\d+)$/.exec(btn);
  conferir('botão Ver roteiro com feitos/total', !!m, btn);
  conferir('o roteiro não fica na tela', (await p.locator('#vista-hoje [data-roteiro], #vista-hoje .passo.atual').count()) === 0);
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  const n = await p.locator('#folha [data-roteiro] > .roteiro > .passo').count(), nf = await p.locator('#folha [data-roteiro] > .roteiro > .passo.feito').count();
  conferir('a folha traz todos os passos', m && n === Number(m[2]) && nf === Number(m[1]), n + ' passos, ' + nf + ' feitos; botão ' + btn);
  conferir('título da folha', /Roteiro de hoje/.test(await p.textContent('#folha .folha-cab h2')));
  conferir('um só botão em destaque', (await p.locator('#folha .roteiro .btn.primario').count()) <= 1);
  // Ciclo 6: o passo fechado diz o assunto (o tema das questões, os artigos) sem abrir "O que é"
  const subs = await p.locator('#folha .roteiro .passo:not(.atual):not(.feito) .passo-sub').allTextContents();
  conferir('passos fechados com o assunto à vista', subs.length >= 1 && subs.every((t) => t.trim().length > 3), subs.join(' | '));
  conferir('o passo atual não repete o assunto', (await p.locator('#folha .roteiro .passo.atual .passo-sub').count()) === 0);
  await p.click('#folha [data-acao="fechar-folha"]');
  conferir('Fechar fecha a folha', await p.locator('#folha').isHidden());
  // Um botão do roteiro: a folha some e a sessão abre; ao sair, o app continua na mesma página
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  const iniciar = p.locator('#folha .roteiro [data-acao="iniciar-dia"], #folha .roteiro [data-acao="treino-rapido"], #folha .roteiro [data-acao="intercaladas"]').first();
  await iniciar.click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  conferir('a folha fecha ao começar a sessão', await p.locator('#folha').isHidden());
  await sairDaSessao(p);
  await p.waitForTimeout(400);
  conferir('saindo da sessão, o app continua aberto em Hoje', (await p.locator('#vista-hoje .cartao.hero').count()) === 1 && /index\.html/.test(p.url()), p.url());
  todos.push(...erros);
  await ctx.close();
});

await passo('dose feita: próximo passo opcional, maior retorno e Ver roteiro', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, perfilExtra: { criado: iso(-1), feitos: { 'dose:{hoje}': 1 }, dias: { hoje: diaHoje } } });
  const t = await hero(p);
  // Fluxo guiado: feita a dose, o mesmo botão "Estudar agora" passa ao próximo passo do roteiro
  conferir('dose feita e o próximo passo no botão', /Dose feita/.test(t) && /Passo \d de \d/.test(t) && (await p.locator('.cartao.hero .estudar').count()) === 1, t.slice(0, 200));
  const bloco = ((await p.textContent('.cartao.hero .mais15').catch(() => '')) || '').replace(/\s+/g, ' ');
  conferir('bloco "Se tiver mais 15 min", sem pontos prometidos', /^Se tiver mais 15 min/.test(bloco.trim()) && !/\d+[,.]?\d*\s*(pts|pontos)/.test(bloco), bloco);
  const op = p.locator('.cartao.hero .mais15 [data-acao="treinar-disciplina"]');
  conferir('a matéria que mais tira pontos está no bloco', (await op.count()) === 1, bloco);
  // A dose não conta como passo do plano: a folha diz isso, para "0 de N" com a dose feita não parecer erro
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  conferir('a folha explica que a dose fica fora da conta', /dose já feita não entra nesta conta/.test(await p.textContent('#folha .nota-dose').catch(() => '')));
  await p.click('#folha [data-acao="fechar-folha"]');
  await p.waitForSelector('#folha', { state: 'hidden' }).catch(() => {});
  const nome = ((await op.locator('b').textContent()) || '').trim();
  conferir('inglês não é empurrado', !/ingl/i.test(nome), nome);
  await op.click();
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  const tit = ((await p.textContent('.sessao-topo .tit b')) || '').trim();
  conferir('o toque abre questões da disciplina', tit === 'Treino · ' + nome, tit + ' / ' + nome);
  await sairDaSessao(p);
  todos.push(...erros);
  await ctx.close();
});

await passo('dose e roteiro feitos: "Dia completo. Descanse." sem outra tarefa', async () => {
  const feitos = { 'dose:{hoje}': 1, '{hoje}': 1, 'r:{hoje}': 1, 'aula:{hoje}': 1, 't:{hoje}': 1, 'i:{hoje}': 1, 'rec:{hoje}': 1 };
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 8, perfilExtra: { criado: iso(-1), feitos, dias: { hoje: Object.assign({}, diaHoje, { a: ['x:1', 'x:2', 'x:3'], t: { d: 400 } }) } } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  const falta = await p.locator('#folha [data-roteiro] > .roteiro > .passo:not(.feito)').count();
  await p.click('#folha [data-acao="fechar-folha"]');
  const t = await hero(p);
  if (!falta) {
    conferir('Dia completo. Descanse.', /Dia completo\. Descanse\./.test(t), t.slice(0, 200));
    const outros = await p.locator('.cartao.hero button:not([data-acao="abrir-roteiro-hoje"])').count();
    conferir('nenhuma tarefa oferecida no destaque', outros === 0, String(outros));
  } else {
    // Numa data com leitura de artigos no roteiro, a semente não fecha o dia: então o destaque não pode dizer que fechou
    conferir('com passo por fazer, o destaque não diz dia completo', !/Dia completo/.test(t), falta + ' passo(s) por fazer');
  }
  todos.push(...erros);
  await ctx.close();
});

await passo('à tarde, a saudação muda', async () => {
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 15, perfilExtra: { criado: iso(-1) } });
  conferir('Boa tarde', /^Boa tarde/.test((await hero(p)).trim()));
  todos.push(...erros);
  await ctx.close();
});

// Ciclo 8: cards vencidos entram no roteiro como um passo, com até 20 por sessão
await passo('cards vencidos viram um passo do roteiro', async () => {
  // Só cards com contexto (os literais, com n.art, só voltam na aba Cards) e do conteúdo do cargo 3: o passo guiado deixa de fora Convenção 108+, microeconomia e blocos fora do edital
  const ids = montarDados().cloze.filter((n) => !n.art && n.l !== 'conv108' && !['economia', 'ingles', 'seginfo', 'contabilidade', 'orcamento', 'lei-13460'].includes(n.b)).slice(0, 25).map((n) => n.id + '.1');
  const cards = Object.fromEntries(ids.map((id) => [id, [-1, 3, 250, 2, 0, -4]]));
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, cards, perfilExtra: { criado: iso(-1) } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  const passoC = p.locator('#folha .roteiro .passo', { hasText: 'Cards vencidos' });
  conferir('o passo aparece com o total vencido', (await passoC.count()) === 1 && /25 cards vencidos/.test(await passoC.textContent()), (await passoC.count()) ? (await passoC.textContent()).replace(/\s+/g, ' ') : 'sem passo');
  await passoC.locator('[data-acao="cards-dia"]').click();
  await p.waitForSelector('#sessao:not([hidden])');
  const tot = /de (\d+)/.exec(await p.textContent('.sessao-topo .tit'));
  conferir('a sessão traz 20 cards', tot && Number(tot[1]) === 20, tot && tot[0]);
  todos.push(...erros);
  await ctx.close();
});

// 24/12/2026: o passo de 20 cards ficou três dias sem uso; depois da dose, a fila oferece cinco, uma vez por dia
await passo('depois da dose, cinco cards vencidos entram na fila; com um card visto hoje, saem', async () => {
  const ids = montarDados().cloze.filter((n) => !n.art && n.b === 'lgpd-17-22').slice(0, 9).map((n) => n.id + '.1');
  const cards = Object.fromEntries(ids.map((id) => [id, [-1, 3, 250, 2, 0, -4]]));
  for (const k of [0, 1]) {
    const dias = { hoje: { r: 15, c: 12, e: 3, b: 0, xp: 0, k, nc: 0, a: [], t: {} } };
    const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, cards, perfilExtra: { criado: iso(-1), feitos: { 'dose:{hoje}': 1 }, dias } });
    const b = p.locator('.cartao.hero .estudar[data-acao="cards-rapidos"]');
    conferir(k ? 'com um card visto, o destaque segue adiante' : 'o destaque oferece os cards', (await b.count()) === (k ? 0 : 1));
    if (!k) {
      await b.click();
      const t = await p.textContent('#sessao:not([hidden]) .sessao-topo .tit');
      conferir('a sessão traz 5 cards', /de 5\b/.test(t), t);
    }
    todos.push(...erros);
    await ctx.close();
  }
});
// 26/12/2026: 20 questões do tema feitas pelo roteiro não contavam como dose, e a fila não chegava aos cards
await passo('questões do tema do plano valem pela dose, salvo com a dose já começada', async () => {
  const ids = montarDados().cloze.filter((n) => !n.art && n.b === 'lgpd-17-22').slice(0, 6).map((n) => n.id + '.1');
  const cards = Object.fromEntries(ids.map((id) => [id, [-1, 3, 250, 2, 0, -4]]));
  for (const [r, extra, vale] of [[20, {}, true], [10, {}, false], [20, { 'dose1:{hoje}': 1 }, false]]) {
    const dias = { hoje: { r, c: r, e: 0, b: 0, xp: 0, k: 0, nc: 0, a: [], t: {} } };
    const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, cards, perfilExtra: { criado: iso(-1), feitos: { '{hoje}': 1, ...extra }, dias } });
    const t = (await hero(p)).replace(/\s+/g, ' ');
    conferir(vale ? 'vale: cards no destaque e "Essencial feito"' : 'não vale: a dose continua', vale === ((await p.locator('.cartao.hero .estudar[data-acao="cards-rapidos"]').count()) === 1) && vale === /Essencial feito/.test(t), t.slice(0, 200));
    todos.push(...erros);
    await ctx.close();
  }
});
// 26/12/2026: o dia de riscos e português saiu com 18 de português em 20
await passo('dia do plano com duas matérias: metade de cada uma', async () => {
  const hj = iso(0), dia = montarDados().cronograma.fases.flatMap((f) => f.semanas.flatMap((x) => x.dias)).find((x) => x.data >= hj && x.modo === 'treino' && !x.st && x.blocos.length === 2 && x.blocos.includes('portugues'));
  if (!dia) return;
  const n = Math.round((Date.parse(dia.data) - Date.parse(hj)) / 864e5), { QI } = banco();
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, diasAFrente: n, perfilExtra: { criado: iso(n - 1) } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.click('#folha [data-acao="iniciar-dia"]');
  await p.waitForSelector('#sessao:not([hidden]) .item-num');
  await responderItem(p, true);
  await sairDaSessao(p);
  const ids = await p.evaluate((d) => (JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.pausas[d] || {}).ids || [], dia.data);
  const pt = ids.filter((i) => QI.get(i).b === 'portugues').length;
  conferir('as duas matérias dividem a sessão', ids.length >= 6 && Math.abs(2 * pt - ids.length) <= 2, pt + ' de português em ' + ids.length);
  todos.push(...erros);
  await ctx.close();
});
await passo('plano: só a semana de hoje e a seguinte abertas, e o chefão de bloco fora do edital some', async () => {
  const trof = [{ bloco: 'ingles', sem: iso(-70), data: iso(-66) }, { bloco: 'lgpd-17-22', sem: iso(-77), data: iso(-73) }];
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, perfilExtra: { criado: iso(-1), rpg: { trofeus: trof } } });
  await p.click('.aba[data-vista="mais"]');
  await p.click('.menu-mais [data-sub="plano"]');
  const n = await p.locator('details.semana-det').count(), ab = await p.locator('details.semana-det[open]').count();
  conferir('semanas recolhidas', n >= 1 && ab >= 1 && ab <= 2, ab + ' de ' + n);
  await p.locator('#vista-mais .voltar').first().click();
  await p.click('.menu-mais [data-sub="progresso"]');
  const t = await p.locator('.trofeus').textContent();
  conferir('só o chefão do edital aparece', !/ingles/.test(t) && (await p.locator('.trofeu').count()) === 1, t);
  todos.push(...erros);
  await ctx.close();
});

// 25/12/2026: matéria sem lei seca (riscos, gestão), fora do dia de subtema marcado: sem passo de leitura vazio, e com a
// aula da matéria do dia
await passo('dia de matéria sem lei seca: nada de leitura vazia, e a aula é da matéria do dia', async () => {
  const hj = iso(0), dia = montarDados().cronograma.fases.flatMap((f) => f.semanas.flatMap((x) => x.dias)).find((x) => x.data >= hj && x.modo === 'treino' && !x.st && !x.trilha && x.blocos.length === 1 && x.blocos[0] === 'riscos');
  if (!dia) return;
  const n = Math.round((Date.parse(dia.data) - Date.parse(hj)) / 864e5);
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, diasAFrente: n, perfilExtra: { criado: iso(n - 1) } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  conferir('sem o passo de lei vazio', (await p.locator('#folha .passo', { hasText: 'Lei seca com grifos' }).count()) === 0);
  const st = await p.locator('#folha .passo [data-acao="aula-folha"]').first().getAttribute('data-st');
  const riscos = montarDados().trilhas.find((t) => t.subtemas.some((x) => x.id === st));
  conferir('a aula é da matéria do dia', /risco/i.test(riscos ? riscos.nome : ''), st + ' · ' + (riscos && riscos.nome));
  todos.push(...erros);
  await ctx.close();
});

// Ciclo 8: no dia sem sessão do plano, quem já tem medida treina a disciplina que mais tira pontos, não o pré-teste
// geral. Desde o replanejamento pelo edital (21/12/2026), todo dia até a prova tem sessão; o primeiro dia sem plano é o
// primeiro depois do fim do cronograma (ou uma folga, se o plano tiver)
await passo('dia sem plano: questões da disciplina que mais tira pontos', async () => {
  const { Q, disc } = banco();
  const its = {};
  Q.filter((q) => !q.al && disc(q) === 'regulacao').slice(0, 30).forEach((q, i) => { its[q.id] = [0, 1, i % 3 ? 0 : 1, i % 3 ? 1 : 0, -1, 0, 0, i % 3 ? 0 : 1]; });
  const noPlano = new Set(montarDados().cronograma.fases.flatMap((f) => f.semanas.flatMap((x) => x.dias)).map((x) => x.data));
  let ate = 1;
  while (noPlano.has(iso(ate))) ate++;
  const { ctx, p, erros } = await abrirSemeado(browser, { hora: 9, itens: its, diasAFrente: ate, perfilExtra: { criado: iso(-1) } });
  await p.click('.cartao.hero [data-acao="abrir-roteiro-hoje"]');
  await p.waitForSelector('#folha:not([hidden]) [data-roteiro]');
  const passoT = p.locator('#folha .roteiro .passo', { hasText: /Questões do tema|Simulado do dia/ });
  const t = (await passoT.textContent()).replace(/\s+/g, ' ');
  const btn = passoT.locator('[data-acao="treino-rapido"]');
  if (await btn.count()) {
    conferir('o passo nomeia a disciplina que mais tira pontos', /a que mais tira pontos/.test(t) && (await btn.getAttribute('data-d')) != null, t.slice(0, 200));
    await btn.click();
    await p.waitForSelector('#sessao:not([hidden])');
    conferir('a sessão é da disciplina', /^Treino · /.test((await p.textContent('.sessao-topo .tit b')).trim()), await p.textContent('.sessao-topo .tit b'));
  } else conferir('dia sem sessão do plano', false, t.slice(0, 200));
  todos.push(...erros);
  await ctx.close();
});

await browser.close();
fim(todos);
