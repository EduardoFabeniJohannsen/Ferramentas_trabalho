// ======================================
// MINHAS ENTREGAS - LIGAR A LOCALIZAÇÃO
// ======================================
// O aviso no topo da lista, para o local sair no carimbo das fotos: sem a permissão ainda, o 📍
// Ligar a localização (o celular pergunta ali, com a tela parada, e não por cima da câmera, onde o
// iPhone não chegava a perguntar); bloqueada, como liberar no iPhone e no Android, com o Tentar de
// novo. Com a permissão (ou depois que o GPS respondeu uma vez), o aviso some e o GPS começa a
// procurar já no toque do 📷, enquanto o motorista tira a foto (motorista-fotos-envio.js).
// Carregar antes de motorista-init.js.
//
// A permissão vem do navigator.permissions (Safari 16+ e Chrome); sem ele, o aviso fica até o GPS
// responder. O GPS em si: motorista-carimbo.js.


// "granted", "prompt", "denied" ou "" (o navegador não diz)
let permissaoLocalizacao = "";

// o 📍 Ligar foi tocado e o GPS ainda não respondeu
let ligandoLocalizacao = false;


async function prepararLocalizacaoMotorista(){

    // o GPS respondeu (ou negou): o aviso muda junto
    ouvintesLocalizacao.add(() => mudouLocalizacaoMotorista());

    try{

        const estado = await navigator.permissions?.query({ name: "geolocation" });

        if(estado){

            permissaoLocalizacao = estado.state;

            estado.addEventListener("change", () => {

                permissaoLocalizacao = estado.state;

                desenharAvisoLocalizacao();
            });
        }

    }catch(erro){

        // o navegador não diz: o aviso fica até o GPS responder
        console.warn("[motorista] Não deu para saber a permissão da localização:", erro);
    }

    desenharAvisoLocalizacao();
}


// a localização está liberada: a permissão dada, ou o GPS já respondeu nesta página
function localizacaoLiberada(){

    return permissaoLocalizacao === "granted" || !!ultimaLocalizacao;
}


// o que o aviso mostra: "" (nada), "ligar", "procurando" ou "bloqueada"
function situacaoAvisoLocalizacao(){

    if(!navigator.geolocation || localizacaoLiberada()) return "";

    if(permissaoLocalizacao === "denied" || erroLocalizacao === "sem permissão de localização") return "bloqueada";

    return ligandoLocalizacao ? "procurando" : "ligar";
}


function mudouLocalizacaoMotorista(){

    if(ligandoLocalizacao && (ultimaLocalizacao || erroLocalizacao === "sem permissão de localização")){

        ligandoLocalizacao = false;

        if(ultimaLocalizacao) mostrarToast("📍 Localização ligada: o local vai sair nas fotos");
    }

    desenharAvisoLocalizacao();
}


// tocou no 📍 Ligar (ou no Tentar de novo): o celular pergunta se pode
function ligarLocalizacaoMotorista(){

    ligandoLocalizacao = true;

    // a vigia que levou o "não" já parou; a que ficou procurando recomeça
    pararLocalizacao();

    vigiarLocalizacao();

    desenharAvisoLocalizacao();
}


// como liberar em cada celular (a permissão negada não volta a perguntar sozinha)
const COMO_LIBERAR_LOCALIZACAO = [
    ["iPhone", "Ajustes › Privacidade e Segurança › Serviços de Localização ligado e, lá embaixo, Sites do Safari › Durante o Uso. Depois, no Safari, toque no aA (à esquerda do endereço) › Ajustes do Site › Localização › Permitir."],
    ["Android", "Ligue a Localização do celular (puxe a barra de cima) e, no Chrome, toque no cadeado (à esquerda do endereço) › Permissões › Localização › Permitir."]
];


function desenharAvisoLocalizacao(){

    const aviso = $("avisoLocalizacao");

    if(!aviso) return;

    const situacao = situacaoAvisoLocalizacao();

    aviso.hidden = !situacao;

    aviso.dataset.situacao = situacao;

    if(!situacao) return aviso.replaceChildren();

    if(situacao === "procurando"){

        return aviso.replaceChildren(criar("p", "", "📍 Procurando a localização... Se o celular perguntar, toque em Permitir."));
    }

    const botao = criar("button", "btn-ligar-localizacao", situacao === "ligar" ? "📍 Ligar a localização" : "🔄 Tentar de novo");

    botao.type = "button";

    botao.addEventListener("click", () => ligarLocalizacaoMotorista());

    if(situacao === "ligar"){

        return aviso.replaceChildren(criar("p", "", "📍 Ligue a localização para o local sair nas fotos."), botao);
    }

    const passos = criar("ul", "como-liberar-localizacao");

    COMO_LIBERAR_LOCALIZACAO.forEach(([celular, como]) => {

        const passo = criar("li");

        passo.append(criar("strong", "", `${celular}: `), como);

        passos.appendChild(passo);
    });

    aviso.replaceChildren(
        criar("p", "", "📍 A localização está bloqueada: as fotos vão sem o local. Para liberar:"),
        passos,
        botao
    );
}
