// ======================================
// ESTOQUE - INIT
// ======================================
// Ligações iniciais (restaura a filial salva). Sempre o ÚLTIMO script da página.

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

        document.querySelector(".barra-upload").style.display = "none";

        return;
    }

    const salva = lerLocal(CHAVE_FILIAL_ESTOQUE);

    if(FILIAIS[salva]) filialAtual = salva;

    // filial salva (ou padrão) sem acesso: usa a primeira liberada
    if(!liberadas.includes(filialAtual)) filialAtual = liberadas[0];

    // esconde o botão das filiais sem acesso (e a troca, se sobrou só uma)
    document.querySelectorAll(".btn-filial").forEach(botao => {

        if(!liberadas.includes(botao.dataset.filial)){

            botao.style.display = "none";
        }
    });

    if(liberadas.length === 1){

        document.querySelector(".troca-filial").style.display = "none";
    }

    atualizarFilialNaTela();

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
