// ======================================
// ANÁLISE DE FRETES - EXCEL
// ======================================
// Monta e baixa o 📥 Excel dos fretes filtrados na tela (período, tipo, transportadora e só
// concluídos) com o que foi escolhido na janela do relatório (analise-relatorio.js): as abas (uma só
// com todos, ou uma por transportadora, tipo, cliente ou mês), a aba Resumo na frente (agrupada por
// uma dessas; só com mais de um grupo), a ordem das linhas, a linha de total (em fórmula) e as
// colunas, na ordem escolhida (analise-excel-colunas.js). A biblioteca de planilha (SheetJS,
// js/vendor/) só é baixada na primeira vez.

const ARQUIVO_SHEETJS = "js/vendor/xlsx-0.18.5.full.min.js";

// a tabela começa nesta linha (em cima: título, filtros e uma linha em branco)
const LINHA_CABECALHO_EXCEL = 4;

// como dividir as abas e agrupar o resumo: nome na janela, título do grupo, o
// nome de quem não tem e a chave de cada frete (ROTULO_SEM_TRANSPORTADORA vem de
// analise-calculo.js, que carrega antes)
const DIVISOES_EXCEL = {
    nenhuma: { aba: "Uma aba só, com todos" },
    transportadora: { aba: "Uma aba por transportadora", resumo: "Por transportadora", titulo: "Transportadora", sem: ROTULO_SEM_TRANSPORTADORA, chave: frete => frete.transportadora },
    tipo: { aba: "Uma aba por tipo", resumo: "Por tipo", titulo: "Tipo", sem: "(Sem tipo)", chave: frete => rotuloTipo(frete.tipo) },
    cliente: { aba: "Uma aba por cliente", resumo: "Por cliente", titulo: "Cliente", sem: "(Sem cliente)", chave: frete => frete.detalhe.cliente },
    mes: { aba: "Uma aba por mês", resumo: "Por mês", titulo: "Mês", sem: "(Sem data)", chave: frete => String(frete.data || "").slice(0, 7) }
};

// a ordem das linhas: nome na janela e o que vem antes da data e do horário
const ORDENS_EXCEL = {
    data: { nome: "Data e horário" },
    transportadora: { nome: "Transportadora e data", chave: frete => frete.transportadora || "~" },
    cliente: { nome: "Cliente e data", chave: frete => frete.detalhe.cliente || "~" },
    tipo: { nome: "Tipo e data", chave: frete => rotuloTipo(frete.tipo) },
    valor: { nome: "Maior valor primeiro", numero: frete => frete.valor ?? -Infinity }
};

const NOMES_MESES_EXCEL = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

// aba Resumo: a 1ª coluna é o grupo (transportadora, tipo...); depois as contas
const COLUNAS_EXCEL_RESUMO = [
    { nome: "Fretes", largura: 9, valor: item => item.fretes, soma: true },
    { nome: "Máquinas", largura: 10, valor: item => item.maquinas, soma: true },
    { nome: "Valor dos fretes", largura: 16, valor: item => item.valor, formato: FORMATO_DINHEIRO_EXCEL },
    { nome: "Por nossa conta", largura: 16, valor: item => item.nossoCusto, formato: FORMATO_DINHEIRO_EXCEL },
    { nome: "Por conta do cliente", largura: 19, valor: item => item.valor - item.nossoCusto, formato: FORMATO_DINHEIRO_EXCEL },
    { nome: "Fretes sem valor", largura: 15, valor: item => item.semValor, soma: true }
];

let promessaSheetJS = null;


// baixa a biblioteca uma vez só; falhou, a próxima tentativa baixa de novo
function carregarSheetJS(){

    if(window.XLSX) return Promise.resolve();

    if(!promessaSheetJS){

        promessaSheetJS = new Promise((pronto, falhou) => {

            const script = document.createElement("script");

            script.src = ARQUIVO_SHEETJS;

            script.onload = pronto;

            script.onerror = () => {

                promessaSheetJS = null;

                script.remove();

                falhou(new Error(`Não carregou ${ARQUIVO_SHEETJS}`));
            };

            document.head.appendChild(script);
        });
    }

    return promessaSheetJS;
}


function textoFiltrosExcel(filtro){

    return [
        `Período: ${dataBR(filtro.de)} a ${dataBR(filtro.ate)}`,
        filtro.tipo ? `Tipo: ${rotuloTipo(filtro.tipo)}` : "Todos os tipos",
        filtro.soConcluidos ? "Só concluídos" : "Concluídos e não concluídos (sem os cancelados)"
    ].join(" · ");
}


// título e filtros em cima, a tabela com filtro nos títulos e, com textoTotal,
// o total embaixo: o texto na 1ª coluna e a soma (em fórmula) nas colunas de
// dinheiro e nas marcadas para somar. colunas: [{ nome, largura, valor, formato, soma }]
function abaExcel(titulo, filtro, colunas, itens, textoTotal){

    const inicio = LINHA_CABECALHO_EXCEL - 1;

    const fim = inicio + itens.length;

    const linhas = [
        [titulo],
        [textoFiltrosExcel(filtro)],
        [],
        colunas.map(coluna => coluna.nome),
        ...itens.map(item => colunas.map(coluna => coluna.valor(item) ?? null)),
        ...(textoTotal ? [colunas.map((coluna, indice) => indice === 0 ? textoTotal : null)] : [])
    ];

    const aba = XLSX.utils.aoa_to_sheet(linhas);

    colunas.forEach((coluna, indice) => {

        const letra = XLSX.utils.encode_col(indice);

        if(coluna.formato){

            for(let linha = inicio + 1; linha <= fim; linha++){

                const celula = aba[XLSX.utils.encode_cell({ r: linha, c: indice })];

                if(celula) celula.z = coluna.formato;
            }
        }

        // a 1ª coluna leva o texto do total
        if(textoTotal && indice > 0 && (coluna.formato === FORMATO_DINHEIRO_EXCEL || coluna.soma)){

            aba[XLSX.utils.encode_cell({ r: fim + 1, c: indice })] = {
                t: "n",
                v: somar(itens, item => Number(coluna.valor(item)) || 0),
                f: `SUM(${letra}${inicio + 2}:${letra}${fim + 1})`,
                ...(coluna.formato ? { z: coluna.formato } : {})
            };
        }
    });

    aba["!cols"] = colunas.map(coluna => ({ wch: coluna.largura }));

    aba["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: inicio, c: 0 }, e: { r: fim, c: colunas.length - 1 } }) };

    return aba;
}


// nome de aba: até 31 letras, sem \ / ? * [ ] : e sem repetir
function nomeDeAba(nome, usados){

    const base = nome.replace(/[\\/?*[\]:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 31) || "Fretes";

    let final = base;

    for(let vez = 2; usados.has(final.toLowerCase()); vez++){

        final = `${base.slice(0, 31 - String(vez).length - 3)} (${vez})`;
    }

    usados.add(final.toLowerCase());

    return final;
}


// na ordem da data e do horário
function ordemExcel(a, b){

    return a.data.localeCompare(b.data) ||
        a.detalhe.horario.localeCompare(b.detalhe.horario) ||
        (Number(a.id) || 0) - (Number(b.id) || 0);
}


function ordenarFretesExcel(lista, ordem){

    const escolhida = ORDENS_EXCEL[ordem] || ORDENS_EXCEL.data;

    return [...lista].sort((a, b) =>
        (escolhida.numero ? escolhida.numero(b) - escolhida.numero(a) : 0) ||
        (escolhida.chave ? escolhida.chave(a).localeCompare(escolhida.chave(b), "pt-BR") : 0) ||
        ordemExcel(a, b)
    );
}


// "2026-10" -> "Outubro 2026"
function nomeDoMesExcel(chave){

    const [ano, mes] = chave.split("-").map(Number);

    return NOMES_MESES_EXCEL[mes - 1] ? `${NOMES_MESES_EXCEL[mes - 1]} ${ano}` : chave;
}


// [{ nome, fretes }] de uma divisão. Sem o valor (sem transportadora...) vai por
// último; o mês, pelo calendário; os outros, mais fretes primeiro
function gruposExcel(lista, divisao){

    const regra = DIVISOES_EXCEL[divisao];

    if(!regra?.chave) return [{ nome: "", fretes: lista }];

    return [...agrupar(lista, frete => String(regra.chave(frete) || "").trim())]
        .map(([chave, fretes]) => ({
            chave,
            nome: !chave ? regra.sem : divisao === "mes" ? nomeDoMesExcel(chave) : chave,
            fretes
        }))
        .sort((a, b) =>
            (!a.chave) - (!b.chave) ||
            (divisao === "mes" ? a.chave.localeCompare(b.chave) : b.fretes.length - a.fretes.length) ||
            a.nome.localeCompare(b.nome, "pt-BR")
        );
}


// o que o arquivo vai ter: { resumo: [grupos] ou null, abas: [{ nome, titulo, fretes }] }
// (a janela mostra a prévia com isto)
function partesDoExcel(lista, filtro, opcoes){

    const resumo = opcoes.resumo && opcoes.resumo !== "nenhuma" ? gruposExcel(lista, opcoes.resumo) : [];

    const grupos = gruposExcel(lista, opcoes.abas);

    const soUma = !DIVISOES_EXCEL[opcoes.abas]?.chave;

    return {
        resumo: resumo.length > 1 ? resumo : null,
        abas: grupos.map(grupo => {

            const nome = soUma ? (filtro.transportadora || "Fretes") : grupo.nome;

            return {
                nome,
                titulo: soUma && !filtro.transportadora ? "Fretes" : `Fretes - ${nome}`,
                fretes: ordenarFretesExcel(grupo.fretes, opcoes.ordem)
            };
        })
    };
}


// opcoes: { abas, resumo, ordem, total, colunas: [ids] } (analise-relatorio.js)
function planilhaFretes(lista, filtro, opcoes){

    const livro = XLSX.utils.book_new();

    const usados = new Set();

    const partes = partesDoExcel(lista, filtro, opcoes);

    const colunas = opcoes.colunas.map(colunaExcel).filter(Boolean);

    if(partes.resumo){

        const regra = DIVISOES_EXCEL[opcoes.resumo];

        const itens = partes.resumo.map(grupo => ({ nome: grupo.nome, ...somarFretes(grupo.fretes) }));

        XLSX.utils.book_append_sheet(
            livro,
            abaExcel(
                `Fretes por ${regra.titulo.toLowerCase()}`,
                filtro,
                [{ nome: regra.titulo, largura: 30, valor: item => item.nome }, ...COLUNAS_EXCEL_RESUMO],
                itens,
                opcoes.total ? "Total" : ""
            ),
            nomeDeAba("Resumo", usados)
        );
    }

    partes.abas.forEach(aba => {

        XLSX.utils.book_append_sheet(
            livro,
            abaExcel(aba.titulo, filtro, colunas, aba.fretes, opcoes.total ? `Total: ${plural(aba.fretes.length, "frete", "fretes")}` : ""),
            nomeDeAba(aba.nome, usados)
        );
    });

    return livro;
}


// "Fretes - Transp A - 01-10-2026 a 31-10-2026.xlsx"
function nomeArquivoExcel(filtro){

    const data = (iso) => dataBR(iso).replace(/\//g, "-");

    const transportadora = filtro.transportadora.replace(/[\\/:*?"<>|]/g, " ").trim();

    return ["Fretes", transportadora, `${data(filtro.de)} a ${data(filtro.ate)}`]
        .filter(Boolean)
        .join(" - ") + ".xlsx";
}


// gera e baixa; true se deu certo
async function gerarExcelFretes(lista, filtro, opcoes){

    try{

        await carregarSheetJS();

        XLSX.writeFile(planilhaFretes(lista, filtro, opcoes), nomeArquivoExcel(filtro), { compression: true });

        return true;

    }catch(erro){

        console.error("[analise-fretes] Falha ao gerar o Excel:", erro);

        mostrarToast("Não foi possível gerar o Excel (verifique a conexão e tente de novo)", true);

        return false;
    }
}
