// Depois da resposta (12/2026): no celular (390x844), a tela de um item errado com comentário longo tinha o "Próximo
// item" uma tela abaixo, o gabarito dito duas vezes, onze botões à vista e alvos de 22 px. Agora o avançar fica preso ao
// rodapé, o rótulo da explicação traz só a armadilha, pesquisar e contestar ficam atrás de um toque, as causas do erro
// ficam numa faixa compacta (alimentam o diagnóstico; no item em branco, recolhidas) e nenhum controle tem menos de
// 44 px de altura. Tema claro e escuro.
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';
import { montarDados } from '../build.mjs';

const d = montarDados();
// Itens autorais de certo ou errado, sozinhos no seu dispositivo (sem gêmeo que os troque na sessão de erradas), com
// comentário longo, trecho da norma e aula: a tela mais carregada que existe
const grupos = new Map();
for (const q of d.questoes) if (q.l && q.r && !q.al && q.ap == null) { const k = q.l + '|' + q.r; (grupos.get(k) || grupos.set(k, []).get(k)).push(q); }
const longos = [...grupos.values()].filter((g) => g.length === 1).map((g) => g[0])
  .filter((q) => !q.o && !q.ad && q.tm && q.t && q.t.length && q.c.length > 350).sort((a, b) => b.c.length - a.c.length || (a.id < b.id ? -1 : 1));
const [A, B] = longos;
const [y, m, dd] = [2026, 11, 25];
const HOJE = Math.round(Date.UTC(y, m - 1, dd) / 864e5);
const itens = { [A.id]: [0, HOJE, 0, 1, HOJE - 1, 0, 0, 0], [B.id]: [0, HOJE, 0, 1, HOJE - 1, 0, 0, 0] };
const GAB = new Map([[A.id, A.g], [B.id, B.g]]);

const browser = await abrirNavegador();
const { conferir, passo, fim } = placar();
const erros = [];
const ALT = 844;

// Controles à vista na sessão e a altura de cada um. Fica de fora o termo do glossário sublinhado dentro do texto
// corrido: é parte da linha (alvo em linha, como um link no meio da frase), e não um botão da tela
const controles = (p) => p.evaluate(() => {
  const s = document.getElementById('sessao');
  return [...s.querySelectorAll('button, summary, a[href], input, select, label.duvida')].filter((e) => {
    if (e.matches('.termo') || e.disabled) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && e.checkVisibility({ checkVisibilityCSS: true });
  }).map((e) => ({ t: (e.textContent.trim() || e.getAttribute('aria-label') || e.className).slice(0, 32), h: Math.round(e.getBoundingClientRect().height * 10) / 10 }));
});
const caixa = (p, sel) => p.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height }; });

for (const tema of ['light', 'dark']) {
  const nome = tema === 'light' ? 'claro' : 'escuro';
  const ctx = await browser.newContext({ viewport: { width: 390, height: ALT }, colorScheme: tema, hasTouch: true, isMobile: true });
  await ctx.clock.install({ time: new Date(y, m - 1, dd, 21, 0) });
  await ctx.addInitScript(([itens]) => {
    if (location.protocol === 'about:' || window.name === 'semeado') return;
    window.name = 'semeado';
    localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil: { criado: '2026-10-05', feitos: {} }, itens, cards: {}, simulados: [], pesquisa: {}, disc: {}, t: {} }));
  }, [itens]);
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');

  await passo(nome + ': antes da resposta não há botão preso ao rodapé', async () => {
    await p.click('[data-acao="ir"][data-vista="questoes"]');
    await p.locator('.escolhas [data-acao="treinar-erradas"]').click();
    await p.waitForSelector('#sessao:not([hidden]) .item-num');
    conferir(nome + ': sem barra de avançar', !(await p.locator('#sessao .avancar-fixo').count()) && !(await p.locator('#sessao.com-avancar').count()));
  });

  await passo(nome + ': item errado com comentário longo', async () => {
    const id = (await p.textContent('#sessao .item-num')).trim();
    await p.click(GAB.get(id) === 'C' ? '#sessao .bolha.e' : '#sessao .bolha.c');
    await p.waitForSelector('#sessao .veredito.no');
    await p.waitForSelector('#sessao .explica .coment');
    const s0 = await p.evaluate(() => { const s = document.getElementById('sessao'); return { topo: s.scrollTop, alt: s.scrollHeight, sobra: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) }; });
    conferir(nome + ': a explicação passa de uma tela (o caso que exigia rolar)', s0.alt > ALT + 200, String(s0.alt));
    conferir(nome + ': sem rolagem horizontal', s0.sobra <= 0, String(s0.sobra));

    // 1. Avançar inteiro na tela, sem rolar
    const bt = await caixa(p, '#sessao [data-acao="proximo"]');
    conferir(nome + ': um botão de avançar, com o rótulo', (await p.locator('#sessao [data-acao="proximo"]').count()) === 1 && /Próximo item|Ver resultado/.test(await p.textContent('#sessao [data-acao="proximo"]')));
    conferir(nome + ': "Próximo item" inteiro dentro da tela sem rolar', s0.topo === 0 && bt.top >= ALT / 2 && bt.bottom <= ALT && bt.left >= 0 && bt.right <= 390, JSON.stringify(bt));
    conferir(nome + ': o botão de avançar tem pelo menos 44 px', bt.h >= 44, String(bt.h));
    await p.screenshot({ path: foto('depois-da-resposta-' + nome + '.png') });

    // 4. O aviso de conquista (primeiro item respondido) fica embaixo, acima do botão, e não sobre o cabeçalho
    if (await p.locator('#avisos .aviso').count()) {
      const av = await caixa(p, '#avisos .aviso'), barra = await caixa(p, '#sessao .avancar-fixo'), topo = await caixa(p, '#sessao .sessao-topo');
      conferir(nome + ': o aviso não cobre o cabeçalho nem o botão', av.top > topo.bottom + 200 && av.bottom <= barra.top + 1, JSON.stringify({ av, barra: barra.top }));
      conferir(nome + ': o aviso é compacto (no máximo duas linhas)', av.h <= 58, String(av.h));
    } else conferir(nome + ': o aviso de conquista apareceu', false);

    // 3. Gabarito uma vez só: no veredito; o rótulo fica com a armadilha
    const texto = await p.evaluate(() => document.querySelector('#sessao .sessao-vista').innerText);
    conferir(nome + ': "gabarito" aparece uma vez', (texto.match(/gabarito/gi) || []).length === 1, String((texto.match(/gabarito/gi) || []).length));
    conferir(nome + ': o veredito diz o que foi marcado e o gabarito', /Você marcou (CERTO|ERRADO)\. O gabarito é (CERTO|ERRADO)\./.test(await p.textContent('#sessao .veredito')));
    const rot = (await p.textContent('#sessao .explica .gab')).trim();
    conferir(nome + ': o rótulo traz só a armadilha', /^Armadilha: \S/.test(rot) && !/gabarito|certo|errado/i.test(rot.replace(/^Armadilha: /, '').replace(/erro/gi, '')), rot);
    conferir(nome + ': o leitor de tela recebe o veredito com o gabarito', /gabarito é (CERTO|ERRADO)/.test(await p.textContent('#anuncio-sessao')), await p.textContent('#anuncio-sessao'));

    // 2. Secundário atrás de um toque: pesquisar e contestar recolhidos
    const pesq = p.locator('#sessao .explica details.det-extra', { hasText: 'Para pesquisar e entender melhor' });
    conferir(nome + ': "Para pesquisar" existe e está recolhido', (await pesq.count()) === 1 && !(await pesq.evaluate((x) => x.open)) && !(await pesq.locator('.chip').first().isVisible()));
    const cont = p.locator('#sessao .explica [data-acao="contestar"]');
    conferir(nome + ': "Contestar este item" é uma linha só, sem o formulário à vista', (await cont.count()) === 1 && /Contestar este item/.test(await cont.textContent()) && !(await p.locator('[data-acao="contestar-enviar"]').count()));
    // As causas do erro alimentam o diagnóstico (Progresso): continuam à vista, em faixa compacta
    const faixa = await caixa(p, '#sessao .explica .autopsia-bar');
    conferir(nome + ': "Por que errei?" à vista, com as cinco causas', (await p.locator('#sessao .explica .autopsia-pill:visible').count()) === 5 && /Por que errei\?/.test(await p.textContent('#sessao .autopsia-bar')));
    conferir(nome + ': a faixa de causas é compacta (rótulo e duas linhas)', faixa.h <= 136, String(faixa.h));

    // 6. Alvos de toque
    const baixos = (await controles(p)).filter((c) => c.h < 44);
    conferir(nome + ': nenhum controle visível com menos de 44 px', !baixos.length, JSON.stringify(baixos));
    const nBotoes = (await controles(p)).length;

    // Abrem ao toque
    await pesq.locator('summary').tap();
    conferir(nome + ': "Para pesquisar" abre ao toque', (await pesq.evaluate((x) => x.open)) && (await pesq.locator('.chip').first().isVisible()));
    const baixos2 = (await controles(p)).filter((c) => c.h < 44);
    conferir(nome + ': aberto, os termos também têm 44 px', !baixos2.length && (await controles(p)).length > nBotoes, JSON.stringify(baixos2));

    // No fim da rolagem, o botão continua no lugar e não cobre a última linha
    await p.evaluate(() => { const s = document.getElementById('sessao'); s.scrollTop = s.scrollHeight; });
    const bt2 = await caixa(p, '#sessao [data-acao="proximo"]'), barra = await caixa(p, '#sessao .avancar-fixo'), ult = await caixa(p, '#sessao .explica [data-acao="contestar"]');
    conferir(nome + ': rolando, o botão continua no rodapé', Math.abs(bt2.top - bt.top) < 1, bt.top + ' → ' + bt2.top);
    conferir(nome + ': no fim, o botão não cobre o conteúdo', ult.bottom <= barra.top, ult.bottom + ' × ' + barra.top);
    await p.screenshot({ path: foto('depois-da-resposta-fim-' + nome + '.png') });

    await cont.tap();
    await p.waitForSelector('#folha:not([hidden]) [data-acao="contestar-enviar"]');
    conferir(nome + ': "Contestar" abre o formulário ao toque', true);
    await p.click('#folha [data-acao="fechar-folha"]');
    await p.waitForSelector('#folha', { state: 'hidden' });
    conferir(nome + ': o que foi aberto continua aberto no mesmo item', await pesq.evaluate((x) => x.open));

    // A marca da causa continua funcionando
    await p.locator('#sessao .autopsia-pill[data-c="leitura"]').tap();
    conferir(nome + ': a causa marcada fica guardada', (await p.locator('#sessao .autopsia-pill[data-c="leitura"]').getAttribute('aria-pressed')) === 'true' &&
      (await p.evaluate((id) => (JSON.parse(localStorage.getItem('painel-anpd-v3')).perfil.causaErro || {})[id], id)) === 'leitura');
  });

  await passo(nome + ': item em branco, os três blocos recolhidos; Enter avança', async () => {
    await p.locator('#sessao [data-acao="proximo"]').tap();
    await p.waitForSelector('#sessao .bolha.b');
    conferir(nome + ': no item seguinte, a barra some até a resposta', !(await p.locator('#sessao .avancar-fixo').count()));
    await p.click('#sessao .bolha.b');
    await p.waitForSelector('#sessao .veredito.defesa');
    const dets = p.locator('#sessao .explica details.det-extra');
    const causa = p.locator('#sessao .explica details.det-extra', { hasText: 'Por que ficou em branco?' });
    conferir(nome + ': pesquisar e causa recolhidos, contestar numa linha', (await dets.count()) === 2 && (await dets.evaluateAll((l) => l.every((x) => !x.open))) && (await causa.count()) === 1 &&
      !(await p.locator('#sessao .autopsia-pill:visible').count()) && (await p.locator('#sessao .explica [data-acao="contestar"]:visible').count()) === 1);
    const baixos = (await controles(p)).filter((c) => c.h < 44);
    conferir(nome + ': nenhum controle visível com menos de 44 px', !baixos.length, JSON.stringify(baixos));
    await causa.locator('summary').tap();
    conferir(nome + ': a causa abre ao toque, com as cinco opções', (await p.locator('#sessao .autopsia-pill:visible').count()) === 5);
    const bt = await caixa(p, '#sessao [data-acao="proximo"]');
    conferir(nome + ': último item: "Ver resultado" inteiro na tela', bt.bottom <= ALT && /Ver resultado/.test(await p.textContent('#sessao [data-acao="proximo"]')), JSON.stringify(bt));
    await p.keyboard.press('Enter');
    await p.waitForSelector('#sessao [data-acao="fechar-sessao"]');
    conferir(nome + ': no resultado, sem barra de avançar', !(await p.locator('#sessao .avancar-fixo').count()) && !(await p.locator('#sessao.com-avancar').count()));
  });

  await passo(nome + ': item revisto na folha, sem resposta, mantém o gabarito no rótulo', async () => {
    await p.click('#sessao [data-acao="fechar-sessao"]');
    await p.evaluate((id) => { const b = document.createElement('button'); b.dataset.acao = 'revisar-item'; b.dataset.q = id; b.hidden = true; document.getElementById('conteudo').appendChild(b); b.click(); b.remove(); }, A.id);
    await p.waitForSelector('#folha:not([hidden]) .explica');
    const txt = await p.evaluate(() => document.querySelector('#folha .folha-painel').innerText);
    conferir(nome + ': na folha, o gabarito é dito uma vez', (txt.match(/gabarito/gi) || []).length === 1, String((txt.match(/gabarito/gi) || []).length));
  });
  await ctx.close();
}

await browser.close();
fim(erros);
