# Sankhya Dashboards Kit

Kit para criar, testar e empacotar dashboards HTML5 do **Construtor de Componentes de BI** do Sankhya. Você escreve o dashboard numa pasta, vê o resultado na sua máquina com dados reais do ERP e o kit gera o `.zip` no formato que o ERP aceita. Ele recusa o que já se sabe que dá erro no ERP: entrada `index.jsp`, caminho relativo, zip sem entrada de pasta, segredos no pacote.

- [1. Instalar (uma vez)](#1-instalar-uma-vez)
- [2. Como digitar os comandos](#2-como-digitar-os-comandos)
- [3. Escolher a stack](#3-escolher-a-stack)
- [4. Passo a passo por stack](#4-passo-a-passo-por-stack): [vite](#stack-vite) · [jsp](#stack-jsp) · [html](#stack-html)
- [5. A pasta do dashboard e o `dashboard.json`](#5-a-pasta-do-dashboard-e-o-dashboardjson)
- [6. Parâmetros do componente (empresa, período...)](#6-parâmetros-do-componente-empresa-período)
- [7. Todos os comandos](#7-todos-os-comandos)
- [8. Documentação](#8-documentação)

## 1. Instalar (uma vez)

Precisa do **Node.js 20.19 ou mais recente** (confira com `node -v`). Não precisa de Python, Java nem servidor.

```
git clone https://github.com/C0ffiz/sankhya-dashboards-kit.git
cd sankhya-dashboards-kit
npm install
```

Crie o `.env`, onde ficam as credenciais da API do Sankhya. O comando muda conforme o sistema:

| Sistema e terminal | Comando |
|---|---|
| macOS ou Linux | `cp .env.example .env` |
| Windows, PowerShell (o terminal padrão do Windows 10/11 e do VS Code) | `Copy-Item .env.example .env` |
| Windows, Prompt de Comando (cmd) | `copy .env.example .env` |

Abra o `.env` num editor e preencha as quatro variáveis ([o que é cada uma](docs/primeiros-passos.md#3-configurar-o-env)). Ele nunca vai para o GitHub nem para o pacote do ERP.

Para usar o kit dentro de outro projeto, em vez de clonar: [Usar como dependência](docs/usar-como-dependencia.md). Os comandos são os mesmos.

## 2. Como digitar os comandos

Todos os comandos rodam na **raiz do projeto** (a pasta com `package.json` e `.env`) e têm esta forma:

```
npm run dev -- vendas --param CODEMP=2
        │   │  │      └─ opções (algumas são opcionais)
        │   │  └─ nome do dashboard = nome da pasta dentro de dashboards/
        │   └─ separa o que é do npm do que é do kit: não esqueça
        └─ o comando
```

- **`vendas` é só um exemplo.** Troque pelo nome da sua pasta e digite sem nenhum sinal: `npm run dev -- fiscal`. Nunca `npm run dev -- <fiscal>`: em todos os terminais, `<` e `>` são redirecionamento e o comando falha.
- O nome é sempre o da pasta (`dashboards/fiscal/` → `fiscal`), não o nome do arquivo `.jsp` nem o título do painel.
- Os comandos são iguais no Windows, no macOS e no Linux. Única exceção: **no PowerShell, o `--` às vezes some** antes de chegar ao npm, e as opções (`--stack`, `--param`) se perdem. O kit percebe e avisa. Se acontecer, troque `npm` por `npm.cmd` (`npm.cmd run novo -- fiscal --stack jsp`) ou use o Prompt de Comando.

## 3. Escolher a stack

A stack é o jeito de fazer o dashboard. Ela é escolhida ao criar e fica gravada no `dashboard.json` da pasta.

| Stack | Use quando | Onde roda o SQL | Como você vê o resultado |
|---|---|---|---|
| **`vite`** (padrão) | dashboard novo, em JavaScript, com Tailwind e ECharts prontos | no navegador, com a permissão do usuário logado | preview ao vivo, que recarrega ao salvar |
| **`jsp`** | os usuários não têm permissão de consulta pelo navegador (DBExplorer), ou você já tem um painel em JSP | no servidor do ERP (`<snk:query>`) | no emulador, que abre o pacote como o ERP abriria |
| **`html`** | o front-end é feito com outra ferramenta (React, Vue, Svelte, um gerador próprio) | no navegador | o servidor de desenvolvimento da sua ferramenta |

Na dúvida, comece pela `vite`. Se depois os usuários comuns não conseguirem consultar, ela também pode rodar o SQL no servidor: [consultas no servidor](docs/consultas-no-servidor.md).

## 4. Passo a passo por stack

Nos exemplos abaixo, troque `vendas`, `fiscal` e `painel-react` pelo nome que você quiser (letras minúsculas, números e hífen).

### Stack vite

1. **Criar:**
   ```
   npm run novo -- vendas
   ```
   Cria `dashboards/vendas/` com `index.html`, `main.js`, `style.css`, `parametros.json` e `dashboard.json`.
2. **Ver com dados reais:**
   ```
   npm run dev -- vendas
   ```
   O terminal mostra o endereço (normalmente `http://127.0.0.1:5173`); abra no navegador. Edite `main.js`, `index.html` e `style.css`: a página recarrega sozinha. Para parar, `Ctrl+C`.
3. **Parâmetros do ERP** (empresa, período): os valores de teste ficam em `parametros.json`. Para trocar sem editar, use a URL: `http://127.0.0.1:5173/?CODEMP=2`.
4. **Gerar o pacote:**
   ```
   npm run build -- vendas
   ```
   Gera `dist-sankhya/vendas.zip`, já verificado, e mostra o XML do componente.
5. **Testar como o ERP abre** (opcional, recomendado):
   ```
   npm run emular -- vendas
   ```
6. **Publicar:** [Publicar no ERP](docs/publicar-no-erp.md).

Como consultar dados, usar parâmetros, gráficos e abrir telas do ERP: [Criar um dashboard (stack vite)](docs/criar-dashboard.md).

### Stack jsp

1. **Criar:**
   ```
   npm run novo -- fiscal --stack jsp
   ```
   Cria `dashboards/fiscal/` com `painel.jsp`, `estilo.css` e `dashboard.json`. Já tem um JSP pronto? Veja [Trazer um arquivo que já existe](#trazer-um-arquivo-que-já-existe).
2. **Editar** `dashboards/fiscal/painel.jsp`: o SQL vai dentro de `<snk:query>`, e os arquivos do pacote são carregados por `${BASE_FOLDER}arquivo` ([regras da stack jsp](docs/stacks.md#stack-jsp)).
3. **Ver com dados reais:**
   ```
   npm run dev -- fiscal
   ```
   Gera o pacote e abre no emulador, que executa o JSP como o ERP executaria (`<snk:query>`, JSTL), com dados reais. O terminal mostra o endereço. **Não recarrega sozinho:** depois de editar, pare com `Ctrl+C` e rode de novo.
4. **Parâmetros do componente:** passe com `--param`, usando **o mesmo nome que o JSP usa**:
   ```
   npm run dev -- fiscal --param EMPRESAS=2 --param PERIODO.INI=01/10/2026 --param PERIODO.FIN=31/10/2026
   ```
   Detalhes e armadilhas na [seção 6](#6-parâmetros-do-componente-empresa-período).
5. **Gerar o pacote:**
   ```
   npm run build -- fiscal
   ```
6. **Publicar:** [Publicar no ERP](docs/publicar-no-erp.md). O `entryPoint` do XML é o nome do arquivo `.jsp` (campo `"entrada"` do `dashboard.json`).

### Stack html

1. **Criar:**
   ```
   npm run novo -- painel-react --stack html
   ```
2. **Trazer o projeto** da sua ferramenta para `dashboards/painel-react/` e preencher o `dashboard.json`:
   ```json
   { "stack": "html", "entrada": "painel.jsp", "build": "npm run build", "pasta": "dist", "dev": "npm run dev" }
   ```
   - `build`: comando que gera os arquivos finais (rodado dentro da pasta do dashboard);
   - `pasta`: onde fica o `index.html` gerado (`dist`, `build`...);
   - `dev`: o servidor de desenvolvimento da ferramenta (opcional).
3. **Configurar a ferramenta para caminhos relativos** (Vite: `base: './'`; Create React App: `"homepage": "."`; Angular: `--base-href ./`) e não deixar JS nem CSS dentro do `index.html`.
4. **Ver com dados reais:**
   ```
   npm run dev -- painel-react
   ```
   Roda o `dev` da ferramenta junto com o proxy de dados do kit. Encaminhe `/api` do seu servidor para o endereço do proxy que o terminal mostra ([detalhes](docs/stacks.md#stack-html)).
5. **Gerar e testar:**
   ```
   npm run build -- painel-react
   npm run emular -- painel-react
   ```
6. **Publicar:** [Publicar no ERP](docs/publicar-no-erp.md).

## 5. A pasta do dashboard e o `dashboard.json`

Cada dashboard é uma pasta dentro de `dashboards/`. O `npm run novo` só copia um modelo para lá; você pode criar a pasta à mão.

```
dashboards/
  fiscal/                ← o nome da pasta é o que você digita nos comandos (npm run dev -- fiscal)
    dashboard.json       ← diz a stack e o nome do arquivo de entrada no ERP
    painel.jsp           ← stack jsp: a página. Nas stacks vite e html, a página é o index.html
    estilo.css
```

O que faz a pasta ser um dashboard é o `dashboard.json`:

```json
{ "stack": "jsp", "entrada": "painel.jsp" }
```

| Campo | O que é |
|---|---|
| `stack` | `vite`, `jsp` ou `html` |
| `entrada` | nome do arquivo de entrada **dentro do `.zip`**. É o que vai no `entryPoint` do XML do componente. Padrão: `painel.jsp`. **Nunca `index.jsp`**: o ERP responde "Internal Server Error" |

Outros campos opcionais (`build`, `pasta`, `ignorar`, `jx`, `consultasServidor`): [Stacks](docs/stacks.md#dashboardjson).

### Trocar o nome da entrada (`painel.jsp`)

- **Stack jsp:** renomeie o arquivo **e** mude `"entrada"` para o mesmo nome. Ex.: arquivo `fiscal.jsp` e `{ "stack": "jsp", "entrada": "fiscal.jsp" }`. Se mudar só um dos dois, o build avisa qual está faltando.
- **Stacks vite e html:** não existe `painel.jsp` na pasta; o build o gera a partir do `index.html`. Mude só o `"entrada"`.
- Depois, use o mesmo nome no `entryPoint` do XML do componente. O build mostra o XML pronto.

### Trazer um arquivo que já existe

Para um JSP feito fora do kit (por outra pessoa, por um gerador), não precisa do `novo`:

1. Crie a pasta `dashboards/fiscal/` e coloque o `.jsp` (e os arquivos que ele carrega).
2. Crie `dashboards/fiscal/dashboard.json` com o nome do arquivo em `"entrada"`:
   ```json
   { "stack": "jsp", "entrada": "dashboard.jsp" }
   ```
3. `npm run dev -- fiscal` para ver com dados reais, `npm run build -- fiscal` para gerar o `.zip`.

Se o JSP é gerado por um script (ex.: `python gerar.py`), ponha o comando em `"build"` e a pasta de saída em `"pasta"`: [exemplo](docs/stacks.md#stack-jsp). Sem `dashboard.json`, o kit só reconhece a pasta se ela tiver um `index.html` (e a trata como stack `vite`).

## 6. Parâmetros do componente (empresa, período...)

No ERP, os parâmetros são declarados no XML do componente (`<parameter id="...">`) e o ERP pede os valores ao abrir. Cada um chega à página com o **`id`** do XML. Na sua máquina, você passa os valores com o mesmo nome.

| Onde o dashboard lê | Exemplo no código | Como testar na sua máquina |
|---|---|---|
| Stack vite | `lerParametros().CODEMP` | `parametros.json` ou a URL do dev (`?CODEMP=2`) |
| Stack jsp, no SQL | `:CODEMP` dentro do `<snk:query>` | `npm run dev -- fiscal --param CODEMP=2` |
| Stack jsp, no HTML | `${CODEMP}` ou `request.getAttribute("CODEMP")` | o mesmo `--param` |

- **O nome tem que ser igual ao do código.** Se o SQL diz `CAB.CODEMP IN (:EMPRESAS)`, o parâmetro é `EMPRESAS`: use `--param EMPRESAS=2`. `--param CODEMP=2` não filtra nada e o painel traz todas as empresas. Ao abrir, o emulador mostra os parâmetros que o pacote lê e avisa quando um `--param` não é usado:
  ```
  [emular] parâmetros que o pacote lê: EMPRESAS, PERIODO.FIN, PERIODO.INI
  [emular] AVISO: --param CODEMP não é lido por nenhuma página do pacote e não muda o resultado.
  ```
- **Período** (`metadata="datePeriod"`): o parâmetro `PERIODO` vira `:PERIODO.INI` e `:PERIODO.FIN`. Passe os dois: `--param PERIODO.INI=01/10/2026 --param PERIODO.FIN=31/10/2026`.
- **Lista** (várias empresas): `--param EMPRESAS=1,2`.
- **Datas:** `DD/MM/AAAA` ou `AAAA-MM-DD`.
- O XML com `<prompt-parameters>` está em [Publicar no ERP](docs/publicar-no-erp.md#parâmetros).

## 7. Todos os comandos

| Comando (exemplo) | Para quê | Stacks |
|---|---|---|
| `npm run novo -- vendas` | Cria `dashboards/vendas/` a partir de um modelo. Para outra stack: `--stack jsp` ou `--stack html` | todas |
| `npm run dev -- vendas` | vite e html: preview ao vivo com dados reais. jsp: gera o pacote e abre no emulador | todas |
| `npm run build -- vendas` | Gera `dist-sankhya/vendas.zip`, verificado. `--sem-moldura` esconde os filtros laterais e a barra de ícones do ERP | todas |
| `npm run emular -- vendas` | Abre o `.zip` como o ERP abre, com dados reais (`<snk:query>`, JSTL, `openApp` simulado). `--param X=valor` | todas |
| `npm run verificar -- pasta/painel.zip` | Confere um `.zip` feito fora do kit. `--consertar` refaz as entradas de pasta | — |
| `npm run diagnostico -- vendas` | Pacote de testes para quando o componente não abre no ERP | todas |
| `npm run proxy` | Sobe só o proxy de dados, para quem usa servidor de dev próprio | html |

## 8. Documentação

| Documento | Quando ler |
|---|---|
| [Primeiros passos](docs/primeiros-passos.md) | O que vai no `.env`, rede com proxy, problemas na instalação |
| [Criar um dashboard (stack vite)](docs/criar-dashboard.md) | Consultar dados, parâmetros, gráficos, abrir telas do ERP, esconder a moldura |
| [Stacks](docs/stacks.md) | Detalhes de cada stack e todos os campos do `dashboard.json` |
| [Consultas no servidor](docs/consultas-no-servidor.md) | Stacks vite e html para usuários sem DBExplorer |
| [Publicar no ERP](docs/publicar-no-erp.md) | Construtor de Componentes de BI, XML do componente, parâmetros |
| [Debug e logs](docs/debug-e-logs.md) | **O componente não abre ou não traz dados**: emulador, diagnóstico, logs, erros conhecidos |
| [Usar como dependência](docs/usar-como-dependencia.md) | Usar o kit dentro de outro projeto e receber as correções |
| [Segurança](docs/seguranca.md) | Credenciais, proxy, o que nunca fazer |
| [CHANGELOG](CHANGELOG.md) | O que mudou em cada versão |

Encontrou um problema? Abra uma issue com o modelo **"Problema no ERP"** e cole o relatório do diagnóstico.

<details>
<summary>Estrutura do repositório</summary>

```
bin/sankhya-dash.mjs     CLI única (os scripts npm chamam ela)
lib/                     build, pacote (.zip + verificação), regras do JSP, emulador, comandos
proxy/                   proxy local SÓ de desenvolvimento: SQL → API do Sankhya com o .env (só leitura)
runtime/                 código que roda no navegador: dados.js, parametros.js, erp.js, SankhyaJX
modelos/                 modelos de dashboard (vite, jsp, html) e as páginas do diagnóstico
docs/                    documentação
dashboards/              seus dashboards (cada pasta é um)
dist-sankhya/            saída do build (não versionada)
```

</details>
