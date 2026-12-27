// Agenda: as preferências no perfil (agenda-preferencias.js). As escolhas de cada usuário (👁️ Colunas,
// 🔘 Botões, filtros, etapas, ⚙️ Campos, a coluna que ordena) vêm do banco ao abrir, antes de a
// agenda ler (a lista é buscada junto, sem esperar por elas, e a tela espera as duas), e cada
// mudança sobe sozinha um segundo depois (várias seguidas sobem juntas; saindo da
// página, sobe na hora). A largura das colunas fica só no navegador. Sem internet a mudança fica
// marcada e, ao abrir de novo, o navegador vale e sobe; sem linha no banco, as do navegador sobem;
// o banco que não responde em 3 s não segura a agenda;
// o que o banco não tem sobe junto; sem a tabela (antes do SQL), segue só no navegador, sem erro.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

const agendamentos = [
    { id: 1, tipo: "Entrega", status: "Confirmado", data: dia(1), horario: "08:00", plataforma: "WTE14R001", cliente: "Gama",
        destino_endereco: "Rua Z, Itajaí/SC", transportadora: "Trans A", motorista: "João", card: "CARD-1", frete: 300, frete_conta: "nossa", prazos_pagamento: [] }
];

// o perfil do usuário do login falso (u1), feito em outro aparelho
const doPerfil = {
    agendaColunasVisiveis: { expedicao: { motorista: false }, transportador: { motorista: false } },
    agendaCamposForm: { ordem: {}, ocultos: ["card"] }
};

// o perfil chega depois da lista (que vem na hora): a tela tem que esperar por ele
const ATRASO_PREFERENCIAS_MS = 700;

const tabelas = { agendamentos, preferencias_usuario: [{ usuario: "u1", dados: doPerfil }], "atraso:preferencias_usuario": ATRASO_PREFERENCIAS_MS };

abrirPagina("agenda.html", tabelas, async ({ pagina, confere }) => {

    const local = (chave) => pagina.evaluate((nome) => JSON.parse(localStorage.getItem(nome) || "null"), chave);
    const pendente = () => pagina.evaluate(() => localStorage.getItem("agendaPreferenciasPendentes:u1"));
    const subidas = () => pagina.evaluate(() => window.__prefs);
    const esperarSubir = () => pagina.waitForTimeout(1300);

    // ---------- ao abrir: a lista vem junto com o perfil, e o perfil do banco vale ----------
    const consultas = await pagina.evaluate(() => window.__consultas);
    const doPerfilEm = consultas.find(c => c.tabela === "preferencias_usuario")?.em;
    const daListaEm = consultas.find(c => c.tabela === "agendamentos")?.em;
    confere("a lista é buscada junto com as preferências do perfil, sem esperar elas chegarem",
        doPerfilEm !== undefined && daListaEm !== undefined && daListaEm < doPerfilEm + ATRASO_PREFERENCIAS_MS, { doPerfilEm, daListaEm });
    confere("abriu com as do perfil, que chegaram depois da lista: a coluna Motorista escondida (e guardada no navegador)",
        await pagina.evaluate(() => !colunaLigada(COLUNAS_TRANSPORTADOR.find(coluna => coluna.id === "motorista"))) &&
        !(await pagina.isVisible("tr.ag-item [data-coluna='motorista']")) &&
        JSON.stringify(await local("agendaColunasVisiveis:u1")) === JSON.stringify(doPerfil.agendaColunasVisiveis));
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("o ⚙️ Campos também: o Card escondido no formulário",
        await pagina.evaluate(() => $("agCard").closest(".etapa-grade > *").classList.contains("oculto-usuario")));
    confere("o que veio do banco não sobe de volta nem fica marcado", (await pendente()) === null);

    // daqui em diante o banco é este: guarda cada gravação e responde o que o teste mandar
    await pagina.evaluate(() => {
        window.__prefs = [];
        window.__erroPrefs = null;
        window.__respostaPrefs = { data: [], error: null };
        const original = supabaseClient.from.bind(supabaseClient);
        supabaseClient.from = (tabela) => tabela !== "preferencias_usuario" ? original(tabela) : {
            upsert: (linha, opcoes) => {
                window.__prefs.push({ linha: JSON.parse(JSON.stringify(linha)), opcoes });
                return Promise.resolve({ error: window.__erroPrefs });
            },
            select: () => ({ eq: () => ({ limit: () => Promise.resolve(window.__respostaPrefs) }) })
        };
    });

    // ---------- mudou: sobe um segundo depois, com tudo do perfil ----------
    await pagina.evaluate(() => mostrarCampoForm("obsEntrega", false));
    confere("mudou: fica marcado e ainda não subiu (espera juntar)", (await pendente()) === "1" && (await subidas()).length === 0);
    await esperarSubir();
    let subiu = await subidas();
    confere("um segundo depois sobe: a linha do usuário, com as escolhas do perfil",
        subiu.length === 1 && subiu[0].linha.usuario === "u1" && subiu[0].opcoes?.onConflict === "usuario" &&
        JSON.stringify(subiu[0].linha.dados.agendaCamposForm.ocultos) === '["card","obsEntrega"]' &&
        JSON.stringify(subiu[0].linha.dados.agendaColunasVisiveis) === JSON.stringify(doPerfil.agendaColunasVisiveis), subiu);
    confere("subiu: a marca sai", (await pendente()) === null);

    // ---------- várias seguidas: uma gravação só ----------
    await pagina.evaluate(() => { mostrarCampoForm("nfRemessa", false); mostrarCampoForm("nfRetorno", false); mostrarCampoForm("obsEntrega", true); });
    await esperarSubir();
    subiu = await subidas();
    confere("três mudanças seguidas sobem juntas, numa gravação",
        subiu.length === 2 && JSON.stringify(subiu[1].linha.dados.agendaCamposForm.ocultos) === '["card","nfRemessa","nfRetorno"]', subiu.map(s => s.linha.dados.agendaCamposForm));

    // ---------- a largura das colunas fica no navegador ----------
    await pagina.evaluate(() => gravarLocalJSON(chaveLarguras(), { transportador: { cliente: 300 } }));
    await esperarSubir();
    confere("a largura das colunas (depende da tela) não sobe", (await subidas()).length === 2 && (await pendente()) === null);

    // ---------- saindo da página: sobe na hora ----------
    await pagina.evaluate(() => {
        mostrarCampoForm("nfRetorno", true);
        Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
        Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    });
    await pagina.waitForTimeout(100);
    confere("trocou de aba (ou de aplicativo) com mudança esperando: sobe sem esperar o segundo", (await subidas()).length === 3);

    // ---------- sem internet: fica marcado e, ao abrir de novo, o navegador vale ----------
    await pagina.evaluate(() => { window.__erroPrefs = { message: "Failed to fetch" }; mostrarCampoForm("emails", false); });
    await esperarSubir();
    confere("não subiu (sem internet): a marca fica", (await subidas()).length === 4 && (await pendente()) === "1");
    await pagina.evaluate(() => {
        window.__erroPrefs = null;
        window.__respostaPrefs = { data: [{ dados: { agendaCamposForm: { ordem: {}, ocultos: [] } } }], error: null };
    });
    await pagina.evaluate(() => baixarPreferenciasAgenda());
    await pagina.waitForTimeout(100);
    subiu = await subidas();
    confere("abrindo de novo com a marca: o do navegador vale (não troca pelo do banco) e sobe",
        subiu.length === 5 && subiu[4].linha.dados.agendaCamposForm.ocultos.includes("emails") &&
        (await local("agendaCamposForm:u1")).ocultos.includes("emails") && (await pendente()) === null, subiu[4]?.linha.dados);

    // ---------- sem marca: o banco vale, e o que ele não tem sobe junto ----------
    await pagina.evaluate(() => { window.__respostaPrefs = { data: [{ dados: { agendaCamposForm: { ordem: {}, ocultos: ["contato"] } } }], error: null }; });
    await pagina.evaluate(() => baixarPreferenciasAgenda());
    await pagina.waitForTimeout(100);
    subiu = await subidas();
    confere("o banco vale: o ⚙️ Campos do banco passa para o navegador",
        JSON.stringify((await local("agendaCamposForm:u1")).ocultos) === '["contato"]', await local("agendaCamposForm:u1"));
    confere("o que só o navegador tem (as 👁️ Colunas) sobe junto com o do banco",
        subiu.length === 6 && JSON.stringify(subiu[5].linha.dados.agendaCamposForm.ocultos) === '["contato"]' && !!subiu[5].linha.dados.agendaColunasVisiveis, subiu[5]?.linha.dados);

    // ---------- a 1ª vez (sem linha no banco): as do navegador sobem ----------
    await pagina.evaluate(() => { window.__respostaPrefs = { data: [], error: null }; });
    await pagina.evaluate(() => baixarPreferenciasAgenda());
    await pagina.waitForTimeout(100);
    confere("sem linha no banco: as do navegador sobem", (await subidas()).length === 7);

    // ---------- o banco não responde: a agenda espera só 3 s (TEMPO_LIMITE_PREFERENCIAS_MS) ----------
    const espera = await pagina.evaluate(async () => {
        window.__respostaPrefs = { then(){} };
        const inicio = performance.now();
        await Promise.race([baixarPreferenciasAgenda(), new Promise(pronto => setTimeout(pronto, 8000))]);
        return Math.round(performance.now() - inicio);
    });
    confere("o banco não responde: a agenda espera só 3 s pelas preferências (depois, valem as do navegador)", espera >= 2900 && espera < 6000, espera);

    // ---------- sem a tabela (antes do SQL): só no navegador, sem erro ----------
    await pagina.evaluate(() => {
        window.__respostaPrefs = { data: null, error: { code: "PGRST205", message: "Could not find the table 'public.preferencias_usuario' in the schema cache" } };
    });
    await pagina.evaluate(() => baixarPreferenciasAgenda());
    await pagina.evaluate(() => mostrarCampoForm("contato", true));
    await esperarSubir();
    confere("sem a tabela: não tenta subir, a escolha fica no navegador (e marcada para quando o SQL rodar)",
        (await subidas()).length === 7 && !(await local("agendaCamposForm:u1")).ocultos.includes("contato") && (await pendente()) === "1");
    await pagina.evaluate(() => fecharModalAgenda());
});
