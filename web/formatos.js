export function amostrar(produtos, n) {
  if (!Number.isInteger(n) || n < 0) throw new RangeError('Informe uma quantidade inteira não negativa.');
  const disponiveis = [...produtos];
  const escolha = [];
  const limite = n === 0 ? produtos.length : Math.min(produtos.length, n);
  while (escolha.length < limite) {
    const posicao = Math.floor(Math.random() * disponiveis.length);
    escolha.push(...disponiveis.splice(posicao, 1));
  }
  return escolha;
}

export function csv(produtos) {
  const campos = ['sku', 'categoria', 'estoque', 'minimo'];
  return [campos.join(','), ...produtos.map(p => campos.map(c => p[c]).join(','))].join('\r\n');
}

// Apenas a consulta passa pela URL. Valores esperados vêm do inventário local.
export function colecao(origem, cenarios, amostra) {
  const item = [];
  for (const { nome, sql } of cenarios) {
    const url = `{{laboratorio}}/produtos?sql=${encodeURIComponent(sql)}`;
    for (const produto of amostra ?? [null]) {
      const verificacao = produto
        ? `pm.expect(pm.response.json()).to.deep.include(${JSON.stringify(produto)});`
        : `pm.expect(pm.response.json()).to.be.an("array");`;
      item.push({
        name: produto ? `${nome} · ${produto.sku}` : nome,
        request: { method: 'GET', url },
        event: [{
          listen: 'test',
          script: { type: 'text/javascript', exec: [
            'pm.test("Consulta de estoque", () => {',
            '  pm.response.to.have.status(200);',
            `  ${verificacao}`,
            '});'
          ] }
        }]
      });
    }
  }
  return {
    info: {
      name: amostra ? 'Fluxo.QA · Amostra' : 'Fluxo.QA · Cenários',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
    },
    variable: [{ key: 'laboratorio', value: origem }],
    item
  };
}
