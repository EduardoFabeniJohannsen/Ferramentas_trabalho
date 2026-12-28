// O relatório de cobertura: quais funções do topo dos scripts do site (cobertura-funcoes.js) nenhum
// teste executa. Lê os mapas que os testes gravam quando rodam inteiros e passam, fora do GitHub
// (testes/capturas/cobertura/, fora do Git): os de navegador pelo cobertura.js e os rápidos, que rodam
// o script do site no vm do Node, pelo cobertura-rapidos.js. O mapa vale enquanto o teste e o apoio
// dele não mudam, de qualquer idade. As funções sem teste de agora ficam na lista
// testes/cobertura-sem-teste.json, no Git: o teste-cobertura-sem-teste falha quando aparece função
// sem teste fora dela.
//   npm run cobertura                 quanto está coberto, por pasta, e as funções sem teste
//   npm run cobertura -- --guardar    grava a lista com as funções sem teste de agora
// Arquivo do site que mudou depois de todos os mapas que passam por ele, ou por onde passava um teste
// que mudou depois do mapa dele (pode ser esse teste que executa a função): ainda não dá para saber
// (rode os testes dele); na lista, fica o que ela já dizia dele.
const fs = require("fs");
const path = require("path");
const { analisarScript, lerMapa, arquivosDoMapaVencido, TOPO } = require("./cobertura-funcoes.js");

const RAIZ = path.resolve(__dirname, "..");

const ARQUIVO_LISTA = process.env.TESTE_COBERTURA_LISTA || path.join(__dirname, "cobertura-sem-teste.json");

const EXPLICA_LISTA = "As funções do site que nenhum teste executa (npm run cobertura -- --guardar grava; testes/cobertura-relatorio.js explica). Função nova fora desta lista sem teste: o teste-cobertura-sem-teste falha.";


// "site/js/agenda/agenda-utils.js" de cada script do site (menos js/vendor, das bibliotecas de terceiros)
function scriptsDoSite(pasta = path.join(RAIZ, "site", "js")){

    return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item => {

        const caminho = path.join(pasta, item.name);

        if(item.isDirectory()) return item.name === "vendor" ? [] : scriptsDoSite(caminho);

        return item.name.endsWith(".js") ? [path.relative(RAIZ, caminho).split(path.sep).join("/")] : [];

    }).sort();
}


const testesDaPasta = () => fs.readdirSync(__dirname).filter(nome => /^teste-.*\.js$/.test(nome)).sort();


// dá para julgar as funções do arquivo? Algum mapa que passa por ele foi gravado depois da última
// mudança dele (sem mapa que passe: todos os testes têm mapa, gravado depois dela) e nenhum teste
// que passava por ele mudou depois do mapa (vencidos: os arquivos de cada mapa que não vale mais;
// pode ser esse teste que executa a função)
function daParaSaber(arquivo, mudouEm, mapas, semMapa, vencidos){

    if(vencidos.some(arquivos => arquivos[arquivo])) return false;

    const passam = Object.values(mapas).filter(mapa => mapa.arquivos[arquivo]);

    return passam.length
        ? passam.some(mapa => mapa.gravadoEm > mudouEm)
        : !semMapa.length && Object.values(mapas).every(mapa => mapa.gravadoEm > mudouEm);
}


// cada script do site: { funcoes, testadas (Set), passam (os testes que carregam ele), sabe
// (daParaSaber) }. semMapa = os testes sem mapa que valha
function situacao({ testes = testesDaPasta(), scripts = scriptsDoSite() } = {}){

    const mapas = {};

    const semMapa = [];

    const vencidos = [];

    for(const teste of testes){

        const mapa = lerMapa(teste);

        if(mapa){ mapas[teste] = mapa; continue; }

        semMapa.push(teste);

        const arquivos = arquivosDoMapaVencido(teste);

        if(arquivos) vencidos.push(arquivos);
    }

    const arquivos = {};

    for(const arquivo of scripts){

        const caminho = path.join(RAIZ, arquivo);

        const funcoes = analisarScript(fs.readFileSync(caminho, "utf8")).funcoes.map(funcao => funcao.nome);

        const mudouEm = fs.statSync(caminho).mtimeMs;

        const passam = Object.keys(mapas).filter(teste => mapas[teste].arquivos[arquivo]);

        const testadas = new Set(passam.flatMap(teste => mapas[teste].arquivos[arquivo]).filter(nome => nome !== TOPO));

        const sabe = daParaSaber(arquivo, mudouEm, mapas, semMapa, vencidos);

        arquivos[arquivo] = { funcoes, testadas, passam, sabe };
    }

    return { arquivos, semMapa, comMapa: Object.keys(mapas) };
}


// as funções sem teste de cada script: { "site/js/x.js": ["funcao", ...] } (só os que têm)
function semTeste(arquivos){

    return Object.fromEntries(
        Object.entries(arquivos)
            .map(([arquivo, { funcoes, testadas }]) => [arquivo, funcoes.filter(nome => !testadas.has(nome)).sort()])
            .filter(([, nomes]) => nomes.length)
    );
}


// a lista do Git: { "site/js/x.js": ["funcao", ...] }
function lerLista(){

    try{

        return JSON.parse(fs.readFileSync(ARQUIVO_LISTA, "utf8")).funcoes || {};

    }catch{

        return {};
    }
}


const naLista = (lista, arquivo, nome) => (lista[arquivo] || []).includes(nome);


// o que mudou em relação à lista: novas (sem teste e fora dela), ganharam (na lista, com teste
// agora), sumiram (na lista, mas a função ou o arquivo não existe mais) e semSaber (arquivos que
// ainda não dá para julgar, daParaSaber, com função sem teste fora da lista)
function comparar(estado, lista = lerLista()){

    const novas = [];
    const ganharam = [];
    const sumiram = [];
    const semSaber = [];

    for(const [arquivo, info] of Object.entries(estado.arquivos)){

        const foraDaLista = info.funcoes.filter(nome => !info.testadas.has(nome) && !naLista(lista, arquivo, nome));

        if(!info.sabe){
            if(foraDaLista.length) semSaber.push(arquivo);
            continue;
        }

        foraDaLista.forEach(nome => novas.push(`${arquivo}: ${nome}`));

        (lista[arquivo] || []).filter(nome => info.testadas.has(nome)).forEach(nome => ganharam.push(`${arquivo}: ${nome}`));
    }

    for(const [arquivo, nomes] of Object.entries(lista)){

        const funcoes = estado.arquivos[arquivo]?.funcoes || [];

        nomes.filter(nome => !funcoes.includes(nome)).forEach(nome => sumiram.push(`${arquivo}: ${nome}`));
    }

    return { novas, ganharam, sumiram, semSaber };
}


// a lista nova: dos arquivos que dá para saber, as funções sem teste de agora; dos outros, o que a
// lista já dizia (das funções que ainda existem)
function listaNova(estado, lista = lerLista()){

    const funcoes = {};

    for(const [arquivo, info] of Object.entries(estado.arquivos)){

        const nomes = info.sabe
            ? info.funcoes.filter(nome => !info.testadas.has(nome))
            : (lista[arquivo] || []).filter(nome => info.funcoes.includes(nome));

        if(nomes.length) funcoes[arquivo] = [...new Set(nomes)].sort();
    }

    return { explica: EXPLICA_LISTA, funcoes };
}


function gravarLista(conteudo){

    fs.writeFileSync(ARQUIVO_LISTA, JSON.stringify(conteudo, null, 2) + "\n");
}


// ---------- npm run cobertura ----------

function mostrarRelatorio(){

    const estado = situacao();

    if(!estado.comMapa.length){
        console.log("Nenhum teste tem mapa de cobertura ainda: rode `npm test` (fora do GitHub, cada teste grava o dele).");
        return;
    }

    const arquivos = Object.entries(estado.arquivos);

    const pastas = {};

    for(const [arquivo, info] of arquivos){

        const pasta = path.posix.dirname(arquivo).replace(/^site\/js\/?/, "") || "(js)";

        const soma = pastas[pasta] = pastas[pasta] || { funcoes: 0, testadas: 0 };

        soma.funcoes += info.funcoes.length;

        soma.testadas += info.funcoes.filter(nome => info.testadas.has(nome)).length;
    }

    const total = Object.values(pastas).reduce((soma, p) => ({ funcoes: soma.funcoes + p.funcoes, testadas: soma.testadas + p.testadas }), { funcoes: 0, testadas: 0 });

    const porcento = (p) => `${Math.round(100 * p.testadas / (p.funcoes || 1))}%`;

    console.log(`Cobertura: ${total.testadas} de ${total.funcoes} funções do site têm teste (${porcento(total)}), pelos mapas de ${estado.comMapa.length} testes.`);

    if(estado.semMapa.length) console.log(`Sem mapa (rode eles inteiros): ${estado.semMapa.join(", ")}.`);

    console.log("");

    Object.entries(pastas).sort(([a], [b]) => a.localeCompare(b)).forEach(([pasta, p]) => {
        console.log(`  ${pasta.padEnd(28)} ${String(p.testadas).padStart(4)} de ${String(p.funcoes).padEnd(4)} ${porcento(p)}`);
    });

    const sem = semTeste(estado.arquivos);

    console.log(`\nSem teste (${Object.values(sem).flat().length}):`);

    Object.entries(sem).forEach(([arquivo, nomes]) => console.log(`  ${arquivo}: ${nomes.join(", ")}`));

    const { novas, ganharam, sumiram, semSaber } = comparar(estado);

    if(novas.length) console.log(`\nSem teste e fora da lista (${novas.length}): ${novas.join("; ")}`);

    if(ganharam.length) console.log(`\nGanharam teste (saem da lista com --guardar): ${ganharam.join("; ")}`);

    if(sumiram.length) console.log(`\nNa lista, mas não existem mais (saem com --guardar): ${sumiram.join("; ")}`);

    if(semSaber.length) console.log(`\nAinda não dá para saber (o arquivo, ou um teste que passa por ele, mudou depois do mapa: rode os testes deles): ${semSaber.join(", ")}`);
}


if(require.main === module){

    if(process.argv.includes("--guardar")){

        const estado = situacao();

        const conteudo = listaNova(estado);

        gravarLista(conteudo);

        const { semSaber } = comparar(estado);

        console.log(`Lista gravada (${path.relative(RAIZ, ARQUIVO_LISTA)}): ${Object.values(conteudo.funcoes).flat().length} funções sem teste.`);

        if(semSaber.length) console.log(`Ficou o que ela dizia de ${semSaber.length} arquivo(s) que ainda não dá para saber (o arquivo, ou um teste que passa por ele, mudou depois do mapa): ${semSaber.join(", ")}.`);

    }else{

        mostrarRelatorio();
    }
}


module.exports = { scriptsDoSite, situacao, daParaSaber, semTeste, lerLista, comparar, listaNova, ARQUIVO_LISTA };
