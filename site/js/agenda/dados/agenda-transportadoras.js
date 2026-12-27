// ======================================
// AGENDA - TRANSPORTADORAS (LEITURA)
// ======================================
// Só leitura: carrega a lista de transportadoras para os campos e filtros da agenda.
// Cadastrar/excluir transportadora: só admin, em transportadoras.html. Sem internet: a cópia do
// aparelho (agenda-offline-dados.js).

// ======================================
// TRANSPORTADORAS
// ======================================
// A lista não é fixa: vem da tabela "transportadoras". Os agendamentos
// e motoristas guardam só o nome da transportadora.

async function carregarTransportadoras(){

    try{

        // sem tentar de novo, como a agenda: sem internet (ou sem resposta), a cópia do aparelho
        // (lerComCopia, agenda-offline-dados.js)
        const { linhas } =
            await lerComCopia("transportadoras", () =>
                lerTodasAsLinhas(
                    () => supabaseClient.from(TABELA_TRANSPORTADORAS).select("id, nome").order("nome").order("id"),
                    { tentar: false }
                ));

        definirTransportadoras(linhas);

    }catch(erro){

        console.error("[transportadoras] Falha ao carregar:", detalhesErro(erro));

        mostrarToast("Falha ao carregar as transportadoras", true);
    }
}


function definirTransportadoras(lista){

    transportadorasCadastradas =
        lista
            .slice()
            .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    TRANSPORTADORAS =
        transportadorasCadastradas.map(item => item.nome);
}


// refaz a lista de transportadora do formulário (mantém a escolha atual)
function atualizarSelectsTransportadora(){

    const atual = $("agTransportadora").value;

    garantirOpcaoTransportadora(atual);

    $("agTransportadora").value = atual;
}
