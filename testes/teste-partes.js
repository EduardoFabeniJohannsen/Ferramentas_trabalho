// A divisão dos testes em partes (partes.js), que o GitHub roda ao mesmo tempo (testes.yml):
// cada teste numa parte só, a mesma divisão em todo computador, as partes equilibradas pelo
// tempo, o teste novo contando como o tempo do meio e o --parte inválido recusado. Não abre o
// navegador.
const fs = require("fs");
const path = require("path");
const { lerParte, dividirEmPartes, lerReferencia, temTempo } = require("./partes.js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- --parte ----------
confere("--parte=2/4 vira a 2ª de 4", igual(lerParte("2/4"), { numero: 2, total: 4 }));
confere("--parte fora do lugar é recusado", [lerParte("0/4"), lerParte("5/4"), lerParte("dois"), lerParte(""), lerParte(undefined)].every(valor => valor === null));

// ---------- a conta ----------
const referencia = { "teste-a.js": 100, "teste-b.js": 60, "teste-c.js": 50, "teste-d.js": 40, "teste-e.js": 10 };
// a(100) na 1ª; b(60) na 2ª; c(50) na 2ª (60 < 100): 110; d(40) na 1ª (100 < 110): 140; e(10) na 2ª: 120
const partes = dividirEmPartes(Object.keys(referencia).reverse(), 2, referencia);
confere("do mais demorado para o mais rápido, cada um na parte com menos tempo", igual(partes, [["teste-a.js", "teste-d.js"], ["teste-b.js", "teste-c.js", "teste-e.js"]]), partes);
confere("a mesma divisão, em qualquer ordem que os testes cheguem", igual(dividirEmPartes(Object.keys(referencia), 2, referencia), partes));
const comNovo = dividirEmPartes(["teste-a.js", "teste-b.js", "teste-novo.js"], 2, { "teste-a.js": 100, "teste-b.js": 60, "teste-c.js": 50 });
confere("teste sem tempo de referência conta como o do meio (a mediana)", igual(comNovo, [["teste-a.js"], ["teste-b.js", "teste-novo.js"]]), comNovo);
// z contando 0: a e z | b e c; z contando a mediana (90): a e c | b e z
const comZero = dividirEmPartes(["teste-a.js", "teste-b.js", "teste-c.js", "teste-z.js"], 2, { "teste-a.js": 100, "teste-b.js": 90, "teste-c.js": 80, "teste-z.js": 0 });
confere("o teste rápido de 0 s conta 0, não a mediana", igual(comZero, [["teste-a.js", "teste-z.js"], ["teste-b.js", "teste-c.js"]]), comZero);
confere("mais partes que testes: as que sobram ficam vazias", igual(dividirEmPartes(["teste-a.js"], 3, referencia), [["teste-a.js"], [], []]));

// ---------- os testes de verdade, em 4 partes (as do GitHub) ----------
const testes = fs.readdirSync(__dirname).filter(nome => /^teste-.*\.js$/.test(nome));
const reais = dividirEmPartes(testes, 4);
const todos = reais.flat();
confere("cada teste em uma parte só, e nenhum fica de fora", todos.length === testes.length && new Set(todos).size === testes.length, [todos.length, testes.length]);
const tempoDe = lerReferencia();
const conhecidos = Object.values(tempoDe).filter(temTempo).sort((a, b) => a - b);
const peso = (nome) => temTempo(tempoDe[nome]) ? tempoDe[nome] : conhecidos[Math.floor(conhecidos.length / 2)];
const somas = reais.map(lista => Math.round(lista.reduce((soma, nome) => soma + peso(nome), 0)));
const maior = Math.max(...testes.map(peso));
confere("as 4 partes equilibradas: a diferença não passa do teste mais demorado", Math.max(...somas) - Math.min(...somas) <= maior, somas);
const semTempo = testes.filter(nome => !temTempo(tempoDe[nome]));
confere("quase todo teste tem tempo de referência (senão: npm run tempos)", semTempo.length <= 5, semTempo);

// ---------- o GitHub ----------
const fluxo = fs.readFileSync(path.join(__dirname, "..", ".github", "workflows", "testes.yml"), "utf8");
confere("o GitHub roda as 4 partes, sem parar as outras quando uma falha", /parte: \[1, 2, 3, 4\]/.test(fluxo) && /fail-fast: false/.test(fluxo) && fluxo.includes("npm test -- --parte=${{ matrix.parte }}/4"));

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
