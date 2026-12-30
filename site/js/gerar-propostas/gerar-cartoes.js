// ======================================
// GERAR NO ZOHO - CARTÕES
// ======================================
// O cartão de cada proposta: cliente, cidade, há quanto tempo espera (⏳, amarelo depois de 30 min e
// vermelho depois de 2 h), quem mandou e quando, quem está gerando (✋), quem gerou e quanto esperou,
// a observação (em destaque), equipamentos (tabela, valor de 1 período e o desconto ou acréscimo),
// período, frete, total e os textos com 📋 Copiar (Nº do Zoho, nome da pessoa, Oportunidade ZOHO,
// Proposta ZOHO, o desconto de cada equipamento e a locação complementar no formato do Zoho, frete,
// faturamento e a Proposta Zap, que abre no ▸ e continua aberta quando a lista recarrega). Os botões
// ficam em gerar-acoes.js; com o ✏️ Editar aberto, o cartão mostra os campos de gerar-editar.js no
// lugar dos textos. Dados vêm de fora: nada entra como HTML.

// os textos do cartão, na ordem do Zoho: [chave em textos, rótulo] (fila-propostas.js).
// A Proposta Zap fica fora: ela abre no ▸ (zapCartaoGerar)
const TEXTOS_GERAR = TEXTOS_FILA.filter(([chave]) => chave !== "zap");

const FRETE_BONIFICADO_GERAR = {
    entrega: "entrega bonificada",
    retirada: "retirada bonificada",
    ambas: "entrega e retirada bonificadas"
};

// as Propostas Zap abertas (▸): continuam abertas quando a lista recarrega
const zapsAbertosGerar = new Set();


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


// os valores dos itens no Zoho, no formato de lá ("840.00": sem o ponto do milhar e com ponto nos
// centavos), os mesmos dos 📋 do Resumo da proposta (propostas-resumo.js): o desconto de cada
// equipamento, de 1 período e por máquina (o acréscimo vai como desconto negativo), e a locação
// complementar (o frete x 2, com o acréscimo da bitributação), como saiu na Proposta Zap
function valoresZohoGerar(dados){

    const valores = (dados.equipamentos || []).map(equipamento => {

        const tabela = Number(equipamento.valorTabela);

        const final = Number(equipamento.valorFinal);

        const quantidade = Math.max(1, Number(equipamento.quantidade) || 1);

        // sem tabela ou "sem desconto" na tabela do cartão (descontoGerar): nada
        if(!(tabela > 0) || !Number.isFinite(final) || Math.abs((tabela - final) / tabela * 100) < 0.005) return null;

        const detalhes = [dados.multiplicador > 1 ? "1 período" : "", quantidade > 1 ? "por máquina" : ""].filter(Boolean);

        return [
            `${tabela > final ? "Desconto" : "Acréscimo"} ${equipamento.modelo}` + (detalhes.length ? ` (${detalhes.join(", ")})` : ""),
            formatarNumeroPonto((tabela - final) / quantidade)
        ];
    }).filter(Boolean);

    const complementar = Number(dados.valorComplementar);

    if(dados.configuracoes?.locacaoComplementar && complementar > 0){

        valores.push(["Locação complementar", formatarNumeroPonto(complementar)]);
    }

    return valores;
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
        // sem o % da bitributação: a regra comercial fica no banco e pode mudar depois da proposta
        config.locacaoComplementar ? `locação complementar${config.bitributacao ? " + bitributação" : ""}` : "",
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


// cliente, cidade, o ✏️ Editar e, na fila, há quanto tempo espera. Corrigindo: o campo do cliente
function topoCartaoGerar(proposta, editando){

    const topo = criar("div", "topo-gerar");

    topo.appendChild(editando ? campoClienteGerar(proposta) : criar("strong", "cliente-gerar", proposta.cliente));

    if(proposta.cidade) topo.appendChild(criar("span", "cidade-gerar", proposta.cidade));

    if(!editando) topo.appendChild(botaoEditarGerar(proposta));

    if(!proposta.gerada_em){

        const espera = elementoTempo("span", "espera-gerar", proposta.criado_em, "⏳ ", true);

        espera.title = "Esperando desde que foi mandada";

        topo.appendChild(espera);
    }

    return topo;
}


// ✅ Gerada por bia@... em 09/12/2026 15:00 · esperou 40 min
function textoGeradaGerar(proposta){

    const esperou = new Date(proposta.gerada_em) - new Date(proposta.criado_em);

    return `✅ Gerada por ${proposta.gerada_por || "?"} em ${dataHoraBR(proposta.gerada_em)}` +
        (Number.isFinite(esperou) ? ` · esperou ${textoDuracao(esperou)}` : "");
}


function zapCartaoGerar(proposta){

    // a Proposta Zap é grande: fica fechada
    const zap = criar("details", "zap-gerar");

    zap.open = zapsAbertosGerar.has(proposta.id);

    zap.addEventListener("toggle", () => {

        if(zap.open) zapsAbertosGerar.add(proposta.id);

        else zapsAbertosGerar.delete(proposta.id);
    });

    zap.appendChild(criar("summary", "", "Proposta Zap"));

    zap.appendChild(linhaTextoGerar("Proposta Zap", proposta.textos?.zap));

    return zap;
}


function cartaoGerar(proposta){

    const textos = proposta.textos || {};

    const dados = proposta.dados || {};

    // ✏️ Editar aberto (gerar-editar.js)
    const editando = !!edicoesGerar[proposta.id];

    const cartao = criar("article", editando ? "cartao-gerar editando-gerar" : "cartao-gerar");

    cartao.dataset.id = proposta.id;

    cartao.appendChild(topoCartaoGerar(proposta, editando));

    cartao.appendChild(criar("div", "quem-gerar", `Mandada por ${proposta.usuario_email || "?"} em ${dataHoraBR(proposta.criado_em)}`));

    if(proposta.gerada_em){

        cartao.appendChild(criar("div", "gerada-gerar", textoGeradaGerar(proposta)));

    }else{

        cartao.appendChild(linhaGerandoGerar(proposta));
    }

    if(dados.observacao) cartao.appendChild(criar("div", "observacao-gerar", `📝 ${dados.observacao}`));

    cartao.appendChild(tabelaEquipamentosGerar(dados.equipamentos));

    cartao.appendChild(criar("div", "resumo-gerar", resumoGerar(proposta)));

    if(proposta.numero_zoho) cartao.appendChild(linhaTextoGerar("Nº no Zoho", proposta.numero_zoho));

    if(editando){

        cartao.append(camposEditarGerar(proposta), acoesEditarGerar(proposta));

        return cartao;
    }

    if(dados.contato) cartao.appendChild(linhaTextoGerar("Nome da pessoa", dados.contato));

    TEXTOS_GERAR.forEach(([chave, rotulo]) => {

        cartao.appendChild(linhaTextoGerar(rotulo, textos[chave]));

        // os valores dos itens vêm depois da Proposta ZOHO, antes do frete e do faturamento
        if(chave === "propostaZoho"){

            valoresZohoGerar(dados).forEach(([rotuloValor, valor]) => cartao.appendChild(linhaTextoGerar(rotuloValor, valor)));
        }
    });

    cartao.appendChild(zapCartaoGerar(proposta));

    cartao.appendChild(acoesCartaoGerar(proposta));

    return cartao;
}
