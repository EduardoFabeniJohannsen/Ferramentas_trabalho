// ======================================
// TRANSPORTADORAS - INIT
// ======================================
// Confere se é admin (quem não é fica só vendo: some Nova/Excluir transportadora e Novo item), liga
// os eventos e carrega os dados. Quem não tem acesso já saiu pelo auth-guard.js. Sempre o ÚLTIMO
// script da página.

(async function init(){

    // Entrar na página: admin ou acesso "transportadoras" (o auth-guard.js
    // já mandou embora quem não tem). Editar: só admin; os outros só veem.
    // Quem protege os dados de verdade é o RLS no Supabase.
    transpSoLeitura = !(await ehAdmin());

    if(transpSoLeitura){

        ["btnNovaTransportadora", "btnExcluirTransportadora", "btnNovoItem"]
            .forEach(id => { $(id).style.display = "none"; });

        $("dicaTransp").innerText =
            "Consulta de transportadoras, veículos, motoristas e PDFs da documentação. Só o admin cadastra e edita.";
    }

    $("conteudoTransp").style.display = "";

    $("selectTransportadora").addEventListener(
        "change",
        () => {

            transpAtual = $("selectTransportadora").value;

            gravarLocal(CHAVE_TRANSP_ULTIMA, transpAtual);

            recarregarTransp();
        }
    );

    document.addEventListener("keydown", (evento) => {

        if(evento.key === "Escape") fecharModalTransp();
    });

    desenharListaTransp();

    try{

        await carregarListaTransportadoras();

    }catch(erro){

        console.error("[transportadoras] Falha ao carregar a lista:", detalhesErroTransp(erro));

        mostrarToast("Falha ao carregar as transportadoras", true);
    }

    const salva = lerLocal(CHAVE_TRANSP_ULTIMA) || "";

    transpAtual =
        (transpLista.includes(salva) || (salva === TRANSP_TODAS && transpLista.length))
            ? salva
            : (transpLista[0] || "");

    desenharSelectTransportadora();

    await recarregarTransp();

    // a transportadora na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

})();
