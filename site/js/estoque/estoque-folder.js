// ======================================
// ESTOQUE - FOLDER DAS PLATAFORMAS
// ======================================
// O 📄 Atualizar folder: escolhe o PDF do folder, o site lê as tabelas e mostra a prévia (quantas
// máquinas e modelos, o que mudou desde o folder publicado, como as máquinas do estoque acham a
// versão delas no folder e os avisos da leitura); ✅ Publicar grava para todos (substitui o
// anterior) e a ficha do patrimônio passa a usar. Mostra também quando e por quem o folder em uso
// foi publicado. Sem o SQL do folder, a página funciona e avisa.
//
// Tabela folder_plataformas: uma linha só (id 1), com { arquivo, maquinas, avisos } em dados; o
// banco preenche atualizado_em e atualizado_por. O nome dela (TABELA_FOLDER) e a versão de cada
// patrimônio no folder ficam em folder-plataformas.js, que a agenda também usa.

// medidas comparadas na prévia
const MEDIDAS_FOLDER = ["altura", "comprimento", "largura", "alturaRetraida", "carga", "pessoas", "alcance", "peso"];

// itens de cada lista da prévia antes do "e mais"
const LIMITE_LISTA_FOLDER = 12;

let folderPublicado = null;

let folderSemTabela = false;

let previaFolder = null;


const semTabelaFolder = (erro) => ["42P01", "PGRST205"].includes(erro?.code);


async function carregarFolderPublicado(){

    const { data, error } =
        await supabaseClient
            .from(TABELA_FOLDER)
            .select("dados, atualizado_em, atualizado_por")
            .eq("id", 1)
            .maybeSingle();

    if(error){

        folderSemTabela = semTabelaFolder(error);

        (folderSemTabela ? console.warn : console.error)("[estoque] Falha ao carregar o folder:", error.message || error);

    }else{

        folderSemTabela = false;

        folderPublicado = data;
    }

    mostrarFolderPublicado();

    if(textoBusca() && dadosExibidos) desenharResumo(dadosExibidos);
}


function mostrarFolderPublicado(){

    const campo = $("folderAtualizado");

    if(folderSemTabela){

        campo.innerText = "📄 Folder: falta rodar o SQL do folder no Supabase.";

    }else if(!folderPublicado){

        campo.innerText = "📄 Nenhum folder publicado: suba o PDF para a ficha do patrimônio mostrar as medidas.";

    }else{

        const maquinas = folderPublicado.dados?.maquinas || [];

        const por = folderPublicado.atualizado_por ? ` por ${folderPublicado.atualizado_por}` : "";

        campo.innerText =
            `📄 Folder publicado em ${formatarDataHora(folderPublicado.atualizado_em)}${por}: ` +
            `${maquinas.length} máquinas em ${new Set(maquinas.map(maquina => maquina.modelo)).size} modelos.`;
    }
}


function escolherFolder(){

    $("arquivoFolder").click();
}


async function lerArquivoFolder(){

    const campo = $("arquivoFolder");

    const arquivo = campo.files[0];

    // permite escolher o mesmo arquivo de novo depois
    campo.value = "";

    if(!arquivo) return;

    mostrarToast("Lendo o folder...");

    try{

        const lido = lerFolder(await itensDoPdf(arquivo));

        if(!lido.maquinas.length){

            return mostrarToast("Não achei as tabelas de máquinas nesse PDF. É o folder das plataformas?", true);
        }

        previaFolder = { arquivo: arquivo.name, maquinas: lido.maquinas, avisos: lido.avisos };

    }catch(erro){

        console.error("[estoque] Falha ao ler o folder:", erro);

        const texto =
            erro?.message === ERRO_LEITOR_PDF ? ERRO_LEITOR_PDF : "Não foi possível ler esse PDF. É o folder das plataformas?";

        return mostrarToast(texto, true);
    }

    mostrarPreviaFolder();
}


// "WAE18 SINOBOOM AB16EJ" e, para as repetidas (mesmo nome), a ordem delas
function chavesDoFolder(maquinas){

    const vistas = {};

    return maquinas.map(maquina => {

        const chave = [maquina.modelo, chaveNomeFolder(maquina.fabricante), chaveNomeFolder(maquina.modeloFabrica)].join("|");

        vistas[chave] = (vistas[chave] || 0) + 1;

        return [chave + "#" + vistas[chave], maquina];
    });
}


function valorMedidaFolder(campo, valor){

    if(valor == null) return "(vazio)";

    if(campo === "pessoas") return String(valor);

    return QUILOS_FOLDER.includes(campo) ? `${textoQuilos(valor)} kg` : `${textoMetros(valor)} m`;
}


function listaFolder(itens){

    const resto = itens.length - LIMITE_LISTA_FOLDER;

    return itens.slice(0, LIMITE_LISTA_FOLDER).join(", ") + (resto > 0 ? ` e mais ${resto}` : "");
}


// o que mudou do folder publicado para o novo: [textos]
function mudancasDoFolder(antes, depois){

    if(!antes) return ["Primeiro folder publicado."];

    const velhas = new Map(chavesDoFolder(antes));

    const novas = new Map(chavesDoFolder(depois));

    const entraram = [...novas].filter(([chave]) => !velhas.has(chave)).map(([, maquina]) => nomeMaquinaFolder(maquina));

    const sairam = [...velhas].filter(([chave]) => !novas.has(chave)).map(([, maquina]) => nomeMaquinaFolder(maquina));

    const mudaram = [...novas]
        .filter(([chave]) => velhas.has(chave))
        .map(([chave, maquina]) => {

            const velha = velhas.get(chave);

            const campos = MEDIDAS_FOLDER
                .filter(campo => velha[campo] !== maquina[campo])
                .map(campo => `${NOMES_COLUNAS_FOLDER[campo]} ${valorMedidaFolder(campo, velha[campo])} → ${valorMedidaFolder(campo, maquina[campo])}`);

            return campos.length ? `${nomeMaquinaFolder(maquina)}: ${campos.join(", ")}` : "";
        })
        .filter(Boolean);

    const textos = [];

    if(entraram.length) textos.push(`Novas no folder (${entraram.length}): ${listaFolder(entraram)}`);

    if(sairam.length) textos.push(`Saíram do folder (${sairam.length}): ${listaFolder(sairam)}`);

    if(mudaram.length) textos.push(`Medidas que mudaram (${mudaram.length}): ${listaFolder(mudaram)}`);

    return textos.length ? textos : ["Nada mudou desde o folder publicado."];
}


// como as máquinas do estoque publicado acham a versão delas no folder novo: [textos]
function estoqueNoFolder(maquinas){

    const filiais = Object.entries(estoqueDasFiliais).filter(([, dados]) => dados);

    const contagem = { modelo: 0, marca: 0 };

    const semVersao = {};

    const foraDoFolder = {};

    let total = 0;

    filiais.forEach(([, dados]) => {

        Object.values(dados.status || {}).forEach(modelos => Object.entries(modelos).forEach(([modelo, lista]) => lista.forEach(item => {

            total++;

            const versao = versaoNoFolder(item, maquinas);

            if(versao.como){

                contagem[versao.como]++;

            }else{

                const destino = versao.versoes.length ? semVersao : foraDoFolder;

                // sem a versão: a marca e o modelo de fábrica; fora do folder: o modelo do estoque
                const nome = versao.versoes.length
                    ? [item.m, item.f].filter(Boolean).join(" ") || `${versao.codigo} sem marca`
                    : modelo;

                destino[nome] = (destino[nome] || 0) + 1;
            }
        })));
    });

    if(!total) return [];

    const nomes = filiais.map(([filial]) => FILIAIS[filial].nome).join(" e ");

    const contados = (mapa) => Object.entries(mapa).sort((a, b) => b[1] - a[1]).map(([nome, quantidade]) => `${nome} (${quantidade})`);

    const textos = [
        `Estoque de ${nomes}: ${total} máquinas. ${contagem.modelo} acham a versão pelo modelo de fábrica e ${contagem.marca} pela marca.`
    ];

    if(Object.keys(semVersao).length){

        textos.push(`Sem a versão no folder (a ficha mostra as medidas do modelo, de ... a ...): ${listaFolder(contados(semVersao))}`);
    }

    if(Object.keys(foraDoFolder).length){

        textos.push(`Modelo que não está no folder: ${listaFolder(contados(foraDoFolder))}`);
    }

    return textos;
}


function mostrarPreviaFolder(){

    const maquinas = previaFolder.maquinas;

    $("textoPreviaFolder").innerText =
        `PRÉVIA DO FOLDER (${previaFolder.arquivo}): ${maquinas.length} máquinas em ${new Set(maquinas.map(maquina => maquina.modelo)).size} modelos. ` +
        "Confira e clique em Publicar para a ficha do patrimônio usar (substitui o folder atual).";

    const blocos = [
        ["O que muda", mudancasDoFolder(folderPublicado?.dados?.maquinas, maquinas)],
        ["Estoque x folder", estoqueNoFolder(maquinas)],
        ["Avisos da leitura", previaFolder.avisos]
    ].filter(([, textos]) => textos.length);

    $("detalhesPreviaFolder").innerHTML = blocos
        .map(([titulo, textos]) => `<b>${titulo}</b><ul>${textos.map(texto => `<li>${escaparHtml(texto)}</li>`).join("")}</ul>`)
        .join("");

    $("faixaPreviaFolder").classList.remove("oculto");
}


function cancelarPreviaFolder(){

    previaFolder = null;

    $("faixaPreviaFolder").classList.add("oculto");

    $("detalhesPreviaFolder").innerHTML = "";
}


async function publicarFolder(){

    if(!previaFolder) return;

    const botao = $("btnPublicarFolder");

    botao.disabled = true;

    try{

        const { data: sessao } = await supabaseClient.auth.getSession();

        const { data, error } =
            await supabaseClient
                .from(TABELA_FOLDER)
                .upsert(
                    { id: 1, dados: previaFolder, atualizado_por: sessao?.session?.user?.email || "" },
                    { onConflict: "id" }
                )
                .select("dados, atualizado_em, atualizado_por")
                .single();

        if(error) throw error;

        folderPublicado = data;

        folderSemTabela = false;

        cancelarPreviaFolder();

        mostrarFolderPublicado();

        if(textoBusca() && dadosExibidos) desenharResumo(dadosExibidos);

        mostrarToast("Folder publicado");

    }catch(erro){

        const semSql = semTabelaFolder(erro);

        (semSql ? console.warn : console.error)("[estoque] Falha ao publicar o folder:", erro?.message || erro);

        mostrarToast(semSql ? "O folder precisa do SQL novo: rode o SQL no Supabase" : "Erro ao publicar o folder", true);

    }finally{

        botao.disabled = false;
    }
}
