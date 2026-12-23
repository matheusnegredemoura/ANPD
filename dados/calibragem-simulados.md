# Calibragem do banco para um simulado de 120 itens por semana

Objetivo: fazer, todo domingo até a prova, a prova inteira (120 itens certo/errado) **só com itens inéditos**, na
ordem do caderno (P1 com Língua Portuguesa primeiro, depois a P2) e nas cotas da estimativa por disciplina do edital
(`dados/estimativa-itens.md`). Esta tabela mede quanto o banco aguenta e quanto falta. **Nenhum item foi gerado.**

Base: banco em 21/12/2026; dados de uso só em números agregados, até 20/12/2026; prova em 18/04/2027 (cronograma).

## Demanda

São 16 domingos de 27/12/2026 a 11/04/2027, todos com a prova inteira no cronograma: 16 × 120 = **1.920 itens**. Por
disciplina, a demanda é a cota × 16. Com a margem de segurança, usa-se o máximo da faixa da estimativa (16 × 160 =
2.560 itens).

## Como cada questão ganha uma disciplina do edital

O banco se organiza por blocos de norma, e o edital, por disciplinas (LP, EP, RA, DA, PD na P1; GR, MP, PP, GP, DC na
P2). O build grava em cada questão do cargo 3 a sua disciplina do edital (`q.ed`; regra em `scripts/lib/edital.mjs`,
`disciplinasEdital`):

1. Cada bloco tem uma disciplina padrão, da mesma parte da prova em que o painel já o põe. Exemplos: português vai para
   LP, ética e improbidade para EP, a Lei 13.848, a Lei 9.784 e a teoria da regulação para RA, administrativo e LAI para
   DA, LGPD, resoluções, ECA Digital e Marco Civil para PD, riscos para GR, economia (só Metodologia) para MP, IA e GDPR
   para PP, gestão pública e dados para GP, e constitucional para DC.
2. Fica com a padrão quando o mapa do edital verticalizado a liga a algum item dessa disciplina, ou quando não a liga a
   nenhum.
3. Se o mapa só a liga a itens de outra disciplina **da mesma parte**, a questão vai para a que tem mais itens ligados.
   A parte nunca muda, e a nota da P1 e da P2 fica igual à do painel.

O simulado só usa certo/errado (sem múltipla escolha), e do bloco economia só a Metodologia (`itemNoSimulado`).

## Oferta

Na tabela de oferta:

- **No mapa** conta as questões que o mapa do edital verticalizado liga a algum item da disciplina. A mesma questão
  pode contar em mais de uma disciplina.
- **Atribuídas** é a oferta do simulado: cada questão conta uma vez, na disciplina que recebeu.
- **Vistas** e **inéditas** vêm dos dados de uso.
- **Consumo diário** é o que o estudo do dia gasta de inéditos até a prova, contado sobre 102 dias de estudo (os dias
  do cronograma de 21/12 a 17/04, sem os 16 domingos de simulado) e repartido pela mistura do plano: o `n` de cada dia,
  dividido entre os blocos do dia e, dentro do bloco, pela disciplina do edital dos itens dele. Há duas versões:
  - **68/dia**: os 68 itens do ritmo, todos tratados como inéditos. É o teto, conservador.
  - **Realista**: 36% de inéditos, que é a fração de itens novos nas respostas dos 30 dias com estudo (1.208 de 3.330).
    O resto é revisão.

| Disciplina | No mapa | Atribuídas | Reais | Autorais | Vistas | Inéditas | Mistura do plano | Consumo 68/dia | Consumo realista |
|---|---|---|---|---|---|---|---|---|---|
| LP | 860 | 943 | 110 | 833 | 46 | 897 | 14,7% | 1.017 | 369 |
| EP | 124 | 182 | 59 | 123 | 0 | 182 | 2,1% | 144 | 52 |
| RA | 976 | 992 | 132 | 860 | 183 | 809 | 9,8% | 681 | 247 |
| DA | 1.243 | 1.255 | 360 | 895 | 139 | 1.116 | 13,2% | 916 | 332 |
| PD | 3.296 | 3.413 | 253 | 3.160 | 884 | 2.529 | 9,6% | 662 | 240 |
| GR | 288 | 151 | 29 | 122 | 2 | 149 | 11,4% | 794 | 288 |
| MP | 539 | 175 | 6 | 169 | 1 | 174 | 10,8% | 751 | 272 |
| PP | 436 | 310 | 43 | 267 | 7 | 303 | 8,1% | 561 | 204 |
| GP | 557 | 370 | 156 | 214 | 4 | 366 | 16,1% | 1.118 | 405 |
| DC | 537 | 475 | 116 | 359 | 69 | 406 | 4,2% | 293 | 106 |
| **Total** | | 8.266 | 1.264 | 7.002 | 1.335 | 6.931 | | 6.937 | 2.515 |

GR e MP têm no mapa bem mais do que lhes foi atribuído. A diferença são itens de outros blocos (gestão pública,
dados, IA) que o mapa também liga a elas, mas que ficam na disciplina padrão do bloco. Para o simulado, a coluna que
vale é a de atribuídas.

## Déficit

As colunas do déficit:

- **Oferta livre**: inéditas menos o consumo diário.
- **Reserva**: o que a reserva de simulado do painel guarda hoje para a disciplina. É a cota × os domingos que
  faltam, com teto em metade das inéditas (ver abaixo), e entre parênteses as semanas que isso garante.
- **Déficit**: os itens a criar para que os 16 simulados e o estudo diário até a prova não repitam item. É
  demanda + consumo − inéditas. Cada célula mostra a demanda adotada / a demanda máxima da faixa.

| Disciplina | Cota (adotada / máx.) | Demanda 16 sem. (adotada / máx.) | Oferta livre (68/dia) | Oferta livre (realista) | Reserva hoje | Déficit, consumo 68/dia | Déficit, consumo realista |
|---|---|---|---|---|---|---|---|
| LP | 11 / 15 | 176 / 240 | −120 | 528 | 176 (16 sem.) | **296** / 360 | **0** / 0 |
| EP | 6 / 10 | 96 / 160 | 38 | 130 | 91 (15 sem.) | **58** / 122 | **0** / 30 |
| RA | 9 / 10 | 144 / 160 | 128 | 562 | 144 (16 sem.) | **16** / 32 | **0** / 0 |
| DA | 10 / 12 | 160 / 192 | 200 | 784 | 160 (16 sem.) | **0** / 0 | **0** / 0 |
| PD | 14 / 18 | 224 / 288 | 1.867 | 2.289 | 224 (16 sem.) | **0** / 0 | **0** / 0 |
| GR | 13 / 14 | 208 / 224 | −645 | −139 | 74 (5 sem.) | **853** / 869 | **347** / 363 |
| MP | 18 / 25 | 288 / 400 | −577 | −98 | 87 (4 sem.) | **865** / 977 | **386** / 498 |
| PP | 11 / 14 | 176 / 224 | −258 | 99 | 151 (13 sem.) | **434** / 482 | **77** / 125 |
| GP | 20 / 28 | 320 / 448 | −752 | −39 | 183 (9 sem.) | **1.072** / 1.200 | **359** / 487 |
| DC | 8 / 14 | 128 / 224 | 113 | 300 | 128 (16 sem.) | **15** / 111 | **0** / 0 |
| **Total** | 120 / 160 | 1.920 / 2.560 | | | 1.418 | **3.609** / 4.153 | **1.169** / 1.503 |

Só para os simulados, sem contar o estudo diário (demanda − inéditas), faltam:

- **com a cota adotada**: GR 59 e MP 114;
- **com o máximo da faixa**: GR 75, MP 226 e GP 82.

Leitura:

- **O gargalo é a P2.** GR, MP, GP e PP faltam em qualquer cenário com consumo realista: cerca de 1.170 itens, ou
  1.500 com a margem. A P1, fora LP no cenário de 68 inéditos por dia, aguenta.
- **LP** só aparece em déficit no consumo de 68/dia. Esse cenário superestima LP, porque Língua portuguesa está marcada
  como dominada e já não entra na dose.
- **Real × autoral.** Na reserva, os itens reais e os autorais se alternam, o que dá cerca de metade de reais. Em GR
  (29 reais) e MP (6 reais), quase tudo será autoral.

## O que o painel faz agora

- **Reserva de simulado** (`reservaSimulado`, em `src/js/03-regras.js`). Para cada disciplina, o painel guarda a
  cota × os domingos que faltam em itens inéditos.
  - A ordem é fixa: sorteio pelo id, itens do mesmo texto juntos, reais e autorais alternados.
  - Esses itens ficam fora do estudo diário: dose, plano, intercaladas, gêmeos e irmãos de texto. É a mesma regra da
    reserva de medida, que continua valendo.
  - Enquanto houver déficit, a reserva fica com no máximo **metade das inéditas** da disciplina, para o estudo
    diário não ficar sem item novo em GR, MP e GP. Quando os itens forem criados, o teto deixa de agir sozinho.
- **Prova inteira** (a do domingo do plano e a de Mais/Questões).
  - Sai nas cotas exatas da estimativa por disciplina do edital, na ordem do caderno, tirando primeiro da reserva.
  - Depois vêm outros inéditos e, só sem eles, itens já vistos.
  - O simulado curto da semana (30 itens) não gasta a reserva.
  - Com números próprios em Ajustes (o caderno da prova), volta a regra antiga, por disciplina do painel.
- **Linha "Reserva de simulado: X semanas garantidas por disciplina"**. Aparece no Raio-X (cartão de itens por
  disciplina) e na escolha do simulado. Lista as disciplinas que têm menos semanas que os domingos restantes.
- **Teste** (`scripts/navegador/reserva-simulado.mjs`). Confere que a prova de 120 itens tem as cotas exatas, na ordem
  da prova e só com itens da reserva, e que a dose não usa a reserva.

Para refazer os números: `node scripts/calibragem-simulados.mjs <pasta de um backup da conta> [data]`. O script
imprime só números agregados; nenhum dado de uso entra no repositório.

## Depois da retirada do que está fora do edital (22/12/2026)

O painel gerado deixou de levar o que não está no conteúdo programático do cargo 3 (`dados/fora-do-edital.json`).
Oferta de itens de certo ou errado por disciplina do edital, antes e depois, contra a demanda dos 16 domingos até
11/04/2027 (cota da estimativa e teto da faixa). É só a oferta do banco: o que já foi visto por quem usa o painel não
entra nesta conta, porque depende do backup da conta.

| Disciplina | Antes | Depois | Demanda (cota × 16) | Demanda (teto × 16) |
|---|---:|---:|---:|---:|
| LP | 961 | 961 | 176 | 240 |
| EP | 279 | 187 | 96 | 160 |
| RA | 1012 | 978 | 144 | 160 |
| DA | 1387 | 1313 | 160 | 192 |
| PD | 3425 | 3360 | 224 | 288 |
| GR | 295 | 293 | 208 | 224 |
| MP | 477 | 477 | 288 | 400 |
| PP | 383 | 382 | 176 | 224 |
| GP | 594 | 593 | 320 | 448 |
| DC | 505 | 187 | 128 | 224 |

Direito Constitucional é a disciplina que aperta: sobram 187 itens para 128 de demanda na cota (224 no teto), e a
reserva só usa a metade dos inéditos. Com os itens de Constitucional já vistos, a reserva não cobre os 16 domingos; o
déficit se resolve com itens novos dos tópicos que o edital pede (princípios fundamentais, administração pública,
agências reguladoras na Constituição, privacidade e proteção de dados, controle externo, ordem econômica), não com a
volta do que saiu. Ética (EP) ficou com 187 para 96 (160 no teto): cobre a cota, com folga pequena no teto.

### Fronteiras devolvidas (22/12/2026)

Três pontos da retirada tinham ido além do texto do edital e voltaram: os remédios constitucionais e a Lei 9.507/1997
(controle judicial, DA 7.2), a privacidade desde a concepção e a anonimização (PD 2.2 e PD 2.9) e o PPA, a LDO e a LOA
do art. 165 da Constituição (GP 1.2, com 8 itens novos). A mesma conta da tabela acima, só nas disciplinas que mudaram:

| Disciplina | Depois da retirada | Com as fronteiras | Demanda (cota × 16) | Demanda (teto × 16) |
|---|---:|---:|---:|---:|
| PD | 3360 | 3392 | 224 | 288 |
| GP | 594 | 604 | 320 | 448 |
| DC | 187 | 232 | 128 | 224 |

A coluna "Depois da retirada" foi refeita no banco de hoje (por isso GP aparece com 594, e não 593). As demais
disciplinas não mudaram. Os itens de remédios constitucionais estão no bloco de Direito constitucional, que é da P2: no
edital vertical eles aparecem em DA 7.2, mas no simulado contam na cota de DC, porque a disciplina de um item nunca
muda de parte da prova. Dos 45 itens que DC ganhou, 39 são do tema de remédios constitucionais e 6 são itens reais sem
tema (ação popular, mandado de segurança, controle judicial de políticas públicas e habeas data). Os tópicos que o
edital lista em DC continuam com os mesmos 187 itens, e a leitura acima sobre o déficit de DC continua valendo para eles.

### Remédios constitucionais em DA e itens novos (23/12/2026)

Os remédios constitucionais entram no edital por "Controle judicial" (DA 7.2), que é Noções de direito administrativo,
da P1. Enquanto estavam no bloco de Direito constitucional, contavam na cota de DC, da P2, e a inflavam. Passaram
para o bloco administrativo (linha `bloco:` no próprio item, ids preservados): 49 itens, dos quais 43 do tema de
remédios constitucionais e 6 itens reais de doutrina e de habeas data (ação popular, mandado de segurança, controle
judicial de políticas públicas). Dos 49, 48 são de certo ou errado e 1 é de múltipla escolha. Todos continuam em DA 7.2
no edital vertical.

Na mesma entrega:

- os dois arquivos de itens de DC 1 e DC 2 (princípios e poderes; organização administrativa), que estavam no bloco
  administrativo e contavam em DA, passaram para o bloco constitucional: 30 itens, que são matéria de Direito
  Constitucional e Administrativo no edital;
- entraram 35 itens novos de DC 1 e DC 2 e 27 de Ética (Lei 12.813, arts. 8º e 10, e Decreto 1.171);
- voltaram 9 itens de PPA, LDO e LOA do arquivo de orçamento (GP 1.2).

Oferta de itens de certo ou errado por disciplina do edital (só o banco, sem os dados de uso):

| Disciplina | Antes | Só com a mudança dos remédios | Depois de tudo | Demanda (cota × 16) | Demanda (teto × 16) |
|---|---:|---:|---:|---:|---:|
| LP | 977 | 977 | 977 | 176 | 240 |
| EP | 217 | 217 | 244 | 96 | 160 |
| RA | 996 | 996 | 995 | 144 | 160 |
| DA | 1346 | 1394 | 1365 | 160 | 192 |
| PD | 3407 | 3407 | 3407 | 224 | 288 |
| GR | 296 | 296 | 296 | 208 | 224 |
| MP | 477 | 477 | 477 | 288 | 400 |
| PP | 382 | 382 | 382 | 176 | 224 |
| GP | 604 | 604 | 613 | 320 | 448 |
| DC | 310 | 262 | 327 | 128 | 224 |

Leitura para DC. Sem os remédios, DC fica com 262 itens dos tópicos que o edital lista: cobre a cota (128) com folga de
2 vezes e o teto (224) com folga de 17%. Com os 30 itens de DC 1 e DC 2 trazidos para o bloco e os 35 novos, são 327:
2,6 vezes a cota e 1,5 vez o teto. O que ainda aperta é a regra da reserva de simulado, que guarda no máximo metade dos
inéditos da disciplina: para garantir os 16 domingos na cota são precisos 256 inéditos, e para o teto, 448. Com 327
itens, a cota fica garantida enquanto os itens de DC já vistos não passarem de 71; o teto, não. O número de vistos
depende do backup da conta e não entra aqui. RA perdeu 1 item (um item de DC 1 que o mapa ligava a RA e agora conta em
DC). DA ganhou os 48 dos remédios e cedeu 29 a DC.
