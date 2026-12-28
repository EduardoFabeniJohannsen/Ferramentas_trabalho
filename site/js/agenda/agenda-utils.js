// ======================================
// AGENDA - UTILITÁRIOS
// ======================================
// tituloDoDia() e partesFrete() (frete dividido: o cliente paga o frete menos a parte por nossa
// conta), e posicionarJuntoAoBotao() (o menu que abre de um botão da linha: o ✉️ e o ☰). A cor de
// cada dia (corDoDia) fica em `agendamento-comum.js`.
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


// o menu que abre de um botão (position: fixed): embaixo dele, alinhado pela
// direita; sem espaço embaixo, em cima; sem espaço nos dois, ao lado (à
// esquerda, ou à direita), sem cobrir o botão. Nunca sai da tela.
function posicionarJuntoAoBotao(menu, botao){

    const caixa = botao.getBoundingClientRect();

    const margem = 8;

    const largura = menu.offsetWidth;

    const altura = menu.offsetHeight;

    const embaixo = caixa.bottom + 4 + altura <= window.innerHeight - margem;

    const emCima = caixa.top - 4 - altura >= margem;

    let esquerda = Math.min(caixa.right - largura, window.innerWidth - largura - margem);

    let topo = embaixo ? caixa.bottom + 4 : caixa.top - 4 - altura;

    if(!embaixo && !emCima){

        esquerda =
            caixa.left - 4 - largura >= margem
                ? caixa.left - 4 - largura
                : Math.min(caixa.right + 4, window.innerWidth - largura - margem);

        topo = Math.min(caixa.top, window.innerHeight - altura - margem);
    }

    menu.style.left = `${Math.max(margem, esquerda)}px`;

    menu.style.top = `${Math.max(margem, topo)}px`;
}
