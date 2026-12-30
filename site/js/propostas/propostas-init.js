// ======================================
// PROPOSTAS - INIT
// ======================================
// Carrega as tabelas e as regras comerciais (regras-comerciais.js) e liga eventos (as Minhas mandadas
// começam antes, sem esperar as tabelas). Sempre o ÚLTIMO script da página. Lê ?cliente= e ?cidade=
// (vindos de leads.html) depois do cache e limpa o endereço.

// ======================================
// INIT
// ======================================

(async function init(){

    // as que eu mandei para o Gerar no Zoho: não depende das tabelas
    iniciarMinhasMandadas();


    // ==================================
    // CARREGAR TABELAS (Supabase)
    // ==================================

    // as regras comerciais vêm junto, sem esperar as tabelas
    const regras = carregarRegrasComerciais();

    await carregarTabela();

    await carregarFretes();

    await regras;

    mostrarRegrasComerciais();

    // o botão diz o % da bitributação (sem cache, o restaurarCache não passa por ele)
    atualizarBotaoBitributacao();

    avisarFalhaCarregamento();


    // ==================================
    // EQUIPAMENTOS
    // ==================================

    configurarEventosEquipamentos();


    // ==================================
    // CACHE (repõe o que tava salvo)
    // ==================================

    restaurarCache();

    // sem nada salvo, a forma é a do HTML (Cliente novo): mostra a dica do prazo
    atualizarCampoPrazo();


    // ==================================
    // VEIO DA PÁGINA DE LEADS
    // ==================================
    // propostas.html?cliente=X&cidade=Y. Vem depois do cache pra valer sobre
    // ele, e limpa o endereço pra um F5 não apagar o que for digitado depois.

    const parametros =
        new URLSearchParams(window.location.search);

    if(parametros.has("cliente") || parametros.has("cidade")){

        if(parametros.has("cliente")){

            $("nomeCliente").value = parametros.get("cliente");
        }

        if(parametros.has("cidade")){

            $("cidade").value = parametros.get("cidade");
        }

        gerarTextos();

        mostrarFretes();

        salvarCache();

        history.replaceState(null, "", window.location.pathname);
    }


    // ==================================
    // NOME CLIENTE
    // ==================================

    if($("nomeCliente")){

        $("nomeCliente")
            .addEventListener(
                "input",
                gerarTextos
            );
    }


    // ==================================
    // PERÍODO
    // ==================================

    if($("periodo")){

        $("periodo")
            .addEventListener(
                "input",
                () => {

                    gerarTextos();

                    mostrarFretes();

                }
            );
    }


    // ==================================
    // PERÍODOS (quantidade; vazio = 1)
    // ==================================

    if($("periodos")){

        $("periodos")
            .addEventListener(
                "input",
                () => {

                    gerarTextos();

                    mostrarFretes();

                }
            );

        // valor inválido (letra, 0, negativo) é apagado ao
        // sair do campo (vazio = 1 período)
        $("periodos")
            .addEventListener(
                "blur",
                () => {

                    const campo = $("periodos");

                    const numero =
                        parseInt(campo.value, 10);

                    if(
                        campo.value.trim() &&
                        (!Number.isFinite(numero) || numero < 1)
                    ){

                        campo.value = "";

                        gerarTextos();

                        mostrarFretes();

                        salvarCache();
                    }
                }
            );
    }


    // ==================================
    // CIDADE
    // ==================================

    if($("cidade")){

        $("cidade")
            .addEventListener(
                "input",
                () => {

                    gerarTextos();

                    mostrarFretes();

                }
            );
    }


    // ==================================
    // FRETE
    // ==================================

    if($("valorFrete")){

        // gerarTextos refaz o Calcular Desconto e o Resumo da proposta
        $("valorFrete")
            .addEventListener(
                "input",
                gerarTextos
            );
    }


    // frete bonificado: muda a locação complementar, o Total com seguro e o Resumo
    if($("freteBonificado")){

        $("freteBonificado")
            .addEventListener(
                "change",
                gerarTextos
            );
    }


    // as tabelas carregadas e o formulário pronto: o tempo para abrir do Histórico de uso (uso-registro.js)
    marcarPaginaPronta();

})();
