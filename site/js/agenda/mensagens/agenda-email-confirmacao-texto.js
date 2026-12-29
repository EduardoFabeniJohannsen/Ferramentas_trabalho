// ======================================
// AGENDA - EMAILS DE CONFIRMAÇÃO DE ENTREGA, DE COLETA E DE TROCA: OS TEXTOS
// ======================================
// Só textos, sem tela, para as confirmações do menu ✉️ (agenda-email-confirmacao.js). Entrega: Bom dia/Boa tarde com o nome do contato, as máquinas entregues (em negrito) e a NF de remessa ("Referente a nota de remessa ... abaixo"); com a ⚠️ divergência, o dia e a hora da entrega e o dia em que a cobrança inicia. Coleta: a foto de confirmação da coleta e as máquinas que voltaram (em negrito); na troca de contrato, o cliente do assunto é o de antes, que encerrou o contrato. Troca (a troca técnica, um email só): o da entrega, com a NF de remessa, e embaixo "E a coleta do equipamento" com a máquina que voltou (em negrito); o assunto começa em "Confirmação de troca". O número do contrato do assunto é o da ficha de locação: na entrega, a do agendamento; na coleta, a do contrato que termina (na entrega/coleta e na troca de contrato, a do agendamento que deixou a máquina no cliente). O nome e o número da NF que não forem escritos na janela saem como marcador para trocar no Outlook (NOMECONTATO, NÚMERONF). Assunto no padrão dos modelos do Outlook (com os marcadores de agenda-renovacao-texto.js), corpo em texto e em HTML (Calibri 11). As fotos são coladas no Outlook, embaixo do texto.


// o número da NF de remessa, quando não foi escrito na janela
const MARCADOR_NF_ENTREGA = "NÚMERONF";

// o que muda entre elas: o título da janela, o rótulo das máquinas e o começo do assunto
const CONFIRMACOES = {
    entrega: { titulo: "📦 Email de confirmação de entrega", maquinas: "Equipamentos entregues", assunto: "Confirmação de Entrega", fotos: "as fotos da entrega", nome: "entrega" },
    coleta: { titulo: "📸 Email de confirmação de coleta", maquinas: "Equipamentos coletados", assunto: "CONFIRMAÇÃO DE COLETA", fotos: "as fotos da coleta", nome: "coleta" },
    troca: { titulo: "🔄 Email de confirmação de troca", maquinas: "Equipamentos entregues", assunto: "Confirmação de troca", fotos: "as fotos da troca", nome: "troca" }
};


// a entrega e a troca levam a máquina ao cliente: a NF de remessa e a ⚠️ divergência
function comNfRemessa(tipo){

    return tipo !== "coleta";
}


// quantas máquinas: "WTE14L039 / 2x WTE12" = 3
function quantasMaquinas(equipamentos){

    return separarPlataformas(equipamentos).reduce((total, parte) => total + parte.quantidade, 0);
}


// as máquinas de cada confirmação. Entrega: a plataforma (na troca técnica e na
// entrega/coleta, a máquina que foi entregue). Coleta: na troca técnica e na
// entrega/coleta, a máquina que voltou; nas outras (a coleta e a troca de
// contrato, em que a mesma máquina sai de um cliente e vai para o outro), a plataforma
function plataformaConfirmacao(item, tipo){

    return tipo === "coleta" && TIPOS_COM_RECOLHA.includes(item.tipo) ? item.plataformaRecolha : item.plataforma;
}


function maquinasConfirmacao(item, tipo){

    return equipamentosColeta(plataformaConfirmacao(item, tipo));
}


// o número do contrato (a ficha de locação: numeroFichaLocacao, em
// agenda-ficha-locacao.js; "" = sai o marcador). Entrega: o do agendamento.
// Coleta: o do contrato que termina. Na entrega/coleta e na troca de contrato
// (dois contratos), o do agendamento que deixou a máquina no cliente
// (agenda-transferencia-contrato.js); nas outras, o do agendamento (a coleta do
// ↩️ já vem com a ficha da entrega) ou, sem ele, o de quem deixou a máquina.
// Também o dos agendamentos da coleta e da troca (agenda-email-coleta.js)
function contratoConfirmacao(item, tipo){

    if(tipo !== "coleta") return numeroFichaLocacao(item);

    const proprio = TIPOS_DUAS_REFERENCIAS.includes(item.tipo) ? "" : numeroFichaLocacao(item);

    return proprio || numeroFichaLocacao(deixouAsMaquinas(item, plataformaConfirmacao(item, tipo)));
}


// o cliente do email: na coleta da troca de contrato, o cliente de antes, que
// encerrou o contrato (agenda-troca-contrato.js); nos outros, o do agendamento
function clienteConfirmacao(item, tipo){

    return tipo === "coleta" && ehTrocaContrato(item) ? clienteDeAntesTroca(item) : item.cliente || "";
}


// tudo o que o email usa. dados: { tipo ("entrega", "coleta" ou "troca"), cliente, contrato,
// equipamentos ("WAE16L022 / WAE16L023"), recolha (só a troca: as que voltaram), contato,
// nf (a entrega e a troca), divergencia (a entrega e a troca: { entrega, horario, cobranca }
// ou null), agora (Date) }
function camposConfirmacao(dados){

    const tipo = CONFIRMACOES[dados.tipo] ? dados.tipo : "entrega";

    const equipamentos = String(dados.equipamentos || "").trim();

    const recolha = tipo === "troca" ? String(dados.recolha || "").trim() : "";

    // a divergência só sai com os dois dias
    const divergencia = comNfRemessa(tipo) && dados.divergencia?.entrega && dados.divergencia?.cobranca ? dados.divergencia : null;

    return {
        divergencia: divergencia && {
            entrega: diaMesRenovacao(divergencia.entrega),
            horario: String(divergencia.horario || "").trim(),
            cobranca: diaMesRenovacao(divergencia.cobranca)
        },
        tipo,
        saudacao: dados.agora.getHours() < 12 ? "Bom dia" : "Boa tarde",
        contato: String(dados.contato || "").trim() || MARCADORES_RENOVACAO.contato,
        varios: quantasMaquinas(equipamentos) > 1,
        equipamentos,
        variosRecolha: quantasMaquinas(recolha) > 1,
        recolha,
        nf: String(dados.nf || "").trim() || MARCADOR_NF_ENTREGA,
        contrato: contratoOuMarcador(dados.contrato),
        cliente: String(dados.cliente || "").trim().toUpperCase()
    };
}


// os marcadores que ficaram no corpo (para lembrar de trocar no Outlook)
function marcadoresConfirmacao(campos){

    return [
        campos.contato === MARCADORES_RENOVACAO.contato ? MARCADORES_RENOVACAO.contato : "",
        comNfRemessa(campos.tipo) && campos.nf === MARCADOR_NF_ENTREGA ? MARCADOR_NF_ENTREGA : ""
    ].filter(Boolean);
}


// Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - CLIENTE
// CONFIRMAÇÃO DE COLETA -> NÚMEROCONTRATO ( WAE1501 ) -> NÚMERO - CLIENTE
// Confirmação de troca -> NÚMEROCONTRATO ( WTE12C001 ) -> NÚMERO - CLIENTE (a máquina entregue)
function assuntoConfirmacao(campos){

    const m = MARCADORES_RENOVACAO;

    return `${CONFIRMACOES[campos.tipo].assunto} -> ${campos.contrato} ( ${campos.equipamentos} ) -> ${m.codigoCliente} - ${campos.cliente}`;
}


// as linhas depois da saudação: [texto, máquinas em negrito no fim (ou "")]
function linhasConfirmacao(campos){

    if(campos.tipo === "coleta"){

        return [[
            campos.varios
                ? "Segue abaixo fotos de confirmação de coleta dos equipamentos "
                : "Segue abaixo foto de confirmação de coleta do equipamento ",
            campos.equipamentos
        ]];
    }

    return [
        [
            campos.varios
                ? "Segue abaixo confirmação de entrega dos equipamentos solicitados "
                : "Segue abaixo confirmação de entrega do equipamento solicitado ",
            campos.equipamentos
        ],
        [`Referente a nota de remessa ${campos.nf} abaixo`, ""],
        ...linhasColetaTroca(campos),
        ...linhasDivergencia(campos)
    ];
}


// na troca, embaixo da NF: "E a coleta do equipamento WTE12C002" (a máquina que voltou, em
// negrito); sem ela, nada
function linhasColetaTroca(campos){

    if(campos.tipo !== "troca" || !campos.recolha) return [];

    return [[campos.variosRecolha ? "E a coleta dos equipamentos " : "E a coleta do equipamento ", campos.recolha]];
}


// ⚠️ divergência: "Equipamento entregue no dia 10/12 às 09:30" e "Cobrança de
// locação inicia somente no dia 11/12" (os dias em negrito), depois de uma linha em branco
function linhasDivergencia(campos){

    const d = campos.divergencia;

    if(!d) return [];

    return [
        ["", ""],
        [`${campos.varios ? "Equipamentos entregues" : "Equipamento entregue"} no dia `, d.entrega + (d.horario ? ` às ${d.horario}` : "")],
        ["Cobrança de locação inicia somente no dia ", d.cobranca]
    ];
}


function textoConfirmacao(campos){

    return [
        `${campos.saudacao} ${campos.contato}, tudo bem?`,
        "",
        ...linhasConfirmacao(campos).map(([texto, maquinas]) => texto + maquinas)
    ].join("\n");
}


// o mesmo texto com a formatação do Outlook (Calibri 11; as máquinas em negrito)
function htmlConfirmacao(campos){

    const e = escaparRenovacao;

    const p = (conteudo) => `<p style="margin:0">${conteudo}</p>`;

    return [
        '<div style="font-family:Calibri,sans-serif;font-size:11pt;color:#000">',
        p(`${e(campos.saudacao)} ${e(campos.contato)}, tudo bem?`),
        p("&nbsp;"),
        ...linhasConfirmacao(campos).map(([texto, maquinas]) =>
            p(texto || maquinas ? e(texto) + (maquinas ? `<b>${e(maquinas)}</b>` : "") : "&nbsp;")),
        "</div>"
    ].join("");
}
