// ======================================
// AS UNIDADES DA W RENTAL
// ======================================
// A lista das unidades (cidade, UF e endereço), a de onde as máquinas saem por padrão (Itajaí), o nome de cada uma ("W Rental Joinville") e a busca pela cidade. A agenda usa na transferência entre unidades (agenda-unidades.js) e o mapa da agenda e da Minhas entregas, nos quadrados "W" e na saída da rota do dia.

// Endereços do site https://wrental.com.br/ (rodapé, novembro de 2026). O site
// não traz bairro nem CEP.
const UNIDADES_WRENTAL = [
    { cidade: "Itajaí", uf: "SC", endereco: "Av. Vereador Abrahão João Francisco, 3455, Itajaí/SC" },
    { cidade: "Joinville", uf: "SC", endereco: "Rodovia BR-101, 47305, Km 47,5 (Pista Norte), Joinville/SC" },
    { cidade: "Içara", uf: "SC", endereco: "Rodovia BR 101 SN - Poço 8, Içara/SC" },
    { cidade: "Curitiba", uf: "PR", endereco: "Rua João Ferreira Sobrinho, 44, Curitiba/PR" },
    { cidade: "Ponta Grossa", uf: "PR", endereco: "Avenida Souza Naves, 4381, Ponta Grossa/PR" },
    { cidade: "Eldorado do Sul", uf: "RS", endereco: "Av. das Indústrias, 1600, Eldorado do Sul/RS" },
    { cidade: "Ijuí", uf: "RS", endereco: "Pavilhão Comercial, 250 Rodovia RS 522 KM 34, Ijuí/RS" },
    { cidade: "Indaiatuba", uf: "SP", endereco: "Rua Emilio Lopes Cruz, 108, Indaiatuba/SP" },
    { cidade: "Vale do Paraíba (Jacareí)", uf: "SP", endereco: "Rodovia Geraldo Scavone, 4975, Jacareí/SP" }
];

// de onde sai por padrão
const UNIDADE_SAIDA_PADRAO = "Itajaí";


// "W Rental Joinville": o nome que vai na retirada, na entrega e no cliente
function nomeUnidade(unidade){

    return `W Rental ${unidade.cidade}`;
}


function unidadePorCidade(cidade){

    return UNIDADES_WRENTAL.find(unidade => unidade.cidade === cidade) || null;
}
