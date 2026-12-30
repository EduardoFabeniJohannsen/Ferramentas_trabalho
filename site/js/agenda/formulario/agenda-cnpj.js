// ======================================
// AGENDA - CNPJ DO CLIENTE (FATURAMENTO)
// ======================================
// O CNPJ do cliente para faturar (ou o CPF, de quem não é empresa), junto dos e-mails do
// faturamento: a transportadora vê na Viagens quando o frete é do cliente, para emitir a nota dela
// (viagens-faturamento.js). Ao sair do campo, a máscara (00.000.000/0000-00, ou 000.000.000-00); o
// CNPJ novo, com letras, também vale. O salvar confere os dois dígitos do fim; vazio (ou no tipo sem
// o campo: entre unidades e manutenção terceirizada), e sem ter tido antes, nem vai para o banco.
// Escolhido o cliente, vem o do último agendamento dele que tem (agenda-clientes.js); anexada a NF
// de remessa no 📷, vem o dela (agenda-nf-cnpj.js).
//
// As contas e a máscara são do cnpj.js (e do cpf.js). Carregar depois de agendamento-comum.js.


// o tipo tem o campo do CNPJ (entre unidades não tem cliente; a manutenção terceirizada, sem proposta)
function temCampoCnpj(tipo){

    return tipo !== TIPO_TRANSFERENCIA_UNIDADES && !TIPOS_SEM_PROPOSTA.includes(tipo);
}


// no change do campo (data-mudanca, com data-elemento): a máscara
function formatarCampoCnpj(campo){

    const formatado = formatarCnpjOuCpf(campo.value);

    if(formatado !== campo.value) campo.value = formatado;
}


// salvar (agenda-salvar.js): o CNPJ ou o CPF com a máscara. Volta o erro, ou ""
function conferirCnpjFaturamento(dados, anterior){

    // o tipo esconde o campo: não vale
    if(!temCampoCnpj(dados.tipo)) dados.cnpjFaturamento = "";

    const limpo = documentoSemPontuacao(dados.cnpjFaturamento);

    if(!limpo){

        // vazio e sem ter tido antes: nem vai para o banco (salvar funciona antes do SQL da coluna)
        if(anterior?.cnpjFaturamento) dados.cnpjFaturamento = "";

        else delete dados.cnpjFaturamento;

        return "";
    }

    if(!documentoValido(limpo)){

        return "CNPJ do cliente inválido: confira os números (de quem não é empresa, o CPF) ou deixe em branco";
    }

    dados.cnpjFaturamento = formatarCnpjOuCpf(limpo);

    return "";
}


// escolhido o cliente: o CNPJ do último agendamento dele que tem (itens: o mais recente primeiro)
function cnpjDoCliente(itens){

    return (itens || []).map(item => String(item.cnpjFaturamento || "").trim()).find(Boolean) || "";
}
