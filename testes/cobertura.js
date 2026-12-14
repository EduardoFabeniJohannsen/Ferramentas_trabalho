// Carregado antes de cada teste de navegador pelo rodar.js (node --require): liga a
// cobertura do Chrome em toda página que o teste abrir e, no fim, grava o mapa do teste
// (as funções do site que ele executou, por arquivo; cobertura-funcoes.js). O
// mudados.js usa o mapa para rodar só os testes que passam pelo que mudou.
//
// Não mexe nos testes: troca o chromium.launch do playwright-core por um que segue
// cada navegador, contexto e página (newContext, newPage, close). A página é lida antes
// de fechar. Só grava se o teste passou, se toda página aberta foi lida e se ele abriu
// todas as páginas dele (com TESTE_PAGINAS, o apoio-paginas.js marca que abriu só
// parte); senão fica o mapa de antes. TESTE_NOME (o rodar.js passa) diz de quem é.
const { chromium } = require("playwright-core");
const { analisarScript, funcaoNaPosicao, gravarCobertura, TOPO } = require("./cobertura-funcoes.js");

// "site/js/agenda/agenda-utils.js" -> Set(nomes das funções executadas)
const executadas = new Map();

const abertas = new Set();

let incompleta = false;

// o mesmo script lido em várias páginas: as funções do topo dele uma vez só
const analisados = new Map();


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


async function comecar(pagina){

    try{

        await pagina.coverage.startJSCoverage({ resetOnNavigation: false });

        abertas.add(pagina);

    }catch{

        incompleta = true;
    }
}


async function terminar(pagina){

    if(!abertas.delete(pagina)) return;

    try{

        anotar(await pagina.coverage.stopJSCoverage());

    }catch{

        incompleta = true;
    }
}


const terminarTodas = (paginas) => Promise.all([...paginas].map(terminar));


function seguirPagina(pagina){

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
        await terminarTodas([...abertas].filter(pagina => pagina.context() === contexto));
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

    navegador.close = async (...mais) => { await terminarTodas(abertas); return fechar(...mais); };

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
