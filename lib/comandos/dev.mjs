// npm run dev -- NOME
//   vite  proxy local (credenciais do .env, só 127.0.0.1) + Vite com preview ao vivo e dados reais
//   html  proxy local + o comando "dev" do dashboard.json (o servidor da sua stack, apontando /api para o proxy)
//   jsp   gera o pacote e abre o emulador no navegador (menu lateral do componente + dados reais); ao salvar
//         um arquivo do dashboard, refaz o pacote e a página atualiza sozinha.
import { spawn } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { resolve } from 'node:path';
import { iniciarProxy } from '../../proxy/servidor-dev.mjs';
import { jspDadosDoDashboard } from '../consultas-servidor.mjs';
import { PORTA_PROXY, ErroUsuario, lerManifesto, portaLivre, resolverDashboard } from '../projeto.mjs';

export async function comandoDev([nome], opcoes = {}) {
  const pasta = resolverDashboard(nome, 'dev');
  const m = lerManifesto(pasta);
  if (m.stack === 'jsp') return devJsp(nome, pasta, m, opcoes);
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

/**
 * Stack jsp: build → emulador no navegador → vigia a pasta do dashboard. A cada alteração (agrupadas em 400 ms),
 * refaz o pacote (inclusive o "build" do dashboard.json, se houver) e o emulador recarrega o componente.
 */
async function devJsp(nome, pasta, m, opcoes) {
  const { construir } = await import('./build.mjs');
  const { comandoEmular } = await import('./emular.mjs');
  console.log(`[dev] "${nome}" é da stack jsp: gerando o pacote e abrindo o emulador no navegador.`);
  await construir(nome);
  const emulador = await comandoEmular([nome], { ...opcoes, comando: 'dev' });

  const IGNORAR = /(^|[\\/])(\.|node_modules[\\/]?|dist-sankhya[\\/]?)/;
  let espera = null;
  let ocupado = false;
  let ignorarAte = 0;
  let vigia = null;
  const alterados = new Set();
  const refazer = async () => {
    ocupado = true;
    const nomes = [...alterados];
    alterados.clear();
    // arquivos temporários de editor (já apagados) não entram na mensagem
    const quais = (nomes.filter((n) => existsSync(resolve(pasta, n))).slice(0, 3).join(', ') || nomes[0]) ?? '';
    try {
      await construir(nome, { silencioso: true });
      emulador.recarregar();
      console.log(`[dev] ${quais}: pacote refeito; a página atualizou.`);
    } catch (e) {
      emulador.falhou(e.message);
      console.log(`[dev] ${quais}: não deu para refazer o pacote: ${e.message}`);
    } finally {
      ocupado = false;
      ignorarAte = Date.now() + 800; // arquivos gravados pelo próprio "build" do dashboard.json não disparam de novo
      vigiar(); // recria: no Linux, um arquivo substituído ao salvar (gravar e renomear) deixa de ser vigiado
    }
  };
  function vigiar() {
    vigia?.close();
    vigia = watch(pasta, { recursive: true }, (evento, arquivo) => {
      if (!arquivo || IGNORAR.test(arquivo) || ocupado || Date.now() < ignorarAte) return;
      alterados.add(String(arquivo).replace(/\\/g, '/'));
      clearTimeout(espera);
      espera = setTimeout(refazer, 400);
    });
  }
  try {
    vigiar();
    console.log(`[dev] vigiando dashboards/${nome}/: ao salvar um arquivo, o pacote é refeito e a página atualiza. Para parar: Ctrl+C.\n`);
  } catch (e) {
    console.log(`[dev] não deu para vigiar a pasta (${e.message}): depois de editar, Ctrl+C e rode de novo.`);
  }
}
