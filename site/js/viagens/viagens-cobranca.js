// ======================================
// VIAGENS DA TRANSPORTADORA - COBRANÇA DE CADA VIAGEM
// ======================================
// No cartão da viagem, o que já foi cobrado. Com o frete do cliente, o ✅ Já cobrei (com o número da NF,
// se quiser) e, depois, quando foi e o Desfazer; com o frete da W Rental, em qual ordem de compra (OC)
// ele está, ou "ainda sem OC" na viagem já feita. É também o grupo 🧾 Cobrança do ⚙️ Filtros (a cobrar
// do cliente, já cobrado, W Rental sem OC e com OC) e a coluna Cobrança do 📥 Excel.
//
// Os dados são os do viagens-oc-dados.js: antes de chegarem (ou sem o SQL no banco), nada disso aparece.


// a opção do filtro em que a viagem cai (cobranca: o ocsViagens; null = ainda não leu). Com o frete dividido, o que falta aparece antes
function situacaoCobrancaViagem(viagem, cobranca, hoje){

    if(!cobranca) return null;

    if(viagemCancelada(viagem)) return "nao-precisa";

    const id = Number(viagem.id);

    const doCliente = faturaClienteViagem(viagem);

    const daWRental = freteDaViagem(viagem).conta !== "cliente";

    const feita = String(viagem.data || "") <= hoje;

    const faltaCliente = doCliente && !cobranca.cobrados.has(id);

    const faltaOc = daWRental && !cobranca.ocDoFrete.has(id);

    if(feita && faltaCliente) return "cobrar";

    if(feita && faltaOc) return "sem-oc";

    if(doCliente && !faltaCliente) return "cobrado";

    return daWRental && !faltaOc ? "com-oc" : "nao-precisa";
}


// "cobrado em 02/01/2027 · NF 123"
function textoCobradoViagem(cobrado){

    return [`cobrado em ${dataHoraBR(cobrado.em).slice(0, 10)}`, cobrado.nf ? `NF ${cobrado.nf}` : ""].filter(Boolean).join(" · ");
}


// para o 📥 Excel: "Cliente cobrado em 02/01/2027 · NF 123 / OC 001234"
function cobrancaExcelViagem(viagem){

    if(!ocsViagens || viagemCancelada(viagem)) return "";

    const cobrado = ocsViagens.cobrados.get(Number(viagem.id));

    const oc = ocsViagens.ocDoFrete.get(Number(viagem.id));

    return [cobrado ? `Cliente ${textoCobradoViagem(cobrado)}` : "", oc ? `OC ${oc}` : ""].filter(Boolean).join(" / ");
}


async function marcarCobradoViagem(viagem, cobrado, botao){

    let nf = "";

    if(cobrado){

        nf = prompt("Número da NF que você emitiu para o cliente (pode deixar vazio):", "");

        // Cancelar: não marca
        if(nf === null) return;

        nf = nf.trim().slice(0, 30);

    }else if(!confirm("Desmarcar: este frete ainda não foi cobrado do cliente?")) return;

    botao.disabled = true;

    try{

        await gravarCobradoViagem(Number(viagem.id), cobrado, nf);

        mostrarToast(cobrado ? "Frete marcado como cobrado" : "Frete desmarcado");

    }catch(erro){

        console.error("[viagens] Falha ao marcar o cobrado:", erro);

        botao.disabled = false;

        return mostrarToast("Não deu para marcar: confira a internet e tente de novo", true);
    }

    await carregarOcsViagens();
}


// as linhas do cartão: [elementos]
function linhasCobrancaViagem(viagem, hoje){

    if(!ocsViagens || viagemCancelada(viagem)) return [];

    const linhas = [];

    if(faturaClienteViagem(viagem)){

        const cobrado = ocsViagens.cobrados.get(Number(viagem.id));

        const linha = linhaViagem("🧾 Cobrança do cliente", cobrado ? `✅ ${textoCobradoViagem(cobrado)}` : "ainda não marcada", `linha-cobranca-viagem ${cobrado ? "cobrada" : "a-cobrar"}`);

        const botao = criar("button", "btn-cobranca-viagem", cobrado ? "Desfazer" : "✅ Já cobrei");

        botao.type = "button";

        botao.addEventListener("click", () => marcarCobradoViagem(viagem, !cobrado, botao));

        linha.appendChild(botao);

        linhas.push(linha);
    }

    if(freteDaViagem(viagem).conta !== "cliente"){

        const oc = ocsViagens.ocDoFrete.get(Number(viagem.id));

        if(oc) linhas.push(linhaViagem("📄 OC", oc, "linha-oc-viagem"));

        else if(String(viagem.data || "") <= hoje) linhas.push(linhaViagem("📄 OC", "ainda sem OC", "linha-oc-viagem sem-oc-viagem"));
    }

    return linhas;
}
