// ======================================
// GERAR NO ZOHO - AVISO SONORO
// ======================================
// Um toque curto (duas notas) quando chega proposta nova na fila, junto com o "📝 Nova proposta para
// gerar" (avisarPropostasNovas, em gerar-dados.js), também com a aba escondida. O 🔔 ao lado das
// abas liga e desliga (fica guardado no navegador; começa ligado) e, ligando, toca para ouvir como
// é. O navegador só deixa tocar depois de um clique ou tecla na página: até lá o botão mostra
// "🔔 Clique para ativar o som". O som é feito na hora (Web Audio), sem arquivo.
//
// O primeiro clique ou tecla em qualquer lugar destrava o som (o do próprio 🔔
// destrava lá dentro, sem desligar). Sem Web Audio no navegador, só o aviso
// escrito continua.

// "1" = desligado (sem nada guardado, toca)
const CHAVE_SOM_GERAR = "gerarSomDesligado";

// as notas do toque: [frequência (Hz), começa (s), dura (s)]
const NOTAS_SOM_GERAR = [[880, 0, 0.18], [1320, 0.16, 0.3]];

const VOLUME_SOM_GERAR = 0.25;

// criado no primeiro clique ou tecla (antes disso o navegador não deixa tocar)
let audioGerar = null;


function somGerarLigado(){

    return localStorage.getItem(CHAVE_SOM_GERAR) !== "1";
}


function somGerarTravado(){

    return !audioGerar || audioGerar.state !== "running";
}


// um clique ou tecla na página: o navegador passa a deixar tocar
function destravarSomGerar(){

    try{

        if(!audioGerar){

            const Audio = window.AudioContext || window.webkitAudioContext;

            if(!Audio) return;

            audioGerar = new Audio();

            audioGerar.onstatechange = desenharBotaoSomGerar;
        }

        if(audioGerar.state === "suspended") audioGerar.resume().catch(() => {});

    }catch(erro){

        console.warn("[gerar] Sem som neste navegador:", erro?.message || erro);
    }

    desenharBotaoSomGerar();
}


function tocarNotasGerar(){

    const inicio = audioGerar.currentTime;

    NOTAS_SOM_GERAR.forEach(([frequencia, comeca, dura]) => {

        const nota = audioGerar.createOscillator();

        const volume = audioGerar.createGain();

        nota.type = "sine";

        nota.frequency.setValueAtTime(frequencia, inicio + comeca);

        // entra e sai suave (sem estalo)
        volume.gain.setValueAtTime(0.0001, inicio + comeca);

        volume.gain.exponentialRampToValueAtTime(VOLUME_SOM_GERAR, inicio + comeca + 0.02);

        volume.gain.exponentialRampToValueAtTime(0.0001, inicio + comeca + dura);

        nota.connect(volume).connect(audioGerar.destination);

        nota.start(inicio + comeca);

        nota.stop(inicio + comeca + dura + 0.02);
    });
}


// chegou proposta nova (gerar-dados.js). Desligado ou ainda travado: não toca
// (travado, o botão pede o clique)
function tocarSomGerar(){

    if(!somGerarLigado()) return;

    if(somGerarTravado()) return desenharBotaoSomGerar();

    try{

        tocarNotasGerar();

    }catch(erro){

        console.warn("[gerar] Não foi possível tocar o aviso:", erro?.message || erro);
    }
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

        if(somGerarLigado()) localStorage.setItem(CHAVE_SOM_GERAR, "1");

        else localStorage.removeItem(CHAVE_SOM_GERAR);
    }

    desenharBotaoSomGerar();

    if(!somGerarLigado() || !audioGerar) return;

    try{

        tocarNotasGerar();

    }catch(erro){

        console.warn("[gerar] Não foi possível tocar o aviso:", erro?.message || erro);
    }
}


// o init chama: o botão e o destravar no primeiro clique ou tecla (o do 🔔 fica
// com o alternarSomGerar, que sabe que estava travado)
function prepararSomGerar(){

    const destravar = (evento) => {

        if(evento.target?.closest?.("#btnSomGerar")) return;

        destravarSomGerar();
    };

    ["pointerdown", "keydown", "click"].forEach(tipo => document.addEventListener(tipo, destravar));

    desenharBotaoSomGerar();
}
