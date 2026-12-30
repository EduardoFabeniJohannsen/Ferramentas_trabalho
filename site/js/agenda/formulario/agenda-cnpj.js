// ======================================
// AGENDA - CNPJ DO CLIENTE (FATURAMENTO)
// ======================================
// O CNPJ do cliente para faturar (ou o CPF, de quem não é empresa), junto dos e-mails do
// faturamento: a transportadora vê na Viagens quando o frete é do cliente, para emitir a nota dela
// (viagens-faturamento.js). Ao sair do campo, a máscara (00.000.000/0000-00, ou 000.000.000-00); o
// CNPJ novo, com letras, também vale. O salvar confere os dois dígitos do fim; vazio (ou no tipo sem
// o campo: entre unidades e manutenção terceirizada), e sem ter tido antes, nem vai para o banco.
// Escolhido o cliente, vem o do último agendamento dele que tem (agenda-clientes.js).
//
// O dígito do CNPJ com letras é a conta da Receita: cada caractere vale o código dele menos 48 (de
// 0 a 9 valem 0 a 9; A vale 17, B vale 18...), com os mesmos pesos do CNPJ só de números. O CPF
// usa o cpf.js. Carregar depois de agendamento-comum.js e do cpf.js.


// só as letras e os números, em maiúsculas ("12.abc.345/01de-35" -> "12ABC34501DE35")
function documentoSemPontuacao(texto){

    return String(texto || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}


// 12 letras ou números e os 2 dígitos do fim certos (todos iguais, como 00.000.000/0000-00, não vale)
function cnpjValido(texto){

    const cnpj = documentoSemPontuacao(texto);

    if(!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;

    const digito = (tamanho) => {

        let soma = 0;

        // os pesos de 2 a 9, da direita para a esquerda, e de novo
        for(let i = 0; i < tamanho; i++) soma += (cnpj.charCodeAt(i) - 48) * (2 + (tamanho - 1 - i) % 8);

        const resto = soma % 11;

        return resto < 2 ? 0 : 11 - resto;
    };

    return digito(12) === Number(cnpj[12]) && digito(13) === Number(cnpj[13]);
}


// "11222333000181" -> "11.222.333/0001-81"; 11 números: o CPF (000.000.000-00). Outro tamanho fica
// como veio (o salvar avisa)
function formatarCnpjOuCpf(texto){

    const limpo = documentoSemPontuacao(texto);

    if(/^\d{11}$/.test(limpo)) return formatarCPF(limpo);

    if(limpo.length !== 14) return String(texto || "").trim();

    return `${limpo.slice(0, 2)}.${limpo.slice(2, 5)}.${limpo.slice(5, 8)}/${limpo.slice(8, 12)}-${limpo.slice(12)}`;
}


// no change do campo (data-mudanca, com data-elemento): a máscara
function formatarCampoCnpj(campo){

    const formatado = formatarCnpjOuCpf(campo.value);

    if(formatado !== campo.value) campo.value = formatado;
}


// salvar (agenda-salvar.js): o CNPJ ou o CPF com a máscara. Volta o erro, ou ""
function conferirCnpjFaturamento(dados, anterior){

    // o tipo esconde o campo: não vale
    if(dados.tipo === TIPO_TRANSFERENCIA_UNIDADES || TIPOS_SEM_PROPOSTA.includes(dados.tipo)) dados.cnpjFaturamento = "";

    const limpo = documentoSemPontuacao(dados.cnpjFaturamento);

    if(!limpo){

        // vazio e sem ter tido antes: nem vai para o banco (salvar funciona antes do SQL da coluna)
        if(anterior?.cnpjFaturamento) dados.cnpjFaturamento = "";

        else delete dados.cnpjFaturamento;

        return "";
    }

    if(!(limpo.length === 11 ? cpfValido(limpo) : cnpjValido(limpo))){

        return "CNPJ do cliente inválido: confira os números (de quem não é empresa, o CPF) ou deixe em branco";
    }

    dados.cnpjFaturamento = formatarCnpjOuCpf(limpo);

    return "";
}


// escolhido o cliente: o CNPJ do último agendamento dele que tem (itens: o mais recente primeiro)
function cnpjDoCliente(itens){

    return (itens || []).map(item => String(item.cnpjFaturamento || "").trim()).find(Boolean) || "";
}
