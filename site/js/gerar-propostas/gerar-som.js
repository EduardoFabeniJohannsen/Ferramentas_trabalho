// ======================================
// GERAR NO ZOHO - AVISO SONORO
// ======================================
// Um som curto quando chega proposta nova na fila, junto com o "📝 Nova proposta para gerar"
// (avisarPropostasNovas, em gerar-dados.js), também com a aba escondida: o 🔔 Toque (duas notas) ou
// o 🐦 Bem-te-vi (o assobio, em três notas), escolhido na caixa ao lado (escolher toca para ouvir).
// O 🔔 liga e desliga. Os dois ficam guardados no navegador; começa ligado, com o toque. O navegador
// só deixa tocar depois de um clique ou tecla na aba: até lá o botão mostra "🔔 Clique para ativar o
// som". O som é feito na hora (Web Audio), sem arquivo.
//
// O som é preparado já ao abrir a página: quando ela recarrega sozinha (versão nova do sistema,
// atualizacao-sistema.js) e a pessoa já tinha clicado nesta aba antes, o Chrome deixa tocar sem
// outro clique. Antes, ele só era preparado no primeiro clique, e o som travava a cada versão nova.
// O primeiro clique ou tecla em qualquer lugar destrava o som (o do próprio 🔔 destrava lá dentro,
// sem desligar). Sem Web Audio no navegador, só o aviso escrito continua.

// "1" = desligado (sem nada guardado, toca)
const CHAVE_SOM_GERAR = "gerarSomDesligado";

// qual som toca (sem nada guardado: o toque)
const CHAVE_TIPO_SOM_GERAR = "gerarSomTipo";

// as notas de cada som: [frequência no começo (Hz), no fim (Hz), começa (s), dura (s)]
const SONS_GERAR = {
    toque: [[880, 880, 0, 0.18], [1320, 1320, 0.16, 0.3]],
    // o assobio do bem-te-vi: o "bem" curto subindo, o "te" curto e o "viii" comprido, descendo
    "bem-te-vi": [[2000, 2600, 0, 0.1], [2700, 2500, 0.16, 0.1], [3000, 2200, 0.34, 0.46]]
};

const VOLUME_SOM_GERAR = configuracao("VOLUME_SOM_GERAR");

// preparado ao abrir (se o som está ligado) ou no primeiro clique ou tecla
let audioGerar = null;


function somGerarLigado(){

    return lerLocal(CHAVE_SOM_GERAR) !== "1";
}


function tipoSomGerar(){

    const tipo = lerLocal(CHAVE_TIPO_SOM_GERAR);

    return SONS_GERAR[tipo] ? tipo : "toque";
}


function somGerarTravado(){

    return !audioGerar || audioGerar.state !== "running";
}


// sem clique, o navegador cria o som parado ("suspended"), menos quando esta
// aba já tinha um clique antes de recarregar: aí ele já nasce tocando
function criarAudioGerar(){

    if(audioGerar) return;

    const Audio = window.AudioContext || window.webkitAudioContext;

    if(!Audio) return;

    audioGerar = new Audio();

    audioGerar.onstatechange = desenharBotaoSomGerar;
}


// um clique ou tecla na página: o navegador passa a deixar tocar
function destravarSomGerar(){

    try{

        criarAudioGerar();

        if(audioGerar?.state === "suspended") audioGerar.resume().catch(() => {});

    }catch(erro){

        console.warn("[gerar] Sem som neste navegador:", erro?.message || erro);
    }

    desenharBotaoSomGerar();
}


function tocarNotasGerar(){

    const inicio = audioGerar.currentTime;

    SONS_GERAR[tipoSomGerar()].forEach(([de, ate, comeca, dura]) => {

        const nota = audioGerar.createOscillator();

        const volume = audioGerar.createGain();

        nota.type = "sine";

        nota.frequency.setValueAtTime(de, inicio + comeca);

        // o assobio escorrega de uma altura para a outra
        if(ate !== de) nota.frequency.exponentialRampToValueAtTime(ate, inicio + comeca + dura);

        // entra e sai suave (sem estalo)
        volume.gain.setValueAtTime(0.0001, inicio + comeca);

        volume.gain.exponentialRampToValueAtTime(VOLUME_SOM_GERAR, inicio + comeca + 0.02);

        volume.gain.exponentialRampToValueAtTime(0.0001, inicio + comeca + dura);

        nota.connect(volume).connect(audioGerar.destination);

        nota.start(inicio + comeca);

        nota.stop(inicio + comeca + dura + 0.02);
    });
}


// toca já (o 🔔 ligando e a escolha do som, para ouvir como é)
function tocarAgoraGerar(){

    if(!audioGerar) return;

    try{

        tocarNotasGerar();

    }catch(erro){

        console.warn("[gerar] Não foi possível tocar o aviso:", erro?.message || erro);
    }
}


// chegou proposta nova (gerar-dados.js). Desligado ou ainda travado: não toca
// (travado, o botão pede o clique)
function tocarSomGerar(){

    if(!somGerarLigado()) return;

    if(somGerarTravado()) return desenharBotaoSomGerar();

    tocarAgoraGerar();
}


function desenharBotaoSomGerar(){

    const botao = $("btnSomGerar");

    if(!botao) return;

    const ligado = somGerarLigado();

    const travado = ligado && somGerarTravado();

    botao.textContent =
        !ligado ? "🔕 Som desligado" : travado ? "🔔 Clique para ativar o som" : "🔔 Som ligado";

    botao.title =
        !ligado
            ? "Ligar o som quando chega proposta nova"
            : travado
                ? "O navegador só deixa tocar depois de um clique na página"
                : "Desligar o som quando chega proposta nova";

    botao.classList.toggle("som-desligado-gerar", !ligado);

    botao.classList.toggle("som-travado-gerar", travado);
}


// o 🔔: ligado (e já tocando) desliga; desligado liga; travado só destrava.
// Ligado no fim, toca para a pessoa ouvir como é (o som recém-destravado ainda
// está ligando: as notas ficam marcadas e saem assim que ele liga)
function alternarSomGerar(){

    const travado = somGerarLigado() && somGerarTravado();

    destravarSomGerar();

    if(!travado){

        if(somGerarLigado()) gravarLocal(CHAVE_SOM_GERAR, "1");

        else removerLocal(CHAVE_SOM_GERAR);
    }

    desenharBotaoSomGerar();

    if(somGerarLigado()) tocarAgoraGerar();
}


// a caixa do som (data-mudanca): guarda e toca para ouvir, mesmo desligado
function escolherSomGerar(){

    const tipo = $("tipoSomGerar").value;

    if(!SONS_GERAR[tipo]) return;

    gravarLocal(CHAVE_TIPO_SOM_GERAR, tipo);

    destravarSomGerar();

    tocarAgoraGerar();
}


// o init chama: o som preparado já (se está ligado), o botão, a caixa do som e
// o destravar no primeiro clique ou tecla (o do 🔔 fica com o alternarSomGerar,
// que sabe que estava travado)
function prepararSomGerar(){

    if(somGerarLigado()){

        try{

            criarAudioGerar();

        }catch(erro){

            console.warn("[gerar] Sem som neste navegador:", erro?.message || erro);
        }
    }

    const destravar = (evento) => {

        if(evento.target?.closest?.("#btnSomGerar")) return;

        destravarSomGerar();
    };

    ["pointerdown", "keydown", "click"].forEach(tipo => document.addEventListener(tipo, destravar));

    if($("tipoSomGerar")) $("tipoSomGerar").value = tipoSomGerar();

    desenharBotaoSomGerar();
}
