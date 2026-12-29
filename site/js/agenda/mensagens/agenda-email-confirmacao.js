// ======================================
// AGENDA - EMAILS DE CONFIRMAÇÃO DE ENTREGA, DE COLETA E DE TROCA: A JANELA
// ======================================
// Uma janela só para as confirmações do menu ✉️ (agenda-emails.js): abre já preenchida com as máquinas (as entregues ou as coletadas, editáveis; na troca técnica, as duas: a entregue e a que voltou) e o cliente (na coleta da troca de contrato, o de antes, que encerrou o contrato); o número do contrato do assunto é o da ficha de locação (sem ela, sai o marcador NÚMEROCONTRATO e a janela avisa); o nome do contato e, na entrega e na troca, o número da NF de remessa são escritos na janela (em branco saem os marcadores NOMECONTATO e NÚMERONF; a NF já vem com a do agendamento, a mesma do 🗂️ Administrativo). Na entrega e na troca, o ⚠️ Sinalizar divergência põe no email o dia e a hora da entrega e o dia em que a cobrança inicia (liga sozinho quando o agendamento tem o Início da cobrança). Mostra a prévia e copia o assunto e o email (formatado, para colar no Outlook); as fotos do sistema aparecem embaixo, cada uma com o 📋 Copiar (agenda-fotos.js) e o ✉️ No email: as marcadas vão na prévia e no 📋 Copiar email, embaixo do texto (agenda-email-fotos.js). Os textos ficam em agenda-email-confirmacao-texto.js. Também abre pelo ✉️ Abrir confirmação do 🔔 (notificacoes.js): nesta página, direto; nas outras, pelo endereço agenda.html?confirmar=id&qual=entrega, depois que a agenda carrega.


let itemConfirmacao = null;

// "entrega", "coleta" ou "troca" (CONFIRMACOES)
let tipoConfirmacao = "entrega";

// o cliente do assunto (na coleta da troca de contrato, o de antes)
let clienteDaConfirmacao = "";

// o número do contrato do assunto (a ficha de locação; "" = sai o marcador)
let contratoDaConfirmacao = "";


// o ✉️ Abrir confirmação do 🔔 (notificacoes.js): qual, "entrega", "coleta" ou "troca"
function abrirConfirmacaoPorId(id, qual){

    const item = agendamentos.find(outro => Number(outro.id) === Number(id));

    if(!item){

        mostrarToast("Este agendamento não está nos dias que a agenda carregou", true);

        return;
    }

    abrirConfirmacaoAgenda(item, qual);
}


// veio do 🔔 de outra página (agenda.html?confirmar=id&qual=entrega): com a agenda carregada, abre e
// limpa o endereço (um F5 não abre de novo)
function abrirConfirmacaoDoEndereco(){

    const parametros = new URLSearchParams(window.location.search);

    if(!parametros.has("confirmar")) return;

    history.replaceState(null, "", window.location.pathname);

    abrirConfirmacaoPorId(parametros.get("confirmar"), parametros.get("qual"));
}


function abrirConfirmacaoAgenda(item, tipo){

    tipoConfirmacao = CONFIRMACOES[tipo] ? tipo : "entrega";

    const comNf = comNfRemessa(tipoConfirmacao);

    itemConfirmacao = item;

    clienteDaConfirmacao = clienteConfirmacao(item, tipoConfirmacao);

    contratoDaConfirmacao = contratoConfirmacao(item, tipoConfirmacao);

    const textos = CONFIRMACOES[tipoConfirmacao];

    $("tituloConfirmacao").innerText = textos.titulo;

    const deAntes = tipoConfirmacao === "coleta" && ehTrocaContrato(item) && clienteDaConfirmacao ? " (cliente de antes, que encerrou o contrato)" : "";

    $("resumoConfirmacao").innerText = [clienteDaConfirmacao && clienteDaConfirmacao + deAntes, item.plataforma].filter(Boolean).join(" · ");

    $("rotuloConfirmacaoMaquinas").innerText = textos.maquinas;

    $("confirmacaoMaquinas").value = maquinasConfirmacao(item, tipoConfirmacao);

    // na troca, também a que voltou ("E a coleta do equipamento")
    $("confirmacaoRecolha").value = tipoConfirmacao === "troca" ? maquinasConfirmacao(item, "coleta") : "";

    $("blocoConfirmacaoRecolha").style.display = tipoConfirmacao === "troca" ? "" : "none";

    $("confirmacaoContato").value = "";

    // a NF de remessa do agendamento, a mesma do 🗂️ Administrativo (agenda-nf-cobranca.js)
    $("confirmacaoNf").value = comNf ? nfRemessaDe(item) : "";

    // a NF de remessa é só da entrega e da troca
    $("blocoConfirmacaoNf").style.display = comNf ? "" : "none";

    prepararDivergenciaConfirmacao(item);

    // o NÚMEROCONTRATO só fica sem a ficha de locação
    const trocar = `${contratoDaConfirmacao ? "" : "NÚMEROCONTRATO e "}NÚMERO (código do cliente) no assunto`;

    // as fotos marcadas (✉️ No email) já vão no 📋 Copiar email (agenda-email-fotos.js)
    $("dicaConfirmacao").innerText = comNf
        ? `No Outlook: cole o email acima da assinatura (as fotos marcadas com ✉️ já vão junto), troque ${trocar} e anexe a NF de remessa.`
        : `No Outlook: cole o email acima da assinatura (as fotos marcadas com ✉️ já vão junto) e troque ${trocar}.`;

    $("modalConfirmacao").classList.add("aberto");

    desenharConfirmacao();

    // as fotos do sistema, com o 📋 Copiar e o ✉️ No email de cada uma (agenda-fotos.js e
    // agenda-email-fotos.js)
    limparFotosEmail();

    mostrarFotosConfirmacao(item);
}


// ======================================
// ⚠️ SINALIZAR DIVERGÊNCIA (NA ENTREGA E NA TROCA)
// ======================================
// A cobrança começa em outro dia que não o da entrega (pediu para sexta, foi
// entregue na quinta de manhã: a quinta não é cobrada). Ligada, o email diz o
// dia e a hora da entrega e o dia em que a cobrança começa. Liga sozinha quando
// o agendamento tem o Início da cobrança (agenda-nf-cobranca.js); senão, a
// cobrança sugerida é o dia seguinte ao da entrega.

function prepararDivergenciaConfirmacao(item){

    const entrega = comNfRemessa(tipoConfirmacao);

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

    return comNfRemessa(tipoConfirmacao) && $("btnDivergencia").getAttribute("aria-pressed") === "true";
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
        recolha: $("confirmacaoRecolha").value,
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

    const coleta = tipoConfirmacao === "coleta";

    if(!$("confirmacaoMaquinas").value.trim()) return [`Informe o equipamento ${coleta ? "coletado" : "entregue"}.`];

    const item = itemConfirmacao || {};

    if(item.status === "Cancelado") return ["Este agendamento está cancelado."];

    if(item.data && item.data > isoDoDiaRenovacao(new Date())){

        return [`A ${CONFIRMACOES[tipoConfirmacao].nome} é só em ${dataBR(item.data)}.`];
    }

    if(tipoConfirmacao === "troca" && !$("confirmacaoRecolha").value.trim()) return ["Informe o equipamento coletado (sem ele, o email fica sem a coleta)."];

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

    // e, embaixo, as fotos marcadas (agenda-email-fotos.js)
    previaFotosEmail($("previaConfirmacao"));
}


function copiarAssuntoConfirmacao(){

    const campos = camposConfirmacaoDaJanela();

    if(campos) copiar(assuntoConfirmacao(campos), avisoAssuntoCopiado(campos.contrato));
}


function copiarEmailConfirmacao(){

    const campos = camposConfirmacaoDaJanela();

    if(!campos) return;

    const marcadores = marcadoresConfirmacao(campos);

    const trocar = marcadores.length ? `troque ${marcadores.join(" e ")}` : "";

    const anexo = comNfRemessa(campos.tipo) ? "anexe a NF de remessa" : "";

    const marcadas = fotosMarcadasEmail().length;

    // as fotos marcadas vão junto, embaixo do texto (agenda-email-fotos.js); sem nenhuma, cola à parte
    const mensagem = marcadas
        ? `Email copiado com ${marcadas === 1 ? "1 foto" : `${marcadas} fotos`}: ${[trocar, anexo].filter(Boolean).join(" e ") || "é só colar"} no Outlook`
        : `Email copiado: ${trocar ? trocar + ", " : ""}cole ${CONFIRMACOES[campos.tipo].fotos}${anexo ? " e " + anexo : ""} no Outlook`;

    const comFotos = htmlComFotosEmail(htmlConfirmacao(campos));

    copiarFormatado(comFotos.then(pronto => pronto.html), textoConfirmacao(campos), mensagem);

    comFotos.then(pronto => {

        if(pronto.falharam) mostrarToast(`⚠️ ${pronto.falharam === 1 ? "Uma foto não abriu e ficou" : `${pronto.falharam} fotos não abriram e ficaram`} de fora: use o 📋 Copiar dela`, true);
    });
}
