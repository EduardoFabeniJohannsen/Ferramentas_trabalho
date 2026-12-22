// ======================================
// ANÁLISE DE FRETES - EXCEL: AS COLUNAS
// ======================================
// As informações (colunas) que o 📥 Excel pode ter, em grupos, na ordem de sempre: o agendamento, o
// cliente e o contrato, as máquinas, os locais, o frete, as NFs e a cobrança, o faturamento e as
// observações. Cada uma diz se vem marcada de início (as de sempre). A janela do relatório
// (analise-relatorio.js) mostra estes grupos para marcar; a planilha (analise-excel.js) usa o valor de
// cada uma.
//
// Coluna de dinheiro sempre soma na linha de total; data sai como data de
// verdade do Excel. Campo novo do agendamento: a coluna no banco entra em
// COLUNAS_ANALISE_FRETES (analise-dados.js) e a informação, aqui.

const FORMATO_DINHEIRO_EXCEL = '"R$" #,##0.00';

const FORMATO_DATA_EXCEL = "dd/mm/yyyy";

const ROTULOS_CONTA_EXCEL = { nossa: "Nossa conta", cliente: "Conta do cliente", dividido: "Dividido" };


// "2026-10-02" -> número de dia do Excel (sem passar pelo fuso do computador)
function serialExcel(iso){

    if(!/^\d{4}-\d{2}-\d{2}/.test(String(iso || ""))) return null;

    const [ano, mes, dia] = String(iso).slice(0, 10).split("-").map(Number);

    return (Date.UTC(ano, mes - 1, dia) - Date.UTC(1899, 11, 30)) / 86400000;
}


// troca técnica: "WTE12050 (recolhe WTE12045)"
function textoMaquinasExcel(frete){

    const { plataforma, recolha } = frete.detalhe;

    return recolha ? `${plataforma} (recolhe ${recolha})` : plataforma;
}


function textoBanco(frete, coluna){

    return String(frete.banco?.[coluna] ?? "").trim();
}


// a coleta com vários contratos: "Construtora Beta 712900 + Obra Gama"
function textoOutrosContratos(frete){

    const lista = frete.banco?.outros_contratos;

    return (Array.isArray(lista) ? lista : [])
        .map(contrato => [contrato?.cliente, contrato?.proposta].map(parte => String(parte || "").trim()).filter(Boolean).join(" "))
        .filter(Boolean)
        .join(" + ");
}


// "28/35 DD" (como o 🧾 faturamento da agenda)
function textoPrazosExcel(frete){

    const prazos = frete.banco?.prazos_pagamento;

    const lista = (Array.isArray(prazos) ? prazos : []).map(String).filter(Boolean);

    return lista.length ? `${lista.join("/")} DD` : "";
}


// troca de contrato: o frete da coleta e o da entrega (o banco guarda o total e
// o da coleta). Nos outros tipos, vazio
function partesFreteExcel(frete){

    if(frete.tipo !== TIPO_TROCA_CONTRATO || frete.valor === null) return null;

    const coleta = Math.max(0, Number(frete.banco?.frete_coleta) || 0);

    return { coleta, entrega: frete.valor - coleta };
}


// o dia em que a cobrança começa, nos tipos que começam contrato (vazio = o dia
// da entrega, como na agenda)
function inicioCobrancaExcel(frete){

    if(!TIPOS_CONTRATO_NOVO.includes(frete.tipo)) return null;

    return serialExcel(frete.banco?.data_cobranca || frete.data);
}


// { id, nome, largura, valor(frete), formato, soma, padrao }: padrao = marcada de
// início; soma = soma na linha de total (dinheiro sempre soma)
const GRUPOS_COLUNAS_EXCEL = [
    { nome: "Agendamento", colunas: [
        { id: "data", nome: "Data", largura: 11, valor: frete => serialExcel(frete.data), formato: FORMATO_DATA_EXCEL, padrao: true },
        { id: "horario", nome: "Horário", largura: 10, valor: frete => frete.detalhe.horario, padrao: true },
        { id: "tipo", nome: "Tipo", largura: 18, valor: frete => rotuloTipo(frete.tipo), padrao: true },
        { id: "status", nome: "Status", largura: 12, valor: frete => frete.status, padrao: true },
        { id: "transportadora", nome: "Transportadora", largura: 22, valor: frete => frete.transportadora || ROTULO_SEM_TRANSPORTADORA, padrao: true },
        { id: "motorista", nome: "Motorista", largura: 18, valor: frete => frete.detalhe.motorista, padrao: true },
        { id: "dataCarregamento", nome: "Data do carregamento", largura: 13, valor: frete => serialExcel(frete.banco?.data_carregamento), formato: FORMATO_DATA_EXCEL },
        { id: "horarioCarregamento", nome: "Horário do carregamento", largura: 12, valor: frete => textoBanco(frete, "horario_carregamento") }
    ] },
    { nome: "Cliente e contrato", colunas: [
        { id: "cliente", nome: "Cliente", largura: 30, valor: frete => frete.detalhe.cliente, padrao: true },
        { id: "proposta", nome: "Proposta", largura: 10, valor: frete => frete.detalhe.proposta, padrao: true },
        { id: "ficha", nome: "Ficha de locação", largura: 16, valor: frete => textoBanco(frete, "ficha_locacao") },
        { id: "bid", nome: "Contrato BID", largura: 10, valor: frete => frete.banco?.contrato_bid === true ? "Sim" : "" },
        { id: "periodo", nome: "Período", largura: 12, valor: frete => textoBanco(frete, "periodo") },
        { id: "vendedor", nome: "Vendedor", largura: 16, valor: frete => textoBanco(frete, "vendedor") },
        { id: "referencia", nome: "Referência", largura: 30, valor: frete => textoBanco(frete, "referencia") },
        { id: "card", nome: "Card", largura: 14, valor: frete => textoBanco(frete, "card") },
        { id: "outrosContratos", nome: "Outros contratos (coleta)", largura: 30, valor: textoOutrosContratos },
        { id: "propostaColeta", nome: "Proposta da coleta", largura: 12, valor: frete => textoBanco(frete, "proposta_recolha") },
        { id: "referenciaColeta", nome: "Referência da coleta", largura: 30, valor: frete => textoBanco(frete, "referencia_recolha") }
    ] },
    { nome: "Máquinas", colunas: [
        { id: "maquinas", nome: "Máquinas", largura: 24, valor: textoMaquinasExcel, padrao: true },
        { id: "quantidade", nome: "Qtd. de máquinas", largura: 10, valor: frete => frete.maquinas, soma: true },
        { id: "modelos", nome: "Modelos", largura: 16, valor: frete => [...new Set(frete.modelos.map(item => item.modelo).filter(Boolean))].join(", ") }
    ] },
    { nome: "Locais", colunas: [
        { id: "origem", nome: "Sai de", largura: 34, valor: frete => frete.detalhe.origem, padrao: true },
        { id: "destino", nome: "Vai para", largura: 34, valor: frete => frete.detalhe.destino, padrao: true },
        { id: "enderecoOrigem", nome: "Endereço de saída", largura: 40, valor: frete => textoBanco(frete, "origem_endereco") },
        { id: "enderecoDestino", nome: "Endereço de entrega", largura: 40, valor: frete => textoBanco(frete, "destino_endereco") },
        { id: "cidade", nome: "Cidade do cliente", largura: 20, valor: frete => frete.cidade }
    ] },
    { nome: "Frete", colunas: [
        { id: "conta", nome: "Frete por conta de", largura: 17, valor: frete => ROTULOS_CONTA_EXCEL[frete.conta] || frete.conta, padrao: true },
        { id: "valor", nome: "Valor do frete", largura: 15, valor: frete => frete.valor, formato: FORMATO_DINHEIRO_EXCEL, padrao: true },
        { id: "nossoCusto", nome: "Por nossa conta", largura: 15, valor: frete => frete.nossoCusto, formato: FORMATO_DINHEIRO_EXCEL, padrao: true },
        { id: "doCliente", nome: "Por conta do cliente", largura: 18, valor: frete => frete.valor === null ? null : frete.valor - frete.nossoCusto, formato: FORMATO_DINHEIRO_EXCEL, padrao: true },
        { id: "freteColeta", nome: "Frete da coleta (troca de contrato)", largura: 18, valor: frete => partesFreteExcel(frete)?.coleta ?? null, formato: FORMATO_DINHEIRO_EXCEL },
        { id: "freteEntrega", nome: "Frete da entrega (troca de contrato)", largura: 18, valor: frete => partesFreteExcel(frete)?.entrega ?? null, formato: FORMATO_DINHEIRO_EXCEL }
    ] },
    { nome: "NFs e cobrança", colunas: [
        { id: "nfRemessa", nome: "NF de remessa", largura: 14, valor: frete => textoBanco(frete, "nf_remessa") || String(frete.banco?.tarefas_adm?.nf?.numero || "").trim() },
        { id: "nfRetorno", nome: "NF de retorno", largura: 14, valor: frete => textoBanco(frete, "nf_retorno") },
        { id: "inicioCobranca", nome: "Início da cobrança", largura: 13, valor: inicioCobrancaExcel, formato: FORMATO_DATA_EXCEL }
    ] },
    { nome: "Faturamento", colunas: [
        { id: "formaPagamento", nome: "Forma de pagamento", largura: 16, valor: frete => textoBanco(frete, "forma_pagamento") },
        { id: "prazos", nome: "Prazo de pagamento", largura: 14, valor: textoPrazosExcel },
        { id: "pedido", nome: "Pedido de compra", largura: 16, valor: frete => frete.banco?.pedido_compra === true ? ["Sim", textoBanco(frete, "pedido_numero")].filter(Boolean).join(": ") : "" }
    ] },
    { nome: "Observações e contato", colunas: [
        { id: "obsExpedicao", nome: "Obs. da expedição", largura: 30, valor: frete => textoBanco(frete, "obs_expedicao") },
        { id: "obsEntrega", nome: "Obs. para a entrega", largura: 30, valor: frete => textoBanco(frete, "obs_entrega") },
        { id: "contato", nome: "Contato", largura: 30, valor: frete => textoBanco(frete, "contato") }
    ] }
];

// todas, na ordem de sempre
const COLUNAS_EXCEL = GRUPOS_COLUNAS_EXCEL.flatMap(grupo => grupo.colunas);

// as marcadas de início
const COLUNAS_EXCEL_PADRAO = COLUNAS_EXCEL.filter(coluna => coluna.padrao).map(coluna => coluna.id);


function colunaExcel(id){

    return COLUNAS_EXCEL.find(coluna => coluna.id === id) || null;
}
