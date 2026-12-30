// ======================================
// CNPJ
// ======================================
// A conferência e a máscara do CNPJ (o só de números e o novo, com letras) e do CPF de quem não é
// empresa: o CNPJ do cliente para faturar, que o escritório põe no formulário da agenda
// (agenda-cnpj.js) e que se lê da NF de remessa anexada (nf-cnpj.js). Na Agenda e na Viagens.
//
// O dígito do CNPJ com letras é a conta da Receita: cada caractere vale o código dele menos 48 (de
// 0 a 9 valem 0 a 9; A vale 17, B vale 18...), com os mesmos pesos do CNPJ só de números. A chave de
// acesso da NF usa a mesma conta (digitoModulo11). O CPF usa o cpf.js (carregar antes).


// só as letras e os números, em maiúsculas ("12.abc.345/01de-35" -> "12ABC34501DE35")
function documentoSemPontuacao(texto){

    return String(texto || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}


// o dígito da conta de 11 da Receita: cada caractere vezes os pesos de 2 a 9, da direita para a
// esquerda (e de novo); resto 0 ou 1 dá 0. O do CNPJ e o da chave de acesso da NF
function digitoModulo11(texto){

    let soma = 0;

    for(let i = 0; i < texto.length; i++) soma += (texto.charCodeAt(i) - 48) * (2 + (texto.length - 1 - i) % 8);

    const resto = soma % 11;

    return resto < 2 ? 0 : 11 - resto;
}


// 12 letras ou números e os 2 dígitos do fim certos (todos iguais, como 00.000.000/0000-00, não vale)
function cnpjValido(texto){

    const cnpj = documentoSemPontuacao(texto);

    if(!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;

    return digitoModulo11(cnpj.slice(0, 12)) === Number(cnpj[12]) && digitoModulo11(cnpj.slice(0, 13)) === Number(cnpj[13]);
}


// o CNPJ, ou o CPF (11 números), com os dígitos do fim certos
function documentoValido(texto){

    const limpo = documentoSemPontuacao(texto);

    return limpo.length === 11 ? cpfValido(limpo) : cnpjValido(limpo);
}


// "11222333000181" -> "11.222.333/0001-81"; 11 números: o CPF (000.000.000-00). Outro tamanho fica
// como veio (o salvar avisa)
function formatarCnpjOuCpf(texto){

    const limpo = documentoSemPontuacao(texto);

    if(/^\d{11}$/.test(limpo)) return formatarCPF(limpo);

    if(limpo.length !== 14) return String(texto || "").trim();

    return `${limpo.slice(0, 2)}.${limpo.slice(2, 5)}.${limpo.slice(5, 8)}/${limpo.slice(8, 12)}-${limpo.slice(12)}`;
}
