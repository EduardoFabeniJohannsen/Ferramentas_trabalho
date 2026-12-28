// Carregado antes de cada teste rápido pelo rodar.js (node --require), fora do GitHub, como o
// cobertura.js nos de navegador: os testes rápidos rodam os scripts do site no vm do Node, sem
// navegador. Aqui o vm ganha o nome do arquivo do site (achado pelo texto que o teste leu dele) e a
// cobertura do V8 diz quais funções do site rodaram. No fim, se o teste passou, grava o mapa dele
// (cobertura-funcoes.js), que o relatório de cobertura (cobertura-relatorio.js) usa; o teste que não
// roda nada do site grava o mapa vazio (ele também conta como tendo rodado). Não mexe nos testes.
// TESTE_NOME (o rodar.js passa) diz de quem é o mapa.
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const inspector = require("inspector");
const { analisarScript, funcaoNaPosicao, gravarCobertura, TOPO } = require("./cobertura-funcoes.js");

// a pasta dos scripts do site (o teste-cobertura-relatorio usa uma de mentira)
const PASTA_JS = process.env.TESTE_COBERTURA_SITE || path.resolve(__dirname, "..", "site", "js");

// o nome que o vm dá ao script do site (aparece também no erro de dentro dele)
const PREFIXO = "cobertura-rapidos:///";

// o texto de cada script do site que o teste leu -> "site/js/estoque/estoque-cidades.js"
const lidos = new Map();


// guarda o texto do script do site (o de js/vendor, das bibliotecas de terceiros, não)
function anotarLido(arquivo, conteudo){

    try{

        const caminho = path.resolve(String(arquivo));

        const relativo = path.relative(PASTA_JS, caminho);

        if(!caminho.endsWith(".js") || relativo.startsWith("..") || path.isAbsolute(relativo)) return;

        if(relativo.split(path.sep)[0] === "vendor") return;

        lidos.set(String(conteudo), ["site", path.basename(PASTA_JS), ...relativo.split(path.sep)].join("/"));

    }catch{

        // não é um caminho: não é script do site
    }
}


const lerArquivo = fs.readFileSync;

fs.readFileSync = function(arquivo, ...resto){

    const conteudo = lerArquivo.call(this, arquivo, ...resto);

    anotarLido(arquivo, conteudo);

    return conteudo;
};


// o script do site ganha o nome dele; o resto (uma expressão do teste) fica como veio
function comNome(codigo, opcoes){

    const arquivo = typeof codigo === "string" ? lidos.get(codigo) : null;

    if(!arquivo) return opcoes;

    return { ...(typeof opcoes === "string" ? { filename: opcoes } : opcoes), filename: PREFIXO + arquivo };
}


for(const nome of ["runInContext", "runInNewContext"]){

    const original = vm[nome];

    vm[nome] = function(codigo, contexto, opcoes){ return original.call(this, codigo, contexto, comNome(codigo, opcoes)); };
}


const sessao = new inspector.Session();

sessao.connect();

sessao.post("Profiler.enable");

sessao.post("Profiler.startPreciseCoverage", { callCount: true, detailed: false });


// no fim do processo (a sessão do próprio processo responde na hora): só com o teste passando
process.on("exit", (codigo) => {

    const teste = process.env.TESTE_NOME;

    if(!teste || codigo !== 0) return;

    try{

        const textos = new Map([...lidos].map(([texto, arquivo]) => [arquivo, texto]));

        const executadas = {};

        sessao.post("Profiler.takePreciseCoverage", (erro, resposta) => {

            if(erro) throw erro;

            for(const script of resposta.result){

                if(!script.url.startsWith(PREFIXO)) continue;

                const arquivo = script.url.slice(PREFIXO.length);

                const funcoes = analisarScript(textos.get(arquivo)).funcoes;

                const nomes = new Set([...(executadas[arquivo] || []), TOPO]);

                // cada função que rodou (a primeira faixa é a função inteira, com quantas vezes)
                for(const funcao of script.functions){

                    if(funcao.ranges[0]?.count > 0) nomes.add(funcaoNaPosicao(funcoes, funcao.ranges[0].startOffset));
                }

                executadas[arquivo] = [...nomes].sort();
            }
        });

        gravarCobertura(teste, executadas);

    }catch{

        // sem o mapa, o relatório diz que este teste não tem
    }
});
