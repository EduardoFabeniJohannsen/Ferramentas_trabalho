// ======================================
// AGENDA - ⚙️ CAMPOS DO FORMULÁRIO
// ======================================
// O ⚙️ Campos do formulário do agendamento: cada usuário marca os campos que quer ver e muda a
// ordem deles em cada etapa (↑ ↓, ou arrastando no computador). O formulário muda na hora, logo
// embaixo; o ↺ volta a todos, na ordem de sempre. O botão diz quantos campos estão escondidos.
// Os itens e a escolha guardada ficam em agenda-form-campos-usuario.js.

// a linha que está sendo arrastada: { etapa, chave }
let campoArrastado = null;


// ao abrir o formulário (abrirModalAgenda): como o usuário escolheu, com o painel fechado
function prepararCamposFormulario(){

    aplicarCamposFormulario(true);

    fecharCamposFormulario();

    atualizarBotaoCamposFormulario();
}


function atualizarBotaoCamposFormulario(){

    const ocultos = quantosCamposFormOcultos();

    $("btnCamposForm").textContent = ocultos ? `⚙️ Campos (${ocultos} ${ocultos === 1 ? "escondido" : "escondidos"})` : "⚙️ Campos";
}


function alternarCamposFormulario(){

    const painel = $("painelCamposForm");

    if(!painel.hidden) return fecharCamposFormulario();

    painel.hidden = false;

    $("btnCamposForm").setAttribute("aria-expanded", "true");

    desenharCamposFormulario();

    const caixa = painel.closest(".modal-agenda");

    if(caixa) caixa.scrollTop = 0;
}


function fecharCamposFormulario(){

    $("painelCamposForm").hidden = true;

    $("btnCamposForm").setAttribute("aria-expanded", "false");
}


// mudou a escolha (já guardada): o formulário, o painel e o botão
function mudouCamposFormulario(){

    aplicarCamposFormulario(false);

    desenharCamposFormulario();

    atualizarBotaoCamposFormulario();
}


function desenharCamposFormulario(){

    const area = $("listaCamposForm");

    // o botão ou a caixa com o foco continua com ele depois de redesenhar (o ↑ que chegou ao topo
    // fica desligado: o foco vai para a outra seta da linha)
    const focado = document.activeElement?.closest?.("#listaCamposForm") ? document.activeElement : null;

    const foco = focado ? `[data-chave="${focado.dataset.chave}"][data-acao="${focado.dataset.acao}"]:not(:disabled), .campo-linha[data-chave="${focado.dataset.chave}"] .campo-mover:not(:disabled)` : null;

    area.innerHTML = "";

    ETAPAS_FORMULARIO.forEach(etapa => {

        const ordem = ordemDaEtapa(etapa);

        const bloco = criar("div", `campos-etapa campos-etapa-${etapa}`);

        bloco.appendChild(criar("p", "campos-etapa-titulo", NOMES_ETAPAS_FORMULARIO[etapa]));

        const lista = criar("ol", "campos-lista");

        ordem.forEach((chave, posicao) => lista.appendChild(linhaCampoFormulario(etapa, chave, posicao, ordem.length)));

        bloco.appendChild(lista);

        area.appendChild(bloco);
    });

    if(foco) area.querySelector(foco)?.focus();
}


function linhaCampoFormulario(etapa, chave, posicao, total){

    const item = itemDoFormulario(chave);

    const oculto = campoFormOculto(chave);

    const linha = criar("li", oculto ? "campo-linha escondido" : "campo-linha");

    linha.dataset.chave = chave;

    linha.draggable = true;

    const alca = criar("span", "campo-alca", "⠿");

    alca.title = "Arraste para mudar a ordem";

    alca.setAttribute("aria-hidden", "true");

    const rotulo = criar("label", "campo-rotulo");

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.checked = !oculto;

    caixa.dataset.chave = chave;

    caixa.dataset.acao = "mostrar";

    caixa.addEventListener("change", () => {

        mostrarCampoForm(chave, caixa.checked);

        mudouCamposFormulario();
    });

    rotulo.append(caixa, criar("span", "", item.rotulo));

    linha.append(
        alca,
        rotulo,
        botaoMoverCampo(etapa, item, -1, posicao === 0),
        botaoMoverCampo(etapa, item, 1, posicao === total - 1)
    );

    ligarArrasteCampo(linha, etapa);

    return linha;
}


function botaoMoverCampo(etapa, item, passo, desligado){

    const acao = passo < 0 ? "subir" : "descer";

    const botao = criar("button", "campo-mover", passo < 0 ? "↑" : "↓");

    botao.type = "button";

    botao.disabled = desligado;

    botao.title = passo < 0 ? "Subir" : "Descer";

    botao.setAttribute("aria-label", `${botao.title}: ${item.rotulo}`);

    botao.dataset.chave = item.chave;

    botao.dataset.acao = acao;

    botao.addEventListener("click", () => moverCampoFormulario(etapa, item.chave, passo));

    return botao;
}


function moverCampoFormulario(etapa, chave, passo){

    const ordem = ordemDaEtapa(etapa);

    const de = ordem.indexOf(chave);

    const para = de + passo;

    if(de < 0 || para < 0 || para >= ordem.length) return;

    ordem.splice(de, 1);

    ordem.splice(para, 0, chave);

    ordenarCamposForm(etapa, ordem);

    mudouCamposFormulario();
}


// arrastou e soltou em cima de outro: fica antes ou depois dele (pela metade da linha)
function soltarCampoFormulario(etapa, chave, alvo, depois){

    if(chave === alvo) return;

    const ordem = ordemDaEtapa(etapa).filter(campo => campo !== chave);

    ordem.splice(ordem.indexOf(alvo) + (depois ? 1 : 0), 0, chave);

    ordenarCamposForm(etapa, ordem);

    mudouCamposFormulario();
}


const metadeDeBaixoCampo = (linha, evento) => {

    const caixa = linha.getBoundingClientRect();

    return evento.clientY > caixa.top + caixa.height / 2;
};


function limparMarcasArrasteCampo(){

    document.querySelectorAll("#listaCamposForm .solta-antes, #listaCamposForm .solta-depois")
        .forEach(linha => linha.classList.remove("solta-antes", "solta-depois"));
}


// só dentro da mesma etapa
function ligarArrasteCampo(linha, etapa){

    const mesmaEtapa = () => campoArrastado && campoArrastado.etapa === etapa;

    linha.addEventListener("dragstart", (evento) => {

        campoArrastado = { etapa, chave: linha.dataset.chave };

        evento.dataTransfer.effectAllowed = "move";

        evento.dataTransfer.setData("text/plain", linha.dataset.chave);

        linha.classList.add("arrastando");
    });

    linha.addEventListener("dragend", () => {

        campoArrastado = null;

        linha.classList.remove("arrastando");

        limparMarcasArrasteCampo();
    });

    linha.addEventListener("dragover", (evento) => {

        if(!mesmaEtapa()) return;

        evento.preventDefault();

        limparMarcasArrasteCampo();

        linha.classList.add(metadeDeBaixoCampo(linha, evento) ? "solta-depois" : "solta-antes");
    });

    linha.addEventListener("drop", (evento) => {

        if(!mesmaEtapa()) return;

        evento.preventDefault();

        const { chave } = campoArrastado;

        campoArrastado = null;

        soltarCampoFormulario(etapa, chave, linha.dataset.chave, metadeDeBaixoCampo(linha, evento));
    });
}


function restaurarCamposFormulario(){

    restaurarCamposForm();

    mudouCamposFormulario();
}
