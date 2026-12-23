// ======================================
// AGENDA - OUTROS CONTRATOS (coleta)
// ======================================
// Coleta de mais de uma proposta no mesmo lugar: 1 cliente com 2 contratos, ou 2 clientes. O
// primeiro contrato são os campos de sempre (Cliente, Nº da proposta, Período, Ficha de locação e
// Referência); cada outro é um bloco (cliente, proposta, período e, se quiser, a ficha de locação e
// a referência do Zap digitada à mão), guardado no campo escondido agOutrosContratos e na coluna
// outros_contratos (lista). As máquinas continuam numa lista só. Na mensagem do Zap vai uma
// referência por contrato, cada uma com a sua (digitada, ou montada sozinha) e, no contrato BID, a
// sua ficha; na lista, os clientes juntos ("Alfa + Beta"), as propostas ("712804 / 713000") e as
// fichas ("4521 + 4522", agenda-ficha-locacao.js). Só na coleta: em outro tipo o bloco some e não
// conta. Entrega/coleta e troca de contrato: no Zap saem as duas referências digitadas, a da coleta
// e a da entrega (`agenda-entrega-coleta.js`).
//
// A ficha e a referência vão dentro da lista (jsonb), sem coluna nova: não precisa de SQL. Os
// emails do ✉️ continuam com a ficha do 1º contrato.

const TIPO_COM_OUTROS_CONTRATOS = TIPO_COLETA;


// { cliente, proposta, periodo } sem espaços sobrando; a ficha e a referência
// (do Zap, digitada à mão) só quando preenchidas
function contratoLimpo(contrato){

    const limpo = {
        cliente: String(contrato?.cliente || "").trim().replace(/\s+/g, " "),
        proposta: String(contrato?.proposta || "").trim(),
        periodo: String(contrato?.periodo || "").trim()
    };

    const ficha = String(contrato?.ficha || "").trim().replace(/\s+/g, " ");

    const referencia = String(contrato?.referencia || "").trim();

    if(ficha) limpo.ficha = ficha;

    if(referencia) limpo.referencia = referencia;

    return limpo;
}


// do banco (lista) ou do campo escondido (texto JSON); a linha toda em branco
// só fica com manterVazias (o formulário e o rascunho)
function listaOutrosContratos(valor, manterVazias = false){

    let lista = valor;

    if(typeof valor === "string"){

        try{

            lista = JSON.parse(valor || "[]");

        }catch(erro){

            lista = [];
        }
    }

    return (Array.isArray(lista) ? lista : [])
        .map(contratoLimpo)
        .filter(contrato => manterVazias || contrato.cliente || contrato.proposta || contrato.periodo || contrato.ficha || contrato.referencia);
}


// o primeiro (os campos de sempre, com a ficha e a referência de cima) e os
// outros; fora da coleta, só o primeiro
function contratosDoAgendamento(item){

    const outros =
        item.tipo === TIPO_COM_OUTROS_CONTRATOS
            ? listaOutrosContratos(item.outrosContratos)
            : [];

    return [contratoLimpo({ ...item, ficha: item.fichaLocacao }), ...outros];
}


// "Construtora Alfa" ou "Alfa + Beta" (o mesmo cliente aparece uma vez só)
function textoClientesAgendamento(item){

    const nomes = [];

    contratosDoAgendamento(item).forEach(({ cliente }) => {

        const repetido =
            nomes.some(nome => semAcentoMinusculo(nome) === semAcentoMinusculo(cliente));

        if(cliente && !repetido) nomes.push(cliente);
    });

    return nomes.join(" + ");
}


// "712804" ou "712804 / 713000"
function textoPropostasAgendamento(item){

    return contratosDoAgendamento(item)
        .map(contrato => contrato.proposta)
        .filter(Boolean)
        .join(" / ");
}


// ======================================
// MENSAGEM DO ZAP: UMA REFERÊNCIA POR CONTRATO
// ======================================
// Um contrato só: a referência de sempre (referenciaZap, agenda-zap.js). Com
// mais, as máquinas não são de um contrato só: cada linha sai sem o modelo,
// CLIENTE_PERÍODO - Proposta: N. Cada contrato com a sua referência digitada à
// mão e, no contrato BID (a caixa de cima vale para todos), a sua ficha
// (agenda-ficha-locacao.js).

function referenciasZap(item){

    // entrega/coleta e troca de contrato: as duas digitadas, a da coleta e a da
    // entrega (agenda-entrega-coleta.js)
    if(TIPOS_DUAS_REFERENCIAS.includes(item.tipo)) return referenciasEntregaColetaZap(item);

    const contratos = contratosDoAgendamento(item);

    if(contratos.length === 1) return [referenciaZap(item)];

    return contratos.map(contrato =>
        referenciaZap({
            ...contrato,
            tipo: item.tipo,
            plataforma: "",
            contratoBid: item.contratoBid,
            fichaLocacao: contrato.ficha || ""
        })
    );
}


// ======================================
// FORMULÁRIO
// ======================================
// As linhas são só a tela: o que vale (salvar, rascunho) é o campo escondido
// agOutrosContratos, em JSON. Carregar antes de agenda-modal.js.

function criarCampoContrato(classe, valor, dica, lista){

    const campo = criar("input", classe);

    campo.type = "text";

    campo.autocomplete = "off";

    campo.placeholder = dica;

    campo.title = dica;

    campo.value = valor;

    if(lista) campo.setAttribute("list", lista);

    return campo;
}


// cliente, proposta e período; embaixo, a ficha e a referência (as duas opcionais)
function criarLinhaContrato(contrato, numero){

    const linha = criar("div", "ag-contrato-linha");

    const referencia =
        criarCampoContrato("ag-contrato-referencia", contrato.referencia || "", "Referência do Zap (à mão)");

    referencia.title = "A referência deste contrato na mensagem do Zap, digitada à mão. Em branco, ela monta sozinha (CLIENTE_PERÍODO - Proposta: N).";

    const ficha =
        criarCampoContrato("ag-contrato-ficha", contrato.ficha || "", "Ficha de locação", "listaFichaLocacao");

    ficha.title = "A ficha de locação deste contrato, se tiver: o número, ou AGUARDANDO CSC. No contrato BID, ela vai na referência do Zap.";

    const remover = criar("button", "btn-secundario", "−");

    remover.type = "button";

    remover.title = "Tirar este contrato";

    remover.addEventListener("click", () => removerLinhaContrato(linha));

    linha.append(
        criar("span", "ag-contrato-numero", String(numero)),
        criarCampoContrato("ag-contrato-cliente", contrato.cliente, "Cliente", "listaClientesAgenda"),
        criarCampoContrato("ag-contrato-proposta", contrato.proposta, "Proposta"),
        criarCampoContrato("ag-contrato-periodo", contrato.periodo, "Período", "listaPeriodos"),
        ficha,
        referencia,
        remover
    );

    return linha;
}


// as linhas -> campo escondido (vai também a linha ainda em branco: o
// rascunho guarda o formulário como está)
function sincronizarOutrosContratos(){

    const linhas = Array.from($("listaOutrosContratos").querySelectorAll(".ag-contrato-linha"));

    const lista = linhas.map(linha => contratoLimpo({
        cliente: linha.querySelector(".ag-contrato-cliente").value,
        proposta: linha.querySelector(".ag-contrato-proposta").value,
        periodo: linha.querySelector(".ag-contrato-periodo").value,
        ficha: linha.querySelector(".ag-contrato-ficha").value,
        referencia: linha.querySelector(".ag-contrato-referencia").value
    }));

    $("agOutrosContratos").value = lista.length ? JSON.stringify(lista) : "";

    // o número de cada linha (o primeiro contrato são os campos de cima)
    linhas.forEach((linha, indice) => {

        linha.querySelector(".ag-contrato-numero").innerText = String(indice + 2);
    });

    atualizarBlocoOutrosContratos();
}


// campo escondido -> linhas (ao abrir o formulário)
function desenharOutrosContratos(){

    $("listaOutrosContratos").replaceChildren(
        ...listaOutrosContratos($("agOutrosContratos").value, true)
            .map((contrato, indice) => criarLinhaContrato(contrato, indice + 2))
    );

    atualizarBlocoOutrosContratos();
}


// o mais comum é o mesmo cliente com outro contrato: a linha já vem com ele
function adicionarOutroContrato(){

    const quantos = $("listaOutrosContratos").querySelectorAll(".ag-contrato-linha").length;

    const linha =
        criarLinhaContrato(contratoLimpo({ cliente: $("agCliente").value }), quantos + 2);

    $("listaOutrosContratos").appendChild(linha);

    sincronizarOutrosContratos();

    linha.querySelector(".ag-contrato-proposta").focus();

    agendarRascunho();
}


function removerLinhaContrato(linha){

    linha.remove();

    sincronizarOutrosContratos();

    agendarRascunho();
}


// só na coleta; com outros contratos, o primeiro ganha o nome "Contrato 1"
function atualizarBlocoOutrosContratos(){

    const coleta = $("agTipo").value === TIPO_COM_OUTROS_CONTRATOS;

    $("blocoOutrosContratos").style.display = coleta ? "" : "none";

    const temOutros =
        coleta && $("listaOutrosContratos").querySelector(".ag-contrato-linha") !== null;

    $("rotuloOutrosContratos").innerText =
        temOutros
            ? "Outros contratos (o 1 é o de cima: Cliente, proposta, período, ficha e referência)"
            : "Mais de um contrato nesta coleta?";
}


// ao salvar: { lista } pronta para o banco, ou { erro }. Fora da coleta, nenhum.
// Contrato sem cliente é do mesmo cliente de cima; período no formato da agenda
function conferirOutrosContratos(dados){

    if(dados.tipo !== TIPO_COM_OUTROS_CONTRATOS) return { lista: [] };

    const lista = listaOutrosContratos(dados.outrosContratos);

    for(let indice = 0; indice < lista.length; indice++){

        const contrato = lista[indice];

        const numero = indice + 2;

        if(!contrato.proposta) return { erro: `Informe o nº da proposta do contrato ${numero}` };

        if(!contrato.cliente) contrato.cliente = dados.cliente;

        if(contrato.ficha) contrato.ficha = fichaLocacaoNormalizada(contrato.ficha);

        if(contrato.periodo){

            const periodo = normalizarPeriodo(contrato.periodo);

            if(periodo.erro) return { erro: `Contrato ${numero}: ${periodo.erro}` };

            contrato.periodo = periodo.valor;
        }
    }

    return { lista };
}
