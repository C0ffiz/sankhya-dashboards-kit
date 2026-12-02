// npm run emular -- NOME|arquivo.zip [--porta 5299] [--entrada painel.jsp] [--param X=valor ...] [--componente N|arquivo.xml]
//
// Serve um pacote do jeito que o ERP serve (/mge/html5component.mge?entryPoint=...), na sua máquina,
// com dados reais. Pega antes de subir no ERP os erros que só apareciam lá:
//   - index.jsp como entrada → 500 "Internal Server Error" (como o ERP);
//   - arquivo por caminho relativo → 404 (o ERP resolve ./x para /mge/x);
//   - pasta sem entrada própria no zip → aviso da verificação;
//   - JSP com <snk:query>/JSTL: executado por lib/jsp-emulado.mjs, com o SQL indo ao ERP pelo executor
//     do proxy (só leitura); erro sem <c:catch> → 500, como no ERP, mas com o motivo na tela;
//   - window.openApp emulado: registra a tela e a chave no terminal e avisa na página.
// Parâmetros do componente (atributos da requisição): --param X=valor, ?X=valor na URL ou parametros.json
// do dashboard. Período: --param PERIODO.INI=01/10/2026 --param PERIODO.FIN=31/10/2026.
// Menu lateral: http://127.0.0.1:PORTA/ mostra os filtros do XML do componente (componente.xml, ou --componente N, que
// baixa do ERP) e abre o componente num iframe com os valores pelo id, como o ERP.
// Diferenças em relação ao ERP: docs/debug-e-logs.md (seção "Emulador").
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { unzipSync } from 'fflate';
import { criarExecutor, mensagemDeFalha } from '../../proxy/servidor-dev.mjs';
import { ENTRADA_PADRAO, PASTA_DASHBOARDS, PASTA_SAIDA, PROJETO, ErroUsuario, gravarNoManifesto, lerManifesto, listarDashboards, portaLivre } from '../projeto.mjs';
import { verificarEntradas } from '../pacote.mjs';
import { ErroJsp, ErroNaoSuportado, parametroUsado, parametrosUsados, renderizarJsp } from '../jsp-emulado.mjs';
import { escaparXml } from '../el.mjs';
import { ARQUIVO_COMPONENTE, baixarComponente, lerComponente, menuDosNomes, paginaMenuLateral } from '../componente.mjs';
import { TELAS } from '../../runtime/erp.js';

const PASTA_PUBLICADA = 'html5component/emulador_1/'; // mesmo formato do ${BASE_FOLDER} do ERP
const TIPOS = { js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', json: 'application/json', woff: 'font/woff', woff2: 'font/woff2' };
const PARAMETROS_DO_ERP = new Set(['entryPoint', 'nuGdg', 'gadGetID', 'userID', '__menu']);
const NOMES_TELAS = Object.fromEntries(Object.values(TELAS).map((t) => [t.resource, t.nome]));

/** Script injetado nas páginas servidas: window.openApp emulado (avisa na página e no terminal). */
const SCRIPT_OPENAPP = `<script>(function () {
  var nomes = ${JSON.stringify(NOMES_TELAS)};
  function aviso(t) {
    var el = document.createElement('div');
    el.textContent = t;
    el.setAttribute('style', 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;background:#1d1d1b;color:#fff;font:13px system-ui,sans-serif;padding:10px 14px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.3);max-width:90vw');
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 4000);
  }
  window.openApp = function (resource, params) {
    fetch('/__emulador/openApp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resource: resource, params: params }) }).catch(function () {});
    aviso('openApp (emulado): abriria "' + (nomes[resource] || resource) + '" com ' + JSON.stringify(params || {}));
  };
  window.openApp.emulado = true;
})();</script>`;

function injetarOpenApp(html) {
  const m = html.match(/<head[^>]*>/i);
  return m ? html.replace(m[0], `${m[0]}\n${SCRIPT_OPENAPP}`) : `${SCRIPT_OPENAPP}\n${html}`;
}

/** Atributos da requisição: --param, parametros.json do dashboard e a URL. "A.B=x" vira { A: { B: x } } (período). */
function montarAtributos(listas) {
  const atributos = {};
  for (const [chave, valor] of listas) {
    if (valor == null) continue;
    atributos[chave] = valor;
    const [base, sub] = chave.split('.');
    if (sub) atributos[base] = { ...(typeof atributos[base] === 'object' && atributos[base] ? atributos[base] : {}), [sub]: valor };
  }
  return atributos;
}

const paginaDeErro = (titulo, detalhe, dica) => `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Erro no emulador</title></head>
<body style="font:14px system-ui,sans-serif;padding:20px;max-width:900px">
<h2 style="margin:0 0 8px">${escaparXml(titulo)}</h2>
<p style="background:#fdeceb;border:1px solid #f3c1bd;color:#8c1d18;border-radius:8px;padding:10px 12px;white-space:pre-wrap">${escaparXml(detalhe)}</p>
<p style="color:#555">${escaparXml(dica)}</p>
<pre id="resultado">RESULTADO ERRO | ${escaparXml(detalhe)}</pre></body></html>`;

/** Abre `url` no navegador padrão (macOS, Windows, Linux). Sem navegador (servidor, CI), não faz nada. */
export function abrirNavegador(url) {
  if (process.env.SEM_NAVEGADOR) return;
  const [cmd, args, extra] =
    process.platform === 'darwin' ? ['open', [url], {}] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', `"${url}"`], { windowsVerbatimArguments: true }] : ['xdg-open', [url], {}];
  try {
    const filho = spawn(cmd, args, { stdio: 'ignore', detached: true, windowsHide: true, ...extra });
    filho.on('error', () => {});
    filho.unref();
  } catch {
    /* sem navegador: o endereço está no terminal */
  }
}

/** Primeiro texto do <title> do JSP, sem o que vem depois de " | " ou " - " (para achar o componente pelo título). */
const tituloDaPagina = (jsp) => (jsp.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '').split(/\s[|–-]\s/)[0].trim();

/**
 * Serve um pacote como o ERP serve. Devolve { recarregar(), falhou(msg) } para o `dev` (stack jsp) refazer
 * o pacote quando um arquivo muda: a página do menu lateral recarrega o componente sozinha.
 */
export async function comandoEmular([alvo], opcoes = {}) {
  const { entrada, param, componente } = opcoes;
  if (!alvo) throw new ErroUsuario('Informe o .zip ou o nome do dashboard. Ex.: npm run emular -- vendas');
  let arquivo = resolve(PROJETO, alvo);
  const ehDashboard = !existsSync(arquivo) && listarDashboards().includes(alvo);
  const pastaDashboard = ehDashboard ? resolve(PASTA_DASHBOARDS, alvo) : null;
  if (ehDashboard) arquivo = resolve(PASTA_SAIDA, `${alvo}.zip`);
  if (!existsSync(arquivo)) throw new ErroUsuario(`não encontrei ${alvo}. Gere antes: npm run build -- ${alvo}`);

  const executar = criarExecutor(); // mesmas regras do proxy: só leitura, credenciais do .env
  const executarSql = async (sql) => {
    try {
      return await executar(sql);
    } catch (e) {
      return { status: '0', statusMessage: e.status || e.cause ? mensagemDeFalha(e) : e.message };
    }
  };

  // pacote: lido de novo a cada recarga (dev da stack jsp)
  const estado = { versao: 1, versaoMenu: 1, erro: null };
  const doManifesto = ehDashboard ? lerManifesto(pastaDashboard) : null;
  function carregarPacote() {
    const zip = unzipSync(readFileSync(arquivo));
    const v = verificarEntradas(zip, { entrada });
    for (const e of v.erros) console.log(`[emular] ERRO na verificação: ${e}`);
    const inicial =
      entrada ??
      (v.jspsNaRaiz.includes('diagnostico.jsp') ? 'diagnostico.jsp' : null) ??
      (doManifesto?.entrada && v.jspsNaRaiz.includes(doManifesto.entrada) ? doManifesto.entrada : null) ??
      v.jspsNaRaiz.find((j) => !['index.jsp', 'dados.jsp'].includes(j.toLowerCase())) ??
      v.jspsNaRaiz[0];
    // Parâmetros que as páginas do pacote leem: o --param precisa ter o MESMO nome (o id do <parameter> no XML).
    const usados = new Set(v.jspsNaRaiz.filter((j) => j.toLowerCase() !== 'dados.jsp').flatMap((j) => [...parametrosUsados(Buffer.from(zip[j]).toString('utf-8'))]));
    Object.assign(estado, { zip, v, inicial, usados });
  }
  carregarPacote();

  // parâmetros: parametros.json (mock do dashboard) < --param < URL
  const doJson = ehDashboard && existsSync(resolve(pastaDashboard, 'parametros.json')) ? Object.entries(JSON.parse(readFileSync(resolve(pastaDashboard, 'parametros.json'), 'utf-8'))) : [];
  const daLinha = (Array.isArray(param) ? param : param ? [param] : []).map((p) => {
    const i = String(p).indexOf('=');
    if (i < 1) throw new ErroUsuario(`--param precisa ser NOME=valor (recebido: ${p})`);
    return [p.slice(0, i), p.slice(i + 1)];
  });

  // Menu lateral: os <parameter> do XML do componente no ERP. Ordem:
  //   --componente N (ou arquivo.xml) > "componente": N no dashboard.json (lido do ERP a cada vez, para seguir o ERP)
  //   > dashboards/NOME/componente.xml > componente achado no ERP pelo entryPoint (e título) > nomes que o JSP lê.
  const arqComponente = ehDashboard ? resolve(pastaDashboard, ARQUIVO_COMPONENTE) : null;
  async function doErp(n, motivo) {
    const baixado = await baixarComponente(executarSql, n);
    if (arqComponente) {
      writeFileSync(arqComponente, baixado.xml, 'utf-8');
      if (doManifesto && Number(doManifesto.componente) !== Number(n)) {
        gravarNoManifesto(pastaDashboard, { componente: Number(n) });
        console.log(`[emular] componente ${n} (${baixado.titulo}) ${motivo}: gravado em dashboards/${alvo}/dashboard.json ("componente": ${n}).`);
      }
    }
    return { menu: lerComponente(baixado.xml), origem: `Componente ${n} (${baixado.titulo}), lido do ERP.` };
  }
  async function resolverMenu() {
    if (componente != null && componente !== true && /^\d+$/.test(String(componente))) {
      try {
        return await doErp(componente, 'informado no --componente');
      } catch (e) {
        throw new ErroUsuario(`--componente ${componente}: ${e.message}`);
      }
    }
    if (componente != null && componente !== true) {
      const arq = resolve(PROJETO, String(componente));
      if (!existsSync(arq)) throw new ErroUsuario(`--componente: não encontrei ${componente}. Use o número do componente no ERP (ex.: --componente 188) ou um arquivo .xml.`);
      return { menu: lerComponente(readFileSync(arq, 'utf-8')), origem: `XML do componente: ${componente}.` };
    }
    if (doManifesto?.componente) {
      try {
        return await doErp(doManifesto.componente, 'do dashboard.json');
      } catch (e) {
        if (arqComponente && existsSync(arqComponente)) {
          console.log(`[emular] AVISO: não consegui ler o componente ${doManifesto.componente} no ERP (${e.message}); usando a cópia em ${ARQUIVO_COMPONENTE}.`);
          return { menu: lerComponente(readFileSync(arqComponente, 'utf-8')), origem: `Cópia local do componente ${doManifesto.componente} (o ERP não respondeu).`, arquivo: arqComponente };
        }
        console.log(`[emular] AVISO: não consegui ler o componente ${doManifesto.componente} no ERP: ${e.message}`);
        return { menu: null, origem: 'Sem o XML do componente: campos com os nomes que o pacote lê.' };
      }
    }
    if (arqComponente && existsSync(arqComponente)) {
      return { menu: lerComponente(readFileSync(arqComponente, 'utf-8')), origem: `XML do componente: dashboards/${alvo}/${ARQUIVO_COMPONENTE}.`, arquivo: arqComponente };
    }
    if (ehDashboard && /^[\w.-]+\.jsp$/i.test(estado.inicial)) {
      // procura no ERP o componente que usa esta entrada; se houver vários, desempata pelo título da página
      const r = await executarSql(`SELECT NUGDG, TITULO FROM TSIGDG WHERE ATIVO = 'S' AND DBMS_LOB.INSTR(CONFIG, 'entryPoint="${estado.inicial}"') > 0 ORDER BY NUGDG`);
      const candidatos = String(r?.status) === '1' ? (r.responseBody?.rows ?? []).map(([n, t]) => ({ n, titulo: String(t ?? '') })) : [];
      const normal = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
      const titulo = normal(tituloDaPagina(Buffer.from(estado.zip[estado.inicial] ?? '').toString('utf-8')));
      // título parecido (igual, ou um contém o outro); sem ele, só aceita um candidato único com entrada que não é a padrão
      const parecido = (c) => titulo.length >= 4 && (normal(c.titulo) === titulo || normal(c.titulo).includes(titulo) || titulo.includes(normal(c.titulo)));
      const porTitulo = candidatos.filter(parecido);
      const escolhido = porTitulo.length === 1 ? porTitulo[0] : candidatos.length === 1 && estado.inicial !== ENTRADA_PADRAO ? candidatos[0] : null;
      if (escolhido) {
        try {
          return await doErp(escolhido.n, `achado no ERP pelo entryPoint="${estado.inicial}"`);
        } catch {
          /* segue sem menu do ERP */
        }
      } else if (candidatos.length) {
        console.log(`[emular] Componentes do ERP com entryPoint="${estado.inicial}": ${candidatos.map((c) => `${c.n} (${c.titulo})`).join(', ')}. Não deu para saber qual é este.`);
        console.log(`[emular] Para o menu lateral igual ao do ERP, diga qual é uma vez: npm run ${opcoes.comando ?? 'emular'} -- ${alvo} --componente ${candidatos[0].n}`);
      } else {
        console.log(`[emular] Nenhum componente do ERP usa entryPoint="${estado.inicial}" ainda: o menu lateral mostra os nomes que o JSP lê.`);
      }
    }
    return { menu: null, origem: 'Sem o XML do componente: campos com os nomes que o pacote lê.' };
  }
  const menuInicial = await resolverMenu();
  let { menu, origem: origemMenu } = menuInicial;
  const arqMenuLocal = menuInicial.arquivo ?? (menu && arqComponente && existsSync(arqComponente) ? arqComponente : null);
  let parametrosMenu = menu ? menu.parametros : menuDosNomes(estado.usados);
  if (menu?.entradas.length && !menu.entradas.includes(estado.inicial)) {
    console.log(`[emular] AVISO: o XML do componente usa entryPoint="${menu.entradas.join('", "')}", mas a entrada do pacote é "${estado.inicial}". No ERP, o componente não acharia a página.`);
  }
  const enderecoComponente = () => `/mge/html5component.mge?entryPoint=${encodeURIComponent(estado.inicial)}&nuGdg=1&gadGetID=html5_emulador&userID=0`;
  const json = (enviar, obj) => enviar(200, 'application/json; charset=utf-8', JSON.stringify(obj));

  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const log = (status, extra = '') => console.log(`[emular] ${status} ${req.method} ${url.pathname}${url.search}${extra}`);
    const enviar = (status, tipo, corpo) => {
      res.writeHead(status, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
      res.end(corpo);
    };
    const { zip } = estado;

    if (url.pathname === '/' || url.pathname === '/__emulador/') {
      const valores = Object.fromEntries([...doJson, ...daLinha].map(([k, val]) => [k, String(val)]));
      const comando = `npm run ${opcoes.comando ?? 'emular'} -- ${alvo}`;
      return enviar(200, 'text/html; charset=utf-8', paginaMenuLateral({ parametros: parametrosMenu, valores, enderecoComponente: enderecoComponente(), comando, origem: origemMenu, versao: estado.versao, versaoMenu: estado.versaoMenu }));
    }

    if (url.pathname === '/__emulador/versao') return json(enviar, { versao: estado.versao, versaoMenu: estado.versaoMenu, erro: estado.erro });

    if (url.pathname === '/__emulador/opcoes') {
      // opções de um campo de lista do menu lateral: o SELECT do <expression type="SQL"> do XML (só leitura)
      const p = parametrosMenu.find((x) => x.id === url.searchParams.get('id'));
      if (!p?.sql) return json(enviar, { erro: 'campo sem SQL de opções', opcoes: [] });
      const r = await executarSql(p.sql);
      if (String(r?.status) !== '1') return json(enviar, { erro: String(r?.statusMessage || 'erro').replace(/<[^>]+>/g, ' ').trim(), opcoes: [] });
      const nomes = (r.responseBody?.fieldsMetadata ?? []).map((c) => String(c.name).toUpperCase());
      const iv = Math.max(0, nomes.indexOf('VALUE'));
      const il = nomes.indexOf('LABEL') >= 0 ? nomes.indexOf('LABEL') : Math.min(1, nomes.length - 1);
      const opcoes = (r.responseBody?.rows ?? []).map((l) => ({ value: l[iv], label: String(l[il] ?? l[iv]) }));
      return json(enviar, { opcoes });
    }

    if (url.pathname === '/__emulador/openApp' && req.method === 'POST') {
      let corpo = '';
      for await (const c of req) corpo += c;
      try {
        const { resource, params } = JSON.parse(corpo || '{}');
        console.log(`[emular] openApp: ${NOMES_TELAS[resource] ?? resource} ${JSON.stringify(params ?? {})}  (${resource})`);
      } catch {
        /* corpo inválido: ignora */
      }
      return enviar(204, 'text/plain', '');
    }

    if (url.pathname === '/mge/html5component.mge') {
      const nome = url.searchParams.get('entryPoint') || '';
      if (nome.toLowerCase() === 'index.jsp' || !zip[nome]) {
        log(500, nome.toLowerCase() === 'index.jsp' ? '  (index.jsp: o ERP responde 500)' : '  (entrada não existe no .zip)');
        return enviar(500, 'text/plain; charset=utf-8', 'Internal Server Error');
      }
      const daUrl = [...url.searchParams].filter(([k]) => !PARAMETROS_DO_ERP.has(k));
      const atributos = {
        // vindo do menu lateral (__menu): só os valores do menu, como no ERP; senão parametros.json < --param < URL
        ...montarAtributos(url.searchParams.has('__menu') ? daUrl : [...doJson, ...daLinha, ...daUrl]),
        BASE_FOLDER: PASTA_PUBLICADA,
        CODUSU_LOG: url.searchParams.get('userID') ?? '0',
        __param: Object.fromEntries([...daUrl].reverse()), // como no Java: param.X é o primeiro valor
        __paramValues: daUrl.reduce((acc, [k, v]) => ((acc[k] ??= []).push(v), acc), {}),
      };
      try {
        const html = await renderizarJsp(Buffer.from(zip[nome]).toString('utf-8'), {
          atributos,
          executarSql,
          aoConsultar: (c) => console.log(`[emular]   snk:query ${c.var}: ${c.ok ? `${c.linhas} linhas` : `ERRO ${c.erro}`} · ${c.ms} ms`),
        });
        log(200);
        return enviar(200, 'text/html; charset=utf-8', injetarOpenApp(html));
      } catch (e) {
        if (e instanceof ErroNaoSuportado) {
          log(500, `  (não suportado pelo emulador: ${e.message})`);
          return enviar(500, 'text/html; charset=utf-8', paginaDeErro(`${nome}: recurso que o emulador não executa`, e.message, 'Isso não quer dizer que a página tem erro: teste esta página na base de testes do ERP.'));
        }
        if (e instanceof ErroJsp) {
          log(500, `  (${e.message})`);
          return enviar(500, 'text/html; charset=utf-8', paginaDeErro(`${nome}: "Internal Server Error" no ERP`, e.message, 'No ERP, este erro derrubaria a página com "Internal Server Error". Se for uma consulta, envolva o <snk:query> em <c:catch var="erro"> e mostre ${erro.message}.'));
        }
        throw e;
      }
    }

    if (url.pathname === '/mge/service.sbr') {
      // mesmo serviço que o SankhyaJX chama no ERP (consulta pelo navegador), respondido com dados reais
      let corpo = '';
      for await (const c of req) corpo += c;
      let resposta;
      try {
        resposta = await executarSql(JSON.parse(corpo || '{}').requestBody?.sql ?? '');
      } catch {
        resposta = { status: '0', statusMessage: 'JSON inválido.' };
      }
      return enviar(200, 'application/json; charset=utf-8', JSON.stringify(resposta));
    }

    const prefixo = `/mge/${PASTA_PUBLICADA}`;
    if (url.pathname.startsWith(prefixo)) {
      const nome = decodeURIComponent(url.pathname.slice(prefixo.length)).replace(/^\/+/, '');
      if (zip[nome] && !nome.endsWith('/')) return enviar(200, TIPOS[nome.split('.').pop().toLowerCase()] ?? 'application/octet-stream', Buffer.from(zip[nome]));
    }
    log(404);
    enviar(404, 'text/plain; charset=utf-8', 'Não encontrado (no ERP, caminhos relativos também dão 404: use ${BASE_FOLDER}).');
  });
  // porta: a pedida (--porta) ou a primeira livre a partir de 5299; se outro painel a ocupar enquanto este
  // consultava o ERP, tenta a seguinte
  let porta = opcoes.porta ? Number(opcoes.porta) : await portaLivre(5299);
  for (let tentativa = 0; ; tentativa++) {
    try {
      await new Promise((ok, falha) => {
        servidor.once('error', falha);
        servidor.listen(porta, '127.0.0.1', () => {
          servidor.off('error', falha);
          ok();
        });
      });
      break;
    } catch (e) {
      if (opcoes.porta || e.code !== 'EADDRINUSE' || tentativa >= 10) throw new ErroUsuario(`Não foi possível usar a porta ${porta}: ${e.message}`);
      porta = await portaLivre(porta + 1);
    }
  }
  const raiz = `http://127.0.0.1:${porta}/`;
  console.log(`\n[emular] ${arquivo}`);
  console.log(`[emular] abra: ${raiz}   (menu lateral de filtros + o componente, como no ERP)`);
  console.log(`[emular] só o componente: http://127.0.0.1:${porta}${enderecoComponente()}`);
  console.log(`[emular] entradas disponíveis: ${estado.v.jspsNaRaiz.join(', ')} (troque entryPoint= na URL; parâmetros: &NOME=valor)`);
  const parametros = [...doJson, ...daLinha].map(([k, val]) => `${k}=${val}`);
  if (parametros.length) console.log(`[emular] parâmetros: ${parametros.join(' · ')}`);
  // menu lateral com o rótulo de cada campo, para o usuário achar o nome que vai no --param
  const nomesMenu = parametrosMenu.map((p) => (p.tipo === 'periodo' ? `${p.id}.INI/.FIN` : p.id) + (p.descricao !== p.id ? ` (${p.descricao})` : ''));
  console.log(`[emular] ${menu ? 'menu lateral do componente' : 'parâmetros que o pacote lê'}: ${nomesMenu.join(', ') || 'nenhum'}`);
  const lista = nomesMenu.join(', ');
  for (const [nome] of daLinha) {
    if (parametroUsado(nome, estado.usados) || parametrosMenu.some((p) => p.id === nome || nome.startsWith(`${p.id}.`))) continue;
    console.log(`[emular] AVISO: --param ${nome} não é lido por nenhuma página do pacote e não muda o resultado.` + (lista ? ` Use um destes nomes: ${lista}` : ''));
  }
  console.log('[emular] <snk:query> e JSTL executados com dados reais; openApp emulado. Diferenças do ERP: docs/debug-e-logs.md\n');
  if (!opcoes['sem-navegador']) abrirNavegador(raiz);
  const encerrar = () => {
    servidor.close();
    process.exit(0);
  };
  process.on('SIGINT', encerrar);
  process.on('SIGTERM', encerrar);

  return {
    /** Relê o .zip (e o componente.xml local, se o menu vier dele); a página do menu recarrega o componente. */
    recarregar() {
      carregarPacote();
      const antes = JSON.stringify(parametrosMenu);
      if (arqMenuLocal && existsSync(arqMenuLocal)) menu = lerComponente(readFileSync(arqMenuLocal, 'utf-8'));
      parametrosMenu = menu ? menu.parametros : menuDosNomes(estado.usados);
      if (JSON.stringify(parametrosMenu) !== antes) estado.versaoMenu++;
      estado.erro = null;
      estado.versao++;
    },
    /** Mostra na página do menu que o pacote não pôde ser refeito (a página continua com a versão anterior). */
    falhou(mensagem) {
      estado.erro = mensagem;
      estado.versao++;
    },
  };
}
