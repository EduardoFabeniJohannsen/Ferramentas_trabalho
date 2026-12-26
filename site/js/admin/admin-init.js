// ======================================
// ADMIN - INIT
// ======================================
// Ligações iniciais. Sempre o ÚLTIMO script da página.
// Quem não é admin já foi mandado embora pelo auth-guard.js.

(async function init(){

    // a última aba aberta (admin-abas.js)
    abrirAbaAdminGuardada();

    $("filtroUsuarios").addEventListener(
        "input",
        desenharPerfis
    );

    // Enter no e-mail ou na senha cria o usuário
    ["novoEmail", "novaSenha"].forEach(id => {

        $(id).addEventListener(
            "keydown",
            (evento) => {

                if(evento.key === "Enter") criarUsuario();
            }
        );
    });

    $("filtroErrosPagina").addEventListener(
        "change",
        desenharErrosSite
    );

    desenharPerfis();

    carregarErrosSite();

    // o 💾 Armazenamento (o banco e o tráfego de saída): o botão da aba acende acima de 80%
    carregarArmazenamento();

    // o tempo de "parado há 12 min" continua contando sem ninguém avisar
    setInterval(desenharUsuariosOnline, 30000);

    // a coluna Motorista precisa da lista dos motoristas: desenha de novo quando
    // as duas chegarem
    await Promise.all([carregarMotoristasAdmin(), carregarPerfisAdmin()]);

    desenharPerfis();

    // o histórico mostra o e-mail de cada login e quem não usou: depois dos perfis
    carregarUsoSite();

    // aparelhos depois dos perfis: a lista mostra o e-mail de cada login
    await carregarAparelhos();

    // pedido novo aparece sozinho (só com a aba à vista)
    setInterval(() => {

        if(document.visibilityState === "visible") carregarAparelhos();

    }, 30000);

})();
