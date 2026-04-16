# template-engine

Engine simples para renderizar templates Markdown do vault.

Regras atuais:

- placeholders usam `{{variavel}}`;
- nomes aceitam letras, numeros, `_` e `-`;
- toda variavel usada pelo template precisa ser fornecida;
- valores `null` viram string vazia;
- a engine nao executa codigo nem interpreta instrucoes do template.
