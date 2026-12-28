// ======================================
// MINHAS ENTREGAS - INIT
// ======================================
// Sempre o ÚLTIMO script da página. Quem não tem o acesso "motorista" (nem é admin) já foi mandado embora pelo auth-guard.js. O admin ganha o "Ver como o motorista".

(async function init(){

    desenharMotorista();

    // o 📍 Ligar a localização, se ainda não tem a permissão (motorista-localizacao.js)
    prepararLocalizacaoMotorista();

    adminNaPaginaMotorista = await ehAdmin();

    if(adminNaPaginaMotorista) await prepararVerComoMotorista();

    recargaMotorista.iniciar();

    await carregarEntregasMotorista();

    // as entregas na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

    // o 🔔 Ligar os avisos de serviço novo (motorista-avisos.js): depois da carga, que diz se o
    // login é de um motorista
    prepararAvisosMotorista();

})();
