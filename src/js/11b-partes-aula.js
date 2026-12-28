/* ================= Partes de aula com modelo, contraste e treino ================= */
// Três tipos de parte opcionais da aula (dados/trilhas.json, licao.partes), criados para a trilha de redação oficial,
// em que se aprende vendo o documento, e não lendo sobre ele. Aula que não usa esses campos não muda.
//   par    [{ nao, sim, porque }]: o mesmo trecho escrito errado e certo, lado a lado (empilhados no celular)
//   modelo { linhas: [{ n, texto, alinh, nota, erro }] }: documento diagramado; a linha com número (n) abre a nota ao
//          toque. Com `ache: true` na parte e ao menos uma linha com `erro`, vira o exercício "ache o erro"
//   itens  [id, ...]: itens do banco respondidos ali mesmo, em certo ou errado; a resposta é gravada por registrar(),
//          a mesma função da sessão (nível, revisão espaçada, números do dia)
const ALINH_MODELO = new Set(['esq', 'dir', 'centro', 'just']);
let nModeloAula = 0;
// Respostas dadas dentro da aula desde que o app abriu: o item respondido continua mostrando o comentário se a tela
// for redesenhada, e um segundo toque no mesmo item não grava outra resposta
const AULA_RESP = new Map();
// Texto do documento-modelo: escapado, com **negrito** e quebra de linha
function textoModelo(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>'); }
function htmlParAula(par) {
  return (par || []).map((x) => '<div class="par-aula"><div class="par-cx par-nao"><span class="rotulo">Assim não</span><p>' + textoModelo(x.nao) + '</p></div>' +
    '<div class="par-cx par-sim"><span class="rotulo">Assim sim</span><p>' + textoModelo(x.sim) + '</p></div>' +
    (x.porque ? '<p class="par-porque">' + grifarProsa(x.porque) + '</p>' : '') + '</div>').join('');
}
function htmlModeloAula(modelo, ache) {
  const linhas = (modelo && modelo.linhas) || [];
  if (!linhas.length) return '';
  const erros = linhas.filter((l) => l.erro).length, jogo = !!ache && erros > 0, base = 'mod-' + (++nModeloAula);
  const corpo = linhas.map((l, i) => {
    const cls = 'mod-linha al-' + (ALINH_MODELO.has(l.alinh) ? l.alinh : 'esq'), txt = '<span class="mod-txt">' + textoModelo(l.texto) + '</span>', id = base + '-' + i;
    if (jogo) {
      return '<button type="button" class="' + cls + '" data-acao="modelo-ache"' + (l.erro ? ' data-erro="1"' : '') + ' aria-expanded="false" aria-controls="' + id + '">' + txt + '</button>' +
        '<div class="mod-nota ' + (l.erro ? 'eh-erro' : 'eh-certo') + '" id="' + id + '" hidden>' +
        (l.erro ? '<b>Erro achado.</b> ' + grifarProsa(l.erro) : '<b>Aqui está certo.</b>' + (l.nota ? ' ' + grifarProsa(l.nota) : '')) + '</div>';
    }
    if (l.n == null || !l.nota) return '<div class="' + cls + '">' + txt + '</div>';
    return '<button type="button" class="' + cls + ' tem-nota" data-acao="modelo-nota" aria-expanded="false" aria-controls="' + id + '"><span class="mod-marca">' + esc(l.n) + '</span>' + txt + '</button>' +
      '<div class="mod-nota" id="' + id + '" hidden><b>' + esc(l.n) + '.</b> ' + grifarProsa(l.nota) + '</div>';
  }).join('');
  if (!jogo) {
    return '<figure class="modelo"><figcaption><span class="rotulo">' + esc(modelo.titulo || 'Documento-modelo') + '</span><span class="pequeno mudo">Toque num número para ver a regra daquela parte.</span></figcaption>' +
      '<div class="folha-of">' + corpo + '</div></figure>';
  }
  return '<figure class="modelo ache" data-erros="' + erros + '"><figcaption><span class="rotulo">' + esc(modelo.titulo || 'Ache o erro') + '</span><span class="pequeno mudo">Há ' +
    (erros === 1 ? 'um erro' : erros + ' erros') + '. Toque na linha que estiver errada.</span></figcaption>' +
    '<p class="ache-placar" role="status">0 de ' + erros + (erros === 1 ? ' erro achado' : ' erros achados') + '</p><div class="folha-of">' + corpo + '</div>' +
    '<div class="linha-btns ache-btns"><button type="button" class="btn pequeno" data-acao="modelo-ache-ver">Mostrar os erros</button></div></figure>';
}
function htmlItemAula(q, resp) {
  const cab = '<div class="ia-cab">' + seloReal(q) + (q.pv ? '<span class="pequeno mudo">' + esc(q.pv) + '</span>' : '') + '</div>' +
    (q.cm ? '<p class="comando">' + esc(q.cm) + '</p>' : '') + '<p class="enunciado">' + esc(q.e) + '</p>' + notaEstadosItem(q);
  if (!resp) {
    return '<div class="item-aula" data-q="' + esc(q.id) + '">' + cab + '<div class="ia-btns">' +
      '<button type="button" class="btn ia-c" data-acao="aula-item" data-q="' + esc(q.id) + '" data-r="C">Certo</button>' +
      '<button type="button" class="btn ia-e" data-acao="aula-item" data-q="' + esc(q.id) + '" data-r="E">Errado</button></div></div>';
  }
  return '<div class="item-aula respondido" data-q="' + esc(q.id) + '" tabindex="-1">' + cab + '<div class="veredito ' + (resp === q.g ? 'ok' : 'no') + '" role="status"><span>' +
    (resp === q.g ? 'Acertou. ' : 'Errou. ') + 'Você marcou ' + esc(nomeResp(q, resp)) + '. Gabarito: ' + esc(nomeGab(q).toUpperCase()) + '.</span></div>' +
    comentarioHtml(q.c) + (q.r ? '<p class="pequeno mudo ia-fonte">Fonte: ' + esc(q.r) + '</p>' : '') + '</div>';
}
// Só itens de certo ou errado que ainda existem no banco: id que saiu do banco some sem erro
function htmlItensAula(ids) {
  const qs = (ids || []).map((id) => QI.get(id)).filter((q) => q && !q.al);
  if (!qs.length) return '';
  return '<div class="itens-aula"><span class="rotulo">Agora você · ' + (qs.length === 1 ? '1 item' : qs.length + ' itens') + ' de prova</span>' +
    '<p class="pequeno mudo">Responda antes de seguir: a resposta conta como as da sessão e o item volta na revisão.</p>' +
    qs.map((q) => htmlItemAula(q, AULA_RESP.get(q.id))).join('') + '</div>';
}
// Toque no número do modelo: abre ou fecha a nota daquela linha
function tocarMarcaModelo(alvo) {
  const nota = document.getElementById(alvo.getAttribute('aria-controls'));
  if (!nota) return;
  const abrir = nota.hidden;
  nota.hidden = !abrir;
  alvo.setAttribute('aria-expanded', String(abrir));
  alvo.classList.toggle('aberta', abrir);
}
function placarAche(fig) {
  const total = Number(fig.dataset.erros) || 0, n = fig.querySelectorAll('.mod-linha.achado').length, el = fig.querySelector('.ache-placar');
  if (el) el.textContent = fig.dataset.mostrado ? (total === 1 ? 'O erro está marcado.' : 'Os ' + total + ' erros estão marcados.') : n >= total ? (total === 1 ? 'Você achou o erro.' : 'Você achou os ' + total + ' erros.') : n + ' de ' + total + (total === 1 ? ' erro achado' : ' erros achados');
  fig.classList.toggle('completo', n >= total);
}
function abrirLinhaAche(linha) {
  const nota = document.getElementById(linha.getAttribute('aria-controls'));
  if (nota) nota.hidden = false;
  linha.setAttribute('aria-expanded', 'true');
  linha.classList.add(linha.dataset.erro ? 'achado' : 'conferida');
}
// Ache o erro: a linha errada fica marcada com a explicação; a linha certa responde "aqui está certo"
function tocarLinhaAche(alvo) {
  const fig = alvo.closest('.modelo');
  if (!fig) return;
  abrirLinhaAche(alvo);
  placarAche(fig);
}
function mostrarErrosAche(alvo) {
  const fig = alvo.closest('.modelo');
  if (!fig) return;
  if (fig.querySelectorAll('.mod-linha.achado').length < (Number(fig.dataset.erros) || 0)) fig.dataset.mostrado = '1';
  fig.querySelectorAll('.mod-linha[data-erro]').forEach(abrirLinhaAche);
  placarAche(fig);
}
// Resposta a um item embutido na aula: grava pelo mesmo caminho da sessão (registrar) e troca o cartão pelo comentário.
// Uma resposta por item: o segundo toque, ou o toque no outro botão, não grava de novo
function responderItemAula(alvo) {
  const q = QI.get(alvo.dataset.q), resp = alvo.dataset.r;
  if (!q || q.al || sessao || AULA_RESP.has(q.id) || (resp !== 'C' && resp !== 'E')) return;
  AULA_RESP.set(q.id, resp);
  const ok = registrar(q, resp, false);
  if (ok) ganharXP(xpAcerto(q, 0, 'treino'));
  tocar(ok ? 'acerto' : 'erro');
  verificarMeta();
  verificarConquistas({ respondeu: true });
  Store.salvar('perfil', 'itens', 'pesquisa');
  const cx = alvo.closest('.item-aula');
  if (!cx) return;
  cx.insertAdjacentHTML('afterend', htmlItemAula(q, resp));
  const novo = cx.nextElementSibling;
  cx.remove();
  if (novo) try { novo.focus({ preventScroll: true }); } catch (e) { /* segue */ }
}
