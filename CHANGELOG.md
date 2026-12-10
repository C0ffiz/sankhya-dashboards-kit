# Changelog

Versionamento semântico. Projetos que usam o kit como dependência: veja [docs/usar-como-dependencia.md](docs/usar-como-dependencia.md).

## 2.8.1 — 2026-12-10

### Documentação

- `docs/consultas-no-servidor.md`: num cartão da tela inicial, `CODUSU_LOG` chegou vazio ao `dados.jsp` (visto no ERP); como usar o `userID` da página como reserva e o cuidado com ele.

## 2.8.0 — 2026-12-10

### Novo: usuário logado nas consultas do servidor

- `:CODUSU_LOG` no SQL de `consultasServidor` vira o código do usuário logado que o ERP passa à página (`${CODUSU_LOG}`), sem declarar em `parametros`. Não vem do navegador (parâmetro de URL com o nome é ignorado); sem o valor, `-1`. É reservado: não pode ser declarado.
- Motivo: no `<snk:query>`, `STP_GET_CODUSULOGADO` devolve 0 (SUP) no ERP, e uma consulta de permissões feita com ele traz as de todos os grupos. Registrado em `docs/debug-e-logs.md`.
- Documentado em `docs/consultas-no-servidor.md`; testes em `test/consultas-servidor.test.mjs`.

## 2.7.2 — 2026-12-07

### Documentação

- `AGENTS.md`: instruções para o ChatGPT e o Codex. Eles rodam os comandos (os que criam arquivos, só numa pasta de teste fora do repositório) e tiram dúvidas, com as mesmas regras de segurança, mas não alteram o kit.
- Verificação no GitHub (`.github/workflows/chatgpt-area.yml`): branch `chatgpt/*` ou `codex/*` com qualquer mudança é reprovada.

## 2.7.1 — 2026-12-02

### Documentação

- README: seção "Atualizar" (kit clonado: `git pull` + `npm install`; kit como dependência: `npm install ...#versão`).
- `docs/primeiros-passos.md`, seção 8: ver o que vem antes de aplicar, atualizar com alterações locais (`git stash`) e resolver conflito.
- `docs/usar-como-dependencia.md`: exemplos com a `v2.7.0`.

## 2.7.0 — 2026-12-02

### Novo: menu lateral de filtros no emulador

- `npm run emular` (e o `npm run dev` da stack jsp) abre `http://127.0.0.1:5299/` com os filtros do componente à esquerda e a página à direita, como no ERP.
  - Escolher, por exemplo, "Empresas = 2" e clicar em Aplicar manda o valor pelo `id` do campo, igual ao ERP. Antes, era preciso descobrir o `id` e passar `--param`.
  - Com o menu, valem só os valores do menu, como no ERP.
  - Uma caixa no rodapé do menu mostra o mesmo filtro como `--param`.
- Os campos vêm do XML do componente:
  - `dashboards/NOME/componente.xml`, colado do Construtor;
  - ou `--componente N`, que lê `TSIGDG.CONFIG` do componente N pela API (só leitura) e salva o arquivo;
  - sem XML, o menu usa os nomes que o JSP lê.
- Tipos de campo:
  - período: duas datas (`ID.INI`/`ID.FIN`);
  - `multiList` com `<expression type="SQL">`: caixas com as opções do próprio SELECT (só leitura);
  - inteiro e cadastro: campo numérico.
- O terminal lista o menu com os rótulos (`P_X (Empresas)`), e o aviso de `--param` não usado sugere esses nomes.
- `componente.xml` fica fora do `.zip`. O build confere se o `entryPoint` do XML bate com a entrada do pacote.

### Novo: um comando para a stack jsp

- `npm run dev -- fiscal` faz tudo:
  - gera o pacote;
  - acha no ERP o componente que usa a mesma entrada (`entryPoint`; se houver vários, desempata pelo título da página);
  - grava `"componente": N` no `dashboard.json` e lê o XML do ERP a cada execução, com cópia em `componente.xml`;
  - abre o navegador no menu lateral.
- Ao salvar um arquivo do dashboard, o pacote é refeito (inclusive o `build` do `dashboard.json`) e o componente recarrega com os mesmos filtros. Se o pacote não passar na verificação, o motivo aparece no menu.
- `--componente N` só é preciso quando o kit avisa que achou vários componentes ou nenhum.
- `emular` também abre o navegador. `--sem-navegador` (ou `SEM_NAVEGADOR=1`, como no Vite) desliga.

## 2.6.1 — 2026-12-02

### Documentação

- `README.md` enxuto: só os comandos de instalação e de cada stack, com um comentário por comando, e links para `docs/`.
- O que saiu do README foi para `docs/`:
  - `docs/stacks.md`: o que o `novo` cria, trocar o nome da entrada, trazer um arquivo que já existe;
  - `docs/publicar-no-erp.md#testar-na-sua-máquina`: parâmetros na sua máquina e o aviso do emulador.

## 2.6.0 — 2026-12-02

### Documentação reescrita

- `README.md` com o passo a passo de cada stack (vite, jsp, html): criar, ver com dados reais, gerar, testar e publicar.
- Novas seções no README:
  - "Como digitar os comandos": o que é o `--`; o nome é o da pasta; nada de `<` `>`.
  - "A pasta do dashboard e o `dashboard.json`": o que o `novo` cria; como trocar o nome da entrada (`painel.jsp`); como trazer um JSP que já existe.
  - "Parâmetros do componente": o nome do `--param` é o mesmo do código; período e lista.
- `docs/primeiros-passos.md`: tabela Windows (PowerShell e Prompt de Comando) × macOS/Linux para copiar o `.env`, fixar porta e o `--` no PowerShell; novos problemas comuns.
- Exemplos com nomes concretos em toda a documentação, sem `<nome>` e sem comentário na linha do comando (o Prompt de Comando repassa o `#` como argumento).

### Novo

- `npm run dev` funciona na stack jsp: gera o pacote e abre no emulador, com dados reais (`--param` aceito). Sem recarga automática.
- `npm run emular` lista os parâmetros que o pacote lê (`:X`, `${X}`, `request.getAttribute("X")`). Também avisa quando um `--param` não é lido por nenhuma página. Exemplo: `--param CODEMP=2` num JSP que filtra por `:EMPRESAS` não muda o resultado, e antes não havia aviso.
- O `novo` mostra os arquivos criados, o que é o `dashboard.json` e os próximos passos da stack.

### Mensagens mais claras

- Quando o npm fica com as opções do kit (faltou o `--`, ou o PowerShell o removeu), o comando para e mostra como digitar (`npm.cmd` no PowerShell). Antes, a opção sumia em silêncio: por exemplo, `--stack jsp` criava um dashboard vite.
- Nome digitado com `< >` ou `[ ]` (copiado da documentação): o comando para e mostra o nome certo.
- Stack jsp com o arquivo de entrada renomeado sem mudar `"entrada"`: o build diz qual arquivo existe e o que mudar.
- Pasta em `dashboards/` sem `dashboard.json`: diz que falta o arquivo e mostra um exemplo, em vez de "não encontrado".

## 2.5.1 — 2026-11-25

### Correção

- `npm run emular` sem `--porta` falhava com "portaLivre is not defined": faltava o import em `lib/comandos/emular.mjs`.
- Teste novo (`test/comandos.test.mjs`): todo comando importa de `lib/projeto.mjs` o que usa.

## 2.5.0 — 2026-11-24

### Novo: vários painéis ao mesmo tempo

- `dev`, `proxy` e `emular` escolhem a primeira porta livre (proxy a partir de 8787, emulador a partir de 5299) em vez de falhar quando outro painel já está aberto em outro terminal. O Vite já fazia isso; agora ele aponta para o proxy certo.
- Porta fixa continua possível: `PORTA_PROXY` no ambiente (dev/proxy) ou `--porta` (proxy/emular); nesse caso, porta ocupada é erro, como antes.

## 2.4.0 — 2026-11-19

### Novo: moldura escolhida no build

- `npm run build -- <nome> --sem-moldura` grava `<meta name="sankhya-kit-moldura" content="esconder">` na entrada do pacote; `--sem-moldura=tudo` esconde também o menu do gráfico. O dashboard chama `aplicarMolduraDoBuild()` (`sankhya-kit/erp.js`) uma vez; sem a opção, nada muda.
- `dentroDoErp()`: diz se o dashboard está numa janela do ERP (para reservar espaço ao menu do gráfico, que fica por cima do canto superior direito).
- Validado no ERP: `esconderMoldura()` esconde filtros e barra de ícones para usuário sem DBExplorer e mantém "Imprimir Gráfico".

## 2.3.0 — 2026-11-19

### Novo: esconder a moldura do ERP

- `esconderMoldura()` em `sankhya-kit/erp.js` esconde o painel lateral de filtros e a barra de ícones da janela do dashboard, mantendo o menu do gráfico ("Imprimir Gráfico"); `menuGrafico: true` esconde também o menu. Só visual, sem consulta ao banco: funciona para usuários sem DBExplorer.
- Diferente de `JX.removerFrame()`, procura só em volta do próprio componente (não mexe em outras abas) e nunca esconde um elemento que contém o componente.
- Seletores em `MOLDURA`; no fim das tentativas, o console mostra quantos elementos de cada tipo foram encontrados.

## 2.2.0 — 2026-11-17

### Novo: consultas no servidor, para usuários sem permissão no DBExplorer

- `consultasServidor` no `dashboard.json` aponta para um módulo com o SQL do dashboard, com nome para cada consulta. O build gera `dados.jsp` (`<snk:query>`), e `consultarServidor` / `consultarServidorLote` (`sankhya-kit/dados.js`) pedem as consultas pelo nome. Guia: [consultas no servidor](docs/consultas-no-servidor.md).
- Segurança: o SQL fica fixo no pacote e todo valor vindo do navegador é convertido a número no próprio JSP. O build recusa SQL que não seja `SELECT`/`WITH`, com `;`, EL ou tags JSP.
- `npm run dev` executa o mesmo `dados.jsp` no proxy local (`GET /api/dados`). O emulador também: `paramValues` e a entrada do `dashboard.json` como página inicial.
- Diagnóstico: **T6** testa esse caminho no ERP, com o usuário logado, e confere que valor não numérico é recusado.
- Exemplos e textos sem nomes de painéis de empresas.

## 2.1.0 — 2026-11-17

### Novo: o emulador executa o lado do servidor

- **`npm run emular`** executa o JSP com dados reais: `<snk:query>`, JSTL `c:` (`out`, `set`, `remove`, `if`, `choose`, `forEach`, `forTokens`, `catch`, `url`), expressões `${...}` e o trecho `<% if (request.getAttribute("X") != null) { out.print("..."); } %>`. Erro de consulta fora de `<c:catch>` dá 500, como no ERP. Recurso não suportado para com uma mensagem clara (nunca é ignorado).
- Parâmetros do componente por `--param NOME=valor` (repetível; `PERIODO.INI=...` para período), pela URL ou por `parametros.json` no dashboard. `${CODUSU_LOG}` e `${BASE_FOLDER}` preenchidos.
- **`openApp` simulado:** mostra um aviso na página e registra a tela e a chave no terminal. No diagnóstico, T3 mostra `openApp=function (emulado)` e T5 passa a rodar de verdade.
- Testes automáticos (`npm test`) do avaliador de expressões e do intérprete de JSP.
- Diferenças em relação ao ERP documentadas em [debug e logs](docs/debug-e-logs.md#1-antes-de-subir-emular-e-verificar).

## 2.0.0 — 2026-11-17

Primeira versão validada dentro de um ERP real. **Exige ajustes** em dashboards da versão 1 (seção "Migrar da 1.x").

### Corrigido: componente não abria no ERP ("Internal Server Error")

- A entrada padrão passa a ser **`painel.jsp`**. `index.jsp` não funciona como `entryPoint` (é o nome da página principal do ERP), e o kit agora o recusa.
- O `.zip` tem **uma entrada para cada pasta** (`assets/`) antes dos arquivos, com permissões Unix, no mesmo formato dos componentes da própria Sankhya. Sem isso, o ERP respondia 500.
- Arquivos referenciados por **`${BASE_FOLDER}assets/...`**. O caminho relativo `./assets/...` não carrega no ERP, porque a página é servida em `/mge/html5component.mge`.

### Novo

- **Stacks:** `vite` (padrão), `html` (qualquer ferramenta de front-end) e `jsp` (SQL no servidor com `<snk:query>`), escolhidas no `dashboard.json` de cada dashboard.
- **`npm run diagnostico`:** pacote de testes em camadas (t1–t5 + o dashboard) com a página `diagnostico.jsp`, que roda todos e gera um relatório para copiar.
- **`npm run emular`:** serve um `.zip` como o ERP serve, na sua máquina, com dados reais (500 para `index.jsp`, 404 para caminho relativo).
- **`npm run verificar`:** confere qualquer `.zip` (inclusive de fora do kit); `--consertar` refaz as entradas de pasta.
- **`sankhya-kit/erp.js`:** `abrirTela(TELAS.CENTRAL_NOTAS, { NUNOTA })` abre uma tela nativa no registro (`window.openApp`).
- O kit pode ser usado **como dependência** de outro projeto: CLI `sankhya-dash`, imports `sankhya-kit/...`.
- Uso automático do proxy corporativo (`HTTPS_PROXY`) pelo Node nos comandos que acessam a API.
- Documentação em `docs/`, incluindo o guia de [debug e logs](docs/debug-e-logs.md), e o modelo de issue "Problema no ERP".

### Migrar da 1.x

1. `dashboards/shared/` passou para `runtime/` no kit. Nos dashboards, troque os imports:
   `'../shared/dados.js'` → `'sankhya-kit/dados.js'` (o mesmo para `parametros.js`).
2. No `style.css`, remova a linha `@source "../shared";`.
3. Gere o `.zip` de novo e, **no XML do componente, troque `entryPoint="index.jsp"` por `entryPoint="painel.jsp"`**.
4. `build/` deu lugar a `bin/` + `lib/`. Os comandos `npm run dev|build|novo|proxy` continuam com os mesmos nomes.

## 1.0.0

Versão inicial: stack vite, proxy local em Node, build para `index.jsp` + `.zip`.
