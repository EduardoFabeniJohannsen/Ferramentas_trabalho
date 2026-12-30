// ======================================
// PROPOSTAS - CONFIGURAÇÕES (toggles e modal)
// ======================================
// Locação complementar (o valor pronto aparece no Resumo da proposta: frete x 2, com o acréscimo
// da bitributação, uma regra comercial do banco), bitributação (o botão também aparece no Calcular
// Desconto com o frete no total), diária, emojis, cidade de saída, linha em branco e modal da
// engrenagem.

// ======================================
// LOCAÇÃO COMPLEMENTAR (toggle)
// ======================================
// Desativado por padrão. Quando ativado, muda o cálculo
// da mensagem "Copiar Proposta Zap" (ver copiarPropostaZap
// em propostas-textos.js) e libera o toggle da bitributação.

let locacaoComplementarAtiva = false;


function alternarLocacaoComplementar(){

    locacaoComplementarAtiva = !locacaoComplementarAtiva;

    atualizarBotaoLocacaoComplementar();

    // muda o frete do Total com seguro (propostas-desconto-total-seguro.js)
    recalcularDescontos();

    salvarCache();
}


function atualizarBotaoLocacaoComplementar(){

    const botao = $("btnLocacaoComplementar");

    if(!botao) return;

    botao.classList.toggle(
        "ativo",
        locacaoComplementarAtiva
    );

    botao.innerText =
        `Locação complementar: ${
            locacaoComplementarAtiva ? "Ativada" : "Desativada"
        }`;

    // o toggle da bitributação só aparece com a locação complementar
    atualizarBotaoBitributacao();
}


// ======================================
// BITRIBUTAÇÃO (toggle)
// ======================================
// Só aparece com a locação complementar ativada. Ativada por
// padrão (frete x 2, com o acréscimo da regra comercial
// ACRESCIMO_BITRIBUTACAO). Desativada, a locação complementar
// fica sem o acréscimo (frete x 2), e os rótulos da
// "Copiar Proposta Zap" saem sem o "(+N%)".

let bitributacaoAtiva = true;


function alternarBitributacao(){

    bitributacaoAtiva = !bitributacaoAtiva;

    atualizarBotaoBitributacao();

    // muda o frete do Total com seguro (propostas-desconto-total-seguro.js)
    recalcularDescontos();

    salvarCache();
}


function atualizarBotaoBitributacao(){

    const bloco = $("blocoBitributacao");

    if(bloco){

        bloco.style.display =
            locacaoComplementarAtiva ? "" : "none";
    }

    // o mesmo botão aparece nas Configurações e no Calcular Desconto
    [$("btnBitributacao"), $("btnBitributacaoDesconto")].forEach(botao => {

        if(!botao) return;

        botao.classList.toggle(
            "ativo",
            bitributacaoAtiva
        );

        // o % vem do banco (sem as regras, o botão fica sem ele)
        const acrescimo = textoRegraComercial("ACRESCIMO_BITRIBUTACAO");

        botao.innerText =
            `Bitributação${acrescimo ? ` (+${acrescimo})` : ""}: ${
                bitributacaoAtiva ? "Ativada" : "Desativada"
            }`;
    });

    // o botão do Calcular Desconto só aparece com a locação complementar
    atualizarBotaoFreteNoTotal();
}


// ======================================
// VALOR DA LOCAÇÃO COMPLEMENTAR
// ======================================
// Com a locação complementar ativada, o valor pronto pra lançar no sistema
// (aparece no Resumo da proposta, propostas-resumo.js): frete (cada perna)
// x 2 (x 1 com a entrega ou a retirada bonificada; com as duas não tem),
// com o acréscimo da bitributação se ela estiver ativada. Sem as regras
// comerciais do banco, não tem valor (null).

function valorLocacaoComplementar(){

    const frete = brToNumber($("valorFrete")?.value);

    if(!locacaoComplementarAtiva || fretesCobrados() === 0 || !Number.isFinite(frete) || frete <= 0 || !regrasComerciaisCarregadas()){

        return null;
    }

    const idaVolta = frete * fretesCobrados();

    return {
        frete: frete,
        idaVolta: idaVolta,
        total: idaVolta * (bitributacaoAtiva ? 1 + regraComercial("ACRESCIMO_BITRIBUTACAO") : 1)
    };
}



// ======================================
// VALOR DA DIÁRIA (toggle)
// ======================================
// Desativado por padrão. Quando ativado, mostra a diária
// (valor da locação ÷ dias do período) ao lado do valor
// da locação na mensagem "Copiar Proposta Zap".

let valorDiariaAtivo = false;


function alternarValorDiaria(){

    valorDiariaAtivo = !valorDiariaAtivo;

    atualizarBotaoValorDiaria();

    salvarCache();
}


function atualizarBotaoValorDiaria(){

    const botao = $("btnValorDiaria");

    if(!botao) return;

    botao.classList.toggle(
        "ativo",
        valorDiariaAtivo
    );

    botao.innerText =
        `Valor da diária: ${
            valorDiariaAtivo ? "Ativada" : "Desativada"
        }`;
}


// ======================================
// EMOJIS (toggle)
// ======================================
// Ativado por padrão (mensagem original). Desativado,
// a mensagem "Copiar Proposta Zap" sai sem emojis
// (mantém só 🟡 e 🚚).

let emojisAtivo = true;


function alternarEmojis(){

    emojisAtivo = !emojisAtivo;

    atualizarBotaoEmojis();

    salvarCache();
}


function atualizarBotaoEmojis(){

    const botao = $("btnEmojis");

    if(!botao) return;

    botao.classList.toggle(
        "ativo",
        emojisAtivo
    );

    botao.innerText =
        `Emojis: ${
            emojisAtivo ? "Ativado" : "Desativado"
        }`;
}


// ======================================
// CIDADE DE SAÍDA (toggle)
// ======================================
// Itajaí é o padrão (nada muda). Joinville troca a cidade de
// saída do frete nas mensagens "Copiar Proposta Zap" e "Frete
// ZOHO" (ver obterCidadeSaida em helpers.js).
// Valores: "ITAJAI" ou "JOINVILLE".

let cidadeSaidaAtual = "ITAJAI";


function alternarCidadeSaida(){

    cidadeSaidaAtual =
        cidadeSaidaAtual === "ITAJAI"
            ? "JOINVILLE"
            : "ITAJAI";

    atualizarBotaoCidadeSaida();

    salvarCache();
}


function atualizarBotaoCidadeSaida(){

    const botao = $("btnCidadeSaida");

    if(!botao) return;

    // verde = fora do padrão (Joinville)
    botao.classList.toggle(
        "ativo",
        cidadeSaidaAtual === "JOINVILLE"
    );

    botao.innerText =
        `Cidade de saída: ${
            cidadeSaidaAtual === "JOINVILLE" ? "Joinville" : "Itajaí"
        }`;
}


// ======================================
// LINHA EM BRANCO ANTES DO PAGAMENTO (toggle)
// ======================================
// Desativado por padrão (nada muda). Ativado, a mensagem
// "Copiar Proposta Zap" deixa uma linha em branco entre
// "Cortesia" e "Forma de pagamento".

let separarPagamentoAtivo = false;


function alternarSepararPagamento(){

    separarPagamentoAtivo = !separarPagamentoAtivo;

    atualizarBotaoSepararPagamento();

    salvarCache();
}


function atualizarBotaoSepararPagamento(){

    const botao = $("btnSepararPagamento");

    if(!botao) return;

    botao.classList.toggle(
        "ativo",
        separarPagamentoAtivo
    );

    botao.innerText =
        `Linha em branco antes do pagamento: ${
            separarPagamentoAtivo ? "Ativada" : "Desativada"
        }`;
}


// ======================================
// MODAL DE CONFIGURAÇÕES (engrenagem)
// ======================================
// Abre/fecha o modal que guarda os toggles
// (locação complementar, bitributação, valor da diária, emojis,
// cidade de saída, linha em branco antes do pagamento).

function abrirConfiguracoes(){

    const modal = $("modalConfig");

    // cliente novo: o prazo segue o período, que pode ter mudado (propostas-pagamento.js)
    atualizarCampoPrazo();

    if(modal) modal.classList.add("aberto");
}


function fecharConfiguracoes(){

    const modal = $("modalConfig");

    if(modal) modal.classList.remove("aberto");
}


document.addEventListener("keydown", (evento) => {

    if(evento.key === "Escape"){
        fecharConfiguracoes();
    }
});
