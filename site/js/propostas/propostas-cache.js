// ======================================
// PROPOSTAS - CACHE E LIMPAR TUDO
// ======================================
// Salva/restaura o preenchimento no navegador e limpa a tela. Só salva depois de repor o que estava
// salvo (o init carrega as tabelas antes): digitar enquanto carrega não grava a tela vazia por cima
// da proposta. dadosDaTelaProposta() é o que a tela tem: o 📤 Mandar para gerar guarda junto, e o
// 📄 Abrir da fila põe de volta no lugar do cache.

// ======================================
// CACHE (Gerar Textos + Calcular Desconto)
// ======================================
// Salva sozinho no navegador (localStorage) pra não perder
// nada se a página recarregar ou o navegador travar.
// Só cobre "Gerar Textos" e "Calcular Desconto".

// a chave (CHAVE_CACHE_PROPOSTA) fica em fila-propostas.js: a fila do Gerar no
// Zoho também grava nela (📄 Abrir na tela de propostas)

// o init repõe o que estava salvo só depois de carregar as tabelas: salvar
// antes disso (alguém digitando enquanto carrega) gravaria a tela ainda vazia
// por cima da proposta guardada
let cacheRestaurado = false;


// tudo o que a tela tem (o que o cache guarda; o 📤 Mandar para gerar manda junto)
function dadosDaTelaProposta(){

    const equipamentos = [];

    document.querySelectorAll(".equipamento-linha").forEach(linha => {

        const bloco =
            document.querySelector(
                `.desconto-item[data-equip-id="${linha.dataset.equipId}"]`
            );

        equipamentos.push({

            modelo:
                linha.querySelector(".equipamento")?.value || "",

            quantidade:
                linha.querySelector(".quantidadeEquipamento")?.value || "1",

            valorTabelaManual:
                bloco?.dataset.editadoManual === "1"
                    ? bloco.querySelector(".descValorTabela")?.value || ""
                    : "",

            percentual:
                bloco?.querySelector(".descPercentual")?.value || "",

            valorDesejado:
                bloco?.querySelector(".descValorDesejado")?.value || "",

            totalComSeguro:
                bloco?.querySelector(".descTotalSeguro")?.value || ""
        });
    });

    const dados = {

        nomeCliente: $("nomeCliente")?.value || "",
        periodo: $("periodo")?.value || "",
        periodos: $("periodos")?.value || "",
        cidade: $("cidade")?.value || "",
        valorFrete: $("valorFrete")?.value || "",
        // os dois campos do 📤 Mandar para gerar (propostas-gerar.js)
        contatoGerar: $("contatoGerar")?.value || "",
        observacaoGerar: $("observacaoGerar")?.value || "",
        freteBonificado: obterFreteBonificado(),
        formaPagamento: $("formaPagamento")?.value || "",
        prazoPagamento: $("prazoPagamento")?.value || "",
        // a forma salva já é desta versão em diante (ver restaurarCache)
        pagamentoClienteNovoPadrao: true,
        locacaoComplementarAtiva: locacaoComplementarAtiva,
        bitributacaoAtiva: bitributacaoAtiva,
        valorDiariaAtivo: valorDiariaAtivo,
        emojisAtivo: emojisAtivo,
        cidadeSaida: cidadeSaidaAtual,
        separarPagamentoAtivo: separarPagamentoAtivo,
        freteNoTotalAtivo: freteNoTotalAtivo,
        aprovacaoCadastralAtiva: aprovacaoCadastralAtiva,
        equipamentos: equipamentos
    };

    return dados;
}


function salvarCache(){

    if(!cacheRestaurado) return;

    gravarLocalJSON(CHAVE_CACHE_PROPOSTA, dadosDaTelaProposta());
}


function restaurarCache(){

    const dados = lerLocalJSON(CHAVE_CACHE_PROPOSTA);

    cacheRestaurado = true;

    if(!dados) return;

    if($("nomeCliente")) $("nomeCliente").value = dados.nomeCliente || "";
    if($("periodo")) $("periodo").value = dados.periodo || "";
    if($("periodos")) $("periodos").value = dados.periodos || "";
    if($("cidade")) $("cidade").value = dados.cidade || "";
    if($("valorFrete")) $("valorFrete").value = dados.valorFrete || "";
    if($("contatoGerar")) $("contatoGerar").value = dados.contatoGerar || "";
    if($("observacaoGerar")) $("observacaoGerar").value = dados.observacaoGerar || "";

    if($("freteBonificado")){

        $("freteBonificado").value =
            FRETES_BONIFICADOS.includes(dados.freteBonificado)
                ? dados.freteBonificado
                : "";
    }

    // Cliente novo virou o padrão de todo mundo (v16.52.0): o que foi salvo
    // antes (sem a marca) passa uma vez para ele; dali em diante vale a escolha
    // de cada um. O prazo digitado fica guardado para quando voltar ao Boleto.
    $("formaPagamento").value =
        dados.pagamentoClienteNovoPadrao === true
            ? (dados.formaPagamento || "")
            : FORMA_CLIENTE_NOVO;

    $("prazoPagamento").value = dados.prazoPagamento || "";

    atualizarCampoPrazo();

    locacaoComplementarAtiva = dados.locacaoComplementarAtiva === true;

    // ativada por padrão (cache antigo, sem o campo, fica ativada)
    bitributacaoAtiva = dados.bitributacaoAtiva !== false;

    // também mostra/esconde o botão da bitributação
    atualizarBotaoLocacaoComplementar();

    valorDiariaAtivo = dados.valorDiariaAtivo === true;

    atualizarBotaoValorDiaria();

    emojisAtivo = dados.emojisAtivo !== false;

    atualizarBotaoEmojis();

    cidadeSaidaAtual =
        dados.cidadeSaida === "JOINVILLE"
            ? "JOINVILLE"
            : "ITAJAI";

    atualizarBotaoCidadeSaida();

    separarPagamentoAtivo = dados.separarPagamentoAtivo === true;

    atualizarBotaoSepararPagamento();

    freteNoTotalAtivo = dados.freteNoTotalAtivo === true;

    atualizarBotaoFreteNoTotal();

    // ativada por padrão (cache antigo, sem o campo, fica ativada)
    aprovacaoCadastralAtiva = dados.aprovacaoCadastralAtiva !== false;

    atualizarBotaoAprovacaoCadastral();

    const equipamentos =
        Array.isArray(dados.equipamentos)
            ? dados.equipamentos
            : [];

    if(!equipamentos.length) return;

    // guarda a linha de cada equipamento restaurado (pelo índice salvo)
    const linhasRestauradas = [];

    equipamentos.forEach((equip, index) => {

        let linha;

        if(index === 0){

            linha =
                document.querySelector(
                    '.equipamento-linha[data-equip-id="1"]'
                );

        }else{

            adicionarEquipamento();

            const todasLinhas =
                document.querySelectorAll(".equipamento-linha");

            linha = todasLinhas[todasLinhas.length - 1];
        }

        if(!linha) return;

        linhasRestauradas[index] = linha;

        linha.querySelector(".equipamento").value = equip.modelo || "";
        linha.querySelector(".quantidadeEquipamento").value = equip.quantidade || "1";
    });

    // dispara o fluxo normal, que cria os blocos de desconto
    // com os valores automáticos de tabela
    gerarTextos();
    mostrarFretes();

    // agora repõe o que era manual em cada bloco, achando o bloco
    // pelo id da linha (linha sem modelo não gera bloco, então
    // o índice sozinho não serve)
    equipamentos.forEach((equip, index) => {

        const linha = linhasRestauradas[index];

        if(!linha) return;

        const bloco =
            document.querySelector(
                `.desconto-item[data-equip-id="${linha.dataset.equipId}"]`
            );

        if(!bloco) return;

        if(equip.valorTabelaManual){

            bloco.dataset.editadoManual = "1";

            bloco.querySelector(".descValorTabela").value =
                equip.valorTabelaManual;

            bloco.dataset.valorTabela =
                brToNumber(equip.valorTabelaManual);
        }

        if(equip.percentual){

            bloco.querySelector(".descPercentual").value =
                equip.percentual;

        }else if(equip.totalComSeguro){

            // o Valor desejado sai do total na hora do cálculo
            bloco.querySelector(".descTotalSeguro").value =
                equip.totalComSeguro;

        }else if(equip.valorDesejado){

            bloco.querySelector(".descValorDesejado").value =
                equip.valorDesejado;
        }

        calcularDescontoBloco(bloco);
    });

    // de novo com todos os campos no lugar: o frete do Total com
    // seguro fica no primeiro equipamento que usa o total
    recalcularDescontos();
}


// salva sozinho sempre que algo mudar dentro de
// "Gerar Textos" ou "Calcular Desconto"
document.addEventListener("input", (evento) => {

    const card =
        evento.target.closest(".card");

    if(!card) return;

    const ehGerarTextos =
        card.querySelector("#listaEquipamentosProposta");

    const ehDesconto =
        card.classList.contains("desconto-card");

    if(ehGerarTextos || ehDesconto){

        salvarCache();
    }
});


// ======================================
// LIMPAR TUDO
// ======================================

function limparTudo(){

    const confirmar =
        confirm(
            "Tem certeza que quer limpar tudo? Essa ação não pode ser desfeita."
        );

    if(!confirmar) return;

    if($("nomeCliente")) $("nomeCliente").value = "";
    if($("periodo")) $("periodo").value = "";
    if($("periodos")) $("periodos").value = "";
    if($("cidade")) $("cidade").value = "";
    if($("valorFrete")) $("valorFrete").value = "";
    if($("contatoGerar")) $("contatoGerar").value = "";
    if($("observacaoGerar")) $("observacaoGerar").value = "";
    if($("freteBonificado")) $("freteBonificado").value = "";

    // remove as linhas extras de equipamento, deixa só a primeira,
    // limpa ela
    document.querySelectorAll(".equipamento-linha").forEach((linha, index) => {

        if(index === 0){

            linha.querySelector(".equipamento").value = "";
            linha.querySelector(".quantidadeEquipamento").value = "1";

        }else{

            linha.remove();
        }
    });

    proximoEquipId = 2;

    if($("textoOportunidade")) $("textoOportunidade").innerText = "";
    if($("textoOrcamento")) $("textoOrcamento").innerText = "";

    if($("resultadoFretes")){

        $("resultadoFretes").innerHTML =
            "Nenhum frete consultado";
    }

    // reseta o card de desconto pro estado inicial
    renderizarDescontosPorEquipamento([]);

    // a configuração fica, menos a aprovação cadastral: ela vale por cliente,
    // e o próximo pode ser novo (sem ela, sairia sem pedir a aprovação)
    aprovacaoCadastralAtiva = true;

    atualizarBotaoAprovacaoCadastral();

    removerLocal(CHAVE_CACHE_PROPOSTA);

    mostrarToast("Tudo limpo");
}
