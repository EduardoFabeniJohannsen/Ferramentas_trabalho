// Estoque (estoque.html): a cidade que sai do endereço das obras no relatório (estoque-cidades.js),
// sem navegador, nos formatos do relatório de verdade (endereços inventados): com duas palavras,
// com acento e apóstrofo, escrita errada, a UF errada (acha na lista do RS), a UF sem a lista,
// sem UF e vazio. A página do 📍 Nos clientes fica no teste-estoque-obras.js.
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const ctx = { document: { querySelectorAll: () => [] } };
vm.createContext(ctx);
for(const arquivo of ["helpers.js", "estoque/estoque-cidades.js"]){
    vm.runInContext(fs.readFileSync(path.join(raiz, "js", arquivo), "utf8"), ctx);
}
const partes = (texto) => JSON.parse(vm.runInContext(`JSON.stringify(partesEnderecoObra(${JSON.stringify(texto)}))`, ctx));

// [endereço do relatório, cidade, UF, o texto arrumado]
const casos = [
    ["Av. Brasil, 1500 - * CENTRO BALNEARIO CAMBORIU SC", "Balneário Camboriú", "SC", "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC"],
    ["Rua das Palmeiras, 200 - * TABULEIRO CAMBORIU SC", "Camboriú", "SC", "Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC"],
    ["Rua Dois,, 55 - . ITAIPAVA ITAJAI SC", "Itajaí", "SC", "Rua Dois, 55 - ITAIPAVA, Itajaí/SC"],
    ["Rua Seis, 6 - * KOBRASOL SAO JOSE SC", "São José", "SC", "Rua Seis, 6 - KOBRASOL, São José/SC"],
    ["Rua Tres, 3 - CENTRO HERVAL D'OESTE SC", "Herval d'Oeste", "SC", "Rua Tres, 3 - CENTRO, Herval d'Oeste/SC"],
    ["Rodovia SC 486, S/N - * ITOUPAVA CENTRAL BLUEMENAU SC", "Blumenau", "SC", "Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC"],
    ["Av. Mauá, 300 - * CENTRO SAPUCAIA DO SUL SC", "Sapucaia do Sul", "RS", "Av. Mauá, 300 - CENTRO, Sapucaia do Sul/RS"],
    ["Rua Cinco, 5 - * CENTRO CURITIBA PR", "Curitiba", "PR", "Rua Cinco, 5 - CENTRO, Curitiba/PR"],
    ["Rua Quatro, 4 - CENTRO NOVACIDADE SP", "Novacidade", "SP", "Rua Quatro, 4 - CENTRO, Novacidade/SP"],
    ["Galpão 3, Distrito Industrial", "", "", "Galpão 3, Distrito Industrial"],
    ["", "", "", ""]
];
const nomesCasos = [
    "com duas palavras (e não o Camboriú)", "Camboriú", "vírgula dobrada e o ponto do complemento vazio", "com acento",
    "com apóstrofo", "escrita errada no relatório (uma letra a mais)", "UF errada no relatório: acha na lista do RS", "do Paraná",
    "UF sem a lista: a última palavra", "sem UF: sem cidade", "vazio"
];
casos.forEach(([endereco, cidade, uf, texto], i) => {
    const obtido = partes(endereco);
    confere(`cidade: ${nomesCasos[i]}`, obtido.cidade === cidade && obtido.uf === uf && obtido.texto === texto, obtido);
});

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
