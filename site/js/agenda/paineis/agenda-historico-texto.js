// ======================================
// AGENDA - HISTÓRICO: OS TEXTOS
// ======================================
// Só textos, sem tela, para o 📜 Histórico (agenda-historico.js): o nome de cada ação (criou, editou, mandou para a lixeira, restaurou, apagou de vez), o nome de cada campo do banco ("plataforma" -> "Máquina"), o valor como a pessoa lê (data, frete em R$, sim/não, contratos, as tarefas feitas do 🗂️ Administrativo), o que mudou numa edição ("Status: Confirmado → Concluído"), os campos do agendamento criado ou apagado e o título do dia ("Hoje · 02/12/2026"). Carregar depois de agendamento-comum.js.


const ACOES_HISTORICO = {
    criou: "➕ Criou",
    editou: "✏️ Editou",
    lixeira: "🗑️ Excluiu (lixeira)",
    restaurou: "↩️ Restaurou",
    apagou: "❌ Apagou de vez"
};

// o nome de cada coluna do banco na tela (as outras aparecem com o nome da coluna)
const CAMPOS_HISTORICO = {
    tipo: "Tipo",
    status: "Status",
    data: "Data",
    horario: "Horário",
    data_carregamento: "Data do carregamento",
    horario_carregamento: "Horário do carregamento",
    plataforma: "Máquina",
    plataforma_recolha: "Máquina que volta",
    referencia_recolha: "Referência da coleta",
    cliente: "Cliente",
    proposta: "Proposta",
    periodo: "Período",
    outros_contratos: "Outros contratos",
    contrato_bid: "Contrato BID",
    ficha_locacao: "Ficha de locação",
    transportadora: "Transportadora",
    motorista: "Motorista",
    vendedor: "Vendedor",
    origem_nome: "Retirada",
    origem_endereco: "Endereço da retirada",
    link_origem: "Mapa da retirada",
    destino_nome: "Entrega",
    destino_endereco: "Endereço da entrega",
    link_destino: "Mapa da entrega",
    contato: "Contato",
    contato_origem: "Contato na retirada",
    frete: "Frete",
    frete_conta: "Frete por conta de",
    frete_nossa: "Frete por nossa conta",
    frete_coleta: "Frete da coleta",
    frete_coleta_conta: "Frete da coleta por conta de",
    referencia: "Referência",
    card: "Card",
    nf_remessa: "NF de remessa",
    nf_retorno: "NF de retorno",
    data_cobranca: "Início da cobrança",
    emails: "E-mails do cliente",
    emails_coleta: "E-mails do cliente de antes",
    cnpj_faturamento: "CNPJ do cliente",
    obs_expedicao: "Observação",
    obs_entrega: "Obs. de entrega",
    forma_pagamento: "Forma de pagamento",
    prazos_pagamento: "Prazos de pagamento",
    pedido_compra: "Pedido de compra",
    pedido_numero: "Nº do pedido",
    pedido_pdf_nome: "PDF do pedido",
    tarefas_adm: "Administrativo",
    // o motorista registra na Minhas entregas (agenda-frustrado-motorista.js)
    frustrado_motivo: "Frete frustrado (motivo do motorista)",
    frustrado_em: "Frete frustrado (quando)",
    excluido_em: "Excluído em",
    excluido_por: "Excluído por"
};

// colunas que não dizem nada para quem lê (o PDF aparece pelo nome)
const CAMPOS_FORA_HISTORICO = ["id", "id_local", "created_at", "criado_em", "updated_at", "atualizado_em", "pedido_pdf_caminho"];

const FRETE_CONTA_HISTORICO = { nossa: "Nossa conta", cliente: "Cliente", dividido: "Cliente e nossa conta" };


function nomeCampoHistorico(coluna){

    return CAMPOS_HISTORICO[coluna] || coluna;
}


// lista vazia e {} (o 🗂️ Administrativo sem nada feito) também
function vazioHistorico(valor){

    if(valor && typeof valor === "object") return !Object.keys(valor).length;

    return valor === null || valor === undefined || valor === "";
}


// o valor do banco como a pessoa lê
function valorHistorico(coluna, valor){

    if(vazioHistorico(valor)) return "(vazio)";

    if(coluna === "data" || coluna === "data_carregamento" || coluna === "data_cobranca") return dataBR(valor) || String(valor);

    if(coluna === "excluido_em" || coluna === "frustrado_em") return dataHoraBR(valor);

    if(coluna === "frete" || coluna === "frete_nossa" || coluna === "frete_coleta"){

        const numero = Number(valor);

        return Number.isFinite(numero) ? "R$ " + formatarMoedaBR(numero) : String(valor);
    }

    if(typeof valor === "boolean") return valor ? "Sim" : "Não";

    if(coluna === "tipo") return rotuloTipo(valor);

    if(coluna === "frete_conta" || coluna === "frete_coleta_conta") return FRETE_CONTA_HISTORICO[valor] || String(valor);

    if(coluna === "outros_contratos" && Array.isArray(valor)){

        return valor
            .map(contrato => [
                contrato?.cliente || "sem cliente",
                contrato?.proposta ? `proposta ${contrato.proposta}` : "",
                contrato?.periodo || "",
                contrato?.ficha ? `ficha ${contrato.ficha}` : "",
                contrato?.referencia ? `referência "${contrato.referencia}"` : ""
            ].filter(Boolean).join(" · "))
            .join("; ");
    }

    // "🧾 NF de remessa (nº 4521), 📝 Checklist" (agenda-administrativo-dados.js)
    if(coluna === "tarefas_adm") return textoTarefasAdm(valor);

    if(Array.isArray(valor)) return valor.map(parte => typeof parte === "object" ? JSON.stringify(parte) : String(parte)).join(", ");

    if(typeof valor === "object") return JSON.stringify(valor);

    return String(valor);
}


// editou: [{ campo, de, para }] na ordem da tela (os da lista primeiro)
function mudancasHistorico(registro){

    const antes = registro.antes || {};

    const depois = registro.depois || {};

    const ordem = Object.keys(CAMPOS_HISTORICO);

    const posicao = (coluna) => {

        const indice = ordem.indexOf(coluna);

        return indice < 0 ? ordem.length : indice;
    };

    return [...new Set([...Object.keys(antes), ...Object.keys(depois)])]
        .filter(coluna => !CAMPOS_FORA_HISTORICO.includes(coluna))
        // "" e null são o mesmo vazio para quem lê
        .filter(coluna => !(vazioHistorico(antes[coluna]) && vazioHistorico(depois[coluna])))
        .sort((a, b) => posicao(a) - posicao(b))
        .map(coluna => ({
            campo: nomeCampoHistorico(coluna),
            de: valorHistorico(coluna, antes[coluna]),
            para: valorHistorico(coluna, depois[coluna])
        }));
}


// criou / apagou: os campos preenchidos do agendamento [{ campo, valor }]
function camposHistorico(linha){

    const dados = linha || {};

    const ordem = Object.keys(CAMPOS_HISTORICO);

    return ordem
        .filter(coluna => !vazioHistorico(dados[coluna]))
        .map(coluna => ({ campo: nomeCampoHistorico(coluna), valor: valorHistorico(coluna, dados[coluna]) }));
}


// "Agendamento #123 · Entrega · 03/12/2026 · MG Porto Belo · WAE20R011"
function resumoAgendamentoHistorico(registro){

    return [
        registro.agendamento_id ? `Agendamento #${registro.agendamento_id}` : "Agendamento",
        registro.tipo ? rotuloTipo(registro.tipo) : "",
        registro.data ? dataBR(registro.data) : "sem data",
        registro.cliente || "",
        registro.plataforma || ""
    ].filter(Boolean).join(" · ");
}


// quem fez: o e-mail do login ou, sem login, o próprio banco (SQL Editor); com o código do
// aparelho (mais de uma pessoa no mesmo login), também o aparelho: "ana@... · Celular do João · A3F9C2"
function quemHistorico(registro){

    const quem = registro.email || "sem login (SQL ou servidor)";

    const codigo = String(registro.codigo_aparelho || "");

    if(!codigo) return quem;

    return `${quem} · ${historico.aparelhos.get(`${registro.usuario}|${codigo}`) || "Aparelho"} · ${codigo}`;
}


// AAAA-MM-DD do registro no horário do aparelho
function diaDoHistorico(registro){

    const data = new Date(registro.quando);

    if(Number.isNaN(data.getTime())) return "";

    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}


// "Hoje · 02/12/2026", "Ontem · 01/12/2026" ou "28/11/2026 · Sexta-feira"
function tituloDiaHistorico(dia, hoje){

    const ontem = (() => {

        const data = new Date(`${hoje}T12:00:00`);

        data.setDate(data.getDate() - 1);

        return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
    })();

    if(dia === hoje) return `Hoje · ${dataBR(dia)}`;

    if(dia === ontem) return `Ontem · ${dataBR(dia)}`;

    const semana = new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long" });

    return `${dataBR(dia)} · ${semana.charAt(0).toUpperCase()}${semana.slice(1)}`;
}


// "14:32"
function horaHistorico(registro){

    const data = new Date(registro.quando);

    return Number.isNaN(data.getTime())
        ? ""
        : `${String(data.getHours()).padStart(2, "0")}:${String(data.getMinutes()).padStart(2, "0")}`;
}
