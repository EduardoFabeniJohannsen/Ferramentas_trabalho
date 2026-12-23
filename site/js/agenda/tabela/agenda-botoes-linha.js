// ======================================
// AGENDA - BOTÕES DA LINHA
// ======================================
// Botão 🔘 Botões: cada usuário escolhe quais botões aparecem em cada agendamento (nos dois modos).
// O 🗑️ Excluir começa oculto para todo mundo (ocultoPadrao em BOTOES_LINHA), inclusive quem já
// tinha salvo a escolha; só aparece se o usuário ligar. Também mede a largura da coluna dos botões
// quando as larguras são fixas. Carregar antes de agenda-init.js.
//
// Botão 🔘 Botões da barra: cada usuário escolhe quais botões aparecem em
// cada agendamento. Vale nos dois modos e fica salvo neste navegador e no perfil (agenda-preferencias.js),
// separado por usuário. Os botões em si são montados em criarItemAgenda.
// Os marcados com ocultoPadrao (o 🗑️ Excluir) começam desligados para todo
// mundo, inclusive quem já tinha salvo a escolha antes: só aparecem se o
// usuário ligar.

function botaoLigado(id){

    return !botoesOcultos.includes(id);
}


function chaveBotoesLinha(){

    return `${CHAVE_AGENDA_BOTOES}:${usuarioAgenda || "local"}`;
}


// salvo: { ocultos: [...], mostrados: [...] }; antes desta versão era só a
// lista dos ocultos (sem "mostrados": os ocultos por padrão ficam ocultos)
function carregarBotoesLinha(){

    const dados = lerLocalJSON(chaveBotoesLinha(), []);

    const salvo =
        Array.isArray(dados)
            ? { ocultos: dados, mostrados: [] }
            : {
                ocultos: Array.isArray(dados?.ocultos) ? dados.ocultos : [],
                mostrados: Array.isArray(dados?.mostrados) ? dados.mostrados : []
            };

    botoesOcultos =
        BOTOES_LINHA
            .filter(botao =>
                botao.ocultoPadrao
                    ? !salvo.mostrados.includes(botao.id)
                    : salvo.ocultos.includes(botao.id)
            )
            .map(botao => botao.id);
}


function salvarBotoesLinha(){

    gravarLocalJSON(chaveBotoesLinha(), {
        ocultos: botoesOcultos,
        mostrados:
            BOTOES_LINHA
                .filter(botao => botao.ocultoPadrao && botaoLigado(botao.id))
                .map(botao => botao.id)
    });
}


function ligarBotaoLinha(id, ligado){

    botoesOcultos = botoesOcultos.filter(oculto => oculto !== id);

    if(!ligado) botoesOcultos.push(id);

    salvarBotoesLinha();

    renderizarAgenda();

    desenharPainelBotoes();
}


// A coluna dos botões não tem alça: com larguras fixas, a largura dela sai
// do que está na linha agora, pra caber quando o usuário liga mais botões.
function larguraColunaBotoes(tabela){

    const celula = tabela.querySelector("td.ag-lado");

    const botoes = celula ? celula.querySelectorAll(".ag-botoes button") : [];

    if(!botoes.length) return LARGURA_PADRAO_COLUNA;

    const estilo = getComputedStyle(celula);

    const sobra =
        ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]
            .reduce((soma, medida) => soma + parseFloat(estilo[medida]), 0);

    const inicio = botoes[0].getBoundingClientRect().left;

    const fim = botoes[botoes.length - 1].getBoundingClientRect().right;

    return Math.ceil(fim - inicio + sobra);
}


function atualizarBotaoBotoesLinha(){

    const ligados = BOTOES_LINHA.filter(botao => botaoLigado(botao.id));

    $("btnBotoes").innerText =
        `🔘 Botões: ${ligados.length} de ${BOTOES_LINHA.length} ▾`;
}


function desenharPainelBotoes(){

    const lista = $("listaBotoesLinha");

    lista.innerHTML = "";

    // o ✅ (só na expedição) não conta: no transportador a linha ficaria sem botão
    const ligados =
        BOTOES_LINHA.filter(botao => !botao.soExpedicao && botaoLigado(botao.id));

    BOTOES_LINHA.forEach(botao => {

        const rotulo = criar("label", "data-opcao");

        const caixa = criar("input");

        caixa.type = "checkbox";

        caixa.checked = botaoLigado(botao.id);

        // a linha precisa de pelo menos um botão
        caixa.disabled =
            !botao.soExpedicao && caixa.checked && ligados.length === 1;

        caixa.addEventListener(
            "change",
            () => ligarBotaoLinha(botao.id, caixa.checked)
        );

        rotulo.appendChild(caixa);

        rotulo.appendChild(criar("span", "", botao.rotulo));

        lista.appendChild(rotulo);
    });
}


function alternarPainelBotoes(){

    const painel = $("painelBotoes");

    if(painel.classList.contains("aberto")){

        fecharPainelBotoes();

        return;
    }

    desenharPainelBotoes();

    encaixarPainelNaTela(painel);
}


function fecharPainelBotoes(){

    $("painelBotoes").classList.remove("aberto");
}
