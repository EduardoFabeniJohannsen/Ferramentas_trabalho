// ======================================
// AGENDA - EMAILS DE CONFIRMAÇÃO DE ENTREGA E DE COLETA: A JANELA
// ======================================
// Uma janela só para as duas confirmações do menu ✉️ (agenda-emails.js): abre já preenchida com as máquinas (as entregues ou as coletadas, editáveis); o nome do contato e, na entrega, o número da NF de remessa são escritos na janela (em branco saem os marcadores NOMECONTATO e NÚMERONF; a NF já vem com o número que o 🗂️ Administrativo marcou). Mostra a prévia e copia o assunto e o email (formatado, para colar no Outlook, com as fotos embaixo). Os textos ficam em agenda-email-confirmacao-texto.js.


let itemConfirmacao = null;

// "entrega" ou "coleta"
let tipoConfirmacao = "entrega";


function abrirConfirmacaoAgenda(item, tipo){

    tipoConfirmacao = tipo === "coleta" ? "coleta" : "entrega";

    itemConfirmacao = item;

    const textos = CONFIRMACOES[tipoConfirmacao];

    $("tituloConfirmacao").innerText = textos.titulo;

    $("resumoConfirmacao").innerText = [item.cliente, item.plataforma].filter(Boolean).join(" · ");

    $("rotuloConfirmacaoMaquinas").innerText = textos.maquinas;

    $("confirmacaoMaquinas").value = maquinasConfirmacao(item, tipoConfirmacao);

    $("confirmacaoContato").value = "";

    // o número que o administrativo informou ao marcar a NF (🗂️ Administrativo)
    $("confirmacaoNf").value = tipoConfirmacao === "entrega" ? (item.tarefasAdm?.nf?.numero || "") : "";

    // a NF de remessa é só da entrega
    $("blocoConfirmacaoNf").style.display = tipoConfirmacao === "entrega" ? "" : "none";

    $("dicaConfirmacao").innerText = tipoConfirmacao === "entrega"
        ? "No Outlook: cole o email acima da assinatura, cole as fotos da entrega embaixo do texto, troque NÚMEROCONTRATO e NÚMERO (código do cliente) no assunto e anexe a NF de remessa."
        : "No Outlook: cole o email acima da assinatura, cole as fotos da coleta embaixo do texto e troque NÚMEROCONTRATO e NÚMERO (código do cliente) no assunto.";

    $("modalConfirmacao").classList.add("aberto");

    desenharConfirmacao();
}


function fecharConfirmacaoAgenda(){

    $("modalConfirmacao")?.classList.remove("aberto");

    itemConfirmacao = null;
}


// os campos do email agora (a saudação depende da hora); sem máquina não há email
function camposConfirmacaoDaJanela(){

    if(!itemConfirmacao || !$("confirmacaoMaquinas").value.trim()) return null;

    return camposConfirmacao({
        tipo: tipoConfirmacao,
        cliente: itemConfirmacao.cliente,
        equipamentos: $("confirmacaoMaquinas").value,
        contato: $("confirmacaoContato").value,
        nf: $("confirmacaoNf").value,
        agora: new Date()
    });
}


// o que vale a pena conferir antes de copiar
function alertasConfirmacao(){

    const entrega = tipoConfirmacao === "entrega";

    if(!$("confirmacaoMaquinas").value.trim()) return [`Informe o equipamento ${entrega ? "entregue" : "coletado"}.`];

    const item = itemConfirmacao || {};

    if(item.status === "Cancelado") return ["Este agendamento está cancelado."];

    if(item.data && item.data > isoDoDiaRenovacao(new Date())){

        return [`A ${entrega ? "entrega" : "coleta"} é só em ${dataBR(item.data)}.`];
    }

    return [];
}


function desenharConfirmacao(){

    const campos = camposConfirmacaoDaJanela();

    $("alertasConfirmacao").replaceChildren(...alertasConfirmacao().map(texto => criar("p", "", `⚠️ ${texto}`)));

    $("btnCopiarAssuntoConfirmacao").disabled = !campos;

    $("btnCopiarEmailConfirmacao").disabled = !campos;

    if(!campos){

        $("assuntoConfirmacao").innerText = "";

        $("previaConfirmacao").replaceChildren(criar("p", "renovacao-sem-previa", "Informe o equipamento para ver o email."));

        return;
    }

    $("assuntoConfirmacao").innerText = assuntoConfirmacao(campos);

    // o HTML é montado aqui mesmo, com tudo o que veio de fora escapado
    $("previaConfirmacao").innerHTML = htmlConfirmacao(campos);
}


function copiarAssuntoConfirmacao(){

    const campos = camposConfirmacaoDaJanela();

    if(campos) copiar(assuntoConfirmacao(campos), "Assunto copiado: troque NÚMEROCONTRATO e NÚMERO no Outlook");
}


function copiarEmailConfirmacao(){

    const campos = camposConfirmacaoDaJanela();

    if(!campos) return;

    const marcadores = marcadoresConfirmacao(campos);

    const trocar = marcadores.length ? `troque ${marcadores.join(" e ")}, ` : "";

    const anexo = campos.tipo === "entrega" ? " e anexe a NF de remessa" : "";

    copiarFormatado(
        htmlConfirmacao(campos),
        textoConfirmacao(campos),
        `Email copiado: ${trocar}cole ${CONFIRMACOES[campos.tipo].fotos}${anexo} no Outlook`
    );
}
