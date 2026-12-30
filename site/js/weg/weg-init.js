// ======================================
// WEG - INIT
// ======================================
// Ligações iniciais. Sempre o ÚLTIMO script da página. A página espera o contrato do banco
// (carregarContratoWEG: os termos e os preços).

// ======================================
// INIT
// ======================================

(async function init() {

    montarSelectUnidade();

    await carregarContratoWEG();

    desenharTermosWEG();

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
