// ======================================
// MAPA: ONDE FICA CADA LOCAL
// ======================================
// Acha as coordenadas do local do cliente de cada agendamento para o 🗺️ Mapa da agenda e da Minhas
// entregas (e de cada obra do 📍 Nos clientes do estoque, só pelo endereço), nesta ordem: as que já vêm no link (agenda-mapa-links.js); o link curto
// (maps.app.goo.gl), aberto pela função mapa-agenda do Supabase (o navegador não consegue abrir
// link de outro site); o nome do lugar que vem no link; o endereço escrito, pela busca de endereços
// do Google (Geocoder); se a rua não for achada, ao menos a cidade (pino apagado, "só a cidade").
// Resposta larga demais (o Brasil inteiro ou o estado, que o Google devolve quando não entende o
// endereço: o pino ia parar no meio do país) ou de outro estado que não o do endereço não vale. Com
// o link aproximado, o endereço escrito ainda pode achar melhor. O que achou fica guardado neste
// navegador (agendaMapaLocais, com a versão: o guardado na versão velha é procurado de novo) para
// não buscar de novo. Carregar depois de mapa-links.js.

// função do Supabase que abre o link curto e entrega a chave do Google Maps
const FUNCAO_MAPA = "mapa-agenda";

// onde fica cada local, achado pelo link ou pelo endereço (não procura de
// novo): { "link:...": { lat, lng, exato, fonte, quando } }. O nome é o de
// quando o mapa era só da agenda: assim o que já foi achado continua valendo
const CHAVE_MAPA_LOCAIS = "agendaMapaLocais";

// a versão do que fica guardado: o que foi guardado antes (versão 1) podia
// ser o Brasil inteiro no lugar do endereço, então é procurado de novo
const VERSAO_LOCAIS_MAPA = 2;

// quantos locais o navegador guarda (os mais antigos saem)
const MAX_LOCAIS_MAPA = 600;

// respostas da busca que não dizem onde é: o país e o estado inteiros (o pino
// ia parar no meio do Brasil)
const TIPOS_LARGOS_MAPA = ["country", "administrative_area_level_1"];

// quantos locais procura ao mesmo tempo
const BUSCAS_MAPA_JUNTAS = 4;

// o Google segura as buscas quando vêm muitas de uma vez (OVER_QUERY_LIMIT): espera um pouco
// mais a cada vez e tenta até este tanto (o 📍 Nos clientes do estoque procura dezenas de obras)
const TENTATIVAS_BUSCA_MAPA = 6;


// o que deu errado nesta abertura do mapa (avisos no topo do mapa)
const problemasMapa = { funcao: "", busca: "" };

// links que já falharam nesta abertura do mapa (não pergunta de novo)
const linksSemLocal = new Set();

let geocoderMapa = null;


// ---------- guardados neste navegador ----------

function locaisMapaGuardados(){

    const guardados = lerLocalJSON(CHAVE_MAPA_LOCAIS, {});

    return guardados && typeof guardados === "object" && !Array.isArray(guardados) ? guardados : {};
}


function chaveLinkMapa(link){

    return link ? "link:" + link.trim() : "";
}


function chaveEnderecoMapa(endereco){

    return endereco ? "end:" + semAcento(enderecoParaBusca(endereco).toLowerCase()) : "";
}


function localMapaGuardado(chave){

    const ponto = chave && locaisMapaGuardados()[chave];

    return ponto && ponto.v === VERSAO_LOCAIS_MAPA && coordenadaValida(ponto.lat, ponto.lng) ? ponto : null;
}


function guardarLocalMapa(chave, ponto){

    const guardados = locaisMapaGuardados();

    guardados[chave] = { lat: ponto.lat, lng: ponto.lng, exato: ponto.exato, fonte: ponto.fonte, quando: Date.now(), v: VERSAO_LOCAIS_MAPA };

    // os da versão velha não valem mais: saem
    Object.keys(guardados).forEach(velha => { if(guardados[velha]?.v !== VERSAO_LOCAIS_MAPA) delete guardados[velha]; });

    const chaves = Object.keys(guardados);

    if(chaves.length > MAX_LOCAIS_MAPA){

        chaves
            .sort((a, b) => (guardados[a].quando || 0) - (guardados[b].quando || 0))
            .slice(0, chaves.length - MAX_LOCAIS_MAPA)
            .forEach(velha => delete guardados[velha]);
    }

    gravarLocalJSON(CHAVE_MAPA_LOCAIS, guardados);

    return guardados[chave];
}


// ---------- buscas ----------

// cada abertura do mapa começa sem os avisos e as falhas da anterior
function recomecarBuscasMapa(){

    problemasMapa.funcao = "";

    problemasMapa.busca = "";

    linksSemLocal.clear();
}


// { url } = o link longo do link curto (a função segue o redirecionamento)
async function abrirLinkCurto(link){

    const { data, error } =
        await supabaseClient.functions.invoke(FUNCAO_MAPA, { body: { acao: "link", url: link } });

    if(error) throw error;

    return data || {};
}


// A resposta serve para o mapa? Não o país nem o estado inteiro; e, se o
// texto diz a UF ("Porto Belo - SC"), tem que ser desse estado
function resultadoServeNoMapa(resultado, uf){

    if((resultado.types || []).some(tipo => TIPOS_LARGOS_MAPA.includes(tipo))) return false;

    if(!uf) return true;

    const estado =
        (resultado.address_components || [])
            .find(parte => (parte.types || []).includes("administrative_area_level_1"));

    return !estado || String(estado.short_name || "").toUpperCase() === uf;
}


// a busca de endereços do Google: { lat, lng, exato } ou null (não achou, ou
// só achou o Brasil, o estado ou outro estado)
async function buscarEnderecoGoogle(texto, tentativa = 1){

    if(problemasMapa.busca) return null;

    geocoderMapa = geocoderMapa || new google.maps.Geocoder();

    let resultados = [];

    try{

        const resposta =
            await geocoderMapa.geocode({ address: texto, region: "br", componentRestrictions: { country: "BR" } });

        resultados = resposta?.results || [];

    }catch(erro){

        const codigo = erro?.code || "";

        if(codigo === "ZERO_RESULTS") return null;

        if(codigo === "OVER_QUERY_LIMIT" && tentativa < TENTATIVAS_BUSCA_MAPA){

            await new Promise(pronto => setTimeout(pronto, 1500 * tentativa));

            return buscarEnderecoGoogle(texto, tentativa + 1);
        }

        if(codigo === "REQUEST_DENIED"){

            problemasMapa.busca = "A busca de endereços do Google está desligada na chave: ative a Geocoding API no Google Cloud.";

            return null;
        }

        throw erro;
    }

    const uf = cidadeDoEndereco(texto).split("/")[1] || "";

    const primeiro = resultados.find(resultado => resultadoServeNoMapa(resultado, uf));

    if(!primeiro) return null;

    const local = primeiro.geometry.location;

    return {
        lat: local.lat(),
        lng: local.lng(),
        exato: !primeiro.partial_match && ["ROOFTOP", "RANGE_INTERPOLATED"].includes(primeiro.geometry.location_type)
    };
}


// { lat, lng, exato, fonte } ou { erro } (o motivo, para a lista do mapa)
async function coordenadasDoLado(lado){

    const link = String(lado.link || "").trim();

    const endereco = String(lado.endereco || "").trim();

    if(!link && !endereco) return { erro: "sem link nem endereço" };

    const chaveLink = chaveLinkMapa(link);

    const chaveEndereco = chaveEnderecoMapa(endereco);

    const guardado = localMapaGuardado(chaveLink) || localMapaGuardado(chaveEndereco);

    if(guardado) return guardado;

    // aproximado pelo link: só fica se o endereço não achar coisa melhor
    let peloLink = null;

    if(link && !linksSemLocal.has(link)){

        peloLink = await coordenadasDoLink(link);

        if(peloLink?.exato) return guardarLocalMapa(chaveLink, peloLink);

        if(!peloLink) linksSemLocal.add(link);
    }

    if(endereco){

        const achado = await buscarEnderecoGoogle(enderecoParaBusca(endereco));

        if(achado && (achado.exato || !peloLink)) return guardarLocalMapa(chaveEndereco, { ...achado, fonte: "endereco" });

        // a rua não foi achada (nem o link deu algo): ao menos a cidade, apagado
        const cidade = !achado && !peloLink ? cidadeDoEndereco(endereco) : "";

        const daCidade = cidade ? await buscarEnderecoGoogle(enderecoParaBusca(cidade)) : null;

        if(daCidade) return guardarLocalMapa(chaveEndereco, { ...daCidade, exato: false, fonte: "cidade" });
    }

    if(peloLink) return guardarLocalMapa(chaveLink, peloLink);

    if(problemasMapa.busca) return { erro: "busca de endereços desligada" };

    if(endereco) return { erro: "não achei o endereço" };

    return { erro: ehLinkCurto(link) ? "não consegui abrir o link" : "o link não tem o local" };
}


// Só pelo link; null = o link não levou a lugar nenhum. O link curto vira o
// longo pela função do Supabase. Sem coordenadas certas no link, procura o
// nome do lugar que vem nele; o centro da tela (@lat,lng) só vale como ponto
// certo na página de um lugar (/maps/place/), senão é o último recurso,
// aproximado.
async function coordenadasDoLink(link){

    let longo = link;

    if(ehLinkCurto(link)){

        try{

            longo = (await abrirLinkCurto(link)).url || "";

        }catch(erro){

            console.error("[mapa] Falha ao abrir o link curto no mapa:", erro);

            problemasMapa.funcao = "Os links curtos (maps.app.goo.gl) não abriram: a função mapa-agenda do Supabase não respondeu. Esses locais foram procurados pelo endereço escrito.";

            return null;
        }
    }

    const ponto = coordenadasDoTexto(longo);

    const centroDoLugar = ponto?.centro && /\/maps\/place\//.test(longo);

    if(ponto && (!ponto.centro || centroDoLugar)){

        return { lat: ponto.lat, lng: ponto.lng, exato: true, fonte: "link" };
    }

    const lugar = textoDoLugarNoLink(longo);

    const achado = lugar ? await buscarEnderecoGoogle(lugar) : null;

    if(achado) return { ...achado, fonte: "link" };

    return ponto ? { lat: ponto.lat, lng: ponto.lng, exato: false, fonte: "link" } : null;
}


// Procura todas as paradas, BUSCAS_MAPA_JUNTAS de cada vez; avisa cada uma
// que termina (o pino aparece na hora). A parada recebe ponto ou erro.
async function localizarParadas(paradas, aoAchar){

    const fila = [...paradas];

    const trabalhar = async () => {

        while(fila.length){

            const parada = fila.shift();

            try{

                const resultado = await coordenadasDoLado(parada.lado);

                if(resultado.erro) parada.erro = resultado.erro;

                else parada.ponto = resultado;

            }catch(erro){

                console.error("[mapa] Falha ao localizar no mapa:", erro);

                parada.erro = "erro ao procurar";
            }

            aoAchar(parada);
        }
    };

    await Promise.all(Array.from({ length: BUSCAS_MAPA_JUNTAS }, trabalhar));
}
