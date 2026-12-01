// ======================================
// AGENDA - EMAIL DE CONFIRMAÇÃO DE ENTREGA: OS TEXTOS
// ======================================
// Só textos, sem tela, para o 📨 da entrega (agenda-email-entrega.js): Bom dia/Boa tarde com o nome do contato, as máquinas entregues (em negrito) e a NF de remessa em anexo. O nome e o número da NF que não forem escritos na janela saem como marcador para trocar no Outlook (NOMECONTATO, NÚMERONF). Assunto no padrão do da renovação (com os marcadores de agenda-renovacao-texto.js), corpo em texto e em HTML (Calibri 11, para colar no Outlook). As fotos da entrega são coladas no Outlook, embaixo do texto.


// o número da NF de remessa, quando não foi escrito na janela
const MARCADOR_NF_ENTREGA = "NÚMERONF";


// tudo o que o email usa. dados: { cliente, equipamentos ("WAE16L022 / WAE16L023"),
// contato, nf, agora (Date) }
function camposEmailEntrega(dados){

    const equipamentos = String(dados.equipamentos || "").trim();

    const quantos = separarPlataformas(equipamentos).reduce((total, parte) => total + parte.quantidade, 0);

    return {
        saudacao: dados.agora.getHours() < 12 ? "Bom dia" : "Boa tarde",
        contato: String(dados.contato || "").trim() || MARCADORES_RENOVACAO.contato,
        // "do equipamento solicitado" ou "dos equipamentos solicitados"
        solicitado: quantos > 1 ? "dos equipamentos solicitados" : "do equipamento solicitado",
        equipamentos,
        nf: String(dados.nf || "").trim() || MARCADOR_NF_ENTREGA,
        cliente: String(dados.cliente || "").trim().toUpperCase()
    };
}


// os marcadores que ficaram no corpo (para lembrar de trocar no Outlook)
function marcadoresEmailEntrega(campos){

    return [
        campos.contato === MARCADORES_RENOVACAO.contato ? MARCADORES_RENOVACAO.contato : "",
        campos.nf === MARCADOR_NF_ENTREGA ? MARCADOR_NF_ENTREGA : ""
    ].filter(Boolean);
}


// Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - CLIENTE
function assuntoEmailEntrega(campos){

    const m = MARCADORES_RENOVACAO;

    return `Confirmação de Entrega -> ${m.contrato} ( ${campos.equipamentos} ) -> ${m.codigoCliente} - ${campos.cliente}`;
}


function textoEmailEntrega(campos){

    return [
        `${campos.saudacao} ${campos.contato}, tudo bem?`,
        "",
        `Segue abaixo confirmação de entrega ${campos.solicitado} ${campos.equipamentos}`,
        `Referente a nota de remessa ${campos.nf} em anexo`
    ].join("\n");
}


// o mesmo texto com a formatação do Outlook (Calibri 11; as máquinas em negrito)
function htmlEmailEntrega(campos){

    const e = escaparRenovacao;

    const p = (conteudo) => `<p style="margin:0">${conteudo}</p>`;

    return [
        '<div style="font-family:Calibri,sans-serif;font-size:11pt;color:#000">',
        p(`${e(campos.saudacao)} ${e(campos.contato)}, tudo bem?`),
        p("&nbsp;"),
        p(`Segue abaixo confirmação de entrega ${e(campos.solicitado)} <b>${e(campos.equipamentos)}</b>`),
        p(`Referente a nota de remessa ${e(campos.nf)} em anexo`),
        "</div>"
    ].join("");
}
