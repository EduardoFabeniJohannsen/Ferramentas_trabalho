// ======================================
// AGENDA - FRETE FRUSTRADO REGISTRADO PELO MOTORISTA
// ======================================
// O motorista registra na Minhas entregas que não deu para fazer o serviço: a foto no local e o motivo (colunas `frustrado_motivo` e `frustrado_em`, só ele grava, pela função `registrar_frete_frustrado`). Aqui a agenda mostra isso: a etiqueta 🚫 Frustrado embaixo do tipo na linha (o motivo no passar do mouse) e, no formulário, o aviso com quem, quando, o motivo e o que fazer: mudar o tipo para Frete frustrado, ajustar o frete (ida e volta) e remarcar com o 📆 Duplicar.
//
// O registro do motorista não muda o tipo, o status nem os valores: quem converte é o escritório.
// Depois de virar Frete frustrado (ou concluído ou cancelado) a etiqueta some; o aviso do
// formulário fica, só com o motivo. As colunas não estão no CAMPOS_BANCO: o formulário nunca as
// grava (o `doBanco` só as lê).


// o motorista registrou frete frustrado neste agendamento?
function frustradoPeloMotorista(item){

    return !!String((item && item.frustradoMotivo) || "").trim();
}


// registrado e o escritório ainda não converteu (nem fechou)
function frustradoPendente(item){

    return frustradoPeloMotorista(item)
        && item.tipo !== TIPO_FRETE_FRUSTRADO
        && item.status !== STATUS_CONCLUIDO
        && item.status !== "Cancelado";
}


// a etiqueta embaixo do tipo na linha (null se não tem nada pendente)
function etiquetaFrustradoMotorista(item){

    if(!frustradoPendente(item)) return null;

    const etiqueta = criar("span", "tag tag-frustrado-motorista", "🚫 Frustrado");

    etiqueta.title = `O motorista registrou frete frustrado: ${String(item.frustradoMotivo).trim()}`;

    return etiqueta;
}


// "pelo motorista Fulano em 28/12/2026 14:32"
function quemRegistrouFrustrado(item){

    const motorista = String(item.motorista || "").trim();

    const quando = item.frustradoEm ? dataHoraBR(item.frustradoEm) : "";

    return [
        motorista ? `pelo motorista ${motorista}` : "pelo motorista",
        quando ? `em ${quando}` : ""
    ].filter(Boolean).join(" ");
}


// o aviso no topo do formulário (item null ou sem registro: esconde)
function atualizarAvisoFrustrado(item){

    const caixa = $("avisoFrustradoAgenda");

    if(!caixa) return;

    caixa.replaceChildren();

    caixa.hidden = !frustradoPeloMotorista(item);

    if(caixa.hidden) return;

    caixa.appendChild(criar("p", "titulo-aviso-frustrado", `🚫 Frete frustrado registrado ${quemRegistrouFrustrado(item)}`));

    caixa.appendChild(criar("p", "motivo-aviso-frustrado", `Motivo: ${String(item.frustradoMotivo).trim()}`));

    if(!frustradoPendente(item)) return;

    caixa.appendChild(criar(
        "p",
        "passos-aviso-frustrado",
        "Para cobrar: mude o tipo para Frete frustrado e ajuste o frete (ida e volta). Para fazer de novo, remarque com o 📆 Duplicar. A foto no local está no 📷 da linha."
    ));
}
