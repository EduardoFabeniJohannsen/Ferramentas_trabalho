// ======================================
// ADMIN - SUPABASE (perfis)
// ======================================
// Ler e salvar os acessos de cada usuário (tabela "perfis": o grupo, o motorista do login em
// `motorista_id` e a transportadora em `transportadora_id`) e criar usuário pela função
// `criar-usuario`. Só admin enxerga todos e altera (policies de RLS). Lê todas as colunas (`*`):
// coluna que o banco ainda não tem (o SQL dela não rodou) só não vem, e a tela desliga o que
// depende dela.

// as colunas que vieram nas linhas dizem quais o banco já tem (sem linha nenhuma, fica como estava)
function conferirColunasPerfisAdmin(linhas){

    if(!linhas.length) return;

    const tem = (coluna) => linhas.some(linha => coluna in linha);

    semColunaMotoristaAdmin = !tem("motorista_id");

    semColunaGrupoAdmin = !tem("grupo");

    semColunaTransportadoraAdmin = !tem("transportadora_id");
}


async function carregarPerfisAdmin(){

    $("contagemUsuarios").innerText = "Carregando...";

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_PERFIS)
                .select("*")
                .order("email");

        if(error) throw error;

        perfisAdmin = data || [];

        conferirColunasPerfisAdmin(perfisAdmin);

    }catch(erro){

        console.error("[admin] Falha ao carregar:", erro);

        perfisAdmin = [];

        mostrarToast("Falha ao carregar os usuários", true);
    }

    desenharPerfis();

    // o painel de online usa os e-mails que acabaram de chegar
    desenharUsuariosOnline();
}


// .select() devolve as linhas alteradas: se vier vazio, o RLS
// bloqueou (sem erro explícito) — não é admin. Devolve true se salvou.
async function salvarPerfilAdmin(perfil, dados){

    const { data, error } =
        await supabaseClient
            .from(TABELA_PERFIS)
            .update(dados)
            .eq("id", perfil.id)
            .select("*");

    if(error || !data || !data.length){

        console.error("[admin] Falha ao salvar:", error);

        mostrarToast(
            error
                ? "Erro ao salvar"
                : "Sem permissão para alterar (entre como admin)",
            true
        );

        return false;
    }

    Object.assign(perfil, data[0]);

    mostrarToast("Salvo");

    return true;
}


// Cria o usuário pela Edge Function "criar-usuario" (só admin; a
// service_role fica no servidor). Nasce só com "propostas".
// Devolve { id, email } ou { erro }.
async function criarUsuarioAdmin(email, senha){

    const { data, error } =
        await supabaseClient.functions.invoke(
            "criar-usuario",
            { body: { email: email, senha: senha } }
        );

    if(error){

        console.error("[admin] Falha ao criar usuário:", error);

        let mensagem = "Erro ao criar o usuário";

        // a função devolve { erro } no corpo da resposta
        try{

            const corpo = await error.context.json();

            if(corpo?.erro) mensagem = corpo.erro;

        }catch(erroLeitura){

            // sem corpo legível: fica a mensagem padrão
        }

        return { erro: mensagem };
    }

    return { id: data.id, email: data.email };
}
