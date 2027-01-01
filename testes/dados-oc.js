// Uma ordem de compra (OC) inventada, no desenho do PDF "PEDIDO DE COMPRA" que a W Rental manda para a
// transportadora: o cabeçalho com os dois lados na mesma altura (cliente e fornecedor), o pagamento, o
// item FRETE, os blocos dos fretes e os totais. O último bloco começa na 1ª página e acaba na 2ª, com o
// cabeçalho repetido no meio. Clientes, números e valores de mentira.
//
// paginasOc({ numero, emissao, total, blocos }): os pedaços do texto como o pdf.js dá ({ texto, x, y }, y
// crescendo para cima); pdfOc: o PDF de verdade. blocos: [{ cliente, crm, ficha, data }], a data como
// sai na OC (23/12/2026); junto: sem o espaço depois dos dois pontos.
const { gerarPdf } = require("./dados-folder.js");

function paginasOc({ numero, emissao, total, blocos }){

    const item = (x, y, texto) => ({ texto, x, y });

    const cabecalho = (pagina) => [item(253, 580, "PEDIDO DE COMPRA"), item(290, 565, numero), item(516, 592, `${emissao} 14:25`), item(550, 550, `PÁG.: ${pagina}`)];

    const primeira = [
        ...cabecalho(1),
        item(298, 535, "Fornecedor:"), item(364, 535, "TRANSPORTES FICTICIOS LTDA"), item(35, 535, "Cliente:"), item(105, 535, "LOCADORA FICTICIA"),
        item(38, 524, "Número solicitação:"), item(298, 524, "Emissão:"), item(364, 525, emissao),
        item(62, 500, "28"), item(112, 500, "27/01/2027"), item(220, 500, total),
        item(31, 480, "FRETE"), item(461, 480, "1"), item(550, 480, total)
    ];

    const segunda = [...cabecalho(2)];

    blocos.forEach(({ cliente, crm, ficha, data, junto }, i) => {

        const espaco = junto ? "" : " ";

        const ultimo = i === blocos.length - 1;

        const topo = 460 - i * 36;

        // o nome do cliente vem quebrado em pedaços
        const [comeco, ...resto] = cliente.split(" ");

        primeira.push(item(31, topo, `"Cliente:${espaco}${comeco}`), ...(resto.length ? [item(150, topo, resto.join(" "))] : []));

        const destino = ultimo ? segunda : primeira;

        const base = ultimo ? 530 : topo - 8;

        destino.push(item(31, base, `CRM:${espaco}${crm}`), item(31, base - 8, `Ficha de Locação:${espaco}${ficha}`), item(31, base - 16, "Data do"), item(70, base - 16, `Frete:${espaco}${data}"`));
    });

    segunda.push(item(43, 300, "Total dos serviços:"), item(221, 300, total), item(43, 280, "Frete:"), item(236, 281, "0,00"), item(358, 260, "Total :"), item(536, 260, total));

    return [primeira, segunda];
}


function pdfOc(opcoes){

    return gerarPdf(paginasOc(opcoes).map(itens => itens.map(({ texto, x, y }) => ({ s: texto, x, y, h: 7 }))));
}


module.exports = { paginasOc, pdfOc };
