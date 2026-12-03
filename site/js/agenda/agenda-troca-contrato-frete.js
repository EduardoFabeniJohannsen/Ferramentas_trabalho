// ======================================
// AGENDA - TROCA DE CONTRATO: O FRETE DE CADA CLIENTE
// ======================================
// Na troca de contrato cada cliente paga a sua parte do frete: o Frete da coleta e os E-mails do cliente de antes (colunas frete_coleta e emails_coleta) são do cliente de antes; o Frete de sempre vira o da entrega no formulário, mas o banco guarda o total na coluna frete (a Análise de fretes continua somando certo). Virando troca de contrato, a conta passa para "Conta dos clientes"; deixando de ser, as duas partes voltam a ser um frete só. No Zap, por conta dos clientes, saem as duas partes e o financeiro de cada um; na coluna "Frete por conta de", a parte de cada um. Sem o SQL das colunas novas, só não salva a troca que usar elas. Carregar depois de agenda-troca-contrato.js e antes de agenda-init.js.

// ======================================
// FORMULÁRIO
// ======================================

// abrindo o formulário (agenda-modal.js): o banco guarda o total; no formulário
// o Frete é só o da entrega (o da coleta tem o seu campo). O rascunho já guardou
// o formulário separado
function separarFreteTrocaNoFormulario(origem, rascunho){

    $("agTipo").dataset.anterior = $("agTipo").value;

    if(rascunho || !ehTrocaContrato(origem)) return;

    const partes = partesFreteTroca(origem);

    if(partes.coleta) $("agFrete").value = formatarMoedaBR(partes.entrega);
}


// trocou o tipo: virou troca de contrato, os dois clientes pagam (cada um a sua
// parte); deixou de ser, as duas partes voltam a ser um frete só
function mudouTipoFreteTroca(){

    const antes = $("agTipo").dataset.anterior || "";

    const agora = $("agTipo").value;

    $("agTipo").dataset.anterior = agora;

    if(agora === TIPO_TROCA_CONTRATO && antes !== TIPO_TROCA_CONTRATO){

        $("agFreteConta").value = "cliente";

        atualizarCamposConta();
    }

    if(antes === TIPO_TROCA_CONTRATO && agora !== TIPO_TROCA_CONTRATO){

        const coleta = brToNumber($("agFreteColeta").value);

        const entrega = brToNumber($("agFrete").value);

        if(Number.isFinite(coleta) && coleta > 0){

            $("agFrete").value = formatarMoedaBR(coleta + (Number.isFinite(entrega) ? entrega : 0));
        }

        $("agFreteColeta").value = "";
    }
}


// "Total: R$ 350,00 (coleta R$ 200,00 + entrega R$ 150,00)"
function atualizarTotalFreteTroca(){

    const texto = $("textoFreteTroca");

    const coleta = brToNumber($("agFreteColeta").value);

    const entrega = brToNumber($("agFrete").value);

    if($("agTipo").value !== TIPO_TROCA_CONTRATO || !(coleta > 0) || !(entrega > 0)){

        texto.innerText = "";

        return;
    }

    texto.innerText =
        `Total do frete: R$ ${formatarMoedaBR(coleta + entrega)} ` +
        `(coleta R$ ${formatarMoedaBR(coleta)} + entrega R$ ${formatarMoedaBR(entrega)})`;
}


// ======================================
// SALVAR
// ======================================

// dados.frete chega como o da entrega: vai para o banco o total, e o da coleta à
// parte. Fora da troca, o frete e os e-mails da coleta não valem (e, vazios e sem
// ter tido antes, nem vão para o banco: salvar funciona antes do SQL das colunas).
// Volta o erro, ou ""
function conferirFreteTroca(dados, anterior){

    const naoVai = (campo) => {

        if(anterior?.[campo]) dados[campo] = "";

        else delete dados[campo];
    };

    if(!ehTrocaContrato(dados)){

        naoVai("freteColeta");

        naoVai("emailsColeta");

        return "";
    }

    if(!dados.emailsColeta) naoVai("emailsColeta");

    if(!dados.freteColeta){

        naoVai("freteColeta");

        return "";
    }

    const coleta = brToNumber(dados.freteColeta);

    if(!Number.isFinite(coleta) || coleta < 0) return "Frete da coleta inválido";

    const entrega = dados.frete ? brToNumber(dados.frete) : 0;

    dados.frete = formatarMoedaBR(entrega + coleta);

    return "";
}


// ======================================
// AS PARTES DO FRETE (lista, Zap e ↩️)
// ======================================

// { coleta, entrega } em número (frete é o total)
function partesFreteTroca(item){

    const total = brToNumber(item.frete);

    const coleta = brToNumber(item.freteColeta);

    const daColeta = Number.isFinite(coleta) && coleta > 0 ? coleta : 0;

    return { coleta: daColeta, entrega: (Number.isFinite(total) ? total : 0) - daColeta };
}


// os dois clientes pagam (a conta "cliente" na troca de contrato)
function clientesPagamFreteTroca(item){

    return ehTrocaContrato(item) && item.freteConta === "cliente";
}


// coluna "Frete por conta de": "Coleta R$ 200,00 + entrega R$ 150,00 (clientes)";
// fora disso, vazio (vale o texto de sempre)
function textoContaFreteTroca(item){

    if(!clientesPagamFreteTroca(item)) return "";

    const partes = partesFreteTroca(item);

    return `Coleta R$ ${formatarMoedaBR(partes.coleta)} + entrega R$ ${formatarMoedaBR(partes.entrega)} (clientes)`;
}


// Zap por conta dos clientes: sem uma das partes não dá para cobrar cada um
function erroFreteTrocaZap(item){

    if(!clientesPagamFreteTroca(item)) return "";

    const partes = partesFreteTroca(item);

    if(!(partes.coleta > 0)) return "Informe o frete da coleta (pago pelo cliente de antes)";

    if(!(partes.entrega > 0)) return "Informe o frete da entrega (pago pelo cliente novo)";

    return "";
}


// as linhas do frete no Zap: na troca por conta dos clientes, uma para cada
// parte (na ordem das referências: a coleta primeiro); senão, null
function linhasFreteTrocaZap(item){

    if(!clientesPagamFreteTroca(item)) return null;

    const partes = partesFreteTroca(item);

    return [
        `* FRETE DA COLETA POR CONTA DO CLIENTE - R$ ${formatarMoedaBR(partes.coleta)}`,
        `* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ ${formatarMoedaBR(partes.entrega)}`
    ];
}


// o financeiro no fim do Zap (por conta do cliente): na troca, o de cada cliente
function linhasFinanceiroZap(item){

    if(!clientesPagamFreteTroca(item)){

        return ["📍Financeiro:", ...(item.emails ? [item.emails] : [])];
    }

    return [
        "📍Financeiro da coleta:",
        ...(item.emailsColeta ? [item.emailsColeta] : []),
        "📍Financeiro da entrega:",
        ...(item.emails ? [item.emails] : [])
    ];
}


// ======================================
// LIGAÇÕES
// ======================================

(function iniciarTrocaContrato(){

    // antes do atualizarCamposTipo (agenda-init.js): os nomes já saem com a conta certa
    $("agTipo").addEventListener("change", mudouTipoFreteTroca);

    ["agFrete", "agFreteColeta"].forEach(id => $(id).addEventListener("input", atualizarTotalFreteTroca));

})();
