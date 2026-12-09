// ======================================
// GERAR NO ZOHO - CARTÕES
// ======================================
// As abas (Para gerar, a mais antiga primeiro; Geradas, a mais recente primeiro) e o cartão de cada
// proposta: cliente, cidade, quem mandou e quando, a observação (em destaque), equipamentos (tabela, valor de 1 período e o
// desconto ou acréscimo), período, frete, total, os textos com 📋 Copiar (o nome da pessoa, Oportunidade ZOHO,
// Proposta ZOHO, frete, faturamento e a Proposta Zap, que abre no ▸), o ✅ Gerada (nas geradas:
// quem gerou e ↩️ Voltar para gerar) e o 🗑️ Excluir (pergunta antes). O título da aba do navegador mostra quantas faltam. Dados
// vêm de fora: nada entra como HTML.

const TITULO_GERAR = "Gerar no Zoho";

let abaGerar = "pendentes";

// os textos do cartão, na ordem do Zoho: [chave em textos, rótulo]
const TEXTOS_GERAR = [
    ["oportunidade", "Oportunidade ZOHO"],
    ["propostaZoho", "Proposta ZOHO"],
    ["frete", "Frete"],
    ["faturamento", "Faturamento"]
];

const FRETE_BONIFICADO_GERAR = {
    entrega: "entrega bonificada",
    retirada: "retirada bonificada",
    ambas: "entrega e retirada bonificadas"
};


function trocarAbaGerar(aba){

    abaGerar = aba;

    desenharPropostasGerar();
}


const moedaGerar = (valor) =>
    Number.isFinite(Number(valor)) && valor !== null ? `R$ ${formatarMoedaBR(valor)}` : "—";


// "−5,00%" (desconto) ou "+2,24% (acréscimo)"; sem tabela, nada
function descontoGerar(equipamento){

    const tabela = Number(equipamento.valorTabela);

    const final = Number(equipamento.valorFinal);

    if(!(tabela > 0) || !Number.isFinite(final)) return "";

    const percentual = (tabela - final) / tabela * 100;

    const texto = Math.abs(percentual).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    if(Math.abs(percentual) < 0.005) return "sem desconto";

    return percentual > 0 ? `−${texto}%` : `+${texto}% (acréscimo)`;
}


function tabelaEquipamentosGerar(equipamentos){

    const tabela = criar("table", "tabela-gerar");

    const cabecalho = tabela.createTHead().insertRow();

    ["Modelo", "Qtd", "Tabela", "Valor (1 período)", "Desconto"].forEach(titulo => {

        cabecalho.appendChild(criar("th", "", titulo));
    });

    const corpo = tabela.createTBody();

    (equipamentos || []).forEach(equipamento => {

        const linha = corpo.insertRow();

        [
            equipamento.modelo,
            equipamento.quantidade,
            moedaGerar(equipamento.valorTabela),
            moedaGerar(equipamento.valorFinal),
            descontoGerar(equipamento)
        ].forEach(valor => linha.appendChild(criar("td", "", valor)));
    });

    return tabela;
}


// período, frete e total numa linha só
function resumoGerar(proposta){

    const dados = proposta.dados || {};

    const config = dados.configuracoes || {};

    const periodo =
        `${dados.dias || dados.periodo || "?"} dias` +
        (dados.multiplicador > 1 ? ` (${dados.multiplicador} períodos)` : "");

    const frete = [
        dados.freteBonificado === "ambas" ? "" : moedaGerar(dados.frete),
        FRETE_BONIFICADO_GERAR[dados.freteBonificado] || "",
        config.locacaoComplementar ? `locação complementar${config.bitributacao ? " +20%" : ""}` : "",
        dados.cidadeSaida ? `saindo de ${dados.cidadeSaida}` : ""
    ].filter(Boolean).join(", ");

    return [
        `Período: ${periodo}`,
        `Frete: ${frete}`,
        `Total: ${moedaGerar(proposta.valor_total)}`
    ].join(" · ");
}


function linhaTextoGerar(rotulo, texto){

    const linha = criar("div", "texto-gerar");

    linha.appendChild(criar("span", "rotulo-gerar", rotulo));

    linha.appendChild(criar("pre", "", texto || "—"));

    const botao = criar("button", "btn-copiar-gerar", "📋 Copiar");

    botao.type = "button";

    botao.disabled = !texto;

    botao.addEventListener("click", () => copiar(texto, `Copiado: ${rotulo}`));

    linha.appendChild(botao);

    return linha;
}


function cartaoGerar(proposta){

    const textos = proposta.textos || {};

    const cartao = criar("article", "cartao-gerar");

    cartao.dataset.id = proposta.id;

    const topo = criar("div", "topo-gerar");

    topo.appendChild(criar("strong", "cliente-gerar", proposta.cliente));

    if(proposta.cidade) topo.appendChild(criar("span", "cidade-gerar", proposta.cidade));

    cartao.appendChild(topo);

    cartao.appendChild(criar("div", "quem-gerar", `Mandada por ${proposta.usuario_email || "?"} em ${dataHoraBR(proposta.criado_em)}`));

    if(proposta.gerada_em){

        cartao.appendChild(criar("div", "gerada-gerar", `✅ Gerada por ${proposta.gerada_por || "?"} em ${dataHoraBR(proposta.gerada_em)}`));
    }

    if(proposta.dados?.observacao){

        cartao.appendChild(criar("div", "observacao-gerar", `📝 ${proposta.dados.observacao}`));
    }

    cartao.appendChild(tabelaEquipamentosGerar(proposta.dados?.equipamentos));

    cartao.appendChild(criar("div", "resumo-gerar", resumoGerar(proposta)));

    if(proposta.dados?.contato){

        cartao.appendChild(linhaTextoGerar("Nome da pessoa", proposta.dados.contato));
    }

    TEXTOS_GERAR.forEach(([chave, rotulo]) => {

        cartao.appendChild(linhaTextoGerar(rotulo, textos[chave]));
    });

    // a Proposta Zap é grande: fica fechada
    const zap = criar("details", "zap-gerar");

    zap.appendChild(criar("summary", "", "Proposta Zap"));

    zap.appendChild(linhaTextoGerar("Proposta Zap", textos.zap));

    cartao.appendChild(zap);

    const marcar = criar("button", proposta.gerada_em ? "btn-voltar-gerar" : "btn-gerada", proposta.gerada_em ? "↩️ Voltar para gerar" : "✅ Gerada");

    marcar.type = "button";

    marcar.addEventListener("click", () => {

        marcar.disabled = true;

        marcarPropostaGerada(proposta.id, !proposta.gerada_em);
    });

    const excluir = criar("button", "btn-excluir-gerar", "🗑️ Excluir");

    excluir.type = "button";

    excluir.addEventListener("click", () => {

        if(!confirm(`Excluir a proposta de ${proposta.cliente}? Não dá para desfazer.`)) return;

        excluir.disabled = true;

        excluirPropostaGerar(proposta.id);
    });

    // 🗑️ à esquerda, longe do ✅
    const acoes = criar("div", "acoes-gerar");

    acoes.append(excluir, marcar);

    cartao.appendChild(acoes);

    return cartao;
}


function desenharPropostasGerar(){

    const pendentes = pendentesGerar();

    const geradas = geradasGerar();

    $("abaGerarPendentes").innerText = `Para gerar (${pendentes.length})`;

    $("abaGerarGeradas").innerText = `Geradas (${geradas.length})`;

    $("abaGerarPendentes").classList.toggle("aba-ativa", abaGerar === "pendentes");

    $("abaGerarGeradas").classList.toggle("aba-ativa", abaGerar === "geradas");

    document.title = pendentes.length ? `(${pendentes.length}) ${TITULO_GERAR}` : TITULO_GERAR;

    const lista = $("listaGerar");

    lista.replaceChildren();

    const mostrar = abaGerar === "geradas" ? geradas : pendentes;

    if(carregandoGerar || falhaGerar || !mostrar.length){

        const vazio =
            carregandoGerar ? "Carregando..."
            : falhaGerar ? falhaGerar
            : abaGerar === "geradas" ? `Nenhuma proposta gerada nos últimos ${DIAS_GERADAS} dias`
            : "Nenhuma proposta esperando 🎉";

        lista.appendChild(criar("p", "vazio-gerar", vazio));

        return;
    }

    mostrar.forEach(proposta => lista.appendChild(cartaoGerar(proposta)));
}
