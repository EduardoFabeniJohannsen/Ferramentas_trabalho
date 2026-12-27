// ======================================
// ESTOQUE - INIT
// ======================================
// Ligações iniciais (restaura a filial salva, ou "Todas as filiais"; no celular, o envio começa
// fechado). Sempre o ÚLTIMO script da página.

// ======================================
// INIT
// ======================================

(async function init(){

    // filiais que o usuário pode ver (tabela "perfis")
    await carregarPerfil();

    const liberadas =
        Object.keys(FILIAIS).filter(chave => temFilial(chave));

    if(!liberadas.length){

        $("estoqueAtualizado").innerText =
            "Sem acesso a nenhuma filial do estoque. Fale com o administrador.";

        document.querySelector(".troca-filial").style.display = "none";

        $("dobraEnvio").style.display = "none";

        return;
    }

    const salva = lerLocal(CHAVE_FILIAL_ESTOQUE);

    if(FILIAIS[salva] || (salva === FILIAL_TODAS && liberadas.length > 1)) filialAtual = salva;

    // filial salva (ou padrão) sem acesso: usa a primeira liberada
    if(filialAtual !== FILIAL_TODAS && !liberadas.includes(filialAtual)) filialAtual = liberadas[0];

    // a caixa Filial: as liberadas (e "Todas as filiais", com mais de uma); com uma só, some
    desenharEscolhaFilial();

    $("escolhaFilial").addEventListener("change", (evento) => trocarFilial(evento.target.value));

    if(liberadas.length === 1){

        document.querySelector(".troca-filial").style.display = "none";
    }

    atualizarFilialNaTela();

    // no computador o envio fica aberto; no celular, fechado (quem consulta quase nunca envia)
    $("dobraEnvio").open = !celularEstoque();

    ligarFiltrosEstoque();

    // a vista da última vez: 📦 Resumo ou 📍 Nos clientes (estoque-obras.js)
    mudarVistaEstoque(lerLocal(CHAVE_VISTA_ESTOQUE));

    $("btnEnviarEstoque").addEventListener(
        "click",
        () => $("arquivoEstoque").click()
    );

    $("arquivoEstoque").addEventListener(
        "change",
        lerArquivo
    );

    await carregarResumoPublicado(false);

    // o resumo na tela: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

    // para a ficha do patrimônio: o estoque das outras filiais, as medidas do folder e os veículos
    // das transportadoras (o 🚚 Quem carrega)
    carregarEstoqueDasFiliais();

    carregarFolderPublicado();

    carregarFrotaEstoque();

    // ao voltar pra aba, puxa o resumo (e o folder e os veículos) mais novo
    document.addEventListener(
        "visibilitychange",
        () => {

            if(document.hidden) return;

            if(!previaAtual) carregarResumoPublicado(true);

            carregarEstoqueDasFiliais();

            carregarFolderPublicado();

            carregarFrotaEstoque();
        }
    );

})();
