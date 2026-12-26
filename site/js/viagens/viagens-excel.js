// ======================================
// VIAGENS DA TRANSPORTADORA - EXCEL
// ======================================
// O 📥 Excel: as viagens que estão na tela (o mês e os filtros) numa planilha, para fechar o mês com a
// W Rental. Uma linha por viagem (dia, horário, tipo, status, motorista, cliente, equipamento, saída,
// entrega, NFs, referência, o frete, por conta de quem, a parte da W Rental e a do cliente, as fotos
// e se falta o canhoto) e a linha do total embaixo; a cancelada fica na lista, sem frete. A
// biblioteca SheetJS (js/vendor/) só baixa no primeiro clique.
//
// Sem viagem na tela, o botão avisa em vez de ficar desligado: botão desligado engole o toque, e
// tocar nele com o ☰ Menu aberto (celular) não fecharia o menu.


const ARQUIVO_SHEETJS_VIAGENS = "js/vendor/xlsx-0.18.5.full.min.js";

// as colunas de dinheiro (formato 1.234,56 no Excel)
const COLUNAS_REAIS_VIAGENS = ["Frete (R$)", "W Rental (R$)", "Cliente (R$)"];

let promessaSheetJSViagens = null;


// baixa a biblioteca uma vez só; falhou, a próxima tentativa baixa de novo
function carregarSheetJSViagens(){

    if(window.XLSX) return Promise.resolve();

    if(!promessaSheetJSViagens){

        promessaSheetJSViagens = new Promise((pronto, falhou) => {

            const script = document.createElement("script");

            script.src = ARQUIVO_SHEETJS_VIAGENS;

            script.onload = pronto;

            script.onerror = () => {

                promessaSheetJSViagens = null;

                script.remove();

                falhou(new Error(`Não carregou ${ARQUIVO_SHEETJS_VIAGENS}`));
            };

            document.head.appendChild(script);
        });
    }

    return promessaSheetJSViagens;
}


function textoLocalExcelViagens(local){

    return [local.nome, local.endereco].filter(Boolean).join(" - ");
}


// uma linha por viagem (objeto: coluna -> valor)
function linhasExcelViagens(viagens, hoje){

    return viagens.map(viagem => {

        const cancelada = viagemCancelada(viagem);

        const frete = freteDaViagem(viagem);

        const fotos = fotosViagens.get(Number(viagem.id)) || [];

        const canhoto =
            semCanhotoViagem(viagem, fotos, hoje) ? "Falta"
                : precisaCanhotoViagem(viagem, hoje) ? "Ok"
                    : "";

        return {
            "Dia": dataBR(viagem.data),
            "Horário": horarioMotorista(viagem.horario),
            "Tipo": rotuloTipo(viagem.tipo),
            "Status": viagem.status || "",
            "Motorista": motoristaDaViagem(viagem),
            "Cliente": viagem.cliente || "",
            "Equipamento": viagem.plataforma || "",
            "Saída": textoLocalExcelViagens(localMotorista(viagem, "origem")),
            "Entrega": textoLocalExcelViagens(localMotorista(viagem, "destino")),
            "NF de remessa": viagem.nf_remessa || "",
            "NF de retorno": viagem.nf_retorno || "",
            "Referência": [viagem.referencia_recolha, viagem.referencia].map(texto => String(texto || "").trim()).filter(Boolean).join(" / "),
            "Frete (R$)": cancelada ? null : frete.valor,
            "Por conta de": cancelada || frete.valor === null ? "" : textoContaViagem(viagem),
            "W Rental (R$)": cancelada ? null : frete.nossa,
            "Cliente (R$)": cancelada ? null : frete.cliente,
            "Fotos": contagemFotosViagem(fotos),
            "Canhoto": canhoto
        };
    });
}


// a linha do total (só as colunas de dinheiro)
function linhaTotalExcelViagens(linhas){

    const total = { "Dia": "Total" };

    COLUNAS_REAIS_VIAGENS.forEach(coluna => {

        total[coluna] = linhas.reduce((soma, linha) => soma + (linha[coluna] || 0), 0);
    });

    return total;
}


function nomeArquivoExcelViagens(){

    const transportadora = String(dadosViagens?.transportadora?.nome || "transportadora").replace(/[\\/:*?"<>|]+/g, " ").trim();

    return `Viagens ${transportadora} ${dadosViagens?.mes || mesViagens}.xlsx`;
}


async function baixarExcelViagens(){

    const viagens =
        viagensFiltradas(dadosViagens?.viagens || [], {
            motorista: $("viagensMotorista").value,
            soSemCanhoto: $("viagensSoSemCanhoto").checked,
            fotos: fotosViagens,
            hoje: dataISO(0)
        });

    if(!viagens.length) return mostrarToast("Nenhuma viagem na tela para o Excel", true);

    const botao = $("btnExcelViagens");

    botao.disabled = true;

    try{

        await carregarSheetJSViagens();

        const linhas = linhasExcelViagens(viagens, dataISO(0));

        const planilha = XLSX.utils.json_to_sheet([...linhas, linhaTotalExcelViagens(linhas)]);

        const colunas = Object.keys(linhas[0]);

        planilha["!cols"] = colunas.map(coluna => ({ wch: Math.min(45, Math.max(coluna.length + 2, ...linhas.map(linha => String(linha[coluna] ?? "").length + 1))) }));

        // 1.234,56 nas colunas de dinheiro
        COLUNAS_REAIS_VIAGENS.forEach(coluna => {

            const letra = XLSX.utils.encode_col(colunas.indexOf(coluna));

            for(let linha = 2; linha <= linhas.length + 2; linha++){

                const celula = planilha[`${letra}${linha}`];

                if(celula && celula.t === "n") celula.z = "#,##0.00";
            }
        });

        const livro = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(livro, planilha, "Viagens");

        XLSX.writeFile(livro, nomeArquivoExcelViagens());

    }catch(erro){

        console.error("[viagens] Falha ao gerar o Excel:", erro);

        mostrarToast("Não deu para gerar o Excel: confira a internet e tente de novo", true);

    }finally{

        botao.disabled = false;
    }
}
