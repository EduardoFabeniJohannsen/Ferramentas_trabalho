// banco.js, sem o navegador: a tabela inteira de 1000 em 1000 (lerTodasAsLinhas: as páginas
// pedidas, a última só com o que falta para o limite, o fim quando vem menos que o pedido e a trava
// contra laço sem fim), a nova tentativa só na falha passageira (consultarBanco: sem rede, sem
// resposta e o servidor fora do ar por um instante, depois de 1 s e de 3 s; erro do banco e sem
// internet, não), o tentar: false, o tempo limite e o erroDeRede. O relógio é de mentira: cada
// setTimeout fica anotado (os ms, na ordem) e passa mil vezes mais rápido. A consulta de mentira só
// é enviada quando alguém espera por ela (then), como a do supabase-js.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.resolve(__dirname, "..", "site");

// os ms de cada setTimeout que o banco.js pediu, na ordem (o tempo limite e as esperas)
let relogio = [];

const ctx = {
    navigator: { onLine: true },
    setTimeout: (funcao, ms) => { relogio.push(ms); return setTimeout(funcao, ms / 1000); },
    clearTimeout: (id) => clearTimeout(id)
};
vm.createContext(ctx);
// as decisões (o tempo limite, as esperas, as linhas por consulta) vêm do cadastro, como nas páginas
vm.runInContext(fs.readFileSync(path.join(raiz, "js/configuracoes.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, "js/banco.js"), "utf8"), ctx);

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// o range de cada consulta enviada (null: sem range), na ordem
let enviadas = [];

const zerar = () => { relogio = []; enviadas = []; ctx.navigator.onLine = true; };

// criarConsulta de mentira: responder(range, vez) devolve a resposta ({ data, error, status }),
// joga o erro da rede ou devolve uma promessa que nunca termina (sem resposta); vez = quantas
// consultas já foram enviadas, contando esta
const consultaFalsa = (responder) => () => {
    const consulta = {
        intervalo: null,
        range(inicio, fim){ consulta.intervalo = [inicio, fim]; return consulta; },
        then(ok, falha){
            enviadas.push(consulta.intervalo);
            const vez = enviadas.length;
            return new Promise(resolve => resolve(responder(consulta.intervalo, vez))).then(ok, falha);
        }
    };
    return consulta;
};

// uma tabela com n linhas (ids 1..n), que respeita o range; sem n, sem fim
const tabela = (n = Infinity) => (intervalo) => {
    const fim = Math.min(intervalo[1] + 1, n);
    const data = [];
    for(let i = intervalo[0]; i < fim; i++) data.push({ id: i + 1 });
    return { data, error: null, status: 200 };
};

const SEM_REDE = { data: null, error: { message: "TypeError: Failed to fetch" }, status: 0 };
const FORA_DO_AR = { data: null, error: { message: "Service Unavailable" }, status: 503 };
const SEM_COLUNA = { data: null, error: { code: "42703", message: "column agendamentos.nova does not exist" }, status: 400 };
const SEM_PERMISSAO = { data: null, error: { code: "42501", message: "permission denied for table agendamentos" }, status: 403 };

const lerTudo = (responder, opcoes) => ctx.lerTodasAsLinhas(consultaFalsa(responder), opcoes);
const consultar = (responder, opcoes) => ctx.consultarBanco(consultaFalsa(responder), opcoes);

// o que deu: as linhas ou { erro }
const resultado = (promessa) => promessa.then(valor => valor, erro => ({ erro }));

const emOrdem = (linhas, n) => Array.isArray(linhas) && linhas.length === n && linhas.every((linha, i) => linha.id === i + 1);

(async () => {

    // ---------- de 1000 em 1000 ----------
    zerar();
    let lidas = await lerTudo(tabela(2500));
    confere("2500 linhas: três páginas (a última traz 500 e termina)", igual(enviadas, [[0, 999], [1000, 1999], [2000, 2999]]), enviadas);
    confere("2500 linhas: todas, na ordem", emOrdem(lidas, 2500), lidas.length);

    zerar();
    lidas = await lerTudo(tabela(2000));
    confere("2000 linhas: a 3ª página vem vazia e termina", igual(enviadas, [[0, 999], [1000, 1999], [2000, 2999]]) && emOrdem(lidas, 2000), enviadas);

    zerar();
    lidas = await lerTudo(tabela(3));
    confere("3 linhas: uma página só", igual(enviadas, [[0, 999]]) && emOrdem(lidas, 3), enviadas);

    zerar();
    lidas = await lerTudo(tabela(0));
    confere("tabela vazia: uma página, lista vazia", igual(enviadas, [[0, 999]]) && igual(lidas, []), { enviadas, lidas });

    zerar();
    lidas = await lerTudo(() => ({ data: null, error: null, status: 200 }));
    confere("data null sem erro: lista vazia", igual(enviadas, [[0, 999]]) && igual(lidas, []), { enviadas, lidas });

    // ---------- o limite ----------
    zerar();
    lidas = await lerTudo(tabela(5000), { limite: 2500 });
    confere("limite 2500: a última página pede só as 500 que faltam", igual(enviadas, [[0, 999], [1000, 1999], [2000, 2499]]) && emOrdem(lidas, 2500), enviadas);

    zerar();
    lidas = await lerTudo(tabela(5000), { limite: 3000 });
    confere("limite 3000: para nele, sem a 4ª página", igual(enviadas, [[0, 999], [1000, 1999], [2000, 2999]]) && emOrdem(lidas, 3000), enviadas);

    zerar();
    lidas = await lerTudo(tabela(5000), { limite: 500 });
    confere("limite 500: uma página de 500", igual(enviadas, [[0, 499]]) && emOrdem(lidas, 500), enviadas);

    zerar();
    lidas = await lerTudo(tabela());
    confere("tabela sem fim: para nas 100000 (a trava)", enviadas.length === 100 && igual(enviadas[99], [99000, 99999]) && lidas.length === 100000, { paginas: enviadas.length, linhas: lidas.length });

    // ---------- erro do banco: não tenta de novo ----------
    zerar();
    let deu = await resultado(lerTudo((intervalo, vez) => vez === 2 ? SEM_COLUNA : tabela(5000)(intervalo)));
    confere("coluna que falta na 2ª página: joga o erro do banco, sem tentar de novo", deu.erro?.code === "42703" && enviadas.length === 2 && igual(relogio, [20000, 20000]), { deu, enviadas, relogio });

    zerar();
    deu = await resultado(lerTudo(() => SEM_PERMISSAO));
    confere("sem permissão: uma consulta só", deu.erro?.code === "42501" && enviadas.length === 1, { deu, enviadas });

    zerar();
    let resposta = await consultar(() => SEM_COLUNA);
    confere("consultarBanco com erro do banco: devolve o { data, error } (não joga)", resposta.error?.code === "42703" && enviadas.length === 1, resposta);

    // ---------- falha passageira: tenta de novo depois de 1 s e de 3 s ----------
    zerar();
    lidas = await lerTudo((intervalo, vez) => vez <= 2 ? SEM_REDE : tabela(3)(intervalo));
    confere("sem rede duas vezes, depois responde: as linhas", emOrdem(lidas, 3), lidas);
    confere("sem rede duas vezes: a mesma página três vezes", igual(enviadas, [[0, 999], [0, 999], [0, 999]]), enviadas);
    confere("sem rede duas vezes: espera 1 s e depois 3 s (cada consulta com o tempo limite de 20 s)", igual(relogio, [20000, 1000, 20000, 3000, 20000]), relogio);

    zerar();
    deu = await resultado(lerTudo(() => SEM_REDE));
    confere("sem rede nas três: joga o erro da rede", /failed to fetch/i.test(deu.erro?.message) && enviadas.length === 3, { deu, enviadas });

    zerar();
    lidas = await lerTudo((intervalo, vez) => vez === 2 ? SEM_REDE : tabela(1500)(intervalo));
    confere("sem rede na 2ª página: tenta ela de novo e segue", igual(enviadas, [[0, 999], [1000, 1999], [1000, 1999]]) && emOrdem(lidas, 1500), enviadas);

    zerar();
    resposta = await consultar((_, vez) => vez === 1 ? FORA_DO_AR : { data: [{ id: 1 }], error: null, status: 200 });
    confere("servidor fora do ar (503): tenta de novo depois de 1 s", igual(resposta.data, [{ id: 1 }]) && enviadas.length === 2 && igual(relogio, [20000, 1000, 20000]), { resposta, relogio });

    zerar();
    resposta = await consultar(() => FORA_DO_AR);
    confere("503 nas três: devolve a última resposta", resposta.status === 503 && enviadas.length === 3, { resposta, enviadas });

    zerar();
    resposta = await consultar((_, vez) => { if(vez === 1) throw new TypeError("Failed to fetch"); return { data: [{ id: 7 }], error: null, status: 200 }; });
    confere("a consulta joga o erro da rede: tenta de novo", igual(resposta.data, [{ id: 7 }]) && enviadas.length === 2, { resposta, enviadas });

    zerar();
    deu = await resultado(consultar(() => { throw new TypeError("Failed to fetch"); }));
    confere("joga o erro da rede nas três: joga ele", deu.erro?.message === "Failed to fetch" && enviadas.length === 3, { deu, enviadas });

    // ---------- tentar: false ----------
    zerar();
    resposta = await consultar(() => SEM_REDE, { tentar: false });
    confere("tentar: false: uma consulta só, sem esperar", enviadas.length === 1 && igual(relogio, [20000]) && /failed to fetch/i.test(resposta.error?.message), { relogio, resposta });

    zerar();
    deu = await resultado(lerTudo(() => SEM_REDE, { tentar: false }));
    confere("lerTodasAsLinhas com tentar: false: joga o erro na 1ª", /failed to fetch/i.test(deu.erro?.message) && enviadas.length === 1, { deu, enviadas });

    // ---------- sem internet ----------
    zerar();
    ctx.navigator.onLine = false;
    deu = await resultado(consultar(tabela(3)));
    confere("sem internet: nem envia a consulta (erro sem resposta)", deu.erro?.semResposta === true && enviadas.length === 0 && igual(relogio, []), { deu, enviadas, relogio });

    zerar();
    ctx.navigator.onLine = false;
    deu = await resultado(lerTudo(tabela(3)));
    confere("lerTodasAsLinhas sem internet: joga o erro sem resposta, sem enviar", deu.erro?.semResposta === true && enviadas.length === 0, { deu, enviadas });

    zerar();
    resposta = await consultar(() => { ctx.navigator.onLine = false; return SEM_REDE; });
    confere("a internet caiu na 1ª: não espera para tentar de novo", enviadas.length === 1 && igual(relogio, [20000]) && !!resposta.error, { relogio, resposta });

    // ---------- tempo limite ----------
    const nuncaResponde = () => new Promise(() => {});

    zerar();
    deu = await resultado(consultar(nuncaResponde, { tempoLimite: 5000 }));
    confere("sem resposta nas três: o erro sem resposta, depois das esperas", deu.erro?.semResposta === true && enviadas.length === 3 && igual(relogio, [5000, 1000, 5000, 3000, 5000]), { deu, relogio });

    zerar();
    resposta = await consultar((_, vez) => vez === 1 ? nuncaResponde() : { data: [{ id: 2 }], error: null, status: 200 }, { tempoLimite: 5000 });
    confere("sem resposta na 1ª, responde na 2ª: a resposta", igual(resposta.data, [{ id: 2 }]) && igual(relogio, [5000, 1000, 5000]), { resposta, relogio });

    zerar();
    deu = await resultado(lerTudo(nuncaResponde, { tempoLimite: 5000, tentar: false }));
    confere("sem resposta com tentar: false: o erro sem resposta na 1ª", deu.erro?.semResposta === true && enviadas.length === 1 && igual(relogio, [5000]), { deu, relogio });

    // ---------- erroDeRede ----------
    const deRede = (erro) => ctx.erroDeRede(erro);
    confere("erroDeRede: Failed to fetch (Chrome)", deRede({ message: "TypeError: Failed to fetch" }));
    confere("erroDeRede: Load failed (Safari)", deRede({ message: "Load failed" }));
    confere("erroDeRede: NetworkError (Firefox)", deRede({ message: "NetworkError when attempting to fetch resource." }));
    confere("erroDeRede: sem resposta (o tempo limite)", deRede({ semResposta: true }));
    confere("erroDeRede: erro do banco não é", !deRede(SEM_COLUNA.error) && !deRede(SEM_PERMISSAO.error));
    ctx.navigator.onLine = false;
    confere("erroDeRede: sem internet, qualquer erro é", deRede(SEM_COLUNA.error));
    ctx.navigator.onLine = true;

    console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos ok");
    process.exit(falhas ? 1 : 0);
})();
