import { DatabaseSync } from 'node:sqlite';

export function inventario() {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE produtos (sku TEXT PRIMARY KEY, categoria TEXT, estoque INTEGER, minimo INTEGER);
    INSERT INTO produtos VALUES
      ('LAPIS', 'desenho', 8, 3), ('TINTA', 'desenho', 0, 4),
      ('PAPEL', 'desenho', 5, 5), ('PINCEL', 'desenho', 2, 3),
      ('BOLA', 'esporte', 12, 4), ('REDE', 'esporte', 0, 1),
      ('RAQUETE', 'esporte', 4, 5), ('CORDA', 'esporte', 9, 2),
      ('REGADOR', 'jardim', 3, 3), ('VASO', 'jardim', 1, 4),
      ('SEMENTE', 'jardim', 15, 5), ('LUVA', 'jardim', 6, 3);
    PRAGMA query_only = ON;
  `);
  return db;
}

// O texto recebido nunca é executado. Cada opção corresponde a um fragmento fixo.
const comparadores = new Map(['=', '<', '>', '<=', '>='].map(op => [op, ` WHERE estoque ${op} `]));

export function consultar(db, texto) {
  const sql = texto.trim().replace(/\s+/g, ' ').toLowerCase();
  const base = 'select * from produtos';
  if (sql === base) return db.prepare(base).all();
  const filtro = sql.slice(base.length);
  if (sql.startsWith(base)) {
    const categoria = /^ where categoria *= *'(desenho|esporte|jardim)'$/.exec(filtro);
    if (categoria) return db.prepare(base + ' WHERE categoria = ?').all(categoria[1]);
    const saldo = /^ where estoque *(<=|>=|=|<|>) *(minimo|\d{1,3})$/.exec(filtro);
    if (saldo) {
      const stmt = base + comparadores.get(saldo[1]);
      return saldo[2] === 'minimo'
        ? db.prepare(stmt + 'minimo').all()
        : db.prepare(stmt + '?').all(Number(saldo[2]));
    }
  }
  throw new RangeError('Use SELECT * FROM produtos e um filtro de estoque ou categoria.');
}

function reservar(db, sku, quantidade, variante) {
  const produto = db.prepare('SELECT estoque FROM produtos WHERE sku = ?').get(sku);
  if (!produto) return 'Item ausente';
  if (quantidade <= 0 || !Number.isInteger(quantidade)) return 'Quantidade inválida';
  const permitido = variante === 'estavel'
    ? quantidade <= produto.estoque
    : quantidade < produto.estoque;
  return permitido ? `Saldo: ${produto.estoque - quantidade}` : 'Sem saldo';
}

const exemplos = [
  ['Abaixo do limite', 'LAPIS', 7, 'Saldo: 1'],
  ['Reserva no limite', 'LAPIS', 8, 'Saldo: 0'],
  ['Acima do limite', 'LAPIS', 9, 'Sem saldo'],
  ['Estoque zerado', 'REDE', 1, 'Sem saldo'],
  ['Quantidade zero', 'BOLA', 0, 'Quantidade inválida'],
  ['Quantidade fracionada', 'VASO', 0.5, 'Quantidade inválida'],
  ['Produto inexistente', 'GIZ', 1, 'Item ausente']
];

export function executar(db, variante) {
  if (!['estavel', 'regressao'].includes(variante)) throw new RangeError('Versão desconhecida.');
  const testes = exemplos.map(([nome, sku, quantidade, esperado]) => {
    const recebido = reservar(db, sku, quantidade, variante);
    return { nome, sku, quantidade, esperado, recebido, passou: esperado === recebido };
  });
  const aprovados = testes.filter(t => t.passou).length;
  return {
    variante, testes, aprovados,
    certificado: testes.length > 0 && testes.every(t => t.passou && t.recebido && t.esperado)
  };
}
