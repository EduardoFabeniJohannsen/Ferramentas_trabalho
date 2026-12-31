// ======================================
// ADMIN - INIT
// ======================================
// Ligações iniciais. Sempre o ÚLTIMO script da página.
// Quem não é admin já foi mandado embora pelo auth-guard.js.

(async function init(){

    // a última aba aberta, ou a do endereço (admin-abas.js)
    abrirAbaAdminGuardada();

    // o 🔔 aviso de aparelho novo neste navegador (admin-avisos.js): o já inscrito fica guardado; o
    // toque na notificação com o Admin aberto abre o 📱 Aparelhos
    prepararAvisosAdmin();

    navigator.serviceWorker?.addEventListener("message", abrirAvisoAdmin);

    // as decisões do sistema (configuracoes.js) já; o valor das que o admin muda chega do banco
    desenharConfiguracoes();

    carregarConfiguracoesAdmin();

    // no número do ✏️ Mudar: Enter salva e Esc cancela
    $("listaConfiguracoes").addEventListener("keydown", teclaConfiguracao);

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

    // o 💾 Armazenamento (o banco e o tráfego de saída): o botão da aba acende acima do limiar
    carregarArmazenamento();

    // o tempo de "parado há 12 min" continua contando sem ninguém avisar
    setInterval(desenharUsuariosOnline, 30000);

    // as colunas Motorista e Transportadora (e o novo login de terceiro) precisam
    // das listas: desenha de novo quando as três chegarem
    await Promise.all([carregarMotoristasAdmin(), carregarTransportadorasAdmin(), carregarPerfisAdmin()]);

    desenharPerfis();

    atualizarNovoLogin();

    // os logins na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

    // o histórico mostra o e-mail de cada login e quem não usou: depois dos perfis
    carregarUsoSite();

    // aparelhos depois dos perfis: a lista mostra o e-mail de cada login
    await carregarAparelhos();

    // pedido novo aparece sozinho (só com a aba à vista)
    setInterval(() => {

        if(document.visibilityState === "visible") carregarAparelhos();

    }, configuracao("INTERVALO_APARELHOS_ADMIN_MS"));

})();
