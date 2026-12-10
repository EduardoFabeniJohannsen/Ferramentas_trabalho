// ======================================
// ESTOQUE - PDF DO FOLDER
// ======================================
// Abre o PDF do folder no próprio navegador (o arquivo não sobe para lugar nenhum) e devolve os
// pedaços de texto de cada página, com a posição, para estoque-folder-leitura.js montar as
// tabelas. O leitor de PDF (pdf.js, em js/vendor/) só baixa na primeira vez que alguém escolhe um
// folder: quem só consulta o estoque não espera por ele.
//
// O pdf.js 3.11 é o último que funciona sem módulos (o site não usa). Só lê o texto, sem desenhar
// a página, e com o isEvalSupported desligado (a CSP do site também não deixa rodar código montado
// na hora).

const LEITOR_PDF = "js/vendor/pdf-3.11.174.min.js";

const LEITOR_PDF_TRABALHO = "js/vendor/pdf.worker-3.11.174.min.js";

// os outros erros vêm do pdf.js, em inglês: a tela troca por uma mensagem só
const ERRO_LEITOR_PDF = "Não foi possível baixar o leitor de PDF (verifique a internet)";

let leitorPdfCarregando = null;


function carregarLeitorPdf(){

    if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);

    if(!leitorPdfCarregando){

        leitorPdfCarregando = new Promise((resolve, reject) => {

            const script = document.createElement("script");

            script.src = LEITOR_PDF;

            script.onload = () => {

                window.pdfjsLib.GlobalWorkerOptions.workerSrc = LEITOR_PDF_TRABALHO;

                resolve(window.pdfjsLib);
            };

            script.onerror = () => {

                // tenta de novo na próxima vez
                leitorPdfCarregando = null;

                reject(new Error(ERRO_LEITOR_PDF));
            };

            document.head.appendChild(script);
        });
    }

    return leitorPdfCarregando;
}


// arquivo (File) -> [[{ s, x, y, w, h }]] uma lista por página
async function itensDoPdf(arquivo){

    const pdfjs = await carregarLeitorPdf();

    const documento =
        await pdfjs.getDocument({
            data: new Uint8Array(await arquivo.arrayBuffer()),
            isEvalSupported: false,
            disableFontFace: true,
            verbosity: 0
        }).promise;

    try{

        const paginas = [];

        for(let numero = 1; numero <= documento.numPages; numero++){

            const pagina = await documento.getPage(numero);

            const conteudo = await pagina.getTextContent();

            paginas.push(
                conteudo.items
                    .filter(item => item.str)
                    .map(item => ({
                        s: item.str,
                        x: item.transform[4],
                        y: item.transform[5],
                        w: item.width,
                        h: Math.hypot(item.transform[2], item.transform[3])
                    }))
            );
        }

        return paginas;

    }finally{

        documento.destroy();
    }
}
