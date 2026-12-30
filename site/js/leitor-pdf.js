// ======================================
// LEITOR DE PDF (pdf.js)
// ======================================
// O pdf.js (em js/vendor/) para quem abre PDF no próprio navegador: o 📄 Atualizar folder do
// estoque (lê o texto das tabelas), o ✍️ Assinar na tela da Minhas entregas (mostra a NF e
// carimba a assinatura no canhoto dela) e o CNPJ do cliente lido da NF de remessa, na Agenda e na
// Viagens (nf-cnpj.js). Só baixa na primeira vez que alguém precisa: quem só consulta a página não
// espera por ele. Sem internet, não baixa (avisa com ERRO_LEITOR_PDF).
//
// O pdf.js 3.11 é o último que funciona sem módulos (o site não usa), e abre com o
// isEvalSupported desligado (a CSP do site não deixa rodar código montado na hora).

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

                script.remove();

                reject(new Error(ERRO_LEITOR_PDF));
            };

            document.head.appendChild(script);
        });
    }

    return leitorPdfCarregando;
}


// os bytes do PDF (Blob, File ou Uint8Array) -> o documento do pdf.js (feche com destroy());
// opcoes vão para o getDocument (o estoque, que só lê o texto, desliga as fontes)
async function abrirPdf(arquivo, opcoes = {}){

    const pdfjs = await carregarLeitorPdf();

    const dados = arquivo instanceof Uint8Array ? arquivo : new Uint8Array(await arquivo.arrayBuffer());

    return pdfjs.getDocument({ data: dados, isEvalSupported: false, verbosity: 0, ...opcoes }).promise;
}
