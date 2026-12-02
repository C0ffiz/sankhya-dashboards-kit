#!/usr/bin/env node
// CLI do sankhya-dashboards-kit. Rode na raiz do projeto (a pasta com package.json, .env e dashboards/).
//   npx sankhya-dash <comando> [nome] [--opções]    ou, pelos scripts do package.json:  npm run <comando> -- [nome]
import { spawnSync } from 'node:child_process';
import { ErroUsuario } from '../lib/projeto.mjs';

// Redes com proxy corporativo: o fetch do Node só usa HTTPS_PROXY com NODE_USE_ENV_PROXY=1 (Node >= 22.21).
// Para os comandos que falam com a API do Sankhya, reinicia o processo com a variável ligada.
const PRECISA_REDE = ['dev', 'proxy', 'emular'];
if (PRECISA_REDE.includes(process.argv[2]) && (process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ['--disable-warning=UNDICI-EHPA', ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1' } });
  process.exit(r.status ?? 1);
}

const AJUDA = `
sankhya-dash — dashboards HTML5 para o Construtor de Componentes de BI do Sankhya

Uso (na raiz do projeto):  npm run COMANDO -- NOME [--opções]
  NOME é a pasta do dashboard em dashboards/. Ex.: npm run dev -- vendas   (sem < >)
  O "--" separa o que é do npm do que é do kit. No PowerShell, use npm.cmd no lugar de npm.

  novo NOME [--stack vite|jsp|html]     cria dashboards/NOME/ a partir de um modelo (padrão: vite)
  dev NOME                              vite/html: preview ao vivo com dados reais
                                        jsp: gera o pacote, abre o emulador no navegador (menu lateral do
                                        componente) e refaz ao salvar [--param X=valor ...] [--componente N]
                                        [--sem-navegador]
  build NOME [--sem-moldura[=tudo]]     gera dist-sankhya/NOME.zip, verificado, pronto para o ERP
                                        --sem-moldura: esconde filtros laterais e barra de ícones (=tudo: e o menu do gráfico)
  diagnostico [NOME]                    gera um .zip de testes para descobrir por que um componente não abre
  verificar NOME|arquivo.zip            confere um .zip (inclusive de outra stack) [--consertar] [--entrada x.jsp]
  emular NOME|arquivo.zip               serve o .zip como o ERP serve, com dados reais (inclusive <snk:query>)
                                        [--param X=valor ...] (X = id do parâmetro no XML) [--porta 5299]
                                        [--componente N]: menu lateral do componente N do ERP (salva componente.xml)
  proxy [--porta 8787]                  sobe só o proxy local (stacks com servidor de dev próprio)

Documentação: README.md e docs/ do sankhya-dashboards-kit.
`;

function lerArgs(argv) {
  const posicionais = [];
  const opcoes = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const igual = a.indexOf('=');
      const chave = igual > 0 ? a.slice(2, igual) : a.slice(2);
      let valor = igual > 0 ? a.slice(igual + 1) : true;
      if (igual < 0 && argv[i + 1] && !argv[i + 1].startsWith('--')) valor = argv[++i];
      // opção repetida (ex.: --param A=1 --param B=2) vira lista
      opcoes[chave] = chave in opcoes ? [].concat(opcoes[chave], valor) : valor;
    } else posicionais.push(a);
  }
  return { posicionais, opcoes };
}

const COMANDOS = {
  novo: () => import('../lib/comandos/novo.mjs').then((m) => m.comandoNovo),
  dev: () => import('../lib/comandos/dev.mjs').then((m) => m.comandoDev),
  build: () => import('../lib/comandos/build.mjs').then((m) => m.comandoBuild),
  diagnostico: () => import('../lib/comandos/diagnostico.mjs').then((m) => m.comandoDiagnostico),
  verificar: () => import('../lib/comandos/verificar.mjs').then((m) => m.comandoVerificar),
  emular: () => import('../lib/comandos/emular.mjs').then((m) => m.comandoEmular),
  proxy: () => import('../lib/comandos/proxy.mjs').then((m) => m.comandoProxy),
};

const [comando, ...resto] = process.argv.slice(2);
if (!comando || comando === 'ajuda' || comando === '--help' || comando === '-h' || !COMANDOS[comando]) {
  if (comando && !COMANDOS[comando] && !['ajuda', '--help', '-h'].includes(comando)) console.error(`Comando desconhecido: ${comando}`);
  console.log(AJUDA);
  process.exit(comando && !['ajuda', '--help', '-h'].includes(comando) ? 1 : 0);
}

const { posicionais, opcoes } = lerArgs(resto);

// Sem o "--" depois do comando (ou no PowerShell, que o remove ao chamar o npm.ps1), o npm fica com as
// opções (--stack, --param...) e entrega ao kit só os valores. O npm as deixa em npm_config_<opção>.
const OPCOES_DO_KIT = ['stack', 'param', 'porta', 'entrada', 'sem-moldura', 'consertar', 'componente', 'sem-navegador'];
const engolidas = OPCOES_DO_KIT.filter((o) => process.env[`npm_config_${o.replace(/-/g, '_')}`] !== undefined && !(o in opcoes));
if (engolidas.length) {
  console.error(
    `\n[${comando}] O npm ficou com ${engolidas.map((o) => `--${o}`).join(', ')} e não repassou ao kit.\n` +
      `  Isso acontece quando falta o "--" depois do comando, ou no PowerShell do Windows, que remove o "--".\n` +
      `  Escreva:            npm run ${comando} -- ${posicionais[0] ?? 'vendas'} --${engolidas[0]} ...\n` +
      `  No PowerShell use:  npm.cmd run ${comando} -- ${posicionais[0] ?? 'vendas'} --${engolidas[0]} ...`,
  );
  process.exit(1);
}
const placeholder = posicionais.find((p) => /^<.+>$|^\[.+\]$/.test(p));
if (placeholder) {
  console.error(`\n[${comando}] "${placeholder}" é o modelo da documentação: troque pelo nome, sem < > ou [ ]. Ex.: npm run ${comando} -- ${placeholder.slice(1, -1)}`);
  process.exit(1);
}

try {
  const executar = await COMANDOS[comando]();
  await executar(posicionais, opcoes);
} catch (e) {
  if (e instanceof ErroUsuario) {
    console.error(`\n[${comando}] ${e.message}`);
    process.exit(1);
  }
  console.error(`\n[${comando}] erro inesperado: ${e.message}`);
  if (e.message?.includes('Credenciais') || e.message?.includes('porta')) console.error(`[${comando}] Verifique o .env (veja .env.example) e se a porta está livre.`);
  else console.error(e.stack);
  process.exit(1);
}
