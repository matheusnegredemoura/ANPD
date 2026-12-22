# Trilha de Redação Oficial: plano de implementação

> **Para quem executa:** use superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa a tarefa. Passos com caixa (`- [ ]`).

**Objetivo:** trilha "Redação oficial do zero" com três aulas em formato de modelo, contraste e treino, conferidas no Manual (3ª edição).

**Arquitetura:** conteúdo em `dados/trilhas.json` (trilha `redacao`, subtemas `ro-atributos`, `ro-tratamento`, `ro-oficio`); o renderizador de aula (`src/js/11-trilhas.js`, `htmlParteAula`) ganha três tipos de parte opcionais (`par`, `modelo`, `itens`); estilos em `src/app.css`. Aulas antigas não mudam.

**Stack:** JS puro num único escopo (build junta `src/js/*`), testes `node --test` (`npm test`) e Playwright (`scripts/navegador/`).

**Spec:** `docs/superpowers/specs/2026-12-22-trilha-redacao-oficial-design.md`

## Restrições globais
- Texto próprio; toda regra conferida no texto literal de `fontes/mrpr.txt`; refs `mrpr:<item>` em `artigos`.
- Regra vigente é a da 3ª edição; a da 2ª só aparece no bloco "2ª edição × 3ª edição".
- Texto corrido justificado; legível a 390 px, temas claro e escuro, sem rolagem horizontal da página.
- Nenhum subtema com menos de 10 questões.
- Mecânica nova é permitida quando ensina melhor (regra levantada pelo usuário em 22/12/2026). Por isso: os itens embutidos na aula SÃO respondíveis (C/E), e o ofício-modelo tem o exercício "ache o erro".
- Antes de commitar: `npm run validar`, `npm test`, `npm run build`; teste de navegador novo roda com `-- nome --repetir 3`.

## Foco de revisão
1. Aula antiga sem os campos novos continua idêntica (teste de regressão do HTML de uma aula existente).
2. Item embutido cujo id não existe mais no banco: a parte some sem erro.
3. Responder item embutido registra a resposta uma única vez (toque duplo não conta duas).
4. Ofício-modelo em 390 px e no tema escuro: sem estouro, contraste suficiente.
5. Histórico com `tm: pt-redacao-oficial` antigo: estatísticas e revisão espaçada seguem funcionando depois da troca de tema.

---

### Tarefa 1: três temas e redistribuição dos 46 itens
**Arquivos:** `questoes/edital-lacunas-pt.txt`, `portugues-3.txt`, `reais-drive-redacao.txt`, `reais-pf2025.txt`, `v46-tcu-tec.txt`; `scripts/lib/edital-mapa.mjs`; `dados/edital-vertical.json` (gerado); onde os temas `pt-*` são declarados (procure `pt-redacao-oficial` no repositório).
**Produz:** temas `ro-atributos`, `ro-tratamento`, `ro-oficio`; nenhum item com `pt-redacao-oficial`.
- [ ] Classificar cada item pelo `ref: mrpr <item>`: itens 1 a 3.6 → `ro-atributos`; 4.x e 5.1.7 (fecho) → `ro-tratamento`; 5.x restante e 6.x → `ro-oficio`.
- [ ] Atualizar LP 7 a 7.4 no mapa para os três temas; rodar `node scripts/gerar-edital-vertical.mjs`.
- [ ] Conferir: cada tema com 10 itens ou mais (se algum ficar abaixo, escrever itens novos no padrão `docs/padrao-cebraspe.md`, com `ref`/`trecho` do Manual, até 12).
- [ ] `npm run validar && npm test`; commit.

### Tarefa 2: tipos de parte `par`, `modelo` e `itens` no renderizador
**Arquivos:** `src/js/11-trilhas.js`, `src/app.css`, `src/js/14-eventos.js` (ações), teste unitário no padrão de `scripts/*.test.mjs`, teste de navegador novo `scripts/navegador/aula-redacao.mjs`.
**Produz (formato dos dados):**
- `par: [{ nao: string, sim: string, porque: string }]` → dois cartões lado a lado (empilhados no celular), rótulos "Assim não" / "Assim sim".
- `modelo: { linhas: [{ n: number|null, texto: string, alinh: 'esq'|'dir'|'centro', nota: string|null, erro?: string }] }` → folha de ofício diagramada; cada `n` é um marcador numerado que, ao toque, mostra a `nota`. Com `erro` presente em exatamente uma ou mais linhas e `p.ache === true`, vira o exercício "ache o erro": tocar na linha errada revela a explicação; tocar em linha certa responde "aqui está certo".
- `itens: [id, id, id]` → itens do banco respondíveis C/E dentro da aula; ao responder, mostra gabarito e comentário e registra a resposta pelo mesmo caminho da sessão (mesma função que grava resposta e revisão espaçada), uma única vez.
- [ ] Teste unitário que falha: HTML de `par`, de `modelo` (com e sem `ache`) e de `itens` com id inexistente (retorna vazio).
- [ ] Implementar; escapar todo texto; nada de `innerHTML` com dado não escapado.
- [ ] Teste de navegador (390x844): abre a aula `ro-oficio`, toca um marcador, acha o erro, responde um item embutido e confere que a resposta foi registrada uma vez; confere que uma aula antiga (por exemplo `ep-fundamentos`) abre sem diferença.
- [ ] `npm test`, `npm run build`, `-- aula-redacao --repetir 3`, `trilhas.mjs`; commit.

### Tarefa 3: conteúdo das três aulas
**Arquivos:** `dados/trilhas.json`.
- [ ] `ro-atributos`: regra em uma linha por atributo; um `par` por atributo; bloco "2ª × 3ª edição"; `itens` com três reais.
- [ ] `ro-tratamento`: tabela única cargo → tratamento, vocativo, endereçamento (do quadro 4.1); concordância; fecho ("Respeitosamente" × "Atenciosamente"); abolidos na 3ª edição ("Digníssimo", "Ilustríssimo", "doutor" como tratamento); `par`; `itens`.
- [ ] `ro-oficio`: `modelo` de ofício fictício completo anotado (partes de 5.1.1 a 5.1.9 e formatação 5.2: fonte Calibri ou Carlito, margens, numeração de página); um segundo `modelo` com `ache: true` e três erros típicos de prova; tabela dos tipos (ofício e variações, exposição de motivos, mensagem, e-mail); bloco "2ª × 3ª edição" (fim de aviso e memorando); `itens`.
- [ ] Cada aula com `simples`, `chave`, `armadilhas`, `artigos` (`mrpr:<item>`); conferir cada afirmação no `fontes/mrpr.txt`.
- [ ] `npm run validar && npm test && npm run build`; commit.

### Tarefa 4: cronograma e fecho
- [ ] Onde o plano (`dados/cronograma.json`) tiver dia de Português/redação oficial, apontar `st` para os subtemas novos, se o formato permitir sem deslocar outros dias.
- [ ] Suíte inteira `npm run test:navegador`; capturas da aula nos dois temas em `/tmp/claude-0/s/409676536869/scratchpad/aula-redacao/`.
- [ ] Commit; `git branch -f wf6/trilha-redacao HEAD`.
