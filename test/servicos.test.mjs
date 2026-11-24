import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SERVICOS_LEITURA, precisaSessao, validarServico } from '../runtime/servicos.js';
import { htmlParaJsp } from '../lib/jsp.mjs';

test('só serviços da lista de leitura são aceitos', () => {
  assert.equal(validarServico('SessionManagerSP.getCoreSessions').modulo, 'mge');
  assert.equal(validarServico('SasConsoleSP.getSummary').modulo, 'sasserver');
  assert.throws(() => validarServico('CRUDServiceProvider.saveRecord'), /lista de serviços de leitura/);
  assert.throws(() => validarServico('DbExplorerSP.executeQuery'));
  assert.throws(() => validarServico('toString')); // nada herdado do Object.prototype
  assert.throws(() => validarServico(undefined));
});

test('todo serviço da lista diz o módulo e o que lê', () => {
  for (const [nome, s] of Object.entries(SERVICOS_LEITURA)) {
    assert.match(nome, /^[A-Za-z]+SP\.[A-Za-z]+$/);
    assert.match(s.modulo, /^[a-z]+$/);
    assert.ok(s.descricao);
  }
});

test('sessão do mge só entra na entrada quando há serviço fora do mge', () => {
  assert.equal(precisaSessao([]), false);
  assert.equal(precisaSessao(undefined), false);
  assert.equal(precisaSessao(['SessionManagerSP.getCoreSessions']), false);
  assert.equal(precisaSessao(['SessionManagerSP.getCoreSessions', 'SasConsoleSP.getSummary']), true);

  const html = '<html><head><meta charset="UTF-8"></head><body></body></html>';
  const sem = htmlParaJsp(html, {});
  assert.deepEqual(sem.erros, []);
  assert.doesNotMatch(sem.jsp, /snk-sessao|pageContext/);

  const com = htmlParaJsp(html, { sessao: true });
  assert.deepEqual(com.erros, []);
  assert.match(com.jsp, /<meta name="snk-sessao" content="\$\{pageContext\.session\.id\}">/);
});

test('EL da sessão no HTML sem pedir a sessão continua recusado', () => {
  const { erros } = htmlParaJsp('<html><head></head><body>${pageContext.session.id}</body></html>', {});
  assert.equal(erros.length, 1);
  assert.match(erros[0], /expressões EL inesperadas/);
});
