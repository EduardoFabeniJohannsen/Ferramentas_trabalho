// ======================================
// MINHAS ENTREGAS - LIGAR A LOCALIZAÇÃO
// ======================================
// O aviso no topo da lista, para o local sair no carimbo das fotos, curto para a lista começar alto:
// sem a permissão ainda, a frase e o Ligar do lado (o celular pergunta ali, com a tela parada, e não
// por cima da câmera, onde o iPhone não chegava a perguntar); bloqueada, a frase, o Tentar de novo e
// o Como liberar ›, que abre os passos só do celular dele (iPhone ou Android; sem saber qual, os
// dois). O aviso curto com o Como liberar (avisoComoLiberar) serve também ao 🔔 dos avisos de serviço
// novo (motorista-avisos.js). Com a permissão (ou depois que o GPS respondeu uma vez), o aviso some e
// o GPS começa a procurar já no toque do 📷, enquanto o motorista tira a foto
// (motorista-fotos-envio.js). Carregar antes de motorista-init.js.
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


// qual é este celular: "iPhone" (também o iPad, que se diz Mac com tela de toque), "Android" ou ""
// (não dá para saber)
function celularDoMotorista(){

    const agente = navigator.userAgent || "";

    if(/iPhone|iPad|iPod/.test(agente) || (/Macintosh/.test(agente) && navigator.maxTouchPoints > 1)) return "iPhone";

    return /Android/.test(agente) ? "Android" : "";
}


// os "como liberar" abertos: o aviso é desenhado de novo a cada mudança e o aberto continua aberto
const comoLiberarAbertos = new Set();


// a frase e o botão numa linha só (o aviso curto, para a lista começar alto)
function linhaAvisoMotorista(frase, botao){

    const linha = criar("div", "linha-aviso-motorista");

    linha.append(criar("p", "", frase), botao);

    return linha;
}


// o aviso curto de bloqueado: a frase, o botão (o Tentar de novo; null = sem) e o "Como liberar ›",
// que abre os passos ([celular, como]) só do celular dele; sem saber qual, os de todos
function avisoComoLiberar(chave, frase, passos, botao, rotulo = "Como liberar"){

    const celular = celularDoMotorista();

    const doCelular = passos.filter(([nome]) => !nome || nome === celular);

    const lista = criar("ul", "passos-como-liberar");

    (doCelular.length ? doCelular : passos).forEach(([nome, como]) => {

        const passo = criar("li");

        if(nome) passo.appendChild(criar("strong", "", `${nome}: `));

        passo.append(como);

        lista.appendChild(passo);
    });

    const abrir = criar("button", "btn-como-liberar");

    abrir.type = "button";

    const mostrar = (aberto) => {

        lista.hidden = !aberto;

        abrir.textContent = `${rotulo} ${aberto ? "▾" : "›"}`;

        abrir.setAttribute("aria-expanded", String(aberto));

        if(aberto) comoLiberarAbertos.add(chave);

        else comoLiberarAbertos.delete(chave);
    };

    mostrar(comoLiberarAbertos.has(chave));

    abrir.addEventListener("click", () => mostrar(lista.hidden));

    const botoes = criar("div", "botoes-aviso-motorista");

    botoes.append(...[botao, abrir].filter(Boolean));

    return [criar("p", "", frase), botoes, lista];
}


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

    const botao = criar("button", "btn-ligar-localizacao", situacao === "ligar" ? "Ligar" : "🔄 Tentar de novo");

    botao.type = "button";

    if(situacao === "ligar") botao.setAttribute("aria-label", "Ligar a localização");

    botao.addEventListener("click", () => ligarLocalizacaoMotorista());

    if(situacao === "ligar"){

        return aviso.replaceChildren(linhaAvisoMotorista("📍 Ligue a localização para o local sair nas fotos.", botao));
    }

    aviso.replaceChildren(...avisoComoLiberar("localizacao", "📍 A localização está bloqueada: as fotos vão sem o local.", COMO_LIBERAR_LOCALIZACAO, botao));
}
