// Para `npm test -- --mudados`: escolhe os testes ligados aos arquivos que mudaram
// desde o último commit (git diff + arquivos novos). Os rápidos sempre entram (o
// rodar.js cuida disso); aqui só se decide quais dos que abrem o navegador rodam.
//
// Como liga arquivo e teste:
//   - testes/teste-x.js mudou: roda ele, inteiro.
//   - arquivo do site: vê quais páginas carregam ele (pelo <link>/<script> do .html).
//     Usado em 5 páginas ou mais (helpers.js, style.css, supabase-js...): roda tudo.
//   - para cada página: os testes que citam "<página>.html" (menos os que citam
//     5 páginas ou mais, que são gerais) e os que têm o nome da página no nome.
//   - os testes que citam o nome do arquivo mudado (ex: agenda-utils.js). Um .html ou
//     .css citado por um teste geral não conta: ele cita a lista de todas as páginas.
//   - o assunto no nome do arquivo (admin-erros.js -> teste-erros, agenda-conflitos.js
//     -> teste-conflitos), só o mais específico: propostas-copiadas.css chama o
//     teste-propostas-copiadas, não o teste-propostas.
//   - qualquer mudança no site: teste-paginas.
//   - testes/apoio-x.js (o apoio dos testes de página): os testes que usam ele, inteiros.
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

const raiz = path.resolve(__dirname, "..");
const site = path.join(raiz, "site");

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

// Devolve { todos } (o motivo de rodar tudo) ou { testes, motivos, paginas, inteiros }:
// motivos = { teste: ["por que entrou", ...] }; paginas = os .html ligados ao que mudou
// (vão em TESTE_PAGINAS); inteiros = os que rodam com todas as páginas (o próprio
// teste ou o apoio dele mudou)
function escolhaDosMudados(testes, mudados = arquivosMudados()){

    const paginas = paginasDoSite();

    const motivos = {};

    const inteiros = new Set();

    const paginasMudadas = new Set();

    const textos = Object.fromEntries(testes.map(nome => [nome, textoMinusculo(nome)]));

    // o teste que cita 5 páginas ou mais é geral (abre o site todo)
    const ehGeral = (teste) => paginasCitadas(textos[teste], paginas).length >= PAGINAS_GERAL;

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

        if(/^testes\/apoio-[^/]+\.js$/.test(caminho)){

            testes.filter(teste => textos[teste].includes(`require("./${nome}")`)).forEach(teste => {
                incluir(teste, `usa o ${caminho}`);
                inteiros.add(teste);
            });

            continue;
        }

        if(/^(testes\/|\.github\/|\.githooks\/|package(-lock)?\.json$)/.test(caminho)) return { todos: `mudou ${caminho} (ferramenta dos testes)` };

        if(!caminho.startsWith("site/")) continue;

        const noSite = caminho.slice("site/".length);

        if(noSite.startsWith("js/vendor/")) return { todos: `mudou ${caminho} (biblioteca de terceiros)` };

        // a própria página ou as páginas que carregam o arquivo
        const usadoEm =
            noSite.endsWith(".html")
                ? [nome.slice(0, -5)]
                : Object.keys(paginas).filter(pagina => paginas[pagina].html.includes(`"${noSite}"`));

        if(usadoEm.length >= PAGINAS_GERAL) return { todos: `${caminho} é usado em ${usadoEm.length} páginas` };

        usadoEm.forEach(pagina => paginasMudadas.add(paginas[pagina]?.arquivo || `${pagina}.html`));

        incluirSe(teste => teste === "teste-paginas.js", "toda mudança no site");

        // .html e .css: o teste geral cita a lista de todas as páginas, não este arquivo
        const deLista = /\.(html|css)$/.test(nome);

        incluirSe(teste => textos[teste].includes(nome) && !(deLista && ehGeral(teste)), `cita ${nome}`);

        // o assunto no nome do arquivo (admin-erros.js -> teste-erros.js): só o mais
        // específico (propostas-copiadas.css -> teste-propostas-copiadas, não teste-propostas)
        const partes = `-${nome.replace(/\.[a-z]+$/, "")}-`;

        const doAssunto = testes.filter(teste => partes.includes(`-${assuntoDoTeste(teste)}-`));

        doAssunto
            .filter(teste => !doAssunto.some(outro =>
                outro !== teste && `-${assuntoDoTeste(outro)}-`.includes(`-${assuntoDoTeste(teste)}-`)
            ))
            .forEach(teste => incluir(teste, `assunto no nome de ${nome}`));

        for(const pagina of usadoEm){

            incluirSe(teste => {

                const citadas = paginasCitadas(textos[teste], paginas);

                return (citadas.includes(pagina) && citadas.length < PAGINAS_GERAL) ||
                    teste.startsWith(`teste-${pagina}-`) ||
                    teste === `teste-${pagina}.js`;

            }, `abre ${paginas[pagina]?.arquivo || `${pagina}.html`}`);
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
function testesDosMudados(testes, mudados = arquivosMudados()){

    const escolha = escolhaDosMudados(testes, mudados);

    return escolha.todos ? null : escolha.testes;
}

module.exports = { arquivosMudados, escolhaDosMudados, testesDosMudados, abreNavegador, soMudouAVersao };
