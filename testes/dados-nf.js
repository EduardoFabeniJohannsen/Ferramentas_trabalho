// Uma NF de remessa inventada: o DANFE de uma locadora de mentira para um cliente de mentira, com os
// CNPJs que um DANFE tem (o de quem emite, no alto e na chave de acesso; o do cliente, no bloco do
// destinatário; o da transportadora; um nos dados adicionais), todos inventados, com os dígitos do
// fim certos. Para os testes do CNPJ do cliente lido da NF (nf-cnpj.js).
//
// itensNf(opcoes): os pedaços do texto da página como o site lê do pdf.js ({ texto, x, y }, y
// crescendo para baixo); pdfNf(opcoes): o PDF de verdade (gerarPdf, do dados-folder.js), com o
// mesmo texto nos mesmos lugares. opcoes: destinatario (o CNPJ ou o CPF do cliente, como sai na
// nota; "" = sem), semChave, semTitulo (sem o título DESTINATÁRIO / REMETENTE), umaLinha (todos na
// mesma altura: a posição não ajuda) e embaralhada (a ordem do texto não segue a da página).
const { gerarPdf } = require("./dados-folder.js");

const CNPJS_NF = {
    emitente: "11.444.777/0001-61",
    // outra filial de quem emite (a NF entre filiais)
    filial: "11.444.777/0002-42",
    cliente: "11.222.333/0001-81",
    transportadora: "22.333.444/0001-81",
    // o da obra, nos dados adicionais
    obra: "55.666.777/0001-81"
};

const CPF_NF = "123.456.789-09";

// UF, ano e mês, o CNPJ de quem emite, modelo, série, número 4521, código e o dígito
const CHAVE_NF = "4226 1211 4447 7700 0161 5500 1000 0045 2110 0004 5219";

// a página do gerarPdf tem 595 de altura (o y do PDF cresce para cima)
const ALTURA_NF = 595;


function itensNf(opcoes = {}){

    const destinatario = opcoes.destinatario ?? CNPJS_NF.cliente;

    // [y, [[x, texto], ...]]
    const linhas = [
        [20, [[20, "RECEBEMOS DE LOCADORA FICTICIA LTDA OS PRODUTOS E/OU SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA AO LADO"]]],
        // o canhoto também fala do destinatário (não é o título do bloco)
        [32, [[20, "DESTINATÁRIO: CONSTRUTORA EXEMPLO LTDA - RUA DAS FLORES, 100"], [700, "NF-e Nº 000.004.521"]]],
        [70, [[20, "LOCADORA FICTICIA LTDA"], [330, "DANFE"], [480, "CHAVE DE ACESSO"]]],
        [82, [[480, opcoes.semChave ? "" : CHAVE_NF]]],
        [120, [[20, "NATUREZA DA OPERAÇÃO"], [480, "PROTOCOLO DE AUTORIZAÇÃO DE USO"]]],
        [130, [[20, "REMESSA DE BEM POR CONTA DE CONTRATO DE LOCAÇÃO"], [480, "342260000123456 01/12/2026 10:00:00"]]],
        [145, [[20, "INSCRIÇÃO ESTADUAL"], [480, "CNPJ"]]],
        [155, [[20, "255.123.456"], [480, CNPJS_NF.emitente]]],
        [175, [[20, opcoes.semTitulo ? "" : "DESTINATÁRIO / REMETENTE"]]],
        [187, [[20, "NOME / RAZÃO SOCIAL"], [480, "CNPJ / CPF"], [700, "DATA DA EMISSÃO"]]],
        [197, [[20, "CONSTRUTORA EXEMPLO LTDA"], [480, destinatario], [700, "01/12/2026"]]],
        [210, [[20, "ENDEREÇO"], [400, "BAIRRO / DISTRITO"], [600, "CEP"]]],
        [220, [[20, "RUA DAS FLORES, 100"], [400, "CENTRO"], [600, "88000-000"]]],
        [233, [[20, "MUNICÍPIO"], [300, "FONE / FAX"], [500, "UF"], [600, "INSCRIÇÃO ESTADUAL"]]],
        [243, [[20, "CIDADE EXEMPLO"], [300, "(47) 3333-4444"], [500, "SC"], [600, "254.987.654"]]],
        [265, [[20, "CÁLCULO DO IMPOSTO"]]],
        [277, [[20, "BASE DE CÁLCULO DO ICMS"], [300, "VALOR TOTAL DA NOTA"]]],
        [287, [[20, "0,00"], [300, "15.000,00"]]],
        [305, [[20, "TRANSPORTADOR / VOLUMES TRANSPORTADOS"]]],
        [317, [[20, "NOME / RAZÃO SOCIAL"], [400, "FRETE POR CONTA"], [600, "CNPJ / CPF"]]],
        [327, [[20, "TRANSPORTES EXEMPLO LTDA"], [400, "9 - SEM FRETE"], [600, CNPJS_NF.transportadora]]],
        [350, [[20, "DADOS DO PRODUTO / SERVIÇO"]]],
        [362, [[20, "PLATAFORMA ELEVATÓRIA DE TESTE"], [600, "1,0000"]]],
        [400, [[20, "DADOS ADICIONAIS"]]],
        [412, [[20, `LOCAL DA OBRA: CNPJ ${CNPJS_NF.obra}`]]]
    ];

    const itens = linhas.flatMap(([y, pedacos]) => pedacos
        .filter(([, texto]) => texto)
        .map(([x, texto]) => ({ texto, x, y: opcoes.umaLinha ? 0 : y })));

    // de trás para a frente, de três em três
    if(opcoes.embaralhada) return [0, 1, 2].flatMap(resto => itens.filter((_, i) => i % 3 === resto)).reverse();

    return itens;
}


function pdfNf(opcoes = {}){

    return gerarPdf([itensNf(opcoes).map(item => ({ s: item.texto, x: item.x, y: ALTURA_NF - item.y, h: 7 }))]);
}


module.exports = { CNPJS_NF, CPF_NF, CHAVE_NF, itensNf, pdfNf };
