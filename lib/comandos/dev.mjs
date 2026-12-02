// npm run dev -- NOME
//   vite  proxy local (credenciais do .env, só 127.0.0.1) + Vite com preview ao vivo e dados reais
//   html  proxy local + o comando "dev" do dashboard.json (o servidor da sua stack, apontando /api para o proxy)
//   jsp   gera o pacote (npm run build) e abre no emulador (npm run emular), com dados reais. Sem recarga
//         automática: depois de editar, pare (Ctrl+C) e rode de novo.
import { spawn } from 'node:child_process';
import { iniciarProxy } from '../../proxy/servidor-dev.mjs';
import { jspDadosDoDashboard } from '../consultas-servidor.mjs';
import { PORTA_PROXY, ErroUsuario, lerManifesto, portaLivre, resolverDashboard } from '../projeto.mjs';

export async function comandoDev([nome], opcoes = {}) {
  const pasta = resolverDashboard(nome, 'dev');
  const m = lerManifesto(pasta);
  if (m.stack === 'jsp') {
    // o JSP (EL, <snk:query>) roda no servidor: o "preview" é o pacote no emulador, como o ERP o serve
    console.log(`[dev] "${nome}" é da stack jsp: gerando o pacote e abrindo no emulador (depois de editar, Ctrl+C e rode de novo).`);
    const { comandoBuild } = await import('./build.mjs');
    const { comandoEmular } = await import('./emular.mjs');
    await comandoBuild([nome], {});
    return comandoEmular([nome], { param: opcoes.param, porta: opcoes.porta, componente: opcoes.componente });
  }
  if (m.stack === 'html' && !m.dev) {
    throw new ErroUsuario(`"${nome}" é da stack html: informe no dashboard.json o comando do servidor de desenvolvimento da sua stack, ex.: "dev": "npm run dev". Ele precisa encaminhar /api para http://127.0.0.1:${PORTA_PROXY}.`);
  }

  // PORTA_PROXY no ambiente = porta fixa pedida; senão, a primeira livre (outro painel pode estar aberto)
  const porta = process.env.PORTA_PROXY ? PORTA_PROXY : await portaLivre(PORTA_PROXY);
  process.env.PORTA_PROXY = String(porta);
  const proxy = await iniciarProxy({ porta, jspDados: m.consultasServidor ? () => jspDadosDoDashboard(pasta, m) : undefined });
  let filho;
  let vite;
  if (m.stack === 'vite') {
    const { createServer } = await import('vite');
    const { configVite } = await import('../vite-config.mjs');
    vite = await createServer(configVite(pasta, { dev: true }));
    await vite.listen();
    vite.printUrls();
  } else {
    console.log(`[dev] proxy em http://127.0.0.1:${porta} — iniciando: ${m.dev}`);
    filho = spawn(m.dev, { cwd: pasta, shell: true, stdio: 'inherit' });
    filho.on('exit', (codigo) => encerrar(codigo ?? 0));
  }

  async function encerrar(codigo = 0) {
    proxy.close();
    filho?.kill();
    await vite?.close();
    process.exit(codigo);
  }
  process.on('SIGINT', () => encerrar());
  process.on('SIGTERM', () => encerrar());
}
