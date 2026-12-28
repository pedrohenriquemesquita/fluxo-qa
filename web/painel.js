import { amostrar, csv, colecao } from './formatos.js';

const campo = id => document.getElementById(id);
const execucoes = [];
const massas = [];
const base = 'SELECT * FROM produtos';
const cenarios = [
  { nome: 'Sem saldo', sql: `${base} WHERE estoque = 0` },
  { nome: 'Abaixo do mínimo', sql: `${base} WHERE estoque < minimo` },
  { nome: 'No limite', sql: `${base} WHERE estoque = minimo` },
  { nome: 'Inventário completo', sql: base }
];
let editando = null;
let previa = null;

function acao(id, executar) {
  campo(id).onclick = async () => {
    campo('aviso').textContent = '';
    try {
      await executar();
    } catch (erro) {
      campo('aviso').textContent = erro.message;
    }
  };
}

async function obter(caminho) {
  const resposta = await fetch(caminho);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro);
  return dados;
}

function baixar(nome, dados) {
  const tabela = nome.endsWith('.csv');
  const arquivo = new Blob([tabela ? dados : JSON.stringify(dados, null, 2)], {
    type: tabela ? 'text/csv' : 'application/json'
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function texto(tag, valor, classe = '') {
  const el = document.createElement(tag);
  el.textContent = valor;
  el.className = classe;
  return el;
}

function linha(...valores) {
  const tr = document.createElement('tr');
  for (const valor of valores) {
    if (valor instanceof HTMLElement) tr.insertCell().append(valor);
    else tr.insertCell().textContent = valor;
  }
  return tr;
}

function opcoes(id, opcoes, indice = 0) {
  const lista = campo(id);
  lista.replaceChildren(...opcoes.map((nome, i) => new Option(nome, i)));
  lista.selectedIndex = opcoes.length ? indice : -1;
  lista.disabled = opcoes.length === 0;
}

function navegar(emTestes) {
  campo('suite').hidden = !emTestes;
  campo('bancada').hidden = emTestes;
  campo('regressao').setAttribute('aria-pressed', String(emTestes));
  campo('casos').setAttribute('aria-pressed', String(!emTestes));
}

acao('regressao', () => navegar(true));
acao('casos', () => navegar(false));
acao('tema', () => {
  const claro = document.body.classList.toggle('claro');
  campo('tema').textContent = claro ? 'Tema escuro' : 'Tema claro';
});

const versao = lote => lote.variante === 'estavel' ? 'Estável' : 'Regressão simulada';
const loteAtivo = () => execucoes[campo('historico').selectedIndex];

function evidencias() {
  const testes = loteAtivo().testes;
  campo('provas').replaceChildren(...testes.map(t => {
    const rotulo = t.passou ? texto('span', '✓  Passou', 'ok') : texto('span', '×  Falhou', 'falha');
    const tr = linha(t.nome, t.sku, t.quantidade, t.esperado, t.recebido, rotulo);
    if (!t.passou) tr.className = 'destaque';
    return tr;
  }));
}

function resumo(lote) {
  const cartao = document.createElement('article');
  cartao.className = 'resumo';
  const topo = document.createElement('div');
  topo.className = 'linha';
  const selo = lote.certificado ? texto('span', '✓  Certificada', 'ok') : texto('span', '×  Não certificada', 'falha');
  topo.append(texto('h2', versao(lote)), selo);
  const taxa = Math.round(100 * lote.aprovados / lote.testes.length);
  const contagem = texto('div', '', 'linha contagem');
  contagem.append(texto('strong', `${taxa}%`), texto('span', `${lote.aprovados} de ${lote.testes.length} testes passaram`));
  const barras = texto('div', '', 'barras');
  for (const t of lote.testes) {
    const barra = texto('div', '', t.passou ? 'passou' : 'erro');
    barra.title = t.nome;
    barras.append(barra);
  }
  cartao.append(topo, contagem, barras);
  return cartao;
}

async function comparar() {
  campo('comparar').disabled = true;
  try {
    const par = await Promise.all(['estavel', 'regressao'].map(v => obter(`/regressao?versao=${v}`)));
    campo('placar').replaceChildren(...par.map(resumo));
    execucoes.push(...par);
    opcoes('historico', execucoes.map((l, i) => `#${i + 1} · ${versao(l)}`), execucoes.length - 1);
    evidencias();
    campo('relatorio').disabled = false;
  } finally {
    campo('comparar').disabled = false;
  }
}

campo('historico').onchange = evidencias;
acao('relatorio', () => baixar(`relatorio-${loteAtivo().variante}.json`, loteAtivo()));
acao('comparar', comparar);

const produtos = sql => obter(`/produtos?sql=${encodeURIComponent(sql)}`);
const selecionado = () => cenarios[campo('cenario').selectedIndex];
const atual = () => massas[campo('amostras').selectedIndex];

function listar(indice = 0) {
  opcoes('cenario', cenarios.map(c => c.nome), indice);
  for (const id of ['gerar', 'editar', 'excluir', 'catalogo', 'postman']) campo(id).disabled = !cenarios.length;
}

function formulario(cenario = null) {
  editando = cenario;
  campo('nome').value = cenario?.nome ?? '';
  campo('sql').value = cenario?.sql ?? `${base} WHERE estoque < minimo`;
  campo('modo').textContent = cenario ? 'Editar cenário' : 'Novo cenário';
  campo('cancelar').hidden = !cenario;
}

function exibir() {
  const lista = previa ?? atual()?.lista ?? [];
  campo('resultado').textContent = `${previa ? 'Prévia' : 'Amostra'} · ${lista.length}`;
  campo('itens').replaceChildren(...lista.map(p => linha(p.sku, p.categoria, p.estoque, p.minimo)));
  for (const id of ['csv', 'colecao', 'remover']) campo(id).disabled = Boolean(previa) || !atual();
}

function historico() {
  previa = null;
  opcoes('amostras', massas.map(m => `${m.cenario.nome} · ${m.lista.length} itens`));
  exibir();
}

acao('editar', () => formulario(selecionado()));
acao('cancelar', () => formulario());
acao('excluir', () => {
  if (!confirm('Excluir o cenário? As amostras já geradas serão mantidas.')) return;
  cenarios.splice(campo('cenario').selectedIndex, 1);
  formulario();
  listar();
});
acao('prever', async () => {
  previa = await produtos(campo('sql').value);
  campo('amostras').selectedIndex = -1;
  exibir();
});
acao('salvar', async () => {
  const nome = campo('nome').value.trim();
  if (!nome) throw new Error('Dê um nome ao cenário.');
  if (cenarios.some(c => c !== editando && c.nome === nome)) throw new Error('Esse nome já existe.');
  const sql = campo('sql').value.trim();
  const alvo = editando;
  await produtos(sql);
  const indice = alvo ? cenarios.indexOf(alvo) : cenarios.length;
  if (indice < 0) return;
  cenarios[indice] = { nome, sql };
  listar(indice);
  formulario();
  historico();
});
acao('gerar', async () => {
  const cenario = selecionado();
  const quantidade = campo('quantidade').valueAsNumber;
  const lista = amostrar(await produtos(cenario.sql), quantidade);
  if (!lista.length) throw new Error('Nenhum produto atende ao filtro.');
  massas.unshift({ cenario, lista });
  historico();
});
campo('amostras').onchange = () => {
  previa = null;
  exibir();
};
acao('remover', () => {
  massas.splice(campo('amostras').selectedIndex, 1);
  historico();
});
acao('catalogo', () => baixar('cenarios.json', cenarios));
acao('csv', () => baixar('produtos.csv', csv(atual().lista)));
acao('postman', () => baixar('cenarios.postman_collection.json', colecao(location.origin, cenarios)));
acao('colecao', () => baixar('produtos.postman_collection.json', colecao(location.origin, [atual().cenario], atual().lista)));

listar();
historico();
campo('relatorio').disabled = true;
campo('comparar').click();
