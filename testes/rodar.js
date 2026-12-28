// Roda os testes, vários ao mesmo tempo, e mostra só o resumo e o que falhou.
//   npm test                 todos
//   npm test -- leads        só os que têm "leads" no nome
//   npm test -- --rapidos    só os que não abrem o navegador (o pre-commit usa)
//   npm test -- --mudados    os rápidos e os ligados aos arquivos que mudaram desde
//                            o último commit (ver mudados.js); os que abrem várias
//                            páginas abrem só as ligadas ao que mudou (TESTE_PAGINAS)
//   npm test -- --mudados --explicar   e por que cada teste entrou
// Cada teste roda com o gravador da cobertura carregado antes (o cobertura.js nos de
// navegador, o cobertura-rapidos.js nos rápidos): grava o mapa das funções do site que ele
// executou, que o --mudados e o relatório de cobertura usam; no GitHub, sem ele. Os de
// POR_ULTIMO (o teste-cobertura-sem-teste, que lê os mapas) rodam depois de todos.
//   npm test -- --juntos=1   um de cada vez (padrão: até JUNTOS_PADRAO ao mesmo tempo)
//   npm test -- --tentativas=1   sem tentar de novo (padrão: TENTATIVAS_PADRAO)
//   npm test -- --parte=2/4  só a 2ª de 4 partes, divididas pelo tempo (partes.js): o GitHub
//                            roda as 4 ao mesmo tempo, cada uma num computador (testes.yml)
//   npm run tempos           a divisão das partes passa a usar os tempos da última rodada daqui
// O teste que falha roda de novo no fim, sozinho, até completar as tentativas: passou numa
// delas = instável (aviso amarelo no GitHub, a rodada fica verde; vale arrumar o teste com
// calma); falhou em todas = falha de verdade (o X vermelho e o e-mail do GitHub). Com mais de
// LIMITE_TENTAR_DE_NOVO falhas na mesma rodada é defeito de verdade: não repete.
// Cada teste abre o próprio Chrome e o próprio servidor simulado (porta livre),
// então rodar junto não mistura os dados. Os mais demorados começam primeiro,
// pelo tempo da última rodada (capturas/tempos.json, fora do Git; sem ele, como no
// GitHub, pelos tempos de referência do partes.js).
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { escolhaDosMudados, abreNavegador } = require("./mudados.js");
const { lerReferencia, lerParte, dividirEmPartes, guardarReferencia } = require("./partes.js");

const LIMITE_MS = 5 * 60 * 1000;

const TENTATIVAS_PADRAO = 3;

const LIMITE_TENTAR_DE_NOVO = 5;

// rodam depois de todos os outros: leem os mapas de cobertura que eles gravam no fim
const POR_ULTIMO = ["teste-cobertura-sem-teste.js"];

// o computador do GitHub tem 4 processadores; mais que isso, um Chrome atrasa o outro
const JUNTOS_PADRAO = Math.max(1, Math.min(4, os.cpus().length - 1));

const argumentos = process.argv.slice(2);

const rapidos = argumentos.includes("--rapidos");

const mudados = argumentos.includes("--mudados");

const explicar = argumentos.includes("--explicar");

// teste -> as páginas que ele abre (TESTE_PAGINAS); sem o teste aqui: todas
const paginasPorTeste = new Map();

const juntos =
    Number((argumentos.find(arg => arg.startsWith("--juntos=")) || "").split("=")[1]) || JUNTOS_PADRAO;

const tentativas =
    Number((argumentos.find(arg => arg.startsWith("--tentativas=")) || "").split("=")[1]) || TENTATIVAS_PADRAO;

const filtro = argumentos.find(arg => !arg.startsWith("--")) || "";

const textoParte = (argumentos.find(arg => arg.startsWith("--parte=")) || "").split("=")[1];

const parte = textoParte === undefined ? null : lerParte(textoParte);

if(textoParte !== undefined && !parte){
    console.log(`--parte=${textoParte} não vale: use, por exemplo, --parte=2/4 (a 2ª de 4 partes).`);
    process.exit(1);
}

if(argumentos.includes("--guardar-referencia")){
    console.log(`Tempos de referência das partes: ${guardarReferencia()} testes, da última rodada (testes/tempos-referencia.json).`);
    process.exit(0);
}

const ARQUIVO_TEMPOS = path.join(__dirname, "capturas", "tempos.json");

const lerTempos = () => {
    try{ return JSON.parse(fs.readFileSync(ARQUIVO_TEMPOS, "utf8")); }
    catch{ return {}; }
};

const guardarTempos = (resultados) => {
    try{
        const tempos = { ...lerTempos() };
        resultados.forEach(r => { tempos[r.nome] = r.segundos; });
        fs.mkdirSync(path.dirname(ARQUIVO_TEMPOS), { recursive: true });
        fs.writeFileSync(ARQUIVO_TEMPOS, JSON.stringify(tempos, null, 2));
    }catch{
        // sem os tempos, só a ordem da próxima rodada fica pior
    }
};

const escolherTestes = () => {

    let testes =
        fs.readdirSync(__dirname)
            .filter(nome => /^teste-.*\.js$/.test(nome) && nome.includes(filtro))
            .sort();

    if(rapidos) testes = testes.filter(nome => !abreNavegador(nome));

    if(mudados && !rapidos){

        const escolha = escolhaDosMudados(testes.filter(abreNavegador));

        if(escolha.todos){

            console.log(`Rodando todos: ${escolha.todos}.\n`);

        }else{

            const ligados = escolha.testes;

            console.log(
                ligados.length
                    ? `Ligados ao que mudou: ${ligados.join(", ")} (e os rápidos).`
                    : "Nenhum teste de navegador ligado ao que mudou: só os rápidos."
            );

            if(ligados.length) console.log(`Páginas que mudaram: ${escolha.paginas.join(", ") || "nenhuma"}.`);

            if(explicar) ligados.forEach(nome => console.log(`  ${nome}: ${escolha.motivos[nome].join("; ")}${escolha.inteiros.includes(nome) ? " (inteiro)" : ""}`));

            console.log("");

            ligados
                .filter(nome => !escolha.inteiros.includes(nome))
                .forEach(nome => paginasPorTeste.set(nome, escolha.paginas.join(",")));

            testes = testes.filter(nome => !abreNavegador(nome) || ligados.includes(nome));
        }
    }

    if(parte){

        testes = dividirEmPartes(testes, parte.total)[parte.numero - 1];

        console.log(`Parte ${parte.numero} de ${parte.total}: ${testes.length} arquivos.\n`);
    }

    // os mais demorados primeiro (sem tempo daqui, o de referência; sem nenhum: no começo, por garantia)
    const tempos = { ...lerReferencia(), ...lerTempos() };

    return testes.sort((a, b) => (tempos[b] ?? Infinity) - (tempos[a] ?? Infinity) || a.localeCompare(b));
};

// no GitHub, a falha (error) e o teste instável (warning) aparecem na página da rodada, sem
// precisar abrir o registro
const anotarNoGitHub = (nome, linhas, nivel = "error") => {

    if(!process.env.GITHUB_ACTIONS) return;

    const texto = linhas.map(linha => linha.replace(/%/g, "%25")).join("%0A");

    console.log(`::${nivel} title=${nome}::${texto}`);
};

// as linhas FALHA; sem elas, o teste quebrou no meio: o erro (do "Error:" ou do "Timeout ...
// exceeded" em diante) ou, sem ele, o fim da saída
const motivosDaFalha = (r) => {

    const falhas = r.linhas.filter(linha => linha.startsWith("FALHA"));

    if(falhas.length) return falhas;

    const texto = r.linhas.filter(linha => linha.trim());

    const erro = texto.findIndex(linha => /^\s*\w*Error[:\s]|Timeout \d+ms exceeded/.test(linha));

    return ["O teste parou antes do fim:", ...(erro >= 0 ? texto.slice(erro, erro + 6) : texto.slice(-8))];
};

const rodar = (nome) => new Promise(resolver => {

    const inicio = Date.now();

    // só as páginas ligadas ao que mudou (paginasDoTeste, no apoio-paginas.js)
    const env = { ...process.env, TESTE_NOME: nome };
    delete env.TESTE_PAGINAS;
    if(paginasPorTeste.has(nome)) env.TESTE_PAGINAS = paginasPorTeste.get(nome);

    // cada teste grava o mapa das funções do site que executou: o de navegador pelo cobertura.js,
    // o rápido (o script do site no vm do Node) pelo cobertura-rapidos.js. No GitHub não (o mapa
    // se perde no fim da rodada e a cobertura deixa tudo ~13% mais lento)
    const gravador = abreNavegador(nome) ? "cobertura.js" : "cobertura-rapidos.js";
    const antes = process.env.GITHUB_ACTIONS ? [] : ["--require", path.join(__dirname, gravador)];

    const processo = spawn(process.execPath, [...antes, path.join(__dirname, nome)], { env });

    let saida = "";
    processo.stdout.on("data", parte => { saida += parte; });
    processo.stderr.on("data", parte => { saida += parte; });

    const limite = setTimeout(() => {
        saida += `\nFALHA passou de ${LIMITE_MS / 60000} minutos`;
        processo.kill();
    }, LIMITE_MS);

    processo.on("close", codigo => {
        clearTimeout(limite);
        const linhas = saida.split(/\r?\n/);
        resolver({
            nome,
            // abriu só parte das páginas (paginasDoTeste): o tempo não é o de verdade
            parcial: linhas.some(linha => linha.startsWith("(só as páginas ligadas ao que mudou")),
            passou: codigo === 0 && !linhas.some(linha => linha.startsWith("FALHA")),
            verificacoes: linhas.filter(linha => linha.startsWith("ok ")).length,
            segundos: Math.round((Date.now() - inicio) / 1000),
            tentativas: 1,
            linhas
        });
    });
});

// r.tentativas: quantas vezes rodou; r.antes: os motivos da 1ª falha (o instável)
const mostrar = (r) => {

    const vezes = r.tentativas > 1 ? `, ${r.tentativas}ª tentativa` : "";

    console.log(`${r.passou ? "ok   " : "FALHA"} ${r.nome} (${r.verificacoes} verificações, ${r.segundos}s${vezes})`);

    if(r.passou && r.antes){

        console.log("      instável: na 1ª tentativa falhou com");

        r.antes.forEach(linha => console.log("        " + linha));

        anotarNoGitHub(`${r.nome} (instável: passou na ${r.tentativas}ª tentativa)`, r.antes, "warning");
    }

    if(r.passou) return;

    const motivos = motivosDaFalha(r);

    motivos.forEach(linha => console.log("      " + linha));

    anotarNoGitHub(r.tentativas > 1 ? `${r.nome} (falhou nas ${r.tentativas} tentativas)` : r.nome, motivos);
};


// os que falharam rodam de novo, um de cada vez (sem outro Chrome atrasando), até passar ou
// completar as tentativas
async function tentarDeNovo(resultados){

    const falharam = resultados.filter(r => !r.passou);

    if(!falharam.length || tentativas < 2) return resultados;

    if(falharam.length > LIMITE_TENTAR_DE_NOVO){

        console.log(`\n${falharam.length} falharam juntos: é defeito de verdade, não tenta de novo.`);

        return resultados;
    }

    console.log(`\nTentando de novo, um de cada vez: ${falharam.map(r => r.nome).join(", ")}.`);

    const finais = new Map();

    for(const primeira of falharam){

        let r = primeira;

        for(let vez = 2; vez <= tentativas && !r.passou; vez++){

            r = { ...(await rodar(primeira.nome)), tentativas: vez };
        }

        if(r.passou) r.antes = motivosDaFalha(primeira);

        finais.set(primeira.nome, r);
    }

    return resultados.map(r => finais.get(r.nome) || r);
}

(async () => {

    const testes = escolherTestes();

    if(!testes.length){
        console.log(`Nenhum teste com "${filtro}" no nome.`);
        process.exit(1);
    }

    const inicio = Date.now();

    const primeiros = [];

    // os que leem o que os outros gravam (os mapas de cobertura) rodam depois de todos
    const fila = testes.filter(nome => !POR_ULTIMO.includes(nome));

    const ultimos = testes.filter(nome => POR_ULTIMO.includes(nome));

    // cada "trabalhador" pega o próximo da fila quando o dele termina. A falha só é mostrada
    // (e anotada no GitHub) depois das outras tentativas
    const trabalhador = async () => {
        while(fila.length){
            const r = await rodar(fila.shift());
            primeiros.push(r);
            if(r.passou || tentativas < 2) mostrar(r);
            else console.log(`...   ${r.nome} falhou (${r.segundos}s): tenta de novo no fim`);
        }
    };

    await Promise.all(Array.from({ length: Math.min(juntos, fila.length) }, trabalhador));

    fila.push(...ultimos);

    await trabalhador();

    // só de quem rodou inteiro: com só algumas páginas o tempo não é o de verdade
    guardarTempos(primeiros.filter(r => !r.parcial));

    const resultados = await tentarDeNovo(primeiros);

    if(tentativas > 1) resultados.filter((r, i) => !primeiros[i].passou).forEach(mostrar);

    const instaveis = resultados.filter(r => r.passou && r.antes).length;

    const reprovados = resultados.filter(r => !r.passou).length;
    const total = resultados.reduce((soma, r) => soma + r.verificacoes, 0);
    const segundos = Math.round((Date.now() - inicio) / 1000);
    const duracao = segundos >= 60 ? `${Math.floor(segundos / 60)} min ${segundos % 60} s` : `${segundos} s`;

    const comInstaveis = instaveis ? ` ${instaveis} instável(is): passou(aram) só tentando de novo.` : "";

    const daParte = parte ? ` (parte ${parte.numero} de ${parte.total})` : "";

    console.log(
        reprovados
            ? `\n${reprovados} de ${resultados.length} arquivos com falha${daParte} (${duracao}).${comInstaveis}`
            : `\nTudo certo${daParte}: ${resultados.length} arquivos, ${total} verificações em ${duracao}.${comInstaveis}`
    );

    process.exit(reprovados ? 1 : 0);

})();
