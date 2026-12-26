// ======================================
// VIAGENS DA TRANSPORTADORA - DADOS
// ======================================
// Lê as viagens da transportadora do login no mês escolhido pela função viagens_transportadora (a
// transportadora não lê a tabela agendamentos: a função devolve só as viagens dela, de todos os
// motoristas, com o frete e quem paga, sem proposta, card, e-mails, pagamento, vendedor nem a
// observação da expedição) e os motoristas dela, com quem já tem login. Junto, a lista das fotos das
// viagens (só a lista: as imagens baixam quando abre as de uma viagem, viagens-fotos.js). O admin
// escolhe de qual transportadora ver (guardada no aparelho). Recarrega quando a agenda avisa que
// mudou, ao voltar para a aba e a cada 5 min. Falhou com uma lista na tela: ela fica e aparece o aviso.


const FUNCAO_VIAGENS = "viagens_transportadora";

// a transportadora que o admin escolheu no "Ver como" (localStorage)
const CHAVE_VER_COMO_VIAGENS = "viagensVerComo";

// junta vários avisos seguidos da agenda numa recarga só
const ATRASO_RECARGA_VIAGENS_MS = 800;

// ao voltar para a aba, recarrega se passou mais que isso
const INTERVALO_VOLTA_VIAGENS_MS = 30000;

// com a aba à vista, recarrega sozinho (aviso perdido, sem internet)
const RECARGA_PERIODICA_VIAGENS_MS = 5 * 60 * 1000;


// { transportadora: { id, nome } | null, motoristas: [{ id, nome, login }], viagens: [...] }
// da última carga boa
let dadosViagens = null;

// "" | "carregando" | "erro" | "sem-sql"
let situacaoViagens = "carregando";

// "AAAA-MM" do mês na tela
let mesViagens = mesAtualViagens();

// id do agendamento -> [fotos] das viagens da lista
let fotosViagens = new Map();

let semSqlFotosViagens = false;

let ultimaCargaViagens = 0;

let cargaViagensAndando = null;

let recargaViagensPendente = false;

let timerRecargaViagens = null;

// só a leitura das fotos mais nova vale
let leituraFotosViagens = 0;

let adminNaPaginaViagens = false;

// admin: [{ id, nome }] para o "Ver como"
let transportadorasVerComo = [];


// a função ainda não existe no banco (SQL dos terceiros não rodou)
function faltaFuncaoViagens(erro){

    return ["PGRST202", "42883"].includes(erro?.code) ||
        /could not find the function|viagens_transportadora/i.test(String(erro?.message || ""));
}


function verComoViagens(){

    const id = Number(lerLocal(CHAVE_VER_COMO_VIAGENS));

    return Number.isFinite(id) && id > 0 ? id : null;
}


async function carregarViagens(){

    // já está carregando: carrega de novo quando esta terminar (o mês ou a agenda
    // podem ter mudado depois de a consulta sair)
    if(cargaViagensAndando){

        recargaViagensPendente = true;

        return cargaViagensAndando;
    }

    cargaViagensAndando = (async () => {

        situacaoViagens = "carregando";

        $("btnAtualizarViagens").disabled = true;

        desenharViagens();

        const mes = mesViagens;

        try{

            // admin sem transportadora escolhida: nada para pedir ao banco
            if(adminNaPaginaViagens && !verComoViagens()){

                dadosViagens = { transportadora: null, motoristas: [], viagens: [], mes };

            }else{

                const periodo = periodoDoMesViagens(mes);

                const { data, error } =
                    await supabaseClient.rpc(
                        FUNCAO_VIAGENS,
                        {
                            p_de: periodo.de,
                            p_ate: periodo.ate,
                            ...(adminNaPaginaViagens ? { p_transportadora_id: verComoViagens() } : {})
                        }
                    );

                if(error) throw error;

                const viagens = Array.isArray(data?.viagens) ? data.viagens : [];

                // a lista das fotos de cada viagem (viagens-fotos.js): sem esperar, a lista
                // aparece antes e as contagens entram quando chegam
                atualizarFotosViagens(viagens);

                dadosViagens = {
                    transportadora: data?.transportadora || null,
                    motoristas: Array.isArray(data?.motoristas) ? data.motoristas : [],
                    viagens,
                    mes
                };
            }

            situacaoViagens = "";

            ultimaCargaViagens = Date.now();

        }catch(erro){

            situacaoViagens = faltaFuncaoViagens(erro) ? "sem-sql" : "erro";

            if(situacaoViagens === "erro") console.error("[viagens] Falha ao carregar as viagens:", erro);

            if(dadosViagens && situacaoViagens === "erro") mostrarToast("Não deu para atualizar as viagens: confira a internet", true);

        }finally{

            $("btnAtualizarViagens").disabled = false;

            desenharViagens();
        }
    })();

    try{

        await cargaViagensAndando;

    }finally{

        cargaViagensAndando = null;
    }

    if(recargaViagensPendente){

        recargaViagensPendente = false;

        await carregarViagens();
    }
}


// chamada a cada carga, sem esperar; falhar não atrapalha a lista
async function atualizarFotosViagens(viagens){

    const esta = ++leituraFotosViagens;

    try{

        await prepararQuemFotos();

        const fotos = fotosPorAgendamento(await lerFotosEntregas({ ids: viagens.map(viagem => viagem.id) }));

        if(esta !== leituraFotosViagens) return;

        fotosViagens = fotos;

        semSqlFotosViagens = false;

    }catch(erro){

        if(esta !== leituraFotosViagens) return;

        semSqlFotosViagens = faltaSqlFotos(erro);

        if(!semSqlFotosViagens) console.error("[viagens] Falha ao carregar as fotos:", erro);
    }

    // as contagens, o "sem canhoto" e o resumo dependem das fotos
    desenharViagens();
}


// ======================================
// O MÊS
// ======================================

function escolherMesViagens(){

    const mes = $("viagensMes").value;

    if(!mesValidoViagens(mes) || mes === mesViagens) return;

    mesViagens = mes;

    carregarViagens();
}


// ◀ e ▶ (data-arg: -1 ou 1)
function mudarMesViagens(quantos){

    mesViagens = somarMesesViagens(mesViagens, Number(quantos) || 0);

    $("viagensMes").value = mesViagens;

    carregarViagens();
}


// ======================================
// ADMIN: VER COMO A TRANSPORTADORA
// ======================================

async function prepararVerComoViagens(){

    $("viagensVerComo").hidden = false;

    try{

        const { data, error } =
            await supabaseClient
                .from("transportadoras")
                .select("id, nome")
                .order("nome");

        if(error) throw error;

        transportadorasVerComo = data || [];

    }catch(erro){

        console.error("[viagens] Falha ao carregar as transportadoras:", erro);

        transportadorasVerComo = [];

        mostrarToast("Falha ao carregar as transportadoras", true);
    }

    const select = $("viagensVerComoSelect");

    const nenhuma = criar("option", "", "Escolha a transportadora");

    nenhuma.value = "";

    select.replaceChildren(
        nenhuma,
        ...transportadorasVerComo.map(transportadora => {

            const opcao = criar("option", "", transportadora.nome);

            opcao.value = String(transportadora.id);

            return opcao;
        })
    );

    const escolhida = verComoViagens();

    select.value = escolhida && transportadorasVerComo.some(transportadora => transportadora.id === escolhida) ? String(escolhida) : "";

    if(!select.value) removerLocal(CHAVE_VER_COMO_VIAGENS);
}


function trocarVerComoViagens(){

    const valor = $("viagensVerComoSelect").value;

    if(valor) gravarLocal(CHAVE_VER_COMO_VIAGENS, valor);

    else removerLocal(CHAVE_VER_COMO_VIAGENS);

    dadosViagens = null;

    fotosViagens = new Map();

    carregarViagens();
}


// ======================================
// RECARGA SOZINHA
// ======================================

function agendarRecargaViagens(atraso = ATRASO_RECARGA_VIAGENS_MS){

    clearTimeout(timerRecargaViagens);

    timerRecargaViagens = setTimeout(() => {

        timerRecargaViagens = null;

        if(!document.hidden) carregarViagens();

    }, atraso);
}


function iniciarRecargaViagens(){

    // o aviso não leva dado nenhum: cada um lê do banco o que pode ver
    canalAgenda()
        .on("broadcast", { event: EVENTO_AGENDA_MUDOU }, () => agendarRecargaViagens())
        .subscribe();

    document.addEventListener("visibilitychange", () => {

        if(!document.hidden && Date.now() - ultimaCargaViagens > INTERVALO_VOLTA_VIAGENS_MS){

            agendarRecargaViagens(0);
        }
    });

    setInterval(() => {

        if(!document.hidden) carregarViagens();

    }, RECARGA_PERIODICA_VIAGENS_MS);
}
