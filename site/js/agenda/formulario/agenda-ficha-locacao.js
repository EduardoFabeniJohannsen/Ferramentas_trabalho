// ======================================
// AGENDA - FICHA DE LOCAÇÃO E CONTRATO BID
// ======================================
// Ficha de locação de todo agendamento (campo do formulário e coluna Ficha da expedição): o número
// da ficha, ou AGUARDANDO CSC enquanto o contrato não migrou para o sistema (⏳ em amarelo na
// tabela). Ao lado, a caixa 📑 Contrato BID (menos na transferência entre unidades, que não tem
// contrato): no contrato BID, a referência da mensagem do Zap leva a ficha no lugar da proposta
// (referenciaZap, agenda-zap.js); sem o número, vai a proposta e o 📋 avisa. Nos outros, o Zap vai
// com a proposta, como sempre. A pesquisa 🔍 acha o número, "aguardando csc" e "bid". O número da
// ficha é o número do contrato nos emails do ✉️ (renovação, confirmações e agendamentos da coleta e da troca).
// Coleta com mais de um contrato: cada um pode ter a sua ficha (agenda-contratos.js); a coluna e a
// pesquisa mostram e acham todas, e o Zap do BID leva a de cada contrato.
//
// Colunas ficha_locacao e contrato_bid (SQL fora do repositório). Sem o SQL, salvar continua
// funcionando enquanto a ficha fica vazia e o BID desmarcado: o que fica vazio, e não tinha antes,
// nem vai para o banco (conferirFichaLocacao, o naoVai de conferirFreteTroca). Preenchido, o erro
// de salvar diz que falta a coluna.

// o que fica na coluna ficha_locacao quando o contrato ainda não migrou
const FICHA_AGUARDANDO_CSC = "AGUARDANDO CSC";


// "aguardando o csc" ou "não migrado" -> AGUARDANDO CSC; "Ficha nº 4521" -> 4521
function fichaLocacaoNormalizada(texto){

    const limpo =
        String(texto || "").trim().replace(/\s+/g, " ");

    if(!limpo) return "";

    if(/aguard|csc|migr/i.test(limpo)) return FICHA_AGUARDANDO_CSC;

    return limpo.replace(/^ficha(\s+de\s+loca[cç][aã]o)?\s*(n[º°.]\s*|n[úu]mero\s*)?:?\s*/i, "") || limpo;
}


// o número da ficha ("" = sem ficha ou aguardando o CSC). É o número do
// contrato nos emails do ✉️ (sem ele, sai o marcador NÚMEROCONTRATO)
function numeroFichaLocacao(item){

    const ficha = fichaLocacaoNormalizada(item?.fichaLocacao);

    return ficha === FICHA_AGUARDANDO_CSC ? "" : ficha;
}


// a ficha que vai na referência do Zap: só no contrato BID e com o número
// ("" = vai a proposta, como sempre)
function fichaDaReferencia(item){

    return item?.contratoBid ? numeroFichaLocacao(item) : "";
}


// o contrato ainda não migrou (aguardando o CSC)
function fichaAguardandoCsc(item){

    return fichaLocacaoNormalizada(item?.fichaLocacao) === FICHA_AGUARDANDO_CSC;
}


// o 📋 Copiar agendamento avisa quando o contrato BID foi sem a ficha
// ("" = foi com ela, ou não é BID)
function avisoFichaZap(item){

    if(!item?.contratoBid || fichaDaReferencia(item)) return "";

    return fichaAguardandoCsc(item)
        ? " (contrato BID sem a ficha: aguardando o CSC)"
        : " (contrato BID sem a ficha: falta o número)";
}


// ======================================
// TABELA E PESQUISA
// ======================================

// as fichas de todos os contratos (na coleta com mais de um, a de cada um),
// sem repetir; "" não entra
function fichasDoAgendamento(item){

    if(!item) return [];

    const fichas =
        contratosDoAgendamento(item).map(contrato => fichaLocacaoNormalizada(contrato.ficha));

    return [...new Set(fichas.filter(Boolean))];
}


// o que a coluna Ficha mostra em texto (a ordem dela usa): o número ou
// "Aguardando CSC", com " · BID" no contrato BID. Sem nada: vazio
function textoFichaLocacao(item){

    const texto =
        fichasDoAgendamento(item)
            .map(ficha => ficha === FICHA_AGUARDANDO_CSC ? "Aguardando CSC" : ficha)
            .join(" + ");

    if(!item?.contratoBid) return texto;

    return texto ? `${texto} · BID` : "BID, sem ficha";
}


// a célula da coluna Ficha: o número ou ⏳ Aguardando CSC (amarelo) de cada
// contrato, com + entre eles, e a etiqueta BID no contrato BID (null = vazia:
// some no cartão do celular)
function conteudoCelulaFicha(item){

    const fichas = fichasDoAgendamento(item);

    if(!fichas.length && !item?.contratoBid) return null;

    const caixa = criar("span", "ficha-celula");

    fichas.forEach((ficha, indice) => {

        if(indice) caixa.appendChild(criar("span", "ficha-mais", "+"));

        caixa.appendChild(
            ficha === FICHA_AGUARDANDO_CSC
                ? criar("span", "tag ficha-aguardando", "⏳ Aguardando CSC")
                : criar("span", "", ficha)
        );
    });

    if(item?.contratoBid){

        caixa.appendChild(criar("span", "ficha-bid", fichas.length ? "BID" : "BID, sem ficha"));
    }

    return caixa;
}


// o que a pesquisa 🔍 acha: o número da ficha, "aguardando csc" e "bid"
function textoBuscaFicha(item){

    return [
        item?.contratoBid ? "bid" : "",
        ...fichasDoAgendamento(item)
    ]
        .filter(Boolean)
        .join(" ");
}


// ======================================
// FORMULÁRIO
// ======================================

// embaixo da ficha, no contrato BID: o que vai no Zap (nos outros vai a
// proposta, sem aviso). Sem proposta (manutenção terceirizada) a ficha e o BID somem
function atualizarCamposFicha(){

    const tipo = $("agTipo").value;

    const bid =
        $("agContratoBid").checked && tipo !== TIPO_TRANSFERENCIA_UNIDADES && !TIPOS_SEM_PROPOSTA.includes(tipo);

    const dica = $("dicaFichaLocacao");

    dica.hidden = !bid;

    if(!bid) return;

    const ficha = fichaLocacaoNormalizada($("agFichaLocacao").value);

    dica.innerText =
        ficha && ficha !== FICHA_AGUARDANDO_CSC
            ? `Contrato BID: o Zap vai com "Ficha: ${ficha}" no lugar da proposta.`
            : ficha
                ? "⏳ Contrato BID ainda não migrado: o Zap vai com a proposta até ter o número da ficha."
                : "Contrato BID: o número da ficha vai no Zap, no lugar da proposta.";
}


// salvar: a ficha vale em todo agendamento; o BID não vale na transferência
// entre unidades (não tem contrato). Vazio, e sem ter tido antes, nem vai para
// o banco: salvar funciona antes do SQL das colunas
function conferirFichaLocacao(dados, anterior){

    const naoVai = (campo, vazio) => {

        if(anterior?.[campo]) dados[campo] = vazio;

        else delete dados[campo];
    };

    if(dados.tipo === TIPO_TRANSFERENCIA_UNIDADES) dados.contratoBid = false;

    dados.fichaLocacao = fichaLocacaoNormalizada(dados.fichaLocacao);

    if(!dados.contratoBid) naoVai("contratoBid", false);

    if(!dados.fichaLocacao) naoVai("fichaLocacao", "");
}


// chamado por agenda-init.js
function ligarFichaLocacao(){

    $("agContratoBid").addEventListener("change", atualizarCamposFicha);

    $("agFichaLocacao").addEventListener("input", atualizarCamposFicha);

    $("agTipo").addEventListener("change", atualizarCamposFicha);
}
