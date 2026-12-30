// As regras comerciais de mentira (a tabela regras_comerciais: o seguro, a bitributação, a validade
// da proposta, o boleto do frete, os prazos de pagamento e os limites de desconto), para os testes
// das Propostas (apoio-propostas.js e apoio-gerar-propostas.js) e da WEG (teste-weg.js). Os valores
// são inventados, redondos para a conta do teste ficar fácil de seguir: as de verdade ficam só no
// banco (o repositório é público). Não abre o navegador. Uso:
//
//   const { REGRAS_COMERCIAIS, LINHAS_REGRAS_COMERCIAIS } = require("./dados-regras-comerciais.js");
//   REGRAS_COMERCIAIS.TAXA_SEGURO // 0.1 (10%)
//   LINHAS_REGRAS_COMERCIAIS      // [{ chave, valor }], como o banco devolve

const REGRAS_COMERCIAIS = {
    // 10% sobre a locação
    TAXA_SEGURO: 0.1,
    // 50% sobre o frete da locação complementar
    ACRESCIMO_BITRIBUTACAO: 0.5,
    DIAS_VALIDADE_PROPOSTA: 5,
    DIAS_VENCIMENTO_BOLETO_FRETE: 10,
    PRAZO_PAGAMENTO_PADRAO: 35,
    // locação de até 10 dias: prazo de 9; até 20: 18; até 30: 25; acima: 40
    PRAZOS_CLIENTE_NOVO: [{ ate: 10, prazo: 9 }, { ate: 20, prazo: 18 }, { ate: 30, prazo: 25 }],
    PRAZO_CLIENTE_NOVO_ACIMA: 40,
    // 1 máquina: 25%; 2 ou 3: 20%; 4 ou 5: 12%; 6 ou mais: 4%
    LIMITES_DESCONTO_RESUMO: [[1, 25], [2, 20], [4, 12], [6, 4]]
};

const LINHAS_REGRAS_COMERCIAIS = Object.entries(REGRAS_COMERCIAIS).map(([chave, valor]) => ({ chave, valor }));

module.exports = { REGRAS_COMERCIAIS, LINHAS_REGRAS_COMERCIAIS };
