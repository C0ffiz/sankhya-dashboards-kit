// XML do componente (Construtor de Componentes de BI) e o menu lateral de filtros do emulador.
//
// No ERP, os filtros do menu lateral são os <parameter> do <prompt-parameters> do XML do componente. Cada
// um chega à página como atributo da requisição com o seu `id` (período: ID.INI e ID.FIN). O emulador usa o
// mesmo XML para desenhar o menu (rótulo = description) e manda os valores pelo id, como o ERP.
//
// De onde vem o XML: dashboards/NOME/componente.xml (copiado do Construtor, ou baixado com --componente N,
// que lê TSIGDG.CONFIG do componente N pela API, só leitura). Sem ele, o menu é montado com os nomes que o
// JSP lê (parametrosUsados), sem rótulos.
import { escaparXml } from './el.mjs';

export const ARQUIVO_COMPONENTE = 'componente.xml';

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const desescapar = (s) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENTIDADES[e]).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

/** Tipo do campo no menu a partir do `metadata` do ERP. */
function tipoDoMetadata(metadata = '') {
  const m = metadata.toLowerCase();
  if (m === 'dateperiod') return 'periodo';
  if (m === 'date' || m === 'datetime') return 'data';
  if (m.startsWith('multilist') || m.startsWith('singlelist') || m.startsWith('list')) return m.startsWith('multilist') ? 'lista' : 'opcao';
  if (m === 'integer' || m === 'decimal' || m.startsWith('entity:')) return 'numero';
  if (m === 'boolean') return 'opcao';
  return 'texto';
}

/**
 * Lê os parâmetros do menu lateral de um XML de componente.
 * @param {string} xml
 * @returns {{ parametros: { id: string, descricao: string, metadata: string, tipo: string, obrigatorio: boolean, sql: string | null, ordem: number }[], entradas: string[] }}
 */
export function lerComponente(xml) {
  const semComentarios = xml.replace(/<!--[\s\S]*?-->/g, '');
  const bloco = semComentarios.match(/<prompt-parameters\b[^>]*>([\s\S]*?)<\/prompt-parameters>/i)?.[1] ?? '';
  const parametros = [];
  for (const m of bloco.matchAll(/<parameter\b([^>]*?)(\/>|>([\s\S]*?)<\/parameter>)/gi)) {
    const atrib = Object.fromEntries([...m[1].matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)].map(([, k, v]) => [k, desescapar(v)]));
    if (!atrib.id) continue;
    const exp = (m[3] ?? '').match(/<expression\b[^>]*type\s*=\s*"sql"[^>]*>([\s\S]*?)<\/expression>/i)?.[1];
    const sql = exp ? desescapar(exp.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')).trim() : null;
    parametros.push({
      id: atrib.id,
      descricao: atrib.description || atrib.id,
      metadata: atrib.metadata || '',
      tipo: tipoDoMetadata(atrib.metadata),
      obrigatorio: atrib.required === 'true',
      sql,
      ordem: Number(atrib.order ?? parametros.length),
    });
  }
  parametros.sort((a, b) => a.ordem - b.ordem);
  const entradas = [...semComentarios.matchAll(/<html5component\b[^>]*entryPoint\s*=\s*"([^"]+)"/gi)].map((m) => m[1]);
  return { parametros, entradas };
}

/** Menu montado só com os nomes que o JSP lê (sem XML do componente): X.INI + X.FIN viram um período. */
export function menuDosNomes(nomes) {
  const lista = [...nomes].sort();
  const periodos = new Set(lista.filter((n) => /\.(INI|FIN)$/.test(n)).map((n) => n.replace(/\.(INI|FIN)$/, '')));
  const parametros = [...periodos].map((id) => ({ id, descricao: id, metadata: 'datePeriod', tipo: 'periodo', obrigatorio: false, sql: null }));
  for (const n of lista) if (!/\.(INI|FIN)$/.test(n) && !periodos.has(n)) parametros.push({ id: n, descricao: n, metadata: '', tipo: 'texto', obrigatorio: false, sql: null });
  return parametros;
}

/** Lê TSIGDG.CONFIG do componente `nugdg` pela API (só leitura), em pedaços (o CLOB pode passar de 4.000 caracteres). */
export async function baixarComponente(executarSql, nugdg) {
  const n = Number(nugdg);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`número de componente inválido: ${nugdg}`);
  const linhas = async (sql) => {
    const r = await executarSql(sql);
    if (String(r?.status) !== '1') throw new Error(String(r?.statusMessage || 'erro na consulta').replace(/<[^>]+>/g, ' ').trim());
    return r.responseBody?.rows ?? [];
  };
  const info = await linhas(`SELECT TITULO, DBMS_LOB.GETLENGTH(CONFIG) FROM TSIGDG WHERE NUGDG = ${n}`);
  if (!info.length) throw new Error(`componente ${n} não encontrado (TSIGDG).`);
  const [titulo, tamanho] = info[0];
  let xml = '';
  for (let ini = 1; ini <= (tamanho ?? 0); ini += 2000) xml += (await linhas(`SELECT DBMS_LOB.SUBSTR(CONFIG, 2000, ${ini}) FROM TSIGDG WHERE NUGDG = ${n}`))[0]?.[0] ?? '';
  return { titulo, xml };
}

/** dd/mm/aaaa → aaaa-mm-dd (para o <input type="date">); outros formatos passam como estão. */
const paraIso = (v) => (/^\d{2}\/\d{2}\/\d{4}$/.test(v ?? '') ? v.split('/').reverse().join('-') : (v ?? ''));

/**
 * Página do emulador com o menu lateral de filtros (à esquerda) e o componente num iframe (à direita).
 * Consulta /__emulador/versao: quando o `dev` refaz o pacote, recarrega o componente (ou a página, se o menu mudou).
 * @param {{ parametros: object[], valores: Record<string, string>, enderecoComponente: string, comando: string, origem: string, versao?: number, versaoMenu?: number }} o
 */
export function paginaMenuLateral({ parametros, valores, enderecoComponente, comando, origem, versao = 1, versaoMenu = 1 }) {
  const campo = (p) => {
    const rotulo = `<span class="rotulo">${escaparXml(p.descricao)}${p.obrigatorio ? ' <b>*</b>' : ''}</span><code>${escaparXml(p.id)}${p.tipo === 'periodo' ? '.INI / .FIN' : ''}</code>`;
    if (p.tipo === 'periodo') {
      return `<div class="campo" data-id="${escaparXml(p.id)}" data-tipo="periodo">${rotulo}
        <div class="duas"><input type="date" data-sufixo="INI" value="${escaparXml(paraIso(valores[`${p.id}.INI`]))}"><input type="date" data-sufixo="FIN" value="${escaparXml(paraIso(valores[`${p.id}.FIN`]))}"></div></div>`;
    }
    if (p.tipo === 'lista' || p.tipo === 'opcao') {
      return `<div class="campo" data-id="${escaparXml(p.id)}" data-tipo="${p.tipo}" data-valor="${escaparXml(valores[p.id] ?? '')}" data-sql="${p.sql ? 'sim' : ''}">${rotulo}
        <div class="opcoes">${p.sql ? '<em>carregando opções…</em>' : `<input type="text" placeholder="${p.tipo === 'lista' ? 'ex.: 1,2' : ''}" value="${escaparXml(valores[p.id] ?? '')}">`}</div></div>`;
    }
    const tipo = p.tipo === 'data' ? 'date' : p.tipo === 'numero' ? 'number' : 'text';
    const valor = p.tipo === 'data' ? paraIso(valores[p.id]) : (valores[p.id] ?? '');
    return `<div class="campo" data-id="${escaparXml(p.id)}" data-tipo="${p.tipo}">${rotulo}<input type="${tipo}" value="${escaparXml(valor)}"></div>`;
  };
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Emulador · menu lateral</title>
<style>
  :root { --borda: #d9dee3; --texto: #1d2630; --suave: #5d6b78; --cor: #1f6f5c; }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; font: 13px system-ui, sans-serif; color: var(--texto); background: #f4f6f8; }
  .tudo { display: flex; height: 100%; }
  aside { width: 290px; flex: none; background: #fff; border-right: 1px solid var(--borda); display: flex; flex-direction: column; }
  aside header { padding: 14px 16px 10px; border-bottom: 1px solid var(--borda); }
  aside header h1 { font-size: 14px; margin: 0 0 4px; }
  aside header p { margin: 0; color: var(--suave); font-size: 12px; line-height: 1.4; }
  form { padding: 12px 16px; overflow: auto; flex: 1; }
  .campo { margin-bottom: 14px; display: flex; flex-direction: column; gap: 4px; }
  .rotulo { font-weight: 600; } .rotulo b { color: #b3261e; }
  code { font-size: 11px; color: var(--suave); }
  input[type=text], input[type=number], input[type=date] { width: 100%; padding: 6px 8px; border: 1px solid var(--borda); border-radius: 6px; font: inherit; }
  .duas { display: flex; gap: 6px; } .duas input { min-width: 0; }
  .opcoes { max-height: 180px; overflow: auto; border: 1px solid var(--borda); border-radius: 6px; padding: 4px 8px; }
  .opcoes label { display: flex; gap: 6px; align-items: center; padding: 2px 0; }
  .opcoes:has(input[type=text]) { border: 0; padding: 0; }
  button { width: 100%; padding: 8px; border: 0; border-radius: 6px; background: var(--cor); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
  .cmd { border-top: 1px solid var(--borda); padding: 10px 16px 14px; }
  .cmd span { color: var(--suave); font-size: 11px; }
  .cmd pre { margin: 4px 0 0; white-space: pre-wrap; word-break: break-all; font-size: 11px; background: #f4f6f8; padding: 6px 8px; border-radius: 6px; }
  #aviso { margin: 8px 0 0; padding: 6px 8px; border-radius: 6px; font-size: 12px; white-space: pre-wrap; }
  #aviso.erro { background: #fdeceb; color: #8c1d18; } #aviso.ok { background: #e7f4ee; color: #1f6f5c; }
  iframe { flex: 1; border: 0; background: #fff; }
  @media (max-width: 700px) { .tudo { flex-direction: column; } aside { width: 100%; max-height: 50%; } }
</style></head><body><div class="tudo">
<aside>
  <header><h1>Filtros</h1><p>Como o menu lateral do componente no ERP. Os valores vão para a página pelo <code>id</code> de cada campo.<br>${escaparXml(origem)}</p><p id="aviso" hidden></p></header>
  <form id="filtros">${parametros.map(campo).join('\n') || '<p>Este pacote não lê nenhum parâmetro.</p>'}<button type="submit">Aplicar</button></form>
  <div class="cmd"><span>Mesmo filtro pela linha de comando:</span><pre id="comando"></pre></div>
</aside>
<iframe id="componente" title="componente"></iframe>
</div>
<script>
(function () {
  var base = ${JSON.stringify(enderecoComponente)}, comando = ${JSON.stringify(comando)};
  var versao = ${Number(versao)}, versaoMenu = ${Number(versaoMenu)};
  var form = document.getElementById('filtros');
  function br(v) { var m = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(v || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : v; }
  function valores() {
    var pares = [];
    form.querySelectorAll('.campo').forEach(function (c) {
      var id = c.dataset.id, tipo = c.dataset.tipo;
      if (tipo === 'periodo') {
        c.querySelectorAll('input').forEach(function (i) { if (i.value) pares.push([id + '.' + i.dataset.sufixo, br(i.value)]); });
      } else if (c.querySelector('input[type=checkbox], input[type=radio]')) {
        var marcados = [].map.call(c.querySelectorAll('input:checked'), function (i) { return i.value; });
        if (marcados.length) pares.push([id, marcados.join(',')]);
      } else {
        var i = c.querySelector('input'); if (i && i.value.trim()) pares.push([id, tipo === 'data' ? br(i.value) : i.value.trim()]);
      }
    });
    return pares;
  }
  function atualizar(carregar) {
    var pares = valores();
    document.getElementById('comando').textContent = comando + pares.map(function (p) { return ' --param ' + p[0] + '=' + p[1]; }).join('');
    if (carregar) document.getElementById('componente').src = base + '&__menu=1' + pares.map(function (p) { return '&' + encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1]); }).join('');
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); atualizar(true); });
  form.addEventListener('input', function () { atualizar(false); });
  var pendentes = [].filter.call(form.querySelectorAll('.campo[data-sql=sim]'), function () { return true; });
  Promise.all(pendentes.map(function (c) {
    return fetch('/__emulador/opcoes?id=' + encodeURIComponent(c.dataset.id)).then(function (r) { return r.json(); }).then(function (r) {
      var marcados = (c.dataset.valor || '').split(',').map(function (s) { return s.trim(); });
      var caixa = c.querySelector('.opcoes');
      if (r.erro) { caixa.innerHTML = '<input type="text" placeholder="ex.: 1,2"><em></em>'; caixa.querySelector('input').value = c.dataset.valor || ''; caixa.querySelector('em').textContent = 'opções: ' + r.erro; return; }
      caixa.innerHTML = '';
      r.opcoes.forEach(function (o) {
        var l = document.createElement('label'), i = document.createElement('input');
        i.type = c.dataset.tipo === 'opcao' ? 'radio' : 'checkbox'; i.name = c.dataset.id; i.value = o.value; i.checked = marcados.indexOf(String(o.value)) >= 0;
        l.appendChild(i); l.appendChild(document.createTextNode(' ' + o.label)); caixa.appendChild(l);
      });
    });
  })).then(function () { atualizar(true); }, function () { atualizar(true); });
  // dev: o pacote foi refeito → recarrega o componente com os mesmos filtros (ou a página, se o menu mudou)
  var aviso = document.getElementById('aviso');
  setInterval(function () {
    fetch('/__emulador/versao').then(function (r) { return r.json(); }).then(function (v) {
      if (v.versaoMenu !== versaoMenu) { location.reload(); return; }
      if (v.versao === versao) return;
      versao = v.versao;
      aviso.hidden = false;
      if (v.erro) { aviso.className = 'erro'; aviso.textContent = 'Não deu para refazer o pacote (a página mostra a versão anterior):\\n' + v.erro; return; }
      aviso.className = 'ok'; aviso.textContent = 'Atualizado às ' + new Date().toLocaleTimeString();
      var f = document.getElementById('componente'); f.src = f.src;
    }).catch(function () {});
  }, 1200);
})();
</script></body></html>`;
}
