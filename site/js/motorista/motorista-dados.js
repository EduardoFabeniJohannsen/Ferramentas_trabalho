// ======================================
// MINHAS ENTREGAS - DADOS
// ======================================
// Lê as entregas do motorista do login pela função entregas_motorista (o motorista não lê a tabela agendamentos: a função devolve só os agendamentos com o nome dele, dos últimos 7 dias em diante, sem frete, card, e-mails, pagamento nem proposta) e, junto, as fotos delas (motorista-fotos.js). O admin escolhe de qual motorista ver (lista da tabela motoristas, guardada no aparelho). A recarga sozinha é a da recarga-viva.js (recargaMotorista): quando a agenda avisa que mudou, quando o canal volta depois de cair, ao voltar para a aba (se chegou aviso com ela escondida ou se a última carga foi há mais de 30 s) e de tempo em tempo com a tela ligada, mesmo sem ele mexer (RECARGA_MOTORISTA_MINUTOS, mais curto que o das outras páginas; o admin muda). A leitura tem tempo limite e tenta de novo na falha passageira (consultarBanco, banco.js). Sem internet (ou sem resposta), a lista sai da cópia do aparelho, com o 📴 em cima (motorista-copia.js). Falhou sem cópia com uma lista na tela: ela fica e aparece o aviso.


const FUNCAO_ENTREGAS_MOTORISTA = "entregas_motorista";

// o motorista escolhido pelo admin no "Ver como" (localStorage)
const CHAVE_VER_COMO_MOTORISTA = "motoristaVerComo";


// { motorista: { id, nome, transportadora } | null, entregas, colegas: [{ id, nome }], sem_motorista } da
// última carga boa
let dadosMotorista = null;

// "" | "carregando" | "erro" | "sem-sql"
let situacaoMotorista = "carregando";

let ultimaCargaMotorista = 0;

let cargaMotoristaAndando = null;

let recargaMotoristaPendente = false;

// admin: [{ id, transportadora, nome }] para o "Ver como"
let motoristasVerComo = [];

let adminNaPaginaMotorista = false;


// a função ainda não existe no banco (SQL do login de motorista não aplicado)
function faltaFuncaoMotorista(erro){

    return ["PGRST202", "42883"].includes(erro?.code) ||
        /could not find the function|entregas_motorista/i.test(String(erro?.message || ""));
}


function verComoMotorista(){

    const id = Number(lerLocal(CHAVE_VER_COMO_MOTORISTA));

    return Number.isFinite(id) && id > 0 ? id : null;
}


async function carregarEntregasMotorista(){

    // já está carregando: carrega de novo quando esta terminar (a agenda pode
    // ter mudado depois de a consulta sair)
    if(cargaMotoristaAndando){

        recargaMotoristaPendente = true;

        return cargaMotoristaAndando;
    }

    cargaMotoristaAndando = (async () => {

        situacaoMotorista = "carregando";

        $("btnAtualizarMotorista").disabled = true;

        desenharMotorista();

        try{

            // admin sem motorista escolhido: nada para pedir ao banco
            if(adminNaPaginaMotorista && !verComoMotorista()){

                dadosMotorista = { motorista: null, entregas: [] };

                listaMotoristaDaCopiaEm = 0;

            }else{

                // com tempo limite e nova tentativa na falha passageira (banco.js): o sinal do
                // celular na rua cai e volta. Sem internet, a cópia do aparelho (motorista-copia.js)
                const { valor: data, copiaEm } =
                    await lerComCopiaMotorista("entregas", async () => {

                        const { data, error } =
                            await consultarBanco(() =>
                                supabaseClient.rpc(
                                    FUNCAO_ENTREGAS_MOTORISTA,
                                    adminNaPaginaMotorista ? { p_motorista_id: verComoMotorista() } : {}
                                ));

                        if(error) throw error;

                        return data;
                    });

                listaMotoristaDaCopiaEm = copiaEm;

                const entregas = Array.isArray(data?.entregas) ? data.entregas : [];

                // as fotos de cada entrega (motorista-fotos.js): sem esperar, a lista aparece
                // antes e as fotos entram no cartão quando chegam
                atualizarFotosMotorista(entregas);

                // colegas e sem_motorista: para passar o serviço (motorista-passar.js); antes
                // do SQL de passar o serviço, não vêm
                dadosMotorista = {
                    motorista: data?.motorista || null,
                    entregas,
                    colegas: Array.isArray(data?.colegas) ? data.colegas : [],
                    sem_motorista: Array.isArray(data?.sem_motorista) ? data.sem_motorista : []
                };
            }

            situacaoMotorista = "";

            // a da cópia: o "Atualizado às" diz de quando é a lista
            ultimaCargaMotorista = listaMotoristaDaCopiaEm || Date.now();

        }catch(erro){

            situacaoMotorista = faltaFuncaoMotorista(erro) ? "sem-sql" : "erro";

            console.error("[motorista] Falha ao carregar as entregas:", erro);

            if(dadosMotorista) mostrarToast("Não deu para atualizar as entregas: confira a internet", true);

        }finally{

            $("btnAtualizarMotorista").disabled = false;

            desenharMotorista();
        }
    })();

    try{

        await cargaMotoristaAndando;

    }finally{

        cargaMotoristaAndando = null;
    }

    if(recargaMotoristaPendente){

        recargaMotoristaPendente = false;

        await carregarEntregasMotorista();
    }
}


// ======================================
// ADMIN: VER COMO O MOTORISTA
// ======================================

async function prepararVerComoMotorista(){

    $("motoristaVerComo").hidden = false;

    try{

        const { data, error } =
            await supabaseClient
                .from("motoristas")
                .select("id, transportadora, nome")
                .order("nome");

        if(error) throw error;

        motoristasVerComo = data || [];

    }catch(erro){

        console.error("[motorista] Falha ao carregar os motoristas:", erro);

        motoristasVerComo = [];

        mostrarToast("Falha ao carregar os motoristas", true);
    }

    const select = $("motoristaVerComoSelect");

    const nenhum = criar("option", "", "Escolha o motorista");

    nenhum.value = "";

    select.replaceChildren(
        nenhum,
        ...motoristasVerComo.map(motorista => {

            const opcao = criar("option", "", [motorista.nome, motorista.transportadora].filter(Boolean).join(" · "));

            opcao.value = String(motorista.id);

            return opcao;
        })
    );

    const escolhido = verComoMotorista();

    select.value = escolhido && motoristasVerComo.some(motorista => motorista.id === escolhido) ? String(escolhido) : "";

    if(!select.value) removerLocal(CHAVE_VER_COMO_MOTORISTA);
}


function trocarVerComoMotorista(){

    const valor = $("motoristaVerComoSelect").value;

    if(valor) gravarLocal(CHAVE_VER_COMO_MOTORISTA, valor);

    else removerLocal(CHAVE_VER_COMO_MOTORISTA);

    dadosMotorista = null;

    carregarEntregasMotorista();
}


// ======================================
// RECARGA SOZINHA
// ======================================
// A peça da recarga-viva.js. Começa no motorista-init.js (recargaMotorista.iniciar())

const recargaMotorista =
    criarRecargaViva({
        recarregar: () => carregarEntregasMotorista(),
        ultimaCarga: () => ultimaCargaMotorista,
        // de minuto em minuto, mesmo sem ele mexer (o celular no painel do caminhão)
        minutos: () => valorAtualConfiguracao("RECARGA_MOTORISTA_MINUTOS"),
        soMexendo: false
    });
