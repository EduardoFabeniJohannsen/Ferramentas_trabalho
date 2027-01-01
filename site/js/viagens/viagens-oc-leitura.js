// ======================================
// VIAGENS DA TRANSPORTADORA - LER A ORDEM DE COMPRA (OC)
// ======================================
// Só leitura e contas, sem tela, da OC que a W Rental manda para pagar vários fretes (o PDF "PEDIDO DE
// COMPRA"): o número, a emissão, o total e os blocos dos fretes (cliente, CRM, ficha de locação e data
// do frete, o texto que o 💳 da agenda monta). Depois, qual frete da agenda é o de cada bloco, com o que
// o banco comparou (sugerir_fretes_oc): cada frete vale para um bloco só. A situação de cada bloco: certo
// (o mesmo dia e a ficha, o CRM ou o cliente), para conferir (outro dia, ou mais de um frete igual), já
// em outra OC, repetido na própria OC ou não achado. E a conta da soma dos marcados com o total da OC.
//
// O PDF vem em pedaços soltos: as linhas se montam pela altura de cada um na página. O bloco pode
// começar numa página e acabar na outra, com o cabeçalho repetido no meio. OC em foto não tem texto: a
// pessoa digita o número e o total e marca os fretes à mão.


// quanto a altura de dois pedaços da mesma linha pode variar (pontos do PDF)
const FOLGA_LINHA_OC = 2;


// os pedaços de cada página ([[{ texto, x, y }]], y crescendo para cima, como no PDF) -> as linhas
function linhasTextoOc(paginas){

    return paginas.flatMap(itens => {

        const linhas = [];

        [...itens].sort((a, b) => b.y - a.y).forEach(item => {

            const ultima = linhas[linhas.length - 1];

            if(ultima && ultima.y - item.y <= FOLGA_LINHA_OC) ultima.itens.push(item);

            else linhas.push({ y: item.y, itens: [item] });
        });

        return linhas.map(linha => linha.itens.sort((a, b) => a.x - b.x).map(item => item.texto.trim()).join(" ").replace(/\s+/g, " ").trim());
    });
}


// "23/12/2026" -> "2026-12-23"; "" = data que não existe
function dataIsoOc(texto){

    const [, dia, mes, ano] = String(texto || "").match(/(\d{2})\/(\d{2})\/(\d{4})/) || [];

    const data = new Date(Number(ano), Number(mes) - 1, Number(dia));

    return ano && data.getMonth() === Number(mes) - 1 && data.getDate() === Number(dia) ? `${ano}-${mes}-${dia}` : "";
}


// os blocos dos fretes, na ordem: [{ cliente, crm, ficha, data }]
function blocosDaOc(linhas){

    const blocos = [];

    let bloco = null;

    linhas.forEach(linha => {

        const cliente = linha.match(/^["“”'\s]*Cliente\s*:\s*(.*)$/i);

        // o "Cliente:" do cabeçalho (a W Rental) vem na linha do Fornecedor
        if(cliente && !/Fornecedor\s*:/i.test(linha)){

            bloco = { cliente: cliente[1].trim(), crm: "", ficha: "", data: "" };

            return;
        }

        if(!bloco) return;

        const crm = linha.match(/^CRM\s*:\s*(.*)$/i);

        const ficha = linha.match(/^Ficha de Loca\S*\s*:\s*(.*)$/i);

        const data = linha.match(/^Data do\s*Frete\s*:\s*(.*)$/i);

        if(crm) bloco.crm = crm[1].trim();

        if(ficha) bloco.ficha = ficha[1].trim();

        if(data){

            bloco.data = dataIsoOc(data[1]);

            blocos.push(bloco);

            bloco = null;
        }
    });

    return blocos;
}


// { numero, emissao, total, blocos }: o que não achou fica vazio (total null)
function lerLinhasOc(linhas){

    const titulo = linhas.findIndex(linha => /PEDIDO DE COMPRA/i.test(linha));

    // o número fica embaixo do título, sozinho ou com a data da impressão do lado
    const numero = titulo < 0 ? "" : linhas.slice(titulo, titulo + 4).map(linha => linha.match(/(?:^|COMPRA\s+)(\d{3,10})(?=\s|$)/i)?.[1]).find(Boolean) || "";

    const emissao = linhas.map(linha => linha.match(/Emiss\S*\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1]).find(Boolean);

    const total = linhas.map(linha => linha.match(/(?:^|\s)Total\s*:\s*([\d.]+,\d{2})/i)?.[1]).filter(Boolean).pop();

    return { numero, emissao: dataIsoOc(emissao), total: total ? brToNumber(total) : null, blocos: blocosDaOc(linhas) };
}


// o PDF (File) -> o que leu; o PDF que não abre dá erro (leitor-pdf.js)
async function lerPdfOc(arquivo){

    const documento = await abrirPdf(arquivo, { disableFontFace: true });

    try{

        const paginas = [];

        for(let numero = 1; numero <= documento.numPages; numero++){

            const { items } = await (await documento.getPage(numero)).getTextContent();

            paginas.push(items.filter(item => String(item.str || "").trim()).map(item => ({ texto: item.str, x: item.transform[4], y: item.transform[5] })));
        }

        return lerLinhasOc(linhasTextoOc(paginas));

    }finally{

        documento.destroy();
    }
}


// ======================================
// O FRETE DE CADA BLOCO
// ======================================

// a 1ª palavra que diz quem é o cliente ("454 - WEG EQUIPAMENTOS S/A" -> "WEG")
function palavraClienteOc(nome){

    return semAcento(String(nome || "")).toUpperCase().replace(/^\s*\d+\s*-\s*/, "").split(/[^A-Z0-9]+/).find(palavra => palavra.length > 2) || "";
}


function diasEntreOc(um, outro){

    return Math.abs(Math.round((Date.parse(um) - Date.parse(outro)) / 86400000));
}


// quanto o frete parece o do bloco (0 = não é). O dia pesa mais, depois a ficha, o CRM e o cliente
function pontosFreteOc(bloco, candidato){

    const dias = diasEntreOc(bloco.data, candidato.frete.data);

    const cliente = palavraClienteOc(bloco.cliente);

    const mesmoCliente = !!cliente && cliente === palavraClienteOc(candidato.frete.cliente);

    // em outro dia, só com a ficha ou o CRM igual
    if(!candidato.ficha && !candidato.crm && (dias || !mesmoCliente)) return 0;

    return (dias ? 0 : 1000) + (candidato.ficha ? 400 : 0) + (candidato.crm ? 300 : 0) + (mesmoCliente ? 200 : 0) - dias;
}


function chaveBlocoOc(bloco){

    return [palavraClienteOc(bloco.cliente), bloco.crm, bloco.ficha, bloco.data].join("|").toUpperCase();
}


// [{ bloco, frete, situacao, oc }] na ordem dos blocos. situacao: "certo", "outro-dia", "mais-de-um",
// "outra-oc" (oc diz qual), "repetido" ou "nao-achou". candidatos: o que o banco devolveu
function atribuirFretesOc(blocos, candidatos){

    const pares = candidatos
        .map(candidato => ({ ...candidato, pontos: blocos[candidato.bloco] ? pontosFreteOc(blocos[candidato.bloco], candidato) : 0 }))
        .filter(par => par.pontos > 0)
        .sort((a, b) => b.pontos - a.pontos || a.bloco - b.bloco || a.frete.id - b.frete.id);

    const escolhidos = new Map();

    const usados = new Set();

    pares.forEach(par => {

        if(escolhidos.has(par.bloco) || usados.has(par.frete.id)) return;

        escolhidos.set(par.bloco, par);

        usados.add(par.frete.id);
    });

    return blocos.map((bloco, posicao) => {

        const par = escolhidos.get(posicao);

        if(!par){

            const repetido = blocos.some((outro, onde) => onde !== posicao && escolhidos.has(onde) && chaveBlocoOc(outro) === chaveBlocoOc(bloco));

            return { bloco, frete: null, situacao: repetido ? "repetido" : "nao-achou", oc: "" };
        }

        // outro frete que serviria do mesmo jeito e ficou sobrando
        const sobrou = pares.some(outro => outro.bloco === posicao && outro.pontos === par.pontos && !usados.has(outro.frete.id));

        const situacao = par.oc ? "outra-oc" : par.frete.data !== bloco.data ? "outro-dia" : sobrou ? "mais-de-um" : "certo";

        return { bloco, frete: par.frete, situacao, oc: par.oc || "" };
    });
}


// o frete já vem marcado (o de outro dia, a pessoa confere e marca)
function marcarSozinhoOc(item){

    return item.situacao === "certo" || item.situacao === "mais-de-um";
}


// ======================================
// A SOMA
// ======================================

// { soma, diferenca, semValor, bate }: diferenca > 0 = a OC paga a mais que os fretes; em centavos, para
// a conta fechar certo. O total que ainda falta digitar: diferenca null
function contaDaOc(total, fretes){

    const centavos = (valor) => Math.round(Number(valor || 0) * 100);

    const soma = fretes.reduce((conta, frete) => conta + centavos(frete.valor), 0);

    const diferenca = total > 0 ? centavos(total) - soma : null;

    return {
        soma: soma / 100,
        diferenca: diferenca === null ? null : diferenca / 100,
        semValor: fretes.filter(frete => frete.valor === null || frete.valor === undefined).length,
        bate: diferenca === 0
    };
}


// "✅ Bate com a OC" / "⚠️ A OC tem R$ 450,00 a mais que os fretes marcados"
function textoContaOc(conta){

    if(conta.diferenca === null) return "Informe o total da OC para conferir";

    if(conta.bate) return "✅ Bate com a OC";

    return `⚠️ A OC tem ${reaisViagem(Math.abs(conta.diferenca))} a ${conta.diferenca > 0 ? "mais" : "menos"} que os fretes marcados`;
}
