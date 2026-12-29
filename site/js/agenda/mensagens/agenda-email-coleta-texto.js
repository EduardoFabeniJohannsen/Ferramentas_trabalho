// ======================================
// AGENDA - EMAILS DE AGENDAMENTO DA COLETA E DA TROCA: OS TEXTOS
// ======================================
// Só textos, sem tela, para o ✉️ da coleta e o da troca técnica (agenda-email-coleta.js): as instruções da coleta (data com o dia da semana, horário, equipamentos, local e endereço, acesso do caminhão, e a da bateria e a do diesel conforme o motor das máquinas pelo patrimônio: só elétricas, só a da bateria; só a diesel, só a do diesel; misturadas ou desconhecidas, as duas) e as da NF de devolução (referência da NF de remessa, CFOPs, NF de remessa em anexo). Cliente sem Inscrição Estadual não emite a NF: no lugar das instruções dela vai o aviso de que a W Rental emite. A troca técnica tem o mesmo email, com a data da troca, a máquina a entregar e a máquina a coletar (as duas também no assunto, que começa em AGENDAMENTO DE TROCA) e sem a da bateria e a do diesel (a que volta é a com defeito). Assunto no padrão do da renovação (com os marcadores de agenda-renovacao-texto.js), corpo em texto e em HTML (Calibri 11, para colar no Outlook).


// o que muda entre o da coleta e o da troca técnica (leva a máquina nova e traz a com
// defeito, do mesmo local): o título da janela, o nome nas instruções e na data, o
// começo do assunto e o momento das orientações
const AGENDAMENTOS_EMAIL = {
    coleta: { titulo: "✉️ Email de agendamento da coleta", instrucoes: "Coleta", nome: "coleta", assunto: "AGENDAMENTO DE COLETA", momento: "retirada" },
    troca: { titulo: "✉️ Email de agendamento da troca", instrucoes: "Troca", nome: "troca", assunto: "AGENDAMENTO DE TROCA", momento: "troca" }
};


// as orientações da retirada: [título, [itens]]
const ORIENTACOES_COLETA = [
    ["🚛 Acesso para o caminhão", [
        "Deixar a máquina em local que permita fácil aproximação e manobra do caminhão transportador."
    ]],
    ["📍 Localização clara dentro da obra", [
        "Informar previamente o ponto exato onde o equipamento estará disponível.",
        "Em obras de grande porte, é indispensável que a equipe responsável saiba indicar corretamente a localização da máquina."
    ]]
];

// a da bateria e a do diesel vão conforme o motor das máquinas (orientacoesColeta)
const ORIENTACAO_ELETRICOS_COLETA = ["🔋 Equipamentos elétricos", [
    "Devem ser devolvidos com carga na bateria."
]];

const ORIENTACAO_DIESEL_COLETA = ["⛽ Equipamentos a diesel", [
    "Devem ser devolvidos com, no mínimo, meio tanque de combustível."
]];

// a NF de devolução que o cliente emite (quem tem Inscrição Estadual)
const NOTA_FISCAL_COLETA = [
    ["⚠️ Instruções para Emissão de Nota Fiscal", []],
    ["🚫 ATENÇÃO", [
        "A nota de retorno deve referenciar no campo de observação a nota de remessa do equipamento exemplo \"REF NF 018908\""
    ]],
    ["⚠️ CFOP aceitos para NF de devolução:", [
        "CFOP 5.909 – Retorno de bem recebido por conta de contrato de comodato.",
        "CFOP 6.909 – Retorno de bem recebido por conta de contrato de comodato ou locação."
    ]],
    ["📎 NF DE REMESSA EM ANEXO", [
        "Encaminharemos em anexo a Nota Fiscal de Remessa para auxiliar na correta emissão da NF de Devolução"
    ]]
];

// sem Inscrição Estadual o cliente não pode emitir: a W Rental emite
const NOTA_FISCAL_SEM_IE_COLETA = [
    ["⚠️ Nota Fiscal de Retorno", [
        "Como o cliente não possui Inscrição Estadual, a NF de Retorno será emitida pela W Rental: não é necessário emitir a NF de devolução."
    ]]
];


// o horário da agenda também pode ser CONFIRMAR ou IMEDIATO
const HORARIOS_TEXTO_COLETA = { CONFIRMAR: "A confirmar", IMEDIATO: "Imediato" };


// "2026-11-18" -> "Quarta-feira"
function diaDaSemanaColeta(iso){

    const dia = diaDaSemanaRenovacao(iso);

    return dia.charAt(0).toUpperCase() + dia.slice(1);
}


// "WTE14L039 + WTE14L060" -> "WTE14L039 / WTE14L060" ("2x WTE12" fica assim)
function equipamentosColeta(plataforma){

    return separarPlataformas(plataforma)
        .map(parte => parte.quantidade > 1 ? `${parte.quantidade}x ${parte.patrimonio}` : parte.patrimonio)
        .join(" / ");
}


// motor pela 3ª letra do patrimônio, como no estoque (estoque-config.js):
// "WTE14L039" -> "eletrico", "WAD16060" -> "diesel"; fora do padrão (quick up
// sem o motor, SUBWAD20, texto digitado) -> ""
function motorColeta(patrimonio){

    const partes = String(patrimonio || "").trim().toUpperCase().match(/^W(TL|A|T|M|Q)([ED])/);

    if(!partes) return "";

    return partes[2] === "E" ? "eletrico" : "diesel";
}


// só elétricas: sem a do diesel; só a diesel: sem a da bateria. As duas juntas,
// ou alguma máquina de motor desconhecido: as duas orientações
function orientacoesColeta(equipamentos){

    const motores = new Set(separarPlataformas(equipamentos).map(parte => motorColeta(parte.patrimonio)));

    const soUm = motores.size === 1 ? [...motores][0] : "";

    return [
        ...ORIENTACOES_COLETA,
        ...(soUm === "diesel" ? [] : [ORIENTACAO_ELETRICOS_COLETA]),
        ...(soUm === "eletrico" ? [] : [ORIENTACAO_DIESEL_COLETA])
    ];
}


// as linhas 🚜 do email: [rótulo, máquinas]. Coleta: as que voltam. Troca: a que
// vai e a que volta ("Equipamentos" com mais de uma: "2x WTE12" são duas)
function maquinasEmailColeta(tipo, equipamentos, recolha){

    const rotulo = (maquinas, complemento) => [quantasMaquinas(maquinas) > 1 ? "Equipamentos" : "Equipamento", complemento].filter(Boolean).join(" ");

    if(tipo !== "troca") return [[rotulo(equipamentos, ""), equipamentos]];

    return [[rotulo(equipamentos, "a entregar"), equipamentos], [rotulo(recolha, "a coletar"), recolha]];
}


// tudo o que o email usa. dados: { tipo ("coleta", o padrão, ou "troca"), cliente,
// contrato (a ficha de locação; "" = sai o marcador), data (iso), horario,
// equipamentos (na coleta, as que voltam; na troca, as que vão: "WTE14L039 /
// WTE14L060"), recolha (só a troca: as que voltam), local, endereco, semIe }
function camposEmailColeta(dados){

    const tipo = AGENDAMENTOS_EMAIL[dados.tipo] ? dados.tipo : "coleta";

    const equipamentos = String(dados.equipamentos || "").trim();

    const recolha = tipo === "troca" ? String(dados.recolha || "").trim() : "";

    return {
        tipo,
        data: dataBR(dados.data),
        diaSemana: diaDaSemanaColeta(dados.data),
        horario: HORARIOS_TEXTO_COLETA[String(dados.horario || "").trim().toUpperCase()] || String(dados.horario || "").trim(),
        maquinas: maquinasEmailColeta(tipo, equipamentos, recolha),
        equipamentos,
        recolha,
        // na troca, sem a da bateria e a do diesel: a máquina que volta é a com
        // defeito (a falha pode ser a própria bateria)
        orientacoes: tipo === "troca" ? ORIENTACOES_COLETA : orientacoesColeta(equipamentos),
        contrato: contratoOuMarcador(dados.contrato),
        cliente: String(dados.cliente || "").trim().toUpperCase(),
        local: String(dados.local || "").trim(),
        endereco: String(dados.endereco || "").trim(),
        notaFiscal: dados.semIe ? NOTA_FISCAL_SEM_IE_COLETA : NOTA_FISCAL_COLETA
    };
}


// AGENDAMENTO DE COLETA -> NÚMEROCONTRATO ( WTE14L039 / WTE14L060 ) -> NÚMERO - CLIENTE
// AGENDAMENTO DE TROCA -> NÚMEROCONTRATO ( WTE12C001 / WTE12C002 ) -> NÚMERO - CLIENTE (a
// que vai e a que volta)
function assuntoEmailColeta(campos){

    const m = MARCADORES_RENOVACAO;

    const maquinas = [campos.equipamentos, campos.recolha].filter(Boolean).join(" / ");

    return `${AGENDAMENTOS_EMAIL[campos.tipo].assunto} -> ${campos.contrato} ( ${maquinas} ) -> ${m.codigoCliente} - ${campos.cliente}`;
}


// linha em branco antes do grupo quando o de cima tem itens (o título sem
// itens, como o "Instruções para Emissão de Nota Fiscal", fica junto do próximo)
function brancoAntesDoGrupo(grupos, indice){

    return indice > 0 && grupos[indice - 1][1].length > 0;
}


// [título, [itens]] -> linhas
function linhasDosGrupos(grupos){

    return grupos.flatMap(([titulo, itens], indice) => [
        ...(brancoAntesDoGrupo(grupos, indice) ? [""] : []),
        titulo,
        ...itens.map(item => `• ${item}`)
    ]);
}


function textoEmailColeta(campos){

    const textos = AGENDAMENTOS_EMAIL[campos.tipo];

    return [
        `⚠️ Instruções para ${textos.instrucoes} do Equipamento`,
        `📅 Data da ${textos.nome}: ${campos.data} – ${campos.diaSemana}`,
        `🕒 Horário previsto: ${campos.horario}`,
        ...campos.maquinas.map(([rotulo, maquinas]) => `🚜${rotulo}: ${maquinas}`),
        "",
        `📍Local: ${campos.local}`,
        `📍Endereço: ${campos.endereco}`,
        "",
        `• Para garantir agilidade, segurança e evitar contratempos no momento da ${textos.momento}, solicitamos atenção às orientações abaixo:`,
        ...linhasDosGrupos(campos.orientacoes),
        "",
        "O não atendimento das orientações acima poderá gerar atrasos e custos adicionais por reprogramação.",
        "",
        ...linhasDosGrupos(campos.notaFiscal)
    ].join("\n");
}


// o mesmo texto com a formatação do Outlook (Calibri 11; títulos em negrito,
// data e horário em amarelo)
function htmlEmailColeta(campos){

    const e = escaparRenovacao;

    const p = (conteudo) => `<p style="margin:0">${conteudo}</p>`;

    const vazio = p("&nbsp;");

    const amarelo = (texto) => `<span style="background:yellow">${texto}</span>`;

    const grupos = (lista) => lista.flatMap(([titulo, itens], indice) => [
        ...(brancoAntesDoGrupo(lista, indice) ? [vazio] : []),
        p(`<b>${e(titulo)}</b>`),
        ...itens.map(item => p(`•&nbsp;${e(item)}`))
    ]);

    const textos = AGENDAMENTOS_EMAIL[campos.tipo];

    return [
        '<div style="font-family:Calibri,sans-serif;font-size:11pt;color:#000">',
        p(`<b>⚠️ Instruções para ${e(textos.instrucoes)} do Equipamento</b>`),
        p(`<b>📅 Data da ${e(textos.nome)}:</b> ${amarelo(`${e(campos.data)} – ${e(campos.diaSemana)}`)}`),
        p(`<b>🕒 Horário previsto:</b> ${amarelo(e(campos.horario))}`),
        ...campos.maquinas.map(([rotulo, maquinas]) => p(`<b>🚜${e(rotulo)}:</b> ${e(maquinas)}`)),
        vazio,
        p(`<b>📍Local:</b> ${e(campos.local)}`),
        p(`<b>📍Endereço:</b> ${e(campos.endereco)}`),
        vazio,
        p(`•&nbsp;Para garantir agilidade, segurança e evitar contratempos no momento da ${e(textos.momento)}, solicitamos atenção às orientações abaixo:`),
        ...grupos(campos.orientacoes),
        vazio,
        p("<b>O não atendimento das orientações acima poderá gerar atrasos e custos adicionais por reprogramação.</b>"),
        vazio,
        ...grupos(campos.notaFiscal),
        "</div>"
    ].join("");
}
