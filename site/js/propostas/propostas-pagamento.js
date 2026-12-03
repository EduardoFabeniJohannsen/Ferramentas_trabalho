// ======================================
// PROPOSTAS - FORMA DE PAGAMENTO
// ======================================
// Boleto, depósito ou cliente novo e o prazo em dias (⚙️ Configurações) na mensagem da Proposta
// Zap; sem escolher, sai o texto padrão. Cliente novo (regra do financeiro) sai como Boleto, com o
// prazo pelo tamanho da locação: até 7 dias = 6, até 15 = 14, até 21 = 20, até 30 ou mais = 28.
// Cliente novo é o padrão: aparelho novo já começa nele e a escolha salva antes da v16.52.0 passa
// para ele uma vez (marca `pagamentoClienteNovoPadrao` no propostaCache); depois vale a escolha de
// cada um. Botão "Mediante aprovação cadastral" (ativado por padrão): desativado, para cliente já
// cadastrado, a forma de pagamento sai sem esse trecho (o texto padrão vira "28 dias."); fica salvo
// com a proposta, o Limpar tudo ativa de novo e o registro guarda `aprovacaoCadastral` (tag "Sem
// aprovação cadastral" nas Propostas Zap).

const PRAZO_PAGAMENTO_PADRAO = "28";


// ======================================
// CLIENTE NOVO (regra do financeiro)
// ======================================
// Prazo menor para dar mais giro ao caixa: o prazo vem do tamanho da locação
// (total de dias, com os Períodos: 28 + 3 = 84). Para o cliente sai como
// Boleto, igual ao de sempre, só que com esse prazo. Quem já tem prazo
// combinado (indústrias, clientes com fluxo de locação) continua no Boleto
// ou Depósito com o prazo digitado.

const FORMA_CLIENTE_NOVO = "Cliente novo";

// locação de até N dias -> prazo de pagamento em dias
const PRAZOS_CLIENTE_NOVO = [
    { ate: 7, prazo: "6" },
    { ate: 15, prazo: "14" },
    { ate: 21, prazo: "20" },
    { ate: 30, prazo: "28" }
];

// acima de 30 dias (60 dias, 3 períodos de 28...)
const PRAZO_CLIENTE_NOVO_ACIMA = "28";


// o prazo da regra para o período da proposta ("" sem período)
function prazoClienteNovo(){

    const dias = obterPeriodoProposta().diasTotal;

    if(!Number.isFinite(dias) || dias <= 0) return "";

    const faixa = PRAZOS_CLIENTE_NOVO.find(item => dias <= item.ate);

    return faixa ? faixa.prazo : PRAZO_CLIENTE_NOVO_ACIMA;
}


// embaixo da forma de pagamento: o prazo que a regra deu
function atualizarDicaClienteNovo(){

    const dica = $("dicaClienteNovo");

    if(!dica) return;

    const clienteNovo =
        $("formaPagamento").value === FORMA_CLIENTE_NOVO;

    dica.style.display = clienteNovo ? "" : "none";

    if(!clienteNovo) return;

    const prazo = prazoClienteNovo();

    const regra =
        "Até 7 dias de locação: 6 dias; até 15: 14; até 21: 20; até 30 ou mais: 28.";

    dica.innerText =
        prazo
            ? `Prazo de ${prazo} dias (locação de ${obterPeriodoProposta().diasTotal} dias). Na mensagem sai como Boleto. ${regra}`
            : `Informe o período da proposta para calcular o prazo. ${regra}`;
}


// ======================================
// FORMA E PRAZO
// ======================================

// o prazo só aparece depois de escolher a forma (no cliente novo é da regra)
function atualizarCampoPrazo(){

    const forma = $("formaPagamento").value;

    $("prazoPagamento").style.display =
        forma && forma !== FORMA_CLIENTE_NOVO ? "" : "none";

    atualizarDicaClienteNovo();
}


function trocarFormaPagamento(){

    const forma = $("formaPagamento").value;

    // cliente novo não mexe no prazo digitado (fica para quando voltar ao boleto)
    if(forma && forma !== FORMA_CLIENTE_NOVO && !$("prazoPagamento").value.trim()){

        $("prazoPagamento").value = PRAZO_PAGAMENTO_PADRAO;
    }

    atualizarCampoPrazo();

    // o modal fica fora dos cards que salvam sozinhos ao digitar
    salvarCache();
}


// "28", "28/56" ou "28 e 56" -> "28" ou "28/56"; cliente novo: o da regra
function prazoPagamentoTexto(){

    if($("formaPagamento").value === FORMA_CLIENTE_NOVO){

        return prazoClienteNovo();
    }

    return ($("prazoPagamento").value.match(/\d+/g) || []).join("/");
}


function textoFormaPagamento(){

    const forma = $("formaPagamento").value;

    if(!forma){

        // sem a aprovação, o texto padrão com emojis ficaria vazio: diz o prazo
        if(!aprovacaoCadastralAtiva) return "28 dias.";

        return emojisAtivo
            ? "Mediante aprovação cadastral."
            : "28 dias, mediante aprovação cadastral.";
    }

    // cliente novo: para o cliente é um boleto como outro qualquer
    const nome =
        forma === FORMA_CLIENTE_NOVO ? "Boleto" : forma;

    const prazo = prazoPagamentoTexto();

    return (
        `${nome} com emissão no dia seguinte à entrega do equipamento` +
        (aprovacaoCadastralAtiva ? ", mediante aprovação cadastral" : "") +
        (prazo ? `, prazo de ${prazo} dias.` : ".")
    );
}


// ======================================
// APROVAÇÃO CADASTRAL (toggle)
// ======================================
// Ativada por padrão. Cliente que já tem cadastro aprovado não precisa de
// nova aprovação: desativada, a forma de pagamento sai sem o "mediante
// aprovação cadastral". Vale por cliente: fica salva com a proposta e o
// Limpar tudo ativa de novo (o próximo cliente pode ser novo).

let aprovacaoCadastralAtiva = true;


function alternarAprovacaoCadastral(){

    aprovacaoCadastralAtiva = !aprovacaoCadastralAtiva;

    atualizarBotaoAprovacaoCadastral();

    // o modal fica fora dos cards que salvam sozinhos ao digitar
    salvarCache();
}


function atualizarBotaoAprovacaoCadastral(){

    const botao = $("btnAprovacaoCadastral");

    if(!botao) return;

    botao.classList.toggle("ativo", aprovacaoCadastralAtiva);

    botao.innerText =
        `Mediante aprovação cadastral: ${aprovacaoCadastralAtiva ? "Ativado" : "Desativado"}`;
}
