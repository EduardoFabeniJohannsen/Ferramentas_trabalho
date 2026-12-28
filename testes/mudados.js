// Para `npm test -- --mudados`: escolhe os testes ligados aos arquivos que mudaram
// desde o último commit (git diff + arquivos novos). Os rápidos sempre entram (o
// rodar.js cuida disso); aqui só se decide quais dos que abrem o navegador rodam.
//
// Script do site (.js) com mapa de cobertura (cobertura.js grava, a cada vez que o teste
// roda inteiro e passa, as funções do site que ele executou): o git diff diz quais
// funções do topo mudaram (linha só de comentário ou em branco não conta) e roda só os
// testes que executam alguma delas. Mudou código fora das funções (constante, ouvinte,
// IIFE): todo teste que carrega o arquivo. Teste sem mapa válido (nunca rodou, o teste
// ou o apoio mudou, mapa com mais de 14 dias), arquivo que nenhum mapa conhece (novo,
// sw.js), CSS e HTML: as regras de página abaixo. Arquivo de 5 páginas ou mais só roda
// tudo se mudou fora das funções (ou se nenhum mapa conhece ele).
//
// As regras de página (como liga arquivo e teste sem a cobertura):
//   - testes/teste-x.js mudou: roda ele, inteiro.
//   - arquivo do site: vê quais páginas carregam ele (pelo <link>/<script> do .html).
//     Usado em 5 páginas ou mais (helpers.js, style.css, supabase-js...): roda tudo.
//   - para cada página: os testes que citam "<página>.html" (menos os gerais: os que
//     citam 5 páginas ou mais e os que abrem as do cadastro, PAGINAS_COLABORADOR do
//     apoio-paginas.js) e os que têm o nome da página no nome.
//   - os testes que citam o nome do arquivo mudado (ex: agenda-utils.js). Um .html ou
//     .css citado por um teste geral não conta: ele cita a lista de todas as páginas.
//   - o assunto no nome do arquivo (admin-erros.js -> teste-erros, agenda-conflitos.js
//     -> teste-conflitos), só o mais específico: propostas-copiadas.css chama o
//     teste-propostas-copiadas, não o teste-propostas.
//   - qualquer mudança no site: teste-paginas.
//   - testes/apoio-x.js (o apoio dos testes de página) ou testes/dados-x.js (os dados de
//     mentira de um assunto, sem navegador, usados pelo teste rápido e pelo de página):
//     os testes que usam ele (require), inteiros.
//   - os tempos de referência e a lista das funções sem teste (DADOS_DOS_RAPIDOS): nenhum
//     de navegador (só os rápidos leem, e eles sempre rodam).
//   - outro arquivo de testes/, package.json, .github/ ou .githooks/: roda tudo.
//   - helpers.js com só a VERSAO_SISTEMA mudada não conta (toda entrega sobe a
//     versão; sem isso, toda entrega rodaria tudo).
//
// As páginas ligadas ao que mudou vão para os testes em TESTE_PAGINAS (rodar.js): os
// que abrem várias páginas (teste-paginas, teste-erros, teste-armazenamento) abrem só
// elas (paginasDoTeste, no apoio-paginas.js). O teste que mudou, ou cujo apoio mudou,
// roda inteiro. `npm test -- --mudados --explicar` mostra por que cada um entrou.
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { analisarScript, funcaoNaLinha, lerCobertura, TOPO } = require("./cobertura-funcoes.js");

const raiz = path.resolve(__dirname, "..");
const site = path.join(raiz, "site");

// os arquivos de testes/ que só os rápidos leem: a divisão das partes (teste-partes) e a lista das
// funções sem teste (teste-cobertura-sem-teste)
const DADOS_DOS_RAPIDOS = ["testes/tempos-referencia.json", "testes/cobertura-sem-teste.json"];

// a partir de quantas páginas um arquivo (ou um teste) conta como geral
const PAGINAS_GERAL = 5;

const git = (...args) =>
    // stderr ignorado: o git avisa de fim de linha (CRLF) e isso só polui a saída
    execFileSync("git", args, { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
        .split(/\r?\n/)
        .filter(Boolean);

const ARQUIVO_VERSAO = "site/js/helpers.js";

// linhas de um `git diff -U0`: só a linha da VERSAO_SISTEMA trocou
const soMudouAVersao = (linhasDiff) => {
    const mudadas = linhasDiff.filter(linha => /^[+-]/.test(linha) && !/^(\+\+\+|---)/.test(linha));
    return mudadas.length > 0 && mudadas.every(linha => /^[+-]const VERSAO_SISTEMA = "[\d.]+";\s*$/.test(linha));
};

const arquivosMudados = () => [
    ...new Set([
        ...git("diff", "--name-only", "HEAD"),
        ...git("ls-files", "--others", "--exclude-standard")
    ])
].filter(arquivo => arquivo !== ARQUIVO_VERSAO || !soMudouAVersao(git("diff", "-U0", "HEAD", "--", ARQUIVO_VERSAO)));

// { agenda: { arquivo: "agenda.html", html: "<html da agenda.html>" }, ... } com a
// chave em minúsculas (o arquivo fica como está: "WEG.html")
const paginasDoSite = () =>
    Object.fromEntries(
        fs.readdirSync(site)
            .filter(nome => nome.endsWith(".html"))
            .map(nome => [nome.slice(0, -5).toLowerCase(), { arquivo: nome, html: fs.readFileSync(path.join(site, nome), "utf8") }])
    );

// o link do menu (a[href="admin.html"]) não é página que o teste abre: sai do texto
const textoMinusculo = (nome) =>
    fs.readFileSync(path.join(__dirname, nome), "utf8")
        .toLowerCase()
        .replace(/href=\\?["'][a-z0-9-]+\.html/g, "href=");

// teste que abre o navegador: usa o Chrome direto ou pelo apoio (apoio-agenda.js).
// O rodar.js usa para separar os rápidos.
const abreNavegador = (nome) =>
    /chromium|require\("\.\/apoio-/.test(fs.readFileSync(path.join(__dirname, nome), "utf8"));

// páginas citadas por um teste ("agenda.html", "WEG.html"...)
const paginasCitadas = (texto, paginas) =>
    Object.keys(paginas).filter(pagina => texto.includes(`${pagina}.html`));

// "teste-propostas-copiadas.js" -> "propostas-copiadas"
const assuntoDoTeste = (teste) => teste.slice("teste-".length, -3);


// ======================================
// O QUE MUDOU DENTRO DE UM SCRIPT
// ======================================

// linhas de um `git diff -U0` -> { novas: [linhas no arquivo de agora], velhas: [no commit] }
function linhasDoDiff(linhasDiff){

    const novas = [];

    const velhas = [];

    for(const linha of linhasDiff){

        const achou = linha.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);

        if(!achou) continue;

        const [, inicioVelho, quantasVelhas = "1", inicioNovo, quantasNovas = "1"] = achou;

        for(let i = 0; i < Number(quantasVelhas); i++) velhas.push(Number(inicioVelho) + i);

        for(let i = 0; i < Number(quantasNovas); i++) novas.push(Number(inicioNovo) + i);
    }

    return { novas, velhas };
}


// { nomes: Set(funções do topo mudadas), topo: mudou código solto }. Linha só de
// comentário ou em branco não conta; a apagada é procurada no texto do commit
function funcoesMudadasNoTexto(agora, antes, linhasDiff){

    const { novas, velhas } = linhasDoDiff(linhasDiff);

    const nomes = new Set();

    let topo = false;

    const olhar = (texto, linhas) => {

        const { funcoes, linhasComCodigo } = analisarScript(texto);

        linhas.filter(linha => linhasComCodigo.has(linha)).forEach(linha => {

            const nome = funcaoNaLinha(funcoes, linha);

            if(nome === TOPO) topo = true;

            else nomes.add(nome);
        });
    };

    olhar(agora, novas);

    olhar(antes, velhas);

    return { nomes, topo };
}


// o mesmo, lendo o arquivo e o git; null para arquivo novo ou apagado (sem comparar)
function funcoesMudadas(caminho){

    const local = path.join(raiz, caminho);

    if(!fs.existsSync(local)) return null;

    let antes;

    try{
        antes = execFileSync("git", ["show", `HEAD:${caminho}`], { cwd: raiz, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    }catch{
        return null;
    }

    return funcoesMudadasNoTexto(fs.readFileSync(local, "utf8"), antes, git("diff", "-U0", "HEAD", "--", caminho));
}


// "a(), b() e c()" (até 3, e quantas mais)
const listaFuncoes = (nomes) =>
    nomes.slice(0, 3).map(nome => `${nome}()`).join(", ") + (nomes.length > 3 ? ` e mais ${nomes.length - 3}` : "");

// Devolve { todos } (o motivo de rodar tudo) ou { testes, motivos, paginas, inteiros }:
// motivos = { teste: ["por que entrou", ...] }; paginas = os .html ligados ao que mudou
// (vão em TESTE_PAGINAS); inteiros = os que rodam com todas as páginas (o próprio
// teste ou o apoio dele mudou).
// opcoes (para o teste-mudados): coberturas = { teste: mapa ou null } (padrão: os mapas
// gravados) e funcoesMudadas(caminho) (padrão: pelo git diff)
function escolhaDosMudados(testes, mudados = arquivosMudados(), opcoes = {}){

    const coberturas = opcoes.coberturas || Object.fromEntries(testes.map(teste => [teste, lerCobertura(teste)]));

    const mudancasDe = opcoes.funcoesMudadas || funcoesMudadas;

    const paginas = paginasDoSite();

    const motivos = {};

    const inteiros = new Set();

    const paginasMudadas = new Set();

    const textos = Object.fromEntries(testes.map(nome => [nome, textoMinusculo(nome)]));

    // o teste que cita 5 páginas ou mais, ou que abre as do cadastro (PAGINAS_COLABORADOR, do
    // apoio-paginas.js), é geral (abre o site todo)
    const ehGeral = (teste) =>
        paginasCitadas(textos[teste], paginas).length >= PAGINAS_GERAL || textos[teste].includes("paginas_colaborador");

    const incluir = (teste, motivo) => {
        (motivos[teste] = motivos[teste] || []).includes(motivo) || motivos[teste].push(motivo);
    };

    const incluirSe = (filtro, motivo) => testes.filter(filtro).forEach(teste => incluir(teste, motivo));

    for(const arquivo of mudados){

        const caminho = arquivo.replace(/\\/g, "/");

        const nome = path.posix.basename(caminho).toLowerCase();

        if(/^testes\/teste-[^/]+\.js$/.test(caminho)){

            if(testes.includes(nome)){
                incluir(nome, "o próprio teste mudou");
                inteiros.add(nome);
            }

            continue;
        }

        if(/^testes\/(apoio|dados)-[^/]+\.js$/.test(caminho)){

            testes.filter(teste => textos[teste].includes(`require("./${nome}")`)).forEach(teste => {
                incluir(teste, `usa o ${caminho}`);
                inteiros.add(teste);
            });

            continue;
        }

        // só os rápidos leem (o teste-partes e o teste-cobertura-sem-teste), e eles sempre rodam
        if(DADOS_DOS_RAPIDOS.includes(caminho)) continue;

        if(/^(testes\/|\.github\/|\.githooks\/|package(-lock)?\.json$)/.test(caminho)) return { todos: `mudou ${caminho} (ferramenta dos testes)` };

        if(!caminho.startsWith("site/")) continue;

        const noSite = caminho.slice("site/".length);

        if(noSite.startsWith("js/vendor/")) return { todos: `mudou ${caminho} (biblioteca de terceiros)` };

        // a própria página ou as páginas que carregam o arquivo
        const usadoEm =
            noSite.endsWith(".html")
                ? [nome.slice(0, -5)]
                : Object.keys(paginas).filter(pagina => paginas[pagina].html.includes(`"${noSite}"`));

        // script que algum mapa conhece: vale a cobertura (só quem executa o que mudou)
        // (o git só é consultado se algum mapa conhece o arquivo)
        const conhecido = nome.endsWith(".js") && testes.some(teste => coberturas[teste]?.arquivos[caminho]);

        const mudancas = conhecido ? mudancasDe(caminho) : null;

        const comMapa = !!mudancas;

        // teste geral (abre o site todo: versão, erros, armazenamento, acessos) e arquivo de
        // poucas páginas: ele só passa pela página ao abrir, e "a página abre" é do
        // teste-paginas. Segue as regras de página (entra se citar o arquivo)
        const geralDeOutroAssunto = (teste) => usadoEm.length < PAGINAS_GERAL && ehGeral(teste);

        const peloMapa = (teste) => comMapa && !!coberturas[teste] && !geralDeOutroAssunto(teste);

        if(usadoEm.length >= PAGINAS_GERAL && (!comMapa || mudancas.topo)){

            return { todos: `${caminho} é usado em ${usadoEm.length} páginas${comMapa ? " e mudou fora das funções" : ""}` };
        }

        usadoEm.forEach(pagina => paginasMudadas.add(paginas[pagina]?.arquivo || `${pagina}.html`));

        incluirSe(teste => teste === "teste-paginas.js", "toda mudança no site");

        // ---------- pela cobertura (teste com mapa) ----------
        if(comMapa){

            for(const teste of testes.filter(peloMapa)){

                const usadas = coberturas[teste].arquivos[caminho];

                if(!usadas){

                    // não executa nada dele, mas lê o arquivo (ex: o teste-paginas confere o texto)
                    if(textos[teste].includes(nome)) incluir(teste, `cita ${nome}`);

                    continue;
                }

                if(mudancas.topo){

                    incluir(teste, `carrega ${nome} (mudou fora das funções)`);

                    continue;
                }

                const executa = usadas.filter(funcao => mudancas.nomes.has(funcao));

                if(executa.length) incluir(teste, `executa ${listaFuncoes(executa)} de ${nome}`);
            }

            // arquivo de muitas páginas: quem não tem mapa roda (abre o site todo)
            if(usadoEm.length >= PAGINAS_GERAL){

                incluirSe(teste => !coberturas[teste], `sem mapa de cobertura (${nome} é usado em ${usadoEm.length} páginas)`);

                continue;
            }
        }

        // ---------- regras de página (sem mapa, CSS e HTML) ----------
        const semMapa = (teste) => !peloMapa(teste);

        const marca = comMapa ? " (sem mapa de cobertura)" : "";

        // .html e .css: o teste geral cita a lista de todas as páginas, não este arquivo
        const deLista = /\.(html|css)$/.test(nome);

        incluirSe(teste => semMapa(teste) && textos[teste].includes(nome) && !(deLista && ehGeral(teste)), `cita ${nome}${marca}`);

        // o assunto no nome do arquivo (admin-erros.js -> teste-erros.js): só o mais
        // específico (propostas-copiadas.css -> teste-propostas-copiadas, não teste-propostas)
        const partes = `-${nome.replace(/\.[a-z]+$/, "")}-`;

        const doAssunto = testes.filter(teste => partes.includes(`-${assuntoDoTeste(teste)}-`));

        doAssunto
            .filter(teste => semMapa(teste) && !doAssunto.some(outro =>
                outro !== teste && `-${assuntoDoTeste(outro)}-`.includes(`-${assuntoDoTeste(teste)}-`)
            ))
            .forEach(teste => incluir(teste, `assunto no nome de ${nome}${marca}`));

        for(const pagina of usadoEm){

            incluirSe(teste => {

                if(!semMapa(teste)) return false;

                return (paginasCitadas(textos[teste], paginas).includes(pagina) && !ehGeral(teste)) ||
                    teste.startsWith(`teste-${pagina}-`) ||
                    teste === `teste-${pagina}.js`;

            }, `abre ${paginas[pagina]?.arquivo || `${pagina}.html`}${marca}`);
        }
    }

    return {
        todos: null,
        testes: Object.keys(motivos).sort(),
        motivos,
        paginas: [...paginasMudadas].sort(),
        inteiros: [...inteiros].sort()
    };
}


// null para "rode tudo" ou a lista de testes escolhidos
function testesDosMudados(testes, mudados = arquivosMudados(), opcoes = {}){

    const escolha = escolhaDosMudados(testes, mudados, opcoes);

    return escolha.todos ? null : escolha.testes;
}

module.exports = { arquivosMudados, escolhaDosMudados, testesDosMudados, abreNavegador, soMudouAVersao, funcoesMudadasNoTexto, linhasDoDiff };
