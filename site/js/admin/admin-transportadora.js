// ======================================
// ADMIN - LOGIN DE TRANSPORTADORA
// ======================================
// A Transportadora no cartão de cada usuário (ao lado das Viagens): qual transportadora cadastrada (página
// Transportadoras) é este login (perfis.transportadora_id). Com o acesso "Viagens (transportadora)",
// ele vê em viagens.html as viagens dela (de todos os motoristas, com o frete e as fotos), pela
// função viagens_transportadora. Sem a coluna no banco (o SQL dos terceiros não rodou), a lista fica
// desligada com o aviso. Carregar depois de admin-dados.js e antes de admin-tela.js.


async function carregarTransportadorasAdmin(){

    try{

        const { data, error } =
            await supabaseClient
                .from("transportadoras")
                .select("id, nome")
                .order("nome");

        if(error) throw error;

        transportadorasAdmin = data || [];

    }catch(erro){

        console.error("[admin] Falha ao carregar as transportadoras:", erro);

        transportadorasAdmin = [];

        mostrarToast("Falha ao carregar as transportadoras", true);
    }
}


// as opções do select: nenhuma + as transportadoras
function opcoesTransportadoraAdmin(select, atual){

    const nenhuma = criar("option", "", "—");

    nenhuma.value = "";

    select.appendChild(nenhuma);

    transportadorasAdmin.forEach(transportadora => {

        const opcao = criar("option", "", transportadora.nome);

        opcao.value = String(transportadora.id);

        select.appendChild(opcao);
    });

    // transportadora que saiu do cadastro (ou a lista não carregou): não some da tela
    if(atual && !transportadorasAdmin.some(transportadora => String(transportadora.id) === String(atual))){

        const extra = criar("option", "", `Transportadora nº ${atual} (fora do cadastro)`);

        extra.value = String(atual);

        select.appendChild(extra);
    }

    select.value = atual ? String(atual) : "";
}


// "Transportadora" e a lista, ao lado das Viagens no cartão do usuário
function criarEscolhaTransportadoraAdmin(perfil){

    const escolha = criar("label", "escolha-admin escolha-transportadora-admin", "Transportadora");

    const select = document.createElement("select");

    select.className = "select-transportadora-admin";

    if(semColunaTransportadoraAdmin){

        select.disabled = true;

        select.title = "Falta rodar no Supabase o SQL dos terceiros (terceiros.sql)";

        opcoesTransportadoraAdmin(select, null);

        escolha.appendChild(select);

        return escolha;
    }

    select.title = "Qual transportadora é este login (ele vê em Viagens todas as viagens dela)";

    opcoesTransportadoraAdmin(select, perfil.transportadora_id);

    select.addEventListener("change", async () => {

        const anterior = perfil.transportadora_id ?? null;

        const escolhida = select.value ? Number(select.value) : null;

        select.disabled = true;

        const salvou = await salvarPerfilAdmin(perfil, { transportadora_id: escolhida });

        select.disabled = false;

        if(!salvou){

            select.value = anterior ? String(anterior) : "";

            return;
        }

        // transportadora escolhida sem o acesso da página: ele não conseguiria abrir
        if(escolhida && !perfil.acessos.includes("viagens")){

            mostrarToast("Salvo. Marque também \"Viagens (transportadora)\" para ele abrir a página");
        }
    });

    escolha.appendChild(select);

    return escolha;
}
