// ======================================
// CPF
// ======================================
// A máscara do CPF (000.000.000-00, os pontos e o traço entram sozinhos enquanto digita) e a
// conferência dos dois dígitos do fim. Nas Transportadoras (o motorista cadastrado), na Minhas
// entregas (quem recebeu, no ✍️ Assinar na tela) e na Agenda e na Viagens (o cliente que não é
// empresa, no CNPJ do faturamento: cnpj.js).


// "12345678909" (ou já com pontos) -> "123.456.789-09"; o que passa de 11 números sai
function formatarCPF(texto){

    return String(texto || "")
        .replace(/\D/g, "")
        .slice(0, 11)
        .replace(/^(\d{3})(\d)/, "$1.$2")
        .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
        .replace(/\.(\d{3})(\d)/, ".$1-$2");
}


// os 11 números e os dois dígitos do fim certos (todos iguais, como 111.111.111-11, não vale)
function cpfValido(texto){

    const digitos = String(texto || "").replace(/\D/g, "");

    if(digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;

    for(let posicao = 9; posicao < 11; posicao++){

        let soma = 0;

        for(let i = 0; i < posicao; i++){

            soma += Number(digitos[i]) * (posicao + 1 - i);
        }

        if(((soma * 10) % 11) % 10 !== Number(digitos[posicao])) return false;
    }

    return true;
}


// no input do campo: a máscara enquanto digita
function mascararCampoCpf(evento){

    const campo = evento.target;

    const formatado = formatarCPF(campo.value);

    if(campo.value !== formatado) campo.value = formatado;
}
