// ======================================
// AGENDA - EMAIL DE CONFIRMAÇÃO DE ENTREGA: A JANELA
// ======================================
// O 📨 da entrega, da troca técnica e da entrega/coleta: abre a janela já preenchida com as máquinas entregues (editáveis); o nome do contato e o número da NF de remessa são escritos na janela (em branco saem os marcadores NOMECONTATO e NÚMERONF). Mostra a prévia e copia o assunto e o email (formatado, para colar no Outlook, com as fotos da entrega embaixo). Os textos ficam em agenda-email-entrega-texto.js.


let itemEmailEntrega = null;


function abrirEmailEntregaAgenda(item){

    if(!TIPOS_GERAM_COLETA.includes(item.tipo)) return;

    itemEmailEntrega = item;

    $("resumoEmailEntrega").innerText = [item.cliente, item.plataforma].filter(Boolean).join(" · ");

    // na troca técnica e na entrega/coleta, a plataforma é a máquina que foi entregue
    $("emailEntregaEquipamentos").value = equipamentosColeta(item.plataforma);

    $("emailEntregaContato").value = "";

    $("emailEntregaNf").value = "";

    $("modalEmailEntrega").classList.add("aberto");

    desenharEmailEntrega();
}


function fecharEmailEntregaAgenda(){

    $("modalEmailEntrega")?.classList.remove("aberto");

    itemEmailEntrega = null;
}


// os campos do email agora (a saudação depende da hora); sem máquina não há email
function camposEmailEntregaDaJanela(){

    if(!itemEmailEntrega || !$("emailEntregaEquipamentos").value.trim()) return null;

    return camposEmailEntrega({
        cliente: itemEmailEntrega.cliente,
        equipamentos: $("emailEntregaEquipamentos").value,
        contato: $("emailEntregaContato").value,
        nf: $("emailEntregaNf").value,
        agora: new Date()
    });
}


// o que vale a pena conferir antes de copiar
function alertasEmailEntrega(){

    if(!$("emailEntregaEquipamentos").value.trim()) return ["Informe o equipamento entregue."];

    const alertas = [];

    const item = itemEmailEntrega || {};

    if(item.status === "Cancelado") alertas.push("Este agendamento está cancelado.");

    else if(item.data && item.data > isoDoDiaRenovacao(new Date())) alertas.push(`A entrega é só em ${dataBR(item.data)}.`);

    return alertas;
}


function desenharEmailEntrega(){

    const campos = camposEmailEntregaDaJanela();

    $("alertasEmailEntrega").replaceChildren(...alertasEmailEntrega().map(texto => criar("p", "", `⚠️ ${texto}`)));

    $("btnCopiarAssuntoEmailEntrega").disabled = !campos;

    $("btnCopiarEmailEntrega").disabled = !campos;

    if(!campos){

        $("assuntoEmailEntrega").innerText = "";

        $("previaEmailEntrega").replaceChildren(criar("p", "renovacao-sem-previa", "Informe o equipamento entregue para ver o email."));

        return;
    }

    $("assuntoEmailEntrega").innerText = assuntoEmailEntrega(campos);

    // o HTML é montado aqui mesmo, com tudo o que veio de fora escapado
    $("previaEmailEntrega").innerHTML = htmlEmailEntrega(campos);
}


function copiarAssuntoEmailEntrega(){

    const campos = camposEmailEntregaDaJanela();

    if(campos) copiar(assuntoEmailEntrega(campos), "Assunto copiado: troque NÚMEROCONTRATO e NÚMERO no Outlook");
}


function copiarEmailEntrega(){

    const campos = camposEmailEntregaDaJanela();

    if(!campos) return;

    const marcadores = marcadoresEmailEntrega(campos);

    const trocar = marcadores.length ? `troque ${marcadores.join(" e ")}, ` : "";

    copiarFormatado(
        htmlEmailEntrega(campos),
        textoEmailEntrega(campos),
        `Email copiado: ${trocar}cole as fotos da entrega e anexe a NF de remessa no Outlook`
    );
}
