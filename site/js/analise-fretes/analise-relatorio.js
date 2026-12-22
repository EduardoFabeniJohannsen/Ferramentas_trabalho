// ======================================
// ANÁLISE DE FRETES - JANELA DO RELATÓRIO
// ======================================
// Botão 📥 Excel: abre a janela para escolher como o relatório sai antes de baixar: as abas (uma só
// com todos, ou uma por transportadora, tipo, cliente ou mês), o Resumo na frente, a ordem das
// linhas, a linha de total e as informações (colunas), marcadas em grupos e postas na ordem com ◀ ▶.
// Mostra a prévia do arquivo (as abas, as colunas e os fretes). Os fretes são os filtrados na tela; a
// escolha fica guardada neste navegador. A planilha sai em analise-excel.js.

const CHAVE_RELATORIO_FRETES = "analiseFretesRelatorio";

// sem nada guardado: como era antes (uma aba por transportadora, com o Resumo)
const OPCOES_RELATORIO_PADRAO = { abas: "transportadora", resumo: "transportadora", ordem: "data", total: true };

// a prévia lista até tantas abas pelo nome
const ABAS_NA_PREVIA = 6;

// com a janela aberta: { opcoes, lista, filtro }
let relatorioFretes = null;


// o que foi guardado, conferido (coluna que não existe mais sai)
function opcoesRelatorioSalvas(){

    const salvas = lerLocalJSON(CHAVE_RELATORIO_FRETES, null);

    const lidas = salvas && typeof salvas === "object" && !Array.isArray(salvas) ? salvas : {};

    return {
        abas: DIVISOES_EXCEL[lidas.abas] ? lidas.abas : OPCOES_RELATORIO_PADRAO.abas,
        resumo: lidas.resumo === "nenhuma" || DIVISOES_EXCEL[lidas.resumo]?.chave ? lidas.resumo : OPCOES_RELATORIO_PADRAO.resumo,
        ordem: ORDENS_EXCEL[lidas.ordem] ? lidas.ordem : OPCOES_RELATORIO_PADRAO.ordem,
        total: typeof lidas.total === "boolean" ? lidas.total : OPCOES_RELATORIO_PADRAO.total,
        colunas: Array.isArray(lidas.colunas)
            ? [...new Set(lidas.colunas)].filter(id => colunaExcel(id))
            : [...COLUNAS_EXCEL_PADRAO]
    };
}


function guardarOpcoesRelatorio(){

    gravarLocalJSON(CHAVE_RELATORIO_FRETES, relatorioFretes.opcoes);

    desenharRelatorioFretes();
}


// data-clique do botão 📥 Excel
function abrirRelatorioFretes(){

    if(carregandoAnalise) return mostrarToast("Espere terminar de carregar", true);

    if(falhaAnalise) return mostrarToast(falhaAnalise, true);

    const filtro = filtroAnalise();

    const lista = fretesDaAnalise(fretesAnalise, filtro);

    if(!lista.length) return mostrarToast("Nenhum frete com esses filtros para baixar", true);

    relatorioFretes = { opcoes: opcoesRelatorioSalvas(), lista, filtro };

    preencherEscolhaRelatorio("relatorioAbas", Object.entries(DIVISOES_EXCEL).map(([id, regra]) => [id, regra.aba]));

    preencherEscolhaRelatorio("relatorioResumo", [
        ["nenhuma", "Sem resumo"],
        ...Object.entries(DIVISOES_EXCEL).filter(([, regra]) => regra.resumo).map(([id, regra]) => [id, regra.resumo])
    ]);

    preencherEscolhaRelatorio("relatorioOrdem", Object.entries(ORDENS_EXCEL).map(([id, regra]) => [id, regra.nome]));

    desenharRelatorioFretes();

    $("modalRelatorioFretes").classList.add("aberto");
}


function fecharRelatorioFretes(){

    relatorioFretes = null;

    $("modalRelatorioFretes").classList.remove("aberto");
}


function preencherEscolhaRelatorio(id, opcoes){

    const caixa = $(id);

    caixa.innerHTML = "";

    opcoes.forEach(([valor, texto]) => {

        const opcao = criar("option", "", texto);

        opcao.value = valor;

        caixa.appendChild(opcao);
    });
}


// data-mudanca das caixas de cima (abas, resumo, ordem e total)
function mudarOpcaoRelatorio(){

    if(!relatorioFretes) return;

    Object.assign(relatorioFretes.opcoes, {
        abas: $("relatorioAbas").value,
        resumo: $("relatorioResumo").value,
        ordem: $("relatorioOrdem").value,
        total: $("relatorioTotal").checked
    });

    guardarOpcoesRelatorio();
}


// data-clique de Todas, Nenhuma e As de sempre
function marcarColunasRelatorio(quais){

    if(!relatorioFretes) return;

    relatorioFretes.opcoes.colunas =
        quais === "todas" ? COLUNAS_EXCEL.map(coluna => coluna.id)
            : quais === "nenhuma" ? []
                : [...COLUNAS_EXCEL_PADRAO];

    guardarOpcoesRelatorio();
}


// marcada entra no lugar dela na ordem de sempre (antes da primeira escolhida
// que vem depois dela); desmarcada sai
function alternarColunaRelatorio(id, marcada){

    const escolhidas = relatorioFretes.opcoes.colunas.filter(outra => outra !== id);

    if(marcada){

        const posicao = (outra) => COLUNAS_EXCEL.findIndex(coluna => coluna.id === outra);

        const depois = escolhidas.findIndex(outra => posicao(outra) > posicao(id));

        escolhidas.splice(depois < 0 ? escolhidas.length : depois, 0, id);
    }

    relatorioFretes.opcoes.colunas = escolhidas;

    guardarOpcoesRelatorio();
}


// ◀ (-1) e ▶ (+1)
function moverColunaRelatorio(id, passo){

    const colunas = relatorioFretes.opcoes.colunas;

    const de = colunas.indexOf(id);

    const para = de + passo;

    if(de < 0 || para < 0 || para >= colunas.length) return;

    [colunas[de], colunas[para]] = [colunas[para], colunas[de]];

    guardarOpcoesRelatorio();
}


function desenharRelatorioFretes(){

    const { opcoes, lista, filtro } = relatorioFretes;

    $("infoRelatorioFretes").innerText =
        `${plural(lista.length, "frete", "fretes")} com os filtros da tela: ${textoFiltrosExcel(filtro)}` +
        (filtro.transportadora ? ` · ${filtro.transportadora}` : "");

    $("relatorioAbas").value = opcoes.abas;

    $("relatorioResumo").value = opcoes.resumo;

    $("relatorioOrdem").value = opcoes.ordem;

    $("relatorioTotal").checked = opcoes.total;

    desenharGruposRelatorio();

    desenharOrdemRelatorio();

    $("previaRelatorioFretes").innerText = previaRelatorio();
}


// uma caixa por grupo, com as informações para marcar
function desenharGruposRelatorio(){

    const corpo = $("gruposRelatorioFretes");

    corpo.innerHTML = "";

    GRUPOS_COLUNAS_EXCEL.forEach(grupo => {

        const caixa = criar("fieldset", "relatorio-grupo");

        caixa.appendChild(criar("legend", "", grupo.nome));

        grupo.colunas.forEach(coluna => {

            const rotulo = criar("label");

            const marca = criar("input");

            marca.type = "checkbox";

            marca.dataset.coluna = coluna.id;

            marca.checked = relatorioFretes.opcoes.colunas.includes(coluna.id);

            marca.addEventListener("change", () => alternarColunaRelatorio(coluna.id, marca.checked));

            rotulo.append(marca, ` ${coluna.nome}`);

            caixa.appendChild(rotulo);
        });

        corpo.appendChild(caixa);
    });
}


// as escolhidas na ordem da planilha, cada uma com ◀ e ▶
function desenharOrdemRelatorio(){

    const corpo = $("ordemRelatorioFretes");

    const colunas = relatorioFretes.opcoes.colunas;

    corpo.innerHTML = "";

    colunas.forEach((id, indice) => {

        const item = criar("li");

        item.dataset.coluna = id;

        const botao = (texto, passo, titulo, desligado) => {

            const mover = criar("button", "relatorio-mover", texto);

            mover.type = "button";

            mover.title = titulo;

            mover.disabled = desligado;

            mover.addEventListener("click", () => moverColunaRelatorio(id, passo));

            return mover;
        };

        item.append(
            botao("◀", -1, "Mais para a esquerda", indice === 0),
            criar("span", "", colunaExcel(id).nome),
            botao("▶", 1, "Mais para a direita", indice === colunas.length - 1)
        );

        corpo.appendChild(item);
    });

    if(!colunas.length) corpo.appendChild(criar("li", "relatorio-vazio", "Nenhuma informação marcada."));
}


// "O arquivo vai ter: Resumo por transportadora (3 linhas) + 3 abas: Transp A (5 fretes), ... · 15 colunas"
function previaRelatorio(){

    const { opcoes, lista, filtro } = relatorioFretes;

    if(!opcoes.colunas.length) return "Marque pelo menos uma informação para baixar.";

    const partes = partesDoExcel(lista, filtro, opcoes);

    const nomes = partes.abas.slice(0, ABAS_NA_PREVIA).map(aba => `${aba.nome} (${plural(aba.fretes.length, "frete", "fretes")})`);

    if(partes.abas.length > ABAS_NA_PREVIA) nomes.push(`e mais ${partes.abas.length - ABAS_NA_PREVIA}`);

    const resumo = partes.resumo
        ? `Resumo ${DIVISOES_EXCEL[opcoes.resumo].resumo.toLowerCase()} (${plural(partes.resumo.length, "linha", "linhas")}) + `
        : "";

    return `O arquivo vai ter: ${resumo}${plural(partes.abas.length, "aba", "abas")}: ${nomes.join(", ")} · ` +
        `${plural(opcoes.colunas.length, "coluna", "colunas")}${opcoes.total ? ", com a linha de total" : ""}.`;
}


// data-clique do 📥 Baixar Excel da janela
async function baixarRelatorioFretes(){

    if(!relatorioFretes) return;

    const { opcoes, lista, filtro } = relatorioFretes;

    if(!opcoes.colunas.length) return mostrarToast("Marque pelo menos uma informação para baixar", true);

    const botao = $("btnBaixarRelatorio");

    botao.disabled = true;

    botao.innerText = "Gerando...";

    const baixou = await gerarExcelFretes(lista, filtro, opcoes);

    botao.disabled = false;

    botao.innerText = "📥 Baixar Excel";

    if(baixou) fecharRelatorioFretes();
}


// Esc fecha a janela
(function iniciarRelatorioFretes(){

    document.addEventListener("keydown", (evento) => {

        if(evento.key === "Escape" && relatorioFretes) fecharRelatorioFretes();
    });
})();
