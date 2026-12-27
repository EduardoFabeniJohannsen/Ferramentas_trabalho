// ======================================
// AGENDA - VEÍCULOS E FOLDER (LEITURA)
// ======================================
// Só leitura, para o aviso de carga do formulário (agenda-carga-veiculo.js): os veículos das
// transportadoras (medidas e capacidade de carga), o veículo de cada motorista (escolhido em
// transportadoras.html) e as máquinas do folder das plataformas (publicado no Estoque). Lê junto
// com a agenda, sem atrasar a lista; o folder, só na primeira vez e no ↻ Atualizar. Sem o SQL do
// veículo do motorista, sem acesso aos veículos ou sem folder publicado, o formulário fica sem o
// aviso e nada quebra.
//
// A tabela e as colunas dos veículos (TABELA_VEICULOS e CAMPOS_VEICULO_CARGA) ficam em
// carga-veiculo.js, que o estoque também usa.

// as linhas da tabela veiculos (CAMPOS_VEICULO_CARGA)
let veiculosCadastrados = [];

// { id do motorista: id do veículo }
let veiculoDoMotorista = {};

// as máquinas do folder: [{ modelo, fabricante, modeloFabrica, peso, comprimento, largura, alturaRetraida... }]
let maquinasFolderAgenda = [];


// uma leitura que pode faltar: as linhas, ou null (fica com o que já tinha). criarConsulta() monta a
// consulta; com o tempo limite e sem tentar de novo, como a agenda (consultarBanco, banco.js)
async function lerParaCarga(criarConsulta, oQue){

    try{

        const { data, error } = await consultarBanco(criarConsulta, { tentar: false });

        if(error) throw error;

        return Array.isArray(data) ? data : [];

    }catch(erro){

        console.warn(`[carga] Sem ${oQue}:`, erro?.message || erro);

        return null;
    }
}


// recarregarAgenda chama sem esperar. comFolder = lê o folder de novo (↻ Atualizar)
async function carregarVeiculosAgenda(comFolder){

    const lerFolder = comFolder || !maquinasFolderAgenda.length;

    const [veiculos, motoristas, folder] = await Promise.all([

        lerParaCarga(() => supabaseClient.from(TABELA_VEICULOS).select(CAMPOS_VEICULO_CARGA), "os veículos"),

        // sem o SQL do veículo do motorista, a coluna ainda não existe
        lerParaCarga(() => supabaseClient.from(TABELA_MOTORISTAS).select("id, veiculo_id"), "o veículo dos motoristas"),

        lerFolder
            ? lerParaCarga(() => supabaseClient.from(TABELA_FOLDER).select("dados").eq("id", 1), "o folder")
            : null
    ]);

    if(veiculos) veiculosCadastrados = veiculos;

    if(motoristas){

        veiculoDoMotorista =
            Object.fromEntries(
                motoristas
                    .filter(motorista => motorista.veiculo_id)
                    .map(motorista => [motorista.id, motorista.veiculo_id])
            );
    }

    const maquinas = folder?.[0]?.dados?.maquinas;

    if(Array.isArray(maquinas)) maquinasFolderAgenda = maquinas;

    // chegou com o formulário aberto: o aviso já aparece
    if($("modalAgenda").classList.contains("aberto")) atualizarCargaVeiculo();
}
