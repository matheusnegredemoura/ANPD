/* ================= Aula longa em etapas ================= */
// Aula com AULA_ETAPAS_MIN partes ou mais (até dez telas de rolagem no celular) é lida uma parte por vez, na mesma
// tela: "Parte 2 de 6", Continuar e Anterior. Todas as partes ficam no documento (o CSS mostra só a atual): as caixas
// de artigo, o documento-modelo e os itens respondidos na aula seguem valendo ao andar. A ideia central e o mapa
// abrem a primeira parte; o que vem depois da aula (pontos-chave, "Seguir") aparece na última. "Ver a aula inteira"
// mostra tudo de uma vez, como antes. Aula curta não muda.
//
// Onde a pessoa parou vai para a conta (S.perfil.aulaPos: id da aula -> [índice da parte, momento, total de partes]), para a aula
// começada no celular continuar no computador: em 02/01/2027, sete minutos de aula ficaram sem chegar ao fim. A escolha
// de ler a aula inteira ('tudo') fica só neste aparelho (CHAVE_AULA). Aula terminada recomeça da primeira parte.
//
// Aula lida: abrir a aula marcava a leitura (ponto lido, subtema estudado, aula do dia). Na aula em etapas, as mesmas
// marcas ficam para a chegada à última parte (ou para "Ver a aula inteira"): quem para no meio encontra a aula ainda
// por fazer no roteiro e volta à parte em que parou.
const AULA_ETAPAS_MIN = 4, CHAVE_AULA = 'painel-anpd-aula';
let posAula = null;
// Marcas que cada caminho de abertura pediu, à espera do fim da leitura (id -> { estudado, hoje, dia })
const AULA_PENDENTE = new Map();
function posicoesAula() { return posAula || (posAula = lerLS(CHAVE_AULA) || {}); }
function guardarPosAula(id, v, n) {
  const p = posicoesAula(); p[id] = v; gravarLS(CHAVE_AULA, p);
  if (typeof v !== 'number') return;
  (S.perfil.aulaPos || (S.perfil.aulaPos = {}))[id] = [v, Date.now(), n];
  Store.salvar('perfil');
}
function posDaAula(id) {
  const aqui = posicoesAula()[id], conta = (S.perfil.aulaPos || {})[id];
  return aqui === 'tudo' ? aqui : conta ? Number(conta[0]) || 0 : aqui;
}
// Aula deixada no meio: { k, n } com a parte em que parou (k a partir de 1); null se não começou ou já terminou
function aulaNoMeio(st) {
  const pos = posDaAula(st.id), n = ((S.perfil.aulaPos || {})[st.id] || [])[2] || 0;
  return n >= AULA_ETAPAS_MIN && pos > 0 && pos < n - 1 ? { k: Math.floor(pos) + 1, n } : null;
}
function rotuloEtapa(k, n) { return 'Parte ' + (k + 1) + ' de ' + n; }
function topoEtapas(k, n, inteira) {
  return inteira ? '<span class="rotulo">Aula inteira · ' + n + ' partes</span><button type="button" class="linkish pequeno" data-acao="aula-em-partes">Ler em partes</button>'
    : '<span class="rotulo etapas-ind">' + rotuloEtapa(k, n) + '</span><button type="button" class="linkish pequeno" data-acao="aula-inteira">Ver a aula inteira</button>';
}
function navEtapas(k, n) {
  return (k > 0 ? '<button type="button" class="btn" data-acao="aula-parte" data-d="-1">‹ Anterior</button>' : '') +
    (k < n - 1 ? '<button type="button" class="btn primario" data-acao="aula-parte" data-d="1">Continuar · parte ' + (k + 2) + ' de ' + n + '</button>' : '');
}
// Monta a aula: `cabeca` é a ideia central com o mapa; `partes`, o HTML de cada parte (as vazias já fora)
function htmlAulaEmEtapas(id, cabeca, partes) {
  const n = partes.length;
  if (n < AULA_ETAPAS_MIN) return '<div class="texto-aula licao">' + cabeca + partes.join('') + '</div>';
  const pos = posDaAula(id), inteira = pos === 'tudo';
  // Terminada (última parte) ou sem registro: começa da primeira
  const k = inteira || !(pos > 0) || pos >= n - 1 ? 0 : Math.floor(pos);
  return '<div class="texto-aula licao' + (inteira ? '' : ' etapas') + '" data-aula="' + esc(id) + '" data-n="' + n + '" data-parte="' + k + '">' +
    '<div class="etapas-topo" role="status">' + topoEtapas(k, n, inteira) + '</div>' + cabeca +
    partes.map((h, i) => (i === k ? h.replace('<section class="parte"', '<section class="parte atual"') : h)).join('') +
    '<div class="linha-btns etapas-nav">' + navEtapas(k, n) + '</div></div>';
}
function marcarAulaLida(id, o) {
  notarLeitura('tm:' + id);
  if (o.estudado) marcarEstudado(id);
  if (o.hoje && !S.perfil.feitos['aula:' + hojeISO()]) S.perfil.feitos['aula:' + hojeISO()] = 1;
  if (o.dia) { const dia = DIAS.find((d) => d.data === hojeISO()); if (dia && dia.st === id && !S.perfil.feitos['aula:' + dia.data]) S.perfil.feitos['aula:' + dia.data] = 1; }
  Store.salvar('perfil');
}
// Chamado por quem abre a aula, com ela já na tela (`onde`: o cartão ou a folha). Aula inteira à vista: marca na hora,
// como sempre; em etapas, guarda o pedido para o fim
function aoAbrirAula(id, o, onde) {
  const el = (onde || document).querySelector('.licao.etapas[data-aula="' + id + '"]');
  if (!el) { AULA_PENDENTE.delete(id); marcarAulaLida(id, o || {}); return; }
  AULA_PENDENTE.set(id, Object.assign({}, AULA_PENDENTE.get(id), o));
}
// Fim da leitura em etapas. Sem pedido guardado (a aula foi lida na página do subtema, aberta sem o botão da aula),
// chegar ao fim vale como abrir a aula por ele: subtema estudado e aula do dia
function fimDaAula(id) {
  const o = AULA_PENDENTE.get(id) || { estudado: true, dia: true };
  AULA_PENDENTE.delete(id);
  marcarAulaLida(id, o);
  if (UI.vista === 'hoje' && !sessao) renderHoje();
}
function mostrarParteAula(el, k) {
  const n = Number(el.dataset.n), secs = [...el.querySelectorAll(':scope > section.parte')];
  k = Math.max(0, Math.min(n - 1, k));
  secs.forEach((s, i) => s.classList.toggle('atual', i === k));
  el.dataset.parte = String(k);
  el.classList.toggle('no-fim', k === n - 1);
  el.querySelector(':scope > .etapas-topo').innerHTML = topoEtapas(k, n, false);
  el.querySelector(':scope > .etapas-nav').innerHTML = navEtapas(k, n);
  guardarPosAula(el.dataset.aula, k, n);
  // A parte nova começa no alto da tela (da página ou da folha), com o foco no título dela
  const topo = el.querySelector(':scope > .etapas-topo'), h = secs[k] && secs[k].querySelector('h3');
  try { topo.scrollIntoView({ block: 'start' }); } catch (e) { /* segue */ }
  if (h) { h.tabIndex = -1; try { h.focus({ preventScroll: true }); } catch (e) { /* segue */ } }
  if (k === n - 1) fimDaAula(el.dataset.aula);
}
function andarAula(alvo) {
  const el = alvo.closest('.licao.etapas');
  if (el) mostrarParteAula(el, Number(el.dataset.parte) + Number(alvo.dataset.d || 1));
}
function verAulaInteira(alvo) {
  const el = alvo.closest('.licao');
  if (!el) return;
  el.classList.remove('etapas');
  el.querySelector(':scope > .etapas-topo').innerHTML = topoEtapas(0, Number(el.dataset.n), true);
  guardarPosAula(el.dataset.aula, 'tudo');
  fimDaAula(el.dataset.aula);
}
function lerAulaEmPartes(alvo) {
  const el = alvo.closest('.licao');
  if (!el) return;
  el.classList.add('etapas');
  mostrarParteAula(el, 0);
}
