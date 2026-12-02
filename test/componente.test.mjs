// Testes do XML do componente e do menu lateral do emulador (lib/componente.mjs). Rodar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baixarComponente, lerComponente, menuDosNomes, paginaMenuLateral } from '../lib/componente.mjs';

const XML = `<gadget>
  <prompt-parameters>
    <parameter id="EMPRESAS" description="Empresas" metadata="multiList:Integer" listType="sql" required="false" order="1">
      <expression type="SQL"><![CDATA[
        SELECT CODEMP AS VALUE, CODEMP || ' - ' || NOMEFANTASIA AS LABEL FROM TSIEMP WHERE CODEMP < 10 ORDER BY 1
      ]]></expression>
    </parameter>
    <!-- <parameter id="COMENTADO" description="não conta"/> -->
    <parameter id="PERIODO" description="Per&#237;odo &amp; datas" metadata="datePeriod" required="true" order="0"/>
    <parameter id="PARCEIRO" description="Parceiro" metadata="entity:Parceiro@CODPARC" order="2"/>
    <parameter id="NUNOTA" description="Nro. único" metadata="integer" order="3"/>
    <parameter id="OBS" description="Observação" metadata="text" order="4"/>
  </prompt-parameters>
  <level id="l" description="P"><container orientacao="V" tamanhoRelativo="100">
    <html5component id="h" entryPoint="dashboard.jsp"/></container></level>
</gadget>`;

test('lerComponente: parâmetros em ordem, tipo pelo metadata, SQL das opções, entidades e entryPoint', () => {
  const { parametros, entradas } = lerComponente(XML);
  assert.deepEqual(parametros.map((p) => [p.id, p.tipo]), [['PERIODO', 'periodo'], ['EMPRESAS', 'lista'], ['PARCEIRO', 'numero'], ['NUNOTA', 'numero'], ['OBS', 'texto']]);
  assert.equal(parametros[0].descricao, 'Período & datas');
  assert.equal(parametros[0].obrigatorio, true);
  assert.match(parametros[1].sql, /^SELECT CODEMP AS VALUE, .* WHERE CODEMP < 10 ORDER BY 1$/);
  assert.deepEqual(entradas, ['dashboard.jsp']);
  assert.deepEqual(lerComponente('<gadget/>'), { parametros: [], entradas: [] });
});

test('menuDosNomes: sem XML, X.INI + X.FIN viram um período e o resto texto', () => {
  const p = menuDosNomes(new Set(['P_NUNOTA', 'PERIODO.FIN', 'PERIODO.INI', 'EMPRESAS']));
  assert.deepEqual(p.map((x) => [x.id, x.tipo]), [['PERIODO', 'periodo'], ['EMPRESAS', 'texto'], ['P_NUNOTA', 'texto']]);
});

test('paginaMenuLateral: rótulos escapados, ids visíveis e valores iniciais (data em ISO)', () => {
  const { parametros } = lerComponente(XML);
  const html = paginaMenuLateral({ parametros, valores: { 'PERIODO.INI': '01/10/2026', 'PERIODO.FIN': '31/10/2026', EMPRESAS: '2' }, enderecoComponente: '/mge/html5component.mge?entryPoint=dashboard.jsp', comando: 'npm run emular -- fiscal', origem: '<teste>' });
  assert.match(html, /Período &amp; datas/);
  assert.match(html, /<code>EMPRESAS<\/code>/);
  assert.match(html, /value="2026-10-01"/);
  assert.match(html, /data-valor="2"/);
  assert.match(html, /&lt;teste&gt;/);
  assert.doesNotMatch(html, /<teste>/);
});

test('paginaMenuLateral: o script da página é JavaScript válido (todos os tipos de campo)', () => {
  const { parametros } = lerComponente(XML);
  const html = paginaMenuLateral({ parametros, valores: {}, enderecoComponente: '/mge/x', comando: 'npm run dev -- fiscal', origem: 'o', versao: 3, versaoMenu: 2 });
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /var versao = 3, versaoMenu = 2;/);
});

test('baixarComponente: lê TSIGDG.CONFIG em pedaços e recusa número inválido', async () => {
  const xml = 'x'.repeat(4500);
  const recebidos = [];
  const executarSql = async (sql) => {
    recebidos.push(sql);
    if (sql.includes('GETLENGTH')) return { status: '1', responseBody: { rows: [['Painel', xml.length]] } };
    const ini = Number(sql.match(/CONFIG, 2000, (\d+)/)[1]);
    return { status: '1', responseBody: { rows: [[xml.slice(ini - 1, ini - 1 + 2000)]] } };
  };
  const r = await baixarComponente(executarSql, '188');
  assert.equal(r.titulo, 'Painel');
  assert.equal(r.xml, xml);
  assert.ok(recebidos.every((s) => /^SELECT .* FROM TSIGDG WHERE NUGDG = 188$/.test(s)));
  await assert.rejects(baixarComponente(executarSql, '1; DROP'), /inválido/);
  await assert.rejects(baixarComponente(async () => ({ status: '1', responseBody: { rows: [] } }), 9), /não encontrado/);
});
