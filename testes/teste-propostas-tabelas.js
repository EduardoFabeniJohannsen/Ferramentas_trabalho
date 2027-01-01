// Propostas: as tabelas de preços e de fretes vêm inteiras do Supabase, mesmo com mais de 1000 linhas
// (o Supabase entrega no máximo 1000 por consulta e o resto some sem erro): lerTodasAsLinhas, do
// banco.js, lê de 1000 em 1000, na ordem do id. E o painel de fretes: o maior valor primeiro, e o NÃO
// CARREGA (a máquina desligada no 🚚 Equipamentos da Viagens) e o que falta no fim, sem o ✅. Banco
// simulado, sem página: só os scripts; transportadoras e valores inventados.
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const raiz = path.resolve(__dirname, "..", "site", "js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// 3 transportadoras × 39 modelos × 20 cidades = 2340 fretes; 52 modelos × 13 prazos = 676 preços
const fretes = [];
["Jean", "Magnus", "R R"].forEach(transportadora => {
    for(let m = 1; m <= 39; m++){
        for(let c = 1; c <= 20; c++){
            fretes.push({ id: fretes.length + 1, transportadora, modelo: `WTE${m}`, cidade: `Cidade ${c}`, valor: 100 + c });
        }
    }
});
const precos = [];
for(let m = 1; m <= 52; m++){
    [1, 2, 3, 4, 5, 6, 7, 10, 14, 15, 21, 28, 30].forEach(dias => precos.push({ id: precos.length + 1, modelo: `WTE${m}`, dias, valor: 50 * dias }));
}

// o Supabase de mentira: no máximo 1000 linhas por consulta, como o de verdade
const consultas = [];
const supabaseFalso = {
    from(tabela){
        const pedido = { tabela, ordem: "", faixa: null };
        consultas.push(pedido);
        const linhas = tabela === "tabela_fretes" ? fretes : precos;
        const q = {
            select: () => q,
            order: (coluna) => { pedido.ordem = coluna; return q; },
            range: (de, ate) => { pedido.faixa = [de, ate]; return q; },
            then: (ok) => {
                const [de, ate] = pedido.faixa || [0, linhas.length - 1];
                return Promise.resolve({ data: linhas.slice(de, Math.min(ate + 1, de + 1000)), error: null }).then(ok);
            }
        };
        return q;
    }
};

(async () => {

    const guardado = {};
    const ctx = {
        console: { log(){}, warn(){}, error: (...a) => console.error(...a) },
        document: { querySelectorAll: () => [], getElementById: () => null },
        localStorage: { getItem: (c) => guardado[c] ?? null, setItem: (c, v) => { guardado[c] = String(v); }, removeItem: (c) => { delete guardado[c]; } },
        supabaseClient: supabaseFalso,
        navigator: { onLine: true },
        setTimeout, clearTimeout,
        carregarPerfil: async () => ({}),
        temAcesso: () => true,
        preencherListaCidades: () => {},
        preencherListaEquipamentos: () => {}
    };
    vm.createContext(ctx);
    for(const arquivo of ["configuracoes.js", "helpers.js", "banco.js", "propostas/propostas-estado.js", "propostas/propostas-tabelas-precos.js", "propostas/propostas-tabelas-fretes.js", "propostas/propostas-fretes-painel.js"]){
        vm.runInContext(fs.readFileSync(path.join(raiz, arquivo), "utf8"), ctx, { filename: arquivo });
    }

    await vm.runInContext("carregarFretes()", ctx);
    const doFrete = consultas.filter(pedido => pedido.tabela === "tabela_fretes");
    const contagem = vm.runInContext(`({
        transportadoras: Object.keys(tabelasFrete).length,
        modelos: Object.values(tabelasFrete).map(porModelo => Object.keys(porModelo).length),
        ultimo: tabelasFrete["R R"]?.WTE39?.["CIDADE 20"],
        cidades: Object.keys(nomesCidades).length,
        erro: erroTabelaFretes
    })`, ctx);
    confere("fretes: as 2340 linhas, de 1000 em 1000 (3 consultas), na ordem do id",
        doFrete.length === 3 && doFrete.every(pedido => pedido.ordem === "id") && JSON.stringify(doFrete.map(pedido => pedido.faixa)) === "[[0,999],[1000,1999],[2000,2999]]", doFrete);
    confere("fretes: todas as transportadoras, com todos os modelos (a última linha também)",
        contagem.transportadoras === 3 && contagem.modelos.every(n => n === 39) && contagem.ultimo === 120 && contagem.cidades === 20 && !contagem.erro, contagem);
    confere("fretes: a cópia offline guarda todas", JSON.parse(guardado.cacheTabelaFretes || "{}").linhas?.length === 2340);

    await vm.runInContext("carregarTabela()", ctx);
    const doPreco = consultas.filter(pedido => pedido.tabela === "tabela_precos");
    const modelos = vm.runInContext("Object.keys(tabelaPrecos).length", ctx);
    confere("preços: menos de 1000 linhas, uma consulta só, na ordem do id; todos os modelos",
        doPreco.length === 1 && doPreco[0].ordem === "id" && modelos === 52 && vm.runInContext("tabelaPrecos.WTE52[30]", ctx) === 1500, { doPreco, modelos });

    // lerTodasAsLinhas: o erro do banco chega a quem chamou (as Propostas usam a cópia offline)
    ctx.__falha = () => ({ range: () => Promise.resolve({ data: null, error: { message: "sem rede" } }) });
    const erro = await vm.runInContext("lerTodasAsLinhas(__falha).then(() => '', e => e.message)", ctx);
    confere("o erro do banco não vira lista vazia", erro === "sem rede", erro);

    // o painel de fretes de uma máquina numa cidade
    const painel = { innerHTML: "" };
    ctx.document.getElementById = (id) => id === "cidade" ? { value: " Cidade Ûm " } : id === "resultadoFretes" ? painel : null;
    ctx.obterEquipamentos = () => [{ modelo: "WTE1", quantidade: 2 }];
    vm.runInContext(`erroTabelaFretes = "";
        tabelasFrete = {
            "Trans A": { WTE1: { "CIDADE UM": "NÃO CARREGA" } },
            "Trans B": { WTE1: { "CIDADE UM": "250" } },
            "Trans C": { WTE2: { "CIDADE UM": "900" } },
            "Trans D": { WTE1: { "CIDADE UM": "1300,50" } },
            "Trans E": { WTE1: { "CIDADE DOIS": "100" } },
            "Trans F": { WTE1: { "CIDADE UM": "nao carrega" } }
        };
        mostrarFretes();`, ctx);
    const linhasPainel = painel.innerHTML.split("<br>").map(parte => parte.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
    confere("painel de fretes: o maior valor primeiro; o NÃO CARREGA (com e sem acento) e o que falta no fim, sem o ✅", JSON.stringify(linhasPainel) === JSON.stringify([
        "2 WTE1", "✅ Trans D: R$ 1300,50", "✅ Trans B: R$ 250", "🚫 Trans A: não carrega", "⚠️ Trans C: modelo não encontrado",
        "⚠️ Trans E: cidade não encontrada", "🚫 Trans F: não carrega"
    ]), linhasPainel);

    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
