// ======================================
// AGENDA - EMAILS DE CONFIRMAÇÃO DE ENTREGA E DE COLETA: A JANELA
// ======================================
// Uma janela só para as duas confirmações do menu ✉️ (agenda-emails.js): abre já preenchida com as máquinas (as entregues ou as coletadas, editáveis) e o cliente (na coleta da troca de contrato, o de antes, que encerrou o contrato); o número do contrato do assunto é o da ficha de locação (sem ela, sai o marcador NÚMEROCONTRATO e a janela avisa); o nome do contato e, na entrega, o número da NF de remessa são escritos na janela (em branco saem os marcadores NOMECONTATO e NÚMERONF; a NF já vem com a do agendamento, a mesma do 🗂️ Administrativo). Na entrega, o ⚠️ Sinalizar divergência põe no email o dia e a hora da entrega e o dia em que a cobrança inicia (liga sozinho quando o agendamento tem o Início da cobrança). Mostra a prévia e copia o assunto e o email (formatado, para colar no Outlook, com as fotos embaixo); as fotos do sistema aparecem embaixo, cada uma com o 📋 Copiar (agenda-fotos.js). Os textos ficam em agenda-email-confirmacao-texto.js.


let itemConfirmacao = null;

// "entrega" ou "coleta"
let tipoConfirmacao = "entrega";

// o cliente do assunto (na coleta da troca de contrato, o de antes)
let clienteDaConfirmacao = "";

// o número do contrato do assunto (a ficha de locação; "" = sai o marcador)
let contratoDaConfirmacao = "";


function abrirConfirmacaoAgenda(item, tipo){

    tipoConfirmacao = tipo === "coleta" ? "coleta" : "entrega";

    itemConfirmacao = item;

    clienteDaConfirmacao = clienteConfirmacao(item, tipoConfirmacao);

    contratoDaConfirmacao = contratoConfirmacao(item, tipoConfirmacao);

    const textos = CONFIRMACOES[tipoConfirmacao];

    $("tituloConfirmacao").innerText = textos.titulo;

    const deAntes = tipoConfirmacao === "coleta" && ehTrocaContrato(item) && clienteDaConfirmacao ? " (cliente de antes, que encerrou o contrato)" : "";

    $("resumoConfirmacao").innerText = [clienteDaConfirmacao && clienteDaConfirmacao + deAntes, item.plataforma].filter(Boolean).join(" · ");

    $("rotuloConfirmacaoMaquinas").innerText = textos.maquinas;

    $("confirmacaoMaquinas").value = maquinasConfirmacao(item, tipoConfirmacao);

    $("confirmacaoContato").value = "";

    // a NF de remessa do agendamento, a mesma do 🗂️ Administrativo (agenda-nf-cobranca.js)
    $("confirmacaoNf").value = tipoConfirmacao === "entrega" ? nfRemessaDe(item) : "";

    // a NF de remessa é só da entrega
    $("blocoConfirmacaoNf").style.display = tipoConfirmacao === "entrega" ? "" : "none";

    prepararDivergenciaConfirmacao(item);

    // o NÚMEROCONTRATO só fica sem a ficha de locação
    const trocar = `${contratoDaConfirmacao ? "" : "NÚMEROCONTRATO e "}NÚMERO (código do cliente) no assunto`;

    $("dicaConfirmacao").innerText = tipoConfirmacao === "entrega"
        ? `No Outlook: cole o email acima da assinatura, cole as fotos da entrega embaixo do texto, troque ${trocar} e anexe a NF de remessa.`
        : `No Outlook: cole o email acima da assinatura, cole as fotos da coleta embaixo do texto e troque ${trocar}.`;

    $("modalConfirmacao").classList.add("aberto");

    desenharConfirmacao();

    // as fotos do sistema, com o 📋 Copiar de cada uma (agenda-fotos.js)
    mostrarFotosConfirmacao(item);
}


// ======================================
// ⚠️ SINALIZAR DIVERGÊNCIA (SÓ NA ENTREGA)
// ======================================
// A cobrança começa em outro dia que não o da entrega (pediu para sexta, foi
// entregue na quinta de manhã: a quinta não é cobrada). Ligada, o email diz o
// dia e a hora da entrega e o dia em que a cobrança começa. Liga sozinha quando
// o agendamento tem o Início da cobrança (agenda-nf-cobranca.js); senão, a
// cobrança sugerida é o dia seguinte ao da entrega.

function prepararDivergenciaConfirmacao(item){

    const entrega = tipoConfirmacao === "entrega";

    $("btnDivergencia").style.display = entrega ? "" : "none";

    $("divergenciaEntrega").value = item.data || "";

    // só o horário de verdade (não CONFIRMAR nem IMEDIATO)
    $("divergenciaHorario").value = /^\d{1,2}:\d{2}$/.test(item.horario || "") ? item.horario : "";

    $("divergenciaCobranca").value = item.dataCobranca || (item.data ? somarDiasIso(item.data, 1) : "");

    marcarDivergenciaConfirmacao(entrega && cobrancaDiferente(item));
}


function marcarDivergenciaConfirmacao(ligada){

    $("btnDivergencia").setAttribute("aria-pressed", String(ligada));

    $("camposDivergencia").style.display = ligada ? "" : "none";
}


function divergenciaLigada(){

    return tipoConfirmacao === "entrega" && $("btnDivergencia").getAttribute("aria-pressed") === "true";
}


function alternarDivergenciaConfirmacao(){

    marcarDivergenciaConfirmacao(!divergenciaLigada());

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
        cliente: clienteDaConfirmacao,
        contrato: contratoDaConfirmacao,
        equipamentos: $("confirmacaoMaquinas").value,
        contato: $("confirmacaoContato").value,
        nf: $("confirmacaoNf").value,
        divergencia: divergenciaLigada()
            ? { entrega: $("divergenciaEntrega").value, horario: $("divergenciaHorario").value, cobranca: $("divergenciaCobranca").value }
            : null,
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

    if(divergenciaLigada()){

        const dia = $("divergenciaEntrega").value;

        const cobranca = $("divergenciaCobranca").value;

        if(!dia || !cobranca) return ["Divergência: informe o dia da entrega e o dia em que a cobrança inicia."];

        if(cobranca <= dia) return ["Divergência: a cobrança precisa iniciar depois do dia da entrega."];
    }

    return contratoDaConfirmacao ? [] : [AVISO_SEM_CONTRATO];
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

    if(campos) copiar(assuntoConfirmacao(campos), avisoAssuntoCopiado(campos.contrato));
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
