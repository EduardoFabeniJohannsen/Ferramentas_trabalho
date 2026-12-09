// ======================================
// GERAR NO ZOHO - LISTA
// ======================================
// As abas (Para gerar, a mais antiga primeiro; Geradas, a mais recente primeiro) e a lista de cartões
// (gerar-cartoes.js). Nas Geradas, a busca: cliente, cidade, quem mandou, quem gerou, Nº do Zoho, nome
// da pessoa, observação, modelo ou data (dd/mm); cada palavra precisa aparecer, sem diferença de
// acento ou maiúscula. O título da aba do navegador mostra quantas faltam.

const TITULO_GERAR = "Gerar no Zoho";

let abaGerar = "pendentes";

let buscaGerar = "";


function trocarAbaGerar(aba){

    abaGerar = aba;

    desenharPropostasGerar();
}


// data-entrada da busca
function buscarGerar(){

    buscaGerar = $("buscaGerar").value;

    desenharPropostasGerar();
}


const normalizarBuscaGerar = (texto) => semAcento(texto).toLowerCase();


// tudo o que a busca encontra numa proposta
function textoBuscaGerar(proposta){

    const dados = proposta.dados || {};

    return normalizarBuscaGerar([
        proposta.cliente,
        proposta.cidade,
        proposta.usuario_email,
        proposta.gerada_por,
        proposta.numero_zoho,
        dados.contato,
        dados.observacao,
        ...(dados.equipamentos || []).map(equipamento => equipamento.modelo),
        proposta.criado_em ? dataHoraBR(proposta.criado_em) : "",
        proposta.gerada_em ? dataHoraBR(proposta.gerada_em) : ""
    ].filter(Boolean).join(" "));
}


function termosBuscaGerar(){

    return normalizarBuscaGerar(buscaGerar).split(/\s+/).filter(Boolean);
}


function filtrarBuscaGerar(propostas){

    const termos = termosBuscaGerar();

    if(!termos.length) return propostas;

    return propostas.filter(proposta => {

        const texto = textoBuscaGerar(proposta);

        return termos.every(termo => texto.includes(termo));
    });
}


// o que aparece no lugar dos cartões
function textoVazioGerar(totalGeradas){

    if(carregandoGerar) return "Carregando...";

    if(falhaGerar) return falhaGerar;

    if(abaGerar !== "geradas") return "Nenhuma proposta esperando 🎉";

    return totalGeradas
        ? "Nenhuma proposta gerada com essa busca"
        : `Nenhuma proposta gerada nos últimos ${DIAS_GERADAS} dias`;
}


function desenharPropostasGerar(){

    const pendentes = pendentesGerar();

    const geradas = geradasGerar();

    const naGeradas = abaGerar === "geradas";

    $("abaGerarPendentes").innerText = `Para gerar (${pendentes.length})`;

    $("abaGerarGeradas").innerText = `Geradas (${geradas.length})`;

    $("abaGerarPendentes").classList.toggle("aba-ativa", !naGeradas);

    $("abaGerarGeradas").classList.toggle("aba-ativa", naGeradas);

    document.title = pendentes.length ? `(${pendentes.length}) ${TITULO_GERAR}` : TITULO_GERAR;

    const mostrar = naGeradas ? filtrarBuscaGerar(geradas) : pendentes;

    $("buscaGerarCaixa").hidden = !naGeradas;

    $("contagemGerar").textContent =
        naGeradas && termosBuscaGerar().length ? `${mostrar.length} de ${geradas.length}` : "";

    const lista = $("listaGerar");

    if(carregandoGerar || falhaGerar || !mostrar.length){

        lista.replaceChildren(criar("p", "vazio-gerar", textoVazioGerar(geradas.length)));

        return;
    }

    lista.replaceChildren(...mostrar.map(cartaoGerar));
}
