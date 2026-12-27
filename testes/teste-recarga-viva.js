// A recarga ao vivo (recarga-viva.js), a peça com que a Agenda, a Minhas entregas e a Viagens se
// atualizam sozinhas, pela página Viagens: o aviso da agenda (os seguidos viram uma recarga só), a
// volta do canal depois de cair (a 1ª conexão não recarrega), a aba escondida (o aviso espera a
// volta), a volta para a aba (só se chegou aviso ou se a última carga foi há mais de 30 s), a cada
// 5 min só com a aba à vista, o aviso no meio de uma recarga (outra no fim), a tela ocupada (tenta
// de novo) e a recarga que dá erro (não fica presa). O relógio da página é o controlado pelo teste.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

const RESPOSTA = {
    transportadora: { id: 1, nome: "Trans A" },
    motoristas: [{ id: 7, nome: "João Silva", login: true }],
    viagens: [{ id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
        motorista: "João Silva", frete: 650, frete_conta: "nossa" }]
};

const MIN = 60 * 1000;

abrirPagina("viagens.html", { "rpc:viagens_transportadora": RESPOSTA, fotos_entregas: [] }, async ({ pagina, confere }) => {

    const cargas = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length);

    const estado = () => pagina.evaluate(() => ({ timer: !!recargaViagens.timer, andando: recargaViagens.andando, pendente: recargaViagens.pendente }));

    // espera a condição sem tempo fixo (o waitForFunction esbarra na CSP da página)
    const esperar = async (condicao, ms = 5000) => {
        const fim = Date.now() + ms;
        while(Date.now() < fim){
            if(await condicao()) return true;
            await pagina.waitForTimeout(25);
        }
        return false;
    };

    const avisar = () => pagina.evaluate(() => window.__ouvintes.filter(o => o.canal === "agenda-mudancas").forEach(o => o.aviso()));

    const situacaoDoCanal = (situacao) => pagina.evaluate((s) => window.__inscricoes.filter(i => i.canal === "agenda-mudancas").forEach(i => i.aviso(s)), situacao);

    const aba = (visivel) => pagina.evaluate((v) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v ? "visible" : "hidden" });
        Object.defineProperty(document, "hidden", { configurable: true, get: () => !v });
        document.dispatchEvent(new Event("visibilitychange"));
    }, visivel);

    confere("abre: uma carga", await esperar(async () => (await cargas()) === 1), await cargas());

    // ---------- o aviso da agenda ----------
    await avisar();
    await avisar();
    confere("a agenda avisou (2 seguidos): recarrega", await esperar(async () => (await cargas()) === 2), await cargas());
    await pagina.clock.fastForward(2000);
    confere("os 2 viraram uma recarga só", (await cargas()) === 2 && !(await estado()).timer, await cargas());

    // ---------- o canal ----------
    await situacaoDoCanal("SUBSCRIBED");
    confere("a 1ª conexão do canal não recarrega", !(await estado()).timer && (await cargas()) === 2, await estado());
    await situacaoDoCanal("CLOSED");
    confere("o canal caiu: espera", !(await estado()).timer);
    await situacaoDoCanal("SUBSCRIBED");
    confere("o canal voltou: recarrega (pode ter perdido avisos)", await esperar(async () => (await cargas()) === 3), await cargas());

    // ---------- aba escondida ----------
    await aba(false);
    await avisar();
    await pagina.clock.fastForward(1000);
    let agora = await estado();
    confere("aba escondida: o aviso não recarrega, fica marcado", (await cargas()) === 3 && agora.pendente && !agora.timer, agora);
    await aba(true);
    confere("voltou para a aba: recarrega o que chegou com ela escondida", await esperar(async () => (await cargas()) === 4) && !(await estado()).pendente, await cargas());

    // ---------- a volta para a aba ----------
    await aba(false);
    await aba(true);
    agora = await estado();
    confere("voltar logo depois de carregar, sem aviso: não recarrega", !agora.timer && !agora.pendente && (await cargas()) === 4, agora);
    await aba(false);
    await pagina.clock.fastForward(31000);
    await aba(true);
    confere("voltar com a última carga há mais de 30 s: recarrega", await esperar(async () => (await cargas()) === 5), await cargas());

    // ---------- a cada 5 min ----------
    await pagina.clock.fastForward(5 * MIN);
    confere("5 min com a aba à vista: recarrega (aviso perdido)", await esperar(async () => (await cargas()) === 6), await cargas());
    await aba(false);
    await pagina.clock.fastForward(5 * MIN);
    agora = await estado();
    confere("5 min com a aba escondida: não recarrega", !agora.timer && (await cargas()) === 6, agora);
    await aba(true);
    confere("e recarrega ao voltar (a última carga ficou para trás)", await esperar(async () => (await cargas()) === 7), await cargas());

    // ---------- aviso no meio de uma recarga ----------
    // a resposta do banco só chega quando o teste solta (window.__soltar)
    await pagina.evaluate(() => {
        window.__rpcOriginal = supabaseClient.rpc;
        supabaseClient.rpc = (...argumentos) => {
            const resposta = window.__rpcOriginal(...argumentos);
            return new Promise(pronto => { window.__soltar = () => pronto(resposta); });
        };
    });
    await avisar();
    confere("a recarga começou e espera o banco", await esperar(async () => (await estado()).andando && (await cargas()) === 8), await estado());
    await avisar();
    await pagina.clock.fastForward(1000);
    confere("aviso no meio dela: fica marcado, sem recarregar junto", (await estado()).pendente && (await cargas()) === 8, await estado());
    await pagina.evaluate(() => window.__soltar());
    confere("terminou: recarrega de novo (o aviso pode ser de depois da leitura)", await esperar(async () => (await cargas()) === 9), await cargas());
    await pagina.evaluate(() => { window.__soltar(); supabaseClient.rpc = window.__rpcOriginal; });
    confere("e para por aí", await esperar(async () => !(await estado()).andando) && !(await estado()).pendente && (await cargas()) === 9, await estado());

    // ---------- tela ocupada (na agenda: formulário aberto) ----------
    const ocupada = await pagina.evaluate(async () => {
        window.__vezes = 0;
        window.__ocupada = true;
        window.__teste = criarRecargaViva({ recarregar: async () => { window.__vezes++; }, ocupada: () => window.__ocupada });
        await window.__teste.executar();
        return { vezes: window.__vezes, timer: !!window.__teste.timer };
    });
    confere("tela ocupada: não recarrega e tenta de novo depois", ocupada.vezes === 0 && ocupada.timer, ocupada);
    await pagina.evaluate(() => { window.__ocupada = false; });
    await pagina.clock.fastForward(2100);
    confere("desocupou: recarrega na nova tentativa", await esperar(() => pagina.evaluate(() => window.__vezes === 1)), await pagina.evaluate(() => window.__vezes));

    // ---------- a recarga deu erro ----------
    const depoisDoErro = await pagina.evaluate(async () => {
        window.__vezes = 0;
        const teste = criarRecargaViva({ recarregar: async () => { window.__vezes++; if(window.__vezes === 1) throw new Error("sem internet"); } });
        const erro = await teste.executar().then(() => null, e => e.message);
        const andando = teste.andando;
        await teste.executar();
        return { erro, andando, vezes: window.__vezes };
    });
    confere("a recarga deu erro: não fica presa (a próxima recarrega)", depoisDoErro.erro === "sem internet" && !depoisDoErro.andando && depoisDoErro.vezes === 2, depoisDoErro);

}, { esperar: ".viagem", antesDeAbrir: ({ contexto }) => contexto.clock.install() });
