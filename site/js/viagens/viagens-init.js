// ======================================
// VIAGENS DA TRANSPORTADORA - INIT
// ======================================
// Sempre o ÚLTIMO script da página. Quem não tem o acesso "viagens" (nem é admin) já foi mandado
// embora pelo auth-guard.js. Abre no mês de hoje (com #fretes no endereço, na 💲 Tabela de fretes; com
// #ocs, nas 📄 Ordens de compra); o admin ganha o "Ver como a transportadora".

(async function init(){

    $("viagensMes").value = mesViagens;

    desenharViagens();

    adminNaPaginaViagens = await ehAdmin();

    if(adminNaPaginaViagens) await prepararVerComoViagens();

    // a 💲 Tabela de fretes (viagens-fretes-tela.js): depois do admin, que pede a do "Ver como"
    prepararFretesViagens();

    recargaViagens.iniciar();

    await carregarViagens();

    // as viagens na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

})();
