# Trilha do zero de Redação Oficial: desenho

## Para quê
O edital do cargo 3 cobra "Correspondência oficial (conforme Manual de Redação da Presidência da República)", itens LP 7.1 a 7.4. O painel tem 46 questões do tema (`pt-redacao-oficial`) e o texto do Manual (`fontes/mrpr.txt`), mas nada que ensine do zero. Português não tem trilha.

## Metas
- Três aulas que ensinem a reconhecer o padrão, com modelo, contraste e treino imediato.
- Tudo conferido no texto literal do Manual (3ª edição).

## Fora de escopo
- Trilha de Português inteira (fica para depois, reaproveitando este formato).
- Exercício interativo novo (montar ofício etc.): a regra do projeto veda mecânica nova.
- Técnica legislativa (Parte II do Manual): o edital do cargo 3 não cobra.

## O que faria disto um fracasso
- Aula em texto corrido, como as de lei.
- Regra da 2ª edição ensinada como vigente.
- Subtema com menos de 10 questões.

## Caminhos considerados
1. Quatro subtemas espelhando o edital (7.1 a 7.4): fiel ao edital, mas "linguagem" e "formato" se misturam no Manual e as aulas ficam ralas (cerca de 11 itens cada).
2. **Três subtemas pelo jeito que a banca cobra (escolhido pelo mentor, aprovado pelo usuário):** cada um com 13 a 18 itens.
3. Um subtema dentro de uma trilha de Português: projeto bem maior.

## Desenho aprovado
Trilha `redacao` ("Redação oficial do zero"), bloco `portugues`, três subtemas:
1. `ro-atributos` — Como se escreve: clareza e precisão, objetividade, concisão, coesão e coerência, impessoalidade, formalidade e padronização, uso da norma padrão (Manual, itens 1 a 3.6). Cada atributo com um par "assim não / assim sim".
2. `ro-tratamento` — A quem se escreve: quadro único cargo → tratamento, vocativo, endereçamento; fecho; concordância com o pronome de tratamento; signatário; o que a 3ª edição aboliu (itens 4.x e 5.1.7).
3. `ro-oficio` — Onde vai cada coisa: ofício-modelo anotado com as partes numeradas na posição real (cabeçalho, identificação, local e data, endereçamento, assunto, texto, fecho, identificação do signatário, formatação), e os tipos de documento: ofício e variações, exposição de motivos, mensagem, e-mail (itens 5 e 6).

Em cada aula, nesta ordem:
- a regra em uma linha;
- exemplo certo ao lado do errado;
- bloco fixo "2ª edição × 3ª edição";
- três itens de prova real logo abaixo, antes de seguir.

## Decisões do construtor (minhas)
- Reusar a estrutura de dados das aulas (`simples`, `licao.ideia/mapa/partes`, `chave`, `armadilhas`, `artigos`) e acrescentar só o que faltar de apresentação: par certo/errado, quadro, modelo anotado e itens embutidos. Se o renderizador de `partes` já aceita tabela e marcação, usar isso antes de criar tipo novo.
- O ofício-modelo é texto próprio, fictício, diagramado em HTML/CSS (sem imagem), legível a 390 px nos dois temas.
- Os 46 itens são redistribuídos entre os três temas novos; `pt-redacao-oficial` deixa de existir e o mapa do edital (LP 7.x) passa a apontar para os três.
- Os "três itens de prova real" são itens do banco (`origem: real`) exibidos somente para leitura com gabarito e comentário revelados ao toque; não contam como resposta nem mexem na revisão espaçada.
