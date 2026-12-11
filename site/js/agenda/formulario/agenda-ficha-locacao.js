// ======================================
// AGENDA - FICHA DE LOCAÇÃO (CONTRATO BID)
// ======================================
// Contrato BID: a caixa 📑 Contrato BID do formulário (todos os tipos, menos a transferência entre
// unidades, que não tem contrato) mostra a Ficha de locação: o número da ficha, ou AGUARDANDO CSC
// enquanto o contrato não migrou para o sistema. Com o número, a referência da mensagem do Zap leva
// a ficha no lugar da proposta (referenciaZap, agenda-zap.js); sem ele, vai a proposta e o 📋 avisa.
// Na tabela, a coluna Ficha (⏳ Aguardando CSC em amarelo); a pesquisa 🔍 acha "bid", "aguardando
// csc" e o número.
//
// Colunas contrato_bid e ficha_locacao (SQL fora do repositório). Sem o SQL, salvar continua
// funcionando enquanto ninguém marca o Contrato BID: o que fica vazio, e não tinha antes, nem vai
// para o banco (conferirFichaLocacao, o naoVai de conferirFreteTroca). Marcado, o erro de salvar
// diz que falta a coluna.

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


// a ficha que vai na referência do Zap: só do contrato BID e com o número
// ("" = vai a proposta, como sempre)
function fichaDaReferencia(item){

    const ficha =
        item?.contratoBid ? fichaLocacaoNormalizada(item.fichaLocacao) : "";

    return ficha === FICHA_AGUARDANDO_CSC ? "" : ficha;
}


// contrato BID que ainda não migrou (sem a ficha, aguardando o CSC)
function fichaAguardandoCsc(item){

    return !!item?.contratoBid && fichaLocacaoNormalizada(item.fichaLocacao) === FICHA_AGUARDANDO_CSC;
}


// o 📋 Copiar agendamento avisa quando o contrato BID foi sem a ficha ("" = foi com ela)
function avisoFichaZap(item){

    if(!item?.contratoBid || fichaDaReferencia(item)) return "";

    return fichaAguardandoCsc(item)
        ? " (contrato BID sem a ficha: aguardando o CSC)"
        : " (contrato BID sem a ficha: falta o número)";
}


// ======================================
// TABELA E PESQUISA
// ======================================

// o que a coluna Ficha mostra (e a ordem dela usa): o número, "Aguardando CSC"
// ou "BID, sem ficha". Não é BID: vazio
function textoFichaLocacao(item){

    if(!item?.contratoBid) return "";

    if(fichaAguardandoCsc(item)) return "Aguardando CSC";

    return fichaDaReferencia(item) || "BID, sem ficha";
}


// a célula da coluna Ficha (null = vazia: some no cartão do celular)
function conteudoCelulaFicha(item){

    const texto = textoFichaLocacao(item);

    if(!texto) return null;

    if(fichaAguardandoCsc(item)) return criar("span", "tag ficha-aguardando", `⏳ ${texto}`);

    return criar("span", fichaDaReferencia(item) ? "" : "ficha-sem-numero", texto);
}


// o que a pesquisa 🔍 acha: "bid" e o número da ficha (ou "aguardando csc")
function textoBuscaFicha(item){

    return item?.contratoBid
        ? `bid ${fichaLocacaoNormalizada(item.fichaLocacao)}`
        : "";
}


// ======================================
// FORMULÁRIO
// ======================================

// a ficha só aparece no contrato BID; embaixo dela, o que vai no Zap
function atualizarCamposFicha(){

    const bid = $("agContratoBid").checked;

    $("blocoFichaLocacao").style.display = bid ? "" : "none";

    if(!bid) return;

    const ficha = fichaLocacaoNormalizada($("agFichaLocacao").value);

    $("dicaFichaLocacao").innerText =
        ficha === FICHA_AGUARDANDO_CSC
            ? "⏳ Contrato ainda não migrado: o Zap vai sem a ficha (com a proposta) até ter o número."
            : ficha
                ? `O Zap vai com "Ficha: ${ficha}" na referência, no lugar da proposta.`
                : "O número da ficha vai no Zap, no lugar da proposta. Ainda não migrou? Escolha AGUARDANDO CSC.";
}


// salvar: a ficha só vale no contrato BID, e a transferência entre unidades não
// tem contrato. Vazio, e sem ter tido antes, nem vai para o banco: salvar
// funciona antes do SQL das colunas
function conferirFichaLocacao(dados, anterior){

    const naoVai = (campo, vazio) => {

        if(anterior?.[campo]) dados[campo] = vazio;

        else delete dados[campo];
    };

    if(dados.tipo === TIPO_TRANSFERENCIA_UNIDADES) dados.contratoBid = false;

    dados.fichaLocacao =
        dados.contratoBid ? fichaLocacaoNormalizada(dados.fichaLocacao) : "";

    if(!dados.contratoBid) naoVai("contratoBid", false);

    if(!dados.fichaLocacao) naoVai("fichaLocacao", "");
}


// chamado por agenda-init.js
function ligarFichaLocacao(){

    $("agContratoBid").addEventListener("change", () => {

        atualizarCamposFicha();

        if($("agContratoBid").checked) $("agFichaLocacao").focus();
    });

    $("agFichaLocacao").addEventListener("input", atualizarCamposFicha);
}
