# Dashboard com outra ferramenta (stack "html")

Use quando o dashboard é feito com outra ferramenta (React, Vue, Svelte, Angular, um gerador próprio...)
que produz uma pasta com `index.html` + arquivos. Nos comandos abaixo, troque `painel-react` pelo nome
desta pasta (`dashboards/painel-react/` → `painel-react`).

1. Coloque o projeto da sua ferramenta nesta pasta.
2. Preencha o `dashboard.json`:
   - `build`: comando que gera os arquivos finais (rodado nesta pasta), ex.: `"npm run build"`;
   - `pasta`: onde fica o `index.html` gerado, ex.: `"dist"` ou `"build"`;
   - `dev`: servidor de desenvolvimento da ferramenta (opcional), ex.: `"npm run dev"`;
   - `entrada`: nome da entrada no ERP (`entryPoint` do XML). Deixe `painel.jsp`; nunca `index.jsp`.
3. Configure a ferramenta para gerar caminhos **relativos** (Vite: `base: './'`; Create React App:
   `"homepage": "."`; Angular: `--base-href ./`). O kit troca `./x` por `${BASE_FOLDER}x` ao converter o
   `index.html` em `painel.jsp`.
4. Não deixe JS nem CSS dentro do `index.html` gerado (o servidor interpretaria `${...}`): tudo em arquivos.
5. Na raiz do projeto:

   | Comando | Para quê |
   |---|---|
   | `npm run dev -- painel-react` | servidor da sua ferramenta + proxy de dados do kit |
   | `npm run build -- painel-react` | gera `dist-sankhya/painel-react.zip`, verificado |
   | `npm run emular -- painel-react` | abre o `.zip` como o ERP abre |

Dados reais no desenvolvimento: o `npm run dev` sobe o proxy do kit junto com o `dev` da sua ferramenta e
mostra o endereço no terminal (normalmente `http://127.0.0.1:8787`). Encaminhe `/api` do seu servidor de
dev para esse endereço e envie `POST /api/sql` com `{ "sql": "SELECT ..." }`. No ERP, consulte com o
SankhyaJX (incluído no pacote como `assets/jx.min.js`); veja `runtime/dados.js` do kit como referência.

Detalhes: `docs/stacks.md` do kit.
