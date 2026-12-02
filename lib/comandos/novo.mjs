// npm run novo -- NOME [--stack vite|jsp|html]
// Cria dashboards/NOME/ a partir de modelos/<stack>/ do kit.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { KIT, PASTA_DASHBOARDS, STACKS, ErroUsuario } from '../projeto.mjs';

export async function comandoNovo([nome], { stack = 'vite' }) {
  if (!nome || !/^[a-z0-9][a-z0-9-]*$/.test(nome) || nome === 'shared') {
    throw new ErroUsuario('Informe o nome em letras minúsculas, sem espaço (pode usar números e hífen). Ex.: npm run novo -- vendas');
  }
  if (!STACKS.includes(stack)) throw new ErroUsuario(`stack "${stack}" desconhecida. Use: ${STACKS.join(', ')}.`);
  const destino = resolve(PASTA_DASHBOARDS, nome);
  if (existsSync(destino)) throw new ErroUsuario(`Já existe dashboards/${nome}/`);
  mkdirSync(PASTA_DASHBOARDS, { recursive: true });
  cpSync(resolve(KIT, 'modelos', stack), destino, { recursive: true });
  for (const arq of ['index.html', 'painel.jsp']) {
    const p = resolve(destino, arq);
    if (existsSync(p)) writeFileSync(p, readFileSync(p, 'utf-8').replace(/<title>[^<]*<\/title>/, `<title>${nome}</title>`));
  }
  const ARQUIVOS = {
    vite: ['index.html       a página (vira painel.jsp no build)', 'main.js          o código', 'style.css        os estilos', 'parametros.json  valores de teste dos parâmetros do ERP'],
    jsp: ['painel.jsp       a página que o ERP executa (SQL no <snk:query>)', 'estilo.css       os estilos'],
    html: ['README.md        o que preencher para trazer o seu front-end'],
  };
  const PASSOS = {
    vite: [[`npm run dev -- ${nome}`, 'preview ao vivo com dados reais'], [`npm run build -- ${nome}`, `gera dist-sankhya/${nome}.zip`], [`npm run emular -- ${nome}`, 'abre o .zip como o ERP abre']],
    jsp: [[`npm run dev -- ${nome}`, 'gera o .zip e abre no emulador, com dados reais'], [`npm run build -- ${nome}`, `gera dist-sankhya/${nome}.zip`]],
    html: [[`edite dashboards/${nome}/dashboard.json`, '"build", "pasta" e "dev" da sua ferramenta'], [`npm run dev -- ${nome}`, 'o servidor da sua ferramenta + dados reais'], [`npm run build -- ${nome}`, `gera dist-sankhya/${nome}.zip`]],
  };
  const entrada = JSON.parse(readFileSync(resolve(destino, 'dashboard.json'), 'utf-8')).entrada;
  console.log(`\nCriado dashboards/${nome}/ (stack ${stack}):`);
  console.log(`  dashboard.json diz a stack e o nome da entrada no ERP ("entrada": "${entrada}" = entryPoint do XML)`);
  for (const a of ARQUIVOS[stack]) console.log(`  ${a}`);
  console.log('\nPróximos passos (na raiz do projeto):');
  const largura = Math.max(...PASSOS[stack].map(([c]) => c.length)) + 3;
  for (const [cmd, oQue] of PASSOS[stack]) console.log(`  ${cmd.padEnd(largura)}${oQue}`);
}
