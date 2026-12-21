// ======================================
// AGENDA - TROCA DE CONTRATO: O FRETE DA COLETA E O DA ENTREGA
// ======================================
// Na troca de contrato o frete tem duas partes, cada uma com quem paga: a da coleta (o cliente de antes ou nós) e a da entrega (o cliente novo ou nós), como dois faturamentos. No formulário o Frete de sempre vira o da entrega e o "Frete por conta de", o dela; o da coleta tem os seus campos (colunas frete_coleta e frete_coleta_conta), e os e-mails do cliente de antes ficam em emails_coleta. O banco guarda o total na coluna frete e quem paga o total em frete_conta (só um lado, ou "dividido" com a nossa parte em frete_nossa), então a Análise de fretes continua somando o nosso custo certo. Virando troca de contrato, as duas partes passam para os clientes; deixando de ser, voltam a ser um frete só (dividido, se cada parte era de um). Os textos da lista e do Zap ficam em agenda-troca-contrato-zap.js. Sem o SQL das colunas novas, só não salva a troca que usar elas. Carregar depois de agenda-troca-contrato.js e antes de agenda-init.js.

// quem paga cada parte, como aparece na tela
const NOMES_CONTA_TROCA = {
    coleta: { cliente: "cliente de antes", nossa: "nossa conta" },
    entrega: { cliente: "cliente novo", nossa: "nossa conta" }
};


// ======================================
// AS PARTES DO FRETE
// ======================================

// { coleta, entrega } em número (frete é o total)
function partesFreteTroca(item){

    const total = brToNumber(item.frete);

    const coleta = brToNumber(item.freteColeta);

    const daColeta = Number.isFinite(coleta) && coleta > 0 ? coleta : 0;

    return { coleta: daColeta, entrega: (Number.isFinite(total) ? total : 0) - daColeta };
}


// quem paga cada parte ("cliente" ou "nossa") de um agendamento salvo: o
// frete_conta é do total; dividido = cada parte de um
function contasFreteTroca(item){

    const coletaSalva = ["cliente", "nossa"].includes(item.freteColetaConta) ? item.freteColetaConta : "";

    if(item.freteConta === "dividido"){

        const coleta = coletaSalva || "cliente";

        return { coleta, entrega: coleta === "nossa" ? "cliente" : "nossa" };
    }

    const conta = item.freteConta === "cliente" ? "cliente" : "nossa";

    return { coleta: coletaSalva || conta, entrega: conta };
}


// quem paga o total, para o banco: { conta, nossa } (nossa = a nossa parte, no dividido)
function contaDoTotalTroca(coleta, entrega, contaColeta, contaEntrega){

    const total = coleta + entrega;

    const nossa = (contaColeta === "nossa" ? coleta : 0) + (contaEntrega === "nossa" ? entrega : 0);

    if(!(total > 0)) return { conta: contaEntrega, nossa: 0 };

    if(nossa === 0) return { conta: "cliente", nossa: 0 };

    if(nossa === total) return { conta: "nossa", nossa: 0 };

    return { conta: "dividido", nossa };
}


// algum cliente paga alguma parte: o Zap sai com as duas partes (só nós: um
// frete só, o total, como sempre)
function freteSeparadoTroca(item){

    if(!ehTrocaContrato(item)) return false;

    const contas = contasFreteTroca(item);

    return contas.coleta === "cliente" || contas.entrega === "cliente";
}


// ======================================
// FORMULÁRIO
// ======================================

// abrindo o formulário (agenda-modal.js): o banco guarda o total e quem paga o
// total; no formulário o Frete e o "por conta de" são os da entrega, e a coleta
// tem os seus. O rascunho já guardou o formulário separado
function separarFreteTrocaNoFormulario(origem, rascunho){

    $("agTipo").dataset.anterior = $("agTipo").value;

    if(rascunho || !ehTrocaContrato(origem)) return;

    const partes = partesFreteTroca(origem);

    const contas = contasFreteTroca(origem);

    if(partes.coleta) $("agFrete").value = formatarMoedaBR(partes.entrega);

    $("agFreteConta").value = contas.entrega;

    $("agFreteColetaConta").value = contas.coleta;

    $("agFreteNossa").value = "";
}


// trocou o tipo: virou troca de contrato, os dois clientes pagam (cada um a sua
// parte); deixou de ser, as duas partes voltam a ser um frete só
function mudouTipoFreteTroca(){

    const antes = $("agTipo").dataset.anterior || "";

    const agora = $("agTipo").value;

    $("agTipo").dataset.anterior = agora;

    // aberto pelo ↩️ ou pelo 🏗️: o cliente de antes sai do contrato novo (agenda-troca-contrato.js)
    trocarClienteDeAntes(antes, agora);

    if(agora === TIPO_TROCA_CONTRATO && antes !== TIPO_TROCA_CONTRATO){

        $("agFreteConta").value = "cliente";

        $("agFreteColetaConta").value = "cliente";

        $("agFreteNossa").value = "";
    }

    if(antes === TIPO_TROCA_CONTRATO && agora !== TIPO_TROCA_CONTRATO){

        const coleta = brToNumber($("agFreteColeta").value);

        const entrega = brToNumber($("agFrete").value);

        if(Number.isFinite(coleta) && coleta > 0){

            const daEntrega = Number.isFinite(entrega) ? entrega : 0;

            const total = contaDoTotalTroca(coleta, daEntrega, $("agFreteColetaConta").value, $("agFreteConta").value);

            $("agFrete").value = formatarMoedaBR(coleta + daEntrega);

            $("agFreteConta").value = total.conta;

            $("agFreteNossa").value = total.conta === "dividido" ? formatarMoedaBR(total.nossa) : "";
        }

        $("agFreteColeta").value = "";
    }

    atualizarCamposConta();
}


// o Card aparece se pagamos alguma parte (atualizarCamposConta, agenda-modal.js)
function coletaPorNossaContaNoFormulario(){

    return $("agTipo").value === TIPO_TROCA_CONTRATO && $("agFreteColetaConta").value === "nossa";
}


// "Total do frete: R$ 350,00 (coleta R$ 200,00, cliente de antes + entrega R$ 150,00, nossa conta)";
// com uma parte zerada (só um cliente paga): "Total do frete: R$ 1.600,00 (só a
// coleta, cliente de antes; a entrega sem frete)"
function atualizarTotalFreteTroca(){

    const texto = $("textoFreteTroca");

    const coleta = brToNumber($("agFreteColeta").value);

    const entrega = brToNumber($("agFrete").value);

    if($("agTipo").value !== TIPO_TROCA_CONTRATO || (!(coleta > 0) && !(entrega > 0))){

        texto.innerText = "";

        return;
    }

    const quem = (parte, conta) => NOMES_CONTA_TROCA[parte][conta === "nossa" ? "nossa" : "cliente"];

    if(!(coleta > 0) || !(entrega > 0)){

        const [parte, outra, valor, conta] =
            coleta > 0
                ? ["coleta", "entrega", coleta, $("agFreteColetaConta").value]
                : ["entrega", "coleta", entrega, $("agFreteConta").value];

        texto.innerText = `Total do frete: R$ ${formatarMoedaBR(valor)} (só a ${parte}, ${quem(parte, conta)}; a ${outra} sem frete)`;

        return;
    }

    texto.innerText =
        `Total do frete: R$ ${formatarMoedaBR(coleta + entrega)} ` +
        `(coleta R$ ${formatarMoedaBR(coleta)}, ${quem("coleta", $("agFreteColetaConta").value)} + ` +
        `entrega R$ ${formatarMoedaBR(entrega)}, ${quem("entrega", $("agFreteConta").value)})`;
}


// ======================================
// SALVAR
// ======================================

// dados.frete e dados.freteConta chegam como os da entrega: vai para o banco o
// total e quem paga o total, e a coleta à parte. Fora da troca, o frete, quem
// paga e os e-mails da coleta não valem (e, vazios e sem ter tido antes, nem vão
// para o banco: salvar funciona antes do SQL das colunas). Volta o erro, ou ""
function conferirFreteTroca(dados, anterior){

    const naoVai = (campo) => {

        if(anterior?.[campo]) dados[campo] = "";

        else delete dados[campo];
    };

    if(!ehTrocaContrato(dados)){

        ["freteColeta", "freteColetaConta", "emailsColeta"].forEach(naoVai);

        return "";
    }

    if(!dados.emailsColeta) naoVai("emailsColeta");

    if(!dados.freteColeta){

        naoVai("freteColeta");

        naoVai("freteColetaConta");

        return "";
    }

    const coleta = brToNumber(dados.freteColeta);

    if(!Number.isFinite(coleta) || coleta < 0) return "Frete da coleta inválido";

    const entrega = dados.frete ? brToNumber(dados.frete) : 0;

    const contaColeta = dados.freteColetaConta === "nossa" ? "nossa" : "cliente";

    const total = contaDoTotalTroca(coleta, entrega, contaColeta, dados.freteConta === "cliente" ? "cliente" : "nossa");

    dados.frete = formatarMoedaBR(coleta + entrega);

    dados.freteColetaConta = contaColeta;

    dados.freteConta = total.conta;

    dados.freteNossa = total.conta === "dividido" ? formatarMoedaBR(total.nossa) : "";

    return "";
}


// ======================================
// LIGAÇÕES
// ======================================

(function iniciarTrocaContrato(){

    // antes do atualizarCamposTipo (agenda-init.js): os nomes já saem com a conta certa
    $("agTipo").addEventListener("change", mudouTipoFreteTroca);

    ["agFrete", "agFreteColeta"].forEach(id => $(id).addEventListener("input", atualizarTotalFreteTroca));

    ["agFreteConta", "agFreteColetaConta"].forEach(id => $(id).addEventListener("change", atualizarTotalFreteTroca));

    // pagamos a coleta: o Card aparece (agenda-modal.js carrega depois)
    $("agFreteColetaConta").addEventListener("change", () => atualizarCamposConta());

})();
