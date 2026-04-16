# ADR 0003: Templates simples e busca lexical em memoria

## Status

Aceita

## Contexto

O MVP precisa criar notas por template e buscar conteudo do vault sem introduzir
banco, embeddings ou infraestrutura que ainda nao se paga.

## Decisao

Implementar `template-engine` como renderizador simples de placeholders
`{{variavel}}`, com falha explicita quando uma variavel obrigatoria nao e
fornecida. Implementar `search-index` como busca lexical em memoria sobre notas
Markdown ja lidas pelo gateway seguro do vault.

## Consequencias

- Templates continuam Markdown puro dentro do vault.
- A busca funciona localmente sem servico externo.
- Ranking inicial e previsivel, baseado em arquivo, titulo, tags, headings e
  corpo.
- Melhorias futuras podem trocar o ranking ou adicionar indice incremental sem
  alterar os adaptadores.
