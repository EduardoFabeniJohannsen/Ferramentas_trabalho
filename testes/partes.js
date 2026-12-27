// Divide os testes em partes, para o GitHub rodar as partes ao mesmo tempo, cada uma num
// computador (`npm test -- --parte=2/4`, testes.yml). Cada parte faz a mesma conta sozinha e
// fica com a fatia dela: não precisa combinar com as outras.
//
// A conta usa os tempos de referência (tempos-referencia.json, no Git): do teste mais demorado
// para o mais rápido, cada um vai para a parte com menos tempo somado até ali. Teste sem tempo
// de referência (novo) conta como o tempo do meio (a mediana). `npm run tempos` copia para a
// referência os tempos da última rodada deste computador (capturas/tempos.json): vale rodar
// depois de criar ou dividir testes demorados.
const fs = require("fs");
const path = require("path");

const ARQUIVO_REFERENCIA = path.join(__dirname, "tempos-referencia.json");

const ARQUIVO_TEMPOS = path.join(__dirname, "capturas", "tempos.json");

const lerJSON = (arquivo) => {
    try{ return JSON.parse(fs.readFileSync(arquivo, "utf8")); }
    catch{ return {}; }
};

const lerReferencia = () => lerJSON(ARQUIVO_REFERENCIA);

// 0 vale: é o teste rápido que leva menos de meio segundo
const temTempo = (segundos) => typeof segundos === "number" && segundos >= 0;

// "2/4" -> { numero: 2, total: 4 }; fora disso (0/4, 5/4, "dois"): null
const lerParte = (texto) => {
    const achou = /^(\d+)\/(\d+)$/.exec(String(texto || ""));
    if(!achou) return null;
    const numero = Number(achou[1]);
    const total = Number(achou[2]);
    return total >= 1 && numero >= 1 && numero <= total ? { numero, total } : null;
};

// [[testes da parte 1], [da parte 2], ...], cada uma em ordem alfabética
const dividirEmPartes = (testes, total, referencia = lerReferencia()) => {
    const conhecidos = Object.values(referencia).filter(temTempo).sort((a, b) => a - b);
    const padrao = conhecidos.length ? conhecidos[Math.floor(conhecidos.length / 2)] : 1;
    const peso = (nome) => temTempo(referencia[nome]) ? referencia[nome] : padrao;
    const partes = Array.from({ length: total }, () => ({ soma: 0, testes: [] }));
    [...testes]
        .sort((a, b) => peso(b) - peso(a) || a.localeCompare(b))
        .forEach(nome => {
            // empate: a primeira (a mesma conta dá a mesma divisão em todo computador)
            const menor = partes.reduce((melhor, parte) => parte.soma < melhor.soma ? parte : melhor);
            menor.soma += peso(nome);
            menor.testes.push(nome);
        });
    return partes.map(parte => parte.testes.sort());
};

// npm run tempos: a referência passa a ser a última rodada daqui, só dos testes que existem
const guardarReferencia = () => {
    const existem = new Set(fs.readdirSync(__dirname).filter(nome => /^teste-.*\.js$/.test(nome)));
    const tempos = Object.fromEntries(Object.entries(lerJSON(ARQUIVO_TEMPOS)).filter(([nome]) => existem.has(nome)).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(ARQUIVO_REFERENCIA, JSON.stringify(tempos, null, 2) + "\n");
    return Object.keys(tempos).length;
};

module.exports = { lerReferencia, temTempo, lerParte, dividirEmPartes, guardarReferencia };
