// ======================================
// MAPA: O GOOGLE MAPS
// ======================================
// Carrega o Google Maps para o 🗺️ Mapa da agenda, da Minhas entregas e do estoque (📍 Nos clientes): a chave vem da função mapa-agenda do Supabase (segredo GOOGLE_MAPS_CHAVE; não fica no código, que é público) e o script do Google só baixa quando o mapa abre. Sem a chave, com a função fora do ar ou com a chave recusada pelo Google, o mapa avisa o que falta (em #avisosMapa). Também os pinos numerados na cor do dia (a página pode trocar: corGrupoMapa; o estoque pinta por cidade; pino apagado = local aproximado), a janela do pino (o conteúdo vem de conteudoJanelaMapa, de cada página), o enquadramento e as unidades da W Rental (quadrados "W"). Carregar depois de mapa-locais.js e de unidades-wrental.js.

// antes de achar os locais: Itajaí
const CENTRO_MAPA_PADRAO = { lat: -26.9078, lng: -48.6619 };

let chaveGoogleMaps = "";

// o script do Google Maps (carrega uma vez só)
let carregandoGoogleMaps = null;

// o Google recusou a chave (site não liberado, faturamento desligado...)
let chaveMapaRecusada = false;

let mapaGoogle = null;

let janelaMapa = null;

let marcadoresMapa = [];

let unidadesNoMapa = false;


function erroDoMapa(aviso, causa){

    const erro = new Error(aviso);

    erro.aviso = aviso;

    erro.causa = causa;

    return erro;
}


async function buscarChaveGoogleMaps(){

    if(chaveGoogleMaps) return chaveGoogleMaps;

    let resposta;

    try{

        resposta = await supabaseClient.functions.invoke(FUNCAO_MAPA, { body: { acao: "chave" } });

    }catch(erro){

        resposta = { error: erro };
    }

    if(resposta.error){

        throw erroDoMapa(
            "O mapa não abriu: a função mapa-agenda do Supabase não respondeu (ela já foi criada?).",
            resposta.error
        );
    }

    chaveGoogleMaps = String(resposta.data?.chave || "").trim();

    if(!chaveGoogleMaps){

        throw erroDoMapa("O mapa ainda não está configurado: falta a chave do Google Maps no Supabase (segredo GOOGLE_MAPS_CHAVE).");
    }

    return chaveGoogleMaps;
}


function carregarGoogleMaps(chave){

    if(window.google?.maps?.Map) return Promise.resolve();

    if(carregandoGoogleMaps) return carregandoGoogleMaps;

    carregandoGoogleMaps = new Promise((pronto, falhou) => {

        window.googleMapsAgendaPronto = () => pronto();

        // o Google chama esta quando recusa a chave
        window.gm_authFailure = () => {

            chaveMapaRecusada = true;

            mostrarAvisosMapa([problemasMapa.funcao, problemasMapa.busca]);
        };

        const script = document.createElement("script");

        script.src =
            "https://maps.googleapis.com/maps/api/js?" +
            new URLSearchParams({
                key: chave,
                callback: "googleMapsAgendaPronto",
                loading: "async",
                language: "pt-BR",
                region: "BR",
                v: "weekly"
            });

        script.async = true;

        script.onerror = () => {

            carregandoGoogleMaps = null;

            script.remove();

            falhou(erroDoMapa("O Google Maps não carregou. Confira a internet e tente de novo."));
        };

        document.head.appendChild(script);
    });

    return carregandoGoogleMaps;
}


// o mapa no elemento da página (uma vez por página)
function prepararMapaGoogle(idElemento){

    janelaMapa = janelaMapa || new google.maps.InfoWindow();

    if(mapaGoogle) return;

    mapaGoogle = new google.maps.Map($(idElemento), {
        center: CENTRO_MAPA_PADRAO,
        zoom: 10,
        // Mapa / Satélite
        mapTypeControl: true,
        streetViewControl: true,
        fullscreenControl: true,
        clickableIcons: false,
        // a roda do mouse dá zoom sem segurar o Ctrl
        gestureHandling: "greedy"
    });
}


// ---------- pinos ----------

// a cor do pino e do grupo na lista: a do dia, ou a que a página der (corGrupoMapa: o estoque
// agrupa por cidade)
function corDoGrupoMapa(grupo){

    return typeof corGrupoMapa === "function" ? corGrupoMapa(grupo) : corDoDia(grupo);
}


// só lat e lng para o Google (o guardado no navegador tem mais campos)
function latLngMapa(ponto){

    return { lat: ponto.lat, lng: ponto.lng };
}


function limparMarcadoresMapa(){

    marcadoresMapa.forEach(marcador => marcador.setMap(null));

    marcadoresMapa = [];

    janelaMapa?.close();
}


function colocarMarcadorMapa(parada){

    if(!mapaGoogle || !parada.ponto) return;

    const exato = parada.ponto.exato !== false;

    const marcador = new google.maps.Marker({
        map: mapaGoogle,
        position: latLngMapa(parada.ponto),
        title: `${parada.numero}. ${tituloParadaMapa(parada)}`,
        label: { text: String(parada.numero), color: "#0f172a", fontSize: "12px", fontWeight: "bold" },
        icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 13,
            fillColor: corDoGrupoMapa(parada.dia),
            fillOpacity: exato ? 1 : 0.55,
            strokeColor: exato ? "#0f172a" : "#ffffff",
            strokeWeight: 2
        },
        // os primeiros da lista ficam por cima
        zIndex: 10000 - parada.numero
    });

    marcador.addListener("click", () => abrirJanelaMapa(parada));

    parada.marcador = marcador;

    marcadoresMapa.push(marcador);
}


function abrirJanelaMapa(parada){

    if(!mapaGoogle || !parada.marcador) return;

    janelaMapa.setContent(conteudoJanelaMapa(parada));

    janelaMapa.open({ map: mapaGoogle, anchor: parada.marcador });
}


// clique na lista: centraliza no pino e mostra os dados
function focarParadaMapa(parada){

    if(!mapaGoogle || !parada.ponto) return;

    mapaGoogle.panTo(latLngMapa(parada.ponto));

    if((mapaGoogle.getZoom() || 0) < 14) mapaGoogle.setZoom(14);

    abrirJanelaMapa(parada);
}


function enquadrarMapa(paradas){

    const pontos = paradas.filter(parada => parada.ponto).map(parada => latLngMapa(parada.ponto));

    if(!mapaGoogle || !pontos.length) return;

    if(pontos.length === 1){

        mapaGoogle.setCenter(pontos[0]);

        mapaGoogle.setZoom(14);

        return;
    }

    const limites = new google.maps.LatLngBounds();

    pontos.forEach(ponto => limites.extend(ponto));

    mapaGoogle.fitBounds(limites, 48);
}


// as unidades da W Rental, como quadrados "W" (uma vez por página)
async function desenharUnidadesMapa(){

    if(unidadesNoMapa || !mapaGoogle) return;

    unidadesNoMapa = true;

    for(const unidade of UNIDADES_WRENTAL){

        const ponto = await coordenadasDoLado({ endereco: unidade.endereco });

        if(ponto.erro) continue;

        const marcador = new google.maps.Marker({
            map: mapaGoogle,
            position: latLngMapa(ponto),
            title: nomeUnidade(unidade),
            label: { text: "W", color: "#ffffff", fontSize: "11px", fontWeight: "bold" },
            icon: {
                path: "M -9 -9 L 9 -9 L 9 9 L -9 9 Z",
                fillColor: "#0f172a",
                fillOpacity: 1,
                strokeColor: "#ffffff",
                strokeWeight: 2
            },
            zIndex: 1
        });

        marcador.addListener("click", () => {

            const caixa = criar("div", "mapa-info");

            caixa.append(criar("strong", "", "🏠 " + nomeUnidade(unidade)), criar("div", "mapa-info-linha", unidade.endereco));

            janelaMapa.setContent(caixa);

            janelaMapa.open({ map: mapaGoogle, anchor: marcador });
        });
    }
}


// ---------- avisos ----------

function mostrarAvisosMapa(avisos){

    const area = $("avisosMapa");

    area.innerHTML = "";

    const lista = [...avisos];

    if(chaveMapaRecusada){

        lista.unshift("O Google recusou a chave do Google Maps: confira no Google Cloud se o faturamento está ativo e se o endereço do site está liberado na chave.");
    }

    lista.filter(Boolean).forEach(aviso => area.appendChild(criar("p", "aviso-mapa", "⚠️ " + aviso)));
}
