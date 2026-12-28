// Estoque (estoque.html): a ficha do patrimônio e o 📄 Atualizar folder na página. A ficha de cada
// caso (versão pelo modelo de fábrica, pela marca, faixa do modelo, outra filial, fora do estoque,
// fora do folder), o 📋 Copiar e o folder novo em PDF (gerado aqui, pelo dados-folder.js) lido pelo
// pdf.js de verdade: prévia, publicar, PDF sem tabelas, arquivo que não é PDF, sem folder publicado
// e sem o SQL. A leitura das tabelas do folder, sem navegador, fica no teste-estoque-folder-leitura.
const { pedaco, paginasFolder, gerarPdf, lerNoSite } = require("./dados-folder.js");
const { abrirEstoqueFolder, igual, esperar, buscar, lerPrevia, subirPdf, esperarToast, previaAberta } = require("./apoio-estoque-folder.js");

abrirEstoqueFolder(async ({ confere, abrirPagina, captura }) => {

    // o folder publicado é o que o site lê no folder de mentira
    const { ler, resumo } = lerNoSite();
    const lido = ler(paginasFolder(false));
    const FOLDER = {
        dados: { arquivo: "folder.pdf", maquinas: lido.maquinas, avisos: lido.avisos },
        atualizado_em: "2026-12-08T13:30:00Z",
        atualizado_por: "ana@exemplo.com"
    };
    const PDF_NOVO = gerarPdf(paginasFolder(true));
    const lidoNovo = ler(paginasFolder(true));

    const DATA = "(folder publicado em 08/12/2026)";

    // ----- com o folder publicado -----
    let pagina = await abrirPagina({ folder: FOLDER });

    confere("mostra quando e por quem o folder foi publicado",
        (await pagina.textContent("#folderAtualizado")) === "📄 Folder publicado em 08/12/2026 - 10:30 por ana@exemplo.com: 11 máquinas em 6 modelos.",
        await pagina.textContent("#folderAtualizado"));

    await pagina.fill("#buscaModelo", "WAD26");
    const cartao = await pagina.evaluate(() => ({
        ficha: !!document.querySelector("#resumoEstoque .ficha"),
        titulo: document.querySelector("#resumoEstoque .card-status.busca h3")?.textContent,
        patrimonios: [...document.querySelectorAll("#resumoEstoque .lista-busca .pat")].map(item => item.textContent)
    }));
    confere("a busca de modelo volta a filtrar enquanto digita", !cartao.ficha && cartao.titulo === "WAD26" && igual(cartao.patrimonios, ["WAD2601"]), cartao);

    const fichas = [
        ["versão pelo modelo de fábrica (GS-1930 = GS1930)", "wte8o079", {
            patrimonio: "WTE8O079", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · GENIE GS-1930 (2019)", local: "Itajaí · Pátio Itajaí",
            medidas: ["Altura de trabalho: 7,79 m", "Capacidade: 227 kg, 2 pessoas", "Comprimento x largura: 1,83 x 0,76 m", "Altura retraída: 2,13 m", "Peso: 1.226 kg"],
            origem: `Medidas da GENIE GS1930 no folder ${DATA}.`, copiar: true
        }],
        ["versão que não está no folder: faixa do modelo", "WTE8O081", {
            patrimonio: "WTE8O081", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · DINGLI JCPT0708", local: "Itajaí",
            medidas: ["Altura de trabalho: 7,72 a 7,80 m", "Capacidade: 227 a 230 kg, 2 pessoas", "Comprimento x largura: 1,83 a 1,85 x 0,76 a 0,81 m", "Altura retraída: 2,13 a 2,20 m", "Peso: 1.226 a 1.350 kg"],
            origem: `A versão DINGLI JCPT0708 não está no folder: medidas das 3 versões do WTE8O ${DATA}.`, copiar: true
        }],
        ["versão pela marca (a linha sem nome da LGMG)", "WTE8O090", {
            patrimonio: "WTE8O090", situacao: "Disponível", maquina: "Tesoura elétrica WTE8O · LGMG AS0808", local: "Itajaí",
            medidas: ["Altura de trabalho: 7,80 m", "Capacidade: 230 kg, 2 pessoas", "Comprimento x largura: 1,85 x 0,81 m", "Altura retraída: 2,20 m", "Peso: 1.350 kg"],
            origem: `Medidas da LGMG do WTE8O no folder (pela marca) ${DATA}.`, copiar: true
        }],
        ["sem marca nem modelo de fábrica: faixa do modelo", "WTE10003", {
            patrimonio: "WTE10003", situacao: "Disponível", maquina: "Tesoura elétrica WTE10", local: "Itajaí",
            medidas: ["Altura de trabalho: 9,92 a 12,00 m", "Capacidade: 320 a 454 kg, 2 a 3 pessoas", "Comprimento x largura: 2,44 a 2,48 x 0,81 a 1,17 m", "Altura retraída: 2,26 a 2,40 m", "Peso: 2.267 a 2.700 kg"],
            origem: `Medidas das 3 versões do WTE10 no folder ${DATA}.`, copiar: true
        }],
        ["locada: cliente, retorno e alcance", "WAE12005", {
            patrimonio: "WAE12005", situacao: "Locado", maquina: "Articulada elétrica WAE12 · JLG E300AJP", local: "Itajaí · Obra Alfa · Retorno: 20/12/2026",
            medidas: ["Altura de trabalho: 11,00 m", "Alcance horizontal: 6,50 m", "Capacidade: 200 kg, 2 pessoas", "Comprimento x largura: 3,94 x 1,50 m", "Altura retraída: 2,00 m", "Peso: 7.300 kg"],
            origem: `Medidas da JLG E300A JP no folder ${DATA}.`, copiar: true
        }],
        ["modelo fora do folder: sem medidas e sem copiar", "WAD2601", {
            patrimonio: "WAD2601", situacao: "Manutenção", maquina: "Articulada diesel WAD26", local: "Itajaí",
            medidas: [], origem: `O modelo deste patrimônio não está no folder ${DATA}.`, copiar: false
        }],
        ["da outra filial", "WQ8012", {
            patrimonio: "WQ8012", situacao: "Disponível", maquina: "Plataforma individual WQ8 · HAULOTTE QUICK UP 8 (2021)", local: "Joinville",
            medidas: ["Altura de trabalho: 8,00 m", "Capacidade: 136 kg", "Comprimento x largura: 1,40 x 0,74 m", "Altura retraída: 1,98 m", "Peso: 450 kg"],
            origem: `Medidas da HAULOTTE QUICK UP 8 no folder ${DATA}.`, copiar: true
        }],
        ["fora do estoque publicado: só o folder", "WTE12R999", {
            patrimonio: "WTE12R999", situacao: "", maquina: "Tesoura elétrica WTE12R", local: "Não está no último estoque publicado.",
            medidas: ["Altura de trabalho: 12,00 m", "Capacidade: 450 kg, 4 pessoas", "Comprimento x largura: 3,80 x 2,30 m", "Altura retraída: 2,60 m", "Peso: 4.900 kg"],
            origem: `Medidas do WTE12R no folder ${DATA}.`, copiar: true
        }]
    ];
    for(const [nome, busca, esperado] of fichas){
        const ficha = await buscar(pagina, busca);
        confere(`ficha: ${nome}`, igual(ficha, esperado), ficha);
    }

    confere("modelo do folder sem número não é ficha", (await buscar(pagina, "WTE12R")) === null);

    await buscar(pagina, "WTE8O079");
    await pagina.screenshot({ path: captura("42-estoque-ficha.png") });
    await pagina.click(".btn-copiar-ficha");
    const copiado = await esperar(pagina, () => window.__copiado);
    confere("📋 Copiar: patrimônio, máquina e medidas (sem cliente)", copiado === [
        "*WTE8O079* - Tesoura elétrica WTE8O", "GENIE GS-1930 (2019)", "Altura de trabalho: 7,79 m", "Capacidade: 227 kg, 2 pessoas",
        "Comprimento x largura: 1,83 x 0,76 m", "Altura retraída: 2,13 m", "Peso: 1.226 kg"
    ].join("\n"), copiado);
    confere("📋 Copiar avisa", await esperarToast(pagina, "Ficha copiada"));

    await pagina.fill("#buscaModelo", "");
    confere("busca vazia volta ao estoque inteiro", await pagina.evaluate(() => !!document.querySelector("#resumoEstoque .card-status.disponivel") && !document.querySelector("#resumoEstoque .ficha")));

    // o folder novo, em PDF
    await subirPdf(pagina, "folder-novo.pdf", PDF_NOVO);
    confere("PDF do folder abre a prévia", await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto")));
    const previa = await lerPrevia(pagina);
    confere("prévia: quantas máquinas e modelos",
        previa.texto === "PRÉVIA DO FOLDER (folder-novo.pdf): 12 máquinas em 6 modelos. Confira e clique em Publicar para a ficha do patrimônio usar (substitui o folder atual).",
        previa.texto);
    confere("prévia: o que muda, estoque x folder e avisos", igual(previa.blocos, [
        ["O que muda", [
            "Novas no folder (2): WQ9 HAULOTTE QUICK UP 9, WQ9 GENIE QS-9",
            "Saíram do folder (1): WAE16R LGMG A16JE",
            "Medidas que mudaram (1): WTE8O GENIE GS1930: peso 1.226 kg → 1.250 kg"
        ]],
        ["Estoque x folder", [
            "Estoque de Itajaí e Joinville: 7 máquinas. 3 acham a versão pelo modelo de fábrica e 1 pela marca.",
            "Sem a versão no folder (a ficha mostra as medidas do modelo, de ... a ...): DINGLI JCPT0708 (1), WTE10 sem marca (1)",
            "Modelo que não está no folder: WAD26 (1)"
        ]],
        ["Avisos da leitura", lidoNovo.avisos]
    ]), previa.blocos);
    await pagina.screenshot({ path: captura("43-estoque-folder-previa.png") });

    await pagina.click("#btnPublicarFolder");
    confere("publicar fecha a prévia", await esperar(pagina, () => document.querySelector("#faixaPreviaFolder").classList.contains("oculto")));
    const gravado = await pagina.evaluate(() => window.__upserts);
    confere("publicar grava a linha 1 com quem publicou", gravado.length === 1 && gravado[0].linha.id === 1 && gravado[0].opcoes.onConflict === "id" &&
        gravado[0].linha.atualizado_por === "teste@exemplo.com" && gravado[0].linha.dados.arquivo === "folder-novo.pdf", gravado.map(g => ({ ...g.linha, dados: undefined, opcoes: g.opcoes })));
    confere("o PDF lido no navegador dá as mesmas máquinas e avisos da leitura direta",
        igual(gravado[0].linha.dados.maquinas, lidoNovo.maquinas) && igual(gravado[0].linha.dados.avisos, lidoNovo.avisos),
        (gravado[0].linha.dados.maquinas || []).map(resumo));
    confere("publicar avisa", await esperarToast(pagina, "Folder publicado"));
    const linhaFolder = await pagina.textContent("#folderAtualizado");
    confere("depois de publicar mostra o folder novo",
        /^📄 Folder publicado em \d{2}\/\d{2}\/\d{4} - \d{2}:\d{2} por teste@exemplo\.com: 12 máquinas em 6 modelos\.$/.test(linhaFolder), linhaFolder);
    confere("a ficha já usa o folder novo", (await buscar(pagina, "WTE8O079")).medidas.includes("Peso: 1.250 kg"));

    await subirPdf(pagina, "proposta.pdf", gerarPdf([[pedaco("Proposta de locação", 300, 500, 12)]]));
    confere("PDF sem as tabelas avisa", await esperarToast(pagina, "Não achei as tabelas de máquinas nesse PDF. É o folder das plataformas?"));
    await subirPdf(pagina, "quebrado.pdf", Buffer.from("isto não é um PDF"));
    confere("arquivo que não é PDF avisa (em português)", await esperarToast(pagina, "Não foi possível ler esse PDF. É o folder das plataformas?"));
    confere("PDF errado não abre prévia", !(await previaAberta(pagina)));

    await pagina.setViewportSize({ width: 390, height: 800 });
    await buscar(pagina, "WAE12005");
    confere("no celular a ficha cabe na tela", await pagina.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await pagina.screenshot({ path: captura("44-estoque-ficha-celular.png"), fullPage: true });
    await pagina.close();

    // ----- nenhum folder publicado ainda -----
    pagina = await abrirPagina({ folder: null });
    confere("sem folder: avisa para subir o PDF",
        (await pagina.textContent("#folderAtualizado")) === "📄 Nenhum folder publicado: suba o PDF para a ficha do patrimônio mostrar as medidas.");
    let ficha = await buscar(pagina, "WTE8O079");
    confere("sem folder: a ficha mostra o estoque e explica",
        ficha && ficha.maquina === "Tesoura elétrica WTE8 · GENIE GS-1930 (2019)" && !ficha.medidas.length && !ficha.copiar &&
            ficha.origem === "As medidas vêm do folder: suba o PDF dele em 📄 Atualizar folder.", ficha);
    await subirPdf(pagina, "folder.pdf", PDF_NOVO);
    await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto"));
    confere("sem folder: a prévia diz que é o primeiro", igual((await lerPrevia(pagina)).blocos[0], ["O que muda", ["Primeiro folder publicado."]]));
    await pagina.click("#faixaPreviaFolder .btn-cancelar");
    confere("Cancelar fecha a prévia sem gravar",
        !(await previaAberta(pagina)) && (await pagina.evaluate(() => window.__upserts.length)) === 0);
    await pagina.close();

    // ----- sem o SQL do folder -----
    pagina = await abrirPagina({ folder: null, erroFolder: { code: "PGRST205", message: "Could not find the table 'public.folder_plataformas' in the schema cache" } });
    confere("sem o SQL: avisa e a página funciona",
        (await pagina.textContent("#folderAtualizado")) === "📄 Folder: falta rodar o SQL do folder no Supabase.");
    ficha = await buscar(pagina, "WTE8O079");
    confere("sem o SQL: a ficha explica", ficha && !ficha.medidas.length && ficha.origem === "As medidas vêm do folder: falta rodar o SQL do folder no Supabase.", ficha);
    await subirPdf(pagina, "folder.pdf", PDF_NOVO);
    await esperar(pagina, () => !document.querySelector("#faixaPreviaFolder").classList.contains("oculto"));
    await pagina.click("#btnPublicarFolder");
    confere("sem o SQL: publicar avisa para rodar o SQL", await esperarToast(pagina, "O folder precisa do SQL novo: rode o SQL no Supabase"));
    confere("sem o SQL: a prévia continua aberta", await previaAberta(pagina));
    await pagina.close();

});
