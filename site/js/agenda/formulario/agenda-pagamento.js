// ======================================
// AGENDA - PAGAMENTO (FATURAMENTO)
// ======================================
// Faturamento no formulário (só entrega, entrega/coleta e troca de contrato, TIPOS_CONTRATO_NOVO):
// forma de pagamento (Depósito/Boleto) e prazos em linhas (28 e 56 = 28/56). Botão 🧾 da linha
// copia "Boleto – 28/56 DD - Enviar para:" com um e-mail por linha (pega só os e-mails do campo;
// nomes, telefones e separadores ficam de fora). Frete frustrado: o faturamento da entrega fica
// como está no banco (nada vai no salvar, sem perguntar e sem apagar o PDF do pedido). Carrega
// depois de agenda-coleta.js e antes de agenda-init.js.
//
// Forma de pagamento e prazos do formulário (uma linha por vencimento, em
// dias: 28 numa linha e 56 na outra = 28/56). Só as entregas têm essas
// informações: é pra quem fatura saber onde procurar. O pedido de compra
// fica em agenda-pedido.js. Carregar depois de agenda-coleta.js e antes de agenda-init.js.

// ======================================
// PRAZOS (linhas de vencimento)
// ======================================

// linhas de prazo do formulário (só números, em texto)
let prazosFormulario = [""];


// prazos digitados, sem as linhas vazias
function prazosDigitados(){

    return prazosFormulario
        .map(valor => String(valor || "").trim())
        .filter(Boolean);
}


// 28/56
function atualizarResumoPrazos(){

    const dias = prazosDigitados();

    $("resumoPrazos").innerText =
        dias.length
            ? `Prazo: ${dias.join("/")} dias`
            : "";
}


function desenharPrazos(){

    const lista = $("listaPrazos");

    lista.innerHTML = "";

    prazosFormulario.forEach((valor, indice) => {

        const linha = criar("div", "prazo-linha");

        linha.appendChild(criar("span", "prazo-rotulo", `Prazo ${indice + 1}`));

        const campo = criar("input");

        campo.type = "text";

        campo.inputMode = "numeric";

        campo.maxLength = 3;

        campo.autocomplete = "off";

        campo.placeholder = "dias";

        campo.value = valor;

        campo.addEventListener(
            "input",
            () => {

                const limpo =
                    campo.value.replace(/\D/g, "").slice(0, 3);

                if(campo.value !== limpo) campo.value = limpo;

                prazosFormulario[indice] = limpo;

                atualizarResumoPrazos();
            }
        );

        linha.appendChild(campo);

        linha.appendChild(criar("span", "prazo-unidade", "dias"));

        // sempre sobra pelo menos uma linha
        if(prazosFormulario.length > 1){

            const remover = criar("button", "btn-secundario", "×");

            remover.type = "button";

            remover.title = "Remover este prazo";

            remover.addEventListener(
                "click",
                () => {

                    prazosFormulario.splice(indice, 1);

                    desenharPrazos();

                    agendarRascunho();
                }
            );

            linha.appendChild(remover);
        }

        lista.appendChild(linha);
    });

    atualizarResumoPrazos();
}


// + Adicionar prazo: mais uma linha de vencimento (parcela)
function adicionarPrazo(){

    prazosFormulario.push("");

    desenharPrazos();

    const linhas = $("listaPrazos").children;

    const ultima = linhas[linhas.length - 1];

    // o campo de dias é o 2º item da linha (depois do rótulo)
    if(ultima && ultima.children[1]) ultima.children[1].focus();

    agendarRascunho();
}


// { prazos: [28, 56] } ou { erro }
function validarPrazos(){

    const numeros = prazosDigitados().map(Number);

    if(numeros.some(n => !Number.isInteger(n) || n < 1 || n > 999)){

        return { erro: "Prazo inválido (use só o número de dias, de 1 a 999)" };
    }

    return { prazos: numeros };
}


// ======================================
// BLOCO DE FATURAMENTO NO FORMULÁRIO
// ======================================

// a etapa Faturamento só existe na entrega, na entrega/coleta e na troca de contrato (TIPOS_CONTRATO_NOVO:
// a coleta, a transferência e a troca técnica não têm)
function atualizarBlocoFaturamento(){

    document.querySelector(".etapa-faturamento").style.display =
        TIPOS_CONTRATO_NOVO.includes($("agTipo").value) ? "" : "none";
}


// fonte = agendamento salvo (ou valores iniciais); rascunho = rascunho
// guardado do formulário (vale no lugar da fonte)
function preencherFaturamento(fonte, rascunho){

    const guardado = rascunho ? rascunho.faturamento : null;

    $("agFormaPagamento").value =
        guardado
            ? (guardado.forma || "")
            : (fonte && fonte.formaPagamento ? fonte.formaPagamento : "");

    const prazos =
        guardado
            ? (guardado.prazos || [])
            : (fonte && Array.isArray(fonte.prazosPagamento)
                ? fonte.prazosPagamento.map(String)
                : []);

    prazosFormulario = prazos.length ? prazos.slice() : [""];

    desenharPrazos();

    preencherPedido(fonte, guardado);

    // o bloco só aparece em entrega
    atualizarBlocoFaturamento();
}


// o que o rascunho guarda deste bloco (o PDF novo não entra: arquivo não
// cabe no navegador; só se o PDF já salvo foi apagado)
function faturamentoParaRascunho(){

    return {
        forma: $("agFormaPagamento").value,
        prazos: prazosFormulario.slice(),
        pedido: $("agPedidoCompra").value === "sim",
        numero: $("agPedidoNumero").value,
        pdfRemovido: pedidoPdf.removido
    };
}


// tem alguma informação de faturamento no formulário?
function faturamentoPreenchido(){

    return (
        $("agFormaPagamento").value !== "" ||
        prazosDigitados().length > 0 ||
        $("agPedidoCompra").value === "sim" ||
        pedidoTemPdf() ||
        !!pedidoPdf.salvo
    );
}


// Reúne o faturamento pra salvar. Devolve { dados }, { erro } ou
// { cancelado }. Só entrega tem faturamento: em outro tipo, o que
// houver é apagado (depois de perguntar).
function coletarFaturamento(tipo){

    const vazio = {
        formaPagamento: "",
        prazosPagamento: [],
        pedidoCompra: false,
        pedidoNumero: "",
        pedidoPdfCaminho: "",
        pedidoPdfNome: ""
    };

    // frete frustrado: a entrega que voltou. O faturamento dela fica como está
    // no banco (nada vai no salvar), sem perguntar e sem apagar o PDF do
    // pedido: a entrega nova (Duplicar) ainda precisa dele. Mudança no PDF
    // ainda não salva é deixada de lado
    if(tipo === TIPO_FRETE_FRUSTRADO){

        pendenciaPdf = { apagar: "", enviar: null };

        return { dados: {} };
    }

    if(!TIPOS_CONTRATO_NOVO.includes(tipo)){

        if(
            faturamentoPreenchido() &&
            !confirm(
                "Só entrega, entrega/coleta e troca de contrato têm faturamento (pagamento e pedido de compra). " +
                "O que está preenchido aqui será apagado ao salvar. Continuar?"
            )
        ){
            return { cancelado: true };
        }

        limparPedidoParaSalvar();

        return { dados: vazio };
    }

    const prazos = validarPrazos();

    if(prazos.erro) return { erro: prazos.erro };

    const pedido = lerPedidoFormulario();

    if(pedido.erro) return { erro: pedido.erro };

    return {
        dados: {
            formaPagamento: $("agFormaPagamento").value,
            prazosPagamento: prazos.prazos,
            ...pedido.dados
        }
    };
}


// ======================================
// COPIAR FATURAMENTO (botão 🧾 da linha)
// ======================================
// "Boleto – 28/56 DD - Enviar para:" e um e-mail por linha. Pega só os
// e-mails do campo: separadores (, ; /), nomes e telefones ficam de fora.

function textoFaturamento(item){

    const encontrados =
        String(item.emails || "")
            .match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];

    // sem repetir (o mesmo e-mail digitado duas vezes sai uma vez só)
    const emails =
        encontrados
            .map(email => email.replace(/\.+$/, "").toLowerCase())
            .filter((email, posicao, lista) => lista.indexOf(email) === posicao);

    if(!emails.length){

        return { erro: "Informe os e-mails do cliente (faturamento) no agendamento" };
    }

    const prazos =
        (Array.isArray(item.prazosPagamento) ? item.prazosPagamento : [])
            .map(String)
            .filter(Boolean);

    const partes = [item.formaPagamento || "Forma de pagamento não informada"];

    if(prazos.length) partes.push(`${prazos.join("/")} DD`);

    return {
        texto: `${partes.join(" – ")} - Enviar para:  \n${emails.join("\n")}`
    };
}


function copiarFaturamento(item){

    const resultado = textoFaturamento(item);

    if(resultado.erro){

        return mostrarToast(resultado.erro, true);
    }

    copiar(resultado.texto, "Faturamento copiado");
}


// ======================================
// LIGAÇÕES
// ======================================

(function iniciarPagamento(){

    $("btnAddPrazo").addEventListener("click", adicionarPrazo);

    // trocou o tipo: o bloco aparece só em entrega
    $("agTipo").addEventListener("change", atualizarBlocoFaturamento);

})();
