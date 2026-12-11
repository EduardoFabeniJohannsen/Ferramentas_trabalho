// ======================================
// GERAR NO ZOHO - CORRIGIR A PROPOSTA
// ======================================
// O ✏️ Editar de cada cartão, para quando quem mandou errou um nome ou um texto: o cartão vira campos
// (o nome do cliente no lugar do título, o nome da pessoa e cada texto: Oportunidade ZOHO, Proposta
// ZOHO, frete, faturamento e a Proposta Zap), com 💾 Salvar e Cancelar. Mudar o nome do cliente já
// troca o nome no começo da Oportunidade ZOHO e da Proposta ZOHO, enquanto digita (o texto em que o
// nome foi mudado à mão fica como está). O que está sendo corrigido continua nos campos quando a lista
// recarrega. Grava só o que mudou; o 📄 Abrir continua trazendo a tela como foi mandada.
//
// A gravação (salvarEdicaoGerar) fica em gerar-dados.js. Antes do SQL que deixa
// mudar cliente, textos e dados, ela avisa e o que foi digitado fica.

// id -> { cliente, contato, oportunidade, propostaZoho, frete, faturamento, zap, nomeOportunidade }:
// a correção em andamento
const edicoesGerar = {};

// os textos que dá para corrigir (chaves de textos)
const CHAVES_TEXTOS_EDITAR = [...TEXTOS_GERAR.map(([chave]) => chave), "zap"];

// os textos que começam com o nome do cliente, como a tela de propostas monta (propostas-textos.js):
// CLIENTE_09/12/2026 e CLIENTE_WTE12_30 DIAS
const TEXTOS_COM_CLIENTE = ["oportunidade", "propostaZoho"];

// o nome como vai nos textos: maiúsculo, sem os espaços das pontas (propostas-textos.js)
const nomeNosTextosGerar = (cliente) => cliente.toUpperCase().trim();

// os campos da correção, na ordem do cartão: [chave, rótulo, linhas]
const CAMPOS_EDITAR_GERAR = [
    ["contato", "Nome da pessoa", 1],
    ...TEXTOS_GERAR.map(([chave, rotulo]) => [chave, rotulo, chave === "frete" ? 8 : 3]),
    ["zap", "Proposta Zap", 12]
];


function abrirEdicaoGerar(proposta){

    const textos = proposta.textos || {};

    edicoesGerar[proposta.id] = {
        cliente: proposta.cliente || "",
        contato: proposta.dados?.contato || "",
        ...Object.fromEntries(CHAVES_TEXTOS_EDITAR.map(chave => [chave, textos[chave] || ""])),
        // o nome que está na Oportunidade (antes desta versão, corrigir o cliente não mudava os
        // textos): com ele, os textos que ficaram no nome antigo também acompanham
        nomeOportunidade: /^(.+)_\d{2}\/\d{2}\/\d{4}$/.exec(textos.oportunidade || "")?.[1] ?? null
    };

    desenharPropostasGerar();

    document.querySelector(`.cartao-gerar[data-id="${proposta.id}"] .campo-cliente-gerar`)?.focus();
}


function cancelarEdicaoGerar(id){

    delete edicoesGerar[id];

    desenharPropostasGerar();
}


// ✏️ Editar, no alto do cartão
function botaoEditarGerar(proposta){

    return botaoGerar("✏️ Editar", "btn-editar-gerar", "Corrigir o nome do cliente, o nome da pessoa ou os textos", () => {

        abrirEdicaoGerar(proposta);
    });
}


// mudou o nome do cliente: a Oportunidade e a Proposta ZOHO que começam com o nome de antes (ou com o
// da Oportunidade) passam para o novo, no rascunho e nos campos do cartão. As que não começam com ele
// (o nome foi mudado à mão no texto) ficam como estão
function acompanharClienteGerar(rascunho, nomeAntes, cartao){

    const novo = nomeNosTextosGerar(rascunho.cliente);

    TEXTOS_COM_CLIENTE.forEach(chave => {

        const antes = [nomeAntes, rascunho.nomeOportunidade].find(nome =>
            typeof nome === "string" && rascunho[chave].startsWith(`${nome}_`));

        if(antes === undefined || antes === novo) return;

        rascunho[chave] = novo + rascunho[chave].slice(antes.length);

        const campo = cartao?.querySelector(`.campo-editar-gerar[data-campo="${chave}"]`);

        if(campo) campo.value = rascunho[chave];
    });
}


// o nome do cliente, no lugar do título
function campoClienteGerar(proposta){

    const rascunho = edicoesGerar[proposta.id];

    const campo = criar("input", "campo-cliente-gerar");

    campo.type = "text";

    campo.autocomplete = "off";

    campo.placeholder = "Nome do cliente";

    campo.value = rascunho.cliente;

    campo.addEventListener("input", () => {

        const nomeAntes = nomeNosTextosGerar(rascunho.cliente);

        rascunho.cliente = campo.value;

        acompanharClienteGerar(rascunho, nomeAntes, campo.closest(".cartao-gerar"));
    });

    return campo;
}


function campoEditarGerar(proposta, [chave, rotulo, linhas]){

    const rascunho = edicoesGerar[proposta.id];

    const linha = criar("label", "texto-gerar editar-gerar");

    linha.appendChild(criar("span", "rotulo-gerar", rotulo));

    const campo = criar(linhas > 1 ? "textarea" : "input", "campo-editar-gerar");

    if(linhas > 1) campo.rows = linhas;

    else campo.type = "text";

    campo.dataset.campo = chave;

    campo.value = rascunho[chave];

    campo.addEventListener("input", () => { rascunho[chave] = campo.value; });

    linha.appendChild(campo);

    return linha;
}


function camposEditarGerar(proposta){

    const campos = criar("div", "campos-editar-gerar");

    CAMPOS_EDITAR_GERAR.forEach(campo => campos.appendChild(campoEditarGerar(proposta, campo)));

    return campos;
}


// o que mudou, pronto para gravar: textos e dados vão inteiros (são um campo só no banco)
function mudancasEdicaoGerar(proposta, rascunho){

    const valores = {};

    const cliente = rascunho.cliente.trim();

    if(cliente !== proposta.cliente) valores.cliente = cliente;

    const contato = rascunho.contato.trim();

    if(contato !== (proposta.dados?.contato || "")) valores.dados = { ...(proposta.dados || {}), contato };

    const textos = { ...(proposta.textos || {}) };

    const mudaram = CHAVES_TEXTOS_EDITAR.filter(chave => rascunho[chave].trim() !== (textos[chave] || ""));

    mudaram.forEach(chave => { textos[chave] = rascunho[chave].trim(); });

    if(mudaram.length) valores.textos = textos;

    return valores;
}


function salvarCorrecaoGerar(proposta){

    const rascunho = edicoesGerar[proposta.id];

    if(!rascunho.cliente.trim()){

        mostrarToast("Informe o nome do cliente", true);

        return false;
    }

    const valores = mudancasEdicaoGerar(proposta, rascunho);

    if(!Object.keys(valores).length){

        cancelarEdicaoGerar(proposta.id);

        mostrarToast("Nada mudou");

        return;
    }

    salvarEdicaoGerar(proposta.id, valores);
}


// no lugar dos botões de baixo: Cancelar à esquerda, 💾 Salvar à direita
function acoesEditarGerar(proposta){

    const acoes = criar("div", "acoes-gerar");

    acoes.append(
        botaoGerar("Cancelar", "btn-cancelar-editar", "Desfaz o que foi mudado", () => {

            cancelarEdicaoGerar(proposta.id);
        }),
        botaoGerar("💾 Salvar", "btn-salvar-editar", "Grava a correção", () => salvarCorrecaoGerar(proposta))
    );

    return acoes;
}
