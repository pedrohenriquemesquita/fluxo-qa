import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { abrirLaboratorio } from '../server.js';
import { amostrar, colecao, csv } from '../web/formatos.js';

async function iniciar(t) {
  const app = abrirLaboratorio(0);
  t.after(() => app.close());
  await once(app, 'listening');
  const origem = `http://127.0.0.1:${app.address().port}`;
  async function ler(rota, status = 200) {
    const resposta = await fetch(origem + rota);
    assert.equal(resposta.status, status);
    return resposta.json();
  }
  return { origem, ler };
}

test('a versão estável entrega evidência correta para as sete regras', async t => {
  const { ler } = await iniciar(t);
  const resultado = await ler('/regressao?versao=estavel');
  assert.equal(resultado.certificado, true);
  assert.equal(resultado.aprovados, 7);
  assert.deepEqual(resultado.testes.map(c => c.recebido), [
    'Saldo: 1', 'Saldo: 0', 'Sem saldo', 'Sem saldo',
    'Quantidade inválida', 'Quantidade inválida', 'Item ausente'
  ]);
});

test('a regressão afeta apenas o limite e não altera o inventário', async t => {
  const { ler } = await iniciar(t);
  const antes = await ler('/produtos');
  const resultado = await ler('/regressao?versao=regressao');
  assert.equal(resultado.certificado, false);
  assert.equal(resultado.aprovados, 6);
  assert.deepEqual(resultado.testes.filter(c => !c.passou).map(c => [c.sku, c.quantidade]), [['LAPIS', 8]]);
  assert.deepEqual(await ler('/produtos'), antes);
});

test('filtros por categoria, valor e coluna de referência', async t => {
  const { ler } = await iniciar(t);
  const filtrar = filtro => ler('/produtos?sql=' + encodeURIComponent(`SELECT * FROM produtos WHERE ${filtro}`));
  assert.equal((await filtrar("categoria = 'jardim'")).length, 4);
  assert.deepEqual((await filtrar('estoque=0')).map(p => p.sku).sort(), ['REDE', 'TINTA']);
  assert.equal((await filtrar('estoque = minimo')).length, 2);
  assert.equal((await filtrar('estoque < minimo')).length, 5);
});

test('consultas fora do formato e versões desconhecidas são recusadas', async t => {
  const { ler } = await iniciar(t);
  for (const sql of ['', 'SELECT * FROM frutas', 'SELECT * FROM produtos WHERE estoque = -1']) {
    await ler('/produtos?sql=' + encodeURIComponent(sql), 400);
  }
  await ler('/regressao?versao=outra', 400);
});

test('amostragem sem repetição, limites e preservação da fonte', async t => {
  const { ler } = await iniciar(t);
  const dados = await ler('/produtos');
  const copia = structuredClone(dados);
  for (const n of [0, 3, 20]) {
    const amostra = amostrar(dados, n);
    assert.equal(new Set(amostra.map(p => p.sku)).size, n === 3 ? 3 : 12);
    assert.equal(csv(amostra).split('\r\n').length, amostra.length + 1);
  }
  assert.deepEqual(dados, copia);
  assert.throws(() => amostrar(dados, -1), RangeError);
  assert.throws(() => amostrar(dados, 0.5), RangeError);
});

test('as coleções apontam para o laboratório e reproduzem os produtos selecionados', async t => {
  const { origem, ler } = await iniciar(t);
  const filtro = { nome: 'Papelaria', sql: "SELECT * FROM produtos WHERE categoria = 'desenho'" };
  const dados = (await ler('/produtos')).filter(p => p.categoria === 'desenho');
  for (const amostra of [undefined, dados]) {
    const arquivo = colecao(origem, [filtro], amostra);
    assert.equal(arquivo.item.length, amostra ? 4 : 1);
    for (const chamada of arquivo.item) {
      const url = new URL(chamada.request.url.replace('{{laboratorio}}', arquivo.variable[0].value));
      assert.equal(url.origin, origem);
      assert.deepEqual(await ler(url.pathname + url.search), dados);
    }
  }
});
