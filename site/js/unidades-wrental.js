// ======================================
// AS UNIDADES DA W RENTAL
// ======================================
// A lista das unidades (cidade, UF e endereço), a de onde as máquinas saem por padrão (Itajaí), o nome de cada uma ("W Rental Joinville") e a busca pela cidade. A agenda usa na transferência entre unidades (agenda-unidades.js) e o mapa da agenda e da Minhas entregas, nos quadrados "W" e na saída da rota do dia. Cada unidade é também uma filial do estoque: a chave (o acesso no Admin), o id da linha dela no banco (resumo_estoque) e os nomes que a coluna da filial do relatório pode trazer. As filiais só do estoque (Caxias do Sul, que não está no site da W Rental) ficam fora da agenda e do mapa; o estoque, a consulta da agenda e o Admin usam as duas listas juntas (FILIAIS_WRENTAL).
//
// Endereços do site https://wrental.com.br/ (rodapé, novembro de 2026). O site
// não traz bairro nem CEP. A ordem é a das filiais na tela. O id do estoque não
// muda nunca (é a linha no banco; o SQL das filiais repete esta lista).

const UNIDADES_WRENTAL = [
    { cidade: "Itajaí", uf: "SC", endereco: "Av. Vereador Abrahão João Francisco, 3455, Itajaí/SC",
        filial: "ITAJAI", idEstoque: 1, apelidos: ["ITAJAI"] },
    { cidade: "Joinville", uf: "SC", endereco: "Rodovia BR-101, 47305, Km 47,5 (Pista Norte), Joinville/SC",
        filial: "JOINVILLE", idEstoque: 2, apelidos: ["JOINVILLE"] },
    { cidade: "Içara", uf: "SC", endereco: "Rodovia BR 101 SN - Poço 8, Içara/SC",
        filial: "ICARA", idEstoque: 3, apelidos: ["ICARA"] },
    { cidade: "Curitiba", uf: "PR", endereco: "Rua João Ferreira Sobrinho, 44, Curitiba/PR",
        filial: "CURITIBA", idEstoque: 4, apelidos: ["CURITIBA"] },
    { cidade: "Ponta Grossa", uf: "PR", endereco: "Avenida Souza Naves, 4381, Ponta Grossa/PR",
        filial: "PONTA_GROSSA", idEstoque: 5, apelidos: ["PONTA GROSSA", "P GROSSA"] },
    { cidade: "Eldorado do Sul", uf: "RS", endereco: "Av. das Indústrias, 1600, Eldorado do Sul/RS",
        filial: "ELDORADO_DO_SUL", idEstoque: 6, apelidos: ["ELDORADO DO SUL", "ELDORADO"] },
    { cidade: "Ijuí", uf: "RS", endereco: "Pavilhão Comercial, 250 Rodovia RS 522 KM 34, Ijuí/RS",
        filial: "IJUI", idEstoque: 7, apelidos: ["IJUI"] },
    { cidade: "Indaiatuba", uf: "SP", endereco: "Rua Emilio Lopes Cruz, 108, Indaiatuba/SP",
        filial: "INDAIATUBA", idEstoque: 8, apelidos: ["INDAIATUBA"] },
    { cidade: "Vale do Paraíba (Jacareí)", uf: "SP", endereco: "Rodovia Geraldo Scavone, 4975, Jacareí/SP",
        filial: "JACAREI", idEstoque: 9, apelidos: ["VALE DO PARAIBA", "V PARAIBA", "JACAREI"] }
];

// filiais que aparecem no relatório do estoque mas não estão no site (sem endereço): só o estoque,
// a consulta da agenda e o Admin as usam; a transferência entre unidades e o mapa, não
const FILIAIS_SO_ESTOQUE = [
    { cidade: "Caxias do Sul", uf: "RS", filial: "CAXIAS_DO_SUL", idEstoque: 10, apelidos: ["CAXIAS DO SUL", "CAXIAS"] }
];

// todas as filiais do estoque, na ordem da tela
const FILIAIS_WRENTAL = [...UNIDADES_WRENTAL, ...FILIAIS_SO_ESTOQUE];

// de onde sai por padrão
const UNIDADE_SAIDA_PADRAO = "Itajaí";


// "W Rental Joinville": o nome que vai na retirada, na entrega e no cliente
function nomeUnidade(unidade){

    return `W Rental ${unidade.cidade}`;
}


function unidadePorCidade(cidade){

    return UNIDADES_WRENTAL.find(unidade => unidade.cidade === cidade) || null;
}
