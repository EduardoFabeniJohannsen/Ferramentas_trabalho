// ======================================
// VIAGENS DA TRANSPORTADORA - ORDENS DE COMPRA (DADOS)
// ======================================
// As ordens de compra (OCs) da transportadora do login, os fretes da W Rental ainda sem OC e os fretes do
// cliente que ela já cobrou, pela função ocs_da_transportadora (a transportadora não lê as tabelas); e o
// que ela grava: a OC com os fretes dela (salvar_oc_transportadora, tudo ou nada, um frete em uma OC só),
// apagar a OC e o ✅ Já cobrei (marcar_frete_cobrado). O PDF vai para o bucket ocs-transportadoras, na
// pasta da transportadora: sobe antes de gravar, e sai se a gravação falhar. O admin usa a do "Ver como".
//
// Lê junto com as viagens (viagens-dados.js), sem atrasar a lista: os cartões mostram a OC e o cobrado
// quando chega. Sem o SQL no banco, a aba avisa e os cartões ficam como eram.


const DIAS_FRETES_SEM_OC = configuracao("DIAS_FRETES_SEM_OC");

const BUCKET_OCS = "ocs-transportadoras";

// { transportadora, ocs: [{ id, numero, emissao, total, nf, caminho, fretes }], semOc: [fretes],
// cobrados: Map(id -> { nf, em }), ocDoFrete: Map(id -> número) }; null = ainda não leu
let ocsViagens = null;

// "" | "carregando" | "erro" | "sem-sql"
let situacaoOcs = "carregando";

// só a leitura mais nova vale
let leituraOcs = 0;


function faltaSqlOcs(erro){

    return ["PGRST202", "42883"].includes(erro?.code) || /could not find the function/i.test(String(erro?.message || ""));
}


// a transportadora que o admin escolheu; o login dela não manda (o banco usa a do login)
function quemOcs(){

    return adminNaPaginaViagens ? { p_transportadora_id: verComoViagens() } : {};
}


function arrumarOcs(data){

    const ocs = Array.isArray(data.ocs) ? data.ocs : [];

    return {
        transportadora: data.transportadora,
        ocs,
        semOc: data.sem_oc || [],
        cobrados: new Map((data.cobrados || []).map(cobrado => [Number(cobrado.id), cobrado])),
        ocDoFrete: new Map(ocs.flatMap(oc => oc.fretes.map(frete => [Number(frete.id), oc.numero])))
    };
}


async function carregarOcsViagens(){

    const esta = ++leituraOcs;

    // o admin ainda sem escolher: nada para pedir
    if(adminNaPaginaViagens && !verComoViagens()){

        ocsViagens = null;

        situacaoOcs = "";

        return desenharOcsViagens();
    }

    situacaoOcs = "carregando";

    desenharOcsViagens();

    const { data, error } = await consultarBanco(() => supabaseClient.rpc("ocs_da_transportadora", { p_desde: dataISO(-DIAS_FRETES_SEM_OC), ...quemOcs() }));

    if(esta !== leituraOcs) return;

    situacaoOcs = !error ? "" : faltaSqlOcs(error) ? "sem-sql" : "erro";

    if(situacaoOcs === "erro") console.error("[viagens] Falha ao carregar as OCs:", error);

    // a falha não apaga o que já está na tela
    if(data?.transportadora) ocsViagens = arrumarOcs(data);

    desenharOcsViagens();

    // a linha da OC e o ✅ Já cobrei dos cartões
    desenharViagens();
}


// os fretes da agenda que podem ser os de cada bloco lido. O bloco sem data não entra na pergunta
async function pedirSugestoesOc(blocos){

    const comData = blocos.map((bloco, posicao) => ({ ...bloco, posicao })).filter(bloco => bloco.data);

    if(!comData.length) return [];

    const { data, error } = await consultarBanco(() =>
        supabaseClient.rpc("sugerir_fretes_oc", { p_blocos: comData.map(({ data, crm, ficha }) => ({ data, crm, ficha })), ...quemOcs() }));

    if(error) throw error;

    return (data || []).map(candidato => ({ ...candidato, bloco: comData[candidato.bloco].posicao }));
}


// a frase para a pessoa (as do banco, com o código P0001, já são para ela)
function mensagemErroOc(erro){

    if(erro?.code === "23505") return "Essa OC já foi anexada: abra ela na lista";

    if(erro?.code === "P0001") return erro.message;

    return erroDeRede(erro) ? "Não deu para salvar: confira a internet" : "Não deu para salvar a OC: tente de novo";
}


// grava a OC e os fretes; com o arquivo (OC nova), sobe o PDF antes
async function gravarOc(oc, fretes, arquivo = null){

    let caminho = oc.caminho || "";

    if(arquivo){

        caminho = `${ocsViagens.transportadora.id}/oc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`;

        const { error } = await supabaseClient.storage.from(BUCKET_OCS).upload(caminho, arquivo, { contentType: "application/pdf", upsert: false });

        if(error) throw error;
    }

    const { error } = await supabaseClient.rpc("salvar_oc_transportadora", {
        p_oc: { ...(oc.id ? { id: oc.id } : {}), numero: oc.numero, emissao: oc.emissao || null, total: oc.total, nf: oc.nf || "", caminho },
        p_fretes: fretes,
        ...quemOcs()
    });

    if(error){

        if(arquivo) await supabaseClient.storage.from(BUCKET_OCS).remove([caminho]).catch(() => {});

        throw error;
    }
}


async function apagarOcNoBanco(id){

    const { data: caminho, error } = await supabaseClient.rpc("apagar_oc_transportadora", { p_id: id, ...quemOcs() });

    if(error) throw error;

    const { error: erroArquivo } = await supabaseClient.storage.from(BUCKET_OCS).remove([caminho]);

    if(erroArquivo) console.warn("[viagens] A OC saiu da lista, mas o PDF ficou no bucket:", erroArquivo);
}


async function gravarCobradoViagem(id, cobrado, nf = ""){

    const { error } = await supabaseClient.rpc("marcar_frete_cobrado", { p_agendamento_id: id, p_cobrado: cobrado, p_nf: nf, ...quemOcs() });

    if(error) throw error;
}


async function baixarPdfOc(oc){

    const { data, error } = await supabaseClient.storage.from(BUCKET_OCS).download(oc.caminho);

    if(error) return mostrarToast("Não deu para baixar a OC: confira a internet", true);

    const link = criar("a");

    link.href = URL.createObjectURL(data);

    link.download = `OC ${oc.numero}.pdf`.replace(/[\\/:*?"<>|]+/g, " ");

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
