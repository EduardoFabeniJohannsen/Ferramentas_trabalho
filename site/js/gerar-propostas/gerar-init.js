// ======================================
// GERAR NO ZOHO - INIT
// ======================================
// A primeira carga e o tempo real da fila. Sempre o ÚLTIMO script da página. Quem não tem o acesso
// "gerar-propostas" já foi mandado embora pelo auth-guard.js.

(function init(){

    desenharPropostasGerar();

    carregarPropostasGerar();

    iniciarTempoRealGerar();
})();
