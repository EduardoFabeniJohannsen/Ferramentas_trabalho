// ======================================
// PROPOSTAS - FORMA DE PAGAMENTO
// ======================================
// Boleto, depósito ou cliente novo e o prazo em dias (⚙️ Configurações) na mensagem da Proposta
// Zap; sem escolher, sai o texto padrão. Cliente novo (regra do financeiro) sai como Boleto, com o
// prazo pelo tamanho da locação. O prazo padrão e as faixas do cliente novo são regras comerciais
// do banco (regras-comerciais.js). Cliente novo é o padrão: aparelho novo já começa nele e a
// escolha salva antes da v16.52.0 passa para ele uma vez (marca `pagamentoClienteNovoPadrao` no
// propostaCache); depois vale a escolha de cada um. Botão "Mediante aprovação cadastral" (ativado
// por padrão): desativado, para cliente já cadastrado, a forma de pagamento sai sem esse trecho (o
// texto padrão vira só o prazo padrão); fica salvo com a proposta, o Limpar tudo ativa de novo e o
// registro guarda `aprovacaoCadastral` (tag "Sem aprovação cadastral" nas Propostas Zap).


// ======================================
// CLIENTE NOVO (regra do financeiro)
// ======================================
// Prazo menor para dar mais giro ao caixa: o prazo vem do tamanho da locação
// (total de dias, com os Períodos), pelas faixas da regra PRAZOS_CLIENTE_NOVO
// (locação de até "ate" dias -> prazo de "prazo" dias); acima da última
// faixa, a PRAZO_CLIENTE_NOVO_ACIMA. Para o cliente sai como Boleto, igual ao
// de sempre, só que com esse prazo. Quem já tem prazo combinado (indústrias,
// clientes com fluxo de locação) continua no Boleto ou Depósito com o prazo
// digitado.

const FORMA_CLIENTE_NOVO = "Cliente novo";


// o prazo da regra para o período da proposta ("" sem período ou sem as regras)
function prazoClienteNovo(){

    const dias = obterPeriodoProposta().diasTotal;

    if(!Number.isFinite(dias) || dias <= 0 || !regrasComerciaisCarregadas()) return "";

    const faixa = regraComercial("PRAZOS_CLIENTE_NOVO").find(item => dias <= item.ate);

    return String(faixa ? faixa.prazo : regraComercial("PRAZO_CLIENTE_NOVO_ACIMA"));
}


// a regra em texto, das faixas: "Até A dias de locação: P dias; até B: Q; até C ou
// mais: R." ("ou mais" quando acima da última faixa o prazo é o mesmo; se não,
// "; acima disso: S")
function textoRegraClienteNovo(){

    const faixas = regraComercial("PRAZOS_CLIENTE_NOVO");

    const acima = regraComercial("PRAZO_CLIENTE_NOVO_ACIMA");

    const ultima = faixas[faixas.length - 1];

    const partes = faixas.map((faixa, posicao) => {

        const ouMais = faixa === ultima && faixa.prazo === acima ? " ou mais" : "";

        return posicao === 0
            ? `Até ${faixa.ate} dias de locação${ouMais}: ${faixa.prazo} dias`
            : `até ${faixa.ate}${ouMais}: ${faixa.prazo}`;
    });

    if(ultima.prazo !== acima) partes.push(`acima disso: ${acima}`);

    return `${partes.join("; ")}.`;
}


// embaixo da forma de pagamento: o prazo que a regra deu
function atualizarDicaClienteNovo(){

    const dica = $("dicaClienteNovo");

    if(!dica) return;

    const clienteNovo =
        $("formaPagamento").value === FORMA_CLIENTE_NOVO;

    dica.style.display = clienteNovo ? "" : "none";

    if(!clienteNovo) return;

    if(!regrasComerciaisCarregadas()){

        dica.innerText = avisoSemRegrasComerciais();

        return;
    }

    const prazo = prazoClienteNovo();

    const regra = textoRegraClienteNovo();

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

    // cliente novo não mexe no prazo digitado (fica para quando voltar ao boleto);
    // sem as regras, o prazo fica para digitar
    if(forma && forma !== FORMA_CLIENTE_NOVO && !$("prazoPagamento").value.trim() && regrasComerciaisCarregadas()){

        $("prazoPagamento").value = String(regraComercial("PRAZO_PAGAMENTO_PADRAO"));
    }

    atualizarCampoPrazo();

    // o modal fica fora dos cards que salvam sozinhos ao digitar
    salvarCache();
}


// "30", "30/60" ou "30 e 60" -> "30" ou "30/60"; cliente novo: o da regra
function prazoPagamentoTexto(){

    if($("formaPagamento").value === FORMA_CLIENTE_NOVO){

        return prazoClienteNovo();
    }

    return ($("prazoPagamento").value.match(/\d+/g) || []).join("/");
}


function textoFormaPagamento(){

    const forma = $("formaPagamento").value;

    if(!forma){

        // o prazo padrão é regra comercial (quem chama já conferiu que as regras estão)
        const prazoPadrao = `${regraComercial("PRAZO_PAGAMENTO_PADRAO")} dias`;

        // sem a aprovação, o texto padrão com emojis ficaria vazio: diz o prazo
        if(!aprovacaoCadastralAtiva) return `${prazoPadrao}.`;

        return emojisAtivo
            ? "Mediante aprovação cadastral."
            : `${prazoPadrao}, mediante aprovação cadastral.`;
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
