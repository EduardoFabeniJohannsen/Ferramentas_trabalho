// A Viagens pede só o que mudou (viagens-dados.js e o SQL viagens-so-o-que-mudou, fora do
// repositório): antes do SQL (viagens sem o updated_at) pede tudo; depois, na recarga ao vivo do
// mesmo mês, manda o id e o updated_at de cada viagem na tela e junta o que voltou (a que mudou, a
// nova no lugar dela, a que saiu), e a lista fica igual a de pedir tudo; o ↻ Atualizar (desligado
// enquanto carrega), outro mês e o mês sem viagens pedem tudo; a função de antes do SQL, a
// resposta que não fecha (faltou uma) e a sem os ids (o login perdeu a transportadora) pedem tudo de
// novo, sem aviso de erro; sem rede, a busca do que mudou tenta de novo e não pede tudo (também não
// iria). A função falsa do banco faz o que a do SQL faz. Banco simulado: nada aqui
// toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

const viagem = (id, horario, extra = {}) => ({
    id, data: dia(0), horario, tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R00" + id, cliente: "Cliente " + id,
    motorista: "João Silva", frete: 100 * id, frete_conta: "nossa", ...extra
});

const TRANSPORTADORA = { transportadora: { id: 1, nome: "Trans A" }, motoristas: [{ id: 7, nome: "João Silva", login: true }] };

// a função de antes do SQL: as viagens sem o updated_at
const RESPOSTA = { ...TRANSPORTADORA, viagens: [viagem(1, "08:00"), viagem(2, "10:00")] };

abrirPagina("viagens.html", { "rpc:viagens_transportadora": RESPOSTA, fotos_entregas: [] }, async ({ pagina, confere, erros }) => {

    // espera a condição sem tempo fixo (o waitForFunction esbarra na CSP da página)
    const esperar = async (condicao, arg, ms = 5000) => {
        const fim = Date.now() + ms;
        while(Date.now() < fim){
            if(await pagina.evaluate(condicao, arg).catch(() => false)) return true;
            await pagina.waitForTimeout(25);
        }
        return false;
    };

    const ids = () => pagina.$$eval(".viagem", cartoes => cartoes.map(c => Number(c.dataset.id)));

    const frete = (id) => pagina.locator(`.viagem[data-id="${id}"] .frete-viagem`).innerText();

    const pedidos = () => pagina.evaluate(() => window.__pedidos);

    const banco = (mudar, ...args) => pagina.evaluate(mudar, ...args);

    const devolvidas = () => banco(() => window.__banco.devolvidas);

    // a recarga ao vivo (a do aviso da agenda, sem os 800 ms que juntam os avisos); devolve os pedidos
    const recarregar = async () => {
        const antes = (await pedidos()).length;
        await pagina.evaluate(() => recargaViagens.executar());
        return (await pedidos()).slice(antes);
    };

    // clica e espera a carga terminar; devolve os pedidos que ela fez
    const clicar = async (seletor) => {
        const antes = (await pedidos()).length;
        await pagina.click(seletor);
        await esperar((n) => window.__pedidos.length > n && !cargaViagensAndando, antes);
        return (await pedidos()).slice(antes);
    };

    const ATUALIZAR = "#btnAtualizarViagens";

    const mes = (arg) => `[data-clique="mudarMesViagens"][data-arg="${arg}"]`;

    // a função do SQL: com o p_conhecidas, só as novas e as que mudaram e os ids de todas, na ordem;
    // semSql = a de antes (sem o p_conhecidas e sem o updated_at); faltaUma = os ids com uma a mais;
    // semTransportadora = o login perdeu a transportadora (sem viagens e sem os ids); semRede = quantas
    // das próximas falham por falta de rede
    await pagina.evaluate((base) => {
        window.__banco = { viagens: [], semSql: false, faltaUma: false, semTransportadora: false, semRede: 0, devolvidas: 0 };
        window.__pedidos = [];
        const original = supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => {
            if(nome !== "viagens_transportadora") return original(nome, args);
            window.__pedidos.push(JSON.parse(JSON.stringify(args)));
            const banco = window.__banco;
            if(banco.semRede > 0){
                banco.semRede--;
                return { data: null, error: { message: "TypeError: Failed to fetch" } };
            }
            if(banco.semSql && args.p_conhecidas){
                return { data: null, error: { code: "PGRST202", message: "Could not find the function public.viagens_transportadora(p_ate, p_conhecidas, p_de) in the schema cache" } };
            }
            if(banco.semTransportadora) return { data: { transportadora: null, motoristas: [], viagens: [] }, error: null };
            const todas = banco.viagens
                .filter(v => v.data >= args.p_de && v.data <= args.p_ate)
                .sort((a, b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario) || a.id - b.id)
                .map(v => { const copia = { ...v }; if(banco.semSql) delete copia.updated_at; return copia; });
            if(!args.p_conhecidas){
                banco.devolvidas = todas.length;
                return { data: { ...base, viagens: todas, ids: null }, error: null };
            }
            const mudadas = todas.filter(v => args.p_conhecidas[v.id] !== v.updated_at);
            banco.devolvidas = mudadas.length;
            return { data: { ...base, viagens: mudadas, ids: todas.map(v => v.id).concat(banco.faltaUma ? [99] : []) }, error: null };
        };
    }, TRANSPORTADORA);

    // ---------- antes do SQL ----------
    confere("abre com a lista inteira", JSON.stringify(await ids()) === "[1,2]", await ids());
    await banco((lista) => { window.__banco.viagens = lista; }, [viagem(1, "08:00", { updated_at: "t1" }), viagem(2, "10:00", { updated_at: "t1" })]);
    let feitos = await recarregar();
    confere("a lista na tela sem o updated_at (antes do SQL): pede tudo", feitos.length === 1 && !("p_conhecidas" in feitos[0]), feitos);

    // ---------- com o SQL ----------
    feitos = await recarregar();
    confere("recarga do mesmo mês: manda o id e o updated_at de cada viagem", feitos.length === 1 && JSON.stringify(feitos[0].p_conhecidas) === JSON.stringify({ 1: "t1", 2: "t1" }), feitos);
    confere("nada mudou: não volta viagem nenhuma e a lista fica igual", (await devolvidas()) === 0 && JSON.stringify(await ids()) === "[1,2]", await ids());

    await banco(() => { Object.assign(window.__banco.viagens[1], { frete: 777, updated_at: "t2" }); });
    await recarregar();
    confere("uma mudou: volta só ela e o cartão mostra o novo frete", (await devolvidas()) === 1 && (await frete(2)).includes("777") && JSON.stringify(await ids()) === "[1,2]", [await frete(2), await ids()]);
    confere("e manda o updated_at novo na próxima", JSON.stringify((await recarregar())[0].p_conhecidas) === JSON.stringify({ 1: "t1", 2: "t2" }));

    await banco((nova) => { window.__banco.viagens.push(nova); }, viagem(3, "09:00", { updated_at: "t3" }));
    await recarregar();
    confere("uma nova: volta só ela e entra no lugar dela (09:00, entre as duas)", (await devolvidas()) === 1 && JSON.stringify(await ids()) === "[1,3,2]", await ids());

    await banco(() => { window.__banco.viagens = window.__banco.viagens.filter(v => v.id !== 1); });
    await recarregar();
    confere("uma saiu (lixeira, outro mês ou outra transportadora): some da tela", (await devolvidas()) === 0 && JSON.stringify(await ids()) === "[3,2]", await ids());

    // ---------- ↻ Atualizar ----------
    // gravado sem o gatilho do banco (importação): o updated_at fica igual
    await banco(() => { window.__banco.viagens.find(v => v.id === 3).frete = 555; });
    await recarregar();
    confere("mudou sem mudar o updated_at: a recarga ao vivo não traz", !(await frete(3)).includes("555"), await frete(3));
    feitos = await clicar(ATUALIZAR);
    confere("↻ Atualizar pede tudo e traz", feitos.length === 1 && !("p_conhecidas" in feitos[0]) && (await frete(3)).includes("555"), [feitos, await frete(3)]);
    confere("e a recarga ao vivo seguinte volta a pedir só o que mudou", "p_conhecidas" in (await recarregar())[0]);

    // o ↻ fica desligado enquanto carrega, então nunca cai no meio de outra carga (que seria só do
    // que mudou). A resposta do banco só chega quando o teste solta (window.__soltar)
    await pagina.evaluate(() => {
        window.__rpcSolto = supabaseClient.rpc;
        supabaseClient.rpc = (...argumentos) => {
            const resposta = window.__rpcSolto(...argumentos);
            return new Promise(pronta => { window.__soltar = () => pronta(resposta); });
        };
    });
    const antes = (await pedidos()).length;
    const presa = pagina.evaluate(() => recargaViagens.executar());
    await esperar((n) => window.__pedidos.length > n, antes);
    const desligado = await pagina.isDisabled(ATUALIZAR);
    await pagina.evaluate(() => { supabaseClient.rpc = window.__rpcSolto; window.__soltar(); });
    await presa;
    confere("o ↻ fica desligado enquanto a recarga ao vivo carrega", desligado && !(await pagina.isDisabled(ATUALIZAR)));

    // ---------- sem rede ----------
    // a busca do que mudou tenta de novo (1 s e 3 s depois, banco.js); sem rede nas três, não pede tudo
    await banco(() => { window.__banco.semRede = 3; });
    feitos = await recarregar();
    confere("sem rede na busca do que mudou: tenta mais duas vezes, não pede tudo e avisa",
        feitos.length === 3 && feitos.every(f => "p_conhecidas" in f) && JSON.stringify(await ids()) === "[3,2]" &&
        (await pagina.innerText("#toast")).includes("Não deu para atualizar as viagens"), feitos);
    // (a falha vai para o console de propósito: não conta como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[viagens] Falha ao carregar as viagens")));
    await banco(() => { window.__banco.semRede = 1; });
    feitos = await recarregar();
    confere("o sinal caiu e voltou: a nova tentativa traz o que mudou, sem pedir tudo",
        feitos.length === 2 && feitos.every(f => "p_conhecidas" in f) && JSON.stringify(await ids()) === "[3,2]" && !(await pagina.evaluate(() => situacaoViagens)), feitos);

    // ---------- outro mês ----------
    feitos = [...await clicar(mes(-1)), ...await clicar(mes(1))];
    confere("outro mês e a volta: pedem tudo (a lista na tela era de outro mês)", feitos.length === 2 && feitos.every(f => !("p_conhecidas" in f)) && JSON.stringify(await ids()) === "[3,2]", feitos);

    // ---------- não deu para juntar ----------
    await banco(() => { window.__banco.faltaUma = true; });
    feitos = await recarregar();
    confere("a resposta não fecha (um id que não veio nem estava na tela): pede tudo de novo",
        feitos.length === 2 && "p_conhecidas" in feitos[0] && !("p_conhecidas" in feitos[1]) && JSON.stringify(await ids()) === "[3,2]", feitos);
    await banco(() => { window.__banco.faltaUma = false; });

    await banco(() => { window.__banco.semSql = true; });
    feitos = await recarregar();
    confere("a função voltou a ser a de antes do SQL: pede tudo de novo, sem aviso",
        feitos.length === 2 && "p_conhecidas" in feitos[0] && !("p_conhecidas" in feitos[1]) && JSON.stringify(await ids()) === "[3,2]" &&
        !(await pagina.innerText("#listaViagens")).includes("Falta rodar") && !(await pagina.evaluate(() => situacaoViagens)), feitos);
    feitos = await recarregar();
    confere("e daí em diante pede tudo direto (as viagens vieram sem o updated_at)", feitos.length === 1 && !("p_conhecidas" in feitos[0]), feitos);

    await clicar(mes(-1));
    feitos = await recarregar();
    confere("mês sem viagens: pede tudo direto (nada para comparar)", feitos.length === 1 && !("p_conhecidas" in feitos[0]) && (await ids()).length === 0, feitos);

    // ---------- o login perdeu a transportadora ----------
    await banco(() => { window.__banco.semSql = false; });
    await clicar(mes(1));
    await banco(() => { window.__banco.semTransportadora = true; });
    feitos = await recarregar();
    confere("o login perdeu a transportadora: a resposta vem sem os ids, pede tudo e mostra o aviso, sem erro",
        feitos.length === 2 && "p_conhecidas" in feitos[0] && !("p_conhecidas" in feitos[1]) && (await ids()).length === 0 &&
        (await pagina.innerText("#listaViagens")).includes("ainda não está ligado a uma transportadora") && !(await pagina.evaluate(() => situacaoViagens)), feitos);

}, { esperar: ".viagem" });
