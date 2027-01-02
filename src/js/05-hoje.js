/* ================= Hoje: roteiro do método ================= */
function contextoHoje() {
  const h = hojeISO();
  const exato = DIAS.find((d) => d.data === h);
  if (exato) return { tipo: 'dia', dia: exato };
  const prox = DIAS.find((d) => d.data > h);
  if (prox) return { tipo: 'folga', prox };
  return { tipo: 'fim' };
}
function blocosDoDia(dia) { return dia && dia.blocos ? dia.blocos : []; }
// Blocos dos dias de questões da semana do plano (segunda até o dia): é o que a revisão do dia treina quando não há
// nada vencido, como no começo do estudo; sem nenhum, os blocos que mais pesam no cargo 3
function blocosDaSemana(dia) {
  const seg = isoDeNum(diaNum(dia.data) - ((diaSemana(dia.data) + 6) % 7));
  const bs = [];
  for (const d of DIAS) if (d.data >= seg && d.data <= dia.data && d.modo === 'treino') for (const b of d.blocos) if (!bs.includes(b)) bs.push(b);
  return bs.length ? bs : FOCO_EDITAL.slice();
}
// Vivo: algum dispositivo não vetado nem revogado. Caput vetado com parágrafo em vigor (Lei 9.507, art. 1º; LAI, art. 35) continua
// vivo; caput revogado leva o artigo inteiro, porque revogar "o art. X" alcança os parágrafos, mesmo sem nota neles.
// A conta vem pronta do build (scripts/build.mjs, dividir, com a linhaRevogada daqui), porque a leitura do dia é
// montada antes de o texto dos artigos chegar
const VIVO = new Map(), MORTOS = new Set(D.mortos || []);
function artigoVivo(k) {
  if (!ARTI.has(k)) return false;
  if (!VIVO.has(k)) {
    const a = ARTI.get(k);
    VIVO.set(k, !MORTOS.has(a.lei + ':' + a.id));
  }
  return VIVO.get(k);
}
// Dispositivo revogado: o texto antigo não vale mais e não se estuda. Fica só o rótulo (a numeração pula, e a banca às
// vezes cobra que o parágrafo caiu) com a nota de quem revogou. Notas de redação depois da revogação não mudam isso.
const RE_ROTULO = /^\s*[“"]?(?:Art\.\s?[\dA-Zº°-]+\s?\.?|§\s?\d+\s?\.?\s?[º°]?\.?|Parágrafo único\.?|[IVXLC]+(?:-[A-Z])?\s?[-–]|[a-z]\))/;
function linhaRevogada(linha) {
  const r = RE_ROTULO.exec(linha);
  const rotulo = r ? r[0].replace(/^[\s“"]+/, '').trim() : '';
  const m = /\((Revogad[oa][^)]*)\)(?:[\s.;,:”"]*(?:\((?:Redação dada|Incluíd[oa]|NR|Vide)[^)]*\)|Revogad[oa] pel[oa] [^()]*))*[\s.;,:”"]*$/.exec(linha);
  if (m) return { rotulo, nota: '(' + m[1] + ')' };
  // Só o rótulo e a palavra, em minúscula ou sem parênteses: "a) revogada;", "XXI - (revogado);"
  const s = r && /^\s*\(?(revogad[oa]s?)\)?[\s.;,:”"]*(?:\((?:Redação dada|Incluíd[oa]|NR|Vide)[^)]*\)[\s.;,:”"]*)*$/i.exec(linha.slice(r.index + r[0].length));
  return s ? { rotulo, nota: '(' + s[1].toLowerCase() + ')' } : null;
}
// Leitura do dia: todos os artigos dos blocos do dia, se couberem em LEITURA_MAX; senão, uma seleção
// equilibrada entre os blocos: primeiro os artigos de questões que estão na sua lista curta, depois os
// nunca lidos (o que foi lido pela primeira vez hoje continua contando como não lido), depois os mais cobrados.
// Dia de matéria nova (com subtema no plano): a leitura são os artigos do subtema, os mesmos da aula e das questões
function stDoDia(dia) { return dia && dia.st ? SUBTEMAS.get(dia.st) || null : null; }
function artsDoSubtema(st) { return [...new Set((st.arts || []).filter((k) => artigoVivo(k)))]; }
function leituraDoDia(dia) {
  const st = stDoDia(dia);
  if (st) { const arts = artsDoSubtema(st); return { arts: arts.slice(0, LEITURA_MAX), total: arts.length }; }
  const porBloco = [], todos = [];
  for (const b of blocosDoDia(dia)) {
    const bl = BI.get(b), lista = [];
    for (const a of (bl && bl.artigos) || []) { const k = chave(bl.lei || 'lgpd', a); if (artigoVivo(k) && !todos.includes(k)) { todos.push(k); lista.push(k); } }
    if (lista.length) porBloco.push(lista);
  }
  if (todos.length <= LEITURA_MAX) return { arts: todos, total: todos.length };
  const hoje = hojeISO(), lidos = S.perfil.lidos || {};
  const prio = (k) => ((POR_ART.get(k) || []).some((q) => emRevisao(q.id)) ? 1000 : 0) + (lidos[k] && lidos[k] !== hoje ? 0 : 100) + importancia(k);
  const filas = porBloco.map((l) => l.slice().sort((x, y) => prio(y) - prio(x)));
  const escolhidos = new Set();
  for (let i = 0; escolhidos.size < LEITURA_MAX && filas.some((f) => f.length); i++) { const k = filas[i % filas.length].shift(); if (k) escolhidos.add(k); }
  return { arts: todos.filter((k) => escolhidos.has(k)), total: todos.length };
}
function artigosDoDia(dia) { return leituraDoDia(dia).arts; }




// "Recomeçar do zero" apaga a sessão guardada: vai em "extra" do passo, que o roteiro mostra e o cartão do topo não
function botaoRecomecar(k) { return pausaDe(k) ? '<button class="btn pequeno" data-acao="descartar-pausa" data-k="' + esc(k) + '">Recomeçar do zero</button>' : ''; }
// Minutos honestos para n itens: no ritmo da própria pessoa (a mediana de segundos por item dos dias recentes) ou, sem
// histórico, um minuto por item
function minItens(n) { const r = ritmo(), s = r && r.s ? r.s : 60; return Math.max(2, Math.round((n * s) / 60)); }
// Cada passo traz, além dos botões do roteiro, a ação que o inicia direto (go: data-acao e data-*) e o tempo estimado
// (min): é o que a fila do dia (proximaAtividade) usa para o botão "Estudar agora" e o "Seguir" do fim de cada etapa
function roteiroHoje() {
  const ctx = contextoHoje();
  const dia = ctx.tipo === 'dia' ? ctx.dia : null;
  const d = diaLog();
  const blocos = blocosDoDia(dia);
  const venc = listaVencida().length;
  const manut = manutencaoHoje().length;
  const leitura = leituraDoDia(dia);
  const arts = leitura.arts;
  const lidosHoje = (d.a || []).filter((a) => arts.includes(a)).length;
  const stPlano = dia && dia.modo === 'treino' ? stDoDia(dia) : null;
  const stH = stPlano || subtemaDoDia();
  const dd = discDeHoje();
  const chaveInt = 'i:' + hojeISO();

  const passos = [];
  // O núcleo cabe no dia útil do plano (1 h): revisão, questões do tema, lei, aula (em dia de matéria nova) e
  // intercaladas (onde entram português e inglês). Os cards saíram do roteiro: prazos, deve × pode e as lacunas dos
  // cards se treinam no modo Testar da lei seca, no próprio artigo, e nas questões de número trocado. Dia de plano mais
  // longo (fim de semana) acrescenta a fixação e a discursiva; dia com discursiva no plano traz a discursiva.
  const longo = !!dia && (metaMin(dia.data) || 0) > 60;

  // Revisão espaçada (~10 min): questões vencidas e manutenção
  // Feita quando a fila zera ou quando já se revisou uma sessão inteira hoje: com fila longa, o passo de ~10 min não
  // pode exigir várias sessões no mesmo dia, senão o roteiro fica parado nele
  const revistos = (d.rv || 0) + (d.m || 0), revFeita = (venc === 0 && manut === 0) || revistos >= revSessao();
  // Questões do tema / pré-teste (~15 min)
  let qTemaFeita = false;
  let qTemaBtns = '';
  let qTemaTxt = '', qTemaGo = null, qTemaMin = 15, qTemaSub = '';
  if (dia) {
    qTemaFeita = !!S.perfil.feitos[dia.data];
    const nDia = nItensDoDia(dia);
    qTemaTxt = dia.modo === 'simulado'
      ? 'Simulado do dia: ' + nDia + ' itens, com tempo e nota líquida.'
      : nDia + ' questões para achar os pontos cegos do tema: ' + (dia.blocos || []).map(nomeBloco).join(', ') + '.';
    qTemaGo = { acao: 'iniciar-dia', dados: { dia: dia.data } };
    qTemaMin = dia.modo === 'simulado' ? Math.round(nDia * RITMO_PROVA_MIN) : minItens(nDia);
    qTemaBtns = '<button class="btn pequeno primario" data-acao="iniciar-dia" data-dia="' + dia.data + '">' +
      esc(rotuloPausa(dia.data, (qTemaFeita ? 'Outra rodada' : 'Resolver questões') + ' · ' + nDia + ' itens')) + '</button>';
  } else {
    qTemaFeita = !!S.perfil.feitos['r:' + hojeISO()];
    const n = nPreTeste();
    // Dia sem sessão do plano (o domingo): quem já tem histórico treina a disciplina que mais tira pontos da nota; o
    // pré-teste geral fica para quem ainda não tem medida
    const pr = prontidao(), lw = pr.linhas.filter((l) => l.p != null && l.perde >= 1).sort((a, b) => b.perde - a.perde)[0], pd = lw ? lw.d : null;
    qTemaTxt = pd ? 'Sem sessão do plano hoje: ' + n + ' questões de ' + nomeFoco(pd) + ', a disciplina que mais tira pontos da sua nota (cerca de ' + Math.round(lw.perde) + ' dos ' + PONTOS_DISC[pd] + ').'
      : 'Sem sessão programada hoje: ' + n + ' questões para medir o nível nos blocos centrais.';
    qTemaSub = pd ? nomeFoco(pd) + ' · a que mais tira pontos' : 'Blocos centrais';
    qTemaGo = { acao: 'treino-rapido', dados: Object.assign({ n: String(n), pre: '1' }, pd ? { d: pd } : {}) };
    qTemaMin = minItens(n);
    qTemaBtns = '<button class="btn pequeno primario" data-acao="treino-rapido" data-n="' + n + '" data-pre="1"' + (pd ? ' data-d="' + esc(pd) + '"' : '') + '>' + (pd ? esc(nomeFoco(pd)) + ' · ' + n + ' itens' : 'Treino rápido (' + n + ' itens)') + '</button>';
  }
  passos.push({
    titulo: dia && dia.modo === 'simulado' ? 'Simulado do dia' : 'Questões do tema (~15 min)',
    feito: qTemaFeita,
    // O assunto concreto à vista nos passos fechados (antes, só o "O que é" recolhido dizia de que tema eram as questões)
    sub: dia ? (dia.modo === 'simulado' ? nItensDoDia(dia) + ' itens' : (dia.blocos || []).map(nomeBloco).join(' · ')) : qTemaSub,
    go: qTemaGo, min: qTemaMin,
    texto: qTemaTxt,
    botoes: qTemaBtns,
    extra: dia ? botaoRecomecar(dia.data) : ''
  });

  // Dias perdidos do plano: a recuperação entra logo depois das questões do dia
  // Atraso grande: o cartão de recomeço resolve o atraso de uma vez; o roteiro não manda recuperar dia por dia (eram
  // semanas de sessões de recuperação na frente do estudo do dia)
  const grande = pendencias().length >= ATRASO_GRANDE;
  const rec = grande ? null : proximaRecuperacao(), atrasados = blocosAtrasados();
  if (rec) passos.push({ titulo: 'Recuperar o atraso', semNumero: true, feito: !!S.perfil.feitos['rec:' + hojeISO()],
    go: { acao: 'recuperar' }, min: minItens(rec.falta.reduce((a, f) => a + (f.falta || 0), 0) || 10),
    texto: rec.falta.map((f) => nomeBloco(f.b)).join(', ') + (atrasados.length > rec.falta.length ? ' (depois, mais ' + pl(atrasados.length - rec.falta.length, 'matéria', 'matérias') + ')' : '') + '.',
    botoes: botaoRecuperar() });

  // Lei seca com grifos (~15 min)
  const metaLeitura = arts.length ? Math.min(arts.length, metaArtigos()) : 0;
  // Matéria nova sem lei seca (segurança da informação, inglês, contabilidade): o passo de leitura sai do roteiro, e a
  // aula vem logo depois das questões. Antes aparecia "Ler os artigos", que abria o subtema sem nenhum artigo, e o
  // passo só se cumpria lendo 3 artigos quaisquer
  // Desde 25/12/2026 vale para todo dia do plano, e não só para o de subtema marcado: gestão, riscos, revisão e simulado
  // traziam um passo de lei sem artigo nenhum, que só abria a aba
  const semLei = !!dia && !arts.length;
  const leiFeita = semLei || (arts.length ? lidosHoje >= metaLeitura : (d.a || []).length >= 3);
  if (!semLei) passos.push({
    titulo: 'Lei seca com grifos (~' + (longo ? 15 : 10) + ' min)',
    feito: leiFeita,
    sub: arts.length ? arts.slice(0, Math.min(3, metaLeitura)).map(nomeArt).join(' · ') + (metaLeitura > 3 ? ' e mais ' + (metaLeitura - 3) : '') : stPlano ? stPlano.nome : '',
    go: stPlano ? { acao: 'st-lei', dados: { st: stPlano.id } } : arts.length ? { acao: 'ler-dia' } : { acao: 'ir', dados: { vista: 'lei' } },
    min: arts.length ? Math.max(2, 2 * (metaLeitura - lidosHoje)) : 10,
    texto: arts.length
      ? 'Leitura atenta dos ' + metaLeitura + ' artigos prioritários com grifos de prazos, verbos e exceções (' + lidosHoje + ' de ' + metaLeitura + ' lidos hoje).'
      : 'Consulte os artigos das normas com destaque para armadilhas Cebraspe.',
    botoes: stPlano ? '<button class="btn pequeno' + (!leiFeita && qTemaFeita ? ' primario' : '') + '" data-acao="st-lei" data-st="' + esc(stPlano.id) + '">Ler os artigos</button>'
      : arts.length
      ? '<button class="btn pequeno' + (!leiFeita && qTemaFeita ? ' primario' : '') + '" data-acao="ler-dia">Ler artigos (' + lidosHoje + '/' + metaLeitura + ')</button>'
      : '<button class="btn pequeno" data-acao="ir" data-vista="lei">Abrir legislação</button>'
  });

  // Aula da trilha (~10 min): no dia de matéria nova do plano, nos dias longos e nos que reservam uma trilha
  const aulaFeita = !!S.perfil.feitos['aula:' + hojeISO()] || (dia && !!S.perfil.feitos['aula:' + dia.data]);
  if (stPlano || (stH && (longo || (dia && dia.trilha === stH.trilha) || (semLei && dia.modo === 'treino')))) passos.push({
    titulo: 'Aula da trilha & jurisprudência (~10 min)',
    feito: aulaFeita,
    sub: stH.nome,
    go: stPlano ? { acao: 'st-aula', dados: { st: stPlano.id } } : { acao: 'aula-folha', dados: { st: stH.id, marca: '1' } }, min: 10,
    texto: (nomeTrilha(stH.trilha) || 'Trilha do zero') + ': ' + stH.nome + '. Mapa mental, exemplos e as armadilhas da banca.',
    botoes: stPlano ? '<button class="btn pequeno' + ((semLei ? qTemaFeita : leiFeita) && !aulaFeita ? ' primario' : '') + '" data-acao="st-aula" data-st="' + esc(stPlano.id) + '">Abrir a aula</button>'
      : '<button class="btn pequeno' + ((semLei ? qTemaFeita : leiFeita) && !aulaFeita ? ' primario' : '') + '" data-acao="aula-folha" data-st="' + esc(stH.id) + '" data-marca="1">Abrir aula da trilha</button>'
  });

  // Fixação prática (~5 min): nos dias longos e nos de matéria nova, logo depois da aula
  const chT = 't:' + hojeISO();
  const fixFeita = !!S.perfil.feitos[chT];
  if (longo || stPlano) passos.push({
    titulo: 'Fixação prática (~5 min)',
    feito: fixFeita,
    go: stH ? { acao: 'trilha-sessao', dados: { st: stH.id, tipo: 'pratica', n: '5' } } : { acao: 'treino-rapido', dados: { n: '5' } }, min: minItens(5),
    texto: '5 itens práticos para aplicar os artigos lidos e consolidar os pontos exigidos pela banca.',
    botoes: stH
      ? '<button class="btn pequeno' + (aulaFeita && !fixFeita ? ' primario' : '') + '" data-acao="trilha-sessao" data-st="' + esc(stH.id) + '" data-tipo="pratica" data-n="5">' + esc(rotuloPausa('t:' + stH.id + ':pratica:5', 'Fixar na prática (5 itens)')) + '</button>'
      : '<button class="btn pequeno" data-acao="treino-rapido" data-n="5">Treino curto (5 itens)</button>'
  });

  // A revisão vem depois da matéria nova (24/12/2026): na frente, ela tomava o tempo de quem estuda pouco por dia
  // Centenas de vencidas da base antiga: uma vez, o teste de 30 no lugar da revisão
  if (basePendente()) passos.push({
    titulo: 'Teste da base (~' + minItens(BASE_N) + ' min)', feito: false, rev: true,
    sub: BASE_N + ' questões de Proteção de Dados',
    go: { acao: 'teste-base' }, min: minItens(BASE_N),
    texto: 'Você tem muitas revisões vencidas de Proteção de Dados. Em vez de rever todas, responda ' + BASE_N + ', espalhadas pela matéria: com ' + Math.round(BASE_OK * 100) + '% de acerto, as antigas passam a no máximo ' + BASE_DIA + ' por dia. Abaixo disso, voltam só os pontos em que você errou ou que o teste não alcançou.',
    botoes: '<button class="btn pequeno primario" data-acao="teste-base">' + esc(rotuloPausa('base-pd', 'Fazer o teste · ' + BASE_N + ' questões')) + '</button>'
  });
  else passos.push({
    titulo: 'Revisão espaçada (~10 min)', rev: true,
    feito: revFeita,
    go: { acao: 'iniciar-revisao' }, min: minItens(Math.min(venc + manut, revSessao()) || 5),
    texto: (venc || manut)
      ? [venc ? pl(venc, 'questão da lista curta', 'questões da lista curta') : '', manut ? pl(manut, 'item de manutenção', 'itens de manutenção') : ''].filter(Boolean).join(', ') + '.' + (venc + manut > revSessao() ? ' Cada sessão traz ' + revSessao() + ', primeiro os erros mais recentes e os que estão perto de sair da lista; o resto vem na próxima.' : '')
      : 'Memória em dia! Nenhum item pendente de revisão para agora.',
    // A sessão traz até REV_SESSAO itens: com fila maior, o botão diz isso, para a revisão não parecer um bloco só
    // Sessão do dia feita com fila sobrando: o resto fica para amanhã, e o roteiro manda seguir (o uso mostrou dias
    // inteiros só revisando, sem chegar ao tema); revisar mais continua possível, sem destaque
    botoes: venc + manut ? (revFeita ? '<p class="pequeno mudo">Revisão de hoje feita. As ' + (venc + manut) + ' restantes voltam nos próximos dias.</p><button class="btn pequeno" data-acao="iniciar-revisao">Revisar mais (opcional)</button>' : '<button class="btn pequeno primario" data-acao="iniciar-revisao">' + (venc + manut > revSessao() ? 'Revisar ' + revSessao() + ' de ' + (venc + manut) : 'Revisar questões (' + (venc + manut) + ')') + '</button>') : ''
  });

  // Treino intercalado: todo dia, com o que falta para a prática chegar ao peso de cada matéria na prova
  const intFeita = !!S.perfil.feitos[chaveInt], nInt = nIntercaladas(), ci = cotasIntercaladas(nInt, estatDisciplinas()), rf = ci.rf;
  const maiores = Object.entries(ci.cotas).filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([d, k]) => (d === 'linguas' ? nomeFoco('linguas').toLowerCase() : DI.get(d).nome) + ' (' + k + ')');
  passos.push({
    titulo: 'Treino intercalado (~' + Math.round(nInt) + ' min)',
    feito: intFeita,
    go: { acao: 'intercaladas' }, min: minItens(nInt),
    sub: maiores.join(' · '),
    texto: nInt + ' itens para a sua prática chegar ao peso de cada matéria na prova' + (maiores.length ? ': ' + maiores.join(', ') : '') + (rf ? '; reforço em ' + DI.get(rf.d).nome + ' (' + Math.round(rf.ac * 100) + '% de acerto, a mais baixa entre as matérias pesadas)' : '') + '.',
    botoes: '<button class="btn pequeno' + (qTemaFeita && leiFeita && !intFeita ? ' primario' : '') + '" data-acao="intercaladas">' + esc(rotuloPausa(chaveInt, 'Treinar itens intercalados')) + '</button>',
    extra: botaoRecomecar(chaveInt)
  });

  // Cards vencidos (~4 min): prazos, números e literalidade se fixam no card, não na questão. Até o ciclo 8 (12/2026) os
  // cards só apareciam na aba Cards e num link da noite, e o uso mostrou 4 min de cards em 30 dias com dezenas vencidos
  const cVenc = cardsVencidos(null, true).length, cHoje = d.k || 0;
  if (cVenc || cHoje) passos.push({
    titulo: 'Cards vencidos (~' + Math.max(2, Math.round(Math.min(CARDS_DIA, cVenc) * 10 / 60)) + ' min)',
    feito: !cVenc || cHoje >= CARDS_DIA,
    go: { acao: 'cards-dia' }, min: Math.max(2, Math.round(Math.min(CARDS_DIA, cVenc) * 10 / 60)),
    sub: pl(cVenc, 'card vencido', 'cards vencidos'),
    texto: 'Prazos, números e o texto literal que a questão cobra e não fixa: ' + Math.min(CARDS_DIA, cVenc) + ' dos ' + pl(cVenc, 'card vencido', 'cards vencidos') + ' de hoje, dos mais atrasados para os mais recentes.',
    botoes: '<button class="btn pequeno primario" data-acao="cards-dia">Revisar ' + Math.min(CARDS_DIA, cVenc) + ' cards</button>'
  });

  // Discursiva: no dia que o plano marca (e nos dias longos, um esboço ou o espelho)
  // Dia de esqueleto (campo esq do plano): só a estrutura, em 10 minutos; o texto inteiro da semana é o do domingo
  const esq = !dd && dia && dia.esq ? TEMAS_DISC.find((t) => t.id === dia.esq) : null;
  const discOk = (dd ? discFeita(dd) : false) || (d.t && (d.t.d || 0) >= 300) || discSalvaHoje();
  const tDisc = dd ? temaDisc(dd) : esq || TEMAS_DISC[0], atrDisc = dd ? pendencias().filter((x) => x.disc).length : 0;
  // No dia do plano, o texto inteiro no tempo sugerido do tema (redação e situação-problema do edital: 40 a 45 min)
  const minDisc = (tDisc && Number(tDisc.minutos)) || 40;
  if (dd || esq || longo) passos.push({
    titulo: dd ? 'Discursiva do dia (~' + minDisc + ' min)' : esq ? 'Discursiva: só o esqueleto (~10 min)' : 'Discursiva ou espelho (~10 min)',
    feito: discOk,
    go: { acao: 'disc-dia', dados: { t: (tDisc && tDisc.id) || 'sancoes' } }, min: dd ? minDisc : 10,
    texto: dd
      ? 'Tema do dia: ' + (tDisc ? tDisc.titulo : 'Tema do edital') + '. Escreva o texto inteiro, como na prova' + (tDisc && tDisc.linhas ? ' (até ' + tDisc.linhas + ' linhas)' : '') + ', e corrija pelos quesitos: a discursiva vale 3 vezes na nota final. Sem ' + minDisc + ' minutos hoje? Faça só o esqueleto, em 10, e deixe o texto inteiro para outro dia.' + (atrDisc ? ' Há ' + pl(atrDisc, 'discursiva atrasada', 'discursivas atrasadas') + ': cada uma salva dá baixa primeiro na de hoje e depois na mais antiga.' : '')
      : esq ? 'Tema: ' + esq.titulo + '. Escreva só a tese, os tópicos na ordem dos quesitos e a norma de cada um, sem redigir. Depois compare com o espelho.'
      : 'Pratique a estruturação de tópicos e o padrão de resposta Cebraspe de um tema da ANPD.',
    botoes: '<button class="btn pequeno' + (intFeita && !discOk ? ' primario' : '') + '" data-acao="disc-dia" data-t="' + esc((tDisc && tDisc.id) || 'sancoes') + '">Escrever / Ver espelho</button>'
  });

  // No dia que o plano marca, a discursiva sobe para antes da revisão: no fim da fila, ela nunca chegava a ser escrita
  if (dd || esq) {
    const iD = passos.findIndex((p) => p.titulo.startsWith('Discursiva')), iR = passos.findIndex((p) => p.rev);
    if (iD > iR && iR >= 0) passos.splice(iR, 0, passos.splice(iD, 1)[0]);
  }
  let n = 0;
  for (const p of passos) if (!p.semNumero) p.titulo = ++n + '. ' + p.titulo;
  return { dia, passos };
}

/* ================= Atraso do plano: nada fica sem estudar ================= */
// Dias do plano (desde o início do uso do app) cuja sessão não foi feita, e a leitura desses dias nunca aberta. Nada
// sai daqui por prazo: o dia só sai quando a matéria dele é estudada, por qualquer caminho, ou quando é dispensado.
// - Dia de questões dá baixa sozinho quando, a partir da data dele, você respondeu ao menos metade dos itens
//   previstos (mínimo 10) dos blocos daquele dia, em qualquer sessão (recuperação, treino, batalha, intercaladas).
// - Dia de revisão perdido não vira atraso: o que venceu continua na lista curta e entra na próxima revisão.
// - Simulado perdido fica na lista, para ser feito quando der.
// A recuperação mistura os blocos atrasados, dos dias mais antigos para os mais novos, e entra no roteiro do dia.
function tocadosDesde(b, desde) {
  let n = 0;
  for (const q of POR_BLOCO.get(b) || []) { if (!itemNoEdital(q)) continue; const r = rec(q.id); if (r && r[0] >= 0 && r[4] >= desde) n++; }
  return n;
}
// Quanto cada matéria do dia pede: metade da sua parte dos itens previstos (mínimo 3, nunca mais que o bloco tem)
function alvoBloco(dia, b) { return Math.min((POR_BLOCO.get(b) || []).filter(itemNoEdital).length, Math.max(3, Math.ceil(dia.n / dia.blocos.length / 2))); }
// O que ainda falta em cada matéria do dia para ele dar baixa
function faltaDoDia(dia) {
  const desde = diaNum(dia.data);
  return (dia.blocos || []).map((b) => ({ b, falta: Math.max(0, alvoBloco(dia, b) - tocadosDesde(b, desde)) })).filter((x) => x.falta > 0);
}
function diaCompensado(dia) { return dia.modo === 'treino' && dia.blocos.length > 0 && !faltaDoDia(dia).length; }
// Todos os artigos vivos dos blocos do dia (a leitura do dia mostra no máximo LEITURA_MAX deles)
function artigosTodosDoDia(dia) {
  if (stDoDia(dia)) return artsDoSubtema(stDoDia(dia));
  const out = [];
  for (const b of blocosDoDia(dia)) { const bl = BI.get(b); for (const a of (bl && bl.artigos) || []) { const k = chave(bl.lei || 'lgpd', a); if (artigoVivo(k) && !out.includes(k)) out.push(k); } }
  return out;
}
// Leitura atrasada de um dia passado: conta como feita quando você leu tantos artigos daquele dia quanto a leitura do
// dia pedia (todos, ou LEITURA_MAX); até lá, mostra os não lidos que faltam, os mais importantes primeiro
function leituraAtrasadaDoDia(dia, lidos) {
  const todos = artigosTodosDoDia(dia), alvo = Math.min(todos.length, LEITURA_MAX), feitos = todos.filter((k) => lidos[k]).length;
  return feitos >= alvo ? [] : todos.filter((k) => !lidos[k]).sort((a, b) => importancia(b) - importancia(a)).slice(0, alvo - feitos);
}
// Discursiva do plano: o dia com "disc" pede uma discursiva corrigida e salva (uma por semana; duas nas seis últimas).
// Cada correção salva dá baixa em um dia: o de hoje primeiro, depois o atrasado mais antigo, depois o próximo da semana
// (adiantar vale). Vale qualquer tema; o do dia vem sugerido. A baixa fica em S.perfil.feitos['disc:' + data].
// Cota da semana (segunda a domingo): uma discursiva completa, escrita e corrigida pelos quesitos, e um simulado de 30
// itens ou mais com tempo. Ficam à vista abaixo do roteiro até serem cumpridas e não entram na contagem do roteiro do
// dia (que fecha completo sem elas). O simulado do plano na semana também cumpre a cota.
const SIM_SEMANA_N = 30;
function formatoEditalDisc(t) { return (t.parte === 'redacao' || t.parte === 'situacao') && t.linhas === 20 && t.pontos === 20; }
function cotaSemana() {
  const sem = semanaAtual(), fim = isoDeNum(diaNum(sem) + 6);
  const discOk = Object.values(S.disc).some((st) => (st.tentativas || []).some((x) => x.d >= sem));
  const simOk = S.simulados.some((x) => x.data >= sem && x.n >= SIM_SEMANA_N);
  const tent = (id) => ((S.disc[id] || {}).tentativas || []).length;
  // Entre os menos treinados, primeiro os temas com espelho oficial da banca: são a única régua externa de severidade
  const oficial = (t) => (/^oficial-/.test(t.id) ? 0 : 1);
  // Tema marcado como fora do cargo 3 (campo fora) não entra no rodízio
  // Formato do edital primeiro (item 9.1: redação e questão com situação-problema, até 20 linhas e 20 pontos cada; são
  // os temas com `parte`). Os de outros formatos (30 ou 50 linhas, 10 ou 30 pontos) ficam como treino extra na página
  // de discursivas e só seriam sugeridos se não houvesse nenhum no formato
  const noFormato = (t) => (formatoEditalDisc(t) ? 0 : 1);
  const tema = TEMAS_DISC.filter((t) => !t.fora).sort((a, b) => noFormato(a) - noFormato(b) || tent(a.id) - tent(b.id) || oficial(a) - oficial(b))[0];
  const simPlano = DIAS.find((x) => x.modo === 'simulado' && x.data >= hojeISO() && x.data <= fim);
  const chaveSim = 'sim:' + sem;
  return [
    { titulo: 'Discursiva da semana', feito: discOk,
      texto: discOk ? 'Feita nesta semana.' : (tema ? 'Texto inteiro, no limite de linhas e no tempo, corrigido pelos quesitos. Sugestão: ' + tema.titulo + (tent(tema.id) ? '' : ' (tema ainda não treinado)') + '.' : ''),
      botoes: discOk || !tema ? '' : '<button class="btn pequeno" data-acao="disc-dia" data-t="' + esc(tema.id) + '">Escrever</button>' },
    // Com o simulado do plano ainda por vir na semana, o cartão aponta para ele e não oferece o de 30: em 27/12/2026 o
    // de 30 foi feito por engano no lugar do de domingo, e na véspera o botão seguia ali
    simPlano && simPlano.data > hojeISO() && !simOk && !pausaDe(chaveSim) ? { titulo: 'Simulado da semana (' + nItensDoDia(simPlano) + ' itens)', feito: false,
      texto: 'É o do plano, marcado para ' + fmtData(simPlano.data, { weekday: 'long' }).toLowerCase() + '. Até lá, vale mais avançar na matéria.', botoes: '' } :
    { titulo: 'Simulado da semana (' + SIM_SEMANA_N + ' itens)', feito: simOk,
      texto: simOk ? 'Feito nesta semana.' : 'Com tempo e sem gabarito até entregar: treina ritmo, resistência e a decisão de chutar.' + (simPlano ? ' O simulado do plano de ' + fmtData(simPlano.data, { weekday: 'long' }) + ' também cumpre a cota.' : ''),
      botoes: simOk ? '' : '<button class="btn pequeno" data-acao="simulado-semana">' + esc(rotuloPausa(chaveSim, simuladoDoPlanoHoje() ? 'Fazer o simulado do dia (' + simuladoDoPlanoHoje().n + ' itens)' : 'Fazer o simulado')) + '</button>' },
  ];
}
function cartaoSemana() {
  const c = cotaSemana(), feitas = c.filter((x) => x.feito).length;
  return '<div class="cartao semana"><div class="secao-cab"><h2>Esta semana</h2><span class="mono pequeno mudo">' + feitas + ' de ' + c.length + '</span></div><div class="roteiro">' +
    c.map((p) => '<div class="passo' + (p.feito ? ' feito' : '') + '"><div class="marca-passo">' + (p.feito ? '✓' : '◦') + '</div><div class="corpo-passo"><b>' + esc(p.titulo) + '</b><p>' + esc(p.texto) + '</p>' + (p.botoes ? '<div class="linha-btns">' + p.botoes + '</div>' : '') + '</div></div>').join('') + '</div></div>';
}
function discFeita(dia) { return !!S.perfil.feitos['disc:' + dia.data]; }
function discDeHoje() { const h = hojeISO(); return DIAS_DISC.find((d) => d.data === h) || null; }
function temaDisc(dia) { return TEMAS_DISC.find((t) => t.id === dia.disc) || null; }
// Tentativa salva hoje em qualquer tema: num dia sem discursiva no plano, a baixa vai para outro dia, mas o passo de hoje
// foi cumprido
function discSalvaHoje() { const h = hojeISO(); return Object.values(S.disc).some((st) => (st.tentativas || []).some((x) => x.d === h)); }
function darBaixaDisc() {
  const h = hojeISO(), fim = isoDeNum(HOJE() + ((7 - diaSemana(h)) % 7));
  const atrasadas = pendencias().filter((x) => x.disc).map((x) => x.dia);
  const alvo = [discDeHoje()].concat(atrasadas, DIAS_DISC.filter((d) => d.data > h && d.data <= fim)).find((d) => d && !discFeita(d));
  // a baixa muda as pendências: o cálculo guardado para esta tarefa deixa de valer
  if (alvo) { S.perfil.feitos['disc:' + alvo.data] = 1; pendCache = null; }
  return alvo;
}
function botaoDiscDia(dia, primario) {
  return '<button class="btn pequeno' + (primario ? ' primario' : '') + '" data-acao="disc-dia" data-t="' + esc(dia.disc) + '">' + (estadoDisc(dia.disc).rascunho ? 'Continuar a discursiva' : 'Escrever a discursiva') + '</button>';
}
// Várias partes da tela pedem as pendências no mesmo desenho: o cálculo vale até o fim da tarefa atual
function pendencias() {
  if (!pendCache) {
    pendCache = calcularPendencias();
    if (typeof queueMicrotask === 'function') queueMicrotask(() => { pendCache = null; });
    else setTimeout(() => { pendCache = null; }, 0);
  }
  return pendCache || [];
}
// O atraso conta a partir da criação do perfil (quem começa no meio do plano não herda semanas de atraso), ou do
// início do plano, se a pessoa pedir para incluir os dias anteriores (S.perfil.atrasoDesde). Um plano refeito do zero
// (D.cronograma.atrasoDesde: o replanejamento pelo edital, em 21/12/2026) não herda o atraso do plano antigo. O piso só
// vale a partir dessa data: antes dela (relógio atrasado, testes), o plano antigo segue como era
function pisoPlano() { const c = D.cronograma.atrasoDesde || ''; return c && hojeISO() >= c ? c : ''; }
function inicioAtraso() { const p = S.perfil.atrasoDesde || S.perfil.criado || hojeISO(), c = pisoPlano(); return p > c ? p : c; }
// Dias dispensados: os marcados um a um e os que um recomeço depois de muitos dias fora deixou para a revisão (ficam no
// próprio recomeço, e desfazer o recomeço os traz de volta)
function dispensadosTodos() {
  const d = Object.assign({}, S.perfil.dispensados || {});
  for (const rc of recomecosValidos()) for (const x of rc.dispensa || []) if (ISO_RE.test(x)) d[x] = d[x] || rc.em || 1;
  return d;
}
// Atraso grande: a partir de ATRASO_GRANDE dias do plano pendentes, a lista some e fica uma linha de recomeço
const ATRASO_GRANDE = 7;
// Dias corridos sem estudo até ontem (desde o último dia com resposta, card ou leitura); sem estudo nenhum, desde o
// início do atraso
function diasFora() {
  const h = hojeISO();
  let ult = null;
  for (const [k, d] of Object.entries(S.perfil.dias || {})) if (k < h && d && ((Number(d.r) || 0) + (Number(d.k) || 0) + (Number(d.b) || 0) > 0 || (d.a || []).length || Object.keys(d.t || {}).length) && (!ult || k > ult)) ult = k;
  return ult ? HOJE() - diaNum(ult) - 1 : HOJE() - diaNum(inicioAtraso());
}
// Dias do plano antes do início do atraso, já passados e não dispensados (revisão sem discursiva não conta, como no
// atraso): ficam de fora até a pessoa incluí-los
function diasAntesDoAtraso() {
  const ini = inicioAtraso(), disp = dispensadosTodos();
  const piso = pisoPlano();
  return DIAS.filter((d) => d.data >= piso && d.data < ini && d.data < hojeISO() && !disp[d.data] && (d.modo !== 'revisao' || d.disc));
}
function calcularPendencias() {
  const h = hojeISO(), ini = inicioAtraso();
  const disp = dispensadosTodos(), lidos = S.perfil.lidos || {};
  const out = [];
  for (const dia of DIAS) {
    if (dia.data >= h || dia.data < ini || disp[dia.data]) continue;
    const sessao = !S.perfil.feitos[dia.data] && dia.modo !== 'revisao' && !diaCompensado(dia);
    const ler = leituraAtrasadaDoDia(dia, lidos);
    const disc = !!dia.disc && !discFeita(dia);
    // Dia com as questões feitas e só leitura por fazer não conta como atraso (11/2026): a leitura segue na lei seca
    if (sessao || disc) out.push({ dia, sessao, ler, disc });
  }
  return out;
}
// Blocos dos dias de questões atrasados, na ordem do dia mais antigo; cada um com quantos dias o pedem
function blocosAtrasados(p) {
  const m = new Map();
  for (const x of p || pendencias()) if (x.sessao && x.dia.modo === 'treino') for (const b of x.dia.blocos) m.set(b, (m.get(b) || 0) + 1);
  return [...m.entries()].map(([b, dias]) => ({ b, dias }));
}
function leituraAtrasada(p) {
  const arts = [];
  for (const x of p || pendencias()) for (const k of x.ler) if (!arts.includes(k)) arts.push(k);
  return arts;
}
// Sessão de recuperação: o dia atrasado mais antigo, com o que falta em cada matéria dele. Terminada, o dia dá baixa.
function proximaRecuperacao(p) {
  const x = (p || pendencias()).find((y) => y.sessao && y.dia.modo === 'treino');
  if (!x) return null;
  const falta = faltaDoDia(x.dia);
  return { dia: x.dia, falta, n: falta.reduce((a, f) => a + f.falta, 0) };
}
function cfgRecuperacao() {
  const r = proximaRecuperacao();
  if (!r) return null;
  const usados = new Set();
  const st = stDoDia(r.dia), ids = [];
  // Só conta para o dia item das matérias dele ainda não respondido desde aquele dia (como em faltaDoDia): os do subtema
  // que caem em outra matéria ficam de fora, e cada matéria recebe o que ainda falta dela
  const desde = diaNum(r.dia.data), conta = (q) => { const x = rec(q.id); return !(x && x[0] >= 0 && x[4] >= desde); };
  if (st) for (const id of idsDoSubtemaNoDia(st, r.dia.blocos, Math.max(r.n, 10))) { const q = QI.get(id); if (q && r.dia.blocos.includes(q.b) && !usados.has(id)) { usados.add(id); ids.push(id); } }
  for (const f of r.falta) {
    const ja = ids.filter((id) => { const q = QI.get(id); return q.b === f.b && conta(q); }).length;
    if (f.falta > ja) for (const q of selecionar(poolDe([f.b], null, true).filter((q) => !usados.has(q.id) && conta(q)), f.falta - ja, 'mistas')) { usados.add(q.id); ids.push(q.id); }
  }
  return ids.length ? { modo: 'treino', ids: embaralhar(ids), titulo: 'Recuperação · ' + fmtData(r.dia.data, { weekday: 'short', day: '2-digit', month: '2-digit' }), dia: 'rec:' + hojeISO() } : null;
}
function botaoRecuperar(p) {
  const r = proximaRecuperacao(p);
  return r ? '<button class="btn pequeno primario" data-acao="recuperar">' + esc(rotuloPausa('rec:' + hojeISO(), 'Recuperar ' + fmtData(r.dia.data, { day: '2-digit', month: '2-digit' }) + ' · ' + pl(r.n, 'item', 'itens'))) + '</button>' : '';
}
// Linha que explica o que não entra no atraso: os dias antes do perfil (com botão para incluí-los) e a revisão de ontem
function notaForaDoAtraso() {
  const antes = diasAntesDoAtraso(), ontem = DIAS.find((d) => d.data === isoDeNum(HOJE() - 1));
  let t = '';
  if (antes.length) {
    const dm = (iso) => esc(fmtData(iso, { day: '2-digit', month: '2-digit' })), um = antes.length === 1;
    t += '<p class="pequeno">' + (um ? 'O dia ' + dm(antes[0].data) + ' do plano ficou' : 'Os ' + antes.length + ' dias do plano de ' + dm(antes[0].data) + ' a ' + dm(antes[antes.length - 1].data) + ' ficaram') +
      ' fora do atraso porque o seu perfil começou em ' + dm(inicioAtraso()) + '. <button class="linkish" data-acao="atraso-desde-inicio">' + (um ? 'Incluir esse dia no atraso' : 'Incluir esses dias no atraso') + '</button></p>';
  }
  if (ontem && ontem.modo === 'revisao' && !S.perfil.feitos[ontem.data] && ontem.data >= inicioAtraso()) t += '<p class="pequeno mudo">A revisão de ontem não vira atraso: o que venceu continua na lista curta e entra na próxima revisão.</p>';
  return t;
}
// Dia em que o recomeço põe o primeiro dia parado: hoje, se ainda não houve estudo hoje (e não é domingo); senão amanhã
function diaDoRecomeco() {
  const h = hojeISO(), d = (S.perfil.dias || {})[h], estudou = !!d && ((Number(d.r) || 0) + (Number(d.k) || 0) + (Number(d.b) || 0)) > 0;
  let n = diaNum(h) + (estudou ? 1 : 0);
  while (diaSemana(isoDeNum(n)) === 0) n++;
  return isoDeNum(n);
}
function cartaoPendencias() {
  const p = pendencias();
  if (!p.length) {
    const rcs = recomecosValidos(), ult = rcs[rcs.length - 1];
    const nota = notaForaDoAtraso() + (ult ? '<p class="pequeno mudo">Plano recomeçado em ' + esc(fmtData(ult.para, { day: '2-digit', month: '2-digit' })) + ' (' + (ult.so ? 'o que ficou para trás volta pela revisão e pelas cotas do edital' : 'o que estava parado desde ' + esc(fmtData(ult.de, { day: '2-digit', month: '2-digit' })) + ' andou para a frente' + ((ult.dispensa || []).length ? '; o mais antigo volta pela revisão e pelas cotas do edital' : '')) + '). <button class="btn pequeno" data-acao="recomeco-desfazer">Desfazer</button></p>' : '');
    // O recomeço feito hoje sobe para a tela de Hoje, numa linha com o Desfazer à vista; depois, fica em Explorar
    if (ult && ult.em === hojeISO()) return '<div class="cartao pendencias vazio recomeco-hoje"><div class="secao-cab"><h2>Atraso do plano</h2><span class="mono pequeno mudo">0</span></div>' + nota.slice(notaForaDoAtraso().length) + '</div>';
    return nota ? '<div class="cartao pendencias vazio"><div class="secao-cab"><h2>Atraso do plano</h2><span class="mono pequeno mudo">0</span></div><p class="pequeno mudo">Nada ficou para trás desde ' + esc(fmtData(inicioAtraso(), { day: '2-digit', month: '2-digit' })) + '.</p>' + nota + '</div>' : '';
  }
  // Muitos dias fora: uma lista de 30 dias atrasados não serve para nada. Uma linha só, com o recomeço
  if (p.length >= ATRASO_GRANDE) {
    const n = diasFora(), quando = diaDoRecomeco() === hojeISO() ? 'hoje' : 'amanhã';
    return '<div class="cartao pendencias recomeco-grande"><p><b>' + (n >= ATRASO_GRANDE ? 'Você ficou ' + pl(n, 'dia', 'dias') + ' fora.' : 'O plano acumulou ' + pl(p.length, 'dia', 'dias') + ' de atraso.') + '</b> O plano recomeça ' + quando + '; o que ficou para trás volta pela revisão e pelas cotas do edital.</p>' +
      '<div class="linha-btns"><button class="btn pequeno primario" data-acao="recomecar">Recomeçar ' + quando + '</button></div></div>';
  }
  const bs = blocosAtrasados(p), ler = leituraAtrasada(p), sims = p.filter((x) => x.sessao && x.dia.modo === 'simulado');
  const dias = p.filter((x) => x.sessao).length;
  let h = '<div class="cartao pendencias"><div class="secao-cab"><h2>Atraso do plano</h2><span class="mono pequeno mudo">' + p.length + '</span></div>' +
    '<p class="pequeno mudo">Nada sai daqui sozinho: o dia só sai quando você estuda a matéria dele, por qualquer caminho, ou o dispensa. Ficou dias sem estudar? Recomece: o que não foi feito anda para a frente, na mesma ordem.</p>' +
    '<div class="linha-btns"><button class="btn pequeno" data-acao="recomecar">Recomeçar o plano ' + (diaDoRecomeco() === hojeISO() ? 'hoje' : 'amanhã') + '</button></div>';
  if (bs.length) h += '<div class="atraso-materias">' + bs.slice(0, 6).map((x) => '<span class="chip-atraso">' + esc(nomeBloco(x.b)) + (x.dias > 1 ? ' <b>×' + x.dias + '</b>' : '') + '</span>').join('') + (bs.length > 6 ? '<span class="chip-atraso mais">+' + pl(bs.length - 6, 'matéria', 'matérias') + '</span>' : '') + '</div>' +
    '<div class="linha-btns">' + botaoRecuperar(p) + (ler.length ? '<button class="btn pequeno" data-acao="ler-atraso">Ler ' + Math.min(ler.length, LEITURA_MAX) + (ler.length > LEITURA_MAX ? ' de ' + ler.length : '') + (ler.length === 1 ? ' artigo' : ' artigos') + '</button>' : '') + '</div>';
  else if (ler.length) h += '<div class="linha-btns"><button class="btn pequeno primario" data-acao="ler-atraso">Ler ' + Math.min(ler.length, LEITURA_MAX) + (ler.length > LEITURA_MAX ? ' de ' + ler.length : '') + ' artigos atrasados</button></div>';
  const discs = p.filter((x) => x.disc);
  if (discs.length) h += '<div class="pend"><div class="pend-txt"><b>' + pl(discs.length, 'discursiva atrasada', 'discursivas atrasadas') + '</b><span>A mais antiga: ' + esc(fmtData(discs[0].dia.data, { day: '2-digit', month: '2-digit' })) + ', ' + esc((temaDisc(discs[0].dia) || { titulo: discs[0].dia.disc }).titulo) + '. Cada discursiva corrigida e salva dá baixa numa delas.</span></div><div class="linha-btns">' + botaoDiscDia(discs[0].dia, !bs.length) + '</div></div>';
  for (const x of sims) h += '<div class="pend"><div class="pend-txt"><b>Simulado de ' + esc(fmtData(x.dia.data, { day: '2-digit', month: '2-digit' })) + '</b><span>' + esc(x.dia.atividade) + '</span></div><div class="linha-btns"><button class="btn pequeno" data-acao="iniciar-dia" data-dia="' + x.dia.data + '">' + esc(rotuloPausa(x.dia.data, 'Fazer agora')) + '</button></div></div>';
  h += '<details class="det-lista" data-det="atraso"' + (UI.det.atraso ? ' open' : '') + '><summary>Ver os ' + pl(p.length, 'dia', 'dias') + (dias ? ' (' + dias + ' com sessão)' : '') + '</summary>' +
    p.map((x) => {
      const oque = [x.sessao ? (x.dia.modo === 'simulado' ? 'o simulado' : 'a sessão de ' + x.dia.n + ' itens') : '', x.ler.length ? pl(x.ler.length, 'artigo da leitura', 'artigos da leitura') : '', x.disc ? 'a discursiva' : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1');
      // O que o dia já tem fica à vista: feita a sessão, sobra só a leitura (ou a discursiva)
      const jaFeito = !x.sessao && x.dia.modo !== 'revisao' ? (x.dia.modo === 'simulado' ? 'Simulado feito. ' : 'Questões feitas. ') : '';
      return '<div class="pend"><div class="pend-txt"><b>' + esc(fmtData(x.dia.data, { weekday: 'short', day: '2-digit', month: '2-digit' })) + '</b><span>' + esc(x.dia.atividade) + '</span><span class="pequeno mudo">' + (jaFeito ? '✓ ' + jaFeito : '') + 'Falta' + (!!x.sessao + !!x.ler.length + !!x.disc > 1 || x.ler.length > 1 ? 'm ' : ' ') + esc(oque) + '.</span></div>' +
        '<div class="linha-btns">' + (x.sessao && x.dia.modo !== 'simulado' ? '<button class="btn pequeno" data-acao="iniciar-dia" data-dia="' + x.dia.data + '">' + esc(rotuloPausa(x.dia.data, 'Fazer este dia')) + '</button>' : '') +
        (x.ler.length ? '<button class="btn pequeno" data-acao="ler-pendente" data-dia="' + x.dia.data + '">Ler ' + x.ler.length + '</button>' : '') +
        (x.disc ? botaoDiscDia(x.dia) : '') +
        '<button class="linkish pequeno" data-acao="dispensar-dia" data-dia="' + x.dia.data + '">Dispensar</button></div></div>';
    }).join('') + '</details>';
  return h + notaForaDoAtraso() + '</div>';
}

