// Minhas entregas: passar o serviço para outro motorista (motorista-passar.js e passar-servico.js). Os
// botões 📋 Hoje, 📅 Próximos (os dias que vêm, o mais perto primeiro), 🕘 Anteriores e o 📥 Sem
// motorista (só com algum, diz quantos), o 🔁 Passar para outro motorista no ⋯ do serviço aberto, nos
// dele de hoje em diante (não no concluído nem no cancelado; os botões dos colegas, sem ele, e o
// Cancelar; pergunta antes, chama a passar_servico_motorista, volta para a lista e recarrega), o 📥 Sem
// motorista (por dia, o cartão curto, ✋
// Pegar para mim e 🔁 Passar para), os avisos (sem o SQL, o banco que recusa) e, antes do SQL (sem
// colegas nem sem_motorista), nada disso aparece e a lista volta ao 📋 Hoje. Banco simulado: nada aqui
// toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const RESPOSTA = {
    motorista: { id: 10, nome: "Roberto Chefe", transportadora: "Trans R" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Alfa", destino_nome: "Obra Alfa" },
        { id: 2, data: dia(1), horario: "09:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE14L039", cliente: "Beta", origem_nome: "Obra Beta" },
        { id: 3, data: dia(-1), horario: "10:00", tipo: "Entrega", status: "Concluído", plataforma: "WAD16010", cliente: "Gama", destino_nome: "Obra Gama" },
        { id: 4, data: dia(3), horario: "07:00", tipo: "Entrega", status: "Cancelado", plataforma: "WAD16011", cliente: "Delta", destino_nome: "Obra Delta" }
    ],
    colegas: [{ id: 10, nome: "Roberto Chefe" }, { id: 17, nome: "Helio Teste" }],
    sem_motorista: [
        { id: 6, data: dia(2), horario: "08:30", tipo: "Coleta", status: "Confirmado", plataforma: "WAE15", cliente: "Zeta", origem_nome: "Obra Zeta" },
        { id: 5, data: dia(0), horario: "13:00", tipo: "Entrega", status: "A confirmar", plataforma: "WTE8C15", cliente: "Epsilon",
            destino_nome: "Obra Epsilon", destino_endereco: "Rua E, 5 - Centro, Itajaí - SC", contato: "Ana 47 99999-0000" }
    ]
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { fotos_entregas: [], "rpc:entregas_motorista": RESPOSTA, "rpc:passar_servico_motorista": { motorista: "Helio Teste" } }, async ({ pagina, confere, erros, dialogos }) => {

    const ids = () => pagina.$$eval("#listaMotorista .entrega-motorista", l => l.map(c => c.dataset.id));
    const vistas = () => pagina.$$eval(".vista-motorista", l => l.filter(b => !b.hidden).map(b => b.textContent.trim()));
    const passados = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "passar_servico_motorista").map(([, args]) => args));
    const cargas = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length);
    const cartao = (id) => pagina.locator(`#listaMotorista .entrega-motorista[data-id="${id}"]`);
    const botoes = (id) => cartao(id).locator(".botoes-passar-motorista button").allTextContents();
    // o ⋯ da barra de baixo do serviço aberto (motorista-servico.js)
    const doMenu = (id) => cartao(id).locator(".menu-mais-servico button").allTextContents();
    const passarPeloMenu = async (id) => {
        if(!(await pagina.$(`.cartao-servico[data-id="${id}"].aberto`))) await cartao(id).locator(".abrir-servico-motorista").click();
        await cartao(id).locator(".btn-mais-servico").click();
        await cartao(id).locator(".menu-mais-servico .btn-passar-motorista").click();
    };
    const toast = () => pagina.innerText("#toast");
    // toca e espera a lista recarregar
    const recarregando = async (tocar) => {
        const antes = await cargas();
        await tocar();
        return esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length > n, antes);
    };

    // ---------- o 📋 Hoje e o 🔁 Passar ----------
    confere("os botões: 📋 Hoje, 📅 Próximos, 🕘 Anteriores e o 📥 com quantos sem motorista", JSON.stringify(await vistas()) === JSON.stringify([
        "📋 Hoje", "📅 Próximos", "🕘 Anteriores", "📥 2 serviços sem motorista"
    ]), await vistas());
    confere("o 📋 Hoje: só o dele de hoje", JSON.stringify(await ids()) === '["1"]', await ids());
    confere("o de hoje tem o 🔁 Passar para outro motorista, no ⋯ do serviço aberto (o ✋ Pegar é só do sem motorista)",
        JSON.stringify(await doMenu(1)) === '["🔁 Passar para outro motorista"]' && (await botoes(1)).length === 0, await doMenu(1));

    await passarPeloMenu(1);
    const escolha = await pagina.evaluate(() => {
        const caixa = document.querySelector('.cartao-servico[data-id="1"] .escolha-colega');
        const detalhe = document.querySelector('.cartao-servico[data-id="1"] .detalhe-servico').getBoundingClientRect();
        const lugar = caixa?.getBoundingClientRect();
        return { noServico: caixa?.parentElement.classList.contains("detalhe-servico"), aVista: !!lugar && lugar.top >= detalhe.top && lugar.bottom <= detalhe.bottom + 1,
            menuFechou: document.querySelector('.cartao-servico[data-id="1"] .menu-mais-servico').hidden };
    });
    const colegas = await cartao(1).locator(".escolha-colega button").allTextContents();
    confere("os colegas da transportadora (sem ele) e o Cancelar, embaixo do Passo a passo e à vista (o menu fecha)",
        JSON.stringify(colegas) === JSON.stringify(["👷 Helio Teste", "Cancelar"]) && escolha.noServico && escolha.aVista && escolha.menuFechou, [colegas, escolha]);
    await cartao(1).locator(".btn-cancelar-colega").click();
    confere("Cancelar fecha, sem passar", (await pagina.locator(".escolha-colega").count()) === 0 && (await passados()).length === 0);
    await passarPeloMenu(1);
    await pagina.screenshot({ path: captura("motorista-passar.png") });
    const recarregou = await recarregando(() => cartao(1).locator(".btn-colega").click());
    confere("passar: pergunta antes, chama a função com o serviço e o colega, volta para a lista e recarrega", recarregou &&
        dialogos.includes("Passar este serviço para Helio Teste? Ele sai da sua lista.") &&
        JSON.stringify(await passados()) === JSON.stringify([{ p_agendamento_id: 1, p_motorista_id: 17 }]) && (await toast()).includes("Serviço passado para Helio Teste") &&
        !(await pagina.$(".cartao-servico.aberto")), [await passados(), await toast()]);

    // ---------- 📅 Próximos e 🕘 Anteriores ----------
    await pagina.click('.vista-motorista[data-arg="proximos"]');
    const dias = await pagina.$$eval("#listaMotorista .titulo-dia-motorista", l => l.length);
    confere("📅 Próximos: os dias que vêm, o mais perto primeiro (o cancelado numa linha, sem o 🔁)", JSON.stringify(await ids()) === '["2","4"]' && dias === 2 &&
        JSON.stringify(await doMenu(2)) === '["🔁 Passar para outro motorista"]' && (await cartao(4).locator(".btn-passar-motorista").count()) === 0, await ids());
    await pagina.click('.vista-motorista[data-arg="anteriores"]');
    confere("🕘 Anteriores: o concluído não passa para ninguém", JSON.stringify(await ids()) === '["3"]' && (await pagina.locator(".btn-passar-motorista").count()) === 0, await ids());

    // ---------- 📥 Sem motorista ----------
    await pagina.click("#vistaSemMotorista");
    confere("📥 Sem motorista: os da transportadora, por dia, o mais perto primeiro", JSON.stringify(await ids()) === '["5","6"]' &&
        (await pagina.getAttribute("#vistaSemMotorista", "aria-pressed")) === "true", await ids());
    const texto5 = await cartao(5).innerText();
    confere("o cartão curto: o que é, quando e onde (sem contato nem fotos: ainda não é dele)",
        ["13:00", "WTE8C15", "Epsilon", "Obra Epsilon", "Rua E, 5"].every(parte => texto5.includes(parte)) && !texto5.includes("Ana") &&
        (await cartao(5).locator(".fotos-motorista").count()) === 0, texto5);
    confere("cada um: ✋ Pegar para mim e 🔁 Passar para", JSON.stringify(await botoes(5)) === JSON.stringify(["✋ Pegar para mim", "🔁 Passar para"]), await botoes(5));
    await pagina.screenshot({ path: captura("motorista-sem-motorista.png"), fullPage: true });
    await recarregando(() => cartao(5).locator(".btn-pegar-motorista").click());
    confere("✋ Pegar para mim: pergunta e passa para ele", dialogos.includes("Pegar este serviço para você?") &&
        JSON.stringify((await passados())[1]) === JSON.stringify({ p_agendamento_id: 5, p_motorista_id: 10 }) && (await toast()).includes("Pronto: o serviço é seu"), await passados());
    await cartao(6).locator(".btn-passar-motorista").click();
    await recarregando(() => cartao(6).locator(".btn-colega").click());
    confere("🔁 Passar para (o sem motorista): sem o \"sai da sua lista\"", dialogos.includes("Passar este serviço para Helio Teste?") &&
        JSON.stringify((await passados())[2]) === JSON.stringify({ p_agendamento_id: 6, p_motorista_id: 17 }), await passados());

    // ---------- os avisos ----------
    const falhar = (erro) => pagina.evaluate((erro) => {
        window.__rpcDeVerdade = window.__rpcDeVerdade || supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => nome === "passar_servico_motorista" ? { data: null, error: erro } : window.__rpcDeVerdade(nome, args);
    }, erro);
    await falhar({ code: "PGRST202", message: "Could not find the function public.passar_servico_motorista" });
    await cartao(5).locator(".btn-pegar-motorista").click();
    confere("sem o SQL: avisa o que falta", await esperar(pagina, () => document.getElementById("toast").innerText.includes("Falta rodar no Supabase o SQL de passar o serviço")), await toast());
    await falhar({ code: "42501", message: "Este serviço não é seu nem da sua transportadora" });
    await cartao(5).locator(".btn-pegar-motorista").click();
    confere("o banco recusou: mostra o porquê", await esperar(pagina, () => document.getElementById("toast").innerText.includes("Este serviço não é seu nem da sua transportadora")), await toast());
    // (as falhas vão para o console de propósito: não contam como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[serviço]")));

    // ---------- antes do SQL: sem colegas nem sem_motorista ----------
    await pagina.evaluate(async (resposta) => {
        supabaseClient.rpc = async (nome, args) => nome === "entregas_motorista"
            ? { data: { motorista: resposta.motorista, entregas: resposta.entregas }, error: null }
            : window.__rpcDeVerdade(nome, args);
        await carregarEntregasMotorista();
    }, RESPOSTA);
    confere("antes do SQL: sem o 📥 nem o 🔁, e a lista volta ao 📋 Hoje", JSON.stringify(await vistas()) === JSON.stringify(["📋 Hoje", "📅 Próximos", "🕘 Anteriores"]) &&
        JSON.stringify(await ids()) === '["1"]' && (await pagina.locator(".btn-passar-motorista").count()) === 0, [await vistas(), await ids()]);

}, { esperar: ".entrega-motorista", largura: 420, altura: 900 });
