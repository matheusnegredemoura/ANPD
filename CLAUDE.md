# Painel ANPD: regras do projeto

- O edital saiu (18/12/2026) e a regra de não criar mecânica foi levantada pelo usuário em 22/12/2026: mecânica nova pode entrar quando for necessária ao estudo (ensina ou treina melhor o que o edital do cargo 3 cobra). Nada de mecânica só de enfeite. Só entra no painel conteúdo que esteja no edital do cargo 3.
- Código do app em `src/js/` (um arquivo por parte; o build junta na ordem do nome, num único escopo). Estilos em `src/app.css`, casca em `src/app.html`.
- Antes de commitar: `npm run validar`, `npm test` (inclui a auditoria de números dos itens) e `npm run build`. Testes de navegador: `npm run test:navegador` (em paralelo); teste novo ou mexido roda antes com `-- nome --repetir 3`.
- Item novo segue `docs/padrao-cebraspe.md` (mecanismos de construção, paráfrase em vez de cópia, um único erro por item errado) e cita a norma (`ref`) e um `trecho` literal que existe no artigo; item real tem `origem: real` e `prova`. Comentários são próprios; de material de curso, só trechos curtos com crédito.
- Nunca copiar para o repositório linhas de licença ou de identificação de e-books de cursinho, nem dados pessoais de quem usa o painel.
