// ======================================
// AGENDA - INIT
// ======================================
// Ligações de eventos e carga inicial (modo, tema e ordem salvos; a lista é buscada junto com as
// preferências do perfil, e a tela espera as duas). Sempre o ÚLTIMO script da página.

// ======================================
// INIT
// ======================================

(function init(){

    preencherSelect("agTipo", TIPOS, undefined, rotuloTipo);

    // transferência entre unidades: as caixas de saída e destino (agenda-unidades.js)
    prepararSelectsUnidades();

    ["agUnidadeSaida", "agUnidadeDestino"].forEach(id => {

        $(id).addEventListener("change", aplicarUnidades);
    });

    preencherSelect("agStatus", STATUS_AGENDA);

    preencherSelect("agTransportadora", TRANSPORTADORAS, "Sem transportadora");

    // trocou a transportadora: o motorista antigo não vale mais
    $("agTransportadora").addEventListener(
        "change",
        () => atualizarOpcoesMotorista($("agTransportadora").value, "")
    );

    $("agFreteConta").addEventListener(
        "change",
        atualizarCamposConta
    );

    // frete dividido: a conta do cliente acompanha o que for digitado
    ["agFrete", "agFreteNossa"].forEach(id =>
        $(id).addEventListener("input", atualizarTextoFreteCliente)
    );

    // filtro de datas: busca, "selecionar tudo" e fechar ao clicar fora
    $("buscaDatas").addEventListener("input", desenharPainelDatas);

    $("marcarTodasDatas").addEventListener("change", alternarTodasDatas);

    $("marcarTodosStatus").addEventListener("change", alternarTodosStatus);

    $("marcarTodosTipos").addEventListener("change", alternarTodosTipos);

    // filtro de motorista: busca e "selecionar tudo"
    $("buscaMotoristas").addEventListener("input", desenharPainelMotoristas);

    $("marcarTodosMotoristas").addEventListener("change", alternarTodosMotoristas);

    document.addEventListener("click", (evento) => {

        // o clique redesenhou o que foi clicado (ex: chip da transportadora):
        // ele já saiu da página e não dá pra saber onde estava
        if(!evento.target.isConnected) return;

        if(!evento.target.closest(".filtro-geral")){

            fecharPainelFiltros();
        }

        if(!evento.target.closest(".filtro-datas")){

            fecharPainelDatas();
        }

        if(!evento.target.closest(".filtro-status")){

            fecharPainelStatus();
        }

        if(!evento.target.closest(".filtro-tipos")){

            fecharPainelTipos();
        }

        if(!evento.target.closest(".filtro-motoristas")){

            fecharPainelMotoristas();
        }

        if(!evento.target.closest(".filtro-colunas")){

            fecharPainelColunas();
        }

        if(!evento.target.closest(".filtro-botoes")){

            fecharPainelBotoes();
        }
    });

    $("agTipo").addEventListener(
        "change",
        atualizarCamposTipo
    );

    // pesquisa por endereço, cliente ou patrimônio (Esc limpa)
    $("buscaAgenda").addEventListener("input", digitarBuscaAgenda);

    $("buscaAgenda").addEventListener(
        "keydown",
        evento => {

            if(evento.key === "Escape" && $("buscaAgenda").value){

                evento.stopPropagation();

                limparBuscaAgenda();
            }
        }
    );

    // retirada recolhida (entrega): clique ou Enter abre e fecha
    $("tituloRetirada").addEventListener("click", alternarRetirada);

    $("tituloRetirada").addEventListener(
        "keydown",
        evento => {

            if(evento.key === "Enter" || evento.key === " "){

                evento.preventDefault();

                alternarRetirada();
            }
        }
    );

    // plataformas sempre em maiúsculo enquanto digita (as linhas de
    // equipamento vão juntas para o campo escondido agPlataforma)
    $("listaPlataformas").addEventListener("input", digitarPlataforma);

    // outros contratos da coleta: as linhas vão para o campo escondido
    $("listaOutrosContratos").addEventListener("input", sincronizarOutrosContratos);

    $("agPlataformaRecolha").addEventListener("input", forcarMaiusculo);

    // horário: números viram HH:MM sozinhos
    $("agHorario").addEventListener("input", mascararCampoHorario);

    // carrega em outro dia (agenda-carregamento.js)
    ligarCamposCarregamento();

    // cliente: sugere os anteriores e puxa endereço, contato e e-mails
    ligarSugestoesClientes();

    // frete: o último usado para o local do cliente (agenda-frete-local.js)
    ligarSugestaoFrete();

    // motorista: o veículo dele carrega as máquinas? (agenda-carga-veiculo.js)
    ligarCargaVeiculo();

    // ficha de locação: no contrato BID, a dica do que vai no Zap (agenda-ficha-locacao.js)
    ligarFichaLocacao();

    // período: sugestões enquanto digita e formato certo ao sair do campo
    $("agPeriodo").addEventListener("input", atualizarSugestoesPeriodo);

    $("agPeriodo").addEventListener(
        "change",
        () => {

            const resultado =
                normalizarPeriodo($("agPeriodo").value);

            if(resultado.valor !== undefined){

                $("agPeriodo").value = resultado.valor;
            }
        }
    );

    // rascunho: guarda sozinho o que for digitado no formulário
    $("modalAgenda").addEventListener("input", agendarRascunho);

    $("modalAgenda").addEventListener("change", agendarRascunho);

    $("ordemAgenda").addEventListener(
        "change",
        () => definirOrdem($("ordemAgenda").value)
    );

    if(lerLocal(CHAVE_AGENDA_MODO) === "expedicao"){

        modoVisualizacao = "expedicao";
    }

    aplicarTema(lerLocal(CHAVE_AGENDA_TEMA));

    const ordemSalva = lerLocal(CHAVE_AGENDA_ORDEM);

    if(ORDENS.some(ordem => ordem.valor === ordemSalva)){

        ordemAgenda = ordemSalva;
    }

    // mostra "Carregando...", descobre quem está logado (a ordem das colunas
    // é de cada usuário) e busca tudo no Supabase
    renderizarAgenda();

    // as escolhas do usuário (as do perfil já no navegador)
    function lerPreferenciasAgenda(){

        carregarOrdemColunas();

        carregarColunasVisiveis();

        // a coluna clicada para ordenar, no transportador (agenda-ordem-colunas.js)
        carregarOrdemColuna();

        carregarBotoesLinha();

        // os status desmarcados no filtro (salvos por usuário e por modo)
        carregarStatusFiltro();

        // os tipos desmarcados no filtro (salvos por usuário; só no transportador)
        carregarTiposFiltro();

        // os motoristas marcados no filtro (salvos por usuário e por modo)
        carregarMotoristasFiltro();
    }

    obterUsuarioAgenda().then(usuario => {

        usuarioAgenda = usuario;

        // as escolhas guardadas no perfil (feitas em outro aparelho) passam para o navegador
        // antes de a agenda ler (agenda-preferencias.js; não dá erro: sem banco, valem as daqui).
        // A lista vem junto, sem esperar por elas (a busca não depende delas): só a tela espera
        const preferencias = baixarPreferenciasAgenda().then(lerPreferenciasAgenda);

        // com a lista na tela: o tempo para abrir do Histórico de uso (uso-registro.js) e a
        // confirmação que o 🔔 de outra página pediu (agenda-email-confirmacao.js)
        recarregarAgenda(false, false, preferencias).then(() => {

            marcarPaginaPronta();

            abrirConfirmacaoDoEndereco();
        });

        preferencias.then(() => {

            // mudou algo em outro navegador: atualiza aqui (agenda-tempo-real.js e recarga-viva.js)
            recargaAgenda.iniciar();

            // abre sem internet e sobe o que foi feito sem ela (agenda-offline-tela.js)
            iniciarOffline();
        });
    });

    // várias pessoas usam: ao voltar pra aba, atualiza se passou um tempo
    document.addEventListener("visibilitychange", () => {

        if(document.visibilityState !== "visible") return;

        if(Date.now() - ultimoCarregamento < INTERVALO_VOLTA_ABA_MS) return;

        // com um formulário aberto não recarrega
        if(document.querySelector(".modal-overlay.aberto")) return;

        // só o que mudou enquanto a aba estava escondida (agenda-sincronizar.js)
        recarregarAgenda(false, true);
    });

})();
