import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inventario, consultar, executar } from './laboratorio.js';

const paginas = new Map([
  ['/', ['index.html', 'text/html']],
  ['/painel.js', ['painel.js', 'text/javascript']],
  ['/formatos.js', ['formatos.js', 'text/javascript']],
  ['/tema.css', ['tema.css', 'text/css']]
]);

export function abrirLaboratorio(porta = 4310) {
  const db = inventario();
  const servidor = createServer((req, res) => {
    const local = `127.0.0.1:${servidor.address().port}`;
    res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('Cache-Control', 'no-store');
    function enviar(status, valor, tipo = 'application/json') {
      res.writeHead(status, { 'Content-Type': tipo + '; charset=utf-8' });
      res.end(tipo === 'application/json' ? JSON.stringify(valor) : valor);
    }
    if (req.headers.host !== local) return enviar(403, { erro: 'Use o endereço local do laboratório.' });
    if (req.method !== 'GET') return enviar(405, { erro: 'Somente leitura.' });
    try {
      const { pathname, searchParams } = new URL(req.url, `http://${local}`);
      if (paginas.has(pathname)) {
        const [arquivo, tipo] = paginas.get(pathname);
        return enviar(200, readFileSync(new URL(`./web/${arquivo}`, import.meta.url)), tipo);
      }
      if (pathname === '/produtos') {
        return enviar(200, consultar(db, searchParams.get('sql') ?? 'SELECT * FROM produtos'));
      }
      if (pathname === '/regressao') {
        return enviar(200, executar(db, searchParams.get('versao')));
      }
      enviar(404, { erro: 'Rota desconhecida.' });
    } catch (e) {
      if (e instanceof RangeError) return enviar(400, { erro: e.message });
      enviar(500, { erro: 'Não foi possível concluir a operação.' });
    }
  });
  servidor.once('close', () => db.close());
  return servidor.listen(porta, '127.0.0.1');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  abrirLaboratorio().once('listening', () => console.log('Fluxo.QA · http://127.0.0.1:4310'));
}
