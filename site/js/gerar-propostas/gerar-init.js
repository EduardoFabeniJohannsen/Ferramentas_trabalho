// ======================================
// GERAR NO ZOHO - INIT
// ======================================
// A primeira carga (depois de saber quem está logado, para o ✋ "Você está gerando") e o tempo real
// da fila. Sempre o ÚLTIMO script da página. Quem não tem o acesso "gerar-propostas" já foi mandado
// embora pelo auth-guard.js.

(async function init(){

    // "Carregando..."
    desenharPropostasGerar();

    await carregarLoginFila();

    carregarPropostasGerar();

    iniciarTempoRealGerar();
})();
