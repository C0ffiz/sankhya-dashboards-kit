# Primeiros passos

Os comandos de instalação estão no [README](../README.md#instalar). Aqui estão os detalhes: o que vai no `.env`, as diferenças entre Windows, macOS e Linux, e o que fazer quando algo falha.

## 1. Pré-requisitos

- **Node.js 20.19 ou mais recente** (recomendado: 22 LTS). Confira com `node -v`.
- Acesso à **API do Sankhya** (gateway), com as credenciais do passo 3.
- Para publicar: usuário no ERP com acesso ao **Construtor de Componentes de BI**. Para testar sem burocracia, use a **base de testes** (veja [Publicar no ERP](publicar-no-erp.md)).

Não é preciso Python, Java nem servidor local.

## 2. Instalação

```
git clone https://github.com/C0ffiz/sankhya-dashboards-kit.git
cd sankhya-dashboards-kit
npm install
```

Para usar o kit dentro de outro projeto, em vez de clonar: [Usar como dependência](usar-como-dependencia.md).

## 3. Configurar o `.env`

O `.env` guarda as credenciais da API. Ele só é lido na sua máquina, pelo proxy de desenvolvimento, pelo emulador e pela varredura de segredos do build. **Nunca** vai para o GitHub (está no `.gitignore`) nem para o pacote do ERP.

Crie a partir do modelo, na raiz do projeto:

| Sistema e terminal | Comando |
|---|---|
| macOS ou Linux | `cp .env.example .env` |
| Windows, PowerShell | `Copy-Item .env.example .env` |
| Windows, Prompt de Comando (cmd) | `copy .env.example .env` |

Depois abra o `.env` num editor e preencha:

| Variável | O que é |
|---|---|
| `SANKHYA_BASE_URL` | Endereço da API, sem barra no final. Normalmente `https://api.sankhya.com.br`. |
| `SANKHYA_CLIENT_ID` | Client ID do aplicativo cadastrado no Portal do Desenvolvedor Sankhya. |
| `SANKHYA_CLIENT_SECRET` | Client Secret desse aplicativo. |
| `SANKHYA_X_TOKEN` | Token de integração (X-Token) gerado no ERP para esse aplicativo. |

Se você não tem essas credenciais, peça ao administrador do Sankhya. Prefira um aplicativo com **acesso só de leitura** às tabelas que os dashboards consultam.

## 4. Testar a conexão

```
npm run novo -- exemplo
npm run dev -- exemplo
```

O terminal mostra o endereço (normalmente `http://127.0.0.1:5173`). Abra no navegador: deve aparecer a lista de empresas (`TSIEMP`) do seu ERP. O terminal mostra cada consulta, com tempo, status e número de linhas. Para parar, `Ctrl+C`. Depois do teste, pode apagar a pasta `dashboards/exemplo/`.

## 5. Windows, macOS e Linux

Os comandos `npm run ...` são iguais nos três. As diferenças:

| Situação | macOS / Linux | Windows, PowerShell | Windows, Prompt de Comando |
|---|---|---|---|
| Copiar o `.env` | `cp .env.example .env` | `Copy-Item .env.example .env` | `copy .env.example .env` |
| Opções depois do `--` | funcionam | às vezes o `--` some e o kit avisa que "o npm ficou com --stack/--param": use `npm.cmd run ...` | funcionam |
| Fixar uma porta (raro: o kit já escolhe uma livre) | `PORTA_PROXY=8788 npm run dev -- vendas` | `$env:PORTA_PROXY=8788; npm run dev -- vendas` | `set PORTA_PROXY=8788` e, na linha seguinte, `npm run dev -- vendas` |
| Parar um comando | `Ctrl+C` | `Ctrl+C` | `Ctrl+C` (confirme com `S`) |
| Caminho de um `.zip` | `dist-sankhya/vendas.zip` | `dist-sankhya\vendas.zip` ou com `/` | `dist-sankhya\vendas.zip` ou com `/` |

Em todos: nada de `<` `>` nos comandos (são redirecionamento). Onde a documentação diz `vendas`, digite o nome da sua pasta.

## 6. Rede com proxy corporativo

Se a sua rede exige proxy (variável `HTTPS_PROXY` definida), o kit liga sozinho o suporte do Node a ele (`NODE_USE_ENV_PROXY=1`, Node 22.21 ou mais recente). Em versões mais antigas do Node, atualize-o ou configure o proxy no sistema.

## 7. Problemas na instalação

| Sintoma | Causa provável |
|---|---|
| `Credenciais ausentes no .env: ...` | O `.env` não existe na raiz ou tem variável vazia. Refaça o passo 3. |
| `SANKHYA_BASE_URL precisa começar com https://` | URL sem `https://`. |
| `Falha na autenticação (HTTP 401/403)` | Client ID, Client Secret ou X-Token errados, ou aplicativo sem permissão. |
| `Falha ao contatar o Sankhya: fetch failed (ENOTFOUND)` | Sem internet, URL errada ou proxy corporativo (veja acima). |
| `O npm ficou com --stack ... e não repassou ao kit` | Faltou o `--` depois do comando, ou o PowerShell o removeu. Veja a tabela da seção 5. |
| `"<vendas>" é o modelo da documentação` | Digite o nome sem `<` `>`: `npm run dev -- vendas`. |
| `Dashboard "x" não encontrado` | O nome não é o de uma pasta em `dashboards/`. A mensagem lista os disponíveis. |
| `a pasta dashboards/x/ existe, mas não tem dashboard.json` | Crie o `dashboard.json` ([como](stacks.md#trazer-um-arquivo-que-já-existe)). |
| `Não foi possível usar a porta ...` | A porta fixada em `PORTA_PROXY` (ou `--porta`) está em uso. Tire a variável: o kit escolhe uma livre. |
| Erro do Oracle (ex.: `ORA-00942`) | O SQL chegou ao ERP: corrija a consulta ou a permissão do usuário da API. |

Problemas **dentro do ERP** (componente não abre, sem dados): [Debug e logs](debug-e-logs.md).

## 8. Atualizar o kit

Os comandos são iguais no Windows (PowerShell ou Prompt de Comando), no macOS e no Linux. Rode na pasta do kit clonado.

**Caso normal** (sem alterações locais):

```
git checkout main
git pull
npm install
```

O `npm install` só é necessário quando o `package.json` mudou, mas não atrapalha rodar sempre.

**Ver o que vem antes de aplicar:**

```
# baixa as novidades sem mexer nos seus arquivos
git fetch

# lista os commits que o GitHub tem e você ainda não
git log --oneline main..origin/main
```

**Com alterações locais** (o `git status` lista arquivos modificados):

```
# guarda as alterações de lado
git stash

# atualiza
git pull

# devolve as alterações por cima da versão nova
git stash pop
```

**Conflito** (o `git pull` ou o `git stash pop` avisa):
1. O `git status` lista os arquivos em conflito.
2. Em cada um, escolha entre o seu trecho e o que veio do GitHub, entre as marcas `<<<<<<<` e `>>>>>>>`.
3. Rode `git add` em cada arquivo resolvido.
4. Depois de um `git pull`, finalize com `git commit`.

**Kit como dependência de outro projeto:** não use `git pull`, porque o kit fica em `node_modules`. Na raiz do projeto, rode `npm install github:C0ffiz/sankhya-dashboards-kit#v2.7.0` com a versão desejada ([detalhes](usar-como-dependencia.md#atualizar-o-kit-no-projeto)). O [CHANGELOG](../CHANGELOG.md) diz o que mudou em cada versão.
