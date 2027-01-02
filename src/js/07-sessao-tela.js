/* ================= Questões ================= */
// Redesenho de 12/2026: no topo, escolhas prontas em cartões grandes (um toque, com o que é e quantos itens; as vazias
// somem); abaixo, "Personalizar", recolhido, com uma linha do que está escolhido e, dentro, modo, quantidade, formato,
// quais itens e os blocos agrupados por disciplina (cada grupo recolhível, com o domínio dele). O botão de começar só
// existe com o Personalizar aberto, fixo acima da barra de abas, e diz o que vai começar. Itens reais e o guia da banca
// ficam no fim, compactos.
const NOME_MODO = { treino: 'Treino comentado', simulado: 'Simulado Cebraspe', relampago: 'Relâmpago 90 s' };
const NOME_BANCA = { todas: 'todos os formatos', cebraspe: 'só certo ou errado', reais: 'só itens de prova', ineditas: 'só itens do painel', multipla: 'só múltipla escolha' };
const NOME_FILTRO = { mistas: 'vencidas e inéditas', novas: 'só inéditas', erradas: 'só as que já errei' };
function personalizarAberto() { return !!UI.qPers; }
function resumoPersonalizar(usarProva) {
  const m = UI.modo, partes = [{ treino: 'Treino', simulado: 'Simulado', relampago: 'Relâmpago' }[m]];
  if (m === 'relampago') partes.push('90 s'); else partes.push(UI.n + ' itens', NOME_BANCA[UI.filtroBanca || 'todas']);
  if (m === 'treino') partes.push(NOME_FILTRO[UI.filtro] || '');
  partes.push(usarProva ? 'prova completa' : UI.blocos.length ? pl(UI.blocos.length, 'bloco', 'blocos') : 'banco inteiro');
  return partes.filter(Boolean).join(' · ');
}
function rotuloComecar(usarProva) {
  return UI.modo === 'relampago' ? 'Começar · relâmpago de 90 s' : UI.modo === 'simulado' ? 'Começar · simulado de ' + UI.n + ' itens' + (usarProva ? ' (prova completa)' : '') : 'Começar · ' + UI.n + ' itens de treino';
}
// Um cartão de escolha pronta: título, o que é e, à direita, quantos itens
function escolha(attrs, tit, sub, num, cls) {
  return '<button class="escolha' + (cls ? ' ' + cls : '') + '" ' + attrs + '><span class="escolha-txt"><b>' + esc(tit) + '</b><span>' + esc(sub) + '</span></span>' + (num != null ? '<span class="escolha-num">' + esc(typeof num === 'number' ? fmtNum(num) : String(num)) + '</span>' : '') + '<span class="escolha-seta" aria-hidden="true">›</span></button>';
}
function escolhasProntas() {
  const h = hojeISO(), nErr = Q.filter((q) => { const r = rec(q.id); return r && r[3] > 0 && !SEM_REPETICAO.has(q.id); }).length;
  const nReais = REAIS.filter((q) => !q.al && inedito(q)).length;
  const ctx = contextoHoje(), doDia = ctx.tipo === 'dia' && blocosDoDia(ctx.dia).length > 0;
  const bsTema = ctx.tipo === 'dia' ? (doDia ? blocosDoDia(ctx.dia) : blocosDaSemana(ctx.dia)) : P1.slice();
  const mr = maiorRetorno();
  // As sessões guardadas viram "Continuar de onde parei"; as que já têm cartão próprio abaixo aparecem nele, como Continuar
  const proprias = new Set(['rev', 'erradas', 'reais:ineditos', 'tema:' + h, 'sim:prova', 'sim:' + semanaAtual()].concat(mr ? ['disc:' + mr.d] : []));
  const guardadas = pausasVivas().filter(([k]) => !proprias.has(k));
  let html = '';
  for (const [k, p] of guardadas.slice(0, 3)) {
    html += '<div class="escolha-par">' + escolha('data-acao="retomar-pausa" data-k="' + esc(k) + '"', 'Continuar de onde parei', p.titulo + ' · ' + resumoPausa(p) + (p.data !== h ? ' · guardada em ' + fmtData(p.data, { day: '2-digit', month: '2-digit' }) : ''), null, 'continuar') +
      '<button class="linkish pequeno escolha-descartar" data-acao="descartar-pausa" data-k="' + esc(k) + '">Descartar esta sessão</button></div>';
  }
  // Ordem (12/2026): o que mais rende primeiro. A lista curta vencida (o erro que volta na hora certa), a matéria que mais
  // tira pontos e o tema do dia; depois o acervo (erradas, inéditos) e o simulado, de 30 itens por padrão: com pouco
  // tempo de estudo na semana, a prova inteira de 3h30 vira adiamento. A prova inteira fica a um toque, logo abaixo
  const venc = listaVencida().length + manutencaoHoje().length;
  if (venc) { const pv = pausaDe('rev'); html += escolha('data-acao="iniciar-revisao"', pv ? 'Continuar · lista curta' : 'Lista curta vencida', pv ? resumoPausa(pv) : 'Os erros que voltam hoje, ' + Math.min(venc, revSessao()) + ' por vez', venc, 'principal'); }
  if (mr) { const pd = pausaDe('disc:' + mr.d); html += escolha('data-acao="treinar-disciplina" data-d="' + esc(mr.d) + '"', pd ? 'Continuar · ' + mr.nome : 'A matéria que mais tira pontos', pd ? resumoPausa(pd) : mr.nome + ', ' + mr.motivo, 20); }
  if (bsTema.length) { const pt = pausaDe('tema:' + h), nome = doDia ? 'Tema de hoje' : 'Temas da semana'; html += escolha('data-acao="treinar-tema"', pt ? 'Continuar · ' + nome.toLowerCase() : nome, pt ? resumoPausa(pt) : bsTema.slice(0, 3).map(nomeBloco).join(', ') + (bsTema.length > 3 ? ' e mais ' + (bsTema.length - 3) : ''), 20); }
  if (nErr) { const pe = pausaDe('erradas'); html += escolha('data-acao="treinar-erradas"', pe ? 'Continuar · minhas erradas' : 'Minhas erradas', pe ? resumoPausa(pe) : 'Todas as que você já errou, inclusive as que já saíram da lista curta, 20 por vez', nErr); }
  if (nReais) { const pr = pausaDe('reais:ineditos'); html += escolha('data-acao="treinar-reais"', pr ? 'Continuar · itens de prova' : 'Itens de prova inéditos', pr ? resumoPausa(pr) : 'Questões de provas reais que você ainda não viu', nReais); }
  const pSim = pausaDe('sim:prova'), pSem = pausaDe('sim:' + semanaAtual()), dSim = pSem ? null : simuladoDoPlanoHoje(), pDia = dSim && pausaDe(dSim.data);
  const provaToda = '<button class="linkish pequeno escolha-descartar" data-acao="simulado-oficial-120">Ou a prova inteira: ' + TOTAL_PROVA + ' itens · ' + esc(duracaoProva()) + '</button>';
  if (dSim) html += '<div class="escolha-par">' + escolha('data-acao="simulado-semana"', pDia ? 'Continuar o simulado do dia' : 'Simulado do dia', pDia ? resumoPausa(pDia) : 'O de hoje no plano: ' + nItensDoDia(dSim) + ' itens, com tempo e nota líquida', nItensDoDia(dSim), 'principal') + (pSim || dSim.n >= TOTAL_PROVA ? '' : provaToda) + '</div>';
  if (pSim) html += escolha('data-acao="simulado-oficial-120"', 'Continuar o simulado da prova', resumoPausa(pSim), TOTAL_PROVA);
  else if (!dSim) html += '<div class="escolha-par">' + escolha('data-acao="simulado-semana"', pSem ? 'Continuar o simulado' : 'Simulado', pSem ? resumoPausa(pSem) : SIM_SEMANA_N + ' itens no formato da prova, com tempo e régua de corte', SIM_SEMANA_N) +
    provaToda + '</div>';
  return '<div class="escolhas" role="group" aria-label="Escolhas prontas">' + html + '</div>';
}
// Quantas provas inteiras inéditas a reserva garante em cada disciplina do edital, contra as que o plano ainda marca
function linhaReservaSimulado() {
  if (editalProprio()) return '';
  const r = reservaSimulado(), curtas = ESTIMATIVA_ITENS.filter((e) => r.por[e.sigla].semanas < r.sem);
  return '<p class="pequeno reserva-sim"><b>Reserva de simulado: ' + pl(r.sem, 'prova inteira garantida', 'provas inteiras garantidas') + ' por disciplina</b>' + (curtas.length ? ', exceto ' + curtas.map((e) => e.sigla + ' (' + r.por[e.sigla].semanas + ')').join(', ') : '') +
    '. Cada prova inteira do plano sai com itens inéditos guardados só para ela, nas cotas da estimativa e na ordem do caderno.</p>';
}
function renderQuestoes() {
  const modo = UI.modo;
  const ns = modo === 'simulado' ? [30, 60, 120] : [10, 20, 30, 50];
  if (!ns.includes(UI.n)) UI.n = modo === 'simulado' ? ns[0] : ns[1];
  const sel = new Set(UI.blocos);
  const pool = poolDe(UI.blocos, UI.filtroBanca);
  const usarProva = modo === 'simulado' && UI.prova === 'prova';
  const aberto = personalizarAberto();
  // Cabeçalho grande, como em Mais; a contagem do banco sobe para a linha de cima do título
  let html = '<div class="cab-grande"><span class="olho-cab"><span class="ponto-atmo" aria-hidden="true"></span>Banca Cebraspe · ' + fmtNum(Q.length) + ' questões no banco</span><h1>Questões</h1></div>' +
    cartaoBuscaQuestoes() + escolhasProntas() +
    '<div class="secao personalizar' + (aberto ? ' aberto' : '') + '"><button class="pers-cab" data-acao="personalizar" aria-expanded="' + aberto + '"><span class="pers-txt"><b>Personalizar</b><span class="pequeno mudo pers-resumo">' + esc(resumoPersonalizar(usarProva)) + '</span></span><span class="chevron" aria-hidden="true">' + (aberto ? '⌃' : '⌄') + '</span></button>';
  if (aberto) {
    html += '<div class="campo"><span class="rot">Modo</span><div class="chips" role="group" aria-label="Modo">' +
      ['treino', 'simulado', 'relampago'].map((m) => '<button class="chip" data-acao="set-modo" data-modo="' + m + '" aria-pressed="' + (modo === m) + '">' + esc(NOME_MODO[m]) + '</button>').join('') + '</div>' +
      '<p class="mudo pequeno">' + esc({
        treino: 'Gabarito, comentário, trecho da lei e termos para pesquisar logo após cada item. Primeiro vêm os itens da lista curta que vencem hoje, depois os inéditos.',
        simulado: 'Sem gabarito até entregar. Cada errada anula uma certa; em branco não pontua. No fim, você vê o resultado por disciplina e se valeu a pena chutar.',
        relampago: 'Um minuto e meio. Acerto soma, erro subtrai. Vale o recorde.',
      }[modo]) + '</p></div>';
    if (modo !== 'relampago') html += '<div class="campo"><span class="rot">Quantidade de itens</span><div class="chips">' + ns.map((n) => '<button class="chip" data-acao="set-n" data-n="' + n + '" aria-pressed="' + (UI.n === n) + '">' + n + '</button>').join('') + '</div></div>';
    // Enxuto (12/2026): à vista só o modo e a quantidade; o resto (prova completa, provas recentes, formato, quais itens
    // e os blocos) em "Mais opções", recolhido, com o aberto/fechado guardado neste aparelho como os grupos de blocos
    const opAberto = (UI.qGrupos || []).includes('_opcoes');
    html += '<details class="mais-opcoes" data-grupos="qGrupos" data-disc="_opcoes"' + (opAberto ? ' open' : '') + '><summary><b>Mais opções</b><span class="pequeno mudo">' + esc(modo === 'simulado' ? 'Prova completa, provas recentes, formato e blocos' : modo === 'treino' ? 'Formato, quais itens e blocos' : 'Blocos') + '</span></summary>';
    if (modo === 'simulado') {
      html += '<div class="cartao anpd-sim-banner">' +
        '<div class="secao-cab"><h2>Simulado no formato do edital</h2><span class="selo">' + TOTAL_PROVA + ' itens · ' + duracaoProva() + '</span></div>' +
        '<p class="pequeno"><b>' + somaItens(PROVA_BASICA) + ' itens de conhecimentos básicos</b> e <b>' + somaItens(PROVA_ESPECIFICA) + ' de específicos</b>' + (editalProprio() ? ', com os números que você informou em Ajustes' : ', como no edital do cargo 3 (item 8); a divisão por disciplina é estimativa') + '. No fim, a régua de eliminação do item 8.11.4 (nota mínima de ' + CORTES.p1 + ' nos básicos, ' + CORTES.p2 + ' nos específicos e ' + CORTES.total + ' no conjunto).</p>' +
        linhaReservaSimulado() +
        '<div class="linha-btns"><button class="btn" data-acao="simulado-oficial-120">' + esc(rotuloPausa('sim:prova', 'Fazer a prova inteira (' + TOTAL_PROVA + ' itens · ' + duracaoProva() + ')')) + '</button></div>' +
        '</div>' +
        '<div class="cartao">' +
        '<div class="secao-cab"><h2>Provas recentes do Cebraspe</h2><span class="selo">Gabarito oficial</span></div>' +
        '<p class="pequeno mudo">Os itens destas provas que estão no banco, com o tempo proporcional ao da prova. Ficaram de fora os que dependem de texto da prova que não veio junto. A AGEPAR 2026 é de múltipla escolha e ainda está com o gabarito preliminar.</p>' +
        '<div class="linha-btns">' +
        PROVAS_RECENTES.map(([pref, nome, min]) => '<button class="btn pequeno" data-acao="simulado-prova" data-pref="' + pref + '" data-nome="' + esc(nome) + '" data-min="' + min + '">' + esc(rotuloPausa('prova:' + pref, nome + ' · ' + pl(Q.filter((q) => q.id.startsWith(pref)).length, 'item', 'itens'))) + '</button>').join('') +
        '</div></div>';
      html += '<div class="campo"><span class="rot">Composição</span><div class="chips">' +
        '<button class="chip" data-acao="set-prova" data-prova="prova" aria-pressed="' + usarProva + '">Prova completa (básicos + específicos)</button>' +
        '<button class="chip" data-acao="set-prova" data-prova="blocos" aria-pressed="' + !usarProva + '">Só os blocos marcados</button></div>' +
        (usarProva ? '<p class="pequeno mudo">Numa prova de ' + TOTAL_PROVA + ' itens e ' + PONTOS_PROVA + ' pontos. Básica: ' + Object.entries(PROVA_BASICA).map(([d, k]) => esc(DI.get(d).nome) + ' ' + k).join(' · ') + '. Específica: ' + Object.entries(PROVA_ESPECIFICA).map(([d, k]) => esc(DI.get(d).nome) + ' ' + k).join(' · ') + '. ' + (editalProprio() ? 'Conforme os números informados em Ajustes.' : 'Totais por parte do edital; por disciplina, estimativa (Mais → Raio-X mostra a faixa e como chegamos a ela).') + '</p>' : '') + '</div>';
    }
    if (modo !== 'relampago') html += '<div class="campo"><span class="rot">Banca e formato</span><div class="chips">' +
      [['todas', 'Todos (' + fmtNum(Q.length) + ')'], ['cebraspe', 'Só certo ou errado'], ['reais', 'Só itens de prova'], ['ineditas', 'Só itens do painel'], ['multipla', 'Só múltipla escolha']].map(([v, t]) => '<button class="chip" data-acao="set-banca" data-banca="' + v + '" aria-pressed="' + ((UI.filtroBanca || 'todas') === v) + '">' + t + '</button>').join('') + '</div></div>';
    if (modo === 'treino') html += '<div class="campo"><span class="rot">Quais itens</span><div class="chips">' + [['mistas', 'Vencidas + inéditas'], ['novas', 'Só inéditas'], ['erradas', 'Só as que já errei']].map(([v, t]) => '<button class="chip" data-acao="set-filtro" data-filtro="' + v + '" aria-pressed="' + (UI.filtro === v) + '">' + t + '</button>').join('') + '</div></div>';
    if (!usarProva) {
      html += '<div class="campo blocos-q"><div class="secao-cab"><span class="rot">Blocos</span><span class="mudo pequeno">' + (UI.blocos.length ? pl(pool.length, 'item disponível', 'itens disponíveis') : 'nenhum marcado: vale o banco inteiro') + '</span></div>' +
        '<div class="chips"><button class="chip" data-acao="preset" data-preset="p1" title="Gestão, riscos, metodologia, direito administrativo, regulação e ética: os que mais pesam no cargo 3">Os que mais pesam</button><button class="chip" data-acao="preset" data-preset="lgpd">LGPD inteira</button><button class="chip" data-acao="preset" data-preset="tudo" title="Todos os blocos do conteúdo do cargo 3">Todo o edital</button><button class="chip" data-acao="preset" data-preset="nada">Limpar</button></div>';
      html += listaBlocos(sel, 'toggle-bloco', (b) => POR_BLOCO.get(b.id) || [], (b) => dominioBloco(b.id), { recolher: true }) + NOTA_DOMINIO + '</div>';
    }
    html += '</details>';
    // O botão fica fixo acima da barra de abas; o espaço no fim da seção garante que nada fique por baixo dele
    html += '<button class="btn primario largo comecar-fixo" data-acao="comecar"' + (pool.length || usarProva ? '' : ' disabled') + '>' + esc(rotuloComecar(usarProva)) + '</button>';
  }
  html += '</div>';
  const conferidos = REAIS.filter(gabConferido).length, prelim = REAIS.filter((q) => /preliminar/.test(q.pv)).length;
  const nIades = REAIS.filter((q) => bancaDe(q) === 'IADES').length;
  if (REAIS.length) html += '<div class="cartao reais compacto"><div class="secao-cab"><h2>Itens reais de prova</h2><span class="mudo pequeno">' + fmtNum(REAIS.length) + ' itens · 2021 a 2026</span></div>' +
    '<details class="det-lista"><summary>De onde vêm e como o gabarito foi conferido</summary><p class="mudo pequeno">' + (REAIS.length - conferidos - prelim) + ' com gabarito oficial definitivo, ' + conferidos + ' avulsos, com o gabarito conferido na lei ou no texto da prova' + (prelim ? ', e ' + prelim + ' com o gabarito preliminar da banca, conferido na lei e a revisar quando sair o definitivo' : '') + '. ' + (nIades ? nIades + ' são da seleção da própria ANPD (IADES, 2025).' : '') + '</p></details>' +
    '<div class="linha-btns"><button class="btn pequeno" data-acao="reais" data-modo="treino">Treinar com comentário</button><button class="btn pequeno" data-acao="reais" data-modo="simulado">Fazer como prova</button><button class="linkish pequeno" data-acao="mais" data-sub="cebraspe">Como o Cebraspe cobra</button></div></div>';
  // Com o Personalizar aberto, o fim da página guarda o espaço do botão fixo: nada fica por baixo dele
  if (aberto) html += '<div class="espaco-comecar" aria-hidden="true"></div>';
  document.getElementById('vista-questoes').innerHTML = html;
}
// Busca por código ou palavra do enunciado. A lista não mostra o gabarito, para o treino que vem depois valer;
// tocar num item abre o comentário, para quem quer só consultar.
let enunciadosSemAcento = null;
function buscarQuestoes(termo) {
  const t = semAcento(String(termo || '').trim());
  if (t.length < 3) return [];
  if (!enunciadosSemAcento) enunciadosSemAcento = new Map(Q.map((q) => [q.id, semAcento(q.e)]));
  return Q.filter((q) => q.id.toLowerCase().includes(t) || enunciadosSemAcento.get(q.id).includes(t));
}
const BUSCA_Q_MAX = 50;
function cartaoBuscaQuestoes() {
  const termo = UI.buscaQ || '', achadas = buscarQuestoes(termo);
  let html = '<div class="secao busca-q"><input class="busca" aria-keyshortcuts="/" id="busca-questoes" type="search" autocomplete="off" placeholder="Buscar por palavra ou código" value="' + esc(termo) + '" aria-label="Procurar questão">';
  if (semAcento(termo.trim()).length >= 3) {
    if (!achadas.length) html += '<p class="mudo pequeno">Nenhuma questão com esse termo no enunciado ou no código.</p>';
    else {
      html += '<p class="mudo pequeno">' + pl(achadas.length, 'questão encontrada', 'questões encontradas') + '. Tocar num item mostra o gabarito e o comentário.</p>' +
        '<div class="lista-busca-q">' + achadas.slice(0, 10).map((q) => '<button class="item-busca-q" data-acao="revisar-item" data-q="' + esc(q.id) + '"><span class="mono pequeno">' + esc(q.id) + ' · ' + esc(nomeBloco(q.b)) + '</span><span>' + esc(q.e.length > 140 ? q.e.slice(0, 140) + '…' : q.e) + '</span></button>').join('') + '</div>' +
        '<div class="linha-btns"><button class="btn primario" data-acao="treinar-busca-q">Treinar ' + (achadas.length > BUSCA_Q_MAX ? BUSCA_Q_MAX + ' delas, sorteadas' : pl(achadas.length, 'item', 'itens')) + '</button><button class="btn" data-acao="limpar-busca-q">Limpar</button></div>';
    }
  }
  return html + '</div>';
}
// Uma definição só de domínio (12/2026): em Questões e na Lei seca é o nível de revisão dos itens; nos cards, que medem
// outra coisa (o intervalo de memória), o número se chama "memorizado"
const NOTA_DOMINIO = '<p class="pequeno mudo nota-dominio">Domínio: quanto dos itens do bloco você acerta e mantém na revisão espaçada (item novo ou errado conta zero; acertado em várias revisões, até 100%).</p>';
// Grupo de baralhos: quantos cards você já viu do total (memorizado em 3 semanas fica perto de zero no começo e não diz
// nada); com algum memorizado, a parte memorizada
function gDomCards(bs, itensDe) {
  const cs = bs.flatMap((b) => itensDe(b)), vistos = cs.filter((c) => S.cards[c.id]).length;
  if (!cs.length) return '';
  const mem = cs.filter((c) => { const r = S.cards[c.id]; return r && r[1] >= 21; }).length;
  return barra(vistos / cs.length) + '<span>' + (mem ? mem + ' memorizados' : vistos ? vistos + ' de ' + cs.length + ' vistos' : 'não iniciado') + '</span>';
}
function listaBlocos(sel, acao, itensDe, dominioDe, opts) {
  let html = '';
  const cards = !!(opts && opts.chave === 'cGrupos'), recolher = !!(opts && opts.recolher), chaveG = (opts && opts.chave) || 'qGrupos', abertos = new Set(UI[chaveG] || []);
  for (const disc of DISC) {
    const bs = BLOCOS.filter((b) => b.disciplina === disc.id);
    let parte = '', marc = 0, nB = 0, domSoma = 0, domPeso = 0;
    for (const b of bs) {
      const qs = itensDe(b);
      if (!qs.length) {
        if (acao === 'toggle-bloco') parte += '<div class="bloco-op vazio"><input type="checkbox" disabled aria-label="' + esc(b.nome) + '"><div class="txt"><b>' + esc(b.nome) + '</b><small>Aguardando o texto: ' + esc(b.aguardando || 'fonte') + '</small></div></div>';
        continue;
      }
      const dom = dominioDe(b) || 0;
      nB++; if (sel.has(b.id)) marc++; domSoma += dom * qs.length; domPeso += qs.length;
      const prov = qs.every((q) => q.v === 0);
      parte += '<label class="bloco-op"><input type="checkbox" data-acao="' + acao + '" data-bloco="' + b.id + '"' + (sel.has(b.id) ? ' checked' : '') + '>' +
        '<div class="txt"><b>' + esc(b.nome) + '</b><small>' + esc(b.dispositivos) + ' · ' + (cards ? pl(qs.length, 'card', 'cards') : qs.length + ' itens') + (prov ? ' · provisórias, conferir na fonte' : '') + '</small></div>' +
        // Sem resposta ainda, um traço: "0%" leria como desempenho ruim
        '<div class="dom">' + (dom > 0 ? barra(dom) + '<span>' + Math.round(dom * 100) + '%</span>' : '<span title="Ainda sem respostas">—</span>') + '</div></label>';
    }
    if (!parte) continue;
    const parteProvaTxt = PONTOS_PROVA && PONTOS_DISC[disc.id] ? Math.round((PONTOS_DISC[disc.id] / PONTOS_PROVA) * 100) + '% da prova' : 'peso ' + String(disc.peso).toLowerCase();
    if (!recolher) { html += '<div class="grupo-blocos"><span class="rotulo">' + esc(disc.nome) + ' · ' + esc(parteProvaTxt) + '</span>' + parte + '</div>'; continue; }
    // Questões (12/2026): cada disciplina é um grupo recolhível com quantos blocos estão marcados e o domínio do grupo
    const domG = domPeso ? domSoma / domPeso : 0;
    html += '<details class="grupo-blocos grupo-q" data-grupos="' + chaveG + '" data-disc="' + esc(disc.id) + '"' + (abertos.has(disc.id) ? ' open' : '') + '><summary><span class="g-txt"><b>' + esc(disc.nome) + '</b><span class="pequeno mudo">' + esc(parteProvaTxt) + ' · ' + (marc ? marc + ' de ' + nB + ' marcados' : cards ? pl(nB, 'baralho', 'baralhos') : pl(nB, 'bloco', 'blocos')) + '</span></span>' +
      '<span class="g-dom">' + (cards ? gDomCards(bs, itensDe) : domG > 0 ? barra(domG) + '<span>domínio ' + (domG < 0.005 ? 'menos de 1' : Math.round(domG * 100)) + '%</span>' : '<span title="Ainda sem respostas">—</span>') + '</span></summary><div class="g-lista">' + parte + '</div></details>';
  }
  return html;
}
function comecarConfigurado() {
  if (UI.modo === 'relampago') iniciarSessao({ modo: 'relampago', blocos: UI.blocos });
  else if (UI.modo === 'simulado') iniciarSessao({ modo: 'simulado', n: UI.n, blocos: UI.blocos, banca: UI.filtroBanca, prova: UI.prova === 'prova', minutos: Math.round(UI.n * 1.5), titulo: UI.prova === 'prova' ? 'Simulado · prova completa' : 'Simulado Cebraspe' });
  else iniciarSessao({ modo: 'treino', n: UI.n, blocos: UI.blocos, filtro: UI.filtro, banca: UI.filtroBanca });
}

/* ================= Cards (montar sessão) ================= */
function dominioCardsBloco(bid) {
  const cs = CARDS_POR_BLOCO.get(bid) || [];
  if (!cs.length) return null;
  return cs.reduce((s, c) => { const r = S.cards[c.id]; return s + (r ? Math.min(1, r[1] / 21) : 0); }, 0) / cs.length;
}
function renderCards() {
  const sel = new Set(UI.blocosCards);
  const blocos = UI.blocosCards.length ? UI.blocosCards : null;
  const venc = cardsVencidos(blocos).length;
  const novos = cardsNovos(blocos).length;
  const lote = Math.min(S.perfil.novosCards || 20, novos), hoje = diaLog().nc || 0;
  const vistos = TODOS_CARDS.filter((c) => S.cards[c.id]).length;
  // Cards (ciclo 2, 12/2026): um botão só, que diz o que entra e quanto leva; "Só revisões" vira link; o "como funciona"
  // desce para depois da ação
  const nSessao = venc + lote, minSessao = Math.max(1, Math.round((nSessao * 10) / 60));
  let html = '<div class="cab-grande"><span class="olho-cab"><span class="ponto-atmo" aria-hidden="true"></span>' + fmtNum(CARDS.length) + ' cards cloze · ' + fmtNum(NOTAS.length) + ' notas</span><h1>Cards</h1></div>' +
    '<div class="secao cards-topo">';
  html += '<div class="contadores"><div class="rev"><b>' + venc + '</b><span>para revisar hoje</span></div><div class="nov"><b>' + novos + '</b><span>novos a estudar</span></div><div><b>' + vistos + '</b><span>já estudados</span></div></div>';
  html += '<div class="cards-acoes"><button class="btn primario" data-acao="cards-iniciar"' + (nSessao ? '' : ' disabled') + '>' + (nSessao ? (venc ? 'Revisar ' + venc + (lote ? ' + ' + lote + ' novos' : '') : 'Estudar ' + pl(lote, 'card novo', 'cards novos')) + ' · ~' + minSessao + ' min' : 'Nada para hoje') + '</button>' +
    (venc ? '<button class="linkish pequeno" data-acao="cards-so-revisao">' + (lote ? 'Só ' + (venc === 1 ? 'a revisão' : 'as ' + venc + ' revisões') + ', sem novos' : 'Só revisões (' + venc + ')') + '</button>' : '') + '</div>';
  html += '<p class="pequeno mudo">' + (nSessao ? (venc ? pl(venc, 'revisão vence', 'revisões vencem') + ' hoje' : 'Nada vence hoje') + (lote ? ' e entram até ' + pl(lote, 'card novo', 'cards novos') + ' por sessão' : '') + '.' : 'Nada para hoje: revisões em dia e nenhum card novo nos baralhos marcados.') + (hoje >= (S.perfil.novosCards || 20) ? ' Hoje você já começou ' + hoje + ' novos: cada um volta nos próximos dias, então a fila de revisão cresce junto.' : '') + '</p>' +
    '<details class="como-funciona"><summary>Como funcionam os cards</summary><p class="mudo pequeno">Cada card esconde um dado-chave dentro de uma frase com contexto: a norma, o assunto e a regra em volta. A lacuna diz o que está sendo pedido (o prazo, quem decide, qual princípio). Os marcados “Doutrina” cobrem conceitos de gestão, riscos, dados, IA e economia, que não têm lei de referência. O texto literal dos artigos fica na lei seca, no modo Testar. Responda de cabeça, revele e diga como foi: Errei, Difícil, Bom ou Fácil. O intervalo até a próxima revisão cresce a cada acerto, como no Anki. “Memorizado” é a parte dos cards do baralho que já está com intervalo longo (três semanas ou mais).</p></details></div>';
  html += '<div class="secao baralhos"><div class="secao-cab"><h2>Baralhos</h2><span class="mudo pequeno">' + (sel.size ? pl(sel.size, 'marcado', 'marcados') : 'todos entram; marque para escolher') + '</span></div>' +
    listaBlocos(sel, 'toggle-bloco-card', (b) => CARDS_POR_BLOCO.get(b.id) || [], (b) => dominioCardsBloco(b.id), { recolher: true, chave: 'cGrupos' }) + '</div>';
  document.getElementById('vista-cards').innerHTML = html;
}
/* ================= Render da sessão ================= */
function renderSessao() {
  const el = document.getElementById('sessao');
  UI.artInline = null;
  if (!sessao) return;
  // Depois da resposta, o botão de avançar fica preso ao rodapé (barraAvancar): a classe dá a folga ao conteúdo e põe os avisos acima dele
  const avancar = !sessao.fim && sessao.modo !== 'cards' && !!sessao.revelado && !sessao.flash;
  el.classList.toggle('com-avancar', avancar);
  if (sessao.fim) { vistaSessao(el).innerHTML = '<div class="sessao-corpo">' + (sessao.modo === 'cards' ? renderResultadoCards() : renderResultado()) + '</div>'; anunciar(''); return; }
  const total = sessao.modo === 'relampago' ? null : sessao.ids.length;
  if (comTempoItem() && sessao.itemDe !== sessao.ids[sessao.i]) { sessao.itemDe = sessao.ids[sessao.i]; sessao.itemIni = Date.now(); }
  const relogio = sessao.limite ? fmtTempo(sessao.limite - decorrido()) : fmtTempo(decorrido());
  let html = '<div class="sessao-corpo"><div class="sessao-topo"><button class="icone-btn" data-acao="sair-sessao" aria-label="Sair da sessão"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
    '<div class="tit"><b title="' + esc(sessao.titulo) + '">' + esc(sessao.titulo).replace(/^(Refazer · )/, '<small class="tit-pre">$1</small>') + '</b><span>' + (total ? (sessao.modo === 'cards' ? 'Card ' : 'Item ') + ((sessao.feitasAntes || 0) + sessao.i + 1) + ' de ' + (sessao.totalOrig || total) : 'Item ' + (sessao.i + 1)) + (sessao.xp ? ' · +' + sessao.xp + ' XP' : '') + '</span></div>' +
    (!UI.foco && sessao.modo !== 'simulado' && sessao.modo !== 'cards' && sessao.combo >= 2 ? '<span class="combo' + (sessao.revelado || sessao.flash ? ' pulso' : '') + '">combo ×' + sessao.combo + '</span>' : '') +
    '<button class="icone-btn" data-acao="foco" aria-pressed="' + !!UI.foco + '" aria-label="' + (UI.foco ? 'Mostrar a arena' : 'Modo foco: esconder a arena e o combo') + '" title="' + (UI.foco ? 'Modo foco ligado' : 'Modo foco desligado') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg></button>' +
    '<button class="icone-btn som" data-acao="som" aria-pressed="' + !!UI.som + '" aria-label="' + (UI.som ? 'Desligar o som' : 'Ligar o som') + '" title="' + (UI.som ? 'Som ligado' : 'Som desligado') + '">' + iconeSom(!!UI.som) + '</button>' +
    // Um relógio só: no treino, o do item (avisa acima do ritmo de prova); no simulado, no relâmpago e nos cards, o da sessão
    (comTempoItem() ? htmlTempoItem() : '<span class="relogio" id="relogio">' + relogio + '</span>') + '</div>';
  if (sessao.confirmar) html += renderConfirmacao();
  if (sessao.modo === 'cards') html += barra(sessao.i / sessao.ids.length) + renderCardSessao(CI.get(sessao.ids[sessao.i]));
  else { html += renderArena(QI.get(sessao.ids[sessao.i])); if (total) html += renderTira() + resumoSimulado(); html += renderItem(QI.get(sessao.ids[sessao.i])); }
  const v = vistaSessao(el);
  v.innerHTML = html + '</div>' + (avancar ? barraAvancar() : '');
  anunciarVeredito(v);
  centrarTira();
}
// A sessão é redesenhada inteira a cada resposta, e uma região viva criada junto com o conteúdo nem sempre é lida.
// Por isso o diálogo tem duas partes: a vista, trocada a cada desenho, e um anúncio fixo (#anuncio-sessao), que o leitor
// de tela lê quando o texto muda. Fica dentro do diálogo: fora dele, o aria-modal esconde a região do leitor.
// Avançar sempre ao alcance do polegar (12/2026): num item errado, com comentário, trecho e causas, o botão ficava uma
// tela abaixo e era preciso rolar em todo item. Fica fora de .sessao-corpo, preso ao rodapé da sessão
function barraAvancar() {
  return '<div class="avancar-fixo"><div class="avancar-dentro"><button class="btn primario largo" data-acao="proximo">' + (sessao.i < sessao.ids.length - 1 ? 'Próximo item' : 'Ver resultado') + '</button><p class="atalhos">Enter = próximo</p></div></div>';
}
function vistaSessao(el) {
  let v = el.querySelector(':scope > .sessao-vista');
  if (!v) {
    el.innerHTML = '<div class="sessao-vista"></div><p class="so-leitor" id="anuncio-sessao" role="status" aria-live="polite"></p>';
    v = el.firstChild;
  }
  return v;
}
function anunciar(t) {
  const an = document.getElementById('anuncio-sessao');
  if (an && an.textContent !== t) an.textContent = t;
}
// Só o veredito (sem o XP), uma vez por item: o mesmo texto não é repetido quando a sessão é redesenhada
function anunciarVeredito(v) {
  const s = v.querySelector('.veredito > span'), t = s ? s.textContent.replace(/\s+/g, ' ').trim() : '';
  const an = document.getElementById('anuncio-sessao');
  if (!an) return;
  const k = t ? sessao.ids[sessao.i] + '|' + t : '';
  if (k !== (an.dataset.k || '')) { an.dataset.k = k; an.textContent = t; }
}
function renderTira() {
  const atual = sessao.ids[sessao.i];
  return '<div class="tira' + (sessao.ids.length > 30 ? ' muitos' : '') + '" role="group" aria-label="Folha de respostas">' + sessao.ids.map((id, k) => {
    const r = sessao.resp[id];
    let cls = '';
    if (sessao.modo === 'simulado') cls = r ? (r === BRANCO ? 'B' : 'R') : '';
    else if (r) cls = r === QI.get(id).g ? 'C' : 'E';
    if (id === atual) cls += ' atual';
    const i = '<i class="' + cls.trim() + '"></i>';
    return i;
  }).join('') + '</div>' +
    // Simulado (12/2026): a tira é só a barra de progresso; a navegação vai para a folha com a grade dos itens
    (sessao.modo === 'simulado' ? '<button class="btn pequeno grade-btn" data-acao="grade-itens">Itens · ' + Object.keys(sessao.resp).length + ' de ' + sessao.ids.length + ' marcados</button>' : '');
}
// Folha com a grade numerada do simulado: cada item com o estado (sem resposta, marcado, em branco, com dúvida) e o
// atual em destaque; tocar leva ao item e fecha a folha
function folhaGradeItens() {
  if (!sessao) return;
  const atual = sessao.i, n = sessao.ids.length, marc = Object.keys(sessao.resp).length;
  const brancos = sessao.ids.filter((id) => sessao.resp[id] === BRANCO).length;
  const cel = sessao.ids.map((id, k) => {
    const r = sessao.resp[id], est = r ? (r === BRANCO ? 'branco' : 'marcado') : 'vazio';
    const nome = { vazio: 'sem resposta', marcado: 'marcado', branco: 'em branco' }[est] + (sessao.duv[id] ? ', com dúvida' : '');
    return '<button class="gi ' + est + (k === atual ? ' atual' : '') + (sessao.duv[id] ? ' duv' : '') + '" data-acao="ir-item" data-i="' + k + '" aria-label="Item ' + (k + 1) + ': ' + nome + '"' + (k === atual ? ' aria-current="step"' : '') + '>' + (k + 1) + '</button>';
  }).join('');
  abrirFolha(cabFolha('Simulado', pl(marc, 'item marcado', 'itens marcados') + ' de ' + n) +
    '<p class="pequeno mudo legenda-grade"><span class="gi-leg marcado"></span>marcado · <span class="gi-leg branco"></span>em branco (' + brancos + ') · <span class="gi-leg vazio"></span>sem resposta (' + (n - marc) + ')</p>' +
    '<div class="grade-itens">' + cel + '</div>', 'Itens do simulado');
}
// No simulado, quanto já foi respondido em cada parte da prova (o em branco marcado conta como resposta). Nada de nota:
// o gabarito só aparece no fim
function resumoSimulado() {
  if (sessao.modo !== 'simulado') return '';
  const partes = { b: { n: 0, r: 0, br: 0 }, e: { n: 0, r: 0, br: 0 } };
  for (const id of sessao.ids) {
    const x = partes[parteProva(QI.get(id)) === 'b' ? 'b' : 'e'], r = sessao.resp[id];
    x.n++;
    if (r) { x.r++; if (r === BRANCO) x.br++; }
  }
  const fmt = (nome, x) => nome + ': <b>' + x.r + '/' + x.n + '</b>' + (x.br ? ' (' + x.br + ' em branco)' : '');
  const duas = partes.b.n && partes.e.n;
  const txt = duas ? fmt('Básicos', partes.b) + ' · ' + fmt('Específicos', partes.e)
    : fmt('Respondidos', { n: partes.b.n + partes.e.n, r: partes.b.r + partes.e.r, br: partes.b.br + partes.e.br });
  const duv = sessao.ids.filter((id) => sessao.duv[id]).length;
  return '<p class="pequeno resumo-sim">' + txt + (duv ? ' · ' + pl(duv, 'com dúvida', 'com dúvida') : '') + '</p>';
}
// A folha de respostas é uma fita de uma linha: mantém a bolinha do item atual no meio
function centrarTira() {
  const t = document.querySelector('#sessao .tira'), at = t && t.querySelector('.atual');
  if (at) t.scrollLeft = at.getBoundingClientRect().left - t.getBoundingClientRect().left + t.scrollLeft - t.clientWidth / 2;
}
function renderApoio(q, aberto) {
  if (q.ap == null) return '';
  return '<details class="apoio-det"' + (aberto ? ' open' : '') + '><summary>Texto de apoio</summary><div class="apoio">' + D.apoios[q.ap].split('\n').map((p) => '<p>' + esc(p) + '</p>').join('') + '</div></details>';
}
// Itens reais de prova: selo com a origem e o comando da banca que antecede o item
// Itens reais avulsos chegaram sem gabarito: o gabarito foi conferido no texto da lei
// Provas recentes do Cebraspe com caderno próprio no simulado: prefixo dos ids, nome e minutos por item (certo/errado no
// ritmo da prova; múltipla escolha com mais tempo por questão)
const PROVAS_RECENTES = [['anvisa-2024-cebraspe-', 'ANVISA 2024', 1.75], ['tcu-aufc-2026-', 'TCU 2026 (AUFC)', 1.75], ['ag26-', 'AGEPAR 2026', 3]];
function gabConferido(q) { return /conferido n[ao] (lei|texto)/.test(q.pv || ''); }
// Múltipla escolha: rótulos da resposta marcada e do gabarito
function nomeResp(q, r) { return q.al ? 'a letra ' + r : r === 'C' ? 'CERTO' : 'ERRADO'; }
function nomeGab(q) { return q.al ? 'letra ' + q.g : q.g === 'C' ? 'certo' : 'errado'; }
// Antes da resposta, as alternativas são botões; depois, mostram o gabarito e a letra marcada
function renderAlternativas(q, marcada, revelar) {
  if (!q.al) return '';
  return '<div class="alternativas">' + q.al.map((t, k) => {
    const L = LETRAS[k];
    const cls = 'alt' + (revelar ? (L === q.g ? ' gab' : L === marcada ? ' errou' : '') : L === marcada ? ' marcada' : '');
    const conteudo = '<span class="oval"><span>' + L + '</span></span><span>' + esc(t) + '</span>';
    return revelar ? '<div class="' + cls + '">' + conteudo + '</div>' : '<button class="' + cls + '" data-acao="responder" data-r="' + L + '">' + conteudo + '</button>';
  }).join('') + '</div>';
}
// A banca é o primeiro campo da linha da prova (Cebraspe na maioria; IADES no processo seletivo da própria ANPD)
function bancaDe(q) { return ((q.pv || '').split(' · ')[0] || 'Cebraspe').trim(); }
// Item adaptado de prova real (certo/errado escrito a partir de uma questão de múltipla escolha): selo próprio
function seloReal(q) { return q.o ? '<span class="selo real" title="' + esc(q.pv || '') + '">Item real ' + esc(bancaDe(q)) + '</span>' : q.ad ? '<span class="selo" title="' + esc(q.pv || '') + '">Adaptado de prova</span>' : ''; }
// Ordem do caderno: conhecimentos básicos antes dos específicos, depois pelo número do item
function ordemProva(q) { const m = /(?:item|questão) (\d+)/.exec(q.pv || ''); return (/Básicos/.test(q.pv || '') ? 0 : 1000) + (m ? Number(m[1]) : 999); }
// "Estados" com maiúscula (28/12/2026): a Constituição e as leis escrevem assim as unidades da federação, e quem aprendeu
// "Estado = nação" lê o item errado. O aviso sai antes da resposta e não diz nada sobre o gabarito; fica de fora o item
// em que a palavra é mesmo um país ou o poder público
const RE_ESTADO_UF = /\b(?:[Cc]erto|[Uu]m|[Oo]utro|[Cc]ada|[Úú]nico|[Rr]espectivo|[Aa]lgum) Estado\b|\bEstado da Federação\b|\bEstados\b(?!\s+Unidos|-|\s+[Mm]embros|\s+[Pp]artes|\s+nacionais|\s+soberanos)/;
function notaEstados(t, ref) {
  if (!RE_ESTADO_UF.test(t) || /União Europeia|\bUE\b|estrangeir|internaciona|multilateral|intergovernamental/i.test(t + ' ' + ref)) return '';
  return /^(?:CF|LGPD|LAI|Lei |LINDB|Doutrina|STF|ADI)/.test(ref || '') ? '<p class="nota-uf pequeno mudo">“Estado” com maiúscula, aqui, é a unidade da federação (como SP ou MG), e não o país: é assim que a Constituição e as leis escrevem.</p>' : '';
}
function notaEstadosItem(q) { return notaEstados([q.e].concat((q.al || []).map((a) => Array.isArray(a) ? a[1] : a)).join(' '), q.r); }
function renderComando(q) { return q.cm ? '<p class="comando">' + esc(q.cm) + '</p>' : ''; }
function renderItem(q) {
  const id = q.id, sim = sessao.modo === 'simulado', marcada = sessao.resp[id];
  // Cabeçalho discreto: o bloco em texto cinza à esquerda; o selo de item real e o código, apagado, à direita (quem se
  // lê primeiro é o título da sessão, no topo, e depois o enunciado)
  let html = '<div class="item-cab"><span class="item-bloco">' + esc(nomeBloco(q.b)) + '</span><span class="item-meta-dir">' + seloReal(q) + '<span class="item-num">' + esc(q.id) + '</span></span></div>';
  html += renderApoio(q, sessao.i === 0 || sim || !sessao.ids.slice(0, sessao.i).some((x) => QI.get(x).ap === q.ap));
  html += renderComando(q);
  html += '<p class="enunciado">' + (sessao.revelado ? marcarPolaridade(marcarTermos(q.e, 3)) : esc(q.e)) + '</p>' + notaEstadosItem(q);
  html += renderAlternativas(q, marcada, sessao.revelado || !!sessao.flash);
  // Gêmeo: só depois da resposta, para o aviso não virar pista
  if (sessao.revelado && sessao.gemeos && sessao.gemeos[id]) html += '<p class="gemeo pequeno mudo">Esta questão cobra a mesma regra de uma que você errou e veio no lugar dela. <button class="btn pequeno" data-acao="revisar-item" data-q="' + esc(sessao.gemeos[id]) + '">Ver a que você errou</button></p>';
  // Depois da resposta, em tela larga, o item fica à esquerda e o gabarito comentado à direita
  const esq = html, dupla = !sessao.flash && sessao.revelado;
  html = '';
  if (sessao.flash) {
    html += '<div class="veredito ' + sessao.flash + '"><span>' + (sessao.flash === 'ok' ? 'Certo' : 'Errado: gabarito ' + nomeGab(q).toUpperCase()) + '</span>' + (sessao.ultimoGanho ? '<span class="ganho">+' + sessao.ultimoGanho + ' XP</span>' : '') + '</div>';
  } else if (!sessao.revelado) {
    // Zona de resposta: os botões e, numa linha embaixo, a dúvida e os atalhos do teclado
    const duvidaEl = sessao.modo !== 'relampago' ? '<label class="duvida" title="Mede quando vale chutar"><input type="checkbox" data-acao="duvida"' + (sessao.duv[id] ? ' checked' : '') + '> Estou em dúvida</label>' : '';
    html += '<div class="zona-resp">';
    const branco = sim || sessao.modo !== 'relampago' ? '<button class="bolha b' + (marcada === BRANCO ? ' marcada' : '') + '" data-acao="responder" data-r="' + BRANCO + '"' + (sim ? '' : ' title="Defesa: não perde coração nem combo; o item volta na revisão"') + '>Em branco</button>' : '';
    if (q.al) {
      if (branco) html += '<div class="respostas">' + branco + '</div>';
      html += '<div class="resp-rodape">' + duvidaEl + '<p class="atalhos">A a ' + LETRAS[q.al.length - 1] + ' marcam' + (sim ? ' · ← → navegam · U = próximo sem resposta' : '') + '</p></div>';
    } else {
      html += '<div class="respostas"><button class="bolha c' + (marcada === 'C' ? ' marcada' : '') + '" data-acao="responder" data-r="C"><span class="oval"><span>C</span></span>Certo</button>' +
        '<button class="bolha e' + (marcada === 'E' ? ' marcada' : '') + '" data-acao="responder" data-r="E"><span class="oval"><span>E</span></span>Errado</button>' + branco + '</div>';
      html += '<div class="resp-rodape">' + duvidaEl + '<p class="atalhos">C = certo · E = errado' + (sim ? ' · B = em branco · ← → navegam · U = próximo sem resposta' : branco ? ' · B = em branco' : '') + (duvidaEl ? ' · D = dúvida' : '') + '</p></div>';
    }
    if (sim) html += '<div class="linha-btns"><button class="btn" data-acao="anterior"' + (sessao.i ? '' : ' disabled') + '>Anterior</button><button class="btn" data-acao="proximo"' + (sessao.i < sessao.ids.length - 1 ? '' : ' disabled') + '>Próximo</button><button class="btn' + (Object.keys(sessao.resp).length >= sessao.ids.length ? ' primario' : '') + '" data-acao="entregar">Entregar (' + Object.keys(sessao.resp).length + '/' + sessao.ids.length + ')</button></div>';
    html += '</div>';
  } else {
    const r = sessao.resp[id], ok = r === q.g, br = r === BRANCO, gab = q.al ? 'a letra ' + q.g : q.g === 'C' ? 'CERTO' : 'ERRADO';
    html += '<div class="veredito ' + (br ? 'defesa' : ok ? 'ok' : 'no') + '"><span>' + (br ? 'Em branco: defesa, sem perder coração. O gabarito é ' + gab + '.' : ok ? 'Você marcou ' + nomeResp(q, r) + ' e acertou.' : 'Você marcou ' + nomeResp(q, r) + '. O gabarito é ' + gab + '.') + '</span>' +
      (sessao.ultimoGanho ? '<span class="ganho ganho-voa">+' + sessao.ultimoGanho + ' XP' + (br ? '' : sessao.virada === 'plena' ? ' <small>virada</small>' : caiuEmProva(q) && sessao.modo !== 'relampago' ? ' <small>crítico</small>' : '') + '</span>' : '<span class="pequeno">' + (SEM_REPETICAO.has(id) ? 'Este texto não volta: vêm outros' : 'Foi para a lista curta') + '</span>') + '</div>';
    const cansouAqui = avisoCansacoSessao(id);
    html += cansouAqui || (sessao.cansaco ? avisoCansaco(sessao.cansaco) : '');
    if (!ok && !br) html += notaPadrao(q);
    html += extrasResposta(q);
    // O veredito acima já diz o gabarito: o rótulo da explicação fica só com a armadilha. A causa do erro entra logo
    // depois do comentário e antes do que fica recolhido: lido o comentário, dá para saber se faltou a regra ou a leitura
    html += renderExplicacao(q, { semGab: true, causa: ok ? '' : barraCausa(q, r) });
  }
  return dupla ? '<article class="item dupla"><div class="item-esq">' + esq + '</div><div class="item-dir">' + html + '</div></article>' : '<article class="item">' + esq + html + '</article>';
}
// O trecho do item dentro do seu dispositivo (a linha do inciso, do parágrafo ou do caput), grifado: um trecho como
// "salvo comprovada má-fé" sozinho não diz a que regra pertence. Sem as notas de alteração do Planalto; num dispositivo
// longo, só o entorno
function trechoEmContexto(q, t, pos) {
  const texto = TEXTO_ART.get(q.l + ':' + q.art) || '';
  const i = pos >= 0 && texto.slice(pos, pos + t.length) === t ? pos : texto.indexOf(t);
  if (i < 0) return esc(t);
  const fimLinha = texto.indexOf('\n', i + t.length);
  let antes = texto.slice(texto.lastIndexOf('\n', i) + 1, i).replace(/^Art\.\s*[\dA-Za-zº°ª.-]+\s+/, '');
  let depois = texto.slice(i + t.length, fimLinha < 0 ? texto.length : fimLinha).replace(/\s*\((Inclu[íi]d[oa]|Reda[çc][ãa]o dada|Vide|Promulga[çc][ãa]o|Acrescentad[oa])[^)]*\)\s*\.?\s*$/i, '');
  if (antes.length > 160) antes = '…' + antes.slice(-140).replace(/^\S*\s/, '');
  if (depois.length > 200) depois = depois.slice(0, 180).replace(/\s\S*$/, '') + '…';
  if (!antes.trim() && !depois.trim()) return esc(t);
  return esc(antes) + '<mark>' + esc(t) + '</mark>' + esc(depois);
}
// Causa do erro: depois de errar (ou deixar em branco), a pessoa marca por que, com um toque. A marca fica no perfil
// (S.perfil.causaErro: id do item → causa; '' quando desmarcada, para a desmarcação também chegar ao outro aparelho)
// e o resumo, com o remédio da causa mais frequente, fica em Mais → Progresso. É opcional e não mexe na revisão do item.
const CAUSAS_ERRO = [
  { id: 'lacuna', rot: 'Não sabia', remedio: 'leia o artigo citado na Lei seca (ou a aula do subtema) antes de fazer mais itens do mesmo tema: questão não ensina o que nunca foi lido.' },
  { id: 'memoria', rot: 'Esqueci prazo ou número', remedio: 'prazos, quóruns e percentuais se fixam com cards de lacuna digitada; faça os cards do artigo errado no mesmo dia.' },
  { id: 'confusao', rot: 'Confundi normas', remedio: 'abra os dois dispositivos lado a lado (LGPD × resolução da ANPD, LGPD × GDPR, regra × exceção) e anote numa linha a diferença.' },
  { id: 'leitura', rot: 'Li rápido', remedio: 'você sabia a regra: leia o item até o fim e grife a palavra que decide (sempre, apenas, exceto, pode × deve, prazo, sujeito).' },
  { id: 'chute', rot: 'Chutei', remedio: 'no Cebraspe uma errada anula uma certa: sem base para decidir, deixe em branco. Veja em Mais → Progresso se o seu chute compensa.' }
];
// A marca alimenta o diagnóstico (Mais → Progresso, "Causas dos seus erros", e o cartão de estratégia de prova): por
// isso, depois de um erro, as causas ficam à vista, numa faixa compacta; escondidas atrás de um toque, quase ninguém
// marcaria e o diagnóstico ficaria sem dado. Item deixado em branco: recolhido, abre ao toque (ou já aberto, se marcado)
function barraCausa(q, resp) {
  const sel = (S.perfil.causaErro || {})[q.id] || '', br = resp === BRANCO;
  const pills = CAUSAS_ERRO.map((c) => '<button class="autopsia-pill" data-acao="causa-erro" data-q="' + esc(q.id) + '" data-c="' + c.id + '" aria-pressed="' + (sel === c.id) + '">' + esc(c.rot) + '</button>').join('');
  if (br) return detExtra('causa-' + q.id, 'Por que ficou em branco?', '<div class="autopsia-bar" role="group" aria-label="Causa do branco (opcional)">' + pills + '</div>', !!sel);
  return '<div class="autopsia-bar" role="group" aria-label="Causa do erro (opcional)"><span class="autopsia-lbl">Por que errei?</span>' + pills + '</div>';
}
// O secundário da explicação fica atrás de um toque (12/2026): fechado a cada item; o que a pessoa abriu continua aberto
// enquanto o mesmo item é redesenhado (UI.det guarda pela chave, que leva o id do item)
function detExtra(chave, titulo, corpo, aberto) {
  const k = 'x-' + chave;
  return '<details class="det-extra" data-det="' + esc(k) + '"' + (UI.det[k] || aberto ? ' open' : '') + '><summary>' + titulo + '</summary><div class="det-extra-corpo">' + corpo + '</div></details>';
}
// Tocar de novo na causa marcada desmarca. Atualiza só os botões, sem redesenhar a tela (a rolagem fica onde estava)
function marcarCausa(qid, c) {
  if (!qid || !CAUSAS_ERRO.some((x) => x.id === c)) return;
  const mapa = (S.perfil.causaErro ||= {});
  mapa[qid] = mapa[qid] === c ? '' : c;
  Store.salvar('perfil');
  document.querySelectorAll('.autopsia-pill[data-q="' + CSS.escape(qid) + '"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === mapa[qid])));
}
function contagemCausas() {
  const n = {};
  for (const c of Object.values(S.perfil.causaErro || {})) if (c) n[c] = (n[c] || 0) + 1;
  return n;
}
// op.semGab: na sessão, o veredito logo acima já diz o gabarito, e o rótulo fica com a armadilha (e, em item real, com a
// origem do gabarito, sem repetir o valor); na folha de um item sem resposta não há veredito, e o rótulo diz tudo.
// op.causa: a faixa "Por que errei?", que entra depois do comentário e antes do que fica recolhido
function renderExplicacao(q, op) {
  op = op || {};
  const origemGab = q.o ? (/preliminar/.test(q.pv) ? ' preliminar da banca' : gabConferido(q) ? (/na lei/.test(q.pv) ? ' conferido na lei' : ' conferido no texto') : ' oficial') : '';
  const arm = D.armadilhas[q.a] || q.a || '';
  let html = '<div class="explica">';
  if (op.semGab) { if (arm || origemGab) html += '<span class="gab">' + [arm ? 'Armadilha: ' + esc(arm) : '', origemGab ? 'gabarito' + origemGab : ''].filter(Boolean).join(' · ') + '</span>'; }
  else html += '<span class="gab">Gabarito' + origemGab + ': ' + nomeGab(q) + (arm ? ' · armadilha: ' + esc(arm) : '') + '</span>';
  if (q.o || (q.ad && q.pv)) html += '<p class="pequeno mudo">' + esc(q.pv) + '</p>';
  html += comentarioHtml(q.c);
  if (q.t && q.t.length) {
    html += '<div class="citacao">' + q.t.map((t, k) => '<q>' + trechoEmContexto(q, t, (TRECHO_POS.get(q.id) || [])[k]) + '</q>').join('') + '<span class="fonte">' + esc(q.r) + '</span>' +
      (q.art && ARTI.get(chave(q.l, q.art)) ? '<div>' + botaoArt(chave(q.l, q.art), q.id) + '</div>' : '') + '</div>';
  } else html += '<div class="citacao"><span class="fonte">Fonte: ' + esc(q.r) + '</span></div>';
  if (q.v === 0) html += '<p class="aviso-conferir">Texto oficial ainda não anexado ao app: confira esta referência na fonte antes de confiar nela.</p>';
  const aulaDela = SUBTEMAS.get(q.tm || q.ta);
  if (aulaDela) html += '<p class="pequeno"><button class="linkish" data-acao="aula-folha" data-st="' + esc(aulaDela.id) + '">Rever a aula: ' + esc(aulaDela.nome) + '</button></p>';
  html += op.causa || '';
  html += '<div class="extras">' + blocoPesquisar(q.e + ' ' + q.c, q.p, 'questão ' + q.id, 'pesq-' + q.id);
  const ct = CONTEST.find((x) => x.q === q.id);
  // Contestar já abria uma folha com o formulário: continua a um toque, agora numa linha da altura das outras
  html += '<button class="det-extra-linha" data-acao="contestar" data-q="' + esc(q.id) + '">' + (ct ? 'Contestação enviada (' + esc(STATUS_CONTEST[ct.status] || ct.status) + ') · ver' : 'Contestar este item') + '</button></div>';
  return html + '</div>';
}
// det: chave do recolhimento (explicação de um item); sem ela, a caixa aberta de sempre (cards)
function blocoPesquisar(texto, extras, origem, det) {
  const termos = termosDe(texto, 4, 0.35);
  const itens = (extras || []).slice(0, 3);
  if (!termos.length && !itens.length) return '';
  let chips = '<div class="chips">';
  termos.forEach((a) => { chips += '<button class="chip termo-chip" data-acao="termo" data-t="' + a.g.i + '">' + esc(a.g.t) + '</button>'; });
  itens.forEach((t) => { chips += '<button class="chip termo-chip" data-acao="investigar" data-t="' + esc(t) + '" data-o="' + esc(origem) + '">' + esc(t) + '</button>'; });
  chips += '</div>';
  if (det) return detExtra(det, 'Para pesquisar e entender melhor <span class="det-n">' + (termos.length + itens.length) + '</span>', chips);
  return '<div class="pesquisar-box"><span class="rotulo">Para pesquisar e entender melhor</span>' + chips + '</div>';
}
// O que a lacuna pede (terceiro campo de cloze/*.txt): uma dica por lacuna, na ordem, separadas por " // "
// No recorte literal, que não tem dica própria, diz se é número ou quantas palavras faltam
function pedeLacuna(nota, n) {
  const ds = (nota.dc || '').split(' // ');
  if (!nota.art) return ds[n - 1] || ds[0];
  const lac = lacunaDoCard(nota, n), w = lac.split(/\s+/).length;
  return lac.length <= 60 && RE_DADO_CARD.test(lac) ? 'qual número ou prazo?' : w > 1 ? w + ' palavras da lei' : '1 palavra da lei';
}
const semNotaDeAlteracao = (x) => x.replace(/\s*\((?:Redação dada|Incluíd[oa]|Renumerad[oa]|Vide|Vigência|Produção de efeitos?|Regulamento)[^)]*\)/g, '');
// Assunto do card: as duas divisões mais próximas da norma (título, capítulo, seção), sem número nem "Disposições gerais"
function temaDoCard(nota) {
  const [l, id] = (nota.ar && nota.ar[0]) || [nota.l || 'lgpd', nota.art], a = id && ARTI.get(chave(l, id));
  if (!a) return '';
  const nomes = (a.estrutura || []).flatMap((e) => semNotaDeAlteracao(e).split(' · ')).map((e) => (/ — (.+)$/.exec(e) || [])[1]).filter((e) => e && !/^(das? )?disposi[cç][oõ]es (gerais|finais|preliminares)/i.test(e));
  return nomes.slice(-2).map((x) => {
    const t = (x === x.toUpperCase() ? x.toLowerCase() : x).replace(/^d[oa]s? /i, '').replace(/ag[eê]ncia nacional de prote[cç][aã]o de dados/gi, 'ANPD').replace(/(do )?conselho nacional de prote[cç][aã]o de dados pessoais e da privacidade/gi, 'CNPD');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }).join(' · ');
}
// Card literal (recorte da lei, que só segue em revisão): mostra o caput e a linha inteira em volta do recorte, para a
// lacuna não ficar solta. Devolve { antes, ini, fim } ou null se o recorte cobre a linha ou não foi achado
function voltaDoRecorte(nota) {
  const a = nota.art && TEXTOS_OK && ARTI.get(chave(nota.l || 'lgpd', nota.art));
  if (!a) return null;
  const linhas = a.texto.split('\n'), plena = posicoesLacunas(nota.t).plena, k = linhas.findIndex((x) => x.includes(plena));
  if (k < 0) return null;
  const nivel = (x) => (/^[a-z]\) /.test(x) ? 3 : /^[IVXLCDM]+(-[A-Z])? *[-–—] /.test(x) ? 2 : /^(§|Parágrafo)/.test(x) ? 1 : 0);
  const antes = [];
  for (let j = k - 1, n = nivel(linhas[k]); j >= 0 && n > 0; j--) if (nivel(linhas[j]) < n) { n = nivel(linhas[j]); antes.unshift(linhas[j]); }
  const i = linhas[k].indexOf(plena);
  return { antes: antes.map(semNotaDeAlteracao), ini: linhas[k].slice(0, i), fim: semNotaDeAlteracao(linhas[k].slice(i + plena.length)) };
}
function textoCard(nota, n, revelado) {
  let auto = 0, html = '', pos = 0;
  nota.t.replace(RE_LACUNA, (m, num, t, idx) => {
    const k = num ? Number(num) : ++auto;
    html += esc(nota.t.slice(pos, idx));
    if (k === n) html += revelado ? '<mark class="lacuna-resp">' + esc(t) + '</mark>' : '<span class="lacuna">' + esc(pedeLacuna(nota, n)) + '</span>';
    else html += esc(t);
    pos = idx + m.length;
    return m;
  });
  return html + esc(nota.t.slice(pos));
}
// Card de número, prazo ou quórum: a lacuna pode ser digitada antes de ver a resposta. Se o digitado não confere, Bom e
// Fácil ficam bloqueados (a nota não pode ser mais generosa que a resposta). Confere pelos números (algarismos ou por
// extenso: "30", "trinta", "cento e vinte") e pelas unidades digitadas (dias, meses, úteis…), que precisam estar na
// lacuna; sem número na lacuna, pelas palavras.
const NUM_PAL = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, mil: 1000 };
const RE_DADO_CARD = /\d|\b(dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|trezentos|quinhentos|mil|metade|dobro|triplo|ter[cç]os?)\b/i;
function numerosDe(t) {
  // Tira todos os pontos de milhar (50.000.000 vira 50000000; uma passada só deixava 50000.000)
  let limpo = semAcento(t), ant;
  do { ant = limpo; limpo = limpo.replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2'); } while (limpo !== ant);
  const out = new Set(), w = limpo.match(/\d+(?:,\d+)?|[a-z]+/g) || [];
  let acc = null;
  const fecha = () => { if (acc != null) { out.add(acc); acc = null; } };
  for (const x of w) {
    if (/^\d/.test(x)) { fecha(); out.add(Number(x.replace(',', '.'))); }
    else if (x === 'e' && acc != null) continue;
    else if (x === 'milhao' || x === 'milhoes') { if (acc == null) { const ult = [...out].pop(); if (ult != null) { out.delete(ult); out.add(ult * 1e6); } } else { out.add(acc * 1e6); acc = null; } }
    else if (x in NUM_PAL) acc = NUM_PAL[x] === 1000 ? (acc || 1) * 1000 : (acc || 0) + NUM_PAL[x];
    else fecha();
  }
  fecha();
  return out;
}
function unidadesDe(t) {
  const u = new Set(), x = semAcento(t);
  [[/\bhoras?\b/, 'h'], [/\bdias?\b/, 'd'], [/\bsemanas?\b/, 's'], [/\bmes(es)?\b/, 'm'], [/\banos?\b/, 'a'], [/\buteis\b|\butil\b/, 'u'], [/\bcorridos?\b/, 'c']].forEach(([re, k]) => { if (re.test(x)) u.add(k); });
  return u;
}
function confereDigitado(dig, lac) {
  if (!String(dig || '').trim()) return null;
  const nl = numerosDe(lac), nd = numerosDe(dig), ul = unidadesDe(lac);
  if ([...unidadesDe(dig)].some((u) => !ul.has(u))) return false;
  if (nl.size) return nd.size > 0 && [...nd].every((x) => nl.has(x));
  const pal = (t) => semAcento(t).match(/[a-z]{3,}/g) || [];
  const pl2 = new Set(pal(lac)), pd = pal(dig);
  return pd.length > 0 && pd.every((x) => pl2.has(x)) && pd.length * 2 >= pl2.size;
}
function lacunaDoCard(nota, n) { let auto = 0, achou = ''; nota.t.replace(RE_LACUNA, (m, num, t) => { if ((num ? Number(num) : ++auto) === n) achou = t; return m; }); return achou; }
function renderCardSessao(card) {
  const nota = card.nota;
  const r = S.cards[card.id];
  let html = '<article class="item"><div class="item-cab"><span class="selo mono">' + esc(nomeBloco(nota.b)) + '</span><span class="item-num">' + (r ? (r[1] > 0 ? 'revisão · intervalo ' + fmtIntervalo(r[1]) : 'revisão · errado da última vez') : 'novo') + '</span></div>';
  const tema = temaDoCard(nota), volta = voltaDoRecorte(nota);
  html += '<p class="mono pequeno mudo">' + esc(nota.r) + '</p>' + (tema ? '<p class="card-tema">' + esc(tema) + '</p>' : '') + notaEstados(nota.t, nota.r);
  if (volta && volta.antes.length) html += '<div class="card-volta">' + volta.antes.map((x) => '<p>' + esc(x) + '</p>').join('') + '</div>';
  html += '<p class="card-cloze">' + (volta ? esc(volta.ini) : '') + textoCard(nota, card.n, sessao.revelado) + (volta ? esc(volta.fim) : '') + '</p>';
  const lac = lacunaDoCard(nota, card.n), dado = lac.length <= 60 && RE_DADO_CARD.test(lac);
  if (!sessao.revelado) {
    if (dado) html += '<input id="card-digitar" class="card-digitar" type="text" autocomplete="off" enterkeyhint="done" aria-label="Sua resposta para a lacuna" placeholder="Digite o número ou prazo antes de ver">';
    html += '<button class="btn primario largo" data-acao="revelar">Mostrar resposta</button><p class="atalhos">' + (dado ? 'Enter no campo = mostrar · ' : '') + 'Espaço ou Enter = mostrar</p>';
  } else {
    if (sessao.digOk != null) html += '<p class="digitado ' + (sessao.digOk ? 'ok' : 'no') + '">Você digitou <b>' + esc(sessao.dig) + '</b>: ' + (sessao.digOk ? 'confere.' : 'não confere. Bom e Fácil ficam bloqueados neste card.') + '</p>';
    html += '<div class="notas-card">' + [[1, 'Errei'], [2, 'Difícil'], [3, 'Bom'], [4, 'Fácil']].map(([n, t]) => '<button class="n' + n + '" data-acao="avaliar" data-n="' + n + '"' + (sessao.digOk === false && n >= 3 ? ' disabled' : '') + '>' + t + '<small>' + (n === 1 ? 'agora' : fmtIntervalo(calcularCard(card.id, n)[0] - HOJE())) + '</small></button>').join('') + '</div>';
    html += '<p class="atalhos">Teclado: 1 Errei · 2 Difícil · 3 Bom · 4 Fácil</p>';
    const ks = (nota.ar || (nota.art ? [[nota.l || 'lgpd', nota.art]] : [])).map(([l, a]) => chave(l, a)).filter((k) => ARTI.get(k));
    // Por que é assim: o artigo em português claro, logo depois da resposta; o longo vem recolhido
    if (ks.length && TEXTOS_OK) {
      const claro = htmlClaro(ARTI.get(ks[0]), true);
      html += claro.length > 1100 ? detExtra('claro-card', 'Entender a regra: ' + esc(rotuloArt(ks[0])) + ' em português claro', claro) : claro;
    }
    for (const k of ks) html += '<div>' + botaoArt(k) + '</div>';
    html += blocoPesquisar(nota.t.replace(RE_LACUNA, '$2'), null, 'card');
  }
  return html + '</article>';
}
function renderConfirmacao() {
  if (sessao.confirmar === 'entregar') {
    const faltam = sessao.ids.length - Object.keys(sessao.resp).length;
    return '<div class="cartao destaque"><b>Entregar o simulado?</b><p class="mudo">' + (faltam ? pl(faltam, 'item sem marcação conta', 'itens sem marcação contam') + ' como em branco.' : 'Todos os itens foram marcados.') + '</p><div class="linha-btns"><button class="btn primario" data-acao="confirmar-entrega">Entregar</button><button class="btn" data-acao="cancelar-conf">Voltar</button></div></div>';
  }
  if (sessao.confirmar === 'sair') {
    return '<div class="cartao destaque"><b>Sair da sessão?</b><p class="mudo">' + (sessao.modo === 'simulado' ? 'As ' + pl(Object.keys(sessao.resp).length, 'marcação', 'marcações') + ' e o tempo de prova ficam guardados, e o relógio para. Para seguir, toque em Continuar na lista de sessões guardadas (abas Hoje e Questões) ou no mesmo botão que abriu o simulado.' : sessao.modo === 'cards' ? 'Os cards que você avaliou ficam salvos; os outros continuam na fila de revisão.' : sessao.modo === 'relampago' ? 'O relâmpago termina aqui, sem recorde.' : chavePausa(sessao) ? 'O que você respondeu já está salvo, e os ' + sessao.ids.filter((id) => !sessao.resp[id]).length + ' itens que faltam ficam guardados: o mesmo botão passa a Continuar, e a sessão aparece em Sessões guardadas (abas Hoje e Questões).' : 'O que você já respondeu fica salvo.') + '</p><div class="linha-btns"><button class="btn primario" data-acao="confirmar-saida">Sair</button><button class="btn" data-acao="cancelar-conf">Continuar</button>' + (sessao.modo === 'simulado' ? '<button class="btn" data-acao="sair-descartar">Descartar o simulado</button>' : '') + '</div></div>';
  }
  return '';
}
function renderResultadoCards() {
  const n = sessao.notas, total = n[1] + n[2] + n[3] + n[4];
  return '<div class="sessao-topo"><div class="tit"><b>' + esc(sessao.titulo) + '</b><span>Resultado · ' + fmtTempo(sessao.dur) + '</span></div><button class="btn" data-acao="fechar-sessao">Concluir</button></div>' +
    '<div class="cartao destaque"><span class="rotulo">Cards revisados</span><div class="nota-final"><span class="grande">' + total + '</span><span class="mudo">retenção ' + pct(n[3] + n[4], total) + '%</span></div>' +
    '<div class="placar"><div class="E"><b>' + n[1] + '</b><span>errei</span></div><div><b>' + n[2] + '</b><span>difícil</span></div><div class="C"><b>' + n[3] + '</b><span>bom</span></div><div class="L"><b>' + n[4] + '</b><span>fácil</span></div></div>' +
    '<p class="mudo">+' + sessao.xp + ' XP. Os cards marcados como “Errei” voltaram no fim da sessão e voltam amanhã também.</p></div>' +
    fimDeEtapa(null, '<button class="btn" data-acao="fechar-sessao">Parar por hoje</button>');
}
// Em que tipo de pegadinha caíram os erros desta sessão (certo/errado; a múltipla escolha não tem armadilha marcada).
// Os erros se repetem por padrão, e o padrão é o que dá para treinar de propósito
function cartaoArmadilhasSessao(ids) {
  const cont = {};
  for (const id of ids) {
    const q = QI.get(id), r = sessao.resp[id];
    if (!q || q.al || !q.a || !r || r === BRANCO || r === q.g) continue;
    cont[q.a] = (cont[q.a] || 0) + 1;
  }
  const lista = Object.entries(cont).sort((a, b) => b[1] - a[1]);
  if (!lista.length) return '';
  return '<div class="cartao armadilhas-sessao"><div class="secao-cab"><h2>Onde você errou</h2><span class="mudo pequeno">Tipo de armadilha dos erros desta sessão</span></div>' +
    '<ul class="lista-arm-sessao">' + lista.slice(0, 4).map(([k, n]) => '<li><span>' + esc(D.armadilhas[k] || k) + '</span><b class="mono">' + n + '</b></li>').join('') + '</ul>' +
    '<div class="linha-btns"><button class="btn pequeno" data-acao="treinar-arm" data-a="' + esc(lista[0][0]) + '">Treinar ' + esc((D.armadilhas[lista[0][0]] || lista[0][0]).toLowerCase()) + ' (20 itens)</button></div></div>';
}
// Simulado (12/2026): o resultado abre com a pergunta que importa, "Passaria hoje?". Na prova inteira, pela régua; num
// simulado menor no formato da prova, pela projeção da nota com pesos para a prova inteira, contra o corte do conjunto.
// Embaixo, as duas disciplinas que mais derrubaram a nota e um toque para treinar a pior (sem as matérias já dominadas)
function passariaHoje(ids, porDisc, pt, ptMax) {
  if (sessao.modo !== 'simulado' || !sessao.prova || ids.length < 20 || !ptMax) return '';
  const proj = (pt / ptMax) * PONTOS_PROVA, sim = proj >= CORTES.total, perto = Math.abs(proj - CORTES.total) <= 0.1 * PONTOS_PROVA;
  const piores = Object.entries(porDisc).map(([d, v]) => ({ d, perde: v.ptMax - v.pt })).filter((x) => x.perde > 0 && PONTOS_DISC[x.d]).sort((a, b) => b.perde - a.perde).slice(0, 2);
  const pior = piores[0];
  const veredito = sim ? (perto ? 'Por pouco' : 'Sim') : perto ? 'Quase' : 'Ainda não';
  return '<div class="cartao passaria ' + (sim ? 'sim' : 'nao') + '"><span class="rotulo">Passaria hoje?</span><b class="passaria-tit">' + veredito + '</b>' +
    '<p class="pequeno">' + (ids.length >= TOTAL_PROVA ? 'Na prova inteira' : 'Projetando estes ' + ids.length + ' itens para a prova inteira') + ', cerca de <b>' + Math.round(proj) + ' de ' + PONTOS_PROVA + ' pontos</b>; o corte do conjunto é ' + CORTES.total + ' (edital, item 8.11.4)'  + '.</p>' +
    (piores.length ? '<p class="pequeno">Mais derrubaram: ' + piores.map((x) => '<b>' + esc(nomeFoco(x.d)) + '</b>').join(' e ') + '.</p>' : '') +
    (pior ? '<div class="linha-btns"><button class="btn pequeno" data-acao="treinar-disciplina" data-d="' + esc(pior.d) + '">Treinar ' + esc(nomeFoco(pior.d)) + ' (20 itens)</button></div>' : '') + '</div>';
}
function renderResultado() {
  const ids = sessao.modo === 'relampago' ? sessao.ids.filter((id) => sessao.resp[id]) : sessao.ids;
  // No Cebraspe, erro em item certo/errado anula um acerto; erro em múltipla escolha não desconta
  let c = 0, e = 0, b = 0, dc = 0, de = 0, eMc = 0, pt = 0, ptMax = 0;
  const porDisc = {};
  ids.forEach((id) => {
    const r = sessao.resp[id] || BRANCO, q = QI.get(id), duv = !!sessao.duv[id] && !q.al;
    const disc = (BI.get(q.b) || {}).disciplina || 'outros';
    const pd = (porDisc[disc] ||= { c: 0, e: 0, b: 0, eMc: 0, pt: 0, ptMax: 0 });
    const w = pesoItem(q);
    ptMax += w; pd.ptMax += w;
    if (r === BRANCO) { b++; pd.b++; } else if (r === q.g) { c++; pd.c++; pt += w; pd.pt += w; if (duv) dc++; } else { e++; pd.e++; if (duv) de++; if (q.al) { eMc++; pd.eMc++; } else { pt -= w; pd.pt -= w; } }
  });
  const liq = c - (e - eMc), n = ids.length;
  let html = '<div class="sessao-topo"><div class="tit"><b>' + esc(sessao.titulo) + '</b><span>Resultado · ' + fmtTempo(sessao.dur) + '</span></div><button class="btn" data-acao="fechar-sessao">Concluir</button></div>';
  // Resultado (12/2026): a nota, onde errou e o Seguir primeiro; o tempo por item e o XP descem para o rodapé
  const tempos = Object.values(sessao.tempos || {});
  let rodape = '';
  if (tempos.length >= 3 && tempos.some((x) => x > 0)) {
    const lentos = tempos.filter((x) => x > RITMO_PROVA_S).length, media = Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length);
    rodape += '<p class="pequeno ritmo-sessao">Tempo por item: média de ' + fmtTempo(media) + (lentos ? '; ' + pl(lentos, 'item passou', 'itens passaram') + ' de ' + fmtTempo(RITMO_PROVA_S) + ', o ritmo de prova.' : '; todos dentro do ritmo de prova (' + fmtTempo(RITMO_PROVA_S) + ').') + '</p>';
  }
  html += cartaoBatalha();
  html += passariaHoje(ids, porDisc, pt, ptMax);
  const soMe = ids.length && ids.every((id) => QI.get(id).al);
  html += '<div class="cartao destaque"><span class="rotulo">' + (soMe ? 'Acertos (na múltipla escolha, o erro não desconta)' : 'Nota no critério Cebraspe: cada erro anula um acerto') + '</span><div class="nota-final"><span class="grande">' + liq + '</span><span class="mudo">de ' + n + ' possíveis · ' + (n ? Math.round((liq / n) * 100) : 0) + '%</span></div>' +
    '<div class="placar"><div class="C"><b>' + c + '</b><span>certas</span></div><div class="E"><b>' + e + '</b><span>erradas</span></div><div><b>' + b + '</b><span>em branco</span></div></div>';
  // Régua de eliminação do edital (item 8.11.4) ou a informada em Ajustes: só faz sentido na prova inteira
  if (sessao.modo === 'simulado' && sessao.prova && ids.length >= TOTAL_PROVA) {
    // Nota líquida com os pesos, como a do edital: o erro desconta o peso do item (na múltipla escolha, não desconta)
    let c1 = 0, e1 = 0, b1 = 0, c2 = 0, e2 = 0, b2 = 0, liq1 = 0, liq2 = 0;
    ids.forEach((id) => {
      const q = QI.get(id), r = sessao.resp[id] || BRANCO, w = pesoItem(q), pts = r === BRANCO ? 0 : r === q.g ? w : q.al ? 0 : -w;
      if (parteProva(q) === 'b') { if (r === BRANCO) b1++; else if (r === q.g) c1++; else e1++; liq1 += pts; }
      else { if (r === BRANCO) b2++; else if (r === q.g) c2++; else e2++; liq2 += pts; }
    });
    const liqTot = liq1 + liq2, fmtPt = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
    const okP1 = liq1 >= CORTES.p1, okP2 = liq2 >= CORTES.p2, okTot = liqTot >= CORTES.total;
    const aprovado = okP1 && okP2 && okTot, alta = 0.6 * PONTOS_PROVA, media = 0.45 * PONTOS_PROVA;
    const faixaCorte = !aprovado ? 'Eliminado pela régua de nota mínima' : (liqTot >= alta ? 'Nota alta (60% ou mais da prova)' : liqTot >= media ? 'Nota intermediária (45% a 59%)' : 'Nota baixa (menos de 45%)');
    const badgeCls = !aprovado ? 'eliminado' : (liqTot >= alta ? 'aprovado' : 'alerta');
    html += '<div class="cartao" style="border-left:4px solid var(--accent);margin-top:10px">' +
      '<div class="secao-cab"><h2>Régua de eliminação (' + (editalProprio() ? 'informada em Ajustes' : 'edital, item 8.11.4') + ')</h2><span class="corte-badge ' + badgeCls + '">' + (aprovado ? 'Passaria do corte' : 'Abaixo do corte') + '</span></div>' +
      '<div class="corte-grid">' +
        '<div class="corte-kpi"><b>Básicos (' + ids.filter((x) => parteProva(QI.get(x)) === 'b').length + ' itens)</b><span>Nota <b>' + fmtPt(liq1) + '</b> · ' + c1 + ' certos, ' + e1 + ' errados, ' + b1 + ' em branco</span><span class="corte-badge ' + (okP1 ? 'aprovado' : 'eliminado') + '" style="margin-top:4px">' + (okP1 ? 'Mínimo atingido (≥ ' + CORTES.p1 + ')' : 'Abaixo do mínimo (< ' + CORTES.p1 + ')') + '</span></div>' +
        '<div class="corte-kpi"><b>Específicos (' + ids.filter((x) => parteProva(QI.get(x)) !== 'b').length + ' itens)</b><span>Nota <b>' + fmtPt(liq2) + '</b> · ' + c2 + ' certos, ' + e2 + ' errados, ' + b2 + ' em branco</span><span class="corte-badge ' + (okP2 ? 'aprovado' : 'eliminado') + '" style="margin-top:4px">' + (okP2 ? 'Mínimo atingido (≥ ' + CORTES.p2 + ')' : 'Abaixo do mínimo (< ' + CORTES.p2 + ')') + '</span></div>' +
        '<div class="corte-kpi"><b>As duas partes juntas</b><span>Nota <b>' + fmtPt(liqTot) + '</b> pts</span><span class="corte-badge ' + (okTot ? 'aprovado' : 'eliminado') + '" style="margin-top:4px">' + (okTot ? 'Corrigiria a discursiva (≥ ' + CORTES.total + ')' : 'Eliminaria (< ' + CORTES.total + ')') + '</span></div>' +
      '</div>' +
      '<p class="pequeno"><b>Faixa:</b> <span class="corte-badge ' + badgeCls + '">' + faixaCorte + '</span> <span class="mudo">Passar do corte não basta: no cargo 3, só a discursiva dos ' + DISCURSIVA_CORRIGIDAS + ' primeiros da ampla concorrência é corrigida (item 8.11.5), e na classificação a discursiva vale ' + DISCURSIVA_EDITAL.fator + ' vezes (item 10.1). As faixas são só referência.</span></p>' +
      '</div>';
  }
  if (sessao.modo === 'relampago') html += '<p>' + (sessao.recorde ? '<b>Novo recorde!</b> ' : '') + 'Recorde pessoal: ' + (S.perfil.recordes.relampago || 0) + '.</p>';
  if (eMc) html += '<p class="mudo pequeno">' + pl(eMc, 'erro', 'erros') + ' em múltipla escolha não ' + (eMc > 1 ? 'descontaram' : 'descontou') + ' ponto, como no Cebraspe.</p>';
  if (sessao.modo === 'simulado' && ptMax !== n) html += '<p class="pequeno">Nota com os pesos da prova (cada item vale ' + valorDosItens() + '): <b>' + String(Math.round(pt * 100) / 100).replace('.', ',') + '</b> de ' + String(ptMax).replace('.', ',') + ' pontos · <b>' + pct(pt, ptMax) + '%</b>.</p>';
  if (sessao.viradas) rodape += '<p class="pequeno">' + pl(sessao.viradas, 'virada', 'viradas') + ': ' + pl(sessao.viradas, 'item que você tinha errado em outro dia agora certo', 'itens que você tinha errado em outro dia agora certos') + ', com XP em dobro.</p>';
  if (sessao.ineditos && sessao.ineditos.n >= 5) html += '<p class="pequeno">Nos ' + sessao.ineditos.n + ' itens que você via pela primeira vez, acerto de <b>' + pct(sessao.ineditos.c, sessao.ineditos.n) + '%</b>. É a medida mais fiel do seu nível: item repetido se reconhece.</p>';
  if (sessao.comboMax >= 3) rodape += '<p class="pequeno mudo">Maior sequência de acertos: ' + sessao.comboMax + '.</p>';
  html += '</div>';
  let proximoAcaoBtn = '';
  if (sessao.st && sessao.tipoSubtema === 'pre') {
    // Subtema sem artigo de lei (matéria doutrinária): o passo seguinte é a aula
    proximoAcaoBtn = artsDoSubtema(SUBTEMAS.get(sessao.st) || {}).length
      ? '<button class="btn primario" data-acao="st-lei" data-st="' + esc(sessao.st) + '">Próximo: ler a lei do subtema</button>'
      : '<button class="btn primario" data-acao="st-aula" data-st="' + esc(sessao.st) + '">Próximo: a aula do subtema</button>';
  } else if (sessao.st && sessao.tipoSubtema === 'pratica') {
    proximoAcaoBtn = '<button class="btn primario" data-acao="subtema" data-st="' + esc(sessao.st) + '">Voltar ao subtema</button>';
  }
  const refazer = idsParaRefazer().length ? '<button class="btn" data-acao="refazer-erros">Refazer ' + pl(idsParaRefazer().length, 'erro ou branco', 'erros e brancos') + '</button>' : '';
  // Fluxo guiado (12/2026): no fim, "Seguir" para a próxima da fila do dia, direto; "Parar por hoje" ao lado. A trilha
  // aberta pelo Mais (pré-teste e prática do subtema) mantém o próximo passo dela
  const acoesFim = proximoAcaoBtn ? '<div class="linha-btns">' + proximoAcaoBtn + refazer + '<button class="btn" data-acao="fechar-sessao">Concluir</button></div>'
    : fimDeEtapa(null, '<button class="btn" data-acao="fechar-sessao">Parar por hoje</button>', refazer);
  // A próxima ação fica logo abaixo da nota e do que a sessão rendeu, antes dos detalhes (onde errou, revisar itens)
  html += cartaoArmadilhasSessao(ids);
  html += acoesFim;
  html += cartaoGanhos();
  if (sessao.modo === 'simulado' && Object.keys(porDisc).length > 1) {
    html += '<div class="cartao"><h2>Por disciplina</h2><div class="tabela-env"><table class="tabela"><thead><tr><th>Disciplina</th><th>C</th><th>E</th><th>B</th><th>Líquida</th><th>Pontos</th></tr></thead><tbody>' +
      Object.entries(porDisc).sort((a, b) => b[1].ptMax - a[1].ptMax).map(([dd, v]) => { const t = v.c + v.e + v.b; return '<tr><td>' + esc((DI.get(dd) || { nome: dd }).nome) + '</td><td class="num">' + v.c + '</td><td class="num">' + v.e + '</td><td class="num">' + v.b + '</td><td class="num">' + (v.c - v.e + v.eMc) + ' (' + pct(v.c - v.e + v.eMc, t) + '%)</td><td class="num">' + v.pt + ' de ' + v.ptMax + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="pequeno mudo">' + comNumeros('Pontos: {regraPesos}' + (PESO_BASICA === 1 && PESO_ESPECIFICA === 1 ? ', como no edital (item 8.11.2)' : '')) + '. A ordem segue o que cada disciplina pesa na nota.</p></div>';
  }
  const nd = dc + de;
  if (nd) {
    const taxa = pct(dc, nd), semChute = liq - dc + de;
    html += '<div class="cartao"><h2>Chutar ou deixar em branco?</h2><p>Nos ' + pl(nd, 'item marcado', 'itens marcados') + ' com dúvida, você acertou ' + dc + ' (' + taxa + '%). ' +
      (taxa > 50 ? 'Acima de 50%, o chute rendeu pontos: sem ele, sua nota seria ' + semChute + '.' : taxa === 50 ? 'Exatamente 50%: chutar ou deixar em branco deu no mesmo.' : 'Abaixo de 50%, o chute custou pontos: deixando esses itens em branco, sua nota seria ' + semChute + '.') +
      '</p><p class="mudo pequeno">No Cebraspe, chutar só compensa quando a chance de acerto passa de 50%.</p></div>';
  }
  const lista = ids.map((id) => { const q = QI.get(id), r = sessao.resp[id] || BRANCO; return { q, cls: r === BRANCO ? 'B' : r === q.g ? 'C' : 'E' }; });
  // Erros e brancos à vista; as certas a um toque (numa sessão boa, a lista inteira empurrava o fim da tela)
  const linhaRev = (x) => '<button data-acao="revisar-item" data-q="' + esc(x.q.id) + '" data-r="' + esc(sessao.resp[x.q.id] || BRANCO) + '"><span class="marca-res ' + x.cls + '">' + ({ C: '✓', E: '✗', B: '–' }[x.cls]) + '</span><span class="txt">' + esc(x.q.e) + '</span></button>';
  const falhas = lista.filter((x) => x.cls !== 'C'), certas = lista.filter((x) => x.cls === 'C');
  html += '<div class="secao"><div class="secao-cab"><h2>Revisar itens</h2><span class="mudo pequeno">' + (falhas.length ? pl(falhas.length, 'erro ou branco', 'erros e brancos') : 'nenhum erro') + '</span></div>' +
    (falhas.length ? '<div class="lista-rev">' + falhas.map(linhaRev).join('') + '</div>' : '') +
    (certas.length ? (falhas.length ? '<details class="det-lista det-certas"><summary>' + pl(certas.length, 'certa', 'certas') + '</summary><div class="lista-rev">' + certas.map(linhaRev).join('') + '</div></details>' : '<div class="lista-rev">' + certas.map(linhaRev).join('') + '</div>') : '') + '</div>';
  if (sessao.xp) rodape += '<p class="pequeno mudo">+' + fmtNum(sessao.xp) + ' XP nesta sessão.</p>';
  if (rodape) html += '<div class="rodape-resultado">' + rodape + '</div>';
  return html;
}

/* ================= Folha (painel sobreposto) ================= */
// O foco volta, ao fechar, para o botão que abriu a folha (quem navega pelo teclado não perde o lugar)
let folhaOrigem = null;
function abrirFolha(html, rotulo) {
  const f = document.getElementById('folha');
  if (f.hidden) folhaOrigem = document.activeElement;
  f.innerHTML = '<div class="folha-painel">' + html + '</div>';
  f.setAttribute('aria-label', rotulo || 'Detalhes');
  f.hidden = false;
  f.scrollTop = 0;
  trancarFundo();
  const b = f.querySelector('[data-acao="fechar-folha"]');
  if (b) b.focus(); else focarDialogo(f);
  sincronizarHistorico();
}
function fecharFolha() {
  const f = document.getElementById('folha'), aberta = !f.hidden;
  f.hidden = true; f.innerHTML = ''; UI.folhaAula = null; sincronizarHistorico();
  // Devolve o fundo antes de devolver o foco: com #sessao ainda inerte, focar nela não teria efeito
  trancarFundo();
  if (aberta && folhaOrigem && folhaOrigem.isConnected && typeof folhaOrigem.focus === 'function') folhaOrigem.focus();
  else if (aberta) { const v = document.getElementById(document.getElementById('sessao').hidden ? 'conteudo' : 'sessao'); if (v) try { v.focus({ preventScroll: true }); } catch (e) { /* segue */ } }
  folhaOrigem = null;
}
function cabFolha(rotulo, titulo) { return '<div class="folha-cab"><div><span class="rotulo">' + esc(rotulo) + '</span><h2>' + esc(titulo) + '</h2></div><button class="btn pequeno" data-acao="fechar-folha">Fechar</button></div>'; }
function folhaItem(id, resp) {
  const q = QI.get(id);
  let html = cabFolha(nomeBloco(q.b), q.id) + renderApoio(q, false) + renderComando(q) + '<p class="enunciado">' + marcarTermos(q.e, 3) + '</p>' + notaEstadosItem(q) + renderAlternativas(q, resp, true);
  if (resp) html += '<div class="veredito ' + (resp === BRANCO ? 'defesa' : resp === q.g ? 'ok' : 'no') + '"><span>' + (resp === BRANCO ? (sessao.modo === 'simulado' ? 'Em branco.' : 'Em branco: defesa, sem perder coração.') : 'Você marcou ' + nomeResp(q, resp) + '.') + ' Gabarito: ' + nomeGab(q).toUpperCase() + '.</span></div>';
  abrirFolha(html + renderExplicacao(q, { semGab: !!resp, causa: resp && resp !== q.g ? barraCausa(q, resp) : '' }), 'Item ' + q.id);
}
// Artigo aberto na própria tela, logo abaixo do botão: sem folha por cima e sem trocar de aba, para funcionar igual em
// qualquer aparelho. O mesmo botão fecha. Com "lista" (os artigos de um subtema), a caixa ganha anterior e próximo.
let nCaixaArt = 0;
function botaoArt(k, qid, rotulo, lista) {
  const id = 'art-' + (++nCaixaArt);
  return '<button class="linkish" data-acao="art-inline" data-art="' + esc(k) + '"' + (qid ? ' data-q="' + esc(qid) + '"' : '') + ' data-box="' + id + '" aria-expanded="false" aria-controls="' + id + '">' + esc(rotulo || 'Ler inteiro, grifado: ' + nomeArt(k)) + '</button>' +
    '<div class="art-inline" id="' + id + '"' + (lista ? ' data-lista="' + esc(lista.join(',')) + '"' : '') + ' hidden></div>';
}
function htmlArtInline(k, qid, lista, box, remissao) {
  const a = ARTI.get(k), L = LEIS[a.lei], i = lista ? lista.indexOf(k) : -1;
  const nav = (x, t) => '<button class="btn pequeno" data-acao="art-inline" data-art="' + esc(x) + '" data-box="' + box + '">' + t + '</button>';
  return '<div class="art-inline-cab"><b>' + esc(L.curto + ' · ' + rotuloArt(k)) + '</b>' + (a.estrutura.length ? '<span class="pequeno mudo">' + esc(a.estrutura.join(' · ')) + '</span>' : '') + '</div>' +
    (L.aviso ? '<p class="aviso-conferir">' + esc(L.aviso) + '</p>' : '') + htmlClaro(a, remissao) + '<div class="texto-lei' + (L.marcadores ? ' manual' : '') + '">' + textoLei(a, qid ? [qid] : []) + '</div>' + (remissao ? '' : caixaJuridiques(a)) +
    (remissao ? '' : '<p class="pequeno mudo legenda-fixa"><span class="g-erro">onde você erra</span><span class="g-alerta">palavra-chave</span>' + (UI.camadas.cai ? '<span class="g-cai">o que cai</span>' : '') + '</p>') +
    (i >= 0 ? '<div class="linha-btns">' + (i > 0 ? nav(lista[i - 1], '← ' + esc(nomeArt(lista[i - 1]))) : '') + (i < lista.length - 1 ? nav(lista[i + 1], esc(nomeArt(lista[i + 1])) + ' →') : '') + '</div>' : '');
}
function abrirArtInline(alvo) {
  const k = alvo.dataset.art, box = document.getElementById(alvo.dataset.box);
  if (!box || !ARTI.get(k)) return;
  const fechar = !box.hidden && box.dataset.art === k;
  document.querySelectorAll('[data-box="' + alvo.dataset.box + '"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (fechar) {
    box.hidden = true; box.innerHTML = ''; box.dataset.art = '';
    const aberta = [...document.querySelectorAll('.art-inline:not([hidden])')].pop();
    UI.artInline = aberta ? aberta.dataset.art : null;
    return;
  }
  // Artigo já aberto mais acima na mesma cadeia de remissões: em vez de abrir de novo dentro dele mesmo, leva até lá
  const ancestral = box.parentElement && box.parentElement.closest('.art-inline[data-art="' + CSS.escape(k) + '"]');
  if (ancestral) { ancestral.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const lista = box.dataset.lista ? box.dataset.lista.split(',') : null;
  box.innerHTML = htmlArtInline(k, alvo.dataset.q || box.dataset.q, lista, alvo.dataset.box, box.classList.contains('remissao'));
  if (alvo.dataset.q) box.dataset.q = alvo.dataset.q;
  box.hidden = false;
  box.dataset.art = k;
  const dono = document.querySelector('[aria-controls="' + CSS.escape(alvo.dataset.box) + '"][data-art="' + CSS.escape(k) + '"]');
  if (dono) dono.setAttribute('aria-expanded', 'true');
  UI.artInline = k;
  // ao trocar pelo anterior ou próximo, o começo do artigo novo fica à vista
  if (!alvo.getAttribute('aria-controls')) box.scrollIntoView({ block: 'start' });
  try { marcarLido(k); } catch (e) { registrarErro('marcar o artigo como lido', e); }
}
