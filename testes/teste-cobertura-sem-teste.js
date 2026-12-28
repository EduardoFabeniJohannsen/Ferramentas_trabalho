// As funções do site sem teste (cobertura-relatorio.js): falha quando aparece função que nenhum
// teste executa e que não está na lista testes/cobertura-sem-teste.json. O certo é escrever o teste;
// se não tem como, `npm run cobertura -- --guardar` põe a função na lista (e o commit mostra). Lê os
// mapas de cobertura que os testes gravam fora do GitHub: sem eles (o GitHub), só confere a lista.
// O rodar.js roda este teste por último, depois de os outros gravarem os mapas deles. Arquivo do
// site que mudou depois de todos os mapas que passam por ele, ou por onde passava um teste que mudou
// depois do mapa dele (ex.: veio do Git, de outro computador), fica para depois (rode os testes dele).
const fs = require("fs");
const { situacao, comparar, lerLista, ARQUIVO_LISTA } = require("./cobertura-relatorio.js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let arquivo = null;
try{ arquivo = JSON.parse(fs.readFileSync(ARQUIVO_LISTA, "utf8")); }catch{}
confere("a lista existe e diz para que serve", !!arquivo && typeof arquivo.explica === "string" && !!arquivo.funcoes && typeof arquivo.funcoes === "object", arquivo && Object.keys(arquivo));

const lista = lerLista();
const emOrdem = igual(Object.keys(lista), Object.keys(lista).sort()) &&
    Object.values(lista).every(nomes => igual(nomes, [...new Set(nomes)].sort()));
confere("a lista em ordem e sem repetir (o --guardar grava assim)", emOrdem);

const estado = situacao();
const { novas, ganharam, sumiram, semSaber } = comparar(estado, lista);

confere("a lista só tem funções que existem (as que sumiram saem com npm run cobertura -- --guardar)", sumiram.length === 0, sumiram);

if(!estado.comMapa.length){

    console.log("(sem os mapas de cobertura, como no GitHub: não dá para conferir as funções novas)");

}else{

    confere("nenhuma função nova sem teste (escreva o teste; se não tem como, npm run cobertura -- --guardar põe na lista)", novas.length === 0, novas);

    if(ganharam.length) console.log(`(ganharam teste: saem da lista com npm run cobertura -- --guardar: ${ganharam.join("; ")})`);

    if(semSaber.length) console.log(`(ainda sem saber: o arquivo, ou um teste que passa por ele, mudou depois do mapa; rode os testes deles: ${semSaber.join(", ")})`);
}

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
