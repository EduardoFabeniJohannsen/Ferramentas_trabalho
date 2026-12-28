// Estoque (estoque.html): a leitura das tabelas do 📄 folder das plataformas
// (estoque-folder-leitura.js), sem navegador, no folder de mentira do dados-folder.js com os casos
// do folder de verdade: nome do modelo no meio do grupo ou no topo, linha fora dos grupos, máquina
// sem nome, número escrito diferente, espaço no meio do nome, tabela sem coluna obrigatória,
// linhas sem o modelo W Rental e número que o site não entende; e os números de cada coluna
// (metros, quilos e pessoas). A ficha do patrimônio e o PDF na página ficam no teste-estoque-folder.
const { linha, tabela, TESOURAS, paginasFolder, lerNoSite } = require("./dados-folder.js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const { ler, chamar, resumo } = lerNoSite();

const lido = ler(paginasFolder(false));
confere("lê as máquinas de todas as tabelas (fabricante sem espaço, nome do modelo sem espaço)", igual(lido.maquinas.map(resumo), [
    "WTE8O|GENIE|GS1930|7.79|1.83|0.76|2.13|227|2||1226",
    "WTE8O|JLG|1930ES|7.72|1.83|0.76|2.15|230|2||1270",
    "WTE8O|LGMG||7.8|1.85|0.81|2.2|230|2||1350",
    "WTE10|HAULOTTE|COMPACT 10|10|2.46|0.81|2.39|450|3||2500",
    "WTE10|GENIE|GS2646|9.92|2.44|1.17|2.26|454|3||2267",
    "WTE10|LGMG||12|2.48|1.17|2.4|320|2||2700",
    "WTE12R|HAULOTTE|COMPACT 12RTE|12|3.8|2.3|2.6|450|4||4900",
    "WAE12|GENIE|Z34/22N|12.52|4.01|1.52|2|227|2|6.71|4990",
    "WAE12|JLG|E300A JP|11|3.94|1.5|2|200|2|6.5|7300",
    "WAE16R|LGMG|A16JE|16|5.5|1.8|2.1|230|2|8|6600",
    "WQ8|HAULOTTE|QUICK UP 8|8|1.4|0.74|1.98|136|||450"
]), lido.maquinas.map(resumo));
confere("avisos: linha fora dos grupos, máquina sem nome e número escrito diferente", igual(lido.avisos, [
    "Linha(s) fora dos grupos de modelo no folder (ficaram no modelo de cima, confira): WTE10 LGMG",
    "2 máquina(s) sem o nome do modelo do fabricante no folder (a ficha acha pela marca): WTE8O LGMG, WTE10 LGMG",
    "Número(s) escrito(s) diferente no folder (o site entendeu como medida normal): WTE10 GENIE GS2646: altura de trabalho \"9.92\", WAE12 JLG E300A JP: peso \"7,300\""
]), lido.avisos);

const semFora = TESOURAS(false).filter(([nome]) => nome);
const topo = ler([tabela(540, semFora, { sem: ["alcance"], alinhar: "topo" })]);
confere("nome do modelo no topo do grupo também vale", igual(topo.maquinas.map(maquina => maquina.modelo), ["WTE8O", "WTE8O", "WTE8O", "WTE10", "WTE10", "WTE12R"]) && !topo.avisos.some(aviso => aviso.startsWith("Linha(s) fora")), topo);

const semFabricante = ler([[], tabela(540, semFora, { sem: ["modeloFabrica", "fabricante"] })]);
confere("tabela sem coluna obrigatória fica de fora, com aviso", !semFabricante.maquinas.length && igual(semFabricante.avisos, ["Página 2: tabela sem a coluna modelo do fabricante, fabricante (ficou de fora)"]), semFabricante.avisos);

const semNomes = ler([tabela(540, [[null, semFora[1][1]]], { sem: ["alcance"] })]);
confere("linhas sem nenhum modelo W Rental ficam de fora, com aviso", !semNomes.maquinas.length && semNomes.avisos[0] === "Página 1: 2 linha(s) sem o modelo W Rental (ficaram de fora)", semNomes.avisos);

const estranho = ler([tabela(540, [["WQ8", [linha("QUICK UP 8", "HAULOTTE", ["8,00", "1,40", "0,74", "1,98", "200/120", "-", "—", "450"])]]])]);
confere(
    "número que não entende fica em branco, com aviso; traço é célula vazia",
    estranho.maquinas[0].carga === null && estranho.maquinas[0].pessoas === null && estranho.maquinas[0].alcance === null &&
        igual(estranho.avisos, ["Número(s) que o site não entendeu (ficaram em branco): WQ8 HAULOTTE QUICK UP 8: carga \"200/120\""]),
    estranho
);

const casos = [
    ["metrosFolder", "7,79", { valor: 7.79, diferente: false }],
    ["metrosFolder", "17.70", { valor: 17.7, diferente: true }],
    ["metrosFolder", " 9 ", { valor: 9, diferente: false }],
    ["metrosFolder", "", { valor: null }],
    ["metrosFolder", "–", { valor: null }],
    ["metrosFolder", "7,795", { valor: null, erro: true }],
    ["metrosFolder", "123,4", { valor: null, erro: true }],
    ["quilosFolder", "1.226", { valor: 1226, diferente: false }],
    ["quilosFolder", "7,300", { valor: 7300, diferente: true }],
    ["quilosFolder", "12500", { valor: 12500, diferente: false }],
    ["quilosFolder", "1.2", { valor: null, erro: true }],
    ["pessoasFolder", "2", { valor: 2 }],
    ["pessoasFolder", "2 a 3", { valor: null, erro: true }]
];
for(const [funcao, texto, esperado] of casos){
    const obtido = chamar(funcao, texto);
    confere(`${funcao}("${texto}")`, igual(obtido, esperado), obtido);
}

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
