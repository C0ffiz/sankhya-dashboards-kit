/**
 * Serviços do ERP que só leem dados, chamados pelo dashboard na sessão de quem o abre.
 *
 * Só os serviços da lista SERVICOS_LEITURA podem ser chamados: o dashboard, o proxy de desenvolvimento e o
 * emulador recusam qualquer outro. Cada um entra na lista depois de conferido que não grava nada.
 *
 * - Desenvolvimento (`npm run dev`): POST /api/servico → proxy local → API Gateway (credenciais do .env).
 *   Serviços que a API Gateway não atende (ex.: `sasserver`) respondem erro no dev: teste no ERP.
 * - Produção (painel.jsp no ERP): SankhyaJX (JX.post) → /<modulo>/service.sbr, com a sessão do usuário logado.
 *   Serviços do módulo `sasserver` precisam da sessão do mge na URL (`mgeSession`), que o build grava na
 *   entrada quando o dashboard.json declara um deles em "servicos".
 *
 * Declare no dashboard.json os serviços que o dashboard usa:  "servicos": ["SessionManagerSP.getCoreSessions"]
 * Importe nos dashboards como:  import { consultarServico } from 'sankhya-kit/servicos.js';
 */

/**
 * Serviços permitidos: nome → { modulo, descricao }. Todos só leem.
 * Para incluir um serviço, confira antes que ele não grava nada e registre no CHANGELOG.
 */
export const SERVICOS_LEITURA = {
  'SessionManagerSP.getCoreSessions': {
    modulo: 'mge',
    descricao: 'sessões abertas no servidor (tela Administração do Servidor): usuário, grupo, máquina, login e última atividade',
  },
  'SasConsoleSP.getSummary': {
    modulo: 'sasserver',
    descricao: 'licenças por grupo (total e em uso) e quem ocupa cada uma, com os módulos e telas abertas (tela Gestão de Licenças)',
  },
};

/** Serviços que precisam da sessão do mge na URL (o build grava a <meta name="snk-sessao">). */
export function precisaSessao(nomes) {
  return (nomes ?? []).some((n) => SERVICOS_LEITURA[n]?.modulo !== 'mge');
}

/** Lança Error se o serviço não estiver na lista de leitura. */
export function validarServico(nome) {
  if (!Object.prototype.hasOwnProperty.call(SERVICOS_LEITURA, nome)) {
    throw new Error(`serviço "${nome}" não está na lista de serviços de leitura do kit (SERVICOS_LEITURA em runtime/servicos.js).`);
  }
  return SERVICOS_LEITURA[nome];
}

/**
 * Chama um serviço de leitura e devolve o responseBody (objeto, pode ser {}).
 * Lança Error com a mensagem do Sankhya se o serviço falhar (status diferente de "1").
 *
 * @param {string} nome  ex.: 'SessionManagerSP.getCoreSessions'
 * @param {object|null} [corpo]  requestBody do serviço (a maioria dos de leitura não precisa)
 * @returns {Promise<Record<string, any>>}
 */
export async function consultarServico(nome, corpo = null) {
  const { modulo } = validarServico(nome);
  const resposta = import.meta.env.DEV ? await viaProxyLocal(nome, corpo) : await viaSankhyaJX(nome, modulo, corpo);
  const dados = resposta?.data ?? resposta;
  if (String(dados?.status) !== '1') {
    const msg = String(dados?.statusMessage || 'Erro desconhecido no serviço.')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const erro = new Error(msg);
    erro.servico = nome;
    throw erro;
  }
  return dados.responseBody ?? {};
}

async function viaProxyLocal(servico, corpo) {
  let r;
  try {
    r = await fetch('/api/servico', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ servico, corpo }),
    });
  } catch {
    throw new Error('Proxy local inacessível. Rode `npm run dev -- <dashboard>` na raiz do projeto.');
  }
  return r.json().catch(() => ({ status: '0', statusMessage: `Proxy respondeu HTTP ${r.status} sem JSON.` }));
}

/** Sessão do mge gravada pelo build na entrada (<meta name="snk-sessao">); vazia fora do ERP. */
function sessaoMge() {
  const v = document.querySelector('meta[name="snk-sessao"]')?.getAttribute('content') ?? '';
  return /^[A-Za-z0-9_.-]{8,200}$/.test(v) ? v : '';
}

async function viaSankhyaJX(servico, modulo, corpo) {
  if (typeof JX === 'undefined') throw new Error('SankhyaJX não carregado (assets/jx.min.js ausente no pacote).');
  let url = `${window.location.origin}/${modulo}/service.sbr?serviceName=${encodeURIComponent(servico)}&outputType=json`;
  if (modulo !== 'mge') {
    const sessao = sessaoMge();
    if (!sessao) throw new Error(`o serviço ${servico} precisa da sessão do ERP: declare-o em "servicos" no dashboard.json e gere o pacote de novo.`);
    url += `&mgeSession=${encodeURIComponent(sessao)}`;
  }
  const resposta = await JX.post(url, { serviceName: servico, requestBody: corpo });
  return resposta ?? { status: '0', statusMessage: 'Sem resposta do servidor Sankhya (sessão expirada?).' };
}
