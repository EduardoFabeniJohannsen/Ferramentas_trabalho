// ======================================
// AGENDA - MENSAGEM DO ZAP
// ======================================
// Texto de agendamento copiado para o grupo da transportadora. A referência digitada à mão sem o
// número da proposta ganha " - Proposta: N" no fim; no contrato BID com a ficha de locação, a ficha
// vai no lugar da proposta (" - Ficha: N"; sem a ficha, o aviso do 📋 diz: agenda-ficha-locacao.js).
// Frete dividido: uma linha "FRETE POR CONTA DO
// CLIENTE" e outra "FRETE POR NOSSA CONTA", cada uma com a sua parte, e vão o CARD e os contatos do
// financeiro. Coleta com mais de um contrato: uma referência por contrato (referenciasZap, em
// agenda-contratos.js). Transferência entre obras e troca de contrato: uma linha de contato para
// cada local (linhasContatoZap, agenda-transferencia-obras.js). Troca de contrato com algum cliente
// pagando: o fim sai em dois blocos separados por "=====", um por contrato (o frete com quem paga,
// o CARD se a parte é nossa, a referência e o financeiro se é do cliente;
// agenda-troca-contrato-zap.js).

// ======================================
// COPIAR PARA O ZAP
// ======================================
// Monta a mensagem de agendamento que vai pro grupo da transportadora.
// Dois modelos: frete por nossa conta (termina com CARD) e por conta
// do cliente (termina com os e-mails do financeiro). A troca técnica
// tem o seu texto (máquina que vai + máquina recolhida no mesmo local).

const DIAS_SEMANA = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado"
];


// 09/10 - Sexta-feira
function textoDataZap(iso){

    const data = new Date(iso + "T00:00:00");

    return `${formatarData(data).slice(0, 5)} - ${DIAS_SEMANA[data.getDay()]}`;
}


// vários equipamentos: modelo de cada um, com a quantidade
// (2x WAD16010 + WTE12046 -> 2x WAD16 + WTE12)
function modelosDaPlataforma(plataforma){

    return juntarPlataformas(
        separarPlataformas(plataforma).map(item => ({
            quantidade: item.quantidade,
            patrimonio: modeloDaPlataforma(item.patrimonio)
        }))
    );
}


// período na linha de referência: maiúsculo e sem acento
// (3 períodos -> 3 PERIODOS). Um dia só vira DIÁRIA.
function textoPeriodoReferencia(periodo){

    const texto =
        String(periodo || "").trim();

    if(/^1 dias?$/i.test(texto)) return "DIÁRIA";

    return semAcento(texto.toUpperCase());
}


// Linha de referência da mensagem. Se a referência (ficha) foi digitada
// à mão, vale ela. Senão monta o nome da proposta:
// CLIENTE_MODELO_PERÍODO - Proposta: 712804
// Contrato BID com a ficha de locação: a ficha no lugar da proposta
// (CLIENTE_MODELO_PERÍODO - Ficha: 4521; agenda-ficha-locacao.js).
// Referência digitada sem o número ganha o " - Proposta: N" (ou " - Ficha: N").
// Troca técnica não monta sozinha (tem a ficha própria, digitada à mão): só
// ganha a ficha do contrato BID.
function referenciaZap(item){

    const manual =
        String(item.referencia || "").trim();

    const ficha = fichaDaReferencia(item);

    const [rotulo, numero] =
        ficha
            ? ["Ficha", ficha]
            : ["Proposta", String(item.proposta || "").trim()];

    // a referência digitada ganha o número que ainda não tem
    const comNumero = (texto) =>
        !numero || texto.includes(numero) ? texto : `${texto} - ${rotulo}: ${numero}`;

    if(item.tipo === TIPO_TROCA_TECNICA){

        if(!ficha) return manual;

        return manual ? comNumero(manual) : `Ficha: ${ficha}`;
    }

    if(manual) return comNumero(manual);

    const nome =
        [
            String(item.cliente || "").trim().toUpperCase(),
            modelosDaPlataforma(item.plataforma),
            textoPeriodoReferencia(item.periodo)
        ]
            .filter(Boolean)
            .join("_");

    // entre unidades não tem proposta: só "W RENTAL JOINVILLE_WAE18"
    if(item.tipo === TIPO_TRANSFERENCIA_UNIDADES && !numero) return nome;

    return `${nome} - ${rotulo}: ${numero}`.trimEnd();
}


// linhas de um local (saída ou entrega). Local da W Rental sai só
// como "WR", sem endereço. usarWRSeVazio = entrega e troca (saída) e
// coleta (entrega) saem da/para a W Rental quando o local fica vazio.
// linkComRotulo = modelo da troca: "Endereço:" e "Link:" em linhas separadas.
// Os rótulos saem em negrito do WhatsApp (entre asteriscos).
function linhasLocalZap(rotulo, nome, endereco, link, usarWRSeVazio, linkComRotulo){

    const nomeFinal =
        String(nome || "").trim();

    const vazio =
        !nomeFinal && !endereco && !link;

    if(ehLocalWR(nomeFinal) || (vazio && usarWRSeVazio)){

        return [`*${rotulo}:* WR`];
    }

    const linhas = [`*${rotulo}:* ${nomeFinal}`.trimEnd()];

    if(linkComRotulo){

        if(endereco) linhas.push(`*Endereço:* ${endereco}`);

        if(link) linhas.push(`*Link:* ${link}`);

        return linhas;
    }

    if(endereco){

        linhas.push(`*Endereço:* ${endereco}`);

        if(link) linhas.push(link);

    }else if(link){

        linhas.push(`*Endereço:* ${link}`);
    }

    return linhas;
}


// carrega num dia e entrega em outro (agenda-carregamento.js): as duas datas
function linhasDataZap(item, linhaHorario){

    if(!carregaEmOutroDia(item)){

        return [`*Data:* ${textoDataZap(item.data)}`, linhaHorario];
    }

    const horarioCarga =
        String(item.horarioCarregamento || "").trim();

    return [
        `*Data coleta:* ${textoDataZap(item.dataCarregamento)}`,
        `*Horário:* ${horarioCarga.toUpperCase() === "IMEDIATO" ? "imediato" : horarioCarga}`.trimEnd(),
        "==",
        `*Data entrega:* ${textoDataZap(item.data)}`,
        linhaHorario
    ];
}


function montarTextoZap(item){

    if(!item.data){

        return { erro: "Informe a data do agendamento" };
    }

    const frete = brToNumber(item.frete);

    if(!Number.isFinite(frete) || frete <= 0){

        return { erro: "Informe o frete do agendamento" };
    }

    // entrega/coleta: igual à troca (leva uma, traz a outra), com o próprio nome
    const troca =
        TIPOS_COM_RECOLHA.includes(item.tipo);

    if(troca && !item.plataformaRecolha){

        return { erro: item.tipo === TIPO_ENTREGA_COLETA ? "Informe a máquina de coleta" : "Informe a máquina de recolha da troca" };
    }

    // entrega/coleta: sem a proposta da coleta sairia uma referência só
    if(erroColetaZap(item)) return { erro: erroColetaZap(item) };

    // troca de contrato: o frete da coleta e o da entrega, cada um com quem paga
    // (agenda-troca-contrato-zap.js)
    if(erroFreteTrocaZap(item)) return { erro: erroFreteTrocaZap(item) };

    // dividido (agenda-utils.js): o cliente paga uma parte e nós a outra
    const dividido =
        partesFrete(item);

    if(dividido && !freteDivididoValido(dividido)){

        return { erro: "Confira a parte do frete por nossa conta" };
    }

    // o cliente paga algo: vão os contatos dele (no dividido também)
    const porCliente =
        item.freteConta === "cliente" || !!dividido;

    // nós pagamos algo: vai o CARD (no dividido também)
    const porNossa =
        item.freteConta !== "cliente";

    const horario =
        String(item.horario || "").trim();

    // horário vazio fica vazio; "IMEDIATO" sai como "imediato"
    const linhaHorario =
        `*Horário:* ${horario.toUpperCase() === "IMEDIATO" ? "imediato" : horario}`.trimEnd();

    // observação para a entrega (a do transportador): só sai se foi preenchida
    const observacao =
        String(item.obsEntrega || "").trim();

    const linhas = [

        `🚚 AGENDAMENTO DE ${String(infoDoTipo(item.tipo).tituloZap || item.tipo).toUpperCase()}`,

        "",

        ...linhasDataZap(item, linhaHorario),

        `*Equipamento:* ${item.plataforma}`,

        ...linhasLocalZap(
            "Local de Saída",
            item.origemNome,
            item.origemEndereco,
            item.linkOrigem,
            ladoDoPatio(item.tipo) === "origem",
            troca
        ),

        ...linhasLocalZap(
            "Local de Entrega",
            item.destinoNome,
            item.destinoEndereco,
            item.linkDestino,
            ladoDoPatio(item.tipo) === "destino",
            troca
        )
    ];

    if(observacao){

        linhas.push(`*Observação:* ${observacao}`);
    }

    // troca: a máquina que volta é recolhida no mesmo local da entrega
    if(troca){

        linhas.push("");

        linhas.push(
            `🔁 Coleta no mesmo local ${item.plataformaRecolha} e retorna para WR.`
        );
    }

    linhas.push("");

    // por conta do cliente, sem contato, aponta pros contatos lá embaixo.
    // Transferência entre obras: o da coleta e o da entrega (agenda-transferencia-obras.js)
    linhasContatoZap(item, porCliente ? "abaixo ⤵️" : "").forEach(linha => linhas.push(linha));

    linhas.push("");

    // troca de contrato com algum cliente pagando: um bloco para cada contrato
    // (frete, CARD ou financeiro e a referência; agenda-troca-contrato-zap.js)
    const blocosTroca = blocosFreteTrocaZap(item);

    if(blocosTroca) return { texto: [...linhas, ...blocosTroca].join("\n") };

    if(dividido){

        // uma linha para cada parte, com as mesmas palavras de sempre
        linhas.push(`* FRETE POR CONTA DO CLIENTE - R$ ${formatarMoedaBR(dividido.cliente)}`);

        linhas.push(`* FRETE POR NOSSA CONTA - R$ ${formatarMoedaBR(dividido.nossa)}`);

    }else{

        linhas.push(
            `* FRETE POR ${porCliente ? "CONTA DO CLIENTE" : "NOSSA CONTA"} - R$ ${formatarMoedaBR(frete)}`
        );
    }

    // ficha digitada à mão, ou o nome da proposta montado sozinho; coleta
    // com mais de um contrato: uma linha por contrato (agenda-contratos.js)
    referenciasZap(item).forEach(referencia => linhas.push(`* ${referencia}`.trimEnd()));

    if(porNossa){

        linhas.push(`* CARD:${item.card || ""}`.trimEnd());
    }

    if(porCliente){

        linhas.push("* Contatos: ⤵️");

        linhas.push("📍Financeiro:");

        if(item.emails) linhas.push(item.emails);
    }

    return { texto: linhas.join("\n") };
}


function copiarAgendamentoZap(item){

    const resultado = montarTextoZap(item);

    if(resultado.erro){

        return mostrarToast(resultado.erro, true);
    }

    // contrato BID sem a ficha de locação: copia e avisa (agenda-ficha-locacao.js)
    copiar(resultado.texto, "Agendamento copiado" + avisoFichaZap(item));
}
