# Serviços de leitura do ERP

Alguns dados não estão no banco, só na memória do servidor: quem está conectado agora, licenças em uso. As telas do ERP os buscam chamando um serviço. O dashboard pode chamar os mesmos serviços, **só os da lista de leitura do kit**, na sessão de quem o abre.

| Serviço | Módulo | O que traz | Tela do ERP |
|---|---|---|---|
| `SessionManagerSP.getCoreSessions` | `mge` | sessões abertas: usuário, grupo, máquina, navegador, login, última atividade, tempo parado e limite de inatividade | Administração do Servidor |
| `SasConsoleSP.getSummary` | `sasserver` | licenças por grupo (total e em uso, por módulo) e quem ocupa cada uma, com os módulos e telas abertas | Gestão de Licenças |

A lista fica em `SERVICOS_LEITURA` (`runtime/servicos.js`). O dashboard, o proxy de desenvolvimento e o emulador recusam qualquer outro serviço. Um serviço só entra na lista depois de conferido que não grava nada.

## Usar

1. Declare no `dashboard.json`:
   ```json
   { "servicos": ["SessionManagerSP.getCoreSessions", "SasConsoleSP.getSummary"] }
   ```
   O build recusa nome fora da lista.
2. No dashboard:
   ```js
   import { consultarServico } from 'sankhya-kit/servicos.js';

   const corpo = await consultarServico('SessionManagerSP.getCoreSessions');
   const sessoes = [].concat(corpo.SESSIONS?.SESSION ?? []); // um só item vem como objeto, não lista
   ```
   Devolve o `responseBody` (objeto). Erro do Sankhya vira `Error` com a mensagem dele.

## Quem pode ver

O serviço roda com as permissões de quem abre o dashboard. Essas telas costumam ser só do administrador: para os outros usuários o serviço responde erro, e o dashboard deve mostrar isso (e não quebrar). Restrinja o componente ao grupo que pode ver esses dados (eles mostram nomes, máquinas e o que cada um tem aberto).

## Serviços do `sasserver`

O `sasserver` é outra aplicação no mesmo endereço e não recebe a sessão pelo cookie: a tela do ERP passa a sessão do mge na URL (`mgeSession`). Quando o dashboard declara um serviço do `sasserver`, o build grava na entrada:

```html
<meta name="snk-sessao" content="${pageContext.session.id}">
```

e `consultarServico` a usa. Sem a declaração, nada disso entra no pacote. Stack `jsp` (entrada escrita à mão): escreva essa `<meta>` você mesmo.

## Desenvolvimento e emulador

- `npm run dev`: `POST /api/servico` no proxy local, pela API Gateway com as credenciais do `.env`. A sessão é a do usuário da API, não a sua.
- `npm run emular`: `/<módulo>/service.sbr` com o mesmo executor.
- A API Gateway **não atende o `sasserver`** ("Não autorizado"): no dev e no emulador esses serviços respondem erro. Trate o erro no dashboard e teste no ERP (base de testes).
- Cada chamada pela API Gateway abre uma sessão do usuário da API, que aparece na lista de sessões até expirar.
