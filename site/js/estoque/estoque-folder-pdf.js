// ======================================
// ESTOQUE - PDF DO FOLDER
// ======================================
// Abre o PDF do folder no próprio navegador (o arquivo não sobe para lugar nenhum) e devolve os
// pedaços de texto de cada página, com a posição, para estoque-folder-leitura.js montar as
// tabelas. O leitor de PDF (pdf.js, leitor-pdf.js) só baixa na primeira vez que alguém escolhe um
// folder: quem só consulta o estoque não espera por ele.
//
// Só lê o texto, sem desenhar a página.

// arquivo (File) -> [[{ s, x, y, w, h }]] uma lista por página
async function itensDoPdf(arquivo){

    // só o texto: sem carregar as fontes
    const documento = await abrirPdf(arquivo, { disableFontFace: true });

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
