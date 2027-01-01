// ======================================
// VIAGENS DA TRANSPORTADORA - ORDENS DE COMPRA (TELA)
// ======================================
// A aba 📄 Ordens de compra da Viagens (o #ocs no endereço abre nela): o 📎 Anexar OC, o resumo (quantas
// não batem, quantas sem a NF e quantos fretes da W Rental ainda sem OC, com o valor), as OCs anexadas
// (o número, a emissão, o total, se a soma dos fretes bate, a NF que a transportadora emitiu para ela, os
// fretes, 📄 Abrir o PDF, ✏️ Conferir de novo e 🗑️ Apagar) e os fretes da W Rental já feitos que não
// estão em nenhuma OC, para cobrar o que ficou de fora. A conferência em si é o viagens-oc-conferir.js.
// Nada entra como HTML.


// "23/12 · Entrega · WAE18R001 · Cliente" e o valor na ponta
function linhaFreteOc(frete, antes = null){

    const linha = criar(antes ? "label" : "p", "frete-oc");

    if(antes) linha.appendChild(antes);

    const partes = [dataBR(frete.data).slice(0, 5), rotuloTipo(frete.tipo), frete.plataforma, frete.cliente].filter(Boolean);

    linha.appendChild(criar("span", "texto-frete-oc", partes.join(" · ")));

    if(frete.status === "Cancelado") linha.appendChild(criar("span", "alerta-frete-oc", "⚠️ cancelado"));

    linha.appendChild(criar("strong", "valor-frete-oc", frete.valor === null || frete.valor === undefined ? "sem valor" : reaisViagem(frete.valor)));

    return linha;
}


function botaoOc(texto, acao, classe = ""){

    const botao = criar("button", `btn-oc ${classe}`.trim(), texto);

    botao.type = "button";

    botao.addEventListener("click", () => acao(botao));

    return botao;
}


// uma NF por OC: o número dela
async function informarNfOc(oc, botao){

    const nf = prompt(`Número da NF que você emitiu para a OC ${oc.numero}:`, oc.nf || "");

    if(nf === null || nf.trim() === (oc.nf || "")) return;

    botao.disabled = true;

    try{

        await gravarOc({ ...oc, nf: nf.trim().slice(0, 30) }, oc.fretes.map(frete => Number(frete.id)));

        mostrarToast("NF da OC salva");

    }catch(erro){

        console.error("[viagens] Falha ao salvar a NF da OC:", erro);

        botao.disabled = false;

        return mostrarToast(mensagemErroOc(erro), true);
    }

    await carregarOcsViagens();
}


async function apagarOc(oc, botao){

    if(!confirm(`Apagar a OC ${oc.numero}? O PDF sai do sistema e os fretes dela voltam para os sem OC.`)) return;

    botao.disabled = true;

    try{

        await apagarOcNoBanco(oc.id);

        mostrarToast(`OC ${oc.numero} apagada`);

    }catch(erro){

        console.error("[viagens] Falha ao apagar a OC:", erro);

        botao.disabled = false;

        return mostrarToast("Não deu para apagar a OC: confira a internet e tente de novo", true);
    }

    await carregarOcsViagens();
}


function cartaoOc(oc){

    const conta = contaDaOc(oc.total, oc.fretes);

    const cartao = criar("article", `oc-viagens ${conta.bate ? "bate" : "nao-bate"}`);

    cartao.dataset.id = oc.id;

    const topo = criar("div", "topo-oc");

    topo.appendChild(criar("strong", "numero-oc", `OC ${oc.numero}`));

    if(oc.emissao) topo.appendChild(criar("span", "rotulo-viagem", dataBR(oc.emissao)));

    topo.appendChild(criar("span", "total-oc", reaisViagem(oc.total)));

    cartao.appendChild(topo);

    cartao.appendChild(criar("p", "conta-oc", textoContaOc(conta)));

    cartao.appendChild(linhaViagem("🧾 Sua NF", oc.nf || "ainda não informada", oc.nf ? "linha-nf-oc" : "linha-nf-oc sem-nf-oc"));

    const fretes = criar("details", "fretes-oc");

    fretes.appendChild(criar("summary", "", oc.fretes.length === 1 ? "1 frete" : `${oc.fretes.length} fretes`));

    oc.fretes.forEach(frete => fretes.appendChild(linhaFreteOc(frete)));

    cartao.appendChild(fretes);

    const botoes = criar("div", "botoes-oc");

    botoes.append(
        botaoOc(oc.nf ? "🧾 Mudar a NF" : "🧾 Informar a NF", botao => informarNfOc(oc, botao)),
        botaoOc("✏️ Conferir", () => conferirOcSalva(oc)),
        botaoOc("📄 Abrir o PDF", () => baixarPdfOc(oc)),
        botaoOc("🗑️ Apagar", botao => apagarOc(oc, botao), "apagar-oc")
    );

    cartao.appendChild(botoes);

    return cartao;
}


function desenharResumoOcs(){

    const semOc = ocsViagens.semOc;

    const naoBatem = ocsViagens.ocs.filter(oc => !contaDaOc(oc.total, oc.fretes).bate).length;

    const semNf = ocsViagens.ocs.filter(oc => !oc.nf).length;

    $("resumoOcs").replaceChildren(
        itemResumoViagens("OCs anexadas", String(ocsViagens.ocs.length)),
        itemResumoViagens("⚠️ OCs que não batem", String(naoBatem), naoBatem ? "resumo-alerta" : ""),
        itemResumoViagens("🧾 OCs sem a sua NF", String(semNf), semNf ? "resumo-alerta" : ""),
        itemResumoViagens(`Fretes sem OC (${semOc.length})`, reaisViagem(contaDaOc(0, semOc).soma), semOc.length ? "resumo-alerta" : "")
    );
}


// o aviso no lugar da lista ([texto, classe]) ou null
function avisoOcs(){

    if(situacaoOcs === "sem-sql") return ["Falta rodar no Supabase o SQL das ordens de compra (função ocs_da_transportadora).", "aviso-erro"];

    if(ocsViagens) return null;

    if(situacaoOcs === "carregando") return ["Carregando as ordens de compra...", ""];

    if(situacaoOcs === "erro") return ["Não deu para carregar as ordens de compra. Confira a internet e toque em 📄 Ordens de compra de novo.", "aviso-erro"];

    return [
        adminNaPaginaViagens
            ? "Escolha uma transportadora acima para ver as ordens de compra dela."
            : "Este login ainda não está ligado a uma transportadora. Peça à W Rental para escolher a sua na página Admin.",
        ""
    ];
}


function desenharOcsViagens(){

    const aviso = avisoOcs();

    $("avisoOcs").replaceChildren(...(aviso ? [avisoViagens(...aviso)] : []));

    $("conteudoOcs").hidden = !!aviso;

    if(aviso) return;

    desenharResumoOcs();

    // a recarga não fecha os fretes da OC que a pessoa abriu
    const abertas = new Set([...$("listaOcs").querySelectorAll(".oc-viagens:has(details[open])")].map(cartao => cartao.dataset.id));

    $("listaOcs").replaceChildren(...(ocsViagens.ocs.length
        ? ocsViagens.ocs.map(cartaoOc)
        : [avisoViagens("Nenhuma OC anexada ainda. Toque em 📎 Anexar OC quando a W Rental mandar uma.")]));

    $("listaOcs").querySelectorAll(".oc-viagens").forEach(cartao => { cartao.querySelector("details").open = abertas.has(cartao.dataset.id); });

    $("listaSemOc").replaceChildren(...(ocsViagens.semOc.length
        ? ocsViagens.semOc.map(frete => linhaFreteOc(frete))
        : [avisoViagens("Nenhum frete da W Rental sem OC.")]));
}
