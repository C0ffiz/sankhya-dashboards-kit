# dashboards/

Cada subpasta é um dashboard. O nome da pasta é o que você digita nos comandos (`npm run dev -- vendas` usa `dashboards/vendas/`).

Para criar, rode na raiz do projeto (troque `vendas` pelo nome que quiser):

| Comando | Stack |
|---|---|
| `npm run novo -- vendas` | vite (padrão) |
| `npm run novo -- vendas --stack jsp` | jsp: SQL no servidor do ERP |
| `npm run novo -- vendas --stack html` | html: outra ferramenta de front-end |

Ou crie a pasta à mão, com um `dashboard.json` (`{ "stack": "jsp", "entrada": "painel.jsp" }`).

Passo a passo de cada stack e o que é o `dashboard.json`: [README do kit](../README.md#4-passo-a-passo-por-stack).
