// A recarga ao vivo (recarga-viva.js), a peça com que a Agenda, a Minhas entregas e a Viagens se
// atualizam sozinhas, pela página Viagens: o aviso da agenda (os seguidos viram uma recarga só), a
// volta do canal depois de cair (a 1ª conexão não recarrega), a aba escondida (o aviso espera a
// volta), a volta para a aba (só se chegou aviso ou se a última carga foi há mais de 30 s), de tempo
// em tempo no intervalo que o admin pôs (aqui 3 min, no lugar dos 5 do cadastro) só com a aba à
// vista e a pessoa mexendo (parada, espera ela voltar a mexer), a da Minhas entregas (de minuto em
// minuto, mesmo parado), o aviso no meio de uma recarga (outra no fim), a tela ocupada (tenta de
// novo) e a recarga que dá erro (não fica presa). O relógio da página é o controlado pelo teste.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

const RESPOSTA = {
    transportadora: { id: 1, nome: "Trans A" },
    motoristas: [{ id: 7, nome: "João Silva", login: true }],
    viagens: [{ id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
        motorista: "João Silva", frete: 650, frete_conta: "nossa" }]
};

const MIN = 60 * 1000;

// o admin pôs a recarga da Agenda e da Viagens em 3 min (aba ⚙️ Configurações)
const MUDADAS = [{ constante: "RECARGA_AGENDA_MINUTOS", valor: 3, mudado_por: "chefe@t", mudado_em: `${dia(0)}T12:00:00Z` }];

abrirPagina("viagens.html", { "rpc:viagens_transportadora": RESPOSTA, fotos_entregas: [], configuracoes_mudadas: MUDADAS }, async ({ pagina, confere }) => {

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

    // ---------- de tempo em tempo (o intervalo do Admin), só com a pessoa mexendo ----------
    const intervalo = await pagina.evaluate(() => ({ ms: recargaViagens.intervaloMs(), soMexendo: recargaViagens.soMexendo }));
    confere("o intervalo é o que o admin pôs (3 min, no lugar dos 5 do cadastro), só com a pessoa mexendo",
        intervalo.ms === 3 * MIN && intervalo.soMexendo === true, intervalo);
    const mexer = () => pagina.evaluate(() => document.dispatchEvent(new Event("pointermove")));
    const faltaProxima = () => pagina.evaluate(() => recargaViagens.proximaEm - Date.now());
    // mexeu meio minuto antes da hora
    await pagina.clock.fastForward(Math.max(0, (await faltaProxima()) - 30000));
    await mexer();
    await pagina.clock.fastForward(31000);
    confere("na hora, com a aba à vista e a pessoa mexendo: recarrega (aviso perdido)", await esperar(async () => (await cargas()) === 6), await cargas());
    await pagina.clock.fastForward(await faltaProxima() + 1000);
    agora = await pagina.evaluate(() => ({ esperandoMexer: recargaViagens.esperandoMexer, timer: !!recargaViagens.timer }));
    confere("na hora, com a pessoa parada (sem mexer há mais de 2 min): não recarrega, espera ela voltar",
        agora.esperandoMexer && !agora.timer && (await cargas()) === 6, agora);
    await mexer();
    confere("voltou a mexer: recarrega a que ficou para trás", await esperar(async () => (await cargas()) === 7) &&
        !(await pagina.evaluate(() => recargaViagens.esperandoMexer)), await cargas());
    await mexer();
    await pagina.clock.fastForward(1000);
    confere("e mexer de novo não recarrega outra vez", (await cargas()) === 7, await cargas());
    await aba(false);
    await pagina.clock.fastForward(await faltaProxima() + 1000);
    agora = await estado();
    confere("na hora, com a aba escondida: não recarrega", !agora.timer && (await cargas()) === 7, agora);
    await aba(true);
    confere("e recarrega ao voltar (a última carga ficou para trás)", await esperar(async () => (await cargas()) === 8), await cargas());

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
    confere("a recarga começou e espera o banco", await esperar(async () => (await estado()).andando && (await cargas()) === 9), await estado());
    await avisar();
    await pagina.clock.fastForward(1000);
    confere("aviso no meio dela: fica marcado, sem recarregar junto", (await estado()).pendente && (await cargas()) === 9, await estado());
    await pagina.evaluate(() => window.__soltar());
    confere("terminou: recarrega de novo (o aviso pode ser de depois da leitura)", await esperar(async () => (await cargas()) === 10), await cargas());
    await pagina.evaluate(() => { window.__soltar(); supabaseClient.rpc = window.__rpcOriginal; });
    confere("e para por aí", await esperar(async () => !(await estado()).andando) && !(await estado()).pendente && (await cargas()) === 10, await estado());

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

    // ---------- a da Minhas entregas: de minuto em minuto, mesmo parado ----------
    await pagina.evaluate(() => {
        window.__motorista = 0;
        window.__recargaMotorista = criarRecargaViva({ recarregar: async () => { window.__motorista++; }, minutos: () => valorAtualConfiguracao("RECARGA_MOTORISTA_MINUTOS"), soMexendo: false });
        window.__recargaMotorista.iniciar();
    });
    confere("a da Minhas entregas: o intervalo dela (1 min, o do cadastro)", (await pagina.evaluate(() => window.__recargaMotorista.intervaloMs())) === MIN);
    const vezesMotorista = () => pagina.evaluate(() => window.__motorista);
    await pagina.clock.fastForward(MIN + 1000);
    confere("1 min: recarrega", await esperar(async () => (await vezesMotorista()) === 1), await vezesMotorista());
    await pagina.clock.fastForward(MIN + 1000);
    confere("mais 1 min, já parado (o celular no painel, sem mexer há mais de 2 min): recarrega mesmo assim",
        await esperar(async () => (await vezesMotorista()) === 2) && (await pagina.evaluate(() => window.__recargaMotorista.parada())), await vezesMotorista());

}, { esperar: ".viagem", antesDeAbrir: ({ contexto }) => contexto.clock.install() });
