// ======================================
// VIAGENS DA TRANSPORTADORA - DADOS
// ======================================
// Lê as viagens da transportadora do login no mês escolhido pela função viagens_transportadora (a
// transportadora não lê a tabela agendamentos: a função devolve só as viagens dela, de todos os
// motoristas, com o frete e quem paga, o card só quando a W Rental paga o frete, o CNPJ e os
// e-mails do financeiro só quando o cliente paga, sem proposta, pagamento, vendedor nem a
// observação da expedição) e os motoristas dela, com quem já tem login. Junto, a lista das fotos das
// viagens (só a lista: as imagens baixam quando abre as de uma viagem, viagens-fotos.js). O admin
// escolhe de qual transportadora ver (guardada no aparelho; vale também para a 💲 Tabela de fretes,
// viagens-fretes-dados.js, e trocar pergunta antes de descartar o que não foi salvo nela). A recarga sozinha é a da
// recarga-viva.js (recargaViagens): quando a agenda avisa que mudou, quando o canal volta depois de
// cair, ao voltar para a aba (se chegou aviso com ela escondida ou se a última carga foi há mais de
// 30 s) e de tempo em tempo com a pessoa mexendo (RECARGA_AGENDA_MINUTOS, que o admin muda). A recarga do mesmo mês traz só as viagens novas e as que mudaram (a lista
// das fotos vem inteira). A leitura tem tempo limite e tenta de novo na falha passageira
// (consultarBanco, banco.js). Falhou com uma lista na tela: ela fica e aparece o aviso.


const FUNCAO_VIAGENS = "viagens_transportadora";

// a transportadora que o admin escolheu no "Ver como" (localStorage)
const CHAVE_VER_COMO_VIAGENS = "viagensVerComo";


// { transportadora: { id, nome } | null, motoristas: [{ id, nome, login }], viagens: [...],
// mes: "AAAA-MM" } da última carga boa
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


// tudo: o ↻ Atualizar (data-arg) pede tudo mesmo no mesmo mês, como o da agenda (o que mudou sem
// mudar o updated_at também vem); ele fica desligado enquanto carrega
async function carregarViagens(tudo = false){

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

        // as OCs e o que já foi cobrado (viagens-oc-dados.js): sem esperar, como as fotos
        carregarOcsViagens();

        const mes = mesViagens;

        try{

            // admin sem transportadora escolhida: nada para pedir ao banco
            if(adminNaPaginaViagens && !verComoViagens()){

                dadosViagens = { transportadora: null, motoristas: [], viagens: [], mes };

            }else{

                const { data, viagens } = await lerViagensDoMes(mes, tudo ? null : dadosViagens);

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


// ======================================
// SÓ O QUE MUDOU
// ======================================

// as viagens do mês. Com a lista de antes do mesmo mês na tela, manda o id e o updated_at de cada
// uma (p_conhecidas) e a função devolve só as novas e as que mudaram, mais os ids de todas, na
// ordem da lista. Não deu (a função de antes do SQL, faltou alguma ou um erro do banco): pede
// tudo. Sem rede mesmo depois das novas tentativas, nem pede (também não iria)
async function lerViagensDoMes(mes, antes){

    const conhecidas = conhecidasViagens(antes, mes);

    if(conhecidas){

        const { data, error } = await pedirViagens(mes, conhecidas);

        if(error && erroDeRede(error)) throw error;

        const viagens = juntarViagens(data, antes);

        if(viagens) return { data, viagens };
    }

    const { data, error } = await pedirViagens(mes, null);

    if(error) throw error;

    return { data, viagens: Array.isArray(data?.viagens) ? data.viagens : [] };
}


// sem o SQL (viagens-so-o-que-mudou.sql) as viagens vêm sem o updated_at: aí pede tudo, como no
// mês sem viagens (nada para comparar)
function conhecidasViagens(antes, mes){

    const viagens = antes?.viagens || [];

    if(antes?.mes !== mes || !viagens.length || !viagens.every(viagem => viagem.updated_at)) return null;

    return Object.fromEntries(viagens.map(viagem => [viagem.id, viagem.updated_at]));
}


// as que vieram no lugar das de antes, na ordem dos ids; null = faltou alguma
function juntarViagens(data, antes){

    if(!Array.isArray(data?.ids) || !Array.isArray(data?.viagens)) return null;

    const porId = new Map(antes.viagens.map(viagem => [viagem.id, viagem]));

    data.viagens.forEach(viagem => porId.set(viagem.id, viagem));

    const viagens = data.ids.map(id => porId.get(id));

    return viagens.every(Boolean) ? viagens : null;
}


// com tempo limite e nova tentativa na falha passageira (banco.js)
function pedirViagens(mes, conhecidas){

    const periodo = periodoDoMesViagens(mes);

    return consultarBanco(() =>
        supabaseClient.rpc(
            FUNCAO_VIAGENS,
            {
                p_de: periodo.de,
                p_ate: periodo.ate,
                ...(adminNaPaginaViagens ? { p_transportadora_id: verComoViagens() } : {}),
                ...(conhecidas ? { p_conhecidas: conhecidas } : {})
            }
        ));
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

    // a tabela de fretes com valor não salvo era da outra transportadora (viagens-fretes-dados.js)
    if(temMudancasFretes() && !confirm("Os valores da tabela de fretes que ainda não foram salvos serão descartados. Trocar de transportadora?")){

        $("viagensVerComoSelect").value = String(verComoViagens() || "");

        return;
    }

    // a conferência da OC aberta também (viagens-oc-conferir.js)
    if(temConferenciaOc() && !confirm("A conferência da OC aberta será fechada sem salvar. Trocar de transportadora?")){

        $("viagensVerComoSelect").value = String(verComoViagens() || "");

        return;
    }

    const valor = $("viagensVerComoSelect").value;

    if(valor) gravarLocal(CHAVE_VER_COMO_VIAGENS, valor);

    else removerLocal(CHAVE_VER_COMO_VIAGENS);

    dadosViagens = null;

    fotosViagens = new Map();

    reiniciarFretesViagens();

    fecharConferenciaOc();

    // (a leitura das OCs da outra que ainda não chegou não vale mais)
    leituraOcs++;

    ocsViagens = null;

    carregarViagens();
}


// ======================================
// RECARGA SOZINHA
// ======================================
// A peça da recarga-viva.js. Começa no viagens-init.js (recargaViagens.iniciar())

const recargaViagens =
    criarRecargaViva({
        recarregar: () => carregarViagens(),
        ultimaCarga: () => ultimaCargaViagens
    });
