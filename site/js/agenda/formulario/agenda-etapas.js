// ======================================
// AGENDA - ETAPAS DO FORMULÁRIO (RECOLHER)
// ======================================
// Etapas do formulário (Demanda, Local e entrega, Faturamento) que recolhem ao clicar no título;
// salva por usuário; avisoFormulario() abre a etapa com erro (e mostra o campo que o usuário
// escondeu no ⚙️ Campos). Carregar antes de agenda-modal.js.
//
// Clicar no título de uma etapa (Demanda, Local e entrega, Faturamento)
// recolhe ou abre o conteúdo dela, pra ir direto ao que interessa. Só
// esconde: o que está preenchido continua sendo salvo. O que cada usuário
// deixou recolhido fica neste navegador e no perfil (agenda-preferencias.js). Carregar depois de agenda-utils.js
// e antes de agenda-modal.js.

function chaveEtapas(){

    return `${CHAVE_AGENDA_ETAPAS}:${usuarioAgenda || "local"}`;
}


// relê do navegador só quando o usuário muda
function lerEtapas(){

    const chave = chaveEtapas();

    if(chave === etapasChave) return;

    etapasChave = chave;

    etapasRecolhidas = {};

    const dados = lerLocalJSON(chave, {});

    if(dados && typeof dados === "object"){

        Object.entries(dados).forEach(([etapa, recolhida]) => {

            if(recolhida === true) etapasRecolhidas[etapa] = true;
        });
    }
}


function salvarEtapas(){

    gravarLocalJSON(chaveEtapas(), etapasRecolhidas);
}


// mostra ou esconde uma etapa na tela (salvar = guarda a escolha)
function mostrarEtapa(etapa, aberta, salvar){

    const secao =
        document.querySelector(`.etapa[data-etapa="${etapa}"]`);

    if(!secao) return;

    secao.classList.toggle("recolhida", !aberta);

    const titulo = secao.querySelector(".etapa-titulo");

    if(titulo) titulo.setAttribute("aria-expanded", aberta ? "true" : "false");

    if(!salvar) return;

    lerEtapas();

    if(aberta){

        delete etapasRecolhidas[etapa];

    }else{

        etapasRecolhidas[etapa] = true;
    }

    salvarEtapas();
}


// ao abrir o formulário: cada etapa como o usuário deixou
function aplicarEtapasSalvas(){

    lerEtapas();

    document.querySelectorAll(".etapa[data-etapa]").forEach(secao => {

        mostrarEtapa(secao.dataset.etapa, !etapasRecolhidas[secao.dataset.etapa], false);
    });
}


// Erro de validação ao salvar: avisa e abre a etapa onde está o problema
// (só na tela, sem mudar o que o usuário deixou salvo). campo = o item do ⚙️ Campos com o
// problema (agenda-form-campos-usuario.js): se o usuário o escondeu, ele aparece até fechar o
// formulário; sem campo, aparecem todos os escondidos.
function avisoFormulario(mensagem, etapa, campo){

    if(etapa) mostrarEtapa(etapa, true, false);

    revelarCamposDoAviso(campo);

    mostrarToast(mensagem, true);
}


(function iniciarEtapas(){

    document.querySelectorAll(".etapa[data-etapa]").forEach(secao => {

        const titulo = secao.querySelector(".etapa-titulo");

        if(!titulo) return;

        titulo.tabIndex = 0;

        titulo.setAttribute("role", "button");

        titulo.setAttribute("aria-expanded", "true");

        titulo.title = "Clique para recolher ou abrir esta etapa";

        titulo.appendChild(criar("span", "etapa-seta", "▾"));

        const alternar = () =>
            mostrarEtapa(
                secao.dataset.etapa,
                secao.classList.contains("recolhida"),
                true
            );

        titulo.addEventListener("click", alternar);

        titulo.addEventListener(
            "keydown",
            evento => {

                if(evento.key === "Enter" || evento.key === " "){

                    evento.preventDefault();

                    alternar();
                }
            }
        );
    });

})();
