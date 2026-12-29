// ======================================
// MINHAS ENTREGAS - O ENDEREÇO DO CARIMBO
// ======================================
// O Local aproximado do carimbo das fotos e da assinatura (motorista-carimbo.js): a rua com o número, o bairro e a cidade de onde o celular está, achados pelas coordenadas do GPS na busca de endereços do Google (a mesma chave do 🗺️ Mapa, mapa-google.js), porque quase nenhum cliente vai procurar as coordenadas do Local exato. O envio e o Salvar esperam por ele no máximo ESPERA_ENDERECO_MS; sem internet, sem resposta ou sem endereço ali, o carimbo sai só com o Local exato. Carregar depois de motorista-carimbo.js e de mapa-google.js.
//
// O script do Google Maps começa a baixar quando a câmera ou o painel da assinatura abrem, para
// o endereço sair rápido. O endereço de cada lugar (as coordenadas com 4 casas, uns 10 m) fica
// guardado enquanto a página está aberta: várias fotos no mesmo lugar fazem uma busca só.


const ESPERA_ENDERECO_MS = configuracao("ESPERA_ENDERECO_MS");

// "lat,lng" (4 casas) -> a busca do endereço (Promise do texto; "" = não achou)
const enderecosAchados = new Map();


// a busca de endereços do Google (na 1ª vez, baixa o script do Google Maps)
async function geocoderEndereco(){

    if(!window.google?.maps?.Geocoder) await carregarGoogleMaps(await buscarChaveGoogleMaps());

    geocoderMapa = geocoderMapa || new google.maps.Geocoder();

    return geocoderMapa;
}


// a câmera ou o painel da assinatura abriram: o script do Google já começa a baixar
function prepararEnderecoCarimbo(){

    geocoderEndereco().catch(erro => console.warn("[motorista] O Google Maps não carregou (o carimbo sai sem o endereço):", erro?.aviso || erro));
}


// "R. Brusque, 358 - Centro, Itajaí/SC", das respostas da busca (da mais exata para a mais larga):
// cada parte vem da 1ª resposta que tem ela. Sem a cidade, "" (só o estado ou o país não ajudam)
function textoEnderecoGoogle(resultados){

    const parte = (tipos, curto = false) => {

        for(const resultado of resultados){

            const achada = (resultado.address_components || []).find(componente => tipos.some(tipo => (componente.types || []).includes(tipo)));

            if(achada) return (curto ? achada.short_name : achada.long_name) || "";
        }

        return "";
    };

    const rua = parte(["route"], true);

    const numero = parte(["street_number"]);

    const bairro = parte(["sublocality_level_1", "sublocality", "neighborhood"]);

    const cidade = parte(["administrative_area_level_2", "locality"]);

    const uf = parte(["administrative_area_level_1"], true);

    if(!cidade) return "";

    const lugar = uf ? `${cidade}/${uf}` : cidade;

    const perto = [rua && numero ? `${rua}, ${numero}` : rua, bairro].filter(Boolean).join(" - ");

    return perto ? `${perto}, ${lugar}` : lugar;
}


// o endereço aproximado das coordenadas ("" = não achou), um por lugar; a busca que falhou (sem
// internet, Google fora do ar) sai da lista, para a próxima foto procurar de novo
function enderecoDasCoordenadas(latitude, longitude){

    const chave = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;

    if(!enderecosAchados.has(chave)){

        const busca = geocoderEndereco()
            .then(geocoder => geocoder.geocode({ location: { lat: latitude, lng: longitude } }))
            .then(resposta => textoEnderecoGoogle(resposta?.results || []))
            .catch(erro => {

                // ZERO_RESULTS: não tem endereço ali (no meio do mar, por exemplo); não adianta procurar de novo
                if(erro?.code === "ZERO_RESULTS") return "";

                enderecosAchados.delete(chave);

                console.warn("[motorista] Não achou o endereço do carimbo:", erro?.aviso || erro?.code || erro);

                return "";
            });

        enderecosAchados.set(chave, busca);
    }

    return enderecosAchados.get(chave);
}


// o local do localizacaoAgora com o endereço aproximado (endereco), esperando por ele no máximo
// ESPERA_ENDERECO_MS; sem o GPS ou sem o endereço, o local como veio
async function localComEndereco(local){

    if(!local || local.erro) return local;

    let relogio = null;

    const desiste = new Promise(pronto => { relogio = setTimeout(pronto, ESPERA_ENDERECO_MS, ""); });

    try{

        const endereco = await Promise.race([enderecoDasCoordenadas(local.latitude, local.longitude), desiste]);

        return endereco ? { ...local, endereco } : local;

    }finally{

        clearTimeout(relogio);
    }
}
