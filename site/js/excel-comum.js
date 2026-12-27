// ======================================
// EXCEL - A BIBLIOTECA SÓ QUANDO PRECISA
// ======================================
// Baixa a biblioteca de planilha (SheetJS, js/vendor/, uns 860 KB) só na primeira vez que a página usa o Excel: o 📥 Excel da Análise de fretes e das Viagens e a planilha que o Estoque lê. Abrir a página não baixa nada; se falhar (sem internet), a próxima tentativa baixa de novo.

const ARQUIVO_SHEETJS = "js/vendor/xlsx-0.18.5.full.min.js";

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
