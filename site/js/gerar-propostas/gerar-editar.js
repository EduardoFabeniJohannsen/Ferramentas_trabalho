// ======================================
// GERAR NO ZOHO - CORRIGIR A PROPOSTA
// ======================================
// O ✏️ Editar de cada cartão, para quando quem mandou errou um nome ou um texto: o cartão vira campos
// (o nome do cliente no lugar do título, o nome da pessoa e cada texto: Oportunidade ZOHO, Proposta
// ZOHO, frete, faturamento e a Proposta Zap), com 💾 Salvar e Cancelar. O que está sendo corrigido
// continua nos campos quando a lista recarrega. Grava só o que mudou; o 📄 Abrir continua trazendo a
// tela como foi mandada.
//
// A gravação (salvarEdicaoGerar) fica em gerar-dados.js. Antes do SQL que deixa
// mudar cliente, textos e dados, ela avisa e o que foi digitado fica.

// id -> { cliente, contato, oportunidade, propostaZoho, frete, faturamento, zap }: a correção em andamento
const edicoesGerar = {};

// os textos que dá para corrigir (chaves de textos)
const CHAVES_TEXTOS_EDITAR = [...TEXTOS_GERAR.map(([chave]) => chave), "zap"];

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
        ...Object.fromEntries(CHAVES_TEXTOS_EDITAR.map(chave => [chave, textos[chave] || ""]))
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


// o nome do cliente, no lugar do título
function campoClienteGerar(proposta){

    const rascunho = edicoesGerar[proposta.id];

    const campo = criar("input", "campo-cliente-gerar");

    campo.type = "text";

    campo.autocomplete = "off";

    campo.placeholder = "Nome do cliente";

    campo.value = rascunho.cliente;

    campo.addEventListener("input", () => { rascunho.cliente = campo.value; });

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
