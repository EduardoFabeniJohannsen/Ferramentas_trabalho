// ======================================
// ANÁLISE DE FRETES - DADOS
// ======================================
// Busca os agendamentos com data no período (buscarAgendamentosDoPeriodo, em analise-comum.js) e deixa cada um pronto para as contas: valor do frete e nosso custo em número, máquinas, modelos e cidade do cliente, mais o que vai no 📥 Excel (cliente, proposta, motorista, de onde sai, para onde vai e os outros campos do agendamento: ficha, vendedor, NFs, início da cobrança, faturamento, observações). Abre para o admin e para quem tem o acesso "analise-fretes" (página Admin).

// as contas usam as da 1ª e 2ª linha; o resto é só para as colunas do 📥 Excel
// (analise-excel-colunas.js)
const COLUNAS_ANALISE_FRETES =
    "id, data, horario, tipo, status, transportadora, motorista, plataforma, plataforma_recolha, cliente, proposta, " +
    "frete, frete_conta, frete_nossa, origem_nome, origem_endereco, destino_nome, destino_endereco, " +
    "data_carregamento, horario_carregamento, ficha_locacao, contrato_bid, periodo, vendedor, referencia, card, " +
    "outros_contratos, proposta_recolha, referencia_recolha, nf_remessa, nf_retorno, data_cobranca, tarefas_adm, " +
    "frete_coleta, forma_pagamento, prazos_pagamento, pedido_compra, pedido_numero, obs_expedicao, obs_entrega, contato";


let fretesAnalise = [];

let carregandoAnalise = true;

let falhaAnalise = "";

// trocou o período no meio de uma busca: só a mais nova desenha
let buscaAnaliseAtual = 0;


function numeroOuNulo(valor){

    if(valor === null || valor === undefined || valor === "") return null;

    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : null;
}


// o que sai do nosso bolso: "Nossa conta" = o frete todo; "Conta do cliente" =
// nada; dividido = a parte por nossa conta. Sem valor informado: null
function nossoCustoDoFrete(valor, conta, parteNossa){

    if(valor === null) return null;

    if(conta === "cliente") return 0;

    if(conta === "dividido") return parteNossa ?? valor;

    return valor;
}


// "Construtora Alfa - Brusque/SC": o nome e a cidade (sem cidade no endereço, o
// endereço inteiro)
function localDoFrete(nome, endereco){

    const cidade = cidadeDoEndereco(endereco);

    return [String(nome || "").trim(), cidade || String(endereco || "").trim()]
        .filter(Boolean)
        .join(" - ");
}


// linha do banco -> frete pronto para as contas. A cidade é a do cliente: na
// coleta ele é a origem; no resto, o destino
function freteDaLinha(linha){

    const partes = separarPlataformas(linha.plataforma);

    const valor = numeroOuNulo(linha.frete);

    const conta = linha.frete_conta || "nossa";

    return {
        id: linha.id,
        data: linha.data || "",
        tipo: linha.tipo || "",
        status: linha.status || "",
        transportadora: String(linha.transportadora || "").trim(),
        valor,
        conta,
        nossoCusto: nossoCustoDoFrete(valor, conta, numeroOuNulo(linha.frete_nossa)),
        maquinas: partes.reduce((total, parte) => total + parte.quantidade, 0),
        modelos: partes.map(parte => ({
            modelo: modeloDaPlataforma(parte.patrimonio),
            quantidade: parte.quantidade
        })),
        // a do local do cliente; entrega na W Rental (a volta da manutenção
        // terceirizada): a da retirada, a oficina
        cidade: cidadeDoEndereco(
            ladoDoPatio(linha.tipo) === "destino" || ehLocalWR(linha.destino_nome) ? linha.origem_endereco : linha.destino_endereco
        ),
        // só para o 📥 Excel (analise-excel.js)
        detalhe: {
            horario: linha.horario || "",
            cliente: String(linha.cliente || "").trim(),
            proposta: String(linha.proposta || "").trim(),
            motorista: String(linha.motorista || "").trim(),
            plataforma: String(linha.plataforma || "").trim(),
            recolha: String(linha.plataforma_recolha || "").trim(),
            origem: localDoFrete(linha.origem_nome, linha.origem_endereco),
            destino: localDoFrete(linha.destino_nome, linha.destino_endereco)
        },
        // a linha do banco inteira: as outras colunas do 📥 Excel saem dela
        banco: linha
    };
}


async function carregarAnaliseFretes(){

    const busca = ++buscaAnaliseAtual;

    const { de, ate } = periodoAnalise();

    carregandoAnalise = true;

    falhaAnalise = "";

    desenharAnaliseFretes();

    if(!de || !ate || de > ate){

        fretesAnalise = [];

        carregandoAnalise = false;

        falhaAnalise = "Escolha um período: a data inicial não pode passar da final.";

        desenharAnaliseFretes();

        return;
    }

    try{

        const linhas = await buscarAgendamentosDoPeriodo(de, ate, COLUNAS_ANALISE_FRETES);

        if(busca !== buscaAnaliseAtual) return;

        fretesAnalise = linhas.map(freteDaLinha);

    }catch(erro){

        if(busca !== buscaAnaliseAtual) return;

        console.error("[analise-fretes] Falha ao carregar os agendamentos:", erro);

        fretesAnalise = [];

        falhaAnalise = "Não foi possível carregar os agendamentos (verifique a conexão).";
    }

    carregandoAnalise = false;

    atualizarTransportadorasAnalise();

    desenharAnaliseFretes();
}
