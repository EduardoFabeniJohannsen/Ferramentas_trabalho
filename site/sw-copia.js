// ======================================
// SERVICE WORKER: A CÓPIA PARA ABRIR SEM INTERNET (COMUM)
// ======================================
// A cópia das páginas no celular, para elas abrirem sem internet, usada pelos dois service workers do
// site (importScripts): o sw.js (a agenda e as outras páginas) e o sw-avisos.js (a Minhas entregas).
// Quem usa diz, antes do importScripts, o CACHE_SITE (o nome da cópia; o fim -v1 muda para começar
// outra do zero), as PAGINAS_OFFLINE (as que entram já ao instalar) e os EXTRAS_OFFLINE (os arquivos
// que o HTML não cita). Com internet, os arquivos (scripts, CSS) vêm do navegador direto, sem passar
// por aqui: passar deixava cada página uns 0,2 a 0,45 s mais lenta. Só a página em si passa, para a
// cópia do celular. A cópia (as PAGINAS_OFFLINE e os arquivos delas já ao instalar; as outras do
// escopo quando são abertas) é renovada depois de a página abrir, quando a versão do site muda
// (VERSAO_SISTEMA do helpers.js publicado; toda mudança no site sobe a versão) ou ela ainda não
// estava na cópia. Sem internet, a página e os arquivos dela saem da cópia. Sinal fraco: a página
// espera ESPERA_PAGINA_MS e abre a cópia; nos JANELA_SEM_REDE_MS seguintes os arquivos dela também
// vêm da cópia. Abrir a página de novo sempre tenta a rede primeiro.
//
// Cada service worker tem a sua cópia (o seu CACHE_SITE): a renovação de uma não troca os arquivos
// da outra (a página só vale com os arquivos da mesma versão).

// de que versão é a cópia de cada página ({ endereço: "16.155.0" }), guardado junto na cópia
const ENDERECO_VERSOES = "__versoes-da-copia.json";

// a renovação espera a página carregar (não disputa a internet com ela)
const ESPERA_RENOVAR_MS = 3000;

const ESPERA_PAGINA_MS = 6000;

const JANELA_SEM_REDE_MS = 30000;

// "site-offline-" (de "site-offline-v1"): as cópias antigas deste service worker (com outro fim)
// saem ao ativar; a do outro service worker (outro começo) fica
const COMECO_CACHE = CACHE_SITE.replace(/v\d+$/, "");

let semRedeAte = 0;


function enderecoNoSite(caminho){

    return new URL(caminho, self.registration.scope).href;
}


// o ?v= (atualizacao-sistema.js) não cria outra cópia do mesmo arquivo
function chaveDaCopia(endereco){

    const url = new URL(endereco);

    return url.origin + url.pathname;
}


function esperar(ms){

    return new Promise(resolve => setTimeout(() => resolve(null), ms));
}


// ======================================
// GUARDAR NA CÓPIA
// ======================================

// true = guardou
async function guardarArquivo(cache, caminho, modo){

    try{

        const resposta = await fetch(enderecoNoSite(caminho), { cache: modo });

        if(!resposta.ok || resposta.redirected) return false;

        await cache.put(chaveDaCopia(resposta.url), resposta);

        return true;

    }catch(erro){

        // sem internet: fica para a próxima renovação
        return false;
    }
}


// a página e os arquivos dela (lidos do próprio HTML). A página só entra depois de todos os
// arquivos: a cópia dela vale com os da mesma versão. true = guardou tudo
async function guardarPagina(cache, pagina, modo){

    try{

        const resposta = await fetch(enderecoNoSite(pagina), { cache: modo });

        if(!resposta.ok || resposta.redirected) return false;

        const html = await resposta.clone().text();

        // só os arquivos do próprio site (endereço relativo)
        const arquivos =
            [...html.matchAll(/(?:src|href)="([^"#?:]+\.(?:js|css|png|woff2))"/g)]
                .map(achou => achou[1])
                .filter(caminho => !caminho.startsWith("//"));

        const guardados =
            await Promise.all(
                [...new Set([...arquivos, ...EXTRAS_OFFLINE])]
                    .map(caminho => guardarArquivo(cache, caminho, modo))
            );

        if(!guardados.every(Boolean)) return false;

        await cache.put(chaveDaCopia(resposta.url), resposta);

        return true;

    }catch(erro){

        return false;
    }
}


// ======================================
// VERSÃO DA CÓPIA
// ======================================

async function lerVersoes(cache){

    try{

        const guardada = await cache.match(enderecoNoSite(ENDERECO_VERSOES));

        return guardada ? await guardada.json() : {};

    }catch(erro){

        return {};
    }
}


async function gravarVersoes(cache, versoes){

    try{

        await cache.put(
            enderecoNoSite(ENDERECO_VERSOES),
            new Response(JSON.stringify(versoes), { headers: { "content-type": "application/json" } })
        );

    }catch(erro){

        // sem espaço: a próxima abertura tenta de novo
    }
}


// a versão publicada (VERSAO_SISTEMA do helpers.js); "" = não deu para ler
async function versaoDoSite(){

    try{

        const resposta = await fetch(enderecoNoSite("js/helpers.js"), { cache: "no-cache" });

        if(!resposta.ok) return "";

        return ((await resposta.text()).match(/VERSAO_SISTEMA\s*=\s*"([^"]+)"/) || [])[1] || "";

    }catch(erro){

        return "";
    }
}


// depois de a página abrir com internet: renova a cópia dela e a das PAGINAS_OFFLINE que não são
// da versão publicada
async function renovarCopia(pagina){

    await esperar(ESPERA_RENOVAR_MS);

    const versao = await versaoDoSite();

    if(!versao) return;

    const cache = await caches.open(CACHE_SITE);

    const versoes = await lerVersoes(cache);

    const aberta = chaveDaCopia(pagina);

    const paginas = [...new Set([aberta, ...PAGINAS_OFFLINE.map(nome => chaveDaCopia(enderecoNoSite(nome)))])];

    let renovou = false;

    for(const endereco of paginas){

        if(versoes[endereco] === versao) continue;

        if(await guardarPagina(cache, endereco, "no-cache")){

            versoes[endereco] = versao;

            renovou = true;
        }
    }

    if(renovou) await gravarVersoes(cache, versoes);
}


self.addEventListener("install", evento => {

    evento.waitUntil((async () => {

        try{

            const cache = await caches.open(CACHE_SITE);

            const versao = await versaoDoSite();

            const versoes = await lerVersoes(cache);

            for(const pagina of PAGINAS_OFFLINE){

                if(await guardarPagina(cache, pagina, "no-cache") && versao){

                    versoes[chaveDaCopia(enderecoNoSite(pagina))] = versao;
                }
            }

            await gravarVersoes(cache, versoes);

        }catch(erro){

            // sem internet: a cópia vai sendo feita nas próximas aberturas com internet
        }

        await self.skipWaiting();
    })());
});


self.addEventListener("activate", evento => {

    evento.waitUntil((async () => {

        const nomes = await caches.keys();

        await Promise.all(
            nomes
                .filter(nome => nome.startsWith(COMECO_CACHE) && nome !== CACHE_SITE)
                .map(nome => caches.delete(nome))
        );

        await self.clients.claim();
    })());
});


// ======================================
// RESPONDER
// ======================================

async function copiaGuardada(pedido){

    const cache = await caches.open(CACHE_SITE);

    return cache.match(chaveDaCopia(pedido.url));
}


// a página: tenta a rede; com cópia, espera no máximo ESPERA_PAGINA_MS e abre a cópia
async function responderPagina(evento){

    const pedido = evento.request;

    const daRede = fetch(pedido);

    // veio da rede: renova a cópia, se precisar, depois de a página carregar
    evento.waitUntil(
        daRede
            .then(resposta => {

                if(resposta.ok && !resposta.redirected && resposta.type === "basic") return renovarCopia(pedido.url);
            })
            .catch(() => {})
    );

    const guardada = await copiaGuardada(pedido).catch(() => null);

    if(guardada){

        const primeira =
            await Promise.race([
                daRede.catch(() => null),
                esperar(ESPERA_PAGINA_MS)
            ]);

        if(primeira){

            semRedeAte = 0;

            return primeira;
        }

        // sem rede ou sinal fraco demais: abre a cópia
        semRedeAte = Date.now() + JANELA_SEM_REDE_MS;

        return guardada;
    }

    const resposta = await daRede;

    semRedeAte = 0;

    return resposta;
}


// um arquivo, sem internet ou logo depois de a página abrir pela cópia (os arquivos dela também,
// todos da mesma versão); fora da cópia, tenta a rede
async function responderArquivo(evento){

    const pedido = evento.request;

    if(Date.now() < semRedeAte){

        const guardada = await copiaGuardada(pedido);

        if(guardada) return guardada;
    }

    try{

        return await fetch(pedido);

    }catch(erro){

        const guardada = await copiaGuardada(pedido);

        if(guardada) return guardada;

        throw erro;
    }
}


self.addEventListener("fetch", evento => {

    const pedido = evento.request;

    if(pedido.method !== "GET") return;

    const url = new URL(pedido.url);

    // Supabase, Google e os próprios service workers (sw.js, sw-avisos.js e este): direto, sem cópia
    if(url.origin !== self.location.origin) return;

    if(/\/sw(-[a-z]+)?\.js$/.test(url.pathname)) return;

    if(pedido.mode === "navigate") return evento.respondWith(responderPagina(evento));

    // com internet, o arquivo vem do navegador direto (a cópia dele, ou a rede)
    if(self.navigator.onLine !== false && Date.now() >= semRedeAte) return;

    evento.respondWith(responderArquivo(evento));
});
