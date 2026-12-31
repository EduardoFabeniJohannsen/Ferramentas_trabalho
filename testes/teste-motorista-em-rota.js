// Minhas entregas: o Em rota automático (ficarEmRotaPelaFoto, fotos-momentos.js). A foto do 1º
// momento da máquina (📷 Carregando na W Rental), em qualquer dia (no do serviço, na que ele carrega
// hoje para entregar amanhã e na de daqui a dois dias, que ele entrega antes), chama a servico_em_rota
// do banco: o toast diz que o serviço está Em rota e o selo do A confirmar sai do cartão. Não chama:
// na foto de descarregar, no concluído, no cancelado, no sem data e no que tem frete frustrado. Sem o SQL (o banco recusa), a foto fica enviada e só o aviso no console. Banco
// simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

const entrega = (id, horario, extra = {}) => ({ id, data: dia(0), horario, tipo: "Entrega", status: "Confirmado", plataforma: `WAE18R00${id}`, cliente: `Cliente ${id}`,
    destino_nome: `Obra ${id}`, frustrado_motivo: null, frustrado_em: null, ...extra });

const RESPOSTA = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        entrega(1, "07:00"),
        entrega(2, "08:00", { status: "A confirmar" }),
        // carrega hoje, entrega amanhã
        entrega(3, "09:00", { data: dia(1), data_carregamento: dia(0), horario_carregamento: "17:00" }),
        entrega(4, "10:00")
    ]
};

// o GPS e a permissão de mentira (a foto sobe com o local na hora)
const gpsFalso = () => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok){ setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10); return 1; },
        clearWatch(){},
        getCurrentPosition(){}
    } });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => Object.assign(new EventTarget(), { state: "granted" }) } });
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 8000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { "rpc:entregas_motorista": RESPOSTA, "rpc:servico_em_rota": { status: "Em rota", mudou: true } }, async ({ pagina, confere }) => {

    const chamadas = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "servico_em_rota").map(([, args]) => args.p_agendamento_id));
    const toast = () => pagina.innerText("#toast");
    const selo = (id) => pagina.locator(`#listaMotorista .entrega-motorista[data-id="${id}"] .status-motorista`).allTextContents();
    // tira a foto de um momento e espera subir (o envio acaba e o toast diz)
    const tirar = async (id, marca) => {
        const enviadas = await pagina.evaluate(() => window.__enviados.length);
        await pagina.evaluate(() => { document.getElementById("toast").innerText = ""; });
        const seletor = `.fotos-motorista[data-agendamento="${id}"] .foto-maquina[data-marca="${marca}"]`;
        await esperar(pagina, (seletor) => !!document.querySelector(seletor), seletor);
        // (o botão fica no Passo a passo do serviço aberto)
        await pagina.evaluate((id) => abrirServicoMotorista(id), id);
        const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click(seletor)]);
        await escolha.setFiles({ name: "maquina.png", mimeType: "image/png", buffer: PNG });
        return esperar(pagina, ([n, id]) => window.__enviados.length > n && !enviosFotosMotorista.has(id) && document.getElementById("toast").innerText.includes("Foto enviada"), [enviadas, id]);
    };

    // ---------- Confirmado, no dia: a de carregar põe Em rota ----------
    await tirar(1, "carga");
    confere("📷 Carregando na W Rental no dia do serviço: chama a servico_em_rota com o serviço", JSON.stringify(await chamadas()) === "[1]", await chamadas());
    confere("o toast diz que o serviço está Em rota", (await toast()).includes("Foto enviada · 🚚 serviço Em rota"), await toast());
    confere("o serviço fica Em rota na página", await pagina.evaluate(() => entregaDoMotorista(1).status) === "Em rota");

    // ---------- A confirmar: também muda, e o selo sai ----------
    const seloAntes = await selo(2);
    await tirar(2, "carga");
    const seloDepois = await selo(2);
    confere("A confirmar também vira Em rota: o selo do A confirmar sai do cartão",
        JSON.stringify(await chamadas()) === "[1,2]" && JSON.stringify(seloAntes) === '["A confirmar"]' && seloDepois.length === 0, [await chamadas(), seloAntes, seloDepois]);

    // ---------- antes do dia do serviço: também (carregou, saiu) ----------
    await tirar(3, "carga");
    confere("carregando hoje para entregar amanhã: também chama e fica Em rota",
        JSON.stringify(await chamadas()) === "[1,2,3]" && (await toast()).includes("Foto enviada · 🚚 serviço Em rota") && await pagina.evaluate(() => entregaDoMotorista(3).status) === "Em rota",
        [await chamadas(), await toast()]);
    const antesDoDia = await pagina.evaluate(async (depois) => {
        const item = { id: 17, status: "Confirmado", data: depois };
        return { mudou: await ficarEmRotaPelaFoto(item, "carga"), status: item.status };
    }, dia(2));
    confere("a de daqui a dois dias, sem carregamento marcado (ele entrega antes): também fica Em rota",
        antesDoDia.mudou === true && antesDoDia.status === "Em rota" && JSON.stringify(await chamadas()) === "[1,2,3,17]", [antesDoDia, await chamadas()]);

    // ---------- não chama ----------
    await tirar(4, "descarga");
    confere("a foto de descarregar não chama", JSON.stringify(await chamadas()) === "[1,2,3,17]" && !(await toast()).includes("Em rota"), [await chamadas(), await toast()]);

    const semChamar = await pagina.evaluate(async (hoje) => {
        const casos = {
            concluido: { id: 11, status: STATUS_CONCLUIDO, data: hoje },
            cancelado: { id: 12, status: "Cancelado", data: hoje },
            emRota: { id: 13, status: "Em rota", data: hoje },
            frustrado: { id: 14, status: "Confirmado", data: hoje, frustrado_motivo: "Cliente fechado" },
            semData: { id: 15, status: "Confirmado", data: null },
            semAgendamento: null
        };
        const resultado = {};
        for(const [nome, item] of Object.entries(casos)) resultado[nome] = await ficarEmRotaPelaFoto(item, "carga");
        return resultado;
    }, dia(0));
    confere("concluído, cancelado, já Em rota, com frete frustrado ou sem data: não chama",
        Object.values(semChamar).every(mudou => mudou === false) && JSON.stringify(await chamadas()) === "[1,2,3,17]", [semChamar, await chamadas()]);

    // ---------- sem o SQL: a foto fica, sem o Em rota ----------
    const semSql = await pagina.evaluate(async (hoje) => {
        const deVerdade = supabaseClient.rpc;
        const avisos = [];
        const warn = console.warn;
        console.warn = (...partes) => avisos.push(partes.map(String).join(" "));
        supabaseClient.rpc = async (nome, args) => nome === "servico_em_rota"
            ? { data: null, error: { code: "PGRST202", message: "Could not find the function public.servico_em_rota" } }
            : deVerdade(nome, args);
        const item = { id: 16, status: "Confirmado", data: hoje };
        const mudou = await ficarEmRotaPelaFoto(item, "carga");
        supabaseClient.rpc = deVerdade;
        console.warn = warn;
        return { mudou, status: item.status, avisos };
    }, dia(0));
    confere("sem o SQL: não muda e só avisa no console", semSql.mudou === false && semSql.status === "Confirmado" &&
        semSql.avisos.some(texto => texto.includes("Não deu para pôr o serviço Em rota")), semSql);

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(gpsFalso) });
