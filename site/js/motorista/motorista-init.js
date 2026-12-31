// ======================================
// MINHAS ENTREGAS - INIT
// ======================================
// Sempre o ÚLTIMO script da página. Quem não tem o acesso "motorista" (nem é admin) já foi mandado embora pelo auth-guard.js. O admin ganha o "Ver como o motorista".

(async function init(){

    desenharMotorista();

    // as fotos tiradas sem internet, salvas no celular (motorista-fotos-salvas.js): sem esperar, os
    // passos ganham elas quando o aparelho responder
    carregarFotosSalvasMotorista();

    // o 📍 Ligar a localização, se ainda não tem a permissão (motorista-localizacao.js)
    prepararLocalizacaoMotorista();

    adminNaPaginaMotorista = await ehAdmin();

    if(adminNaPaginaMotorista) await prepararVerComoMotorista();

    recargaMotorista.iniciar();

    await carregarEntregasMotorista();

    // as entregas na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

    // a página passa a abrir sem internet (motorista-copia.js): depois da carga, para a cópia dos
    // arquivos não disputar a internet com ela
    prepararPaginaSemInternet();

    // o 🔔 Ligar os avisos dos serviços (motorista-avisos.js): depois da carga, que diz se o
    // login é de um motorista
    prepararAvisosMotorista();

})();
