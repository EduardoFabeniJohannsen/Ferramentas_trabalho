// ======================================
// WEG - INIT
// ======================================
// Ligações iniciais. Sempre o ÚLTIMO script da página. A lista espera os equipamentos e preços do
// banco (carregarItensWEG).

// ======================================
// INIT
// ======================================

(async function init() {

    montarSelectUnidade();

    await carregarItensWEG();

    montarListaEquipamentos();

    restaurarCacheWEG();

    gerarDocumento();

    marcarPaginaPronta();

    desenharTituloWEG();

    // qualquer mudança regera o documento e o título e salva no cache
    const atualizar = () => {

        gerarDocumento();

        desenharTituloWEG();

        salvarCacheWEG();
    };

    document
        .querySelectorAll(".quantidadeEquipamento")
        .forEach((input) => {

            input.addEventListener(
                "input",
                atualizar
            );
        });

    $("dataInicio").addEventListener(
        "input",
        atualizar
    );

    $("valorFrete").addEventListener(
        "input",
        atualizar
    );

    $("periodos").addEventListener(
        "input",
        atualizar
    );

    $("unidadeWEG").addEventListener(
        "change",
        atualizar
    );

    // períodos inválido (vazio, 0, negativo) volta pra 1 ao sair do campo
    $("periodos").addEventListener(
        "blur",
        () => {

            $("periodos").value = obterPeriodos();

            atualizar();
        }
    );

})();
