# Threat Model

Riscos tratados no lote inicial:

- Path traversal por `..`.
- Escrita fora do root do vault por path absoluto.
- Extensoes fora de `.md`.
- Symlink escape em ancestrais existentes.
- Mutacao silenciosa sem audit log.
- API com endpoints de intencao em vez de escrita arbitraria.
- Rate limit simples para rotas mutaveis.
- Snapshotter opcional, desativado por padrao.
- Locks em memoria por alvo de escrita no processo local.
- Preview textual em `diffSummary.preview`.

Riscos que entram nos proximos lotes:

- Confirmacoes explicitas para operacoes amplas.
- Separacao de contexto para prevenir prompt injection.
