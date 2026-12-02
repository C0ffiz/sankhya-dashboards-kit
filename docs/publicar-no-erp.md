# Publicar no ERP

## Base de testes primeiro

Em produção, cada alteração de componente pode exigir aprovação do usuário SUP na tela **Autorização de Customizações**. Na **base de testes** (normalmente `<empresa>-teste.sankhyacloud.com.br`), quem é SUP publica e testa quantas vezes precisar.

Fluxo recomendado: **base de testes → `npm run diagnostico` se algo falhar → produção**.

## Passo a passo

1. Gere o pacote (troque `vendas` pelo nome da pasta do seu dashboard):

   ```
   npm run build -- vendas
   npm run emular -- vendas
   ```

   O `emular` é opcional: abre o pacote como o ERP abriria.

2. No Sankhya: **Configurações > Avançado > Construtor de Componentes de BI**.
3. Crie um componente (ou abra o existente) e **anexe** `dist-sankhya/vendas.zip`.
4. No XML do componente, aponte o `entryPoint` para a entrada do pacote (o build mostra o XML pronto):

   ```xml
   <gadget>
     <level id="lvl_principal" description="Principal">
       <container orientacao="V" tamanhoRelativo="100">
         <html5component id="html5_principal" entryPoint="painel.jsp"/>
       </container>
     </level>
   </gadget>
   ```

   - `entryPoint` = campo `entrada` do `dashboard.json` (padrão `painel.jsp`). **Nunca `index.jsp`**.
   - `id` do `level` e do `html5component` podem ser quaisquer; o ERP gera os seus quando o componente é criado pela tela.

5. Salve e abra a pré-visualização. Para usar no dia a dia, coloque o componente num **dashboard**, publique no menu e libere para os grupos de usuários em **Controle de Acessos**.

## Atualizar uma versão

Gere o `.zip` de novo e anexe por cima do anterior. O ERP publica cada envio numa pasta nova (`${BASE_FOLDER}` muda, por exemplo `html5component/168_20261117103735/`), então o navegador não fica preso à versão antiga.

## Parâmetros

Para o ERP pedir valores (empresa, período...) antes de abrir o componente, declare `<prompt-parameters>` no XML:

```xml
<gadget>
  <prompt-parameters>
    <parameter id="CODEMP" description="Empresa" metadata="integer" required="false" keep-last="true" keep-date="false" order="0"/>
    <parameter id="PERIODO" description="Período" metadata="datePeriod" required="true" keep-last="false" keep-date="true" order="1"/>
  </prompt-parameters>
  <level id="lvl_principal" description="Principal"> ... </level>
</gadget>
```

Como chegam ao JSP: cada `<parameter id="X">` vira **atributo da requisição** com esse `id`.

| Onde | Como ler |
|---|---|
| EL no JSP (stacks vite/html, via `parametros.json`) | `${X}` → a meta `snk-param` → `lerParametros().X` |
| `<snk:query>` (stack jsp) | `:X`; período: `:X.INI` e `:X.FIN` |
| Parâmetro não declarado | chega vazio, sem erro |

### Testar na sua máquina

**Pelo menu lateral (como no ERP).** `npm run dev -- fiscal` (stack jsp) gera o pacote e abre o navegador em `http://127.0.0.1:5299/`, com os filtros à esquerda e o componente à direita. Escolha os valores e clique em **Aplicar**: a página recebe cada valor pelo `id` do campo, como o ERP faz. A caixa no rodapé do menu mostra o mesmo filtro em forma de `--param`.

- **Ao salvar um arquivo do dashboard**, o pacote é refeito e o componente recarrega com os mesmos filtros. Se o pacote não passar na verificação, o motivo aparece em vermelho no menu.
- `npm run emular -- fiscal` faz o mesmo com um `.zip` já gerado, sem vigiar os arquivos.
- Para não abrir o navegador: `--sem-navegador`.

Os campos vêm do XML do componente, nesta ordem:

| De onde | Como |
|---|---|
| Do ERP, sozinho | o kit procura o componente que usa a mesma entrada (`entryPoint`). Se houver vários, desempata pelo título da página. Achou: grava `"componente": 188` no `dashboard.json` e lê o XML do ERP a cada execução (só leitura), para o menu seguir o ERP. A cópia fica em `componente.xml`, usada se o ERP não responder |
| Do ERP, informado | `npm run dev -- fiscal --componente 188` (188 = número do componente no Construtor), quando o kit avisar que achou vários ou nenhum |
| Colado à mão | crie `dashboards/fiscal/componente.xml` com o XML do Construtor (sem `"componente"` no `dashboard.json`) |
| Sem XML | o menu mostra os nomes que o JSP lê, sem os rótulos |

Cada tipo de campo do XML vira um controle do menu:

- período (`datePeriod`): duas datas, enviadas como `ID.INI` e `ID.FIN`;
- lista (`multiList` com `<expression type="SQL">`): caixas de seleção com as opções do próprio SELECT, rodado só para leitura;
- número e cadastro (`integer`, `entity:...`): campo numérico.

Com o menu, valem só os valores do menu: o que não for preenchido não chega à página, como no ERP.

**Pela linha de comando.** O nome do parâmetro é o **`id` do XML** (não o rótulo que aparece no menu), que é o nome que o código usa. Passe o valor com esse mesmo nome:

| O dashboard lê | Exemplo no código | Na sua máquina |
|---|---|---|
| Stack vite | `lerParametros().CODEMP` | `parametros.json` ou a URL do dev: `http://127.0.0.1:5173/?CODEMP=2` |
| Stack jsp, no SQL | `:CODEMP` | `npm run dev -- fiscal --param CODEMP=2` |
| Stack jsp, no HTML | `${CODEMP}` ou `request.getAttribute("CODEMP")` | o mesmo `--param` |
| Período (`datePeriod`) | `:PERIODO.INI` e `:PERIODO.FIN` | `--param PERIODO.INI=01/10/2026 --param PERIODO.FIN=31/10/2026` |
| Lista (várias empresas) | `IN (:EMPRESAS)` | `--param EMPRESAS=1,2` |

Datas em `DD/MM/AAAA` ou `AAAA-MM-DD`. Os mesmos `--param` valem no `npm run emular`.

**O nome tem que ser igual ao do código.** Se o SQL diz `CAB.CODEMP IN (:EMPRESAS)`, use `--param EMPRESAS=2`. Com `--param CODEMP=2`, nada é filtrado e o painel traz todas as empresas. Ao abrir, o emulador lista os parâmetros que o pacote lê e avisa quando um `--param` não é usado:

```
[emular] parâmetros que o pacote lê: EMPRESAS, PERIODO.FIN, PERIODO.INI
[emular] AVISO: --param CODEMP não é lido por nenhuma página do pacote e não muda o resultado.
```

Outros tipos de `metadata` vistos em componentes reais: `entity:Parceiro@CODPARC` (busca de cadastro) e `multiList:Integer` com `<expression type="SQL">` (lista de opções a partir de um SELECT). O formato com que uma data sai no EL (`${X}`) ainda não foi verificado: confira com o T3 do diagnóstico ou imprimindo o valor.

## O que o ERP oferece ao componente

Verificado num ERP real com o pacote de diagnóstico:

| Recurso | Valor / uso |
|---|---|
| Endereço da página | `/mge/html5component.mge?entryPoint=<entrada>&nuGdg=<nº do componente>&gadGetID=<id>&userID=<usuário>` |
| `${BASE_FOLDER}` | Pasta do pacote, **relativa a `/mge/` e terminada em `/`**. Arquivos: `${BASE_FOLDER}assets/x.js` |
| `${CODUSU_LOG}` | Código do usuário logado |
| `<snk:load/>` | Carrega os recursos da Sankhya na página |
| `<snk:query>` + JSTL (`c:catch`, `c:forEach`, `c:choose`) | Consulta no servidor |
| `window.openApp(resourceID, { CHAVE: valor })` | Abre uma tela nativa no registro (`sankhya-kit/erp.js`) |
| Moldura (filtros laterais, barra de ícones, menu do gráfico) | Janelas de cima, mesma origem: dá para esconder com `esconderMoldura()` (`sankhya-kit/erp.js`) |
| SankhyaJX | Declara-se como `class JX` global: use `JX`, nunca `window.JX` (que é `undefined`) |

Para esconder o painel lateral de filtros e a barra de ícones da janela: `npm run build -- vendas --sem-moldura` (o dashboard precisa chamar `aplicarMolduraDoBuild()`; ver [Criar um dashboard](criar-dashboard.md#esconder-a-moldura-do-erp-filtros-laterais-e-barra-de-ícones)).

Algo deu errado? [Debug e logs](debug-e-logs.md).
