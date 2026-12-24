/* ================= Eventos ================= */
// Grupos de blocos de Questões e de baralhos de Cards: o aberto/fechado fica guardado neste aparelho, para sobreviver ao redesenho da lista
document.addEventListener('toggle', (ev) => {
  const g = ev.target;
  if (g && g.matches && g.matches('details.doc')) { (UI.docAbertos ||= {})[g.dataset.doc] = g.open; return; }
  // Disciplinas do edital verticalizado: o aberto/fechado vale enquanto o app está aberto
  // (com filtro ou busca, todas abrem sem ser escolha da pessoa: não grava)
  if (g && g.matches && g.matches('details.ed-d')) { if ((UI.edFiltro || 'todos') === 'todos' && !(UI.edBusca || '').trim()) (UI.edAbertas ||= {})[g.dataset.disc] = g.open; return; }
  if (!g || !g.matches || !g.matches('details[data-grupos]')) return;
  // Capítulos da lei seca: por norma, e a primeira mexida grava o estado de todos (o padrão vem dos capítulos com erro)
  if (g.dataset.grupos === 'lCaps') {
    const todos = [...document.querySelectorAll('#vista-lei details.capitulo')].filter((x) => x.open).map((x) => Number(x.dataset.disc));
    if (UI.lCaps && UI.lCaps.todas) return;
    UI.lCaps = Object.assign({}, UI.lCaps, { [UI.lei]: todos }); gravarLocais(); return;
  }
  const k = g.dataset.grupos === 'cGrupos' ? 'cGrupos' : 'qGrupos', set = new Set(UI[k] || []);
  if (g.open) set.add(g.dataset.disc); else set.delete(g.dataset.disc);
  UI[k] = [...set]; gravarLocais();
}, true);
document.addEventListener('click', async (ev) => {
  // Modo Testar da lei seca e das aulas: a tarja some no toque e volta no segundo. Um prazo cortado por outro grifo
  // (o que cai começando no meio dele) vira pedaços colados: todos abrem juntos. Na leitura fria não há tarja
  const tarja = UI.camadas.teste && ev.target.closest(':is(.texto-lei,.texto-aula) :is(.g-num,.g-verbo,.g-lac)');
  if (tarja && !tarja.closest('.fria')) {
    const g = ['g-lac', 'g-num', 'g-verbo'].find((c) => tarja.classList.contains(c)), abrir = !tarja.classList.contains('revelado'), grupo = [tarja];
    for (const lado of ['previousSibling', 'nextSibling']) for (let n = tarja[lado]; n && n.nodeType === 1 && n.classList.contains(g); n = n[lado]) grupo.push(n);
    grupo.forEach((x) => x.classList.toggle('revelado', abrir));
    return;
  }
  const alvo = ev.target.closest('[data-acao]');
  if (!alvo) { if (ev.target.id === 'folha') fecharFolha(); return; }
  const a = alvo.dataset.acao;
  if (alvo.tagName === 'INPUT' || alvo.tagName === 'SELECT') return;
  // Botão do roteiro (na folha por cima de Hoje): a folha fecha antes, e a ação segue (sessão, lei seca, aula...). O
  // histórico só é acertado depois da ação: acertado antes, o "voltar" da folha fechada desfaria a sessão que abre
  if (a !== 'fechar-folha' && alvo.closest('#folha [data-roteiro]')) {
    const f = document.getElementById('folha');
    f.hidden = true; f.innerHTML = ''; UI.folhaAula = null;
    try { await executar(a, alvo); } catch (e) { registrarErro('botão ' + a, e); }
    trancarFundo(); sincronizarHistorico();
    return;
  }
  try { await executar(a, alvo); } catch (e) { registrarErro('botão ' + a, e); }
});
function sairGuardando() {
  const k = chavePausa(sessao), cards = sessao.modo === 'cards';
  fecharSessao();
  const p = k && pausaDe(k);
  if (p) avisar('II', 'Sessão guardada', resumoPausa(p).replace(/^./, (c) => c.toUpperCase()) + '. Toque em Continuar para seguir de onde parou.');
  else if (cards) avisar('C', 'Cards salvos', 'Os que você avaliou ficam salvos; os outros continuam na fila.');
}
// As gravações da cópia do navegador pedidas durante uma ação saem juntas, no fim da parte síncrona dela
function executar(a, alvo) { return Store.lote(() => executarAcao(a, alvo)); }
async function executarAcao(a, alvo) {
  switch (a) {
    case 'ir':
      // A aba Mais sempre abre o menu do Mais, não a última página aberta lá dentro
      if (alvo.classList.contains('aba') && alvo.dataset.vista === 'mais') { UI.mais = 'menu'; UI.subtema = null; if (UI.vista === 'mais') { renderMais(); window.scrollTo(0, 0); break; } }
      if (alvo.classList.contains('aba') && alvo.dataset.vista !== UI.vista) {
        ROLAGEM[UI.vista] = window.scrollY;
        ir(alvo.dataset.vista, alvo.dataset.vista === 'mais' ? 0 : ROLAGEM[alvo.dataset.vista] || 0);
        break;
      }
      ir(alvo.dataset.vista); break;
    case 'mais': if (sessao) fecharSessao(true); fecharFolha(); UI.mais = alvo.dataset.sub || 'menu'; if (UI.vista !== 'mais') ir('mais'); else { renderMais(); window.scrollTo(0, 0); } break;
    case 'iniciar-dia': iniciarDia(alvo.dataset.dia); break;
    case 'recuperar': { if (retomarPausa('rec:' + hojeISO())) break; const cfg = cfgRecuperacao(); if (cfg) iniciarSessao(cfg); else avisar('✓', 'Sem atraso', 'As matérias dos dias passados já foram estudadas.'); break; }
    case 'ler-atraso': { const arts = leituraAtrasada().slice(0, LEITURA_MAX); if (arts.length) abrirArtigo(arts[0], arts); break; }
    case 'ler-pendente': { const x = pendencias().find((y) => y.dia.data === alvo.dataset.dia); if (x && x.ler.length) abrirArtigo(x.ler[0], x.ler); break; }
    case 'atraso-desde-inicio':
      S.perfil.atrasoDesde = DIAS[0].data;
      Store.salvar('perfil'); pendCache = null; renderHoje();
      avisar('✓', 'Atraso desde o início do plano', 'Os dias desde ' + fmtData(DIAS[0].data, { day: '2-digit', month: '2-digit' }) + ' entram no atraso. Os que você não quiser fazer podem ser dispensados um a um.');
      break;
    case 'dispensar-dia': {
      (S.perfil.dispensados ||= {})[alvo.dataset.dia] = hojeISO();
      Store.salvar('perfil'); pendCache = null; renderHoje();
      avisar('✓', 'Pendência dispensada', 'O dia ' + fmtData(alvo.dataset.dia, { day: '2-digit', month: '2-digit' }) + ' saiu da lista. O que você estudou dele continua contando.');
      break;
    }
    case 'enfrentar-chefe': {
      const c = chefeDaSemana();
      if (c.vencido || recuou(c)) { avisar('♛', nomeChefe(c.bloco), c.vencido ? 'Derrotado nesta semana.' : 'Recuou: hoje ele não aguenta mais golpes. Volta amanhã com ' + c.vida + ' de vida.'); break; }
      if (sessao) fecharSessao(false);
      iniciarSessao({ modo: 'treino', n: BATALHA_N, blocos: [c.bloco], filtro: 'mistas', titulo: 'Batalha · ' + nomeChefe(c.bloco), chave: 'chefe:' + c.sem, guiado: true });
      break;
    }
    case 'equipar': { const it = IR.get(alvo.dataset.item); if (it && rpg().inv[it.id]) { rpg().eq[it.slot] = it.id; Store.salvar('perfil'); renderMais(); } break; }
    case 'iniciar-revisao': iniciarSessao({ modo: 'revisao', n: revSessao(), chave: 'rev' }); break;
    case 'intercaladas': if (retomarPausa('i:' + hojeISO())) break; iniciarSessao({ modo: 'treino', intercalado: true, n: nIntercaladas(), titulo: 'Questões intercaladas', dia: 'i:' + hojeISO() }); break;
    case 'treino-rapido': {
      // Com data-d (o dia sem plano de quem já tem histórico), só os blocos da disciplina, sem os dominados
      const dd = alvo.dataset.d, bs = dd ? BLOCOS.filter((b) => b.disciplina === dd && !blocoForaDoFoco(b.id) && (POR_BLOCO.get(b.id) || []).length).map((b) => b.id) : [];
      iniciarSessao({ modo: 'treino', n: Number(alvo.dataset.n) || 20, blocos: bs, filtro: 'mistas', titulo: dd && bs.length ? 'Treino · ' + nomeFoco(dd) : undefined, chave: dd ? 'rapido:' + dd : 'rapido', guiado: true, dia: alvo.dataset.pre ? 'r:' + hojeISO() : undefined });
      break;
    }
    case 'abrir-modo': UI.modo = alvo.dataset.modo; if (UI.modo === 'simulado') UI.prova = 'prova'; ir('questoes'); break;
    case 'relampago': iniciarSessao({ modo: 'relampago', blocos: (alvo.dataset.blocos || '').split(',').filter(Boolean), guiado: true }); break;
    case 'set-modo': UI.modo = alvo.dataset.modo; salvarUI(); renderQuestoes(); break;
    case 'set-prova': UI.prova = alvo.dataset.prova; salvarUI(); renderQuestoes(); break;
    case 'set-n': UI.n = Number(alvo.dataset.n); salvarUI(); renderQuestoes(); break;
    case 'set-filtro': UI.filtro = alvo.dataset.filtro; salvarUI(); renderQuestoes(); break;
    case 'set-banca': UI.filtroBanca = alvo.dataset.banca; salvarUI(); renderQuestoes(); break;
    case 'anpd-set-fase': cadState().fase = alvo.dataset.fase; Store.salvar('perfil'); renderMais(); break;
    case 'anpd-set-degrau': cadState().degrau = Number(alvo.dataset.deg); Store.salvar('perfil'); if (UI.vista === 'hoje') renderHoje(); else renderMais(); break;
    case 'anpd-treino-rapido': {
      let bls = (alvo.dataset.blocos || '').split(',').filter(Boolean);
      let tit = alvo.dataset.tit;
      if (!bls.length && alvo.dataset.deg) {
        const degNum = Number(alvo.dataset.deg);
        const discsDeg = DISC.filter((x) => x.degrau === degNum).map((x) => x.id);
        bls = BLOCOS.filter((b) => discsDeg.includes(b.disciplina)).map((b) => b.id);
        tit = degNum + 'º Degrau · Treino Focado (20 itens)';
      }
      iniciarSessao({ modo: 'treino', n: 20, blocos: bls, filtro: 'mistas', titulo: tit || 'Treino ANPD', chave: 'deg:' + (alvo.dataset.deg || bls.join(',')), guiado: true });
      break;
    }
    case 'ed-filtro': UI.edFiltro = alvo.dataset.v; renderMais(); break;
    case 'ed-ir': { (UI.edAbertas ||= {})[alvo.dataset.disc] = true; renderMais(); const el = document.getElementById('ed-' + alvo.dataset.disc); if (el) el.scrollIntoView({ block: 'start' }); break; }
    case 'ed-treinar': treinarItemEdital(alvo.dataset.k); break;
    case 'ed-cards': cardsItemEdital(alvo.dataset.k); break;
    case 'ed-marca': marcarItemEdital(alvo.dataset.k, alvo.dataset.m); renderMais(); break;
    case 'preset': {
      const p = alvo.dataset.preset, comQ = BLOCOS.filter((b) => (POR_BLOCO.get(b.id) || []).length);
      UI.blocos = p === 'p1' ? FOCO_EDITAL.slice() : p === 'lgpd' ? comQ.filter((b) => b.disciplina === 'lgpd').map((b) => b.id) : p === 'tudo' ? comQ.filter((b) => !foraDoEdital(b.id)).map((b) => b.id) : [];
      salvarUI(); renderQuestoes(); break;
    }
    case 'comecar': comecarConfigurado(); break;
    // Personalizar de Questões aberto ou recolhido: escolha deste aparelho, como o Explorar de Hoje
    case 'personalizar': UI.qPers = !personalizarAberto(); gravarLocais(); renderQuestoes(); { const b = document.querySelector('[data-acao="personalizar"]'); if (b) b.focus({ preventScroll: true }); } break;
    case 'treinar-busca-q': {
      const ids = embaralhar(buscarQuestoes(UI.buscaQ).map((q) => q.id)).slice(0, BUSCA_Q_MAX);
      if (ids.length) iniciarSessao({ modo: 'treino', ids, titulo: 'Busca: ' + UI.buscaQ.trim() });
      break;
    }
    case 'limpar-busca-q': UI.buscaQ = ''; renderQuestoes(); break;
    case 'limpar-busca-mais': UI.maisFiltro = ''; renderMais(); break;
    case 'abrir-roteiro-hoje': abrirRoteiroHoje(); break;
    // Lei seca: todos os capítulos abertos (escolha deste aparelho, para todas as normas) ou de volta ao padrão
    case 'capitulos-todos': UI.lCaps = UI.lCaps && UI.lCaps.todas ? {} : { todas: true }; gravarLocais(); renderLei(); break;
    case 'treinar-disciplina': {
      const dd = alvo.dataset.d, todos = BLOCOS.filter((b) => b.disciplina === dd && (POR_BLOCO.get(b.id) || []).length).map((b) => b.id), foco = todos.filter((b) => !blocoForaDoFoco(b)), bs = foco.length ? foco : todos;
      if (!bs.length) break;
      if (retomarPausa('disc:' + dd)) break;
      iniciarSessao({ modo: 'treino', n: 20, blocos: bs, filtro: 'mistas', titulo: 'Treino · ' + nomeFoco(dd), chave: 'disc:' + dd, guiado: true });
      break;
    }
    case 'simulado-semana': iniciarSessao({ modo: 'simulado', n: SIM_SEMANA_N, prova: true, minutos: Math.round(SIM_SEMANA_N * RITMO_PROVA_S / 60), titulo: 'Simulado da semana', chave: 'sim:' + semanaAtual() }); break;
    case 'simulado-oficial-120': iniciarSessao({ modo: 'simulado', n: TOTAL_PROVA, prova: true, minutos: minutosProva(), titulo: 'Simulado · prova inteira (' + TOTAL_PROVA + ' itens)', chave: 'sim:prova' }); break;
    case 'simulado-prova': {
      const { pref, nome } = alvo.dataset, ids = Q.filter((q) => q.id.startsWith(pref)).map((q) => q.id);
      if (!ids.length) { avisar('!', 'Caderno vazio', 'Nenhum item de ' + nome + ' encontrado.'); break; }
      iniciarSessao({ modo: 'simulado', ids, minutos: Math.round(ids.length * Number(alvo.dataset.min)), titulo: nome + ' · Cebraspe · ' + ids.length + ' itens', chave: 'prova:' + pref });
      break;
    }
    case 'imprimir-folha-vespera': abrirFolhaVespera(); break;
    case 'responder': responder(alvo.dataset.r); break;
    case 'revelar': proximo(); break;
    case 'avaliar': avaliar(Number(alvo.dataset.n)); break;
    case 'pesq-todos': UI.pesqTodos = true; renderMais(); break;
    case 'proximo': proximo(); break;
    case 'som': UI.som = !UI.som; salvarUI(); tocar('acerto'); renderSessao(); break;
    case 'foco': UI.foco = !UI.foco; salvarUI(); renderSessao(); break;
    case 'anterior': if (sessao && sessao.i > 0) { sessao.i--; renderSessao(); } break;
    case 'ir-item': if (sessao) { sessao.i = Number(alvo.dataset.i); if (alvo.closest('#folha')) fecharFolha(); renderSessao(); } break;
    case 'grade-itens': folhaGradeItens(); break;
    case 'entregar': if (sessao) { sessao.confirmar = 'entregar'; renderSessao(); document.getElementById('sessao').scrollTop = 0; } break;
    case 'confirmar-entrega': if (sessao) { sessao.confirmar = null; finalizar(); } break;
    case 'cancelar-conf': if (sessao) { sessao.confirmar = null; renderSessao(); } break;
    case 'sair-sessao':
      if (!sessao) break;
      if (sessao.fim || (sessao.modo === 'cards' ? sessao.i === 0 : !Object.keys(sessao.resp).length)) fecharSessao();
      // Menos toques (12/2026): treino, revisão e cards saem direto, porque nada se perde (a sessão fica guardada e o
      // aviso diz onde continuar); o simulado (relógio de prova, opção de descartar) e o relâmpago (sem recorde) confirmam
      else if (sessao.modo === 'treino' || sessao.modo === 'revisao' || sessao.modo === 'cards') sairGuardando();
      else { sessao.confirmar = 'sair'; renderSessao(); document.getElementById('sessao').scrollTop = 0; }
      break;
    case 'seguir': case 'li-seguir': await seguirFluxo(alvo); break;
    case 'descartar-pausa': descartarPausa(alvo.dataset.k); renderTudo(); break;
    case 'retomar-pausa': retomarPausa(alvo.dataset.k); break;
    case 'confirmar-saida': sairGuardando(); break;
    case 'sair-descartar': { const k = chavePausa(sessao); fecharSessao(false); if (k) descartarPausa(k); renderTudo(); break; }
    case 'fechar-sessao': fecharSessao(); break;
    // Mentor (05b-mentor.js): dose da manhã, padrão detectado e cansaço na sessão
    case 'mais-do-dia': {
      // Escolha deste aparelho: vai só para o armazenamento local, sem gravar o perfil da conta
      UI.maisDia = !maisDoDiaAberto(); gravarLS(CHAVE_UI, Object.assign({}, lerLS(CHAVE_UI) || {}, locaisUI())); renderHoje();
      const b = document.querySelector('[data-acao="mais-do-dia"]'); if (b) b.focus({ preventScroll: true });
      break;
    }
    case 'dose': abrirDose(); break;
    case 'dose-fixar': fixarDose(); break;
    case 'teste-base': comecarTesteBase(); break;
    case 'dose-minima': comecarDoseMinima(); break;
    case 'cards-5min': cards5min(); break;
    case 'cards-dia': cardsDoDia(); break;
    case 'cards-rapidos': cardsDoDia(CARDS_RAPIDOS); break;
    case 'ponto-ler': lerPonto(alvo.dataset.k); break;
    case 'ponto-refazer': refazerPonto(alvo.dataset.k); break;
    case 'pontos-folha': folhaPontos(); break;
    case 'cansaco-encerrar': encerrarPorCansaco(); break;
    case 'cansaco-continuar': if (sessao) { sessao.cansouFechado = true; renderSessao(); } break;
    case 'refazer-erros': {
      const ids = idsParaRefazer();
      trocarSessao({ modo: 'treino', ids: embaralhar(ids), titulo: 'Refazer erros', gemeos: true });
      break;
    }
    case 'revisar-item': folhaItem(alvo.dataset.q, alvo.dataset.r); break;
    case 'art-inline': abrirArtInline(alvo); break;
    // Partes de aula com modelo e treino (11b-partes-aula.js)
    case 'modelo-nota': tocarMarcaModelo(alvo); break;
    case 'modelo-ache': tocarLinhaAche(alvo); break;
    case 'modelo-ache-ver': mostrarErrosAche(alvo); break;
    case 'aula-item': responderItemAula(alvo); break;
    case 'fechar-folha': fecharFolha(); break;
    case 'termo': folhaTermo(Number(alvo.dataset.t)); break;
    case 'treinar-termo': {
      const g = GLOSS[Number(alvo.dataset.t)];
      const ids = Q.filter((q) => g.re.test(q.e + ' ' + q.c)).map((q) => q.id);
      fecharFolha();
      trocarSessao({ modo: 'treino', ids: embaralhar(ids).slice(0, 20), titulo: g.t });
      break;
    }
    case 'add-pesq':
      if (addPesquisa(alvo.dataset.t, alvo.dataset.o)) {
        if (alvo.closest('#folha') || alvo.closest('#sessao')) { if (alvo.tagName === 'BUTTON') alvo.outerHTML = '<span class="selo ok">Na sua lista</span>'; }
        else if (UI.vista === 'mais') renderMais(); else if (UI.vista === 'hoje') renderHoje();
      }
      break;
    case 'filtro-pesq': UI.filtroPesq = alvo.dataset.f; renderMais(); break;
    case 'abrir-art': abrirArtigo(alvo.dataset.art, null); break;
    case 'nav-art': if (alvo.dataset.art) abrirArtigo(alvo.dataset.art); break;
    case 'ouvir-art': ouvirArtigo(alvo.dataset.art); break;
    case 'conferir-fria': FRIA_VISTA.add(alvo.dataset.art); renderLei(); break;
    case 'voltar-lei': pararFala(); if (UI.artSel && ARTI.get(UI.artSel)) UI.lei = ARTI.get(UI.artSel).lei; UI.artSel = null; UI.leiFila = null; renderLei(); window.scrollTo(0, 0); break;
    case 'ler-dia': { const ctx = contextoHoje(); const arts = artigosDoDia(ctx.tipo === 'dia' ? ctx.dia : null); if (arts.length) abrirArtigo(arts[0], arts); break; }
    case 'ler-tudo': if (artsDe(UI.lei).length) abrirArtigo(artsDe(UI.lei)[0].k, null); break;
    case 'fim-fila': UI.leiFila = null; UI.artSel = null; avisar('§', 'Leitura concluída', 'O que falta do dia continua em Hoje, no Estudar agora.'); ir('hoje'); break;
    case 'ranking': UI.ranking = !UI.ranking; if (UI.ranking) UI.termometro = false; renderLei(); break;
    case 'toggle-termometro': UI.termometro = !UI.termometro; if (UI.termometro) UI.ranking = false; renderLei(); break;
    case 'neutralizar-vulnerabilidades': {
      const L = LEIS[UI.lei || 'lgpd'], ids = idsVulneraveis(L.artigos.map((x) => diagnosticoArtigo(x.k)));
      if (!ids.length) { avisar('✓', 'Nada em vermelho', 'Nesta norma, nenhum artigo em que você erre mais do que acerta.'); break; }
      iniciarSessao({ modo: 'treino', ids: embaralhar(ids).slice(0, VULN_MAX), gemeos: true, titulo: 'Onde erro · ' + (L.curto || L.nome), chave: 'vuln:' + (UI.lei || 'lgpd') });
      break;
    }
    case 'camada':
      UI.camadas[alvo.dataset.c] = !UI.camadas[alvo.dataset.c];
      if (alvo.dataset.c === 'teste' && UI.camadas.teste) UI.camadas.num = UI.camadas.verbo = true;
      document.documentElement.classList.toggle('lei-teste', !!UI.camadas.teste);
      salvarUI();
      if (alvo.closest('#folha') && UI.folhaAula) folhaAula(UI.folhaAula);
      else if (UI.vista === 'mais') renderMais(); else renderLei();
      break;
    case 'treinar-arm': {
      // Itens da armadilha escolhida, de preferência nos blocos de prioridade 1 e 2; vencidas e inéditas primeiro
      const k = alvo.dataset.a;
      const todos = Q.filter((q) => q.a === k && !q.al);
      const fortes = todos.filter((q) => (BI.get(q.b) || {}).prioridade <= 2);
      const ids = selecionar(fortes.length >= 20 ? fortes : todos, 20, 'mistas').map((q) => q.id);
      if (ids.length) trocarSessao({ modo: 'treino', ids, titulo: 'Armadilha · ' + (D.armadilhas[k] || k), chave: 'arm:' + k });
      break;
    }
    case 'treinar-bloco': iniciarSessao({ modo: 'treino', n: 20, blocos: [alvo.dataset.bloco], filtro: 'mistas', titulo: 'Treino · ' + nomeBloco(alvo.dataset.bloco), chave: 'bloco:' + alvo.dataset.bloco }); break;
    case 'treinar-art': { const ids = (POR_ART.get(alvo.dataset.art) || []).map((q) => q.id); iniciarSessao({ modo: 'treino', ids: embaralhar(ids), titulo: 'Questões · ' + nomeArt(alvo.dataset.art), chave: 'art:' + alvo.dataset.art }); break; }
    case 'cards-art': iniciarCards((CARDS_POR_ART.get(alvo.dataset.art) || []).map((c) => c.id), 'Cards · ' + nomeArt(alvo.dataset.art)); break;
    case 'treinar-reais': {
      const ids = selecionarReais(20).map((q) => q.id);
      if (ids.length) iniciarSessao({ modo: 'treino', ids, titulo: 'Itens reais inéditos', chave: 'reais:ineditos' });
      break;
    }
    case 'treinar-erradas': iniciarSessao({ modo: 'treino', n: 20, blocos: [], filtro: 'erradas', titulo: 'Minhas erradas', chave: 'erradas' }); break;
    case 'treinar-tema': {
      // O tema do dia de questões do plano; em dia de revisão, folga ou fora do plano, os temas da semana
      const ctx = contextoHoje(), bs = ctx.tipo === 'dia' ? (blocosDoDia(ctx.dia).length ? blocosDoDia(ctx.dia) : blocosDaSemana(ctx.dia)) : P1.slice();
      iniciarSessao({ modo: 'treino', n: 20, blocos: bs, filtro: 'mistas', titulo: ctx.tipo === 'dia' && blocosDoDia(ctx.dia).length ? 'Tema de hoje' : 'Temas da semana', chave: 'tema:' + hojeISO(), guiado: true });
      break;
    }
    case 'reais-disc': {
      const d = (D.cebraspe ? D.cebraspe.disciplinas : []).find((x) => x.id === alvo.dataset.d);
      const ids = d ? reaisDaDisc(d.id).map((q) => q.id) : [];
      if (ids.length) iniciarSessao({ modo: 'treino', ids: embaralhar(ids), titulo: 'Itens reais · ' + ((DISC.find((x) => x.id === d.id) || {}).nome || d.id), chave: 'reais:' + d.id });
      break;
    }
    case 'disc-abrir': UI.discTema = alvo.dataset.t; UI.discFase = 'escrita'; UI.discAval = {}; UI.discNE = 0; UI.discIA = null; renderMais(); window.scrollTo(0, 0); break;
    case 'disc-salvar-rascunho': {
      guardarRascunhoDisc();
      const el = document.getElementById('disc-status-salvo');
      if (el) el.textContent = '✓ Salvo às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      break;
    }
    case 'disc-voltar': guardarRascunhoDisc(); UI.discTema = null; UI.discFase = null; renderMais(); window.scrollTo(0, 0); break;
    case 'investigar': folhaInvestigar(alvo.dataset.t, alvo.dataset.o); break;
    case 'inv-conferir': conferirInv(); break;
    case 'inv-parar': if (UI.inv && UI.inv.ctl) UI.inv.ctl.abort(); break;
    case 'inv-copiar': copiarInv(); break;
    case 'inv-entendi': { const p = S.pesquisa[alvo.dataset.k]; if (p && !p.s) { p.s = 1; p.f = hojeISO(); ganharXP(5); verificarConquistas(); Store.salvar('pesquisa', 'perfil'); } if (UI.inv) folhaInvestigar(UI.inv.t, UI.inv.o); if (UI.vista === 'mais') renderMais(); break; }
    case 'disc-ia': corrigirDiscIA(); break;
    case 'claro-ia': await traduzirIA(alvo); break;
    case 'disc-corrigir':
      guardarRascunhoDisc();
      if (!estadoDisc(UI.discTema).rascunho.trim()) { avisar('!', 'Texto vazio', 'Escreva a resposta antes de corrigir.'); break; }
      UI.discFase = 'correcao'; renderMais(); break;
    case 'disc-dia': fecharFolha(); UI.mais = 'discursiva'; UI.discTema = alvo.dataset.t; UI.discFase = 'escrita'; UI.discAval = {}; UI.discNE = 0; UI.discIA = null; if (UI.vista !== 'mais') ir('mais'); else renderMais(); window.scrollTo(0, 0); break;
    case 'disc-editar': UI.discFase = 'escrita'; UI.discIA = null; renderMais(); break;
    case 'disc-limpar': alvo.outerHTML = '<button class="btn" data-acao="disc-limpar-ok">Apagar mesmo o texto</button>'; break;
    case 'disc-limpar-ok': { const t = estadoDisc(UI.discTema); t.rascunho = ''; t.ts = Date.now(); Store.salvar('discursivas'); renderMais(); break; }
    case 'disc-salvar': {
      const t = TEMAS_DISC.find((x) => x.id === UI.discTema);
      if (!t) break;
      const r = notaDisc(t);
      if (!r.completo) { avisar('!', 'Falta conceito', 'Marque um conceito em cada quesito antes de salvar.'); break; }
      const st = estadoDisc(t.id);
      st.tentativas.unshift({ d: hojeISO(), nc: Math.round(r.nc * 100) / 100, ne: r.ne, tl: r.tl, nq: Math.round(r.nq * 100) / 100, q: t.quesitos.map((q, i) => UI.discAval[i]), ia: UI.discIA ? 1 : undefined });
      st.tentativas = st.tentativas.slice(0, 8);
      ganharXP(30);
      verificarConquistas();
      const baixa = darBaixaDisc();
      Store.salvar('discursivas', 'perfil');
      avisar('✎', 'Discursiva salva', r.nq.toFixed(2).replace('.', ',') + ' de ' + t.pontos + ' · +30 XP' + (baixa ? ' · plano de ' + fmtData(baixa.data, { day: '2-digit', month: '2-digit' }) + ' em dia' : ''));
      renderMais();
      break;
    }
    case 'contestar': folhaContestar(alvo.dataset.q); break;
    case 'causa-erro': marcarCausa(alvo.dataset.q, alvo.dataset.c); break;
    case 'toggle-tapering': UI.tapering = !UI.tapering; renderHoje(); break;
    case 'subtema':
      if (alvo.dataset.de) marcarEstudado(alvo.dataset.de);
      if (sessao) fecharSessao(true);
      fecharFolha(); UI.subtema = alvo.dataset.st || null; if (UI.subtema) UI.stUltimo = UI.subtema; UI.mais = 'trilha'; salvarUI(); if (UI.vista !== 'mais') ir('mais'); else renderMais(); window.scrollTo(0, 0); break;
    case 'aula-folha':
      folhaAula(alvo.dataset.st, { estudado: true, hoje: !!alvo.dataset.marca }); break;
    // Aula longa em etapas (11c-etapas-aula.js)
    case 'aula-parte': andarAula(alvo); break;
    case 'aula-inteira': verAulaInteira(alvo); break;
    case 'aula-em-partes': lerAulaEmPartes(alvo); break;
    case 'st-lei': case 'st-aula': abrirSubtemaEm(alvo.dataset.st, a === 'st-lei' ? 'lei' : 'aula'); break;
    case 'trilha-sessao': {
      const st = SUBTEMAS.get(alvo.dataset.st), tipo = alvo.dataset.tipo;
      const nPed = Number(alvo.dataset.n) || 0, chT = 't:' + st.id + ':' + tipo + (nPed ? ':' + nPed : '');
      if (pausaDe(chT)) { fecharFolha(); retomarPausa(chT); break; }
      const ids = idsSubtema(st.id, tipo, nPed || (tipo === 'pre' ? 8 : 20));
      if (!ids.length) { avisar('§', 'Nada para fazer aqui', tipo === 'erros' ? 'Você não tem erros pendentes neste subtema.' : 'Todos os itens já foram vistos: use Praticar.'); break; }
      fecharFolha();
      iniciarSessao({ modo: 'treino', ids, titulo: (tipo === 'pre' ? 'Pré-teste · ' : tipo === 'erros' ? 'Erros · ' : 'Prática · ') + st.nome, dia: 't:' + hojeISO(), chave: chT, st: st.id, tipoSubtema: tipo });
      break;
    }
    case 'contestar-enviar': {
      const motivo = (document.querySelector('input[name="contest-motivo"]:checked') || {}).value || 'outro';
      const texto = (document.getElementById('contest-texto') || {}).value || '';
      const rec = { q: alvo.dataset.q, motivo, texto: texto.trim().slice(0, 2000), data: new Date().toISOString(), versao: D.versao, status: 'pendente', resposta: '' };
      CONTEST.push(rec); gravarContest(); verificarConquistas(); Store.salvar('perfil');
      alvo.disabled = true;
      const ok = await enviarContestacao(rec);
      gravarContest();
      avisar('!', ok ? 'Contestação enviada' : 'Contestação guardada', ok ? 'O item será revisto na próxima rodada.' : 'Sem conexão com o banco agora: ela será enviada quando o app abrir conectado.');
      folhaContestar(rec.q);
      break;
    }
    case 'rolar': { const el = document.getElementById(alvo.dataset.alvo); if (el) { const d = el.querySelector(':scope > details.doc'); if (d) d.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } break; }
    case 'reais': {
      const ids = REAIS.map((q) => q.id);
      iniciarSessao({ modo: alvo.dataset.modo, ids: alvo.dataset.modo === 'simulado' ? ids.sort((a, b) => ordemProva(QI.get(a)) - ordemProva(QI.get(b))) : embaralhar(ids), titulo: alvo.dataset.modo === 'simulado' ? 'Itens reais como prova' : 'Itens reais de prova', chave: 'reais-' + alvo.dataset.modo });
      break;
    }
    // Na aba Cards o estudo é livre: cada sessão traz um lote de novos, quantas vezes a pessoa quiser
    case 'cards-iniciar': iniciarSessao({ modo: 'cards', blocos: UI.blocosCards, novos: S.perfil.novosCards || 20 }); break;
    case 'cards-so-revisao': iniciarSessao({ modo: 'cards', blocos: UI.blocosCards, soRevisao: true }); break;
    case 'dia-curto': {
      const ctx = contextoHoje(), bs = blocosDoDia(ctx.tipo === 'dia' ? ctx.dia : null);
      const rev = listaVencida().concat(manutencaoHoje()).slice(0, 10), usados = new Set(rev.map((q) => q.id));
      const pool = (bs.length ? bs : P1).flatMap((b) => POR_BLOCO.get(b) || []).filter((q) => !usados.has(q.id) && !q.al && itemNoEdital(q));
      const ids = selecionar(pool, 10, 'novas').concat(rev).map((q) => q.id);
      iniciarSessao({ modo: 'treino', ids, dia: 'curto:' + hojeISO(), titulo: 'Dia curto' });
      break;
    }
    case 'fase': UI.faseAberta = UI.faseAberta === alvo.dataset.fase ? '' : alvo.dataset.fase; renderMais(); break;
    case 'status': { const b = alvo.dataset.bloco; S.perfil.status[b] = STATUS_CICLO[S.perfil.status[b] || 'nao']; Store.salvar('perfil'); renderMais(); break; }
    case 'tema': UI.tema = alvo.dataset.tema; salvarUI(); aplicarTema(); renderTudo(); break;
    case 'tema-alternar': UI.tema = temaEscuroAtivo() ? 'claro' : 'escuro'; salvarUI(); aplicarTema(); renderTudo(); break;
    case 'meta': if (alvo.dataset.meta === 'auto') S.perfil.metaFixa = 0; else { S.perfil.meta = Number(alvo.dataset.meta); S.perfil.metaFixa = 1; } Store.salvar('perfil'); renderTudo(); break;
    case 'novos-cards': S.perfil.novosCards = Number(alvo.dataset.n); Store.salvar('perfil'); renderTudo(); break;
    case 'edital-salvar': {
      const r = lerEdital();
      if (r.erro) { document.getElementById('ed-msg').textContent = r.erro; break; }
      S.perfil.edital = r.ed; Store.salvar('perfil'); renderTudo();
      document.getElementById('ed-msg').textContent = 'Edital salvo: prova de ' + TOTAL_PROVA + ' itens e ' + PONTOS_PROVA + ' pontos' + (r.ed.prova ? ', em ' + fmtData(r.ed.prova, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '') + '.';
      break;
    }
    // null, não delete: a junção de perfis (mesclarDoc) traria de volta o edital do outro aparelho
    case 'inscricao': S.perfil.inscricao = alvo.dataset.st === 'paga' ? 'paga' : 'feita'; Store.salvar('perfil'); renderTudo(); break;
    case 'edital-padrao': S.perfil.edital = null; Store.salvar('perfil'); renderTudo(); document.getElementById('ed-msg').textContent = 'De volta à estimativa do edital do cargo 3.'; break;
    // Encaixe do plano numa prova antes do fim do cronograma (a do edital) ou no plano B; as semanas cortadas ficam
    // gravadas, para o plano não mudar depois com o tempo nem com os pesos
    case 'plano-encaixar': case 'plano-b': {
      const prova = a === 'plano-b' ? PLANO_B : dataProva(), r = encaixarPlano(prova, hojeISO());
      if (!r) break;
      S.perfil.encaixe = { prova, desde: hojeISO(), cortes: r.cortes };
      Store.salvar('perfil'); renderTudo();
      avisar('✓', 'Plano encaixado até ' + fmtData(prova, { day: '2-digit', month: '2-digit' }), pl(r.cortes.length, 'semana saiu', 'semanas saíram') + ' do plano; o resto foi adiantado.');
      break;
    }
    // Recomeço: o primeiro dia de questões ou simulado não feito nas últimas três semanas (até hoje, e não antes do
    // início do atraso) e tudo o que vem depois dele e não foi feito recomeçam hoje, se ainda não houve estudo hoje, ou
    // amanhã (segunda, se cair no domingo)
    // Com muitos dias fora (ATRASO_GRANDE ou mais pendentes), os dias pendentes de antes das três semanas não andam: ficam
    // dispensados no próprio recomeço (o conteúdo deles volta pela revisão e pelas cotas do edital) e desfazer os traz de volta
    case 'recomecar': {
      const h = hojeISO(), para = diaDoRecomeco(), disp = dispensadosTodos();
      const feito = (d) => !!(S.perfil.feitos[d.data] || disp[d.data] || (d.modo === 'treino' && diaCompensado(d)));
      const lim = [isoDeNum(diaNum(h) - 21), inicioAtraso()].sort()[1], ini = DIAS.find((d) => d.data >= lim && d.data <= h && d.modo !== 'revisao' && !feito(d));
      const pend = pendencias(), velhos = pend.length >= ATRASO_GRANDE ? pend.filter((x) => x.dia.data < lim).map((x) => x.dia.data) : [];
      if ((!ini || ini.data >= para) && !velhos.length) { avisar('✓', 'Nada a recomeçar', 'Os dias recentes do plano estão em dia.'); break; }
      if (!ini || ini.data >= para) {
        (S.perfil.recomecos ||= []).push({ de: velhos[0], para, em: h, pular: [], dispensa: velhos, so: 1 });
        Store.salvar('perfil'); aplicarPlano(); pendCache = null; renderTudo();
        avisar('✓', 'O plano recomeça ' + fmtData(para, { weekday: 'short', day: '2-digit', month: '2-digit' }), 'O que ficou para trás volta pela revisão e pelas cotas do edital. Dá para desfazer no cartão do atraso.');
        break;
      }
      (S.perfil.recomecos ||= []).push(Object.assign({ de: ini.data, para, em: h, pular: DIAS.filter((d) => d.data >= ini.data && d.data <= h && feito(d)).map((d) => d.data) }, velhos.length ? { dispensa: velhos } : {}));
      Store.salvar('perfil'); aplicarPlano(); pendCache = null; renderTudo();
      avisar('✓', 'O plano recomeça ' + fmtData(para, { weekday: 'short', day: '2-digit', month: '2-digit' }), 'O que estava parado desde ' + fmtData(ini.data, { day: '2-digit', month: '2-digit' }) + ' andou para a frente, na mesma ordem' + (velhos.length ? '; o mais antigo volta pela revisão e pelas cotas do edital' : '') + '. Dá para desfazer no cartão do atraso.');
      break;
    }
    case 'recomeco-desfazer': (S.perfil.recomecos || []).pop(); Store.salvar('perfil'); aplicarPlano(); pendCache = null; renderTudo(); avisar('✓', 'Recomeço desfeito', 'O plano voltou às datas anteriores.'); break;
    case 'plano-original': S.perfil.encaixe = null; Store.salvar('perfil'); renderTudo(); avisar('✓', 'Plano original', 'O cronograma voltou a ser o do edital, com a prova em 18/04/2027.'); break;
    case 'backup-baixar': {
      const nota = origemBackup(await Store.atualizar());
      const r = await salvarArquivo(nomeBackup(), backupTexto(), resumoBackup(S.perfil, S.itens) + '.' + nota);
      if (r === true) marcarBackup();
      else if (r === null) mostrarTexto(document.getElementById('zona-backup') ? 'zona-backup' : null, backupTexto(), 'O download não está disponível aqui. Copie o texto e guarde num arquivo .json.');
      break;
    }
    case 'danificado-baixar': { const t = copiaDanificada(); if (t && (await salvarArquivo('painel-anpd-copia-danificada.txt', t)) === null) mostrarTexto('zona-backup', t, 'Copie e guarde este texto: é a cópia que o painel não conseguiu ler.'); break; }
    case 'backup-copiar-hoje': await Store.atualizar(); mostrarTexto(null, backupTexto(), 'Copie e guarde este texto (num e-mail para você mesmo, por exemplo). Para restaurar, cole-o em Mais → Ajustes e escolha Juntar.'); break;
    case 'backup-mostrar': await Store.atualizar(); mostrarTexto('zona-backup', backupTexto(), 'Copie e guarde este texto. Para restaurar, cole-o em “Ou restaurar colando o texto do backup”, aqui mesmo.'); break;
    case 'backup-colado': { const t = document.getElementById('texto-backup'); if (!t || !t.value.trim()) avisar('!', 'Nada colado', 'Cole o texto do backup no campo acima.'); else restaurar(t.value); break; }
    case 'backup-juntar': {
      const d = backupPendente;
      if (!d) break;
      if (!aplicarBackup(() => {
        // No que liga e desliga (metas, status, preferências), vale a cópia com mais histórico; a época deste aparelho fica
        const localNovo = Object.keys(S.itens).length >= Object.keys(d.itens || {}).length, ep = S.perfil.ep;
        S.perfil = Object.assign(perfilPadrao(), mesclarDoc('perfil', d.perfil, S.perfil, localNovo));
        if (ep) S.perfil.ep = ep; else delete S.perfil.ep;
        podarPerfil(); aplicarPrefs();
        S.itens = mesclarDoc('itens', { q: d.itens || {} }, { q: S.itens }).q;
        S.cards = mesclarDoc('cards', { c: d.cards || {} }, { c: S.cards }).c;
        S.simulados = mesclarDoc('simulados', { lista: d.simulados || [] }, { lista: S.simulados }, localNovo).lista;
        S.pesquisa = mesclarDoc('pesquisa', { p: d.pesquisa || {} }, { p: S.pesquisa }, localNovo).p;
        S.disc = mesclarDoc('discursivas', { d: d.disc || {} }, { d: S.disc }, localNovo).d;
      })) break;
      juntarContestacoes(d.contestacoes);
      backupPendente = null;
      Store.salvarTudo(); renderTudo(); avisar('↺', 'Backup somado a este aparelho', fmtNum(S.perfil.xp) + ' XP · ' + pl(Object.keys(S.itens).length, 'questão', 'questões') + ' com histórico');
      break;
    }
    case 'backup-substituir': {
      const z = document.getElementById('zona-backup');
      if (!backupPendente || !z) break;
      z.insertAdjacentHTML('beforeend', '<div class="cartao"><p><b>Substituir tudo?</b> O progresso deste aparelho e o da sua conta saem, e o do backup entra no lugar. Não dá para desfazer: baixe um backup do estado atual antes.</p><div class="linha-btns"><button class="btn" data-acao="backup-confirmar">Sim, substituir</button><button class="btn" data-acao="mais" data-sub="ajustes">Cancelar</button></div></div>');
      z.querySelector('[data-acao="backup-substituir"]').disabled = true;
      break;
    }
    case 'backup-confirmar': {
      const d = backupPendente;
      if (!d) break;
      if (!aplicarBackup(() => { S.perfil = Object.assign(perfilPadrao(), d.perfil, { ep: Date.now() }); podarPerfil(); aplicarPrefs(); S.itens = d.itens || {}; S.cards = d.cards || {}; S.simulados = d.simulados || []; S.pesquisa = d.pesquisa || {}; S.disc = d.disc || {}; })) break;
      juntarContestacoes(d.contestacoes);
      backupPendente = null;
      Store.salvarTudo(); renderTudo(); avisar('↺', 'Progresso restaurado', fmtNum(S.perfil.xp) + ' XP');
      break;
    }
    case 'copiar': {
      const ta = document.getElementById('texto-export');
      if (!ta) break;
      try { await navigator.clipboard.writeText(ta.value); avisar('✓', 'Copiado', ''); if (ta.value.startsWith('{"app":"painel-anpd"')) marcarBackup(); } catch (e) { ta.focus(); ta.select(); }
      break;
    }
    case 'permissoes': {
      try { const p = window.claude && window.claude.use ? await window.claude.use('permissions') : null; if (p) await p.manage(); else avisar('!', 'Indisponível aqui', 'Use o menu de permissões do artifact no claude.ai.'); }
      catch (e) { avisar('!', 'Não abriu', 'Use o menu de permissões do artifact no claude.ai.'); }
      break;
    }
    case 'tentar-gravar':
      if (Store.modo === 'nuvem') { Store.salvarTudo(); Store.descarregar(); avisar('↑', 'Gravando', 'Confira o diagnóstico em alguns segundos.'); }
      else { Object.assign(Store.diag, { db: '—', user: '—', id: '—', leitura: '—', gravacao: '—' }); Store.iniciar(); }
      setTimeout(() => { if (!sessao) renderTudo(); }, 2500);
      break;
    case 'zerar': document.getElementById('zona-zerar').innerHTML = '<p><b>Tem certeza?</b> Não dá para desfazer. Baixe um backup antes.</p><div class="linha-btns"><button class="btn primario" data-acao="confirmar-zerar">Apagar tudo</button><button class="btn" data-acao="mais" data-sub="ajustes">Cancelar</button></div>'; break;
    case 'limpar-aparelho': document.getElementById('zona-limpar').innerHTML = '<p><b>Limpar este aparelho?</b> ' + (Store.modo === 'nuvem' ? 'O progresso continua na sua conta.' : 'O progresso está só aqui e será perdido. Baixe um backup antes.') + '</p><div class="linha-btns"><button class="btn primario" data-acao="confirmar-limpar">Limpar</button><button class="btn" data-acao="mais" data-sub="ajustes">Cancelar</button></div>'; break;
    case 'confirmar-limpar':
      // Nada mais é gravado depois daqui: a página fecha sem devolver os dados ao navegador
      APARELHO_LIMPO = true;
      try { for (const k of Object.keys(localStorage)) if (k.startsWith('painel-anpd')) localStorage.removeItem(k); } catch (e) { /* bloqueado */ }
      document.getElementById('app').innerHTML = '<div class="abrindo"><b>Este aparelho foi limpo.</b><span>Pode fechar a página.</span></div>';
      break;
    case 'confirmar-zerar':
      S.perfil = Object.assign(perfilPadrao(), { status: S.perfil.status, meta: S.perfil.meta, metaFixa: S.perfil.metaFixa, novosCards: S.perfil.novosCards, intercaladas: S.perfil.intercaladas, ui: S.perfil.ui, edital: S.perfil.edital, ep: Date.now() });
      S.itens = {}; S.cards = {}; S.simulados = []; S.pesquisa = {}; S.disc = {};
      Store.salvarTudo(); renderTudo(); avisar('0', 'Progresso zerado', 'Status dos blocos, metas, preferências e os dados do edital foram mantidos.');
      break;
    case 'copiar-erros': if (await copiarTexto(JSON.stringify(ERROS, null, 1))) avisar('✓', 'Erros copiados', 'Cole na conversa com o Claude.'); break;
    default: break;
  }
}
document.addEventListener('change', (ev) => {
  const alvo = ev.target.closest('[data-acao]');
  if (!alvo) return;
  const a = alvo.dataset.acao;
  if (a === 'sel-lei') { UI.lei = alvo.value; UI.artSel = null; UI.leiFila = null; salvarUI(); renderLei(); return; }
  if (a === 'toggle-bloco' || a === 'toggle-bloco-card') {
    const chave = a === 'toggle-bloco' ? 'blocos' : 'blocosCards';
    const set = new Set(UI[chave]);
    if (alvo.checked) set.add(alvo.dataset.bloco); else set.delete(alvo.dataset.bloco);
    UI[chave] = BLOCOS.map((x) => x.id).filter((id) => set.has(id));
    salvarUI();
    if (a === 'toggle-bloco') renderQuestoes(); else renderCards();
  } else if (a === 'duvida' && sessao) sessao.duv[sessao.ids[sessao.i]] = alvo.checked;
  else if (a === 'disc-conceito') {
    UI.discAval = UI.discAval || {};
    UI.discAval[Number(alvo.dataset.q)] = Number(alvo.value);
    const t = TEMAS_DISC.find((x) => x.id === UI.discTema), el = document.getElementById('disc-res');
    if (t && el) el.innerHTML = resultadoDisc(t);
  }
  else if (a === 'dia-feito') { if (alvo.checked) S.perfil.feitos[alvo.dataset.dia] = 1; else delete S.perfil.feitos[alvo.dataset.dia]; Store.salvar('perfil'); renderMais(); }
  else if (a === 'anpd-check-sem') {
    const semKey = semanaAtual(), cs = ((cadState().checkSem ||= {})[semKey] ||= {});
    // Desmarcar guarda o item como já pago (0): remarcar não paga os 15 XP de novo, e o bônus sai uma vez por semana
    if (alvo.checked) {
      const pago = alvo.dataset.i in cs;
      cs[alvo.dataset.i] = 1;
      if (!pago) ganharXP(15);
      const totalChecks = ((D.mentor && D.mentor.metodo && D.mentor.metodo.checklistSemanal) || []).length || 7;
      if (checksFeitos(cs) >= totalChecks && !cs.bonus) {
        cs.bonus = 1;
        ganharXP(50);
        avisar('★', 'Semana 100% Cumprida!', 'Checklist semanal do mentor zerado (+50 XP de bônus)');
      }
    } else {
      cs[alvo.dataset.i] = 0;
    }
    Store.salvar('perfil');
    if (UI.vista === 'mais') renderMais();
    else if (UI.vista === 'hoje') renderHoje();
  }
  else if (a === 'pesq-feito') {
    const p = S.pesquisa[alvo.dataset.k];
    if (p) { p.s = alvo.checked ? 1 : 0; p.f = alvo.checked ? hojeISO() : null; if (alvo.checked) ganharXP(5); verificarConquistas(); Store.salvar('pesquisa', 'perfil'); renderMais(); }
  } else if (a === 'backup-arquivo') {
    const f = alvo.files && alvo.files[0];
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) { avisar('!', 'Arquivo grande demais', 'Um backup do painel tem menos de 20 MB. Confira se escolheu o arquivo certo.'); alvo.value = ''; return; }
    const leitor = new FileReader();
    leitor.onerror = () => avisar('!', 'Não deu para ler o arquivo', 'Tente escolher o arquivo de novo ou cole o texto do backup.');
    leitor.onload = () => restaurar(String(leitor.result));
    leitor.readAsText(f);
  }
});
// Sair da caixa de texto da discursiva grava o rascunho na hora, sem esperar a pausa da digitação
document.addEventListener('focusout', (ev) => { if (ev.target && ev.target.id === 'disc-texto') guardarRascunhoDisc(); });
document.addEventListener('focusin', (ev) => { if (ev.target && ev.target.id === 'disc-texto') crescerDisc(ev.target); });
// Outra aba do painel gravou no navegador: junta o que ela tem com o que está aqui (como no Juntar do backup), para
// nenhuma apagar o progresso da outra; não grava de volta aqui, a próxima gravação normal já leva a junção
window.addEventListener('storage', (ev) => {
  if (ev.key !== CHAVE_LOCAL || !ev.newValue || !Store.localLido) return;
  let d;
  try { d = JSON.parse(ev.newValue); } catch (e) { return; }
  if (!d || !d.perfil) return;
  // Época diferente (zerou ou restaurou backup numa das abas): vale a mais nova, inteira, como na conta; somar traria de
  // volta o progresso apagado. Na mesma época, o que a outra aba acabou de gravar é o lado mais novo
  const epAqui = S.perfil.ep || 0, epLa = d.perfil.ep || 0;
  if (epLa < epAqui) return;
  if (epLa > epAqui) {
    S.perfil = Object.assign(perfilPadrao(), d.perfil); S.itens = d.itens || {}; S.cards = d.cards || {};
    S.simulados = d.simulados || []; S.pesquisa = d.pesquisa || {}; S.disc = d.disc || {};
  } else {
    S.perfil = Object.assign(perfilPadrao(), mesclarDoc('perfil', d.perfil, S.perfil, false));
    if (epAqui) S.perfil.ep = epAqui; else delete S.perfil.ep;
    S.itens = mesclarDoc('itens', { q: d.itens || {} }, { q: S.itens }).q;
    S.cards = mesclarDoc('cards', { c: d.cards || {} }, { c: S.cards }).c;
    S.simulados = mesclarDoc('simulados', { lista: d.simulados || [] }, { lista: S.simulados }, false).lista;
    S.pesquisa = mesclarDoc('pesquisa', { p: d.pesquisa || {} }, { p: S.pesquisa }, false).p;
    S.disc = mesclarDoc('discursivas', { d: d.disc || {} }, { d: S.disc }, false).d;
  }
  podarPerfil();
  if (!sessao) renderTudo();
});
// Teclado do celular aberto de verdade (a área visível encolhe com um campo de texto focado): o que é fixo embaixo sai do
// caminho. Só pelo foco não dá: no Android, fechar o teclado com o Voltar mantém o campo focado. Girar o aparelho muda a
// largura e recomeça a medida (em paisagem a altura cai sem teclado nenhum, e a barra de abas sumia)
if (window.visualViewport) {
  const vv = window.visualViewport;
  let alturaMax = vv.height, largura = vv.width;
  vv.addEventListener('resize', () => {
    const h = vv.height, a = document.activeElement;
    if (Math.abs(vv.width - largura) > 1) { largura = vv.width; alturaMax = h; }
    if (h > alturaMax) alturaMax = h;
    const campo = !!a && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|file)$/.test(a.type)) || a.isContentEditable);
    document.body.classList.toggle('kb-aberto', campo && h < alturaMax * 0.75);
  });
}
// Partes recolhidas (<details data-det>) continuam abertas ou fechadas quando a tela é redesenhada
document.addEventListener('toggle', (ev) => { const d = ev.target; if (d && d.dataset && d.dataset.det) UI.det[d.dataset.det] = d.open; }, true);
document.addEventListener('input', (ev) => {
  const id = ev.target.id;
  if (id === 'inv-texto') { if (UI.inv) UI.inv.rascunho = ev.target.value; return; }
  if (id === 'disc-texto' || id === 'disc-ne') {
    const t = TEMAS_DISC.find((x) => x.id === UI.discTema);
    if (!t) return;
    if (id === 'disc-ne') { UI.discNE = ev.target.value; const el = document.getElementById('disc-res'); if (el) el.innerHTML = resultadoDisc(t); return; }
    { const st = estadoDisc(t.id); st.rascunho = ev.target.value; st.ts = Date.now(); }
    crescerDisc(ev.target);
    const c = document.getElementById('disc-cont');
    if (c) c.innerHTML = contadorDisc(t);
    // Rascunho salvo um segundo depois da última tecla
    clearTimeout(timerDisc);
    timerDisc = setTimeout(() => Store.salvar('discursivas'), 1000);
    return;
  }
  if (id !== 'busca-lei' && id !== 'busca-gloss' && id !== 'busca-edital' && id !== 'busca-questoes' && id !== 'busca-mais') return;
  const pos = ev.target.selectionStart;
  if (id === 'busca-lei') { UI.busca = ev.target.value; renderLei(); }
  else if (id === 'busca-questoes') { UI.buscaQ = ev.target.value; renderQuestoes(); }
  else if (id === 'busca-edital') { UI.edBusca = ev.target.value; renderMais(); }
  else if (id === 'busca-mais') { UI.maisFiltro = ev.target.value; renderMais(); }
  else { UI.buscaGloss = ev.target.value; renderMais(); }
  const novo = document.getElementById(id);
  if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !document.getElementById('folha').hidden) { fecharFolha(); return; }
  // Diálogo com aria-modal tem de fechar no Escape; a sessão fica guardada e volta em "Continuar"
  if (ev.key === 'Escape' && sessao && !sessao.confirmar) { fecharSessao(true); return; }
  // Folha aberta (diálogo modal): o Tab circula dentro dela, sem cair na tela de trás
  if (ev.key === 'Tab' && !document.getElementById('folha').hidden) {
    const fs = [...document.getElementById('folha').querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
    if (fs.length && (ev.shiftKey ? document.activeElement === fs[0] || !fs.includes(document.activeElement) : document.activeElement === fs[fs.length - 1])) { ev.preventDefault(); (ev.shiftKey ? fs[fs.length - 1] : fs[0]).focus(); }
    return;
  }
  // "/" fora da sessão leva à busca da tela aberta (questões, lei seca, glossário ou edital), como nos sites de busca
  if (ev.key === '/' && !sessao && document.getElementById('folha').hidden && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !(ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName))) {
    const campo = [...document.querySelectorAll('input.busca')].find((x) => x.offsetParent);
    if (campo) { ev.preventDefault(); campo.focus(); campo.select(); }
    return;
  }
  if (!sessao || sessao.fim || sessao.confirmar) return;
  if (ev.target && ev.target.id === 'card-digitar' && ev.key === 'Enter') { ev.preventDefault(); proximo(); return; }
  if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) && ev.target.type !== 'checkbox') return;
  if (!document.getElementById('folha').hidden) return;
  // Atalho de uma letra só vale sem modificador: com Cmd/Ctrl/Alt a tecla pertence ao navegador.
  // Sem esta guarda, copiar o enunciado (Cmd+C) marcava "Certo", Ctrl+E marcava "Errado" e Cmd+B
  // respondia em branco, e a resposta ia para o histórico, para o XP e para a medida de prontidão.
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const k = ev.key.toLowerCase();
  if (sessao.modo === 'cards') {
    if (!sessao.revelado && (k === ' ' || k === 'enter')) { ev.preventDefault(); proximo(); }
    else if (sessao.revelado && ['1', '2', '3', '4'].includes(k)) avaliar(Number(k));
    return;
  }
  if (sessao.revelado) { if (k === 'enter' || k === ' ') { ev.preventDefault(); proximo(); } return; }
  const qAtual = QI.get(sessao.ids[sessao.i]);
  if (qAtual && qAtual.al) {
    const L = k.toUpperCase();
    if (k.length === 1 && LETRAS.slice(0, qAtual.al.length).includes(L)) responder(L);
    else if (sessao.modo === 'simulado' && k === 'arrowright') proximo();
    else if (sessao.modo === 'simulado' && k === 'arrowleft' && sessao.i > 0) { sessao.i--; renderSessao(); }
    else if (sessao.modo === 'simulado' && k === 'u') irProximoSemResposta();
    return;
  }
  if (k === 'c') responder('C');
  else if (k === 'e') responder('E');
  else if (k === 'b' && sessao.modo !== 'relampago') responder(BRANCO);
  else if (k === 'd' && sessao.modo !== 'relampago') { const id = sessao.ids[sessao.i]; sessao.duv[id] = !sessao.duv[id]; renderSessao(); }
  else if (sessao.modo === 'simulado' && k === 'arrowright') proximo();
  else if (sessao.modo === 'simulado' && k === 'arrowleft' && sessao.i > 0) { sessao.i--; renderSessao(); }
  else if (sessao.modo === 'simulado' && k === 'u') irProximoSemResposta();
});
// No simulado, U leva ao próximo item ainda sem resposta (o em branco marcado conta como resposta), dando a volta no fim
function irProximoSemResposta() {
  const n = sessao.ids.length;
  for (let d = 1; d < n; d++) {
    const j = (sessao.i + d) % n;
    if (!sessao.resp[sessao.ids[j]]) { sessao.i = j; renderSessao(); return; }
  }
}
document.addEventListener('pointerover', (ev) => {
  let dica = document.getElementById('dica');
  // No toque a dica não teria como sumir: só aparece com mouse
  if (ev.pointerType && ev.pointerType !== 'mouse') { if (dica) dica.remove(); return; }
  const c = ev.target.closest && ev.target.closest('[data-dica]');
  if (!c) { if (dica) dica.remove(); return; }
  if (!dica) { dica = document.createElement('div'); dica.id = 'dica'; dica.className = 'dica'; document.body.appendChild(dica); }
  dica.textContent = c.dataset.dica;
  const r = c.getBoundingClientRect();
  dica.style.left = Math.max(8, Math.min(window.innerWidth - 200, r.left - 30)) + 'px';
  dica.style.top = (r.top - 32) + 'px';
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { contarTempo(true); guardarSessaoAberta(); Store.descarregar(); } else { ultimoTique = Date.now(); marcarUso(); } });
window.addEventListener('pagehide', () => { contarTempo(true); guardarSessaoAberta(); Store.descarregar(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) ultimoTique = Date.now(); });
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, marcarUso, { passive: true, capture: true }));
// Rolar dentro da folha ou da sessão também é uso: o evento de rolagem não sobe, mas passa pela captura no documento
document.addEventListener('scroll', marcarUso, { passive: true, capture: true });
// Os relógios da página param com ela escondida (outra aba, tela apagada, celular fechado) e voltam com ela
let relogiosDaPagina = [];
function ligarRelogios() {
  relogiosDaPagina.forEach(clearInterval);
  relogiosDaPagina = [setInterval(() => contarTempo(false), TIQUE_S * 1000), setInterval(conferirHora, 60000)];
  conferirHora();
  acordarCronometro();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { relogiosDaPagina.forEach(clearInterval); pararCronometro(); } else ligarRelogios(); });
ligarRelogios();

// Folha de véspera: os itens errados que ainda não foram acertados depois, por disciplina, com gabarito e comentário,
// para reler antes da prova. Interpretação de texto fica de fora: o texto não volta na prova.
function abrirFolhaVespera() {
  const erradas = Q.filter((q) => { const r = rec(q.id); return r && r[3] > 0 && !(r[0] > 0) && !SEM_REPETICAO.has(q.id); });
  if (!erradas.length) { avisar('!', 'Nenhum erro por recuperar', 'Cada item que você errou já foi acertado depois.'); return; }
  const porDisc = {};
  for (const q of erradas) (porDisc[(BI.get(q.b) || {}).disciplina || 'outros'] ||= []).push(q);
  let html = '<div class="folha-impressao"><p class="pequeno mudo">Revisão final · ' + pl(erradas.length, 'item errado ainda não recuperado', 'itens errados ainda não recuperados') + '</p>';
  for (const [disc, qs] of Object.entries(porDisc)) {
    html += '<h2>' + esc((DI.get(disc) || { nome: disc }).nome) + ' (' + qs.length + ')</h2>';
    for (const q of qs) {
      html += '<div class="folha-item"><div class="folha-meta">' + esc(nomeBloco(q.b)) + ' · ' + esc(q.r || '') + ' · Gabarito: <b>' + esc(nomeGab(q)) + '</b> · armadilha: ' + esc(D.armadilhas[q.a] || q.a) + '</div>' +
        '<p class="folha-enunciado">' + esc(q.e) + '</p>' +
        (q.c ? '<p class="pequeno mudo"><em>' + esc(q.c) + '</em></p>' : '') + '</div>';
    }
  }
  abrirFolha(cabFolha('Seus erros', 'Folha de véspera') + html + '</div>', 'Folha de véspera');
}

/* ================= Início ================= */
function iniciar(dadosQuentes) {
  if (dadosQuentes && dadosQuentes.sessao) { sessao = dadosQuentes.sessao; if (dadosQuentes.ui) Object.assign(UI, dadosQuentes.ui); }
  if (!VISTAS.includes(UI.vista)) UI.vista = 'hoje';
  // A cópia deste navegador entra antes da primeira tela: nada é desenhado (nem gravado) com o progresso zerado
  if (!Store.localLido) Store.carregarLocal();
  // Abertura rápida: a primeira tela sai só com o núcleo dos dados, e os textos entram logo depois (01-dados.js).
  // A lei seca e uma sessão trazida de volta mostram texto: essas esperam por eles, como antes
  if (!TEXTOS_OK && (sessao || UI.vista === 'lei')) { carregarTextos().then(() => iniciar(dadosQuentes)); return; }
  // Se algo da primeira tela ler texto antes da hora, o desenho para aí e é refeito quando os textos chegam (aposTextos)
  const cedo = (e) => { if (TEXTOS_OK || !TEXTO_CEDO) throw e; };
  try {
    // Fora da conta, Store.iniciar() termina na mesma tarefa e desenha: o desenho daqui seria feito duas vezes
    if (window.claude && typeof window.claude.use === 'function') renderTudo();
    if (sessao) abrirSessao();
  } catch (e) { cedo(e); }
  Store.iniciar().catch(cedo);
  performance.mark('painel:primeira-tela');
  if (!TEXTOS_OK) depoisDaTela(carregarTextos);
}
const hot = window.claude && window.claude.hot;
if (hot && typeof hot.snapshot === 'function') {
  try { hot.snapshot(() => ({ sessao: sessao && !sessao.fim ? sessao : null, ui: { vista: UI.vista, artSel: UI.artSel, mais: UI.mais } })); } catch (e) { /* opcional */ }
}
if (hot && typeof hot.ready === 'function') hot.ready(iniciar);
else iniciar(hot && hot.data ? hot.data : {});
})().catch((e) => {
  console.error('Falha ao abrir o painel', e);
  const v = document.getElementById('vista-hoje');
  if (v) v.innerHTML = '<div class="abrindo"><b>O painel não abriu.</b><span>Feche e abra de novo. Seu progresso está guardado e não foi alterado.</span></div>';
  // Sem o painel no ar, a cópia deste navegador ainda pode ser salva
  let cru = null;
  try { cru = localStorage.getItem('painel-anpd-v3'); } catch (x) { /* navegador bloqueado */ }
  if (!v || !cru) return;
  const b = document.createElement('button');
  b.className = 'btn'; b.type = 'button'; b.textContent = 'Copiar o progresso guardado';
  b.onclick = () => navigator.clipboard.writeText(cru).then(() => { b.textContent = 'Copiado: guarde num e-mail para você'; }, () => { b.textContent = 'O navegador não deixou copiar'; });
  v.firstElementChild.appendChild(b);
});
