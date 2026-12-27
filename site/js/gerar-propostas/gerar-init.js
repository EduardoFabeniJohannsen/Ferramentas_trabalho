// ======================================
// GERAR NO ZOHO - INIT
// ======================================
// A primeira carga (depois de saber quem está logado, para o ✋ "Você está gerando"), o tempo real
// da fila e o 🔔 do aviso sonoro. Sempre o ÚLTIMO script da página. Quem não tem o acesso
// "gerar-propostas" já foi mandado embora pelo auth-guard.js.

(async function init(){

    // o 🔔 e o som destravado no primeiro clique (gerar-som.js)
    prepararSomGerar();

    // "Carregando..."
    desenharPropostasGerar();

    await carregarLoginFila();

    // com a fila na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    carregarPropostasGerar().then(() => marcarPaginaPronta());

    iniciarTempoRealGerar();
})();
