// ======================================
// WEG - DADOS E FORMULÁRIO
// ======================================
// contratoWEG (inclui origem do frete e unidades WEG: Jaraguá do Sul, Itajaí, Blumenau,
// Guaramirim), o contrato que vem do banco ao abrir (os termos, tabela contrato_weg: quantos dias
// tem o período e a partir de quantos períodos o frete é bonificado; os equipamentos e os preços,
// tabela precos_weg; e a bitributação do frete, das regras comerciais, regras-comerciais.js; o
// repositório é público, então a informação comercial não fica no código; sem ela, a lista e o
// documento avisam), os termos na tela, lista de equipamentos, unidade da WEG, períodos, datas e
// grupos.
//
// As duas tabelas só deixam ler quem tem a página WEG (tem_acesso('weg') no banco) e ninguém grava
// pelo site: o termo e o preço mudam pelo editor de tabelas do Supabase (Table Editor). O modelo e a
// descrição vêm do banco, então entram no HTML (lista, documento e e-mail) pelo escaparHtmlWEG.
// Sem as regras comerciais, a lista aparece (não precisa delas) e o documento e os botões de copiar
// avisam.

// ======================================
// CONTRATO WEG
// ======================================

const TABELA_PRECOS_WEG = "precos_weg";

const TABELA_CONTRATO_WEG = "contrato_weg";

const contratoWEG = {

    // os termos, os equipamentos e os preços vêm do banco (carregarContratoWEG); null = não vieram
    periodoDias: null,

    periodosFreteBonificado: null,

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

// por que o contrato não está na tela: "carregando" (ainda não voltou do banco), "rede" (sem
// internet ou sem resposta) ou "banco" (uma das tabelas não existe, não deixou ler ou está vazia);
// null = carregou
let faltaContratoWEG = "carregando";


// ======================================
// CONTRATO DO BANCO (termos e preços)
// ======================================

// os termos (contrato_weg) e os equipamentos e preços (precos_weg). O documento precisa dos dois:
// faltando um, a página fica sem nenhum e a lista e o documento avisam. As regras comerciais (a
// bitributação do frete) vêm junto. Devolve true se carregou tudo
async function carregarContratoWEG() {

    const regras = carregarRegrasComerciais();

    try {

        const [precos, termos] = await Promise.all([
            consultarBanco(() =>
                supabaseClient
                    .from(TABELA_PRECOS_WEG)
                    .select("modelo, descricao, preco")
                    .order("ordem")
            ),
            consultarBanco(() =>
                supabaseClient
                    .from(TABELA_CONTRATO_WEG)
                    .select("periodo_dias, periodos_frete_bonificado")
                    .maybeSingle()
            )
        ]);

        if (precos.error) throw precos.error;

        if (termos.error) throw termos.error;

        faltaContratoWEG = aplicarContratoWEG(precos.data || [], termos.data) ? null : "banco";

    } catch (erro) {

        console.warn("[WEG] Não deu para ler o contrato (contrato_weg e precos_weg):", erro);

        aplicarContratoWEG([], null);

        faltaContratoWEG = erroDeRede(erro) ? "rede" : "banco";
    }

    await regras;

    return contratoCarregadoWEG();
}


// guarda o que veio do banco, só o contrato inteiro (os dois termos e ao menos um equipamento);
// faltando algo, fica sem nada. Devolve true se ficou inteiro
function aplicarContratoWEG(linhasPrecos, termos) {

    const itens = linhasPrecos.map((linha) => ({
        modelo: String(linha.modelo),
        descricao: String(linha.descricao || ""),
        preco: Number(linha.preco)
    }));

    // termo do banco: inteiro maior que 0, ou null
    const termo = (valor) => (Number.isInteger(Number(valor)) && Number(valor) > 0 ? Number(valor) : null);

    const periodoDias = termo(termos?.periodo_dias);

    const periodosFreteBonificado = termo(termos?.periodos_frete_bonificado);

    const inteiro = Boolean(itens.length && periodoDias && periodosFreteBonificado);

    contratoWEG.itens = inteiro ? itens : [];

    contratoWEG.periodoDias = inteiro ? periodoDias : null;

    contratoWEG.periodosFreteBonificado = inteiro ? periodosFreteBonificado : null;

    return inteiro;
}


// true quando os termos e os preços do contrato vieram do banco
function termosCarregadosWEG() {

    return Boolean(contratoWEG.periodoDias && contratoWEG.periodosFreteBonificado && contratoWEG.itens.length);
}


// true quando o documento tem tudo: o contrato e as regras comerciais (a bitributação do frete)
function contratoCarregadoWEG() {

    return termosCarregadosWEG() && regrasComerciaisCarregadas();
}


// o aviso no lugar da lista e do documento (e nos botões de copiar) quando o contrato não veio
function avisoSemContratoWEG() {

    if (faltaContratoWEG === "carregando") return "Carregando o contrato...";

    // o contrato veio; faltam as regras comerciais
    if (termosCarregadosWEG()) return avisoSemRegrasComerciais();

    return faltaContratoWEG === "rede"
        ? "⚠️ Os termos e os preços do contrato não carregaram (sem conexão com o banco). Confira a internet e recarregue a página."
        : "⚠️ Os termos e os preços do contrato não estão no banco. Avise o admin.";
}


// os termos em cima da lista e no rótulo dos períodos; sem eles, fica só o "Preços fixos em contrato."
function desenharTermosWEG() {

    if (!termosCarregadosWEG()) return;

    const dias = contratoWEG.periodoDias;

    const bonificado = contratoWEG.periodosFreteBonificado;

    $("termosWEG").textContent =
        `Preços fixos em contrato. Cada período = ${dias} dias. ` +
        `Frete bonificado a partir de ${bonificado} ${bonificado === 1 ? "período" : "períodos"}.`;

    $("rotuloPeriodosWEG").textContent = `Períodos (${dias} dias):`;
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

        lista.replaceChildren(criar("p", "aviso-precos-weg", avisoSemContratoWEG()));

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
// Quantidade de períodos do contrato (mínimo 1).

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
