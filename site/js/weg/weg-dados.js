// ======================================
// WEG - DADOS E FORMULÁRIO
// ======================================
// contratoWEG (inclui origem do frete e unidades WEG: Jaraguá do Sul, Itajaí, Blumenau,
// Guaramirim), os equipamentos e preços do contrato, que vêm do banco ao abrir (tabela precos_weg:
// o repositório é público, então os preços não ficam no código; sem eles, a lista avisa), lista de
// equipamentos, unidade da WEG, períodos, datas e grupos.
//
// A precos_weg só deixa ler quem tem a página WEG (tem_acesso('weg') no banco) e ninguém grava pelo
// site: o preço muda pelo editor de tabelas do Supabase (Table Editor). O modelo e a descrição vêm
// do banco, então entram no HTML (lista, documento e e-mail) pelo escaparHtmlWEG.

// ======================================
// CONTRATO WEG
// ======================================

const TABELA_PRECOS_WEG = "precos_weg";

const contratoWEG = {

    // os termos do contrato ficam no cadastro das decisões (configuracoes.js); os equipamentos e os
    // preços, no banco (carregarItensWEG)
    periodoDias: configuracao("PERIODO_DIAS_WEG"),

    periodosFreteBonificado: configuracao("PERIODOS_FRETE_BONIFICADO_WEG"),

    // ordem dos grupos no documento (2ª e 3ª letra do modelo:
    // ME = mastro, TE = tesoura, AD = articulada diesel, AE = articulada elétrica)
    ordemGrupos: ["ME", "TE", "AD", "AE"],

    // o frete (locação complementar) sai sempre da W Rental Itajaí;
    // a unidade da WEG escolhida aparece no documento
    origemFrete: "W Rental Itajaí",

    unidadesWEG: ["Jaraguá do Sul", "Itajaí", "Blumenau", "Guaramirim"],

    // [{ modelo, descricao, preco }], na ordem da lista: vêm da tabela precos_weg
    itens: []

};

// por que a lista ficou sem os equipamentos: "rede" (sem internet ou sem resposta) ou "banco" (a
// tabela não existe, não deixou ler ou está vazia); null = carregou
let faltaPrecosWEG = null;


// ======================================
// PREÇOS DO CONTRATO (banco)
// ======================================

// os equipamentos e preços do contrato, da tabela precos_weg. Sem eles, a lista fica vazia e avisa
// (montarListaEquipamentos). Devolve true se carregou
async function carregarItensWEG() {

    try {

        const { data, error } = await consultarBanco(() =>
            supabaseClient
                .from(TABELA_PRECOS_WEG)
                .select("modelo, descricao, preco")
                .order("ordem")
        );

        if (error) throw error;

        contratoWEG.itens = (data || []).map((linha) => ({
            modelo: String(linha.modelo),
            descricao: String(linha.descricao || ""),
            preco: Number(linha.preco)
        }));

        faltaPrecosWEG = contratoWEG.itens.length ? null : "banco";

    } catch (erro) {

        console.warn(`[${TABELA_PRECOS_WEG}] Não deu para ler os preços:`, erro);

        contratoWEG.itens = [];

        faltaPrecosWEG = erroDeRede(erro) ? "rede" : "banco";
    }

    return !faltaPrecosWEG;
}


// o aviso no lugar da lista quando os preços não vieram
function avisoSemPrecosWEG() {

    return faltaPrecosWEG === "rede"
        ? "⚠️ Os preços do contrato não carregaram (sem conexão com o banco). Confira a internet e recarregue a página."
        : "⚠️ Os preços do contrato não estão no banco. Avise o admin.";
}


// texto do banco (modelo, descrição) dentro de HTML
function escaparHtmlWEG(texto) {

    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}


// ======================================
// MONTAR LISTA DE EQUIPAMENTOS (formulário)
// ======================================

function montarListaEquipamentos() {

    const lista = $("listaEquipamentosWEG");

    if (!contratoWEG.itens.length) {

        lista.replaceChildren(criar("p", "aviso-precos-weg", avisoSemPrecosWEG()));

        return;
    }

    let html = "";

    contratoWEG.itens.forEach((item) => {

        const modelo = escaparHtmlWEG(item.modelo);

        html += `
            <div class="agendamento-linha">
                <label>${modelo}</label>
                <span style="flex:1; color:#94a3b8;">
                    R$ ${formatarMoedaBR(item.preco)}
                </span>
                <input
                    type="number"
                    class="quantidadeEquipamento"
                    id="qtd-${modelo}"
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
