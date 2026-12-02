// ======================================
// PROPOSTAS - CONTAR OS DIAS (botão 📅 do Período)
// ======================================
// "Do dia 14 até o dia 22": conta os dias entre as duas datas, contando as duas (o dia da entrega é o 1º, como na renovação da agenda), e preenche o Período. Aceita só o dia (14: o próximo dia 14, a partir de hoje; o final, a partir do inicial), dia/mês (14/12) ou a data inteira (14/12/2026). Dias que não existem na tabela (9) sugerem o próximo período dela (10); acima de 30, o próximo múltiplo de 30. Carregar depois de propostas-valor-tabela.js (DIAS_VALIDOS_PROPOSTA).

const DIAS_SEMANA_CONTAR = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const UM_DIA_MS = 24 * 60 * 60 * 1000;


// Date ao meio-dia (a conta de dias não pula por horário de verão/fuso)
function diaContar(ano, mes, dia){

    const data = new Date(ano, mes, dia, 12);

    // 31/02 vira 03/03 no Date: não existe
    return data.getMonth() === ((mes % 12) + 12) % 12 && data.getDate() === dia ? data : null;
}


// "14", "14/12", "14/12/2026" (ou 26; com - ou .) -> Date, a partir de
// "referencia" quando falta o mês ou o ano; null = não é uma data
function dataContarDias(texto, referencia){

    const partes =
        String(texto || "").trim().match(/^(\d{1,2})(?:[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?)?$/);

    if(!partes) return null;

    const dia = Number(partes[1]);

    if(partes[3]){

        const ano = Number(partes[3]) + (partes[3].length === 2 ? 2000 : 0);

        return diaContar(ano, Number(partes[2]) - 1, dia);
    }

    const inicio =
        new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate(), 12);

    // só dia/mês: esse dia/mês neste ano, ou no próximo se já passou
    if(partes[2]){

        const mes = Number(partes[2]) - 1;

        if(mes < 0 || mes > 11) return null;

        const desteAno = diaContar(inicio.getFullYear(), mes, dia);

        if(desteAno && desteAno >= inicio) return desteAno;

        return diaContar(inicio.getFullYear() + 1, mes, dia);
    }

    // só o dia: o próximo dia com esse número (pula mês sem dia 31)
    if(dia < 1 || dia > 31) return null;

    for(let meses = 0; meses < 13; meses++){

        const data = diaContar(inicio.getFullYear(), inicio.getMonth() + meses, dia);

        if(data && data >= inicio) return data;
    }

    return null;
}


// o período da tabela que cobre os dias: 9 -> 10; acima de 30, de 30 em 30 (45 -> 60)
function periodoTabelaContarDias(dias){

    if(dias > 30) return Math.ceil(dias / 30) * 30;

    return DIAS_VALIDOS_PROPOSTA
        .map(Number)
        .find(periodo => periodo >= dias);
}


// { de, ate, dias, periodo } ou { erro }; vazio = null
function contarDias(textoDe, textoAte, hoje = new Date()){

    if(!String(textoDe || "").trim() && !String(textoAte || "").trim()) return null;

    const de = dataContarDias(textoDe, hoje);

    if(!de) return { erro: "Dia inicial inválido: use 14, 14/12 ou 14/12/2026" };

    if(!String(textoAte || "").trim()) return { erro: "Falta o dia final" };

    const ate = dataContarDias(textoAte, de);

    if(!ate) return { erro: "Dia final inválido: use 22, 22/12 ou 22/12/2026" };

    if(ate < de) return { erro: "O dia final é antes do inicial" };

    // os dois dias contam: 14 a 22 = 9 dias
    const dias = Math.round((ate - de) / UM_DIA_MS) + 1;

    return { de, ate, dias, periodo: periodoTabelaContarDias(dias) };
}


// "seg 14/12/2026"
function textoDiaContar(data){

    const doisDigitos = (numero) => String(numero).padStart(2, "0");

    return `${DIAS_SEMANA_CONTAR[data.getDay()]} ${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}/${data.getFullYear()}`;
}


// data-entrada dos dois campos
function desenharContarDias(){

    const conta = contarDias($("contarDiasDe").value, $("contarDiasAte").value);

    const resultado = $("contarDiasResultado");

    const usar = $("btnUsarDias");

    resultado.classList.toggle("erro", !!conta?.erro);

    usar.hidden = !conta?.periodo;

    if(!conta){

        resultado.textContent = "";

        return;
    }

    if(conta.erro){

        resultado.textContent = conta.erro;

        return;
    }

    const dias = `${conta.dias} ${conta.dias === 1 ? "dia" : "dias"}`;

    resultado.textContent =
        `${textoDiaContar(conta.de)} a ${textoDiaContar(conta.ate)} = ${dias}` +
        (conta.periodo === conta.dias ? "" : ` · não tem na tabela: o próximo é ${conta.periodo} dias`);

    usar.textContent = `Usar ${conta.periodo} dias`;
}


function alternarContarDias(abrir){

    const caixa = $("contarDias");

    const aberta = typeof abrir === "boolean" ? abrir : caixa.hidden;

    caixa.hidden = !aberta;

    $("btnContarDias").setAttribute("aria-expanded", String(aberta));

    $("btnContarDias").classList.toggle("ativo", aberta);

    if(aberta){

        desenharContarDias();

        $("contarDiasDe").focus();

        $("contarDiasDe").select();
    }
}


// preenche o Período (e Períodos vazio = 1) e fecha
function usarContarDias(){

    const conta = contarDias($("contarDiasDe").value, $("contarDiasAte").value);

    if(!conta?.periodo) return;

    $("periodo").value = String(conta.periodo);

    $("periodos").value = "";

    // os mesmos avisos de quem digita: textos, fretes e o cache
    ["periodo", "periodos"].forEach(id => $(id).dispatchEvent(new Event("input", { bubbles: true })));

    alternarContarDias(false);

    mostrarToast(`Período: ${conta.periodo} dias`);
}


// Enter usa; Esc fecha
$("contarDias")?.addEventListener("keydown", (evento) => {

    if(evento.key === "Enter"){

        evento.preventDefault();

        usarContarDias();
    }

    if(evento.key === "Escape") alternarContarDias(false);
});
