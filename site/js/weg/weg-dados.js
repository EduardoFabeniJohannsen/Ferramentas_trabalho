// ======================================
// WEG - DADOS E FORMULÁRIO
// ======================================
// contratoWEG (inclui origem do frete e unidades WEG: Jaraguá do Sul, Itajaí, Blumenau,
// Guaramirim), lista de equipamentos, unidade da WEG, períodos, datas e grupos.

// ======================================
// CONTRATO WEG
// ======================================

const contratoWEG = {

    // os termos do contrato ficam no cadastro das decisões (configuracoes.js); os preços, aqui embaixo
    periodoDias: configuracao("PERIODO_DIAS_WEG"),

    periodosFreteBonificado: configuracao("PERIODOS_FRETE_BONIFICADO_WEG"),

    // ordem dos grupos no documento (2ª e 3ª letra do modelo:
    // ME = mastro, TE = tesoura, AD = articulada diesel, AE = articulada elétrica)
    ordemGrupos: ["ME", "TE", "AD", "AE"],

    // o frete (locação complementar) sai sempre da W Rental Itajaí;
    // a unidade da WEG escolhida aparece no documento
    origemFrete: "W Rental Itajaí",

    unidadesWEG: ["Jaraguá do Sul", "Itajaí", "Blumenau", "Guaramirim"],

    itens: [
        { modelo: "WME10", descricao: "MASTRO ELÉTRICO 10M", preco: 1000 },
        { modelo: "WAE12", descricao: "ARTICULADA ELÉTRICA 12M", preco: 2000 },
        { modelo: "WTE10", descricao: "TESOURA ELÉTRICA 10M", preco: 1100 },
        { modelo: "WTE12", descricao: "TESOURA ELÉTRICA 12M", preco: 1200 },
        { modelo: "WAD16", descricao: "ARTICULADA DIESEL 16M", preco: 2500 },
        { modelo: "WAE15", descricao: "ARTICULADA ELÉTRICA 15M", preco: 2200 }
    ]

};


// ======================================
// MONTAR LISTA DE EQUIPAMENTOS (formulário)
// ======================================

function montarListaEquipamentos() {

    const lista = $("listaEquipamentosWEG");

    let html = "";

    contratoWEG.itens.forEach((item) => {

        html += `
            <div class="agendamento-linha">
                <label>${item.modelo}</label>
                <span style="flex:1; color:#94a3b8;">
                    R$ ${formatarMoedaBR(item.preco)}
                </span>
                <input
                    type="number"
                    class="quantidadeEquipamento"
                    id="qtd-${item.modelo}"
                    value="0"
                    min="0"
                    style="width:60px; flex:none; text-align:center; margin:0;"
                >
            </div>
        `;
    });

    lista.innerHTML = html;
}


// ======================================
// UNIDADE DA WEG (destino do frete)
// ======================================

function montarSelectUnidade() {

    $("unidadeWEG").innerHTML =
        contratoWEG.unidadesWEG
            .map((unidade) => `<option value="${unidade}">WEG ${unidade}</option>`)
            .join("");
}


// "W Rental Itajaí x WEG Blumenau"
function textoRotaFrete() {

    const unidade =
        $("unidadeWEG")?.value || contratoWEG.unidadesWEG[0];

    return `${contratoWEG.origemFrete} x WEG ${unidade}`;
}


// ======================================
// QUANTIDADE POR MODELO
// ======================================

function obterQuantidade(modelo) {

    const input = $(`qtd-${modelo}`);

    return Number(input?.value || 0);
}


// ======================================
// PERÍODOS
// ======================================
// Quantidade de períodos de 28 dias (mínimo 1).

function obterPeriodos() {

    const numero = parseInt($("periodos")?.value, 10);

    if (!Number.isFinite(numero) || numero < 1) return 1;

    return numero;
}


// ======================================
// DATAS
// ======================================

function obterDatas() {

    const valor = $("dataInicio").value;

    if (!valor) return null;

    const [ano, mes, dia] = valor.split("-").map(Number);

    const inicio = new Date(ano, mes - 1, dia);

    const final = new Date(inicio);

    final.setDate(
        final.getDate() + (contratoWEG.periodoDias * obterPeriodos() - 1)
    );

    return {
        inicio: inicio,
        final: final
    };
}


// ======================================
// GRUPOS (tipo de equipamento)
// ======================================

function grupoDoModelo(modelo) {

    return modelo.slice(1, 3);
}


// modelo de grupo fora da lista vai pro final
function ordemDoGrupo(modelo) {

    const posicao =
        contratoWEG.ordemGrupos.indexOf(grupoDoModelo(modelo));

    return posicao === -1 ? 999 : posicao;
}
