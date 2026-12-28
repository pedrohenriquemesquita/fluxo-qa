const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

async function validar() {
  const { abrirLaboratorio } = await import('../server.js');
  const app = abrirLaboratorio(0);
  await once(app, 'listening');
  let navegador;
  try {
    navegador = await chromium.launch(process.argv.includes('--chrome') ? { channel: 'chrome' } : {});
    const pagina = await navegador.newPage({ viewport: { width: 1320, height: 980 } });
    pagina.setDefaultTimeout(5000);
    const inicio = `http://127.0.0.1:${app.address().port}`;
    const problemas = [];
    pagina.on('pageerror', e => problemas.push(e.message));
    await pagina.route('**/*', rota => {
      if (new URL(rota.request().url()).origin === inicio) return rota.continue();
      problemas.push('Requisição externa');
      return rota.abort();
    });
    const clicar = id => pagina.locator(`#${id}`).click();
    async function exportar(id) {
      const espera = pagina.waitForEvent('download');
      await clicar(id);
      const arquivo = await espera;
      const conteudo = await readFile(await arquivo.path(), 'utf8');
      const semOrigem = conteudo.replaceAll(inicio, '');
      assert.doesNotMatch(semOrigem, /https?:\/\/(?!schema\.getpostman\.com\/)/);
      return id === 'csv' ? conteudo : JSON.parse(conteudo);
    }
    await pagina.goto(inicio);
    await pagina.waitForSelector('#provas .falha');
    assert.equal(await pagina.locator('#provas .falha').count(), 1);
    if (process.argv.includes('--preview')) {
      await pagina.screenshot({ path: join(__dirname, '..', 'preview.png'), fullPage: true });
    }
    assert.equal((await exportar('relatorio')).aprovados, 6);
    await pagina.selectOption('#historico', '0');
    assert.equal((await exportar('relatorio')).certificado, true);
    await clicar('comparar');
    await pagina.waitForSelector('#provas .falha');
    assert.equal(await pagina.locator('#historico option').count(), 4);
    await clicar('casos');
    await clicar('gerar');
    await pagina.waitForSelector('#itens tr');
    assert.equal((await exportar('csv')).split('\r\n').length, 3);
    assert.equal((await exportar('colecao')).item.length, 2);
    assert.equal((await exportar('catalogo')).length, 4);
    assert.equal((await exportar('postman')).item.length, 4);
    await pagina.fill('#nome', 'Desenho');
    await pagina.fill('#sql', "SELECT * FROM produtos WHERE categoria = 'desenho'");
    await clicar('prever');
    await pagina.waitForSelector('#itens tr:nth-child(4)');
    await clicar('salvar');
    await pagina.waitForSelector('#cenario option:nth-child(5)', { state: 'attached' });
    await clicar('gerar');
    await pagina.waitForSelector('#amostras option:nth-child(2)', { state: 'attached' });
    await clicar('editar');
    await pagina.fill('#nome', 'Materiais');
    await clicar('salvar');
    await pagina.waitForFunction(() => document.querySelector('#cenario option:checked').text === 'Materiais');
    assert.match(await pagina.locator('#amostras option:checked').innerText(), /Desenho/);
    pagina.once('dialog', d => d.accept());
    await clicar('excluir');
    await clicar('remover');
    assert.equal(await pagina.locator('#itens tr').count(), 2);
    await clicar('tema');
    await pagina.setViewportSize({ width: 375, height: 800 });
    for (const aba of ['casos', 'regressao']) {
      await clicar(aba);
      assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
    assert.deepEqual(problemas, []);
    console.log('Chromium: comparação, relatórios, cenários, histórico, exportações, tema, celular e tráfego local OK.');
  } finally {
    await navegador?.close();
    app.close();
  }
}

validar().catch(erro => { console.error(erro); process.exitCode = 1; });
