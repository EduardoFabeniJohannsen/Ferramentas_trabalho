// ======================================
// VIAGENS DA TRANSPORTADORA - INIT
// ======================================
// Sempre o ÚLTIMO script da página. Quem não tem o acesso "viagens" (nem é admin) já foi mandado
// embora pelo auth-guard.js. Abre no mês de hoje; o admin ganha o "Ver como a transportadora".

(async function init(){

    $("viagensMes").value = mesViagens;

    desenharViagens();

    adminNaPaginaViagens = await ehAdmin();

    if(adminNaPaginaViagens) await prepararVerComoViagens();

    recargaViagens.iniciar();

    await carregarViagens();

    // as viagens na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

})();
