// ======================================
// AGENDA - EMAILS DE AGENDAMENTO DA COLETA E DA TROCA: A JANELA
// ======================================
// O Agendamento da coleta e o da troca técnica do menu ✉️ (agenda-emails.js), na mesma janela: abre já preenchida com a data, o horário, as máquinas (na troca, a que vai e a que volta), o local e o endereço do cliente (na coleta, a retirada; na troca, a entrega, onde a máquina com defeito é recolhida; o do Sisloc arrumado), tudo editável. O número do contrato do assunto é o da ficha de locação (a do agendamento ou a de quem deixou a máquina que volta; sem ela, sai o marcador NÚMEROCONTRATO e a janela avisa). "Cliente sem Inscrição Estadual" troca as instruções da NF de devolução pelo aviso de que a W Rental emite a NF de retorno. Mostra a prévia e copia o assunto e o email (formatado, para colar no Outlook). Os textos ficam em agenda-email-coleta-texto.js.


let itemEmailColeta = null;

// "coleta" ou "troca" (AGENDAMENTOS_EMAIL)
let tipoEmailColeta = "coleta";

// o número do contrato do assunto (a ficha de locação; "" = sai o marcador)
let contratoEmailColeta = "";


// o email de agendamento do tipo do agendamento ("" = o tipo não tem)
function agendamentoEmailDoTipo(tipo){

    if(tipo === TIPO_COLETA) return "coleta";

    return tipo === TIPO_TROCA_TECNICA ? "troca" : "";
}


// o local do cliente, o lado que não é o pátio: na coleta, a retirada; na troca, a
// entrega (a máquina com defeito é recolhida no mesmo local). O do Sisloc vem arrumado
function localClienteEmailColeta(item){

    if(ladoDoPatio(item.tipo) === "origem"){

        return { nome: item.destinoNome || "", endereco: enderecoDoSisloc(item.destinoEndereco) || item.linkDestino || "" };
    }

    return { nome: item.origemNome || "", endereco: enderecoDoSisloc(item.origemEndereco) || item.linkOrigem || "" };
}


function abrirEmailColetaAgenda(item){

    const tipo = agendamentoEmailDoTipo(item.tipo);

    if(!tipo) return;

    const troca = tipo === "troca";

    itemEmailColeta = item;

    tipoEmailColeta = tipo;

    // o mesmo da 📸 Confirmação de coleta (agenda-email-confirmacao-texto.js): a ficha do
    // agendamento ou a de quem deixou a máquina que volta (na troca, o mesmo contrato)
    contratoEmailColeta = contratoConfirmacao(item, "coleta");

    $("tituloEmailColeta").innerText = AGENDAMENTOS_EMAIL[tipo].titulo;

    $("rotuloEmailColetaData").innerText = `Data da ${AGENDAMENTOS_EMAIL[tipo].nome}`;

    $("rotuloEmailColetaEquipamentos").innerText = troca ? "Equipamentos a entregar" : "Equipamentos";

    // só na troca: a máquina que volta
    $("blocoEmailColetaRecolha").style.display = troca ? "" : "none";

    $("resumoEmailColeta").innerText = [item.cliente, item.plataforma].filter(Boolean).join(" · ");

    $("emailColetaData").value = item.data || "";

    $("emailColetaHorario").value = item.horario || "";

    $("emailColetaEquipamentos").value = equipamentosColeta(item.plataforma);

    $("emailColetaRecolha").value = troca ? equipamentosColeta(item.plataformaRecolha) : "";

    const local = localClienteEmailColeta(item);

    $("emailColetaLocal").value = local.nome;

    $("emailColetaEndereco").value = local.endereco;

    $("emailColetaSemIe").checked = false;

    $("modalEmailColeta").classList.add("aberto");

    desenharEmailColeta();
}


function fecharEmailColetaAgenda(){

    $("modalEmailColeta")?.classList.remove("aberto");

    itemEmailColeta = null;
}


// os campos do email agora; sem a data não há email
function camposEmailColetaDaJanela(){

    const data = $("emailColetaData").value;

    if(!itemEmailColeta || !data) return null;

    return camposEmailColeta({
        tipo: tipoEmailColeta,
        cliente: itemEmailColeta.cliente,
        contrato: contratoEmailColeta,
        data,
        horario: $("emailColetaHorario").value,
        equipamentos: $("emailColetaEquipamentos").value,
        recolha: $("emailColetaRecolha").value,
        local: $("emailColetaLocal").value,
        endereco: $("emailColetaEndereco").value,
        semIe: $("emailColetaSemIe").checked
    });
}


// o que vale a pena conferir antes de copiar
function alertasEmailColeta(){

    const nome = AGENDAMENTOS_EMAIL[tipoEmailColeta].nome;

    const troca = tipoEmailColeta === "troca";

    const data = $("emailColetaData").value;

    if(!data) return [`Informe a data da ${nome}.`];

    const alertas = [];

    if(data < isoDoDiaRenovacao(new Date())) alertas.push(`A data da ${nome} já passou.`);

    const vazios = [
        ["emailColetaHorario", "Horário"],
        ["emailColetaEquipamentos", troca ? "Equipamento a entregar" : "Equipamento"],
        ...(troca ? [["emailColetaRecolha", "Equipamento a coletar"]] : []),
        ["emailColetaLocal", "Local"],
        ["emailColetaEndereco", "Endereço"]
    ].filter(([id]) => !$(id).value.trim()).map(([, nome]) => nome);

    if(vazios.length) alertas.push(`Em branco: ${vazios.join(", ")}.`);

    if(!contratoEmailColeta) alertas.push(AVISO_SEM_CONTRATO);

    return alertas;
}


function desenharEmailColeta(){

    const campos = camposEmailColetaDaJanela();

    $("alertasEmailColeta").replaceChildren(...alertasEmailColeta().map(texto => criar("p", "", `⚠️ ${texto}`)));

    $("btnCopiarAssuntoEmailColeta").disabled = !campos;

    $("btnCopiarEmailColeta").disabled = !campos;

    if(!campos){

        $("assuntoEmailColeta").innerText = "";

        $("previaEmailColeta").replaceChildren(criar("p", "renovacao-sem-previa", `Informe a data da ${AGENDAMENTOS_EMAIL[tipoEmailColeta].nome} para ver o email.`));

        return;
    }

    $("assuntoEmailColeta").innerText = assuntoEmailColeta(campos);

    // o HTML é montado aqui mesmo, com tudo o que veio de fora escapado
    $("previaEmailColeta").innerHTML = htmlEmailColeta(campos);
}


function copiarAssuntoEmailColeta(){

    const campos = camposEmailColetaDaJanela();

    if(campos) copiar(assuntoEmailColeta(campos), avisoAssuntoCopiado(campos.contrato));
}


function copiarEmailColeta(){

    const campos = camposEmailColetaDaJanela();

    if(!campos) return;

    // na troca, a NF de remessa da máquina que volta (a NF de devolução cita ela)
    const anexo = campos.recolha ? `anexe a NF de remessa de ${campos.recolha}` : "anexe a NF de remessa";

    copiarFormatado(
        htmlEmailColeta(campos),
        textoEmailColeta(campos),
        $("emailColetaSemIe").checked ? "Email copiado" : `Email copiado: ${anexo} no Outlook`
    );
}
