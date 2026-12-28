// Carregado antes de cada teste de navegador pelo rodar.js (node --require): liga a
// cobertura do Chrome em toda página que o teste abrir e, no fim, grava o mapa do teste
// (as funções do site que ele executou, por arquivo; cobertura-funcoes.js). O
// mudados.js usa o mapa para rodar só os testes que passam pelo que mudou.
//
// Não mexe nos testes: troca o chromium.launch do playwright-core por um que segue
// cada navegador, contexto e página (newContext, newPage, close). A página é lida antes
// de fechar e antes de cada navegação do teste (goto, reload, goBack, goForward): quando
// a página troca de documento, o Chrome joga fora o que rodou no que saiu. Só grava se o
// teste passou, se toda página aberta foi lida e se ele abriu todas as páginas dele (com
// TESTE_PAGINAS, o apoio-paginas.js marca que abriu só parte); senão fica o mapa de
// antes. TESTE_NOME (o rodar.js passa) diz de quem é.
//
// A leitura no meio do teste desliga a cobertura (pagina.coverage do Playwright), anota e
// liga de novo, na mesma sessão do Chrome que o Playwright usa: uma sessão a mais na
// página (newCDPSession) desfaz o sem internet do teste (setOffline) quando a página
// recarrega. Limite: a navegação que a própria página faz (o link, o location.reload do
// site) ainda perde o que rodou no documento que saiu depois da última leitura, porque o
// Chrome segura os comandos enquanto a página navega e a leitura só chega no documento novo.
const { chromium } = require("playwright-core");
const { analisarScript, funcaoNaPosicao, gravarCobertura, TOPO } = require("./cobertura-funcoes.js");

// "site/js/agenda/agenda-utils.js" -> Set(nomes das funções executadas)
const executadas = new Map();

// página -> a leitura dela em andamento (uma leitura espera a anterior terminar)
const abertas = new Map();

let incompleta = false;

// o mesmo script lido em várias páginas: as funções do topo dele uma vez só
const analisados = new Map();

// os métodos do teste que trocam o documento da página: lê antes de navegar
const NAVEGAM = ["goto", "reload", "goBack", "goForward"];


// "http://site.test/js/agenda/agenda-utils.js?v=1" -> "site/js/agenda/agenda-utils.js"
function arquivoDoSite(url){

    try{

        const caminho = decodeURIComponent(new URL(url).pathname);

        if(!caminho.startsWith("/js/") || caminho.startsWith("/js/vendor/")) return null;

        return "site" + caminho;

    }catch{

        return null;
    }
}


function anotar(entradas){

    for(const entrada of entradas){

        const arquivo = arquivoDoSite(entrada.url);

        if(!arquivo || !entrada.source) continue;

        if(!analisados.has(entrada.source)) analisados.set(entrada.source, analisarScript(entrada.source).funcoes);

        const funcoes = analisados.get(entrada.source);

        const nomes = executadas.get(arquivo) || new Set([TOPO]);

        // cada função que rodou (a primeira faixa é a função inteira, com quantas vezes)
        for(const funcao of entrada.functions){

            if(funcao.ranges[0]?.count > 0) nomes.add(funcaoNaPosicao(funcoes, funcao.ranges[0].startOffset));
        }

        executadas.set(arquivo, nomes);
    }
}


const ligar = (pagina) => pagina.coverage.startJSCoverage({ resetOnNavigation: false });


async function comecar(pagina){

    try{

        await ligar(pagina);

        abertas.set(pagina, Promise.resolve());

    }catch{

        incompleta = true;
    }
}


// anota o que rodou até agora; com religar, liga de novo para o que vem (no fim, não)
function ler(pagina, religar){

    const anterior = abertas.get(pagina);

    if(!anterior) return Promise.resolve();

    const leitura = anterior.then(async () => {

        try{

            anotar(await pagina.coverage.stopJSCoverage());

            if(religar) await ligar(pagina);

        }catch{

            incompleta = true;
        }
    });

    if(religar) abertas.set(pagina, leitura);
    else abertas.delete(pagina);

    return leitura;
}


const terminar = (pagina) => ler(pagina, false);

const terminarTodas = (paginas) => Promise.all([...paginas].map(terminar));


function seguirPagina(pagina){

    for(const metodo of NAVEGAM){

        const original = pagina[metodo].bind(pagina);

        pagina[metodo] = async (...argumentos) => { await ler(pagina, true); return original(...argumentos); };
    }

    const fechar = pagina.close.bind(pagina);

    pagina.close = async (...argumentos) => { await terminar(pagina); return fechar(...argumentos); };

    return pagina;
}


function seguirContexto(contexto){

    const novaPagina = contexto.newPage.bind(contexto);

    contexto.newPage = async (...argumentos) => {
        const pagina = seguirPagina(await novaPagina(...argumentos));
        await comecar(pagina);
        return pagina;
    };

    const fechar = contexto.close.bind(contexto);

    contexto.close = async (...argumentos) => {
        await terminarTodas([...abertas.keys()].filter(pagina => pagina.context() === contexto));
        return fechar(...argumentos);
    };

    return contexto;
}


const lancar = chromium.launch.bind(chromium);

chromium.launch = async (...argumentos) => {

    const navegador = await lancar(...argumentos);

    const novoContexto = navegador.newContext.bind(navegador);

    navegador.newContext = async (...mais) => seguirContexto(await novoContexto(...mais));

    // newPage do navegador cria um contexto só dela
    const novaPagina = navegador.newPage.bind(navegador);

    navegador.newPage = async (...mais) => {
        const pagina = seguirPagina(await novaPagina(...mais));
        await comecar(pagina);
        return pagina;
    };

    const fechar = navegador.close.bind(navegador);

    navegador.close = async (...mais) => { await terminarTodas(abertas.keys()); return fechar(...mais); };

    return navegador;
};


// no fim do processo (síncrono): só com o teste passando, tudo lido e todas as páginas
process.on("exit", (codigo) => {

    const teste = process.env.TESTE_NOME;

    if(!teste || codigo !== 0 || incompleta || abertas.size || global.__paginasFiltradas || !executadas.size) return;

    try{

        gravarCobertura(
            teste,
            Object.fromEntries([...executadas].map(([arquivo, nomes]) => [arquivo, [...nomes].sort()]))
        );

    }catch{

        // sem o mapa, o teste só volta a rodar pelas regras de página
    }
});
