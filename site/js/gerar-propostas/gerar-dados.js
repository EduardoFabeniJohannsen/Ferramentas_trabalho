// ======================================
// GERAR NO ZOHO - DADOS
// ======================================
// Carrega a fila (tabela propostas_gerar): todas as que faltam gerar e as geradas nos últimos 30
// dias. Marca e desmarca ✅ Gerada (só a coluna gerada_em; quem gerou o banco preenche) e exclui (🗑️; sem a permissão no banco, avisa). Tempo real:
// cada 📤 Mandar para gerar ou ✅ Gerada avisa pelo canal da fila (helpers.js) e a lista recarrega,
// com um aviso quando chega proposta nova; a cada 5 min recarrega por segurança. Sem a tabela (SQL
// não rodado), avisa.
//
// Lê quem tem o acesso "gerar-propostas" (policy com tem_acesso). O aviso do
// canal não leva dado nenhum: cada um lê do banco o que pode ver.

const DIAS_GERADAS = 30;

const LIMITE_PROPOSTAS_GERAR = 300;

// junta vários avisos seguidos numa recarga só
const ATRASO_RECARGA_GERAR_MS = 500;

const RECARGA_SEGURANCA_GERAR_MS = 5 * 60 * 1000;

let propostasGerar = [];

let carregandoGerar = true;

let falhaGerar = "";

// ids das que faltam gerar na última carga: o que aparecer de novo é proposta nova
let pendentesConhecidas = null;

let timerRecargaGerar = null;


async function carregarPropostasGerar(){

    const limite =
        new Date(Date.now() - DIAS_GERADAS * 86400000).toISOString();

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .select("id, criado_em, usuario_email, cliente, cidade, valor_total, textos, dados, gerada_em, gerada_por")
                .or(`gerada_em.is.null,gerada_em.gte.${limite}`)
                .order("criado_em", { ascending: true })
                .limit(LIMITE_PROPOSTAS_GERAR);

        if(error) throw error;

        propostasGerar = data || [];

        falhaGerar = "";

    }catch(erro){

        console.error("[gerar] Falha ao carregar a fila:", erro?.message || erro);

        falhaGerar =
            (erro?.code === "42P01" || erro?.code === "PGRST205")
                ? "A fila de propostas ainda não existe: rode o SQL no Supabase."
                : "Não foi possível carregar a fila (verifique a conexão).";
    }

    carregandoGerar = false;

    avisarPropostasNovas();

    desenharPropostasGerar();
}


// a mais antiga primeiro (é uma fila)
function pendentesGerar(){

    return propostasGerar
        .filter(proposta => !proposta.gerada_em)
        .sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)));
}


// a mais recente primeiro
function geradasGerar(){

    return propostasGerar
        .filter(proposta => proposta.gerada_em)
        .sort((a, b) => String(b.gerada_em).localeCompare(String(a.gerada_em)));
}


// chegou proposta que não estava na fila: avisa (na primeira carga, não)
function avisarPropostasNovas(){

    if(falhaGerar) return;

    const pendentes = pendentesGerar();

    const novas =
        pendentesConhecidas
            ? pendentes.filter(proposta => !pendentesConhecidas.has(proposta.id))
            : [];

    pendentesConhecidas = new Set(pendentes.map(proposta => proposta.id));

    if(!novas.length) return;

    mostrarToast(
        novas.length === 1
            ? `📝 Nova proposta para gerar: ${novas[0].cliente}`
            : `📝 ${novas.length} propostas novas para gerar`
    );
}


// gerada = true marca agora; false volta para a fila
async function marcarPropostaGerada(id, gerada){

    try{

        const { error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .update({ gerada_em: gerada ? new Date().toISOString() : null })
                .eq("id", id);

        if(error) throw error;

        // a que voltou para a fila não é proposta nova
        if(!gerada) pendentesConhecidas?.add(id);

        mostrarToast(gerada ? "Marcada como gerada" : "Voltou para a fila");

    }catch(erro){

        console.error("[gerar] Falha ao marcar a proposta:", erro?.message || erro);

        mostrarToast("Não foi possível marcar a proposta (verifique a conexão)", true);
    }

    await carregarPropostasGerar();

    avisarPropostasGerarMudou();
}


// apaga de vez. Sem permissão no banco (SQL do excluir não rodado), o Supabase
// não dá erro, só não apaga nada: por isso pede de volta o que apagou
async function excluirPropostaGerar(id){

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .delete()
                .eq("id", id)
                .select("id");

        if(error) throw error;

        mostrarToast(
            data?.length
                ? "Proposta excluída"
                : "Não foi excluída: falta rodar o SQL no Supabase (ou alguém já tinha excluído)",
            !data?.length
        );

    }catch(erro){

        console.error("[gerar] Falha ao excluir a proposta:", erro?.message || erro);

        mostrarToast(
            erro?.code === "42501"
                ? "O banco ainda não deixa excluir: rode o SQL no Supabase"
                : "Não foi possível excluir a proposta (verifique a conexão)",
            true
        );
    }

    await carregarPropostasGerar();

    avisarPropostasGerarMudou();
}


function agendarRecargaGerar(){

    if(timerRecargaGerar) return;

    timerRecargaGerar = setTimeout(() => {

        timerRecargaGerar = null;

        carregarPropostasGerar();

    }, ATRASO_RECARGA_GERAR_MS);
}


function iniciarTempoRealGerar(){

    let jaConectou = false;

    canalPropostasGerar()
        .on("broadcast", { event: EVENTO_PROPOSTAS_GERAR }, agendarRecargaGerar)
        .subscribe(estado => {

            if(estado !== "SUBSCRIBED") return;

            // reconectou: pode ter perdido avisos enquanto estava fora
            if(jaConectou) agendarRecargaGerar();

            jaConectou = true;
        });

    // aba escondida também recarrega (o aviso de proposta nova aparece ao voltar)
    setInterval(agendarRecargaGerar, RECARGA_SEGURANCA_GERAR_MS);
}
