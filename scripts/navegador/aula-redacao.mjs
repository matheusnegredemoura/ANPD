// Trilha de redação oficial: a aula do padrão ofício (ro-oficio) tem o ofício-modelo anotado (o número abre a regra da
// parte), o exercício "ache o erro" (três linhas erradas) e três itens de prova respondidos ali mesmo, com a resposta
// gravada uma única vez pelo mesmo caminho da sessão. Nada estoura a largura do celular, no tema claro e no escuro, e
// uma aula antiga (ep-fundamentos), que não usa as partes novas, abre como antes.
import { readFileSync } from 'node:fs';
import { APP, abrirNavegador, foto, placar, vigiarErros } from './comum.mjs';

const trilhas = JSON.parse(readFileSync(new URL('../../dados/trilhas.json', import.meta.url), 'utf8')).trilhas;
const subtema = (id) => trilhas.flatMap((t) => t.subtemas).find((st) => st.id === id);
const oficio = subtema('ro-oficio');
const embutidos = oficio.licao.partes.flatMap((p) => p.itens || []);
const nErros = oficio.licao.partes.find((p) => p.ache).modelo.linhas.filter((l) => l.erro).length;

const browser = await abrirNavegador();
const { conferir, fim } = placar();
const erros = [];
const guardado = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}'); return { itens: s.itens || {}, dias: (s.perfil || {}).dias || {} }; });

async function abrirSubtema(tema, id) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: tema });
  const p = await ctx.newPage();
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForTimeout(400);
  await p.click('.aba[data-vista="mais"]');
  await p.click('[data-acao="mais"][data-sub="menu"]').catch(() => {});
  await p.click('.menu-mais [data-sub="trilha"]');
  await p.locator('[data-acao="subtema"][data-st="' + id + '"]').click();
  await p.waitForSelector('#aula-' + id + ' .licao');
  // Aula longa abre em etapas (aula-etapas.mjs confere o passo a passo); aqui as partes são conferidas com a aula inteira
  const inteira = p.locator('#aula-' + id + ' [data-acao="aula-inteira"]');
  if (await inteira.count()) await inteira.click();
  return { ctx, p };
}
const semEstouro = (p) => p.evaluate(() => {
  const sobra = document.documentElement.scrollWidth - innerWidth;
  const vaza = [...document.querySelectorAll('.folha-of, .par-cx, .item-aula, .mod-nota')].filter((el) => el.offsetParent && (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 0.5)).length;
  return { sobra, vaza };
});

for (const tema of ['light', 'dark']) {
  const nome = tema === 'light' ? 'claro' : 'escuro';
  const { ctx, p } = await abrirSubtema(tema, 'ro-oficio');
  const aula = p.locator('#aula-ro-oficio');
  const modelo = aula.locator('.modelo:not(.ache)').first(), ache = aula.locator('.modelo.ache');
  conferir(nome + ': a aula traz o ofício-modelo e o "ache o erro"', (await modelo.count()) === 1 && (await ache.count()) === 1);

  // Marcador numerado: abre a regra daquela parte; o segundo toque fecha
  const marca = modelo.locator('.mod-linha.tem-nota', { hasText: 'Brasília, 3 de março de 2026.' });
  const nota = p.locator('#' + (await marca.getAttribute('aria-controls')));
  conferir(nome + ': a nota do marcador começa fechada', !(await nota.isVisible()));
  await marca.click();
  conferir(nome + ': tocar no número de local e data mostra a regra (à direita, sem sigla do estado)', (await nota.isVisible()) && /direita/.test(await nota.textContent()) && /sigla do estado/.test(await nota.textContent()));
  const caixas = await p.evaluate(() => {
    const f = document.querySelector('.modelo:not(.ache) .folha-of').getBoundingClientRect();
    const dir = [...document.querySelectorAll('.modelo:not(.ache) .mod-linha.al-dir .mod-txt')].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); })[0];
    return { meio: f.left + f.width / 2, esq: dir.left, dir: dir.right, borda: f.right };
  });
  conferir(nome + ': local e data ficam de fato à direita da folha', caixas.esq > caixas.meio - 40 && caixas.borda - caixas.dir < 30, JSON.stringify(caixas));
  // Capturas do tamanho da tela do celular, com o elemento no alto (abaixo da barra do app)
  const fotoDaTela = async (alvo, arq) => { await alvo.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70)); await p.waitForTimeout(150); await p.screenshot({ path: foto(arq) }); };
  await fotoDaTela(modelo, 'aula-redacao-modelo-' + nome + '.png');
  await marca.click();
  conferir(nome + ': o segundo toque fecha a nota', !(await nota.isVisible()));

  // Ache o erro: linha certa responde "aqui está certo" e não conta; as erradas contam até fechar o placar
  const placarAche = ache.locator('.ache-placar');
  conferir(nome + ': o placar começa em 0 de ' + nErros, new RegExp('^0 de ' + nErros).test((await placarAche.textContent()).trim()), await placarAche.textContent());
  const certa = ache.locator('.mod-linha:not([data-erro])', { hasText: 'OFÍCIO Nº' });
  await certa.click();
  const notaCerta = p.locator('#' + (await certa.getAttribute('aria-controls')));
  conferir(nome + ': linha certa responde "Aqui está certo" e o placar não anda', (await notaCerta.isVisible()) && /Aqui está certo/.test(await notaCerta.textContent()) && /^0 de/.test((await placarAche.textContent()).trim()));
  const erradas = ache.locator('.mod-linha[data-erro]');
  conferir(nome + ': o exercício tem ' + nErros + ' linhas erradas', (await erradas.count()) === nErros, String(await erradas.count()));
  await erradas.first().click();
  await erradas.first().click();
  conferir(nome + ': achar um erro conta uma vez, mesmo com dois toques', /^1 de/.test((await placarAche.textContent()).trim()), await placarAche.textContent());
  const notaErro = p.locator('#' + (await erradas.first().getAttribute('aria-controls')));
  conferir(nome + ': a linha errada mostra a explicação', (await notaErro.isVisible()) && /sigla do estado/.test(await notaErro.textContent()), await notaErro.textContent());
  for (let i = 1; i < nErros; i++) await erradas.nth(i).click();
  conferir(nome + ': com todos achados, o placar fecha', new RegExp('achou os ' + nErros + ' erros').test(await placarAche.textContent()), await placarAche.textContent());
  await fotoDaTela(ache, 'aula-redacao-ache-' + nome + '.png');

  // Item embutido: responde ali mesmo; a resposta entra no registro do item e nos números do dia uma única vez
  const antes = await guardado(p);
  const id = embutidos[0], cartao = aula.locator('.item-aula[data-q="' + id + '"]');
  conferir(nome + ': os ' + embutidos.length + ' itens embutidos aparecem com Certo e Errado', (await aula.locator('.item-aula').count()) === embutidos.length && (await aula.locator('[data-acao="aula-item"]').count()) === embutidos.length * 2);
  conferir(nome + ': o item ainda não tem resposta', !antes.itens[id]);
  // dois toques seguidos, um em cada botão, antes de a tela mudar: só o primeiro vale
  await p.evaluate((q) => { const [c, e] = document.querySelectorAll('.item-aula[data-q="' + q + '"] [data-acao="aula-item"]'); c.click(); e.click(); }, id);
  await p.waitForSelector('.item-aula.respondido[data-q="' + id + '"] .veredito');
  await p.waitForFunction((q) => !!(JSON.parse(localStorage.getItem('painel-anpd-v3') || '{}').itens || {})[q], id, { timeout: 5000 }).catch(() => {});
  const depois = await guardado(p), r = depois.itens[id] || [], somaDia = (d) => Object.values(d).reduce((s, x) => s + (x.r || 0), 0);
  conferir(nome + ': a resposta foi registrada uma única vez', (r[2] || 0) + (r[3] || 0) === 1 && somaDia(depois.dias) - somaDia(antes.dias) === 1, JSON.stringify(r) + ' dia ' + somaDia(antes.dias) + '→' + somaDia(depois.dias));
  conferir(nome + ': o item entra na revisão espaçada (próxima data marcada)', r[1] > 0 && r[4] > 0, JSON.stringify(r));
  const texto = (await cartao.textContent()).replace(/\s+/g, ' ');
  conferir(nome + ': depois da resposta aparecem o gabarito e o comentário, sem botões', /Gabarito: (CERTO|ERRADO)/.test(texto) && (await cartao.locator('.coment').count()) === 1 && (await cartao.locator('[data-acao="aula-item"]').count()) === 0, texto.slice(0, 160));
  const est = await semEstouro(p);
  conferir(nome + ': nada estoura a largura do celular', est.sobra <= 0 && est.vaza === 0, JSON.stringify(est));
  await p.locator('#aula-ro-oficio').screenshot({ path: foto('aula-redacao-oficio-' + nome + '.png') });
  await ctx.close();
}

// As outras duas aulas da trilha: pares "assim não / assim sim" e itens embutidos, sem estouro
for (const id of ['ro-atributos', 'ro-tratamento']) {
  const { ctx, p } = await abrirSubtema('light', id);
  const st = subtema(id), nPares = st.licao.partes.reduce((s, x) => s + (x.par || []).length, 0);
  conferir(id + ': ' + nPares + ' pares "assim não / assim sim"', (await p.locator('#aula-' + id + ' .par-aula').count()) === nPares && nPares >= 5, String(await p.locator('#aula-' + id + ' .par-aula').count()));
  conferir(id + ': três itens embutidos', (await p.locator('#aula-' + id + ' .item-aula').count()) === 3);
  const est = await semEstouro(p);
  conferir(id + ': nada estoura a largura do celular', est.sobra <= 0 && est.vaza === 0, JSON.stringify(est));
  await p.locator('#aula-' + id).screenshot({ path: foto('aula-redacao-' + id + '.png') });
  await ctx.close();
}

// Aula antiga: nenhuma parte nova, uma seção por parte da lição
{
  const { ctx, p } = await abrirSubtema('light', 'ep-fundamentos');
  const st = subtema('ep-fundamentos');
  conferir('aula antiga (ep-fundamentos) não ganha par, modelo nem item embutido', (await p.locator('#aula-ep-fundamentos :is(.par-aula, .modelo, .itens-aula)').count()) === 0);
  conferir('aula antiga mantém uma seção por parte (' + st.licao.partes.length + ')', (await p.locator('#aula-ep-fundamentos .parte').count()) === st.licao.partes.length, String(await p.locator('#aula-ep-fundamentos .parte').count()));
  await ctx.close();
}

await browser.close();
fim(erros);
