// ======================================
// MINHAS ENTREGAS - O SERVIÇO ABERTO
// ======================================
// Tocar no cartão curto abre o serviço na tela toda: em cima, o ‹ que volta para a lista, a hora, o tipo e o dia; no meio, tudo do serviço (motorista-tela.js) e o Passo a passo (as fotos de cada momento, o canhoto e o concluir: motorista-fotos.js e motorista-concluir.js); embaixo, a barra fixa com o botão do próximo passo (motorista-passos.js) e o ⋯ com o 🚫 Frete frustrado e o 🔁 Passar para outro motorista. O voltar do celular (ou do navegador) e o Esc fecham o serviço e ele fica na lista, onde estava. A recarga da lista (de minuto em minuto) não fecha o serviço aberto nem perde a rolagem; ele fecha sozinho quando o serviço sai da lista (concluído, passado para outro, cancelado). Com o motorista digitando (o motivo do frete frustrado), a lista nova espera ele sair do campo.
//
// O serviço aberto é o mesmo cartão da lista, em tela cheia (os botões e as fotos são os mesmos).
// Com o teclado aberto (o motivo do frete frustrado), ele fica na parte da tela que o teclado deixa,
// como o painel da assinatura (ajustarJanelaAoTeclado, motorista-assinatura.js).


// o nome da lista no ‹ (para onde ele volta)
const NOMES_VISTA_MOTORISTA = { hoje: "Hoje", proximos: "Próximos", anteriores: "Anteriores", "sem-motorista": "Sem motorista" };

// o id do serviço aberto; null = a lista
let servicoAbertoMotorista = null;

// o campo em que ele está digitando, com a lista nova esperando ele sair
let campoEsperandoMotorista = null;

// o history.back() do fechar ainda não chegou (ele vem depois, no popstate)
let voltandoMotorista = false;


function cartaoServicoMotorista(id){

    return document.querySelector(`#listaMotorista .cartao-servico[data-id="${Number(id)}"]`);
}


// o topo do serviço aberto: ‹ a lista, a hora e o tipo, e o dia (o status só quando muda algo para ele)
function topoServicoMotorista(entrega, hoje){

    const dia = diaDaEntregaMotorista(entrega);

    const carregaHoje = dia !== hoje && carregaHojeMotorista(entrega, hoje);

    const topo = criar("div", "topo-servico");

    const voltar = criar("button", "btn-voltar-servico", `‹ ${NOMES_VISTA_MOTORISTA[vistaMotorista] || "Voltar"}`);

    voltar.type = "button";

    voltar.title = "Voltar para a lista";

    voltar.setAttribute("aria-label", "Voltar para a lista");

    voltar.addEventListener("click", () => fecharServicoMotorista());

    const titulo = criar("div", "titulo-servico");

    titulo.appendChild(criar("h3", "", `${horarioMotorista(carregaHoje ? entrega.horario_carregamento : entrega.horario)} · ${rotuloTipo(entrega.tipo)}`));

    const sub = criar("p", "sub-servico", tituloDiaMotorista(carregaHoje ? hoje : dia, hoje));

    const status = statusMotorista(entrega);

    if(status && !STATUS_SEM_SELO_MOTORISTA.includes(status)) sub.appendChild(criar("span", `selo-servico ${CLASSES_STATUS_MOTORISTA[status] || ""}`.trim(), status));

    titulo.appendChild(sub);

    topo.append(voltar, titulo);

    return topo;
}


// a barra de baixo: o botão do próximo passo (subindo foto, o "Enviando..."; sem passo, o porquê)
// e o ⋯
function preencherRodapeServico(cartao, entrega, hoje = dataISO(0)){

    const rodape = cartao.querySelector(".rodape-servico");

    if(!rodape) return;

    const envio = enviosFotosMotorista.get(Number(entrega.id));

    const proximo = proximoPassoServico(entrega, hoje);

    const principal = envio
        ? linhaEnvioMotorista(envio)
        : proximo ? botaoProximoPasso(entrega, proximo, "proximo-passo-barra") : criar("p", "situacao-servico", situacaoSemPasso(entrega, hoje));

    const mais = menuMaisServico(entrega, hoje, cartao);

    rodape.replaceChildren(...[principal, mais].filter(Boolean));
}


function botaoMaisServico(texto, classe, aoTocar){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    botao.addEventListener("click", () => {

        fecharMenusMaisServico();

        aoTocar();
    });

    return botao;
}


// o ⋯ com o que vale para o serviço; null = nada
function menuMaisServico(entrega, hoje, cartao){

    const id = Number(entrega.id);

    const opcoes = [];

    if(podeFrustrarServico(entrega, hoje)){

        opcoes.push(botaoMaisServico("🚫 Frete frustrado", "btn-frustrado-motorista", () => {

            if(!frustradosAbertos.has(id)) alternarFrustradoMotorista(entrega);

            cartao.querySelector(".form-frustrado")?.scrollIntoView({ block: "nearest" });
        }));
    }

    if(podePassarServico(entrega, hoje) && colegasMotorista().length){

        opcoes.push(botaoMaisServico("🔁 Passar para outro motorista", "btn-passar-motorista", () => {

            const detalhe = cartao.querySelector(".detalhe-servico");

            if(!detalhe.querySelector(".escolha-colega")) alternarColegasMotorista(entrega, detalhe);

            detalhe.querySelector(".escolha-colega")?.scrollIntoView({ block: "nearest" });
        }));
    }

    if(!opcoes.length) return null;

    const caixa = criar("div", "mais-servico");

    const menu = criar("div", "menu-mais-servico");

    menu.hidden = true;

    menu.append(...opcoes);

    const botao = criar("button", "btn-mais-servico", "⋯");

    botao.type = "button";

    botao.title = "Mais opções";

    botao.setAttribute("aria-label", "Mais opções");

    botao.setAttribute("aria-expanded", "false");

    botao.addEventListener("click", () => {

        const abrir = menu.hidden;

        fecharMenusMaisServico();

        menu.hidden = !abrir;

        botao.setAttribute("aria-expanded", String(abrir));
    });

    caixa.append(menu, botao);

    return caixa;
}


function fecharMenusMaisServico(){

    document.querySelectorAll(".menu-mais-servico").forEach(menu => { menu.hidden = true; });

    document.querySelectorAll(".btn-mais-servico").forEach(botao => botao.setAttribute("aria-expanded", "false"));
}


// mostra o serviço na tela toda, sem mexer no histórico; false = não está na lista
function mostrarServicoMotorista(id, rolagem = 0){

    const cartao = cartaoServicoMotorista(id);

    if(!cartao) return false;

    document.querySelectorAll("#listaMotorista .cartao-servico.aberto").forEach(outro => { if(outro !== cartao) marcarServicoAberto(outro, false); });

    marcarServicoAberto(cartao, true);

    servicoAbertoMotorista = Number(id);

    document.body.classList.add("servico-aberto");

    cartao.querySelector(".detalhe-servico").scrollTop = rolagem;

    return true;
}


function marcarServicoAberto(cartao, aberto){

    cartao.classList.toggle("aberto", aberto);

    if(aberto){

        cartao.setAttribute("role", "dialog");

        cartao.setAttribute("aria-modal", "true");

        cartao.setAttribute("aria-label", cartao.querySelector(".titulo-servico h3")?.textContent || "Serviço");

    }else{

        ["role", "aria-modal", "aria-label"].forEach(nome => cartao.removeAttribute(nome));

        // o tamanho do teclado (ajustarServicoAoTeclado) não fica no cartão da lista
        ajustarJanelaAoTeclado(cartao, false);
    }
}


// com o teclado aberto (o foco no motivo do frete frustrado), o serviço aberto fica na parte da tela
// que ele deixa, com o Registrar à vista: no iPhone a página não encolhe sozinha (no Android, sim,
// pelo interactive-widget). Sem o teclado, a tela inteira do CSS (motorista-assinatura.js)
function ajustarServicoAoTeclado(){

    const cartao = servicoAbertoMotorista ? cartaoServicoMotorista(servicoAbertoMotorista) : null;

    if(!cartao) return;

    const campo = document.activeElement;

    ajustarJanelaAoTeclado(cartao, !!campo?.matches?.("input, textarea") && cartao.contains(campo));
}


// o toque no cartão curto: o voltar do celular fecha (um passo no histórico, trocado ao abrir outro)
function abrirServicoMotorista(id){

    if(!mostrarServicoMotorista(id)) return;

    cartaoServicoMotorista(id).querySelector(".btn-voltar-servico")?.focus({ preventScroll: true });

    // fechou outro agora há pouco e o voltar ainda não chegou: o passo deste entra quando chegar
    if(voltandoMotorista) return;

    const estado = { servicoMotorista: Number(id) };

    if(history.state?.servicoMotorista) history.replaceState(estado, "");

    else history.pushState(estado, "");
}


// volta para a lista, no cartão de onde saiu
function esconderServicoMotorista(){

    const id = servicoAbertoMotorista;

    servicoAbertoMotorista = null;

    document.body.classList.remove("servico-aberto");

    fecharMenusMaisServico();

    document.querySelectorAll("#listaMotorista .cartao-servico.aberto").forEach(cartao => marcarServicoAberto(cartao, false));

    if(id) cartaoServicoMotorista(id)?.querySelector(".abrir-servico-motorista")?.focus({ preventScroll: true });
}


// o ‹, o Esc e o serviço que saiu da lista: fecha na hora e tira o passo do histórico
function fecharServicoMotorista(){

    esconderServicoMotorista();

    if(!history.state?.servicoMotorista || voltandoMotorista) return;

    voltandoMotorista = true;

    history.back();
}


// antes de redesenhar a lista: qual serviço está aberto e onde estava a rolagem
function guardarServicoAberto(){

    const cartao = servicoAbertoMotorista && cartaoServicoMotorista(servicoAbertoMotorista);

    return cartao ? { id: servicoAbertoMotorista, rolagem: cartao.querySelector(".detalhe-servico").scrollTop } : null;
}


// depois: abre de novo no mesmo lugar; o serviço saiu da lista, fecha
function voltarServicoAberto(guardado){

    if(!guardado || mostrarServicoMotorista(guardado.id, guardado.rolagem)) return;

    fecharServicoMotorista();
}


// digitando num campo da lista (o motivo do frete frustrado), o redesenho tiraria o campo do lugar
// e o teclado fecharia: true = a lista nova espera ele sair do campo (motorista-tela.js)
function esperarDigitacaoMotorista(){

    const campo = document.activeElement;

    if(!campo?.matches?.("textarea, input") || !campo.closest("#listaMotorista")){

        campoEsperandoMotorista = null;

        return false;
    }

    if(campoEsperandoMotorista !== campo){

        campoEsperandoMotorista = campo;

        // um pouco depois de sair: o toque que tirou o foco (no 🚫 Registrar) termina no botão de antes
        campo.addEventListener("blur", () => {

            campoEsperandoMotorista = null;

            setTimeout(() => desenharMotorista(), 300);

        }, { once: true });
    }

    return true;
}


// o voltar do celular: fecha o serviço (ou, no avançar, abre de novo)
window.addEventListener("popstate", evento => {

    // o voltar do fechar: abriu outro enquanto ele vinha, o passo do outro entra agora
    if(voltandoMotorista){

        voltandoMotorista = false;

        if(servicoAbertoMotorista) history.pushState({ servicoMotorista: servicoAbertoMotorista }, "");

        return;
    }

    const id = Number(evento.state?.servicoMotorista) || null;

    if(!id || !mostrarServicoMotorista(id)) esconderServicoMotorista();
});

// a página recarregada com o serviço aberto: abre na lista
if(history.state?.servicoMotorista) history.replaceState(null, "");

// o teclado abre com o foco num campo e fecha quando ele sai (o aviso do tamanho às vezes não vem
// no iPhone: confere também um pouco depois de sair)
window.visualViewport?.addEventListener("resize", () => ajustarServicoAoTeclado());

window.visualViewport?.addEventListener("scroll", () => ajustarServicoAoTeclado());

document.addEventListener("focusin", () => ajustarServicoAoTeclado());

document.addEventListener("focusout", () => setTimeout(() => ajustarServicoAoTeclado(), 300));

// fora do ⋯, ele fecha
document.addEventListener("click", evento => {

    if(!evento.target.closest?.(".mais-servico")) fecharMenusMaisServico();
});

// o Esc: fecha o ⋯ ou, sem ele, o serviço (com a assinatura ou o mapa por cima, eles cuidam do Esc)
document.addEventListener("keydown", evento => {

    if(evento.key !== "Escape" || !servicoAbertoMotorista) return;

    if(document.querySelector(".menu-mais-servico:not([hidden])")){

        fecharMenusMaisServico();

        return;
    }

    if(!document.querySelector(".painel-assinatura:not([hidden]), .painel-mapa-tela:not([hidden])")) fecharServicoMotorista();
});
