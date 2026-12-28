// O relatório de cobertura, sem navegador: o cobertura-rapidos.js (o mapa do teste rápido, que roda o
// script do site no vm do Node) num site e num teste de mentira, numa pasta temporária: grava as
// funções que rodaram, deixa de fora a que não rodou, o script de js/vendor e a expressão do teste, e
// não grava quando o teste falha. E as contas do cobertura-relatorio.js: as funções sem teste, o que
// mudou em relação à lista (a nova, a que ganhou teste, a que sumiu, o arquivo que ainda não dá para
// saber), a lista nova do --guardar e quando dá para julgar um arquivo (o que mudou depois do mapa e
// o de um teste que mudou depois do dele ficam para depois). A lista de verdade fica no
// teste-cobertura-sem-teste.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { semTeste, comparar, listaNova, daParaSaber } = require("./cobertura-relatorio.js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- o mapa do teste rápido (cobertura-rapidos.js) ----------

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "cobertura-rapidos-"));
const site = path.join(pasta, "js");
const mapas = path.join(pasta, "mapas");
fs.mkdirSync(path.join(site, "vendor"), { recursive: true });

fs.writeFileSync(path.join(site, "x.js"), [
    "function usada(){ return interna(); }",
    "function interna(){ return 1; }",
    "function parada(){ return 2; }"
].join("\n"));
fs.writeFileSync(path.join(site, "vendor", "biblioteca.js"), "function daBiblioteca(){ return 3; }\ndaBiblioteca();");

// o teste de mentira: roda o script do site e uma expressão no vm, como os rápidos de verdade
const teste = path.join(pasta, "teste-de-mentira.js");
fs.writeFileSync(teste, [
    'const fs = require("fs");',
    'const vm = require("vm");',
    'const path = require("path");',
    "const ctx = vm.createContext({});",
    'vm.runInContext(fs.readFileSync(path.join(process.env.TESTE_COBERTURA_SITE, "x.js"), "utf8"), ctx);',
    'vm.runInContext(fs.readFileSync(path.join(process.env.TESTE_COBERTURA_SITE, "vendor", "biblioteca.js"), "utf8"), ctx);',
    'vm.runInContext("usada() + 1", ctx);',
    'console.log("ok   rodou");',
    "process.exitCode = Number(process.env.SAIDA || 0);"
].join("\n"));

const rodar = (nome, saida) => {
    try{
        execFileSync(process.execPath, ["--require", path.join(__dirname, "cobertura-rapidos.js"), teste], {
            env: { ...process.env, TESTE_NOME: nome, TESTE_COBERTURA_PASTA: mapas, TESTE_COBERTURA_SITE: site, SAIDA: String(saida) },
            stdio: "pipe"
        });
    }catch{
        // saiu com 1: o teste de mentira falhou de propósito
    }
    try{ return JSON.parse(fs.readFileSync(path.join(mapas, nome.replace(/\.js$/, ".json")), "utf8")); }catch{ return null; }
};

const passou = rodar("teste-passou.js", 0);
confere("teste rápido que passou grava o mapa", !!passou && typeof passou.assinatura === "string" && passou.versao >= 1, passou && Object.keys(passou));
confere("as funções do site que rodaram (e a chamada por elas); a que não rodou fica de fora",
    !!passou && igual(passou.arquivos["site/js/x.js"], ["(topo)", "interna", "usada"]), passou && passou.arquivos);
confere("o script de js/vendor e a expressão do teste não entram", !!passou && igual(Object.keys(passou.arquivos), ["site/js/x.js"]), passou && Object.keys(passou.arquivos));
confere("teste que falhou não grava", rodar("teste-falhou.js", 1) === null);

fs.rmSync(pasta, { recursive: true, force: true });

// ---------- as contas do relatório (cobertura-relatorio.js) ----------

const estado = {
    arquivos: {
        // a.js: f tem teste; g está na lista; h é nova sem teste
        "site/js/a.js": { funcoes: ["f", "g", "h"], testadas: new Set(["f"]), passam: ["teste-x.js"], sabe: true },
        // b.js: k ganhou teste (estava na lista)
        "site/js/b.js": { funcoes: ["k"], testadas: new Set(["k"]), passam: ["teste-x.js"], sabe: true },
        // c.js mudou depois dos mapas: m está na lista, n não (ainda não dá para saber)
        "site/js/c.js": { funcoes: ["m", "n"], testadas: new Set(), passam: ["teste-x.js"], sabe: false }
    },
    semMapa: [],
    comMapa: ["teste-x.js"]
};
const lista = { "site/js/a.js": ["g", "sumiu"], "site/js/b.js": ["k"], "site/js/c.js": ["m"], "site/js/d.js": ["outra"] };

confere("sem teste: as funções que nenhum mapa executa, por arquivo", igual(semTeste(estado.arquivos), { "site/js/a.js": ["g", "h"], "site/js/c.js": ["m", "n"] }), semTeste(estado.arquivos));
const diferenca = comparar(estado, lista);
confere("nova: sem teste e fora da lista", igual(diferenca.novas, ["site/js/a.js: h"]), diferenca.novas);
confere("ganhou teste: estava na lista e agora roda", igual(diferenca.ganharam, ["site/js/b.js: k"]), diferenca.ganharam);
confere("sumiu: na lista, mas a função ou o arquivo não existe mais", igual(diferenca.sumiram, ["site/js/a.js: sumiu", "site/js/d.js: outra"]), diferenca.sumiram);
confere("arquivo que mudou depois dos mapas: fica para depois (não conta como nova)", igual(diferenca.semSaber, ["site/js/c.js"]), diferenca.semSaber);
const nova = listaNova(estado, lista);
confere("--guardar: as sem teste de agora; do arquivo que ainda não dá para saber, o que a lista dizia",
    igual(nova.funcoes, { "site/js/a.js": ["g", "h"], "site/js/c.js": ["m"] }) && typeof nova.explica === "string", nova.funcoes);

// ---------- dá para julgar o arquivo? (daParaSaber) ----------

const mapaX = { "teste-x.js": { gravadoEm: 200, arquivos: { "site/js/a.js": ["(topo)", "f"] } } };
confere("o arquivo que um mapa gravado depois da mudança dele executa: dá para julgar", daParaSaber("site/js/a.js", 100, mapaX, [], []) === true);
confere("o arquivo que mudou depois do mapa: ainda não", daParaSaber("site/js/a.js", 300, mapaX, [], []) === false);
confere("um teste que passava por ele mudou depois do mapa (o mapa vencido): ainda não, pode ser esse teste que executa a função",
    daParaSaber("site/js/a.js", 100, mapaX, ["teste-y.js"], [{ "site/js/a.js": ["(topo)", "g"] }]) === false);
confere("o teste mudado que não passava por ele não atrapalha",
    daParaSaber("site/js/a.js", 100, mapaX, ["teste-y.js"], [{ "site/js/b.js": ["(topo)"] }]) === true);
confere("o arquivo por onde nenhum mapa passa: só com todos os testes com mapa, gravado depois da mudança dele",
    daParaSaber("site/js/c.js", 100, mapaX, [], []) === true && daParaSaber("site/js/c.js", 100, mapaX, ["teste-novo.js"], []) === false);

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
