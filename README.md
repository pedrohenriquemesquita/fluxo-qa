# Fluxo.QA

Laboratório de testes de regressão com JavaScript, Node.js e SQLite em memória.

**Se há oito unidades disponíveis, posso reservar todas as oito?** Uma mudança de `<=` para `<` altera a resposta. O Fluxo.QA executa as duas versões lado a lado e mostra exatamente qual teste detecta a diferença.

![Comparação das versões e evidências por cenário](preview.png)

## Rodar em casa

Com **Node.js 22.13 ou mais recente**, execute na pasta do projeto:

```sh
npm test
npm start
```

Abra [127.0.0.1:4310](http://127.0.0.1:4310). Não é necessário instalar pacotes para usar o laboratório. Algumas versões do Node exibem um aviso experimental sobre `node:sqlite`.

## Experimentos

1. **Comparar versões.** A tela inicial executa sete testes por versão. A estável passa nos sete; a versão com o defeito intencional passa em seis. A linha destacada mostra a entrada, a saída esperada e a recebida. Escolha uma execução para baixar suas evidências em JSON.
2. **Gerar dados.** Em *Casos de teste*, selecione *Sem saldo* e clique em *Gerar massa*. A quantidade `0` traz todos os itens do filtro em ordem aleatória, sem repetições. Baixe o CSV e confira os dois produtos.
3. **Criar um cenário.** Dê um nome fictício, teste a consulta abaixo e salve. Gere uma amostra, edite o cenário e compare com o histórico: a amostra anterior mantém o filtro original.

```sql
SELECT * FROM produtos WHERE estoque < minimo
```

4. **Reproduzir no Postman.** Exporte o catálogo ou a amostra em formato Postman v2.1 e importe o arquivo com o laboratório em execução. O catálogo testa a resposta de cada consulta e a coleção de amostras verifica a presença dos produtos sorteados.

## Decisões de projeto

- **Reprodutibilidade:** 12 produtos fictícios, sem serviços de terceiros. Cada teste calcula uma reserva sem alterar o inventário. A simulação só muda a comparação no limite.
- **Consultas restritas:** o laboratório aceita `SELECT * FROM produtos` com um filtro opcional de estoque ou categoria. O texto é interpretado e convertido em instruções predefinidas, com parâmetros. O banco é de leitura após a inicialização.
- **Execução local:** o servidor escuta somente em `127.0.0.1`. Cada aba mantém cenários, amostras e execuções em memória até ser recarregada. Use dados fictícios também nos nomes, pois eles aparecem nas exportações.

## Testes de interface

Os testes HTTP e de domínio rodam com `npm test`. Para verificar também a navegação, as exportações e a tela móvel com Playwright:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:ui
```

Como alternativa, com o Chrome instalado, use `npm run test:ui -- --chrome`. O teste registra erros de página e bloqueia requisições fora do endereço local.
