// O que o mapa de cobertura usa, sem abrir o navegador:
//   - analisarScript: as funções do topo de um script do site (`function nome(){...}`
//     começando na coluna 0) com onde começam e terminam, e as linhas que têm código
//     (as que são só comentário ou em branco não mudam nada). O resto do topo (const,
//     ouvintes de evento, IIFE) é "código solto" (TOPO).
//   - lerCobertura / gravarCobertura: o mapa de cada teste, em
//     testes/capturas/cobertura/<teste>.json (fora do Git, como o tempos.json): as
//     funções do site que ele executou, por arquivo. Quem grava é o cobertura.js (e o
//     cobertura-rapidos.js); quem lê é o mudados.js. O relatório de cobertura lê pelo
//     lerMapa (de qualquer idade) e, do mapa que não vale mais, os arquivos por onde ele
//     passava (arquivosDoMapaVencido).
// Um mapa só vale com o mesmo teste e os mesmos apoios (e dados de mentira, dados-x.js) de quando foi gravado, na mesma
// VERSAO_MAPA e com menos de VALIDADE_MAPA_MS: fora disso, o teste volta às regras de
// página do mudados.js (e grava um mapa novo na próxima vez que rodar inteiro).
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

// mudou o jeito de ler os scripts ou o formato do mapa: sobe, e os mapas velhos deixam de valer
const VERSAO_MAPA = 1;

const PASTA_COBERTURA = process.env.TESTE_COBERTURA_PASTA || path.join(__dirname, "capturas", "cobertura");

// mapa velho pode não ter uma chamada nova entre funções: depois disso o teste roda de novo
const VALIDADE_MAPA_MS = 14 * 86400000;

const TOPO = "(topo)";

// depois dessas palavras, "/" começa uma expressão regular (e não é divisão)
const PALAVRAS_ANTES_DE_REGEX = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);

// "(,=:[!&|?{};+-*%<>~^" ou nada antes: "/" começa uma expressão regular
const SINAIS_ANTES_DE_REGEX = "(,=:[!&|?{};+-*%<>~^";

const ehLetra = (c) => /[\w$]/.test(c || "");


// texto do script -> { funcoes: [{ nome, inicio, fim, linhaInicio, linhaFim }],
// linhasComCodigo: Set(linha) }. inicio e fim: posição no texto (a da } que fecha).
// Entende comentários, "textos", `textos com ${}` (inclusive linhas que começam com }
// dentro deles) e /expressões regulares/.
function analisarScript(texto){

    const funcoes = [];

    const linhasComCodigo = new Set();

    let linha = 1;

    const marcar = () => linhasComCodigo.add(linha);

    let profundidade = 0;

    let parenteses = 0;

    // a profundidade das chaves quando entrou num ${ } de um texto com crase
    const pilhaTemplate = [];

    let modo = "codigo";

    // o último caractere e a última palavra que contam (decidem se "/" é regex)
    let ultimo = "";

    let ultimaPalavra = "";

    // função do topo aberta: { nome, inicio, linhaInicio, corpo }
    let atual = null;

    for(let i = 0; i < texto.length; i++){

        const c = texto[i];

        const proximo = texto[i + 1];

        if(c === "\n"){

            linha++;

            // dentro de um texto com crase, a linha (mesmo vazia) é conteúdo
            if(modo === "template") marcar();

            continue;
        }

        if(modo === "template"){

            marcar();

            if(c === "\\"){
                i++;
                if(texto[i] === "\n"){ linha++; marcar(); }
                continue;
            }

            if(c === "`"){ modo = "codigo"; ultimo = "a"; ultimaPalavra = ""; continue; }

            if(c === "$" && proximo === "{"){

                pilhaTemplate.push(profundidade);
                profundidade++;
                i++;
                modo = "codigo";
                ultimo = "{";
                ultimaPalavra = "";
            }

            continue;
        }

        if(c === " " || c === "\t" || c === "\r") continue;

        if(c === "/" && proximo === "/"){

            const fimLinha = texto.indexOf("\n", i);

            i = (fimLinha < 0 ? texto.length : fimLinha) - 1;

            continue;
        }

        if(c === "/" && proximo === "*"){

            const fimComentario = texto.indexOf("*/", i + 2);

            const ate = fimComentario < 0 ? texto.length : fimComentario + 2;

            for(let j = i; j < ate; j++) if(texto[j] === "\n") linha++;

            i = ate - 1;

            continue;
        }

        marcar();

        if(c === "'" || c === '"'){

            let j = i + 1;

            while(j < texto.length && texto[j] !== c && texto[j] !== "\n"){
                if(texto[j] === "\\") j++;
                j++;
            }

            i = j;
            ultimo = "a";
            ultimaPalavra = "";

            continue;
        }

        if(c === "`"){ modo = "template"; continue; }

        if(c === "/" && (ultimo === "" || SINAIS_ANTES_DE_REGEX.includes(ultimo) || PALAVRAS_ANTES_DE_REGEX.has(ultimaPalavra))){

            let j = i + 1;

            let classe = false;

            while(j < texto.length && texto[j] !== "\n"){
                if(texto[j] === "\\"){ j += 2; continue; }
                if(texto[j] === "[") classe = true;
                else if(texto[j] === "]") classe = false;
                else if(texto[j] === "/" && !classe) break;
                j++;
            }

            i = j;
            ultimo = "a";
            ultimaPalavra = "";

            continue;
        }

        if(ehLetra(c)){

            let j = i;

            while(j < texto.length && ehLetra(texto[j])) j++;

            // função do topo: na coluna 0, fora de qualquer chave
            if(profundidade === 0 && !atual && (i === 0 || texto[i - 1] === "\n")){

                const achou = texto.slice(i, i + 200).match(/^(async\s+)?function\s*\*?\s*([\w$]+)\s*\(/);

                if(achou) atual = { nome: achou[2], inicio: i, linhaInicio: linha, corpo: false };
            }

            ultimaPalavra = texto.slice(i, j);
            ultimo = "a";
            i = j - 1;

            continue;
        }

        ultimaPalavra = "";

        if(c === "(") parenteses++;

        else if(c === ")") parenteses--;

        else if(c === "{"){

            // a chave do corpo (não a de um parâmetro com valor padrão: function f(a = {}))
            if(atual && !atual.corpo && profundidade === 0 && parenteses === 0) atual.corpo = true;

            profundidade++;

        }else if(c === "}"){

            profundidade--;

            if(pilhaTemplate.length && pilhaTemplate[pilhaTemplate.length - 1] === profundidade){

                pilhaTemplate.pop();
                modo = "template";

                continue;
            }

            if(profundidade === 0 && atual && atual.corpo){

                funcoes.push({ nome: atual.nome, inicio: atual.inicio, fim: i, linhaInicio: atual.linhaInicio, linhaFim: linha });

                atual = null;
            }
        }

        ultimo = c;
    }

    return { funcoes, linhasComCodigo };
}


// a função do topo que tem essa posição do texto (ou TOPO: código solto)
function funcaoNaPosicao(funcoes, posicao){

    return funcoes.find(funcao => posicao >= funcao.inicio && posicao <= funcao.fim)?.nome || TOPO;
}


function funcaoNaLinha(funcoes, linha){

    return funcoes.find(funcao => linha >= funcao.linhaInicio && linha <= funcao.linhaFim)?.nome || TOPO;
}


// ======================================
// O MAPA DE CADA TESTE
// ======================================

const hashDe = (texto) => crypto.createHash("sha1").update(texto).digest("hex").slice(0, 16);

const arquivoDoMapa = (teste) => path.join(PASTA_COBERTURA, teste.replace(/\.js$/, ".json"));

// o teste e os apoios e dados de mentira que ele usa (require("./apoio-x.js"), require("./dados-x.js")):
// mudou um, o mapa não vale
function assinaturaDoTeste(teste){

    const ler = (nome) => { try{ return fs.readFileSync(path.join(__dirname, nome), "utf8"); }catch{ return ""; } };

    const texto = ler(teste);

    const apoios = [...texto.matchAll(/require\("\.\/((?:apoio|dados)-[\w-]+\.js)"\)/g)].map(achou => achou[1]).sort();

    return hashDe([texto, ...apoios.map(ler)].join("\n"));
}


// arquivos: { "site/js/agenda/agenda-utils.js": ["dataBR", "(topo)", ...], ... }
function gravarCobertura(teste, arquivos){

    fs.mkdirSync(PASTA_COBERTURA, { recursive: true });

    fs.writeFileSync(arquivoDoMapa(teste), JSON.stringify({
        versao: VERSAO_MAPA,
        gravadoEm: Date.now(),
        assinatura: assinaturaDoTeste(teste),
        arquivos
    }));
}


// o mapa do teste de qualquer idade, ou null (não tem, de outra versão ou o teste mudou): o
// relatório de cobertura (cobertura-relatorio.js) usa
function lerMapa(teste){

    try{

        const mapa = JSON.parse(fs.readFileSync(arquivoDoMapa(teste), "utf8"));

        if(mapa.versao !== VERSAO_MAPA || mapa.assinatura !== assinaturaDoTeste(teste)) return null;

        return mapa;

    }catch{

        return null;
    }
}


// os arquivos por onde passava o mapa do teste, mesmo o que não vale mais (o teste ou o apoio mudou
// depois de gravar), ou null: o relatório de cobertura não julga esses arquivos até o teste rodar
function arquivosDoMapaVencido(teste){

    try{

        const mapa = JSON.parse(fs.readFileSync(arquivoDoMapa(teste), "utf8"));

        return mapa.arquivos && typeof mapa.arquivos === "object" ? mapa.arquivos : null;

    }catch{

        return null;
    }
}


// o mapa do teste, ou null (não tem, de outra versão, velho ou o teste mudou)
function lerCobertura(teste, agora = Date.now()){

    const mapa = lerMapa(teste);

    return mapa && agora - mapa.gravadoEm < VALIDADE_MAPA_MS ? mapa : null;
}


module.exports = { analisarScript, funcaoNaPosicao, funcaoNaLinha, gravarCobertura, lerCobertura, lerMapa, arquivosDoMapaVencido, TOPO, PASTA_COBERTURA };
