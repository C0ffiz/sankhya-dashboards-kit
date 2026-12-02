# Sankhya Dashboards Kit

Cria, testa e empacota dashboards HTML5 do **Construtor de Componentes de BI** do Sankhya. Requer Node.js 20.19+.

## Instalar

```
git clone https://github.com/C0ffiz/sankhya-dashboards-kit.git
cd sankhya-dashboards-kit
npm install
```

Crie o `.env` e preencha as [credenciais da API](docs/primeiros-passos.md#3-configurar-o-env):

```
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env

# Windows (Prompt de Comando)
copy .env.example .env
```

## Como ler os comandos

```
npm run dev -- vendas --param CODEMP=2
        │   │  │      └─ opções do comando, quando precisar (aqui: o valor do parâmetro CODEMP)
        │   │  └─ nome da pasta do dashboard em dashboards/, sem < >
        │   └─ obrigatório: separa o que é do npm do que é do kit
        └─ comando
```

No PowerShell, se o kit avisar que "o npm ficou com" as opções, troque `npm` por `npm.cmd`.

## Comandos

### vite (padrão)

```
# cria dashboards/vendas/
npm run novo -- vendas

# preview ao vivo com dados reais (http://127.0.0.1:5173)
npm run dev -- vendas

# gera dist-sankhya/vendas.zip para o ERP
npm run build -- vendas

# abre o .zip como o ERP abre
npm run emular -- vendas
```

### jsp (SQL no servidor do ERP)

```
# cria dashboards/fiscal/ com painel.jsp
npm run novo -- fiscal --stack jsp

# gera o .zip e abre no emulador com dados reais, com o menu lateral de filtros (depois de editar: Ctrl+C e rode de novo)
npm run dev -- fiscal

# na primeira vez: traz o menu lateral do componente 188 do ERP (salva dashboards/fiscal/componente.xml)
npm run dev -- fiscal --componente 188

# o mesmo filtro pela linha de comando (o nome é o id do campo no menu lateral)
npm run dev -- fiscal --param CODEMP=2 --param PERIODO.INI=01/10/2026 --param PERIODO.FIN=31/10/2026

# gera dist-sankhya/fiscal.zip para o ERP
npm run build -- fiscal
```

Menu lateral e nomes dos parâmetros: [testar na sua máquina](docs/publicar-no-erp.md#testar-na-sua-máquina). Já tem um `.jsp`? [Trazer um arquivo que já existe](docs/stacks.md#trazer-um-arquivo-que-já-existe).

### html (outra ferramenta: React, Vue...)

```
# cria dashboards/painel-react/ (depois preencha build, pasta e dev no dashboard.json)
npm run novo -- painel-react --stack html

# servidor de dev da ferramenta + dados reais
npm run dev -- painel-react

# gera dist-sankhya/painel-react.zip para o ERP
npm run build -- painel-react
```

Detalhes: [stack html](docs/stacks.md#stack-html).

### Outros

```
# confere um .zip feito fora do kit (--consertar refaz as entradas de pasta)
npm run verificar -- pasta/painel.zip

# pacote de testes para quando o componente não abre no ERP
npm run diagnostico -- vendas
```

## Documentação

- [Primeiros passos](docs/primeiros-passos.md): `.env`, Windows × macOS/Linux, problemas na instalação
- [Stacks](docs/stacks.md): qual escolher, `dashboard.json`, trocar o nome do `painel.jsp`
- [Criar um dashboard (vite)](docs/criar-dashboard.md): consultas, parâmetros, gráficos, telas do ERP
- [Consultas no servidor](docs/consultas-no-servidor.md): vite/html para usuários sem DBExplorer
- [Publicar no ERP](docs/publicar-no-erp.md): Construtor de Componentes, XML, parâmetros
- [Debug e logs](docs/debug-e-logs.md): não abre ou não traz dados
- [Usar como dependência](docs/usar-como-dependencia.md) · [Segurança](docs/seguranca.md) · [CHANGELOG](CHANGELOG.md)
