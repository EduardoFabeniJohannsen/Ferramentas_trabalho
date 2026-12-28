// ======================================
// AGENDA - NF DE REMESSA, NF DE RETORNO E INÍCIO DA COBRANÇA
// ======================================
// Três campos do agendamento: o Nº da NF de remessa (nos tipos em que a máquina vai para o cliente:
// TIPOS_NF_REMESSA) e o Nº da NF de retorno (nos que ela volta dele: TIPOS_NF_RETORNO), embaixo do
// Card, e o Início da cobrança (nos que começam contrato, na Demanda, embaixo das datas; vazio = o
// dia da entrega: entregue na quinta e cobrado só a partir de sexta, a sexta). A NF de remessa é a mesma do 🗂️
// Administrativo (nfRemessaDe) e já vem no email de confirmação de entrega; o início da cobrança
// vem na ⚠️ divergência desse email e conta o vencimento da renovação (dataCobrancaDe).
//
// Colunas nf_remessa, nf_retorno e data_cobranca (SQL fora do repositório). Sem o SQL, salvar
// continua funcionando enquanto os três ficam vazios: vazio, e sem ter tido antes, nem vai para o
// banco (o naoVai de conferirFreteTroca). Preenchido, o erro de salvar diz que falta a coluna.
// Fora dos tipos que têm, o campo some e o salvar limpa. O início da cobrança fica como foi
// digitado, mesmo igual ao dia da entrega (aí não diverge; se a entrega for adiantada para a
// quinta, ele continua na sexta). A entrega remarcada para depois dele, sem mexer nele, leva o
// início da cobrança junto. O 📆 Duplicar, o ↩️, o 🏗️ e o 🔁 não copiam: são de cada agendamento.
// Carregar antes de agenda-init.js.

// [campo, bloco do formulário, os tipos que têm]
const CAMPOS_NF_COBRANCA = [
    ["nfRemessa", "blocoNfRemessa", TIPOS_NF_REMESSA],
    ["nfRetorno", "blocoNfRetorno", TIPOS_NF_RETORNO],
    ["dataCobranca", "blocoDataCobranca", TIPOS_CONTRATO_NOVO]
];


// a NF de remessa: a do campo, senão o número que o 🗂️ Administrativo guardou
// antes desta versão (nas tarefas dele)
function nfRemessaDe(item){

    return String(item?.nfRemessa || item?.tarefasAdm?.nf?.numero || "").trim();
}


// coluna NF: "Remessa 88123 · Retorno 99001" (só as que tem)
function textoNfsAgendamento(item){

    const remessa = nfRemessaDe(item);

    const retorno = String(item?.nfRetorno || "").trim();

    return [remessa && `Remessa ${remessa}`, retorno && `Retorno ${retorno}`].filter(Boolean).join(" · ");
}


// o dia em que a cobrança começa: o início da cobrança, senão o da entrega
function dataCobrancaDe(item){

    return item?.dataCobranca || item?.data || "";
}


// a cobrança começa em outro dia que não o da entrega
function cobrancaDiferente(item){

    return !!item?.dataCobranca && item.dataCobranca !== item.data;
}


// trocou o tipo (atualizarCamposTipo, agenda-form-campos.js): cada campo só nos
// tipos que têm
function atualizarCamposNfCobranca(tipo){

    CAMPOS_NF_COBRANCA.forEach(([, bloco, tipos]) => {

        $(bloco).style.display = tipos.includes(tipo) ? "" : "none";
    });
}


// ao salvar. "" ou o erro
function conferirNfCobranca(dados, anterior){

    CAMPOS_NF_COBRANCA.forEach(([campo, , tipos]) => {

        dados[campo] = tipos.includes(dados.tipo) ? String(dados[campo] || "").trim() : "";
    });

    // a entrega foi remarcada para depois do início da cobrança, sem mexer nele:
    // a cobrança começa na entrega. Digitado antes da entrega, avisa
    if(
        dados.dataCobranca && dados.data && dados.dataCobranca < dados.data &&
        dados.dataCobranca === anterior?.dataCobranca
    ){
        dados.dataCobranca = dados.data;
    }

    if(dados.dataCobranca && dados.data && dados.dataCobranca < dados.data){

        return "O início da cobrança não pode ser antes da entrega";
    }

    CAMPOS_NF_COBRANCA.forEach(([campo]) => {

        if(!dados[campo] && !anterior?.[campo]) delete dados[campo];
    });

    return "";
}
