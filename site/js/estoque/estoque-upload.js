// ======================================
// ESTOQUE - UPLOAD E PUBLICAÇÃO
// ======================================
// Ler o Excel, prévia e publicar. A planilha com todas as filiais (coluna da filial,
// estoque-filiais.js) mostra a prévia de todas juntas e publica cada filial na linha dela (as que
// não estão na planilha ficam como estão; as que a pessoa não vê ficam de fora). A planilha de uma
// filial só vai para a filial escolhida no topo. A biblioteca que lê a planilha só baixa quando a
// pessoa escolhe o arquivo (excel-comum.js): abrir o estoque não baixa os 860 KB dela.
//
// Antes do SQL das filiais novas, o banco só aceita Itajaí e Joinville: as outras dão erro, e o
// aviso diz quais ficaram sem publicar.

// a prévia separada por filial ({ ITAJAI: resumo }), null = planilha de uma filial só
let previaPorFilial = null;


// ======================================
// UPLOAD (lê o Excel e mostra a prévia)
// ======================================

async function lerArquivo(evento){

    const arquivo = evento.target.files[0];

    // permite escolher o mesmo arquivo de novo depois
    evento.target.value = "";

    if(!arquivo) return;

    // a biblioteca de planilha só baixa agora, na primeira planilha (excel-comum.js)
    try{

        await carregarSheetJS();

    }catch(erro){

        console.error("[estoque] Falha ao baixar a leitura do Excel:", erro);

        return mostrarToast("Não deu para abrir a leitura do Excel: confira a internet e tente de novo", true);
    }

    let previa;

    try{

        const buffer = await arquivo.arrayBuffer();

        const planilha =
            XLSX.read(buffer, { type: "array" });

        const aba =
            planilha.Sheets[planilha.SheetNames[0]];

        const linhas =
            XLSX.utils.sheet_to_json(
                aba,
                { header: 1, raw: true, defval: "" }
            );

        // a primeira linha lida nem sempre é a 1 do Excel
        const primeiraLinha =
            XLSX.utils.decode_range(aba["!ref"] || "A1").s.r + 1;

        previa =
            resumirEstoque(linhas, arquivo.name, primeiraLinha);

    }catch(erro){

        console.error("[estoque] Falha ao ler arquivo:", erro);

        return mostrarToast(
            erro.message || "Não foi possível ler o arquivo",
            true
        );
    }

    const porFilial = previa.comFilial ? separarPorFilial(previa) : null;

    if(!porFilial && filialAtual === FILIAL_TODAS){

        return mostrarToast(
            "Esta planilha não diz a filial de cada máquina (coluna Filial): escolha a filial no alto antes de enviar.",
            true
        );
    }

    // a prévia de várias filiais aparece em "Todas as filiais" (a do topo carrega por trás)
    if(porFilial && filialAtual !== FILIAL_TODAS && filiaisVisiveis().length > 1){

        mudarFilialAtual(FILIAL_TODAS);

        carregarResumoPublicado(true);
    }

    previaAtual = previa;

    previaPorFilial = porFilial;

    $("estoqueAtualizado").innerText =
        "PRÉVIA, ainda não publicada";

    $("textoPrevia").innerText =
        porFilial ? textoPreviaFiliais(previa, porFilial) :
        `Arquivo: ${previa.arquivo}. Será publicado no estoque de ${FILIAIS[filialAtual].nome}. Confira os números e clique em Publicar para todos verem (substitui o resumo atual).`;

    $("faixaPrevia").classList.remove("oculto");

    desenharResumo(previaAtual);

    mostrarAvisosEstoque(previaAtual.avisos);
}


// "Arquivo: X, com 3 filiais: Itajaí (323), Joinville (58) e Curitiba (120). ..."
function textoPreviaFiliais(previa, porFilial){

    const chaves = Object.keys(porFilial);

    const lista = chaves.map(chave => `${nomeFilial(chave)} (${totalDoResumo(porFilial[chave])})`).join(", ");

    const semAcesso = chaves.filter(chave => !temFilial(chave)).map(nomeFilial);

    return [
        `Arquivo: ${previa.arquivo}, com ${chaves.length} ${chaves.length === 1 ? "filial" : "filiais"}: ${lista}.`,
        "Ao publicar, cada filial troca o resumo dela (as que não estão na planilha ficam como estão).",
        semAcesso.length ? `Você não tem acesso a ${semAcesso.join(", ")}: ${semAcesso.length === 1 ? "fica" : "ficam"} de fora.` : "",
        "Confira os números e clique em Publicar."
    ].filter(Boolean).join(" ");
}


function cancelarPrevia(){

    previaPorFilial = null;

    mostrarPublicado();
}


// ======================================
// PUBLICAR (sobrescreve o resumo de cada filial)
// ======================================

// o banco recusou a filial: antes do SQL das filiais novas, só Itajaí e Joinville entram
function motivoErroPublicar(erro){

    const texto = String(erro?.message || erro || "");

    return ["23514", "42501"].includes(erro?.code) || /check constraint|row-level security/i.test(texto)
        ? "o banco ainda não aceita esta filial: falta o SQL das filiais"
        : texto || "erro desconhecido";
}


async function publicarUmaFilial(filial, dados, email){

    const { data, error } =
        await supabaseClient
            .from("resumo_estoque")
            .upsert(
                {
                    id: FILIAIS[filial].id,
                    dados,
                    atualizado_por: email
                },
                { onConflict: "id" }
            )
            .select("dados, atualizado_em, atualizado_por")
            .single();

    if(error) throw error;

    estoqueDasFiliais[filial] = data.dados;

    return data;
}


async function publicarResumo(){

    if(!previaAtual) return;

    const botao = $("btnPublicar");

    botao.disabled = true;

    const envios =
        previaPorFilial
            ? Object.entries(previaPorFilial).filter(([chave]) => temFilial(chave))
            : [[filialAtual, previaAtual]];

    const publicadas = [];

    const falhas = [];

    try{

        const { data: sessao } =
            await supabaseClient.auth.getSession();

        const email =
            sessao?.session?.user?.email || "";

        for(const [filial, dados] of envios){

            try{

                const linha = await publicarUmaFilial(filial, dados, email);

                publicadas.push(filial);

                if(filial === filialAtual) resumoPublicado = linha;

            }catch(erro){

                console.error(`[estoque] Falha ao publicar ${filial}:`, erro);

                falhas.push(`${nomeFilial(filial)} (${motivoErroPublicar(erro)})`);
            }
        }

    }catch(erro){

        console.error("[estoque] Falha ao publicar:", erro);

        falhas.push(motivoErroPublicar(erro));

    }finally{

        botao.disabled = false;
    }

    if(!publicadas.length){

        return mostrarToast(`Erro ao publicar o resumo: ${falhas.join("; ")}`, true);
    }

    previaPorFilial = null;

    // "Todas as filiais" junta de novo, com o que acabou de entrar
    if(filialAtual === FILIAL_TODAS){

        previaAtual = null;

        await carregarResumoPublicado(false);

    }else{

        mostrarPublicado();
    }

    const nomes = publicadas.map(nomeFilial).join(", ");

    mostrarToast(
        falhas.length
            ? `Publicado: ${nomes}. Não publicado: ${falhas.join("; ")}.`
            : `Resumo publicado (${nomes})`,
        falhas.length > 0
    );
}
