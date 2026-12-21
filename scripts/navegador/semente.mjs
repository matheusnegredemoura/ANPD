// Semente comum dos testes do mentor (dose.mjs, padrao.mjs, anistia.mjs, cansaco-sessao.mjs): abre o app num
// celular, na hora pedida do dia de hoje, com os itens dados já respondidos e o "Mais do dia" aberto ou recolhido.
import { APP, vigiarErros } from './comum.mjs';
import { montarDados } from '../build.mjs';

let dados = null;
export function banco() {
  if (dados) return dados;
  const d = montarDados(), disc = new Map(d.blocos.map((b) => [b.id, b.disciplina]));
  dados = { d, Q: d.questoes, QI: new Map(d.questoes.map((q) => [q.id, q])), disc: (q) => disc.get(q.b) };
  return dados;
}
// Itens de certo ou errado, sem texto de apoio, com ponto (artigo ou aula) diferente entre si
export function itensDistintos(filtro, n, usados = new Set()) {
  const { Q } = banco(), pontos = new Set(), out = [];
  for (const q of Q) {
    if (out.length >= n) break;
    if (q.al || q.ap != null || usados.has(q.id) || !filtro(q)) continue;
    const k = q.art ? q.l + ':' + q.art : q.tm ? 'tm:' + q.tm : null;
    if (!k || pontos.has(k)) continue;
    pontos.add(k); usados.add(q.id); out.push(q);
  }
  return out;
}
// itens: { id: [nível, próxima - hoje, acertos, erros, último - hoje, dúvidaAcerto, dúvidaErro, primeiroOk] } (as
// datas são relativas a hoje); perfilExtra: campos somados ao perfil, com feitos e dias relativos ({ hoje: {...} })
export async function abrirSemeado(browser, { hora = 7, minuto = 30, itens = {}, perfilExtra = {}, maisDia = false, ui = {}, cards = {}, largura = 400, altura = 860, tema = null, diasAFrente = 0 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema === 'escuro' ? 'dark' : 'light' });
  const t = new Date();
  t.setDate(t.getDate() + diasAFrente);
  t.setHours(hora, minuto, 0, 0);
  await ctx.clock.install({ time: t });
  await ctx.addInitScript(({ itens, perfilExtra, maisDia, ui, cards }) => {
    if (sessionStorage.getItem('semeado')) return;
    sessionStorage.setItem('semeado', '1');
    const agora = new Date(), hoje = Math.round(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 86400000);
    const iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
    const its = {};
    for (const [id, r] of Object.entries(itens)) its[id] = [r[0], hoje + r[1], r[2], r[3], hoje + r[4], r[5] || 0, r[6] || 0, r[7] == null ? 1 : r[7]];
    // Cards: [vence em (dias a partir de hoje), etapa, facilidade, repetições, lapsos, visto em (dias)]
    const cs = {};
    for (const [id, r] of Object.entries(cards)) cs[id] = [hoje + r[0], r[1], r[2], r[3], r[4] || 0, hoje + r[5]];
    const feitos = {};
    for (const [k, v] of Object.entries(perfilExtra.feitos || {})) feitos[k.replace('{hoje}', iso(hoje))] = v;
    const dias = {};
    for (const [k, v] of Object.entries(perfilExtra.dias || {})) dias[k === 'hoje' ? iso(hoje) : k] = v;
    const perfil = Object.assign({ xp: 0, meta: 30, novosCards: 20, intercaladas: 20, melhorSeq: 0, conq: {}, recordes: { combo: 0, relampago: 0 }, status: {}, lidos: {}, saidos: 0, criado: iso(hoje - 30) }, perfilExtra, { feitos, dias });
    localStorage.setItem('painel-anpd-v3', JSON.stringify({ perfil, itens: its, cards: cs, simulados: [], pesquisa: {}, disc: {}, t: {} }));
    localStorage.setItem('painel-anpd-ui', JSON.stringify(Object.assign({ vista: 'hoje', maisDia }, ui)));
  }, { itens, perfilExtra, maisDia, ui, cards });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const erros = [];
  vigiarErros(p, erros);
  await p.goto(APP);
  await p.waitForSelector('.aba');
  await p.waitForTimeout(400);
  return { ctx, p, erros };
}
// Responde o item da tela pelo gabarito (certo = true) ou contra ele
export async function responderItem(p, certo) {
  const { QI } = banco();
  const id = (await p.textContent('#sessao .item-num')).trim(), q = QI.get(id);
  if (q && q.al) { const i = 'ABCDE'.indexOf(q.g); await p.locator('button.alt').nth(certo ? i : (i + 1) % q.al.length).click(); }
  else await p.click(q && (q.g === 'C') === certo ? '.bolha.c' : '.bolha.e');
  await p.waitForSelector('#sessao .veredito');
  return id;
}
