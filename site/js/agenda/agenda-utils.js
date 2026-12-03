// ======================================
// AGENDA - UTILITÁRIOS
// ======================================
// tituloDoDia() e partesFrete() (frete dividido: o cliente paga o frete menos a parte por nossa
// conta). A cor de cada dia (corDoDia) fica em `agendamento-comum.js`.
//
// tituloDoDia() e partesFrete() (frete dividido entre o cliente e nossa conta). rotuloTipo(), corDoDia() e cidadeDoEndereco() ficam em js/agendamento-comum.js (as Análises e a Minhas entregas também usam).

// ======================================
// UTILITÁRIOS
// ======================================

function tituloDoDia(iso){

    const data =
        new Date(iso + "T00:00:00");

    const diaSemana =
        data.toLocaleDateString(
            "pt-BR",
            { weekday: "long" }
        );

    let sufixo = "";

    if(iso === dataISO(0)) sufixo = " — hoje";

    if(iso === dataISO(1)) sufixo = " — amanhã";

    return `${diaSemana}, ${formatarData(data)}${sufixo}`;
}


// Frete dividido ("Frete por conta de: Cliente e nossa conta"): o cliente
// paga o frete menos a parte por nossa conta. { cliente, nossa } em número,
// ou null se o frete não for dividido. Ex: frete 500 e nossa 200 = cliente 300.
function partesFrete(item){

    if(item.freteConta !== "dividido") return null;

    const frete = brToNumber(item.frete);

    const nossa = brToNumber(item.freteNossa);

    return { cliente: frete - nossa, nossa };
}


// a parte por nossa conta precisa ser maior que zero e menor que o frete
function freteDivididoValido(partes){

    return !!partes && partes.nossa > 0 && partes.cliente > 0;
}
