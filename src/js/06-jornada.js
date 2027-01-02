/* ================= Jornada: RPG em cima do estudo de verdade ================= */
// O herói é você: o nível vem do XP, os atributos são o seu domínio real em cada disciplina, e o equipamento sai do
// saque. Toda semana um chefão encarna o bloco em que você está mais fraco. Acertar item desse bloco causa dano
// (mais em item difícil, em dobro no crítico); na batalha, cada erro custa um coração e três acertos seguidos
// devolvem um. A vida dele aguenta cinco dias de estudo: passado um quinto dela num dia, ele recua até o dia seguinte. Os itens do saque são os princípios e conceitos da LGPD, com o texto da lei como descrição.
// Nada disso tira XP, e missão não feita não acumula para o dia seguinte.
const MISSOES = [
  { id: 'q30', txt: () => 'Responder ' + metaDia() + ' itens', xp: 30, meta: () => metaDia(), val: (d) => d.r || 0 },
  { id: 'novas', txt: () => 'Responder ' + metaNovas() + ' itens inéditos', xp: 40, meta: () => metaNovas(), val: (d) => d.ni || 0 },
  { id: 'acerto', txt: 'Acertar 80% de pelo menos 20 itens', xp: 40, meta: 1, val: (d) => ((d.r || 0) >= 20 && d.c / d.r >= 0.8 ? 1 : 0), fr: (d) => Math.min(1, (d.r || 0) / 20) },
  { id: 'roteiro', txt: 'Fechar o roteiro de hoje', xp: 60, meta: 1, val: (d) => d.rt || 0, so: () => !!roteiroHoje() },
  { id: 'arterro', txt: 'Ler o artigo de um item que você errou', xp: 40, meta: 1, val: (d) => { const e = artigosDeErros(); return (d.a || []).filter((k) => e.has(k)).length; }, so: () => artigosDeErros().size > 0 },
  { id: 'lei5', txt: () => 'Ler ' + metaLei() + ' artigos da lei seca', xp: 30, meta: () => metaLei(), val: (d) => (d.a || []).length },
  { id: 'tempo60', txt: () => 'Estudar ' + fmtDur(metaMin60() * 60), xp: 40, meta: () => metaMin60(), val: (d) => Math.floor(segundosEstudo(d) / 60) },
  { id: 'virada', txt: 'Acertar 5 itens que você tinha errado em outro dia', xp: 50, meta: 5, val: (d) => d.vr || 0, so: () => errosDeOutroDia() >= 5, vivo: (d) => (d.vr || 0) + errosDeOutroDia() >= 5 },
  { id: 'pesq', txt: 'Investigar um tema da lista Para pesquisar', xp: 30, meta: 1, val: () => Object.values(S.pesquisa).filter((p) => p.s && p.f === hojeISO()).length },
  { id: 'pend', txt: 'Recuperar uma sessão do atraso', xp: 60, meta: 1, val: (d) => d.pd || 0, so: () => pendencias().some((x) => x.sessao) },
  { id: 'chefe5', txt: 'Acertar 5 golpes no chefão', xp: 40, meta: 5, val: (d) => (chefeDaSemana().vencido || recuou(chefeDaSemana()) ? 5 : d.cg || 0), so: () => !chefeDaSemana().vencido },
];
const MI = new Map(MISSOES.map((m) => [m.id, m]));
// Só itens que ainda estão no banco: o registro de um item que saiu (anulado pela banca, por exemplo) não conta
function errosDeOutroDia() { return Object.entries(S.itens).filter(([id, r]) => QI.has(id) && r[0] === 0 && r[3] > 0 && r[4] < HOJE()).length; }
// Metas das missões pelo ritmo pessoal (sem ritmo, os valores de sempre: 30, 60, 20, 5 artigos e 1 hora)
function metaNovas() { const r = ritmo(); return r && r.ni ? limitar(Math.round(r.ni / 10) * 10, 20, 80) : 20; }
function metaLei() { const r = ritmo(); return r && r.a ? limitar(r.a, 5, 12) : 5; }
function metaMin60() { const r = ritmo(); return r && r.min ? limitar(Math.round(r.min / 15) * 15, 60, 180) : 60; }
const valM = (v) => (typeof v === 'function' ? v() : v);
// Chefão: com 300 de vida, o uso real mostrou o chefão no chão em dois ou três dias (de 13 a 22 golpes). Com 1.500 e o
// teto de um quinto por dia (cerca de uma batalha), ele cai no quinto dia de estudo da semana, no mais cedo. Em
// 24/11/2026 o uso mostrou o contrário: estudando 2 ou 3 dias por semana, nenhum chefão de 1.500 caía (cerca de 85
// acertos no bloco dele). Com 600 e um terço por dia (cerca de 11 acertos), cai no terceiro dia de estudo da semana.
const BAU_XP = 50, CHEFE_VIDA = 600, CHEFE_DIAS = 3, CHEFE_XP = 500, CORACOES = 5, BATALHA_N = 15;
const CHEFES = { lgpd: 'O Vazador de Dados', regulacao: 'O Regulador Capturado', direito: 'O Burocrata Sem Motivação', linguas: 'A Esfinge dos Conectivos', seginfo: 'O Ransomware', gestao: 'O Risco Sem Dono', eca: 'O Algoritmo Viciante', economia: 'O Monopolista', comparado: 'O Exportador Sem Adequação', contabil: 'O Rombo nas Contas' };
// Brasão de cada chefão: um escudo com o símbolo da disciplina
const SIMBOLOS = {
  lgpd: '<rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/>',
  regulacao: '<path d="M12 7v10M8 17h8M7 10h10M7 10l-1.5 3h3zM17 10l-1.5 3h3z"/>',
  direito: '<path d="M7 9h10M8 9v7M12 9v7M16 9v7M7 16h10M12 6.5 17 9H7z"/>',
  linguas: '<path d="M8 8h8v6h-4l-3 2.5V14H8z"/>',
  seginfo: '<path d="M13 6.5 9.5 12.5H12l-1 5 3.5-6H12z"/>',
  gestao: '<circle cx="12" cy="12" r="2.2"/><path d="M12 7.5v1.6M12 14.9v1.6M7.5 12h1.6M14.9 12h1.6M8.8 8.8l1.1 1.1M14.1 14.1l1.1 1.1M8.8 15.2l1.1-1.1M14.1 9.9l1.1-1.1"/>',
  eca: '<path d="M6.5 12s2-3.5 5.5-3.5 5.5 3.5 5.5 3.5-2 3.5-5.5 3.5S6.5 12 6.5 12z"/><circle cx="12" cy="12" r="1.4"/>',
  economia: '<circle cx="12" cy="12" r="4"/><path d="M12 9.5v5M10.8 10.5h2a.9.9 0 0 1 0 1.8h-1.6a.9.9 0 0 0 0 1.8h2"/>',
  comparado: '<circle cx="12" cy="12" r="4"/><path d="M8 12h8M12 8c1.3 1.2 1.3 6.8 0 8M12 8c-1.3 1.2-1.3 6.8 0 8"/>',
  contabil: '<path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h9M12 7v10"/>',
};
function brasao(disc) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="escudo" d="M12 2.5 19.5 5v6.2c0 4.6-3.2 8.3-7.5 10.3-4.3-2-7.5-5.7-7.5-10.3V5z"/>' + (SIMBOLOS[disc] || SIMBOLOS.lgpd) + '</svg>'; }
function coracao(cheio, cls) { return '<svg class="cor' + (cheio ? ' cheio' : '') + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>'; }

// Saque: quatro raridades e três encaixes, com nove itens em cada par (108 no total; eram 36 até 24/11/2026). Arma aumenta o dano, armadura dá corações extras na batalha e amuleto dá
// chance de crítico. A descrição é o texto da lei.
const RARIDADES = { comum: { nome: 'Comum', ordem: 0 }, raro: { nome: 'Raro', ordem: 1 }, epico: { nome: 'Épico', ordem: 2 }, lendario: { nome: 'Lendário', ordem: 3 } };
const ENCAIXES = { arma: 'Arma', armadura: 'Armadura', amuleto: 'Amuleto' };
const EFEITO = { arma: { comum: 10, raro: 20, epico: 35, lendario: 50 }, armadura: { comum: 1, raro: 1, epico: 2, lendario: 3 }, amuleto: { comum: 5, raro: 10, epico: 15, lendario: 25 } };
const ITENS_RPG = [
  { id: 'necessidade', slot: 'arma', rar: 'comum', nome: 'Lâmina da Necessidade', lore: 'limitação do tratamento ao mínimo necessário para a realização de suas finalidades', ref: 'LGPD, art. 6º, III' },
  { id: 'correcao', slot: 'arma', rar: 'comum', nome: 'Adaga da Correção', lore: 'correção de dados incompletos, inexatos ou desatualizados', ref: 'LGPD, art. 18, III' },
  { id: 'confirmacao', slot: 'arma', rar: 'comum', nome: 'Punhal da Confirmação', lore: 'confirmação da existência de tratamento', ref: 'LGPD, art. 18, I' },
  { id: 'adequacao', slot: 'arma', rar: 'raro', nome: 'Lança da Adequação', lore: 'compatibilidade do tratamento com as finalidades informadas ao titular, de acordo com o contexto do tratamento', ref: 'LGPD, art. 6º, II' },
  { id: 'advertencia', slot: 'arma', rar: 'raro', nome: 'Machado da Advertência', lore: 'advertência, com indicação de prazo para adoção de medidas corretivas', ref: 'LGPD, art. 52, I' },
  { id: 'eliminacao', slot: 'arma', rar: 'raro', nome: 'Foice da Eliminação', lore: 'eliminação dos dados pessoais a que se refere a infração', ref: 'LGPD, art. 52, VI' },
  { id: 'finalidade', slot: 'arma', rar: 'epico', nome: 'Espada da Finalidade', lore: 'realização do tratamento para propósitos legítimos, específicos, explícitos e informados ao titular', ref: 'LGPD, art. 6º, I' },
  { id: 'bloqueio', slot: 'arma', rar: 'epico', nome: 'Alabarda do Bloqueio', lore: 'bloqueio dos dados pessoais a que se refere a infração até a sua regularização', ref: 'LGPD, art. 52, V' },
  { id: 'revisao', slot: 'arma', rar: 'epico', nome: 'Arco da Revisão', lore: 'revisão de decisões tomadas unicamente com base em tratamento automatizado de dados pessoais que afetem seus interesses', ref: 'LGPD, art. 20' },
  { id: 'sancao', slot: 'arma', rar: 'lendario', nome: 'Martelo da Autoridade Nacional', lore: 'A aplicação das sanções previstas nesta Lei compete exclusivamente à ANPD', ref: 'LGPD, art. 55-K' },
  { id: 'multa', slot: 'arma', rar: 'lendario', nome: 'Clava da Multa Simples', lore: 'multa simples, de até 2% (dois por cento) do faturamento da pessoa jurídica de direito privado, grupo ou conglomerado no Brasil', ref: 'LGPD, art. 52, II' },
  { id: 'proibicao', slot: 'arma', rar: 'lendario', nome: 'Gládio da Proibição', lore: 'proibição parcial ou total do exercício de atividades relacionadas a tratamento de dados', ref: 'LGPD, art. 52, XII' },
  { id: 'pseudonimizacao', slot: 'armadura', rar: 'comum', nome: 'Capa da Pseudonimização', lore: 'um dado perde a possibilidade de associação, direta ou indireta, a um indivíduo, senão pelo uso de informação adicional mantida separadamente pelo controlador', ref: 'LGPD, art. 13, § 4º' },
  { id: 'anonimizacao', slot: 'armadura', rar: 'comum', nome: 'Manto da Anonimização', lore: 'dado relativo a titular que não possa ser identificado, considerando a utilização de meios técnicos razoáveis e disponíveis na ocasião de seu tratamento', ref: 'LGPD, art. 5º, III' },
  { id: 'registro', slot: 'armadura', rar: 'comum', nome: 'Gibão do Registro', lore: 'manter registro das operações de tratamento de dados pessoais que realizarem', ref: 'LGPD, art. 37' },
  { id: 'prevencao', slot: 'armadura', rar: 'raro', nome: 'Cota da Prevenção', lore: 'adoção de medidas para prevenir a ocorrência de danos em virtude do tratamento de dados pessoais', ref: 'LGPD, art. 6º, VIII' },
  { id: 'qualidade', slot: 'armadura', rar: 'raro', nome: 'Elmo da Qualidade', lore: 'garantia, aos titulares, de exatidão, clareza, relevância e atualização dos dados', ref: 'LGPD, art. 6º, V' },
  { id: 'dever-continuo', slot: 'armadura', rar: 'raro', nome: 'Grevas do Dever Contínuo', lore: 'garantir a segurança da informação prevista nesta Lei em relação aos dados pessoais, mesmo após o seu término', ref: 'LGPD, art. 47' },
  { id: 'seguranca', slot: 'armadura', rar: 'epico', nome: 'Couraça da Segurança', lore: 'medidas técnicas e administrativas aptas a proteger os dados pessoais de acessos não autorizados', ref: 'LGPD, art. 6º, VII' },
  { id: 'boas-praticas', slot: 'armadura', rar: 'epico', nome: 'Brigantina das Boas Práticas', lore: 'regras de boas práticas e de governança que estabeleçam as condições de organização, o regime de funcionamento, os procedimentos', ref: 'LGPD, art. 50' },
  { id: 'melhor-interesse', slot: 'armadura', rar: 'epico', nome: 'Escudo do Melhor Interesse', lore: 'O tratamento de dados pessoais de crianças e de adolescentes deverá ser realizado em seu melhor interesse', ref: 'LGPD, art. 14' },
  { id: 'concepcao', slot: 'armadura', rar: 'lendario', nome: 'Égide da Concepção', lore: 'desde a fase de concepção do produto ou do serviço até a sua execução', ref: 'LGPD, art. 46, § 2º' },
  { id: 'sistemas', slot: 'armadura', rar: 'lendario', nome: 'Bastião dos Sistemas', lore: 'Os sistemas utilizados para o tratamento de dados pessoais devem ser estruturados de forma a atender aos requisitos de segurança', ref: 'LGPD, art. 49' },
  { id: 'inviolabilidade', slot: 'armadura', rar: 'lendario', nome: 'Armadura da Inviolabilidade', lore: 'a inviolabilidade da intimidade, da honra e da imagem', ref: 'LGPD, art. 2º, IV' },
  { id: 'livre-acesso', slot: 'amuleto', rar: 'comum', nome: 'Talismã do Livre Acesso', lore: 'consulta facilitada e gratuita sobre a forma e a duração do tratamento', ref: 'LGPD, art. 6º, IV' },
  { id: 'acesso-facilitado', slot: 'amuleto', rar: 'comum', nome: 'Chave do Acesso Facilitado', lore: 'O titular tem direito ao acesso facilitado às informações sobre o tratamento de seus dados', ref: 'LGPD, art. 9º' },
  { id: 'consentimento', slot: 'amuleto', rar: 'comum', nome: 'Anel do Consentimento', lore: 'manifestação livre, informada e inequívoca pela qual o titular concorda com o tratamento de seus dados pessoais para uma finalidade determinada', ref: 'LGPD, art. 5º, XII' },
  { id: 'transparencia', slot: 'amuleto', rar: 'raro', nome: 'Lente da Transparência', lore: 'informações claras, precisas e facilmente acessíveis sobre a realização do tratamento', ref: 'LGPD, art. 6º, VI' },
  { id: 'portabilidade', slot: 'amuleto', rar: 'raro', nome: 'Bússola da Portabilidade', lore: 'portabilidade dos dados a outro fornecedor de serviço ou produto, mediante requisição expressa', ref: 'LGPD, art. 18, V' },
  { id: 'encarregado', slot: 'amuleto', rar: 'raro', nome: 'Sinete do Encarregado', lore: 'canal de comunicação entre o controlador, os titulares dos dados e a Agência Nacional de Proteção de Dados (ANPD)', ref: 'LGPD, art. 5º, VIII' },
  { id: 'nao-discriminacao', slot: 'amuleto', rar: 'epico', nome: 'Selo da Não Discriminação', lore: 'impossibilidade de realização do tratamento para fins discriminatórios ilícitos ou abusivos', ref: 'LGPD, art. 6º, IX' },
  { id: 'relatorio-impacto', slot: 'amuleto', rar: 'epico', nome: 'Orbe do Relatório de Impacto', lore: 'descrição dos processos de tratamento de dados pessoais que podem gerar riscos às liberdades civis e aos direitos fundamentais', ref: 'LGPD, art. 5º, XVII' },
  { id: 'incidente', slot: 'amuleto', rar: 'epico', nome: 'Sino do Incidente', lore: 'comunicar à autoridade nacional e ao titular a ocorrência de incidente de segurança que possa acarretar risco ou dano relevante aos titulares', ref: 'LGPD, art. 48' },
  { id: 'prestacao-contas', slot: 'amuleto', rar: 'lendario', nome: 'Coroa da Prestação de Contas', lore: 'demonstração, pelo agente, da adoção de medidas eficazes e capazes de comprovar a observância e o cumprimento das normas', ref: 'LGPD, art. 6º, X' },
  { id: 'autodeterminacao', slot: 'amuleto', rar: 'lendario', nome: 'Estrela da Autodeterminação', lore: 'a autodeterminação informativa', ref: 'LGPD, art. 2º, II' },
  { id: 'zelo', slot: 'amuleto', rar: 'lendario', nome: 'Olho da Autoridade Nacional', lore: 'zelar pela proteção dos dados pessoais, nos termos da legislação', ref: 'LGPD, art. 55-J, I' },
  { id: 'titular', slot: 'arma', rar: 'comum', nome: 'Faca do Titular', lore: 'titular: pessoa natural a quem se referem os dados pessoais que são objeto de tratamento', ref: 'LGPD, art. 5º, V' },
  { id: 'operador', slot: 'arma', rar: 'comum', nome: 'Estilete do Operador', lore: 'operador: pessoa natural ou jurídica, de direito público ou privado, que realiza o tratamento de dados pessoais em nome do controlador', ref: 'LGPD, art. 5º, VII' },
  { id: 'obrigacao-legal', slot: 'arma', rar: 'comum', nome: 'Cutelo da Obrigação Legal', lore: 'para o cumprimento de obrigação legal ou regulatória pelo controlador', ref: 'LGPD, art. 7º, II' },
  { id: 'contrato', slot: 'arma', rar: 'comum', nome: 'Sabre do Contrato', lore: 'quando necessário para a execução de contrato ou de procedimentos preliminares relacionados a contrato do qual seja parte o titular, a pedido do titular dos dados', ref: 'LGPD, art. 7º, V' },
  { id: 'credito', slot: 'arma', rar: 'comum', nome: 'Florete do Crédito', lore: 'para a proteção do crédito, inclusive quanto ao disposto na legislação pertinente', ref: 'LGPD, art. 7º, X' },
  { id: 'publicizacao', slot: 'arma', rar: 'comum', nome: 'Azagaia da Publicização', lore: 'publicização da infração após devidamente apurada e confirmada a sua ocorrência', ref: 'LGPD, art. 52, IV' },
  { id: 'exercicio-direitos', slot: 'arma', rar: 'raro', nome: 'Montante do Exercício de Direitos', lore: 'para o exercício regular de direitos em processo judicial, administrativo ou arbitral', ref: 'LGPD, art. 7º, VI' },
  { id: 'vida', slot: 'arma', rar: 'raro', nome: 'Espada da Incolumidade', lore: 'para a proteção da vida ou da incolumidade física do titular ou de terceiro', ref: 'LGPD, art. 7º, VII' },
  { id: 'saude', slot: 'arma', rar: 'raro', nome: 'Bisturi da Tutela da Saúde', lore: 'para a tutela da saúde, exclusivamente, em procedimento realizado por profissionais de saúde, serviços de saúde ou autoridade sanitária', ref: 'LGPD, art. 7º, VIII' },
  { id: 'pesquisa', slot: 'arma', rar: 'raro', nome: 'Arco do Órgão de Pesquisa', lore: 'para a realização de estudos por órgão de pesquisa, garantida, sempre que possível, a anonimização dos dados pessoais', ref: 'LGPD, art. 7º, IV' },
  { id: 'multa-diaria', slot: 'arma', rar: 'raro', nome: 'Mangual da Multa Diária', lore: 'multa diária, observado o limite total a que se refere o inciso II', ref: 'LGPD, art. 52, III' },
  { id: 'desnecessarios', slot: 'arma', rar: 'raro', nome: 'Tesoura dos Dados Excessivos', lore: 'anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com o disposto nesta Lei', ref: 'LGPD, art. 18, IV' },
  { id: 'suspensao-banco', slot: 'arma', rar: 'epico', nome: 'Tridente da Suspensão do Banco', lore: 'suspensão parcial do funcionamento do banco de dados a que se refere a infração pelo período máximo de 6 (seis) meses, prorrogável por igual período, até a regularização da atividade de tratamento pelo controlador', ref: 'LGPD, art. 52, X' },
  { id: 'suspensao-atividade', slot: 'arma', rar: 'epico', nome: 'Lança da Suspensão da Atividade', lore: 'suspensão do exercício da atividade de tratamento dos dados pessoais a que se refere a infração pelo período máximo de 6 (seis) meses, prorrogável por igual período', ref: 'LGPD, art. 52, XI' },
  { id: 'oposicao', slot: 'arma', rar: 'epico', nome: 'Balestra da Oposição', lore: 'O titular pode opor-se a tratamento realizado com fundamento em uma das hipóteses de dispensa de consentimento, em caso de descumprimento ao disposto nesta Lei', ref: 'LGPD, art. 18, § 2º' },
  { id: 'revogacao', slot: 'arma', rar: 'epico', nome: 'Cimitarra da Revogação', lore: 'O consentimento pode ser revogado a qualquer momento mediante manifestação expressa do titular, por procedimento gratuito e facilitado', ref: 'LGPD, art. 8º, § 5º' },
  { id: 'reparacao', slot: 'arma', rar: 'epico', nome: 'Martelo da Reparação', lore: 'em razão do exercício de atividade de tratamento de dados pessoais, causar a outrem dano patrimonial, moral, individual ou coletivo, em violação à legislação de proteção de dados pessoais, é obrigado a repará-lo', ref: 'LGPD, art. 42' },
  { id: 'solidaria', slot: 'arma', rar: 'epico', nome: 'Correntes da Solidariedade', lore: 'o operador responde solidariamente pelos danos causados pelo tratamento quando descumprir as obrigações da legislação de proteção de dados', ref: 'LGPD, art. 42, § 1º, I' },
  { id: 'faturamento', slot: 'arma', rar: 'lendario', nome: 'Lâmina dos Cinquenta Milhões', lore: 'limitada, no total, a R$ 50.000.000,00 (cinquenta milhões de reais) por infração', ref: 'LGPD, art. 52, II' },
  { id: 'eliminacao-sancao', slot: 'arma', rar: 'lendario', nome: 'Machado da Eliminação Final', lore: 'eliminação dos dados pessoais a que se refere a infração', ref: 'LGPD, art. 52, VI' },
  { id: 'inversao', slot: 'arma', rar: 'lendario', nome: 'Cetro da Inversão do Ônus', lore: 'O juiz, no processo civil, poderá inverter o ônus da prova a favor do titular dos dados quando, a seu juízo, for verossímil a alegação, houver hipossuficiência para fins de produção de prova ou quando a produção de prova pelo titular resultar-lhe excessivamente onerosa', ref: 'LGPD, art. 42, § 2º' },
  { id: 'coletiva', slot: 'arma', rar: 'lendario', nome: 'Estandarte da Tutela Coletiva', lore: 'As ações de reparação por danos coletivos que tenham por objeto a responsabilização nos termos do caput deste artigo podem ser exercidas coletivamente em juízo', ref: 'LGPD, art. 42, § 3º' },
  { id: 'fiscalizar', slot: 'arma', rar: 'lendario', nome: 'Espada da Fiscalização', lore: 'fiscalizar e aplicar sanções em caso de tratamento de dados realizado em descumprimento à legislação', ref: 'LGPD, art. 55-J, IV' },
  { id: 'regulamentos', slot: 'arma', rar: 'lendario', nome: 'Pena dos Regulamentos', lore: 'editar regulamentos e procedimentos sobre proteção de dados pessoais e privacidade', ref: 'LGPD, art. 55-J, XIII' },
  { id: 'banco', slot: 'armadura', rar: 'comum', nome: 'Baú-Couraça do Banco de Dados', lore: 'banco de dados: conjunto estruturado de dados pessoais, estabelecido em um ou em vários locais, em suporte eletrônico ou físico', ref: 'LGPD, art. 5º, IV' },
  { id: 'bloqueio-def', slot: 'armadura', rar: 'comum', nome: 'Manta do Bloqueio', lore: 'bloqueio: suspensão temporária de qualquer operação de tratamento, mediante guarda do dado pessoal ou do banco de dados', ref: 'LGPD, art. 5º, XIII' },
  { id: 'eliminacao-def', slot: 'armadura', rar: 'comum', nome: 'Avental da Eliminação', lore: 'eliminação: exclusão de dado ou de conjunto de dados armazenados em banco de dados, independentemente do procedimento empregado', ref: 'LGPD, art. 5º, XIV' },
  { id: 'agentes', slot: 'armadura', rar: 'comum', nome: 'Uniforme dos Agentes', lore: 'agentes de tratamento: o controlador e o operador', ref: 'LGPD, art. 5º, IX' },
  { id: 'controlador', slot: 'armadura', rar: 'comum', nome: 'Toga do Controlador', lore: 'controlador: pessoa natural ou jurídica, de direito público ou privado, a quem competem as decisões referentes ao tratamento de dados pessoais', ref: 'LGPD, art. 5º, VI' },
  { id: 'termino', slot: 'armadura', rar: 'comum', nome: 'Capuz do Término', lore: 'verificação de que a finalidade foi alcançada ou de que os dados deixaram de ser necessários ou pertinentes ao alcance da finalidade específica almejada', ref: 'LGPD, art. 15, I' },
  { id: 'sensivel', slot: 'armadura', rar: 'raro', nome: 'Peitoral do Dado Sensível', lore: 'dado pessoal sensível: dado pessoal sobre origem racial ou étnica, convicção religiosa, opinião política, filiação a sindicato ou a organização de caráter religioso, filosófico ou político', ref: 'LGPD, art. 5º, II' },
  { id: 'transferencia', slot: 'armadura', rar: 'raro', nome: 'Manto da Transferência Internacional', lore: 'transferência internacional de dados: transferência de dados pessoais para país estrangeiro ou organismo internacional do qual o país seja membro', ref: 'LGPD, art. 5º, XV' },
  { id: 'compartilhado', slot: 'armadura', rar: 'raro', nome: 'Cota do Uso Compartilhado', lore: 'uso compartilhado de dados: comunicação, difusão, transferência internacional, interconexão de dados pessoais ou tratamento compartilhado de bancos de dados pessoais', ref: 'LGPD, art. 5º, XVI' },
  { id: 'orgao-pesquisa', slot: 'armadura', rar: 'raro', nome: 'Jaleco do Órgão de Pesquisa', lore: 'órgão de pesquisa: órgão ou entidade da administração pública direta ou indireta ou pessoa jurídica de direito privado sem fins lucrativos legalmente constituída sob as leis brasileiras', ref: 'LGPD, art. 5º, XVIII' },
  { id: 'conservacao', slot: 'armadura', rar: 'raro', nome: 'Elmo da Conservação', lore: 'uso exclusivo do controlador, vedado seu acesso por terceiro, e desde que anonimizados os dados', ref: 'LGPD, art. 16, IV' },
  { id: 'intimidade', slot: 'armadura', rar: 'raro', nome: 'Véu da Intimidade', lore: 'o respeito à privacidade', ref: 'LGPD, art. 2º, I' },
  { id: 'dignidade', slot: 'armadura', rar: 'epico', nome: 'Couraça da Dignidade', lore: 'os direitos humanos, o livre desenvolvimento da personalidade, a dignidade e o exercício da cidadania pelas pessoas naturais', ref: 'LGPD, art. 2º, VII' },
  { id: 'liberdade', slot: 'armadura', rar: 'epico', nome: 'Armadura da Liberdade de Expressão', lore: 'a liberdade de expressão, de informação, de comunicação e de opinião', ref: 'LGPD, art. 2º, III' },
  { id: 'inovacao', slot: 'armadura', rar: 'epico', nome: 'Exoesqueleto da Inovação', lore: 'o desenvolvimento econômico e tecnológico e a inovação', ref: 'LGPD, art. 2º, V' },
  { id: 'consumidor', slot: 'armadura', rar: 'epico', nome: 'Broquel do Consumidor', lore: 'a livre iniciativa, a livre concorrência e a defesa do consumidor', ref: 'LGPD, art. 2º, VI' },
  { id: 'segredos', slot: 'armadura', rar: 'epico', nome: 'Cofre dos Segredos Comerciais', lore: 'observados os segredos comercial e industrial', ref: 'LGPD, art. 6º, VI' },
  { id: 'criancas-consent', slot: 'armadura', rar: 'epico', nome: 'Escudo dos Pais', lore: 'consentimento específico e em destaque dado por pelo menos um dos pais ou pelo responsável legal', ref: 'LGPD, art. 14, § 1º' },
  { id: 'fundamento-liberdade', slot: 'armadura', rar: 'lendario', nome: 'Égide dos Direitos Fundamentais', lore: 'com o objetivo de proteger os direitos fundamentais de liberdade e de privacidade e o livre desenvolvimento da personalidade da pessoa natural', ref: 'LGPD, art. 1º' },
  { id: 'interesse-nacional', slot: 'armadura', rar: 'lendario', nome: 'Muralha do Interesse Nacional', lore: 'As normas gerais contidas nesta Lei são de interesse nacional e devem ser observadas pela União, Estados, Distrito Federal e Municípios', ref: 'LGPD, art. 1º, parágrafo único' },
  { id: 'cnpd', slot: 'armadura', rar: 'lendario', nome: 'Armadura dos Vinte e Três', lore: 'O Conselho Nacional de Proteção de Dados Pessoais e da Privacidade será composto de 23 (vinte e três) representantes, titulares e suplentes', ref: 'LGPD, art. 58-A' },
  { id: 'sigilo', slot: 'armadura', rar: 'lendario', nome: 'Cofre do Segredo Empresarial', lore: 'zelar pela observância dos segredos comercial e industrial', ref: 'LGPD, art. 55-J, II' },
  { id: 'seguranca-publica', slot: 'armadura', rar: 'lendario', nome: 'Muralha da Segurança Pública', lore: 'segurança pública', ref: 'LGPD, art. 4º, III' },
  { id: 'defesa-nacional', slot: 'armadura', rar: 'lendario', nome: 'Fortaleza da Defesa Nacional', lore: 'defesa nacional', ref: 'LGPD, art. 4º, III' },
  { id: 'informacao-compartilhamento', slot: 'amuleto', rar: 'comum', nome: 'Pergaminho do Compartilhamento', lore: 'informação das entidades públicas e privadas com as quais o controlador realizou uso compartilhado de dados', ref: 'LGPD, art. 18, VII' },
  { id: 'negativa', slot: 'amuleto', rar: 'comum', nome: 'Medalhão da Negativa', lore: 'informação sobre a possibilidade de não fornecer consentimento e sobre as consequências da negativa', ref: 'LGPD, art. 18, VIII' },
  { id: 'forma-duracao', slot: 'amuleto', rar: 'comum', nome: 'Ampulheta da Duração', lore: 'forma e duração do tratamento, observados os segredos comercial e industrial', ref: 'LGPD, art. 9º, II' },
  { id: 'identificacao', slot: 'amuleto', rar: 'comum', nome: 'Crachá do Controlador', lore: 'identificação do controlador', ref: 'LGPD, art. 9º, III' },
  { id: 'contato', slot: 'amuleto', rar: 'comum', nome: 'Cartão de Contato', lore: 'informações de contato do controlador', ref: 'LGPD, art. 9º, IV' },
  { id: 'finalidade-especifica', slot: 'amuleto', rar: 'comum', nome: 'Bússola da Finalidade Específica', lore: 'finalidade específica do tratamento', ref: 'LGPD, art. 9º, I' },
  { id: 'anonimizado', slot: 'amuleto', rar: 'raro', nome: 'Máscara do Dado Anonimizado', lore: 'Os dados anonimizados não serão considerados dados pessoais para os fins desta Lei', ref: 'LGPD, art. 12' },
  { id: 'comportamental', slot: 'amuleto', rar: 'raro', nome: 'Espelho do Perfil Comportamental', lore: 'aqueles utilizados para formação do perfil comportamental de determinada pessoa natural, se identificada', ref: 'LGPD, art. 12, § 2º' },
  { id: 'publico-acesso', slot: 'amuleto', rar: 'raro', nome: 'Lanterna do Acesso Público', lore: 'O tratamento de dados pessoais cujo acesso é público deve considerar a finalidade, a boa-fé e o interesse público que justificaram sua disponibilização', ref: 'LGPD, art. 7º, § 3º' },
  { id: 'manifestamente', slot: 'amuleto', rar: 'raro', nome: 'Prisma da Publicidade Manifesta', lore: 'É dispensada a exigência do consentimento previsto no caput deste artigo para os dados tornados manifestamente públicos pelo titular', ref: 'LGPD, art. 7º, § 4º' },
  { id: 'formato-claro', slot: 'amuleto', rar: 'raro', nome: 'Lupa do Formato Claro', lore: 'em formato simplificado, imediatamente', ref: 'LGPD, art. 19, I' },
  { id: 'gratuidade', slot: 'amuleto', rar: 'raro', nome: 'Moeda da Gratuidade', lore: 'O titular dos dados pessoais tem direito a obter do controlador', ref: 'LGPD, art. 18' },
  { id: 'ouvidoria', slot: 'amuleto', rar: 'epico', nome: 'Corneta da Petição', lore: 'O titular dos dados pessoais tem o direito de peticionar em relação aos seus dados contra o controlador perante a autoridade nacional', ref: 'LGPD, art. 18, § 1º' },
  { id: 'explicacao', slot: 'amuleto', rar: 'epico', nome: 'Lente da Explicação', lore: 'informações claras e adequadas a respeito dos critérios e dos procedimentos utilizados para a decisão automatizada', ref: 'LGPD, art. 20, § 1º' },
  { id: 'auditoria', slot: 'amuleto', rar: 'epico', nome: 'Olho da Auditoria', lore: 'a autoridade nacional poderá realizar auditoria para verificação de aspectos discriminatórios em tratamento automatizado de dados pessoais', ref: 'LGPD, art. 20, § 2º' },
  { id: 'adequacao-pais', slot: 'amuleto', rar: 'epico', nome: 'Globo da Adequação', lore: 'para países ou organismos internacionais que proporcionem grau de proteção de dados pessoais adequado ao previsto nesta Lei', ref: 'LGPD, art. 33, I' },
  { id: 'clausulas', slot: 'amuleto', rar: 'epico', nome: 'Selo das Cláusulas-Padrão', lore: 'cláusulas-padrão contratuais', ref: 'LGPD, art. 33, II' },
  { id: 'normas-corporativas', slot: 'amuleto', rar: 'epico', nome: 'Sinete das Normas Corporativas', lore: 'normas corporativas globais', ref: 'LGPD, art. 33, II' },
  { id: 'cooperacao', slot: 'amuleto', rar: 'lendario', nome: 'Coroa da Cooperação Internacional', lore: 'quando a transferência for necessária para a cooperação jurídica internacional entre órgãos públicos de inteligência, de investigação e de persecução', ref: 'LGPD, art. 33, III' },
  { id: 'consulta-publica', slot: 'amuleto', rar: 'lendario', nome: 'Trombeta da Consulta Pública', lore: 'consulta e audiência públicas', ref: 'LGPD, art. 55-J, § 2º' },
  { id: 'proporcionalidade', slot: 'amuleto', rar: 'lendario', nome: 'Balança da Proporcionalidade', lore: 'proporcionalidade entre a gravidade da falta e a intensidade da sanção', ref: 'LGPD, art. 52, § 1º, XI' },
  { id: 'boa-fe', slot: 'amuleto', rar: 'lendario', nome: 'Pedra da Boa-Fé', lore: 'a boa-fé do infrator', ref: 'LGPD, art. 52, § 1º, II' },
  { id: 'cooperacao-infrator', slot: 'amuleto', rar: 'lendario', nome: 'Gema da Cooperação', lore: 'a cooperação do infrator', ref: 'LGPD, art. 52, § 1º, VII' },
  { id: 'pronta-adocao', slot: 'amuleto', rar: 'lendario', nome: 'Relíquia da Pronta Correção', lore: 'a pronta adoção de medidas corretivas', ref: 'LGPD, art. 52, § 1º, X' },
];
const IR = new Map(ITENS_RPG.map((x) => [x.id, x]));
const XP_REPETIDO = { comum: 20, raro: 40, epico: 80, lendario: 150 };
function efeitoTxt(it) { const v = EFEITO[it.slot][it.rar]; return it.slot === 'arma' ? '+' + v + '% de dano' : it.slot === 'armadura' ? '+' + pl(v, 'coração', 'corações') : '+' + v + '% de crítico'; }

function rpg() {
  const r = (S.perfil.rpg ||= {});
  r.inv ||= {};
  r.eq ||= {};
  return r;
}
function equipado(slot) { const id = rpg().eq[slot]; return id && rpg().inv[id] ? IR.get(id) : null; }
function bonusDano() { const a = equipado('arma'); return a ? EFEITO.arma[a.rar] : 0; }
function chanceCritico() { const a = equipado('amuleto'); return a ? EFEITO.amuleto[a.rar] : 0; }
function coracoesMax() { const a = equipado('armadura'); return CORACOES + (a ? EFEITO.armadura[a.rar] : 0); }
// Saque sem sorteio: recompensa ao acaso é o reforço de razão variável dos jogos de azar, e não cabe numa ferramenta
// de estudo. Cada prêmio entrega o próximo item que falta na coleção, do comum ao lendário, alternando os encaixes; o
// baú do dia começa pelo comum, a vitória sobre o chefão pelo épico. Com a coleção completa, o prêmio vira XP. O item
// novo vai para o inventário e é equipado se o encaixe estiver vazio ou ocupado por item de raridade menor.
const ORDEM_SAQUE = ITENS_RPG.map((x, i) => ({ x, k: ITENS_RPG.slice(0, i).filter((y) => y.slot === x.slot && y.rar === x.rar).length }))
  .sort((a, b) => RARIDADES[a.x.rar].ordem - RARIDADES[b.x.rar].ordem || a.k - b.k || Object.keys(ENCAIXES).indexOf(a.x.slot) - Object.keys(ENCAIXES).indexOf(b.x.slot))
  .map((o) => o.x);
function saque(desde) {
  const r = rpg(), min = RARIDADES[desde].ordem, falta = ORDEM_SAQUE.filter((x) => !r.inv[x.id]);
  const it = falta.find((x) => RARIDADES[x.rar].ordem >= min) || falta[0];
  if (!it) { const topo = ORDEM_SAQUE[ORDEM_SAQUE.length - 1]; ganharXP(XP_REPETIDO[desde]); return { it: topo, repetido: true, xp: XP_REPETIDO[desde] }; }
  r.inv[it.id] = hojeISO();
  const atual = equipado(it.slot);
  if (!atual || RARIDADES[atual.rar].ordem < RARIDADES[it.rar].ordem) r.eq[it.slot] = it.id;
  return { it, repetido: false };
}
// O baú segue o calendário até a prova: entrega item enquanto a coleção estiver atrás da reta que a completa no dia
// dela; adiantada, dá XP. Sem isso, um baú por dia esgotaria os 36 itens em pouco mais de um mês, e a reta final, onde
// o empurrão mais vale, ficaria sem prêmio.
function bauTemItem() {
  const ini = diaNum(S.perfil.criado || hojeISO()), fim = diaNum(dataProva()), hoje = HOJE();
  const alvo = fim > ini ? Math.ceil(ITENS_RPG.length * Math.min(1, (hoje - ini + 1) / (fim - ini + 1))) : ITENS_RPG.length;
  return Object.keys(rpg().inv).filter((id) => IR.has(id)).length < alvo;
}
function avisarSaque(origem, s) {
  avisar('◆', origem + ': ' + (s.repetido ? 'coleção completa' : s.it.nome), s.repetido ? 'virou +' + s.xp + ' XP' : RARIDADES[s.it.rar].nome + ' · ' + efeitoTxt(s.it));
}

function hashTxt(t) { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// As missões do dia são sorteadas uma vez (pela data) e ficam guardadas; a de pendência entra sempre que houver
// sessão para encaixar, e nunca saem duas de "responder N itens" no mesmo dia
// Artigos dos itens cuja última resposta foi erro: ler um deles é o passo que mais rende quando o erro foi "não sabia"
function artigosDeErros() {
  const set = new Set();
  for (const [id, r] of Object.entries(S.itens)) {
    if (r[0] !== 0 || !(r[3] > 0)) continue;
    const q = QI.get(id);
    if (q && q.art && LEIS[q.l]) set.add(chave(q.l, q.art));
  }
  return set;
}
function missoesHoje() {
  const h = hojeISO(), r = rpg(), m = (r.m ||= {});
  if (!m[h]) {
    const pool = MISSOES.filter((x) => !x.so || x.so());
    const ids = pool.some((x) => x.id === 'pend') ? ['pend'] : [];
    for (const x of pool.filter((y) => y.id !== 'pend').sort((a, b) => hashTxt(h + a.id) - hashTxt(h + b.id))) {
      if (ids.length >= 3) break;
      ids.push(x.id);
    }
    m[h] = { ids, ok: {} };
    const limite = isoDeNum(HOJE() - 14);
    for (const k of Object.keys(m)) if (k < limite) delete m[k];
  }
  // Missão de um dia guardado que deixou de existir sai da lista (senão o baú do dia nunca abriria)
  m[h].ids = m[h].ids.filter((id) => MI.has(id));
  return m[h];
}
function verificarRPG() {
  const d = diaLog(), mh = missoesHoje();
  let mudou = false;
  for (const id of mh.ids) {
    const x = MI.get(id);
    // Missão que deixou de ser possível no meio do dia (os erros já foram todos recuperados, o atraso saiu) conta como
    // cumprida: senão o baú do dia ficaria trancado por algo que a pessoa não tem mais como fazer
    if (!x || mh.ok[id] || (x.val(d) < valM(x.meta) && (x.vivo ? x.vivo(d) : !x.so || x.so()))) continue;
    mh.ok[id] = 1; mudou = true;
    ganharXP(x.xp);
    avisar('★', 'Missão cumprida', valM(x.txt) + ' · +' + x.xp + ' XP');
    tocar('combo');
  }
  if (!mh.bau && mh.ids.length && mh.ids.every((id) => mh.ok[id])) {
    mh.bau = 1; mudou = true;
    // O histórico de missões guarda só 14 dias; o total de baús fica num contador próprio
    rpg().baus = (rpg().baus || 0) + 1;
    ganharXP(BAU_XP);
    if (bauTemItem()) {
      const s = saque('comum');
      mh.item = s.it.id;
      avisarSaque('Baú do dia', s);
    } else {
      ganharXP(XP_REPETIDO.raro);
      mh.xp = XP_REPETIDO.raro;
      avisar('◆', 'Baú do dia: +' + (BAU_XP + XP_REPETIDO.raro) + ' XP', 'A coleção está adiantada para a data da prova; o próximo item vem num dos próximos baús.');
    }
    tocar('festa');
  }
  if (mudou) Store.salvar('perfil');
}
function semanaAtual() { return isoDeNum(HOJE() - ((diaSemana(hojeISO()) + 6) % 7)); }
function discChefe(bloco) { const b = BI.get(bloco); return (b && b.disciplina) || 'lgpd'; }
function nomeChefe(bloco) { return CHEFES[discChefe(bloco)] || 'O Chefão'; }
// Chefão da semana (de segunda a domingo): o bloco mais fraco entre os já praticados (5 ou mais itens respondidos),
// sem repetir o da semana anterior; quem ainda não praticou nada enfrenta o bloco mais fraco da prioridade 1.
// Chefão ainda vivo de uma escala anterior (15 golpes, 300 de vida) é convertido na mesma proporção.
function normalizarChefe(c) {
  // Chefões das primeiras versões tinham 15 de vida
  if (c && !c.vencido && (c.max || 15) < 100) { c.vida = Math.round((c.vida / (c.max || 15)) * CHEFE_VIDA); c.max = CHEFE_VIDA; }
  else if (c && !c.max) c.max = CHEFE_VIDA;
  // Chefão vivo da escala de 1.500: mesma proporção na escala atual
  else if (c && !c.vencido && c.max > CHEFE_VIDA) { c.vida = Math.round((c.vida / c.max) * CHEFE_VIDA); c.max = CHEFE_VIDA; }
  return c;
}
// Teto do dia: o golpe que passa dele conta inteiro, e o chefão recua até amanhã
function danoHoje(c) { return c.dia === hojeISO() ? c.danoDia || 0 : 0; }
function tetoDia() { return Math.ceil(CHEFE_VIDA / CHEFE_DIAS); }
function recuou(c) { return !c.vencido && danoHoje(c) >= tetoDia(); }
function chefeDaSemana() {
  const r = rpg(), sem = semanaAtual();
  if (!r.chefe || r.chefe.sem !== sem) {
    const anterior = r.chefe && r.chefe.bloco;
    const cand = BLOCOS.filter((b) => (POR_BLOCO.get(b.id) || []).length >= 20 && b.id !== anterior && !foraDoEdital(b.id)).map((b) => ({
      b, dom: dominioBloco(b.id) || 0, resp: POR_BLOCO.get(b.id).filter((q) => { const x = rec(q.id); return x && x[0] >= 0; }).length,
    }));
    const praticados = cand.filter((x) => x.resp >= 5);
    const alvo = (praticados.length ? praticados : cand.filter((x) => FOCO_EDITAL.includes(x.b.id))).sort((a, b) => a.dom - b.dom || FOCO_EDITAL.includes(b.b.id) - FOCO_EDITAL.includes(a.b.id))[0] || cand[0];
    // Chefão que surge no meio da semana vem com menos vida: com o teto diário, quem abre o painel só na quinta teria
    // quatro dias para tirar 1.500 e nunca venceria. A vida acompanha os dias que restam até domingo (até CHEFE_DIAS)
    const dias = Math.min(CHEFE_DIAS, 7 - ((diaSemana(hojeISO()) + 6) % 7)), vida = Math.round((CHEFE_VIDA * dias) / CHEFE_DIAS);
    r.chefe = { sem, bloco: alvo.b.id, vida, max: vida };
  }
  normalizarChefe(r.chefe);
  return r.chefe;
}
// Dano de um acerto: 10, 15 ou 20 pela dificuldade do item, mais o bônus da arma. É crítico (dano em dobro) quando o
// artigo do item já caiu em prova real ou, sem sorteio, a cada tantos golpes pelo amuleto (25% = um a cada 4).
function danoDe(q) {
  const base = 5 + 5 * Math.min(3, Math.max(1, q.d || 2)), ch = chanceCritico(), r = rpg();
  r.golpes = (r.golpes || 0) + 1;
  const crit = caiuEmProva(q) > 0 || (ch > 0 && r.golpes % Math.round(100 / ch) === 0);
  return { dano: Math.round(base * (1 + bonusDano() / 100)) * (crit ? 2 : 1), crit };
}
function golpeChefe(q) {
  const c = chefeDaSemana();
  if (c.vencido || q.b !== c.bloco || recuou(c)) return;
  const { dano, crit } = danoDe(q);
  c.vida = Math.max(0, c.vida - dano);
  if (c.dia !== hojeISO()) { c.dia = hojeISO(); c.danoDia = 0; }
  c.danoDia += dano;
  const d = diaLog();
  d.cg = (d.cg || 0) + 1;
  golpeRecente = { dano, crit, vida: c.vida, max: c.max, vencido: !c.vida, recuou: recuou(c) };
  if (c.vida) return;
  c.vencido = hojeISO();
  ganharXP(CHEFE_XP);
  rpg().trofeus = rpg().trofeus || [];
  rpg().trofeus.unshift({ sem: c.sem, bloco: c.bloco, data: hojeISO() });
  const s = saque('epico');
  c.item = s.it.id;
  golpeRecente.item = s;
  avisarSaque('Saque do chefão', s);
}

// Arena: o chefão em cima, com brasão, nome e barra de vida; embaixo, o herói com nível e corações. Na batalha, os
// corações valem; fora dela, a faixa aparece só quando o item é do bloco do chefão.
function hpBarra(vida, max, cls) { return '<div class="hp' + (cls ? ' ' + cls : '') + '" role="img" aria-label="Vida ' + vida + ' de ' + max + '"><i style="width:' + Math.round((vida / max) * 100) + '%"></i></div>'; }
function renderArena(q) {
  if (!sessao || sessao.modo === 'simulado' || UI.foco) return '';
  const c = chefeDaSemana(), g = sessao.revelado || sessao.flash ? sessao.golpe : null, bat = sessao.batalha;
  if (!bat && (c.vencido || recuou(c) || !q || q.b !== c.bloco) && !g) return '';
  const disc = discChefe(c.bloco);
  let h = '<div class="arena' + (bat ? '' : ' faixa') + '"><div class="arena-inimigo' + (g ? ' atingido' : '') + (c.vencido ? ' caido' : '') + '"><span class="brasao">' + brasao(disc) + '</span>' +
    '<div class="arena-info"><b>' + esc(nomeChefe(c.bloco)) + '</b>' + hpBarra(c.vencido ? 0 : c.vida, c.max) + '<span class="mono hp-num">HP ' + (c.vencido ? 0 : c.vida) + '/' + c.max + '</span></div>' +
    (g ? '<span class="dano' + (g.crit ? ' crit' : '') + '">' + (g.crit ? '<small>CRÍTICO</small>' : '') + '−' + g.dano + '</span>' : '') + '</div>' +
    (g && g.recuou ? '<p class="pequeno recuo-txt">O chefão recuou: hoje ele não aguenta mais golpes. Volta amanhã com ' + g.vida + ' de vida.</p>' : '');
  if (bat) {
    const perdeu = sessao.revelado && sessao.perdeuCoracao, curou = sessao.revelado && sessao.curou;
    h += '<div class="arena-heroi' + (perdeu ? ' ferido' : '') + '"><span class="mono">Nv ' + nivelDe(S.perfil.xp).n + '</span><span class="coracoes" aria-label="' + sessao.coracoes + ' de ' + sessao.coracoesMax + ' corações">' +
      Array.from({ length: sessao.coracoesMax }, (_, k) => coracao(k < sessao.coracoes, perdeu && k === sessao.coracoes ? 'quebra' : curou && k === sessao.coracoes - 1 ? 'volta' : '')).join('') + '</span>' +
      (sessao.combo >= 2 ? '<span class="mono serie">×' + sessao.combo + '</span>' : '') + '</div>';
  }
  return h + '</div>';
}
// Na batalha: erro custa um coração, três acertos seguidos devolvem um; sem corações, ou com o chefão no chão, a
// batalha acaba no próximo toque
function efeitoBatalha(ok) {
  sessao.perdeuCoracao = false; sessao.curou = false;
  if (!sessao.batalha) return;
  if (!ok) { sessao.coracoes = Math.max(0, sessao.coracoes - 1); sessao.perdeuCoracao = true; sessao.perdas = (sessao.perdas || 0) + 1; }
  else if (sessao.combo && sessao.combo % 3 === 0 && sessao.coracoes < sessao.coracoesMax) { sessao.coracoes++; sessao.curou = true; }
  if (sessao.golpe) { sessao.danoTotal = (sessao.danoTotal || 0) + sessao.golpe.dano; if (sessao.golpe.crit) sessao.criticos = (sessao.criticos || 0) + 1; }
  if (!sessao.coracoes) sessao.desfecho = 'derrota';
  else if (sessao.golpe && sessao.golpe.vencido) { sessao.desfecho = 'vitoria'; }
  else if (sessao.golpe && sessao.golpe.recuou) { sessao.desfecho = 'recuo'; }
}
// Encerra a batalha antes do fim da fila: o resultado considera só os itens respondidos
function encerrarBatalha() {
  sessao.ids = sessao.ids.filter((id) => sessao.resp[id]);
  finalizar();
}
function cartaoBatalha() {
  if (!sessao.batalha) return '';
  const c = chefeDaSemana(), fim = sessao.desfecho || (c.vencido ? 'vitoria' : recuou(c) ? 'recuo' : 'resiste');
  const titulo = { vitoria: 'Vitória', derrota: 'Derrota', recuo: 'O chefão recuou', resiste: 'O chefão resiste' }[fim];
  const s = fim === 'vitoria' && sessao.golpeFinal && sessao.golpeFinal.item;
  return '<div class="cartao batalha-fim ' + fim + '"><div class="bf-cab"><span class="brasao">' + brasao(discChefe(c.bloco)) + '</span><div><span class="rotulo">' + esc(nomeChefe(c.bloco)) + '</span><h2>' + titulo + '</h2></div></div>' +
    hpBarra(c.vencido ? 0 : c.vida, c.max) +
    (sessao.defesas ? '<p class="pequeno">' + pl(sessao.defesas, 'defesa', 'defesas') + ': em branco quando faltou certeza, sem perder coração. Na prova, é ponto que não se perde.</p>' : '') +
    '<div class="placar"><div><b>' + (sessao.danoTotal || 0) + '</b><span>dano</span></div><div><b>' + (sessao.criticos || 0) + '</b><span>críticos</span></div><div><b>' + sessao.comboMax + '</b><span>maior série</span></div><div><b>' + (c.vencido ? 0 : c.vida) + '</b><span>HP restante</span></div></div>' +
    (s ? cartaoItem(s.it, s.repetido ? 'Coleção completa: virou +' + s.xp + ' XP' : 'Novo no inventário') : '') +
    (fim === 'derrota' ? '<p class="pequeno mudo">Sem corações, a batalha acabou. O dano causado fica: o chefão continua com ' + c.vida + ' de vida até domingo.</p>' : '') +
    (fim === 'recuo' ? '<p class="pequeno mudo">Ele aguenta no máximo ' + tetoDia() + ' de dano por dia e hoje já levou ' + danoHoje(c) + '. Volta amanhã com ' + c.vida + ' de vida; derrubá-lo pede estudo em cinco dias da semana.</p>' : '') +
    (fim !== 'vitoria' && !c.vencido && !recuou(c) ? '<div class="linha-btns"><button class="btn primario" data-acao="enfrentar-chefe">Batalhar de novo</button></div>' : '') + '</div>';
}
function cartaoItem(it, nota) {
  return '<div class="item-rpg r-' + it.rar + '"><div class="ir-cab"><b>' + esc(it.nome) + '</b><span class="mono pequeno">' + RARIDADES[it.rar].nome + ' · ' + ENCAIXES[it.slot] + '</span></div>' +
    '<span class="ir-efeito">' + esc(efeitoTxt(it)) + '</span><q>' + esc(it.lore) + '</q><span class="pequeno mudo">' + esc(it.ref) + (nota ? ' · ' + esc(nota) : '') + '</span></div>';
}

// Card da Jornada no painel: herói, chefão e missões do dia
function cartaoJornada() {
  const d = S.perfil.dias[hojeISO()] || {}, mh = missoesHoje(), c = chefeDaSemana(), nv = nivelDe(S.perfil.xp);
  const feitas = mh.ids.filter((id) => mh.ok[id]).length;
  const missoes = mh.ids.map((id) => {
    const x = MI.get(id);
    if (!x) return '';
    const v = x.val(d), ok = !!mh.ok[id], meta = valM(x.meta), f = ok ? 1 : x.fr ? x.fr(d) : Math.min(1, v / meta);
    return '<div class="missao' + (ok ? ' ok' : '') + '"><span class="m-ic" aria-hidden="true">' + (ok ? '✓' : '★') + '</span><div class="m-txt"><b>' + esc(valM(x.txt)) + '</b>' + barra(f, 'ouro') + '</div>' +
      '<span class="mono pequeno">' + (ok ? '+' + x.xp + ' XP' : x.fr ? (d.r || 0) + '/20' : Math.min(v, meta) + '/' + meta) + '</span></div>';
  }).join('');
  const eq = Object.keys(ENCAIXES).map(equipado).filter(Boolean);
  const slots = eq.length ? eq.map((it) => '<span class="slot r-' + it.rar + '" title="' + esc(it.nome + ' · ' + efeitoTxt(it)) + '">' + esc(it.nome) + '</span>').join('') : '<span class="pequeno mudo">Sem equipamento</span>';
  const heroi = '<button class="heroi-rpg" data-acao="mais" data-sub="personagem"><span class="insignia">' + nv.n + '</span><span class="h-info"><b>' + esc(nv.nome) + '</b>' + barra((S.perfil.xp - nv.base) / (nv.prox - nv.base), 'ouro') +
    '<span class="mono pequeno">' + fmtNum(S.perfil.xp) + ' / ' + fmtNum(nv.prox) + ' XP · ' + coracoesMax() + ' ♥ · +' + bonusDano() + '% dano · ' + chanceCritico() + '% crítico</span></span><span class="slots">' + slots + '</span></button>';
  const chefe = '<div class="chefe' + (c.vencido ? ' vencido' : '') + '"><span class="brasao">' + brasao(discChefe(c.bloco)) + '</span><div class="chefe-info"><div class="chefe-cab"><b>' + esc(nomeChefe(c.bloco)) + '</b><span class="mono pequeno">' + (c.vencido ? 'derrotado' : 'HP ' + c.vida + '/' + c.max) + '</span></div>' +
    '<span class="pequeno mudo">' + esc(nomeBloco(c.bloco)) + (recuou(c) ? ' · recuou, volta amanhã' : !c.vencido ? ' · aguenta ' + tetoDia() + ' de dano por dia' : '') + '</span>' + hpBarra(c.vencido ? 0 : c.vida, c.max) + '</div>' +
    (c.vencido || recuou(c) ? '' : '<button class="btn pequeno primario" data-acao="enfrentar-chefe">' + esc(rotuloPausa('chefe:' + c.sem, 'Batalhar')) + '</button>') + '</div>';
  const bau = mh.bau && mh.item && IR.get(mh.item) ? '<p class="pequeno">Baú aberto: <b class="r-txt-' + IR.get(mh.item).rar + '">' + esc(IR.get(mh.item).nome) + '</b></p>'
    : mh.bau ? '<p class="pequeno">Baú aberto: <b>+' + (BAU_XP + (mh.xp || 0)) + ' XP</b> (a coleção está adiantada para a data da prova)</p>'
    : '<p class="pequeno mudo">Três missões abrem o baú do dia: ele traz o próximo item da coleção, do comum ao lendário, sem sorteio e no ritmo que a completa até a prova. O chefão vencido traz o próximo épico ou lendário.</p>';
  // Recolhida por padrão (a tela Hoje começa pelo roteiro): o resumo mostra nível, missões e a vida do chefão
  return '<div class="cartao jornada"><details data-det="jornada"' + (UI.det.jornada ? ' open' : '') + '><summary class="jornada-resumo"><b>Jornada</b><span class="pequeno mudo">nível ' + nv.n + ' · missões ' + feitas + ' de ' + mh.ids.length + ' · ' +
    (c.vencido ? 'chefão vencido' : c.vida >= c.max ? 'chefão ainda sem golpe' : 'chefão com ' + Math.round((c.vida / c.max) * 100) + '% da vida' + (recuou(c) ? ', volta amanhã' : '')) + '</span></summary>' +
    heroi + chefe + '<div class="missoes">' + missoes + '</div>' + bau + '</details></div>';
}
// Ficha do personagem (Mais → Personagem): atributos medidos pelo domínio real, equipamento e inventário
function dominioDisciplina(disc) {
  let s = 0, n = 0;
  for (const b of BLOCOS) if (b.disciplina === disc) { const qs = POR_BLOCO.get(b.id) || []; if (!qs.length) continue; s += (dominioBloco(b.id) || 0) * qs.length; n += qs.length; }
  return n ? s / n : 0;
}
function renderPersonagem() {
  const nv = nivelDe(S.perfil.xp), r = rpg();
  let h = '<div class="cartao"><div class="ficha-cab"><span class="insignia grande">' + nv.n + '</span><div><span class="rotulo">Nível ' + nv.n + '</span><h2>' + esc(nv.nome) + '</h2>' +
    barra((S.perfil.xp - nv.base) / (nv.prox - nv.base), 'ouro') + '<span class="mono pequeno mudo">' + fmtNum(S.perfil.xp) + ' / ' + fmtNum(nv.prox) + ' XP</span></div></div>' +
    '<div class="placar"><div><b>' + coracoesMax() + '</b><span>corações</span></div><div><b>+' + bonusDano() + '%</b><span>dano</span></div><div><b>' + chanceCritico() + '%</b><span>crítico</span></div><div><b>' + ((r.trofeus || []).length) + '</b><span>chefões</span></div></div></div>';
  // Pontos de 1 a 20 pela raiz do domínio: o começo rende pontos visíveis, e o 20 exige dominar o banco inteiro
  h += '<div class="cartao"><div class="secao-cab"><h2>Atributos</h2><span class="pequeno mudo">de 1 a 20, pelo domínio real</span></div><div class="atributos">' +
    DISC.map((d) => { const v = dominioDisciplina(d.id), pts = 1 + Math.round(19 * Math.sqrt(v)); return '<div class="atributo"><span class="brasao mini">' + brasao(d.id) + '</span><span class="at-nome">' + esc(d.nome) + ' <span class="pequeno mudo">' + Math.round(v * 100) + '%</span></span><b class="mono">' + pts + '</b>' + barra(pts / 20) + '</div>'; }).join('') + '</div></div>';
  h += '<div class="cartao"><div class="secao-cab"><h2>Equipamento</h2></div><div class="equip">' + Object.keys(ENCAIXES).map((s) => { const it = equipado(s); return it ? cartaoItem(it, 'equipado') : '<div class="item-rpg vazio"><b>' + ENCAIXES[s] + '</b><span class="pequeno mudo">Vazio. Baús e chefões dão itens.</span></div>'; }).join('') + '</div></div>';
  const inv = ITENS_RPG.filter((x) => r.inv[x.id]);
  h += '<div class="cartao"><div class="secao-cab"><h2>Inventário</h2><span class="mono pequeno mudo">' + inv.length + '/' + ITENS_RPG.length + '</span></div>' +
    (inv.length ? '<div class="inventario">' + inv.map((it) => '<div class="inv-linha r-' + it.rar + '"><div><b>' + esc(it.nome) + '</b><span class="pequeno mudo">' + RARIDADES[it.rar].nome + ' · ' + ENCAIXES[it.slot] + ' · ' + esc(efeitoTxt(it)) + '</span></div>' +
      (r.eq[it.slot] === it.id ? '<span class="pequeno mudo">equipado</span>' : '<button class="btn pequeno" data-acao="equipar" data-item="' + it.id + '">Equipar</button>') + '</div>').join('') + '</div>'
      : '<p class="pequeno mudo">Vazio. Cumpra as três missões do dia para abrir o baú, ou derrote o chefão da semana.</p>') +
    '<p class="pequeno mudo">Faltam ' + (ITENS_RPG.length - inv.length) + ' para completar a coleção. Cada item traz o texto da LGPD que lhe dá nome.</p></div>';
  return h + cartaoTrofeus();
}
function cartaoTrofeus() {
  // Bloco que saiu do edital some da lista (o registro continua no perfil)
  const t = ((S.perfil.rpg && S.perfil.rpg.trofeus) || []).filter((x) => BI.get(x.bloco));
  return '<div class="cartao"><div class="secao-cab"><h2>Chefões derrotados</h2><span class="mono pequeno mudo">' + t.length + '</span></div>' +
    (t.length ? '<div class="trofeus">' + t.slice(0, 30).map((x) => '<div class="trofeu"><span aria-hidden="true">♛</span><div><b>' + esc(nomeChefe(x.bloco)) + '</b><span class="pequeno">' + esc(nomeBloco(x.bloco)) + '</span><span class="pequeno mudo">semana de ' + esc(fmtData(x.sem, { day: '2-digit', month: '2-digit' })) + ' · derrotado em ' + esc(fmtData(x.data, { day: '2-digit', month: '2-digit' })) + '</span></div></div>').join('') + '</div>'
      : '<p class="pequeno mudo">Nenhum ainda. O chefão da semana está no painel, no card Jornada.</p>') + '</div>';
}
// Prontidão no topo da tela Hoje, acima de qualquer XP: é o número que diz se a prova está perto
function linhaProntidao() {
  const pr = prontidao(), n = pr.real.n;
  const txt = pr.nota != null && pr.cobre >= 0.5
    ? '<span class="pront-tit">Prontidão</span> <span class="pront-num"><b>' + Math.round(pr.nota) + '</b> de ' + PONTOS_PROVA + ' pontos</span> <span class="pront-faixa">' + (pr.faixa ? 'Provavelmente entre ' + pr.faixa[0] + ' e ' + pr.faixa[1] + '. ' : '') + pct(pr.real.c, n || 1) + '% de acerto nos ' + pl(n, 'item real', 'itens reais') +
      (pr.semReais + pr.semDados ? '; ' + pl(pr.semReais + pr.semDados, 'disciplina ainda sem medida própria', 'disciplinas ainda sem medida própria') : '') + '.</span>' +
      (frasePior(pr) ? '<span class="pront-pior">' + esc(frasePior(pr)) + '.</span>' : '')
    : '<span class="pront-tit">Prontidão</span> ' + (n ? pct(pr.real.c, n) + '% nos ' + pl(n, 'item real respondido', 'itens reais respondidos') + '; a' : 'A') + ' estimativa fica confiável perto de 100 itens reais (o simulado da semana ajuda)';
  return '<p class="pront-topo">' + txt + ' <button class="linkish pequeno" data-acao="mais" data-sub="progresso">Ver o progresso</button></p>';
}
// Estratégia de prova e reta final. Nas RETA_FINAL_DIAS antes da data da prova (dataProva: a do edital, a do plano
// encaixado ou a estimada), o cartão entra sozinho em Hoje, logo abaixo do destaque; antes disso, só como prévia, pelo
// botão do cartão do edital (UI.tapering, que não é guardado: some ao recarregar)
const RETA_FINAL_DIAS = 21, MIN_PROVA = 270;
function cartaoEstrategiaProva(faltaPr) {
  const auto = faltaPr >= 0 && faltaPr <= RETA_FINAL_DIAS;
  if (!auto && !UI.tapering) return '';
  let dc = 0, de = 0;
  for (const r of Object.values(S.itens)) { dc += r[5] || 0; de += r[6] || 0; }
  const folga = MIN_PROVA - minutosProva(), taxa = pct(dc, dc + de);
  const chute = dc + de >= 5
    ? 'Nos itens em que marcou dúvida, você acerta ' + taxa + '% (' + dc + ' de ' + (dc + de) + '): ' + (taxa > 50 ? 'entre duas leituras possíveis, arriscar tende a somar; sem base nenhuma, branco.' : 'na dúvida, deixe em branco.')
    : 'Marque “Estou em dúvida” nos treinos: com 5 marcações dá para saber se o seu chute compensa.';
  const n = contagemCausas(), top = CAUSAS_ERRO.map((c) => Object.assign({ n: n[c.id] || 0 }, c)).sort((a, b) => b.n - a.n)[0];
  const quando = faltaPr > 1 ? 'faltam ' + faltaPr + ' dias' : faltaPr === 1 ? 'falta 1 dia' : 'é hoje';
  return '<div class="cartao estrategia-box"><div class="secao-cab"><h2>Estratégia de prova</h2>' +
    (auto ? '<span class="mono pequeno mudo">Reta final · ' + quando + '</span>' : '<span class="previa">Prévia</span>') + '</div>' +
    '<p class="pequeno">' + (auto ? 'Reta final: precisão, não volume. Nada de matéria nova; revise a lista curta, os erros recentes e os artigos que mais caem, e durma no horário de sempre.' : 'Prévia do cartão que entra sozinho em Hoje nas ' + (RETA_FINAL_DIAS / 7) + ' últimas semanas antes da prova (' + esc(fmtData(dataProva(), { day: '2-digit', month: '2-digit', year: 'numeric' })) + ').') + '</p>' +
    '<ol class="pequeno">' +
    '<li><b>' + TOTAL_PROVA + ' itens de certo ou errado em 4h30.</b> No ritmo de treino, os ' + TOTAL_PROVA + ' levam ' + duracaoProva() + (folga > 0 ? '; sobram cerca de ' + folga + ' min para voltar aos itens marcados e passar a limpo a folha de respostas.' : '.') + '</li>' +
    '<li><b>Básicas primeiro.</b> Feche os conhecimentos básicos com a cabeça fresca e garanta o mínimo dessa parte; depois as específicas, na ordem do caderno.</li>' +
    '<li><b>Uma errada anula uma certa.</b> ' + esc(chute) + '</li>' +
    (top.n ? '<li><b>Seu erro mais comum: ' + esc(top.rot.toLowerCase()) + '.</b> Na prova, ' + esc(top.remedio) + '</li>' : '') +
    '<li><b>Pausa curta a cada 40 itens:</b> um minuto olhando longe, para a leitura não cair no fim.</li></ol>' +
    (auto ? '' : '<div class="linha-btns"><button class="btn pequeno" data-acao="toggle-tapering">Fechar a prévia</button></div>') + '</div>';
}
/* ---------- Fila do dia: o que vem agora ---------- */
// Uma decisão só para o botão "Estudar agora" de Hoje e para o "Seguir" do fim de cada etapa (sessão, cards, leitura),
// para o estudo andar sem a pessoa conferir o que falta: a dose (à noite, a mínima); as questões do tema do dia; a
// leitura de um artigo crônico; os outros passos do roteiro; uma revisão extra se ainda houver vencidas; e nada (dia completo). É o
// destaque do painel irmão ("Agora no seu roteiro": o passo atual com o botão dele, PASSO n DE m), com a dose e o ponto
// na frente. opts.pular: ações de passos a dar por feitos (a leitura que acabou de terminar, antes de ser contada)
const LEITURA_ACOES = ['st-lei', 'ler-dia', 'ir'], AULA_ACOES = ['st-aula', 'aula-folha'];
function tituloCurto(t) { return t.replace(/^\d+\.\s*/, '').replace(/\s*\(~[^)]*\)/, ''); }
function proximaAtividade(opts) {
  const pular = (opts && opts.pular) || [];
  if (diaDaProva()) return null;
  const hora = new Date().getHours(), d = S.perfil.dias[hojeISO()] || {};
  if (!doseFeita()) {
    const pDose = pausaDe(chaveDose()), pMin = pausaDe(chaveDoseMin());
    const p1 = pausaDe('dose1:' + hojeISO()), st = temaDaDose(), et = etapaDose(st), m = mistura(), tit = hora < 12 ? 'Dose da manhã' : 'Dose de hoje';
    const meio = st && (et === 'aula' || et === 'aula1') ? aulaNoMeio(st) : null;
    const come = et === 'aula' || et === '2' || (et === 'aula1' && pular.includes('aula-folha')), resta = DOSE_N - (S.perfil.feitos['dose1:' + hojeISO()] ? m.pre : 0), base = { id: 'dose', acao: 'dose', kicker: 'O essencial de hoje' };
    if (hora < HORA_NOITE || pDose || p1 || come) {
      if (pDose || p1) return Object.assign(base, { titulo: tit, min: 20, sub: 'Continuar · ' + resumoPausa(pDose || p1) });
      if (meio && !pular.includes('aula-folha')) return Object.assign(base, { titulo: 'Continuar a aula', min: et === 'aula1' ? 20 : 6, sub: st.nome + ': você parou na parte ' + meio.k + ' de ' + meio.n }, et === 'aula' ? { acao: 'aula-folha', dados: { st: st.id, marca: '1' } } : {});
      if (et === 'aula1' && !come) return Object.assign(base, { titulo: 'Começar pela aula', min: 20, sub: st.nome + ': a aula e, depois, ' + DOSE_N + ' questões' });
      if (et === '1') return Object.assign(base, { titulo: tit, min: 20, sub: st.nome + ': ' + m.pre + ' questões de aquecimento, a aula e mais ' + (DOSE_N - m.pre) });
      if (et === 'aula' && !pular.includes('aula-folha')) return Object.assign(base, { titulo: 'Aula da dose', min: 6, sub: st.nome, acao: 'aula-folha', dados: { st: st.id, marca: '1' } });
      if (come) return Object.assign(base, { titulo: resta < DOSE_N ? 'Fechar a dose' : 'Questões da dose', min: minItens(resta), sub: 'O mesmo tema, português e revisão: ' + resta + ' questões', acao: 'dose-fixar' });
      return Object.assign(base, { titulo: tit, min: 20, sub: DOSE_N + ' questões de várias matérias, com português e revisão' });
    }
    // À noite, cinco itens bastam; num dia que já rendeu (o simulado do sábado), nem isso: a dose fica como opção
    if (pMin || (d.r || 0) < DOSE_N) return { id: 'dose-min', titulo: 'Dose mínima', sub: pMin ? 'Continuar · ' + resumoPausa(pMin) : 'Três novas e duas que você errou', min: 5, acao: 'dose-minima', kicker: 'Noite · cinco itens bastam' };
  }
  // Cinco cards logo depois da dose (24/12/2026): o passo de 20, no fim do roteiro, ficou três dias sem um card sequer,
  // com 95 vencidos. Um card visto hoje já libera a fila; os outros seguem no passo do roteiro
  const nCards = doseFeita() && !d.k && !pular.includes('cards-rapidos') ? Math.min(CARDS_RAPIDOS, cardsVencidos(null, true).length) : 0;
  if (nCards) return { id: 'cards', titulo: pl(nCards, 'card vencido', 'cards vencidos'), sub: 'Prazos, números e texto literal, dos mais atrasados', min: 1, acao: 'cards-rapidos', kicker: 'Um minuto de memória' };
  const rt = roteiroHoje(), i = rt.passos.findIndex((x) => !x.feito && x.go && !pular.includes(x.go.acao));
  // O artigo crônico (item errado 3 vezes ou mais) que espera leitura: dois minutos, um por dia e só depois das
  // questões do tema. Antes vinham todos em fila, antes da matéria nova
  const temaFeito = !rt.passos.length || rt.passos[0].feito, lidoHoje = !!S.perfil.feitos['cronico:' + hojeISO()];
  const p = !temaFeito || lidoHoje ? null : [...pontos().values()].filter((x) => x.estado === 'ler' && x.cron > 0 && !x.k.startsWith('tm:') && ARTI.get(x.k)).sort((a, b) => b.cron - a.cron || errosRecentes(b) - errosRecentes(a) || b.erroT - a.erroT)[0];
  if (p) return { id: 'ponto', titulo: 'Ler o ' + p.titulo.charAt(0).toLowerCase() + p.titulo.slice(1), sub: 'Padrão detectado: ' + resumoPonto(p), min: 2, acao: 'ponto-ler', dados: { k: p.k }, kicker: 'Erro que se repete' };
  if (i >= 0) {
    const x = rt.passos[i], g = x.go, h = hojeISO();
    // Sessão do passo guardada no meio: o botão continua de onde parou, e o destaque diz quanto falta
    const kp = g.acao === 'iniciar-dia' ? g.dados.dia : g.acao === 'intercaladas' ? 'i:' + h : g.acao === 'recuperar' ? 'rec:' + h : g.acao === 'iniciar-revisao' ? 'rev' : null, pp = kp && pausaDe(kp);
    return { id: 'passo', titulo: tituloCurto(x.titulo), sub: pp ? 'Continuar · ' + resumoPausa(pp) : /Simulado do dia/.test(x.titulo) ? x.sub : '', min: x.min, acao: g.acao, dados: g.dados, kicker: x.semNumero ? 'Do atraso do plano' : 'Passo ' + (i + 1) + ' de ' + rt.passos.length };
  }
  // Roteiro feito e ainda há vencidas: uma sessão extra de revisão, uma vez (depois, o resto volta amanhã)
  const venc = listaVencida().length;
  if (venc && (d.rv || 0) + (d.m || 0) < 2 * revSessao()) return { id: 'revisao', titulo: 'Revisão extra', sub: pl(venc, 'questão vencida', 'questões vencidas') + ' na lista curta', min: minItens(Math.min(venc, revSessao())), acao: 'iniciar-revisao', kicker: 'Se sobrar energia' };
  return null;
}
function dadosAttr(dados) { return Object.entries(dados || {}).map(([k, v]) => ' data-' + k + '="' + esc(String(v)) + '"').join(''); }
// "Seguir" do fim de cada etapa: inicia a próxima da fila direto (a sessão ou a folha aberta fecham antes); sem próxima,
// nada (quem chama mostra "Dia completo"). lido: o rótulo "Li, seguir"; arts: os artigos que o toque marca como lidos
function botaoSeguir(opts) {
  const o = opts || {}, at = proximaAtividade(o);
  if (!at) return '';
  return '<button class="btn primario seguir" data-acao="' + (o.arts ? 'li-seguir' : 'seguir') + '"' + (o.arts ? ' data-arts="' + esc(o.arts.join(',')) + '"' : '') + (o.pular ? ' data-pular="' + esc(o.pular.join(',')) + '"' : '') + '>' +
    (o.lido ? 'Li, seguir' : 'Seguir') + ': ' + esc(at.titulo) + ' · ~' + at.min + ' min</button>';
}
// Fim de etapa: "Seguir" como ação principal e "Parar por hoje" ao lado, sem culpa (o que ficou continua na fila e nas
// sessões guardadas); sem próxima, o dia completo
function fimDeEtapa(opts, parar, extra) {
  const seg = botaoSeguir(opts);
  return seg ? '<div class="linha-btns fim-etapa">' + seg + (extra || '') + parar + '</div>'
    : '<p class="dia-completo-nota"><b>Dia completo.</b> Descanse: amanhã o plano continua daqui.</p><div class="linha-btns fim-etapa">' + parar.replace('class="btn"', 'class="btn primario"').replace('Parar por hoje', 'Concluir') + (extra || '') + '</div>';
}
// Toque em "Seguir": marca a leitura (li-seguir), fecha a camada aberta sem mexer no histórico e abre a próxima direto
async function seguirFluxo(alvo) {
  const arts = (alvo.dataset.arts || '').split(',').filter((k) => ARTI.get(k)), pular = (alvo.dataset.pular || '').split(',').filter(Boolean);
  for (const k of arts) marcarLido(k);
  if (arts.length) Store.salvar('perfil');
  const at = proximaAtividade({ pular });
  const f = document.getElementById('folha');
  if (!f.hidden) { f.hidden = true; f.innerHTML = ''; UI.folhaAula = null; }
  if (sessao) fecharSessao(true, true);
  if (!at) { if (UI.vista !== 'hoje') ir('hoje'); else renderTudo(); }
  else { const b = document.createElement('button'); b.dataset.acao = at.acao; Object.assign(b.dataset, at.dados || {}); await executar(at.acao, b); }
  trancarFundo(); sincronizarHistorico();
}
// Roteiro completo de hoje: sai da tela e abre numa folha por cima (botão "Ver roteiro" no destaque). Só o próximo passo
// traz a explicação aberta; nos outros ela fica recolhida em "detalhes". Um só botão em destaque, o do passo atual: cada
// passo destacava o seu quando o anterior estava feito, e a tela chegava a ter quatro botões cheios, sem dizer por onde
// começar
// Título do passo na folha: o número já está no círculo e o tempo vai numa linha própria
function tituloPasso(t) { return String(t).replace(/^\d+\.\s*/, '').replace(/\s*\(~\d+ min\)$/, ''); }
function htmlRoteiroHoje() {
  const h = hojeISO(), rt = roteiroHoje(), feitos = rt.passos.filter((p) => p.feito).length;
  // Dia curto: num dia apertado, 20 min (revisão vencida e 10 itens do tema) para o dia não zerar
  const curtoFeito = !!S.perfil.feitos['curto:' + h], diaHoje = S.perfil.dias[h] || {};
  const curto = feitos === rt.passos.length ? ''
    : curtoFeito ? '<p class="dia-curto pequeno"><b>Dia curto feito:</b> o dia contou. Se sobrar tempo, siga o roteiro; o que ficar para trás vai para o Atraso do plano.</p>'
    : (diaHoje.r || 0) < 20 ? '<p class="dia-curto pequeno">Sem tempo hoje? <button class="linkish" data-acao="dia-curto">Dia curto (até 20 min)</button>: até 10 revisões vencidas e 10 itens do tema, para o dia não zerar.</p>' : '';
  const atual = rt.passos.find((p) => !p.feito);
  const sóAtual = (p) => (p === atual ? p.botoes : p.botoes.replace(/ primario(?=")/g, ''));
  let html = '<div class="roteiro">';
  rt.passos.forEach((p) => {
    html += '<div class="passo' + (p.feito ? ' feito' : '') + (p === atual ? ' atual' : '') + '"><div class="marca-passo">' + (p.feito ? '✓' : (/^(\d+)\./.exec(p.titulo) || [, '•'])[1]) + '</div><div class="corpo-passo"><b>' + esc(tituloPasso(p.titulo)) + '</b>' + (p.sub && !p.feito && p !== atual ? '<span class="passo-sub">' + esc(p.sub) + '</span>' : '') + (p.min && !p.feito ? '<span class="passo-min">~' + p.min + ' min</span>' : '') + (p.feito || !p.texto ? '' : p === atual ? '<p>' + esc(p.texto) + '</p>' : '<details class="passo-mais"><summary>O que é</summary><p>' + esc(p.texto) + '</p></details>') + '<div class="linha-btns">' + sóAtual(p) + (p.extra || '') + '</div></div></div>';
  });
  html += '</div><p class="pequeno mudo">' + (stDoDia(rt.dia) ? 'Matéria nova primeiro: questões, lei e aula do mesmo tema; depois a revisão do que venceu, repartida pelo peso da prova, e as intercaladas.' : 'A ordem é o método: primeiro as questões do dia, depois a lei, e então a revisão do que venceu, repartida pelo peso da prova.') + ' <button class="linkish" data-acao="mais" data-sub="metodo">Entenda o método</button></p>';
  return '<div class="folha-cab"><div><span class="rotulo">Hoje · ' + feitos + ' de ' + rt.passos.length + '</span><h2>Roteiro de hoje</h2></div><button class="btn pequeno" data-acao="fechar-folha">Fechar</button></div>' +
    '<div class="roteiro-folha" data-roteiro="1">' + (doseFeita() && !dosePeloPlano() ? '<p class="pequeno mudo nota-dose">A dose já feita não entra nesta conta: os passos são do plano do dia, à parte da dose.</p>' : '') + curto + html + '</div>';
}
function abrirRoteiroHoje() { abrirFolha(htmlRoteiroHoje(), 'Roteiro de hoje'); }
// A folha do roteiro acompanha o estado: se algo muda com ela aberta, ela é redesenhada no lugar
function atualizarFolhaRoteiro() {
  const f = document.getElementById('folha'), r = f && !f.hidden && f.querySelector('[data-roteiro]');
  if (!r) return;
  const topo = f.scrollTop;
  f.querySelector('.folha-painel').innerHTML = htmlRoteiroHoje();
  f.scrollTop = topo;
}
// Saudação pela hora, a mesma divisão da tonalidade do fundo (aplicarAtmosfera)
function saudacao() { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'; }
// Maior retorno agora (12/2026): a disciplina que mais tira pontos da prontidão, com um toque que abre questões dela.
// Sem número de ganho: a estimativa por disciplina é larga demais para prometer pontos
function maiorRetorno() {
  const pr = prontidao(), l = pr.pior;
  if (!l || !PONTOS_DISC[l.d]) return null;
  return { d: l.d, nome: nomeFoco(l.d), motivo: pr.nota == null ? 'a de maior peso na prova' : l.p == null || l.conf < 1 ? 'pesa muito e foi pouco vista' : 'é a que mais tira pontos da sua estimativa' };
}
// Depois da dose (12/2026): "dose feita" parecia "dia acabado", e o Explorar mostrava um mundo de coisas. Um bloco curto
// diz o que ainda vale, em até dois toques: a matéria que mais tira pontos e a lista curta vencida (o que o botão
// principal já não for abrir), com o que resta do roteiro numa linha
function blocoMais15(at) {
  const opc = [], mr = maiorRetorno(), venc = listaVencida().length;
  if (mr && at.acao !== 'treinar-disciplina') opc.push('<button class="opcao15" data-acao="treinar-disciplina" data-d="' + esc(mr.d) + '"><b>' + esc(mr.nome) + '</b><span>' + esc(mr.motivo) + ' · 20 itens</span></button>');
  if (venc && at.acao !== 'iniciar-revisao') opc.push('<button class="opcao15" data-acao="iniciar-revisao"><b>Lista curta</b><span>' + pl(venc, 'questão vencida', 'questões vencidas') + ' · ' + Math.min(venc, revSessao()) + ' por vez</span></button>');
  if (!opc.length) return '';
  return '<div class="mais15"><span class="rotulo">Se tiver mais 15 min</span>' + opc.join('') + '</div>';
}
// Constância da semana no destaque (ciclo 3, 12/2026): os dados de uso mostram 20 min em 7 dias e um dia só com 10 min
// ou mais. O que pesa agora é estudar todo dia um pouco, e o destaque mostra isso: sete pontos, de segunda a domingo,
// cheios nos dias com 10 min ou 10 itens. É só a medida, sem prêmio nem placar
function semanaHero() {
  const ini = diaNum(semanaAtual()), h = HOJE(), letras = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  let feitos = 0;
  const pts = letras.map((l, i) => {
    const n = ini + i, d = S.perfil.dias[isoDeNum(n)], ok = !!d && (segundosEstudo(d) >= 600 || (d.r || 0) >= 10);
    if (ok) feitos++;
    return '<span class="sp' + (ok ? ' ok' : '') + (n === h ? ' hoje' : '') + (n > h ? ' futuro' : '') + '" aria-hidden="true"><i></i>' + l + '</span>';
  }).join('');
  const passados = h - ini + 1;
  return '<div class="semana-pontos" role="img" aria-label="Estudou em ' + feitos + ' de ' + passados + ' dias desta semana">' + pts + '<span class="sp-txt">' + feitos + ' de ' + passados + (passados === 1 ? ' dia' : ' dias') + '</span></div>';
}
// Inscrição (Anexo I do edital): de 28/12/2026, 10h, a 25/1/2027, 18h (horário de Brasília), no site do Cebraspe, e
// taxa até 19/2/2027. O lembrete sai da tela quando a pessoa marca a inscrição e a taxa, ou quando o prazo passa
function etapaInscricao() {
  const ins = D.cronograma.inscricoes, h = hojeISO(), st = S.perfil.inscricao || '';
  if (!ins || st === 'paga') return null;
  if (h < ins.inicio) return { fase: 'antes', ins };
  if (h <= ins.fim && !st) return { fase: 'aberta', ins };
  if (h <= ins.taxa && st === 'feita') return { fase: 'taxa', ins };
  return null;
}
function contagemInscricao(contagem, dataCurta) {
  const e = etapaInscricao();
  if (!e) return '';
  const alvo = e.fase === 'antes' ? e.ins.inicio : e.fase === 'aberta' ? e.ins.fim : e.ins.taxa, n = diaNum(alvo) - HOJE();
  return contagem(n, e.fase === 'antes' ? 'dias até abrirem as inscrições, ' + dataCurta(e.ins.inicio) + ' às 10h (Anexo I do edital).' : e.fase === 'aberta' ? (n ? 'dias até fecharem as inscrições, ' : 'Hoje fecham as inscrições, ') + dataCurta(e.ins.fim) + ' às 18h.' : (n ? 'dias até o fim do prazo da taxa, ' : 'Hoje é o último dia da taxa, ') + dataCurta(e.ins.taxa) + '.');
}
// Lembrete no topo de Hoje: uma linha, um link e um botão
function cartaoInscricao() {
  const e = etapaInscricao();
  if (!e) return '';
  const dm = (iso) => fmtData(iso, { day: 'numeric', month: 'numeric' });
  const link = '<a href="' + esc(e.ins.link) + '" target="_blank" rel="noopener">site do Cebraspe ↗</a>';
  const txt = e.fase === 'antes' ? 'Inscrições de <b>' + dm(e.ins.inicio) + ' (10h) a ' + dm(e.ins.fim) + ' (18h)</b>, no ' + link + '. Taxa de R$ ' + esc(e.ins.valor) + ' até ' + dm(e.ins.taxa) + '; cargo 3, qualquer formação.'
    : e.fase === 'aberta' ? '<b>Inscrições abertas até ' + dm(e.ins.fim) + ', às 18h</b>, no ' + link + '. Cargo 3, qualquer formação; taxa de R$ ' + esc(e.ins.valor) + ' até ' + dm(e.ins.taxa) + '.'
      : '<b>Falta pagar a taxa</b> de R$ ' + esc(e.ins.valor) + ': o prazo vai até ' + dm(e.ins.taxa) + ' (Anexo I do edital).';
  const btn = e.fase === 'aberta' ? '<button class="btn pequeno" data-acao="inscricao" data-st="feita">Já me inscrevi</button>' : e.fase === 'taxa' ? '<button class="btn pequeno" data-acao="inscricao" data-st="paga">Taxa paga</button>' : '';
  return '<div class="cartao lembrete-inscricao" role="note"><p class="pequeno">' + txt + '</p>' + (btn ? '<div class="linha-btns">' + btn + '</div>' : '') + '</div>';
}
function renderHoje() {
  // Antes de montar os cartões: as missões fechadas agora já aparecem cumpridas neste desenho
  verificarRPG();
  const ctx = contextoHoje();
  const d = diaLog();
  const h = hojeISO();
  const rt = roteiroHoje();
  const feitos = rt.passos.filter((p) => p.feito).length;
  const prova = diaDaProva(), at = proximaAtividade();
  // Hoje (12/2026, organização do painel irmão): o destaque tem o dia, o anel e a dose; feita a dose, o próximo passo do
  // roteiro (opcional) e a linha do maior retorno; o roteiro inteiro abre numa folha por cima ("Ver roteiro"). Na tela,
  // abaixo do destaque, só o que pede ação: sessões guardadas, o recomeço depois de muitos dias fora, a carta e o padrão
  // detectado. O secundário (semana, atraso curto, tempo, Jornada, modos, edital) fica em "Explorar", recolhido no celular.
  // Fluxo guiado (12/2026): o destaque tem um botão só, "Estudar agora", e a lista inteira fica como link secundário
  const botaoRoteiro = prova || !rt.passos.length ? '' : '<button class="linkish ver-roteiro" data-acao="abrir-roteiro-hoje">Ver roteiro do plano · ' + feitos + ' de ' + rt.passos.length + '</button>';
  const retorno = !prova && doseFeita() && at ? blocoMais15(at) : '';
  const heroi = '<div class="cartao destaque hero"><div class="heroi">' +
    '<div><div class="dia saudacao">' + esc(prova ? 'Dia da prova' : saudacao()) + '</div><div class="data"><span>' + esc(inicial(fmtData(h, { weekday: 'long', day: '2-digit', month: 'long' }))) + '</span>' +
    (prova ? '' : ctx.tipo === 'dia' ? '<span class="meta-chip">meta ' + esc(ctx.dia.duracao) + '</span>' : '') + '</div></div>' + (prova ? '' : anel(d.r || 0, DOSE_N, doseFeita())) + areaDose(at) + (prova ? '' : semanaHero()) +
    (retorno || botaoRoteiro ? '<div class="hero-rodape">' + retorno + botaoRoteiro + '</div>' : '') + '</div></div>';
  const topo = '<div class="cartao proximo-passo">' + linhaProntidao() +
    '<p class="atividade">' + (prova ? 'Dia da prova: nada a estudar hoje.' : ctx.tipo === 'dia' ? esc(ctx.dia.atividade) : ctx.tipo === 'folga' ? '<span class="mudo">Dia livre por padrão. Próxima sessão, ' + esc(fmtData(ctx.prox.data, { weekday: 'short', day: '2-digit', month: '2-digit' })) + ':</span> ' + esc(ctx.prox.atividade) : 'Cronograma concluído: recomece pelos blocos mais fracos e pelo conteúdo do edital.') + '</p></div>';
  const aguard = ctx.tipo === 'dia' ? (ctx.dia.blocos || []).filter((b) => BI.get(b) && BI.get(b).aguardando && !(POR_BLOCO.get(b) || []).length) : [];
  const notaAguard = aguard.length ? '<p class="nota-aguardando">' + esc(aguard.map(nomeBloco).join('; ')) + ': ainda sem questões. A sessão usa os blocos ligados ao tema. Cole o texto na conversa com o Claude para ganhar questões próprias.</p>' : '';
  const modos = '<section class="grupo-explorar" aria-label="Jornada e modos"><h2 class="grupo-tit">Jornada e modos</h2>' + cartaoJornada() + '<div class="grade-modos">' +
    '<button class="modo" data-acao="abrir-modo" data-modo="simulado"><b>Simulado Cebraspe</b><span>Uma errada anula uma certa. Prova inteira ou só os seus blocos.</span><span class="num">' + pl(S.simulados.length, 'simulado feito', 'simulados feitos') + '</span></button>' +
    '<button class="modo" data-acao="relampago" data-blocos="' + FOCO_EDITAL.join(',') + '"><b>Relâmpago 90 s</b><span>Os temas que mais pesam no cargo 3, contra o relógio.</span><span class="num">Recorde: ' + (S.perfil.recordes.relampago || 0) + '</span></button>' +
    '<button class="modo" data-acao="mais" data-sub="discursiva"><b>Discursiva</b><span>Limite de linhas e correção por quesitos.</span><span class="num">' + pl(TEMAS_DISC.length, 'tema', 'temas') + '</span></button>' +
    '<button class="modo" data-acao="abrir-modo" data-modo="treino"><b>Treino livre</b><span>Escolha os blocos; gabarito comentado a cada item.</span><span class="num">' + fmtNum(Q.length) + ' questões</span></button></div></section>';
  // Duas contagens: as inscrições (Anexo I do edital) e a prova; a data é a do edital, salvo outra informada em Ajustes
  // ou o plano encaixado
  const cr = D.cronograma, dProva = dataProva(), oficial = dProva === cr.prova || !!(S.perfil.edital && S.perfil.edital.prova), faltaPr = diaNum(dProva) - HOJE();
  const dataCurta = (iso) => fmtData(iso, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const contagem = (n, txt) => '<div class="contagem">' + (n > 0 ? '<span class="grande">' + n + '</span>' : '') + '<span>' + txt + '</span></div>';
  const previa = faltaPr > RETA_FINAL_DIAS ? '<div class="linha-btns"><button class="linkish pequeno" data-acao="toggle-tapering" aria-pressed="' + !!UI.tapering + '">' + (UI.tapering ? 'Fechar a prévia da reta final' : 'Prévia da reta final') + '</button></div>' : '';
  const edital = '<div class="cartao">' +
    contagemInscricao(contagem, dataCurta) +
    contagem(faltaPr, faltaPr > 0 ? (oficial ? 'dias até a prova, ' + dataCurta(dProva) + '.' : encaixeValido(S.perfil.encaixe) ? 'dias até a prova do plano encaixado, ' + dataCurta(dProva) + ' (a do edital é ' + dataCurta(cr.prova) + '; volte ao plano original em Mais → Plano).' : 'dias até a prova provável, domingo ' + dataCurta(dProva) + ' (três meses depois do edital; troque pela data oficial em Ajustes → Edital e prova).') : faltaPr === 0 ? 'Hoje é o dia da prova. Boa prova!' : 'A data ' + (oficial ? '' : 'estimada ') + 'da prova (' + dataCurta(dProva) + ') passou.') + previa + '</div>';
  // Sessões guardadas que não têm botão próprio no roteiro (o dia, as intercaladas e a trilha de hoje já mostram Continuar)
  const fora = new Set(['i:' + h, chaveDose(h), chaveDoseMin(h), 'dose1:' + h]);
  if (ctx.tipo === 'dia') fora.add(ctx.dia.data);
  // num dia de subtema, o roteiro tem botão só para o pré-teste; a prática guardada continua na lista
  const stH = subtemaDoDia(), diaSt = ctx.tipo === 'dia' && ctx.dia.modo === 'treino' && stDoDia(ctx.dia);
  if (stH) fora.add('t:' + stH.id + ':' + (diaSt || estadoSubtema(stH.id).novos ? 'pre' : 'pratica')).add('t:' + stH.id + ':pratica:5');
  const local = cartaoSoNoAparelho(), localTopo = local && backupAtrasado();
  const pausas = cartaoPausas(fora), aberto = maisDoDiaAberto();
  // Atraso: com muitos dias fora, uma linha de recomeço logo abaixo do destaque; com poucos, a lista curta em Explorar.
  // O recomeço feito hoje (com o Desfazer) também fica à vista
  const atraso = cartaoPendencias(), atrasoNaTela = /recomeco-grande|recomeco-hoje/.test(atraso);
  const resumo = 'Semana, prontidão e prova' + (atraso && !atrasoNaTela ? ', atraso do plano' : '') + '; Jornada e modos no fim';
  const cabMais = '<div class="secao-cab mais-do-dia"><button class="mais-dia-btn" data-acao="mais-do-dia" aria-expanded="' + aberto + '"><span><b>Explorar</b><span class="pequeno mudo">' + esc(resumo) + '</span></span><span class="chevron" aria-hidden="true">' + (aberto ? '⌃' : '⌄') + '</span></button></div>';
  // Na reta final o cartão de estratégia fica fora de Explorar, que no celular vem recolhido; a prévia, aberta pelo botão
  // do cartão do edital, continua lá dentro
  const reta = faltaPr >= 0 && faltaPr <= RETA_FINAL_DIAS, estrategia = cartaoEstrategiaProva(faltaPr);
  // Explorar (12/2026): três blocos fixos, na ordem do que decide o estudo: a semana (metas, tempo e o ajuste tático),
  // a prontidão e a prova (contagem e estratégia); o atraso, se houver; Jornada e modos de jogo no fim
  const grupo = (t, corpo) => '<section class="grupo-explorar" aria-label="' + t + '"><h2 class="grupo-tit">' + t + '</h2>' + corpo + '</section>';
  const mais = aberto ? grupo('Semana', cartaoSemana() + cartaoTempo() + cartaoTaticoMentorando()) + grupo('Prontidão', topo + notaAguard) + grupo('Prova', edital + (reta ? '' : estrategia)) + (atrasoNaTela ? '' : atraso) + modos : '';
  document.getElementById('vista-hoje').innerHTML = heroi + (localTopo ? local : '') + cartaoInscricao() + (atrasoNaTela ? atraso : '') + pausas + cartaMentor() + cartaoPadrao(at) + (reta ? estrategia : '') + cabMais + mais + (localTopo ? '' : local) + '<p class="sync" id="sync"></p>';
  atualizarRodapeSync();
  atualizarFolhaRoteiro();
}
// Quando a conta não está disponível, o aviso não fica escondido no rodapé: sobe para o topo se o último backup tiver
// três dias ou mais (ou se nunca houve), com o motivo que o diagnóstico encontrou e os botões de backup
function marcarBackup() { S.perfil.backupEm = hojeISO(); Store.salvar('perfil'); if (UI.vista === 'hoje') renderHoje(); }
function backupAtrasado() { const u = S.perfil.backupEm; return !u || HOJE() - diaNum(u) >= 3; }
function cartaoSoNoAparelho() {
  if (Store.modo === 'nuvem' || Store.carregando) return '';
  const dg = Store.diag, u = S.perfil.backupEm, dias = u ? HOJE() - diaNum(u) : null;
  const motivo = !dg.claude ? 'o app foi aberto fora do claude.ai' : dg.db !== 'ok' ? 'o banco de dados do app não respondeu' : dg.user !== 'ok' || dg.id !== 'ok' ? 'a sua conta não foi identificada (confira se entrou no claude.ai)' : dg.leitura !== 'ok' ? 'a leitura da conta falhou' : 'a conta recusou a gravação';
  return '<div class="cartao aviso-local' + (backupAtrasado() ? ' destaque' : '') + '"><div class="secao-cab"><h2>Progresso só neste aparelho</h2></div>' +
    '<p>' + esc(inicial(motivo)) + '. ' + (u ? 'Último backup: ' + esc(fmtData(u, { day: '2-digit', month: '2-digit' })) + (dias ? ', há ' + pl(dias, 'dia', 'dias') : ', hoje') + '.' : 'Nenhum backup feito ainda.') + '</p>' +
    '<p class="pequeno mudo">No outro aparelho: Mais → Ajustes → Juntar (soma, não apaga).</p>' +
    '<div class="linha-btns"><button class="btn pequeno' + (backupAtrasado() ? ' primario' : '') + '" data-acao="backup-baixar">Baixar backup</button><button class="btn pequeno" data-acao="backup-copiar-hoje">Copiar texto</button><button class="btn pequeno" data-acao="tentar-gravar">Tentar a conta</button><button class="linkish pequeno" data-acao="mais" data-sub="ajustes">Diagnóstico</button></div></div>';
}
function atualizarRodapeSync() {
  const el = document.getElementById('sync');
  if (!el) return;
  const nav = Store.diag.navegador !== 'bloqueado', diag = ' <button class="linkish" data-acao="mais" data-sub="ajustes">Diagnóstico e backup</button>';
  if (Store.modo === 'nuvem') el.innerHTML = Store.erro ? 'Falha ao salvar na sua conta (' + esc(Store.erro) + '). ' + (nav ? 'O progresso continua guardado neste navegador.' : 'Este navegador também bloqueou a gravação: baixe um backup antes de fechar.') + diag : 'Progresso salvo na sua conta' + (nav ? ' e neste navegador.' : '; este navegador bloqueou a cópia local.');
  else el.innerHTML = nav ? 'Progresso salvo só neste navegador.' + diag : 'O navegador bloqueou a gravação: o progresso desta aba se perde ao fechar. Baixe um backup.' + diag;
  if (copiaDanificada()) el.innerHTML += ' <b>A cópia deste navegador estava danificada e foi separada</b>; se faltar algo no seu progresso, <button class="linkish" data-acao="danificado-baixar">baixe essa cópia</button> ou restaure um backup.';
}
function iniciarDia(data) {
  const dia = DIAS.find((d) => d.data === data);
  if (!dia) return;
  if (retomarPausa(dia.data)) return;
  const titulo = fmtData(dia.data, { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' · ' + (dia.modo === 'revisao' ? 'Revisão' : dia.modo === 'simulado' ? 'Simulado' : 'Treino do dia');
  if (dia.modo === 'revisao') {
    if (!listaVencida().length && !manutencaoHoje().length) { iniciarSessao({ modo: 'treino', n: Math.min(dia.n, 20), blocos: blocosDaSemana(dia), filtro: 'mistas', titulo, dia: dia.data, guiado: true }); return; }
    // Dia de revisão do plano (24/12/2026): dez novas da semana e só então a revisão, numa sessão curta
    const rev = embaralhar(listaVencida().concat(manutencaoHoje()).slice(0, revSessao())), usados = new Set(rev.map((q) => q.id));
    const pool = blocosDaSemana(dia).flatMap((b) => POR_BLOCO.get(b) || []).filter((q) => !usados.has(q.id) && !q.al && itemNoEdital(q));
    iniciarSessao({ modo: 'treino', ids: selecionar(pool, 10, 'novas').concat(rev).map((q) => q.id), titulo, dia: dia.data });
    return;
  }
  if (dia.modo === 'simulado') {
    const n = nItensDoDia(dia);
    // Simulado da matéria já estudada: mesma escolha do simulado da prova (cotas no peso da prova, só certo/errado, metade
    // de itens reais inéditos, inéditos antes dos já vistos), restrita aos blocos do dia. Antes saía de selecionar('mistas'),
    // que põe a lista curta vencida na frente: com 160 itens vencidos, o simulado longo nº 1 vinha com 60 itens de revisão
    // e 10 inéditos, e media a memória dos erros recentes, não o nível de prova
    iniciarSessao({ modo: 'simulado', n, blocos: dia.blocos, prova: !dia.blocos.length, cotas: !!dia.blocos.length, titulo, dia: dia.data, minutos: Math.round(n * RITMO_PROVA_MIN) });
    return;
  }
  const st = stDoDia(dia);
  if (st) { iniciarSessao({ modo: 'treino', ids: idsDoSubtemaNoDia(st, dia.blocos, nItensDoDia(dia)), titulo: titulo + ' · ' + st.nome, dia: dia.data }); return; }
  iniciarSessao({ modo: 'treino', n: nItensDoDia(dia), blocos: dia.blocos, filtro: 'mistas', titulo, dia: dia.data, guiado: true, porBloco: dia.blocos.length > 1 });
}
function idsDoSubtemaNoDia(st, blocos, n) {
  const ids = idsSubtema(st.id, 'pratica', n).filter((id) => QI.get(id) && itemNoEdital(QI.get(id))), usados = new Set(ids);
  if (ids.length < n) for (const q of selecionar(poolDe(blocos, null, true).filter((q) => !usados.has(q.id) && !q.al), n - ids.length, 'mistas')) ids.push(q.id);
  return ids;
}
// Sessão de questões do dia: o simulado com o tamanho do cronograma; a revisão com até 30 itens; no treino, o pré-teste que cabe nos 15 min do Passo 2
function nItensDoDia(dia) {
  // O teto de 30 é do pré-teste. Aplicado também ao simulado, cortava os doze simulados do
  // cronograma (de 50 a 120 itens) para 30 e dava o dia por feito: a pessoa chegaria à prova sem
  // ter feito uma única prova inteira cronometrada, com o painel marcando o plano como cumprido.
  if (dia.modo === 'simulado') return dia.n;
  if (dia.modo !== 'treino') return 10 + revSessao();
  return nPreTeste();
}

