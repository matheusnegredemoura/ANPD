/* ================= Backup ================= */
let backupPendente = null;
function backupTexto() {
  return JSON.stringify({ app: 'painel-anpd', versao: 3, exportado: new Date().toISOString(), perfil: S.perfil, itens: S.itens, cards: S.cards, simulados: S.simulados, pesquisa: S.pesquisa, disc: S.disc, contestacoes: CONTEST });
}
// O que o arquivo traz, em uma linha: o último dia de estudo e o tamanho do histórico, para conferir sem abrir
function resumoBackup(perfil, itens) {
  const u = Object.entries(perfil.dias || {}).filter(([, d]) => d && d.r).map(([k]) => k).sort().pop(), n = Object.keys(itens || {}).length;
  return (u ? 'Último estudo: ' + fmtData(u, { day: '2-digit', month: '2-digit' }) + ' (' + pl(perfil.dias[u].r, 'item', 'itens') + ') · ' : '') + pl(n, 'questão', 'questões') + ' com histórico';
}
// Um nome por arquivo: com só a data, o segundo do dia ganhava "(1)" no aparelho e o mais antigo é que era aberto
function nomeBackup() { return 'painel-anpd-backup-' + hojeISO() + '-' + new Date().toTimeString().slice(0, 5).replace(':', 'h') + '.json'; }
// Fora do claude.ai (página do iPhone), o progresso é só o deste aparelho: o que foi estudado no Claude não está aqui
function origemBackup(emDia) {
  return emDia ? '' : Store.diag.claude ? ' A conta não respondeu: o arquivo tem só o que está neste aparelho.' : ' Só o que foi estudado neste endereço: o que está na sua conta do Claude se baixa pelo painel de lá.';
}
async function salvarArquivo(nome, conteudo, nota) {
  let dl = null;
  try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
  if (dl) {
    try { await dl.save({ filename: nome, data: conteudo }); avisar('↓', 'Arquivo pronto', nota || nome); return true; }
    catch (e) { if (e && e.code === 'declined') return false; }
  }
  if (window.claude) return null;
  // Arquivo aberto do disco (fora do claude.ai): o navegador baixa por um link comum
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: 'application/json;charset=utf-8' }));
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); // o Safari do iPhone só lê o arquivo depois que a pessoa confirma
    avisar('↓', 'Arquivo pronto', nota || nome);
    return true;
  } catch (e) { return null; }
}
function mostrarTexto(destino, conteudo, rotulo) {
  const el = destino ? document.getElementById(destino) : null;
  const html = '<p class="pequeno">' + esc(rotulo) + '</p><textarea class="area-texto" id="texto-export" readonly>' + esc(conteudo) + '</textarea><div class="linha-btns"><button class="btn pequeno" data-acao="copiar">Copiar</button></div>';
  if (el) el.innerHTML = html; else abrirFolha(cabFolha('Exportar', 'Texto') + html, 'Exportar');
}
function restaurar(texto) {
  let d;
  try { d = JSON.parse(String(texto).trim()); } catch (e) { avisar('!', 'Backup inválido', 'Não é um backup do Painel ANPD (confira se o texto foi copiado inteiro).'); return; }
  if (!d || d.app !== 'painel-anpd' || !d.perfil) { avisar('!', 'Backup inválido', 'Não é um backup do Painel ANPD.'); return; }
  if (Number(d.versao) > 3) { avisar('!', 'Backup de versão mais nova', 'Este backup veio de uma versão mais nova do painel. Abra a versão atual do painel para restaurá-lo.'); return; }
  d = limparEstado(d);
  backupPendente = d;
  const z = document.getElementById('zona-backup');
  // Backup colado à mão ou editado pode vir sem a data; sem ela, fmtData escreveria "Invalid Date"
  // A hora gravada é a de Greenwich: depois das 21h, a data crua seria a do dia seguinte
  const feito = new Date(d.exportado || NaN);
  const quando = !isNaN(feito) ? 'Backup de ' + esc(fmtData(feito.toLocaleDateString('sv'), { day: '2-digit', month: '2-digit', year: 'numeric' })) : 'Backup sem data';
  const resumo = quando + ': ' + fmtNum(d.perfil.xp || 0) + ' XP, ' + pl(Object.keys(d.itens || {}).length, 'questão', 'questões') + ' e ' + pl(Object.keys(d.cards || {}).length, 'card', 'cards') + ' com histórico. ' + esc(resumoBackup(d.perfil, d.itens).split(' · ').slice(0, -1).join('')) + '.';
  if (z) z.innerHTML = '<div class="cartao destaque"><p>' + resumo + '</p><p class="pequeno mudo">Juntar soma o backup ao que já está neste aparelho: nenhuma resposta, card ou dia de estudo se perde, e em cada item fica o registro mais recente. Substituir apaga o progresso deste aparelho e o da sua conta (vale para todos os aparelhos) e põe o do backup no lugar.</p><div class="linha-btns"><button class="btn primario" data-acao="backup-juntar">Juntar com este aparelho</button><button class="btn" data-acao="backup-substituir">Substituir tudo</button><button class="btn" data-acao="mais" data-sub="ajustes">Cancelar</button></div></div>';
}

/* ================= Navegação ================= */
const VISTAS = ['hoje', 'questoes', 'cards', 'lei', 'mais'];
// Posição da página em cada aba: voltar pela barra de abas devolve a pessoa ao ponto em que estava (no meio da lei seca, por exemplo)
const ROLAGEM = {};
function ir(v, rolar = 0) {
  if (!VISTAS.includes(v)) v = 'hoje';
  if (v !== 'lei') pararFala();
  UI.vista = v;
  salvarUI();
  renderTudo();
  window.scrollTo(0, rolar);
}
function renderTudo() {
  aplicarEdital(editalSalvo());
  aplicarPlano();
  marcarRecuperados();
  document.documentElement.classList.toggle('lei-teste', !!UI.camadas.teste);
  UI.artInline = null;
  renderTopo();
  VISTAS.forEach((v) => { document.getElementById('vista-' + v).hidden = v !== UI.vista; });
  document.querySelectorAll('.aba').forEach((b) => { if (b.dataset.vista === UI.vista) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  ({ hoje: renderHoje, questoes: renderQuestoes, cards: renderCards, lei: renderLei, mais: renderMais })[UI.vista]();
  const disc = document.getElementById('disc-texto');
  if (disc && disc.offsetParent) crescerDisc(disc);
  if (sessao) renderSessao();
}
// Monitor: os blocos de cada tela vão para colunas montadas aqui (alvenaria). Cada bloco entra na coluna mais baixa no
// momento do desenho e fica nela até o próximo: abrir um <details> só empurra os de baixo, sem trocar ninguém de coluna
// (o que as colunas de jornal faziam), e um bloco longo, como o roteiro do dia, não deixa vazio embaixo dos curtos (o
// que a grade fazia, porque a linha da grade tem a altura do bloco mais alto). Cabeçalho, voltar, menu e a linha de
// sincronização ocupam a largura toda. Toda tela é redesenhada por inteiro (innerHTML), e o observador remonta.
const TELA_LARGA = window.matchMedia('(min-width:1200px)');
// Tablet e celular dobrável aberto: duas colunas iguais, com a calha no meio da tela, onde fica a dobra
const TELA_MEDIA = window.matchMedia('(min-width:744px) and (max-width:1199px) and (min-height:480px)');
const COLUNA_MEDIA = 330;
const COLUNA_MIN = { hoje: 460, questoes: 460, cards: 460, mais: 540, lei: 540 };
const largaToda = (c) => c.matches('.secao-cab,.voltar,.menu-mais,.sync,.cab-grande,.busca-q,.busca-mais,.escolhas,.grupo-tit,.ed-disc,.ed-fonte');
function alvenaria(v) {
  const el = document.getElementById('vista-' + v);
  if (!el || el.hidden) return;
  const n = el.matches('.com-folha,.com-artigo') ? 1 : TELA_LARGA.matches ? Math.max(1, Math.floor((el.clientWidth + 24) / (COLUNA_MIN[v] + 24))) : TELA_MEDIA.matches && el.clientWidth >= 2 * COLUNA_MEDIA + 24 ? 2 : 1;
  const montada = el.querySelector(':scope > .colunas'), soltos = [...el.children].some((c) => !c.matches('.colunas') && !largaToda(c));
  // Nada a refazer (cada troca de filhos chama o observador de novo; sem esta saída, ele não pararia)
  if (montada ? !soltos && Number(montada.dataset.n) === n : !soltos || n === 1) return;
  // De volta à ordem do desenho
  const blocos = [];
  for (const c of [...el.children]) blocos.push(...(c.matches('.colunas') ? [...c.querySelectorAll(':scope > .coluna > *')].sort((a, b) => a.dataset.alv - b.dataset.alv) : [c]));
  // Mover um nó tira o foco dele: o campo em que se digita (a busca da lei, do edital, do glossário) volta focado,
  // com o cursor onde estava
  const foco = el.contains(document.activeElement) ? document.activeElement : null;
  const sel = foco && typeof foco.selectionStart === 'number' ? [foco.selectionStart, foco.selectionEnd] : null;
  const devolverFoco = () => { if (foco && document.activeElement !== foco && foco.isConnected) { foco.focus({ preventScroll: true }); if (sel) try { foco.setSelectionRange(sel[0], sel[1]); } catch (e) { /* campo sem seleção */ } } };
  if (n === 1) { if (montada) { el.replaceChildren(...blocos); devolverFoco(); } return; }
  const filhos = [], grupos = new Map();
  let g = null;
  blocos.forEach((c, i) => {
    if (largaToda(c)) { g = null; filhos.push(c); return; }
    c.dataset.alv = i;
    if (!g) {
      g = document.createElement('div');
      g.className = 'colunas'; g.dataset.n = n; g.style.setProperty('--ncol', n);
      for (let k = 0; k < n; k++) g.appendChild(Object.assign(document.createElement('div'), { className: 'coluna' }));
      filhos.push(g); grupos.set(g, []);
    }
    grupos.get(g).push(c);
  });
  el.replaceChildren(...filhos);
  for (const [grupo, lista] of grupos) {
    const cols = [...grupo.children];
    if (!emOrdem(v)) { for (const c of lista) cols.reduce((a, b) => (b.offsetHeight < a.offsetHeight ? b : a)).appendChild(c); continue; }
    // Na lei e no glossário, a ordem (dos capítulos, alfabética) vale mais que o encaixe: as colunas se enchem em sequência (de cima para baixo e
    // da esquerda para a direita), com alturas parecidas; cada bloco vai para a coluna em que cai o meio dele
    cols[0].append(...lista);
    const alt = lista.map((c) => c.offsetHeight + 18), tot = alt.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    lista.forEach((c, i) => { cols[Math.min(n - 1, Math.floor(((acc + alt[i] / 2) / tot) * n))].appendChild(c); acc += alt[i]; });
  }
  devolverFoco();
}
const emOrdem = (v) => v === 'lei' || (v === 'mais' && UI.mais === 'glossario');
for (const v of VISTAS) { const el = document.getElementById('vista-' + v); if (el) new MutationObserver(() => alvenaria(v)).observe(el, { childList: true }); }
let alvenariaTimer = null;
// Respiro embaixo do conteúdo do tamanho real da barra de abas (ela cresce com a fonte maior do iPhone): --abas-h passa
// a ser a altura medida da barra mais a distância dela até a borda, e o .app soma o safe-area por cima disso
(function medirAbas() {
  const abas = document.getElementById('abas');
  if (!abas || typeof ResizeObserver !== 'function') return;
  const aplicar = () => {
    const r = abas.getBoundingClientRect();
    if (!r.height) return;
    const ate = Math.max(0, window.innerHeight - r.bottom);
    document.documentElement.style.setProperty('--abas-h', Math.ceil(r.height + ate) + 'px');
  };
  new ResizeObserver(aplicar).observe(abas);
  window.addEventListener('resize', aplicar);
  aplicar();
})();
window.addEventListener('resize', () => { clearTimeout(alvenariaTimer); alvenariaTimer = setTimeout(() => alvenaria(UI.vista), 150); });
// Tabelas largas em fichas no celular (12/2026): cada célula leva o rótulo da coluna (data-c), e abaixo de 600 px o CSS
// mostra cada linha como um cartão, com a primeira célula como título e os rótulos como legenda. No monitor, a tabela
// continua. Vale para toda tabela .tabela de três colunas ou mais, menos a de digitar o edital (campos curtos, já cabe)
function fichasTabelas(raiz) {
  for (const t of raiz.querySelectorAll('table.tabela:not([data-fichas])')) {
    t.dataset.fichas = '1';
    const cab = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
    if (cab.length < 3 || t.matches('.ed-tabela')) continue;
    // Tabela de números curtos (mistura, tempo da semana, peso, status): cabe na largura do celular e se lê melhor como
    // tabela; virar cartões só a esticava (a de mistura passava de 2.000 px). Só as de texto longo viram cartões
    const curtas = [...t.querySelectorAll('tbody tr')].every((tr) => [...tr.children].slice(1).every((c) => c.textContent.trim().length <= 16));
    if (cab.length <= 5 && curtas) continue;
    t.classList.add('fichas');
    for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((c, i) => { if (cab[i] && !c.dataset.c) c.dataset.c = cab[i]; });
  }
}
let fichasPendente = false;
new MutationObserver(() => { if (fichasPendente) return; fichasPendente = true; requestAnimationFrame(() => { fichasPendente = false; fichasTabelas(document); }); }).observe(document.body, { childList: true, subtree: true });
fichasTabelas(document);
// Página do subtema já na parte pedida: na lei, abre o primeiro artigo ainda não lido; na aula do dia, dá baixa no passo
function abrirSubtemaEm(id, parte) {
  if (!SUBTEMAS.get(id)) return;
  if (sessao) fecharSessao(true);
  fecharFolha();
  UI.subtema = id;
  UI.stUltimo = id;
  salvarUI();
  UI.mais = 'trilha';
  if (UI.vista !== 'mais') ir('mais'); else renderMais();
  const el = document.getElementById(parte + '-' + id);
  if (el) el.scrollIntoView({ block: 'start' });
  if (parte === 'aula') {
    aoAbrirAula(id, { estudado: true, dia: true }, document.getElementById('aula-' + id));
    return;
  }
  const lidos = S.perfil.lidos || {}, chips = [...document.querySelectorAll('#lei-' + id + ' .chip[data-acao="art-inline"]')];
  const c = chips.find((b) => !lidos[b.dataset.art]) || chips[0];
  if (c) abrirArtInline(c);
}
function abrirArtigo(art, fila) {
  if (!ARTI.get(art)) return;
  UI.artSel = art;
  UI.lei = ARTI.get(art).lei;
  if (fila !== undefined) UI.leiFila = fila;
  if (UI.vista !== 'lei') ir('lei'); else { renderLei(); window.scrollTo(0, 0); }
  try { marcarLido(art); } catch (e) { registrarErro('marcar o artigo como lido', e); }
}

