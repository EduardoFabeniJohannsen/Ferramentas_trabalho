// ======================================
// GERAR NO ZOHO - DADOS
// ======================================
// Carrega a fila (tabela propostas_gerar): todas as que faltam gerar e as geradas nos últimos 30
// dias. Grava o ✋ Estou gerando (e o soltar), o ✅ Gerada com o Nº do Zoho (e o voltar), o ✏️ Nº do
// Zoho depois de gerada, a correção do ✏️ Editar (cliente, textos e nome da pessoa) e exclui (🗑️).
// Quem fez e quando o banco preenche. Antes do SQL das colunas novas, o ✅ Gerada continua funcionando
// (o Nº só vai se foi digitado) e o resto avisa. Tempo real: cada mudança na fila avisa pelo canal
// (helpers.js) e a lista recarrega, com aviso escrito e sonoro (gerar-som.js) quando chega proposta
// nova; espera quem está digitando (o Nº ou a correção); a cada 5 min recarrega por segurança.
//
// Lê quem tem o acesso "gerar-propostas" (policy com tem_acesso). Lê todas as
// colunas ("*"): as novas aparecem sozinhas quando o SQL delas rodar.

const DIAS_GERADAS = configuracao("DIAS_GERADAS");

const LIMITE_PROPOSTAS_GERAR = configuracao("LIMITE_PROPOSTAS_GERAR");

// junta vários avisos seguidos numa recarga só
const ATRASO_RECARGA_GERAR_MS = 500;

// digitando o Nº do Zoho: tenta de novo depois disso
const RETENTAR_RECARGA_GERAR_MS = 2000;

const RECARGA_SEGURANCA_MS = configuracao("RECARGA_SEGURANCA_MS");

let propostasGerar = [];

let carregandoGerar = true;

let falhaGerar = "";

// ids das que faltam gerar na última carga: o que aparecer de novo é proposta nova
let pendentesConhecidas = null;

let timerRecargaGerar = null;


// tabela que não existe, coluna nova que falta ou sem a permissão dela: falta rodar o SQL
const semTabelaGerar = (erro) => ["42P01", "PGRST205"].includes(erro?.code);

const faltaSqlGerar = (erro) => semTabelaGerar(erro) || ["PGRST204", "42703", "42501"].includes(erro?.code);


// o que falta SQL é esperado: não vai para os erros do Admin
function registrarFalhaGerar(texto, erro){

    (faltaSqlGerar(erro) ? console.warn : console.error)(`[gerar] ${texto}:`, erro?.message || erro);
}


async function carregarPropostasGerar(){

    const limite =
        new Date(Date.now() - DIAS_GERADAS * 86400000).toISOString();

    try{

        // a mais nova primeiro: passando do limite, saem as mais antigas
        const { data, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .select("*")
                .or(`gerada_em.is.null,gerada_em.gte.${limite}`)
                .order("criado_em", { ascending: false })
                .limit(LIMITE_PROPOSTAS_GERAR);

        if(error) throw error;

        propostasGerar = data || [];

        falhaGerar = "";

    }catch(erro){

        registrarFalhaGerar("Falha ao carregar a fila", erro);

        falhaGerar =
            semTabelaGerar(erro)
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


// chegou proposta que não estava na fila: avisa, escrito e com o som (na
// primeira carga, não)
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

    tocarSomGerar();
}


// muda colunas de uma proposta; devolve o erro (ou null)
async function atualizarPropostaGerar(id, valores){

    try{

        const { error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .update(valores)
                .eq("id", id);

        return error || null;

    }catch(erro){

        return erro;
    }
}


// depois de cada ação: a lista desta tela e o aviso para as outras
async function concluirAcaoGerar(){

    await carregarPropostasGerar();

    avisarPropostasGerarMudou();
}


// gerada = true marca agora (com o Nº do Zoho, se digitado); false volta para a fila
async function marcarPropostaGerada(id, gerada, numero = ""){

    const valores = { gerada_em: gerada ? new Date().toISOString() : null };

    // o Nº só vai se foi digitado: antes do SQL dele, marcar continua funcionando
    if(gerada && numero) valores.numero_zoho = numero;

    let erro = await atualizarPropostaGerar(id, valores);

    let aviso = gerada ? "Marcada como gerada" : "Voltou para a fila";

    if(erro && valores.numero_zoho && faltaSqlGerar(erro)){

        erro = await atualizarPropostaGerar(id, { gerada_em: valores.gerada_em });

        aviso = "Marcada como gerada, mas o Nº do Zoho não foi guardado: falta rodar o SQL no Supabase";
    }

    if(erro){

        registrarFalhaGerar("Falha ao marcar a proposta", erro);

        mostrarToast("Não foi possível marcar a proposta (verifique a conexão)", true);

    }else{

        // a que voltou para a fila não é proposta nova
        if(!gerada) pendentesConhecidas?.add(id);

        if(gerada) delete numerosDigitadosGerar[id];

        // gerada sem o Nº (falta o SQL): o aviso sai como alerta
        mostrarToast(aviso, aviso.includes("SQL"));
    }

    await concluirAcaoGerar();
}


// ✋ Estou gerando (gerando = false solta)
async function marcarGerando(id, gerando){

    const erro =
        await atualizarPropostaGerar(id, { gerando_em: gerando ? new Date().toISOString() : null });

    if(erro){

        registrarFalhaGerar("Falha ao marcar quem está gerando", erro);

        mostrarToast(
            faltaSqlGerar(erro)
                ? "O ✋ Estou gerando precisa do SQL novo: rode o SQL no Supabase"
                : "Não foi possível marcar (verifique a conexão)",
            true
        );
    }

    await concluirAcaoGerar();
}


// ✏️ o Nº do Zoho depois de gerada (vazio apaga)
async function salvarNumeroZoho(id, numero){

    const erro = await atualizarPropostaGerar(id, { numero_zoho: numero || null });

    if(erro){

        registrarFalhaGerar("Falha ao guardar o Nº do Zoho", erro);

        mostrarToast(
            faltaSqlGerar(erro)
                ? "Guardar o Nº do Zoho precisa do SQL novo: rode o SQL no Supabase"
                : "Não foi possível guardar o Nº (verifique a conexão)",
            true
        );

    }else{

        mostrarToast(numero ? "Nº do Zoho guardado" : "Nº do Zoho apagado");
    }

    await concluirAcaoGerar();
}


// ✏️ a correção do cartão (gerar-editar.js): só o que mudou (cliente, textos, dados).
// Não gravou: o que foi digitado continua nos campos
async function salvarEdicaoGerar(id, valores){

    const erro = await atualizarPropostaGerar(id, valores);

    if(erro){

        registrarFalhaGerar("Falha ao salvar a correção", erro);

        mostrarToast(
            faltaSqlGerar(erro)
                ? "Corrigir a proposta precisa do SQL novo: rode o SQL no Supabase"
                : "Não foi possível salvar a correção (verifique a conexão)",
            true
        );

    }else{

        delete edicoesGerar[id];

        mostrarToast("Correção salva");
    }

    await concluirAcaoGerar();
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

        registrarFalhaGerar("Falha ao excluir a proposta", erro);

        mostrarToast(
            erro?.code === "42501"
                ? "O banco ainda não deixa excluir: rode o SQL no Supabase"
                : "Não foi possível excluir a proposta (verifique a conexão)",
            true
        );
    }

    await concluirAcaoGerar();
}


// cursor num campo da lista (o Nº do Zoho, a correção do ✏️ Editar): redesenhar
// tiraria o cursor de lá
function digitandoNaFila(){

    const emFoco = document.activeElement;

    return !!emFoco && ["INPUT", "TEXTAREA"].includes(emFoco.tagName) && $("listaGerar").contains(emFoco);
}


function agendarRecargaGerar(atraso = ATRASO_RECARGA_GERAR_MS){

    if(timerRecargaGerar) return;

    timerRecargaGerar = setTimeout(() => {

        timerRecargaGerar = null;

        if(digitandoNaFila()) return agendarRecargaGerar(RETENTAR_RECARGA_GERAR_MS);

        carregarPropostasGerar();

    }, atraso);
}


function iniciarTempoRealGerar(){

    ouvirPropostasGerar(() => agendarRecargaGerar());

    // aba escondida também recarrega (o aviso de proposta nova aparece ao voltar)
    setInterval(() => agendarRecargaGerar(), RECARGA_SEGURANCA_MS);

    // "há 25 min" a cada minuto, sem redesenhar
    iniciarRelogioTempos();
}
