// Agenda: Email de agendamento da coleta (uma das opções do menu ✉️ da coleta; o menu é testado
// em teste-agenda-email-confirmacao.js). O texto do modelo real (coleta de 18/11/2026 no Balneário Shopping) sai igual;
// cliente sem Inscrição Estadual troca as instruções da NF de devolução pelo aviso de que a W
// Rental emite. A janela: preenchida pela coleta (endereço do Sisloc arrumado, CONFIRMAR vira
// "A confirmar"), alertas, prévia, cópias (assunto e email formatado) e o Esc. O número do contrato
// do assunto é a ficha de locação (a da coleta ou a da entrega da máquina; sem ela, o marcador e o
// alerta). O Agendamento da troca (troca técnica) na mesma janela: a data da troca, a máquina a
// entregar e a a coletar (as duas no assunto), o local da entrega, sem a da bateria e a do diesel,
// e a janela volta a ser a da coleta depois. Banco simulado:
// nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const dia = (n) => {
    const data = new Date();
    data.setDate(data.getDate() + n);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
};
const br = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const base = { status: "Concluído", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [], periodo: "28 dias" };

const linhas = [
    // o exemplo do email real (com a data daqui a 3 dias)
    { ...base, id: 1, tipo: "Coleta", data: dia(3), horario: "23:00", plataforma: "WTE14L039 + WTE14L060", cliente: "Balneario Shopping Center Ltda",
        origem_nome: "Balneário Shopping", origem_endereco: "Av. Santa Catarina, 1 - Estados, Balneário Camboriú - SC, 88339-005", ficha_locacao: "7788" },
    // endereço do Sisloc, horário a confirmar, uma máquina, data que já passou
    { ...base, id: 2, tipo: "Coleta", data: dia(-1), horario: "CONFIRMAR", plataforma: "WAE18R009", cliente: "Gama Obras",
        origem_endereco: "R PRESIDENTE COSTA E SILVA Numero: 740 Complemento: - Bairro: TESTO REGA Cidade: POMERODE Estado: SC" },
    { ...base, id: 3, tipo: "Entrega", data: dia(-20), periodo: "25 dias", plataforma: "WTE8C15", cliente: "Diagonal Tecidos", destino_nome: "Diagonal", ficha_locacao: "3300" },
    // a troca técnica: leva a WTE12C001 e traz a WAD16060 (com defeito) do mesmo local, o do cliente (a entrega)
    { ...base, id: 4, tipo: "Troca técnica", data: dia(2), plataforma: "WTE12C001", plataforma_recolha: "WAD16060", cliente: "Delta Troca",
        destino_nome: "Obra Delta", destino_endereco: "R DAS FLORES Numero: 100 Complemento: - Bairro: CENTRO Cidade: BLUMENAU Estado: SC", ficha_locacao: "6600" }
];

const clienteFalso = `
window.supabase = { createClient(){
    const linhas = ${JSON.stringify(linhas)};
    const consulta = (tabela) => {
        let inicio = 0;
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    const data = inicio !== 0 ? [] : tabela === "agendamentos" ? linhas : tabela === "transportadoras" ? [{ id: 1, nome: "Trans A" }] : [];
                    return (ok) => ok({ data, error: null, count: data.length });
                }
                if(nome === "range") return (a) => { inicio = a; return q; };
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: [], error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok" }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(true); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "agenda"; }
function nomeArquivoAtual(){ return "agenda.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1400, height: 1000 } });
    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
        if(url.hostname !== "agenda.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });
    // o que foi copiado (texto e HTML)
    await contexto.addInitScript(() => {
        window.__copiado = null;
        window.__copiadoHtml = null;
        // o teste roda sem https, onde o navegador não tem o ClipboardItem (no site tem)
        window.ClipboardItem = class { constructor(itens){ this.itens = itens; } async getType(tipo){ return this.itens[tipo]; } };
        Object.defineProperty(navigator, "clipboard", { value: {
            writeText: async (texto) => { window.__copiado = texto; },
            write: async (itens) => {
                window.__copiadoHtml = await (await itens[0].getType("text/html")).text();
                window.__copiado = await (await itens[0].getType("text/plain")).text();
            }
        } });
    });
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Valor salvo inválido/.test(m.text())) erros.push(m.text()); });
    await pagina.goto("http://agenda.test/agenda.html");
    await pagina.click("#btnModoTransportador");
    // os emails são de agendamentos concluídos dias antes: abre os dias anteriores (agenda-dias-anteriores.js)
    await pagina.click("button.btn-dias-anteriores");
    await pagina.waitForSelector("tr.ag-item");
    await pagina.waitForTimeout(50);

    // espera a página (sem waitForFunction: a CSP da agenda bloqueia)
    const esperar = async (condicao) => {
        for(let vez = 0; vez < 60; vez++){
            if(await pagina.evaluate(condicao)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    // ---------- o texto do exemplo real ----------
    const exemplo = await pagina.evaluate(() => {
        const dados = {
            cliente: "Balneario Shopping Center Ltda", data: "2026-11-18", horario: "23:00",
            equipamentos: equipamentosColeta("WTE14L039 + WTE14L060"),
            local: "Balneário Shopping", endereco: "Av. Santa Catarina, 1 - Estados, Balneário Camboriú - SC, 88339-005",
            semIe: false
        };
        const campos = camposEmailColeta(dados);
        const semIe = camposEmailColeta({ ...dados, semIe: true });
        const uma = camposEmailColeta({ ...dados, equipamentos: "WAE18R009", horario: "confirmar" });
        const perigoso = htmlEmailColeta(camposEmailColeta({ ...dados, local: "<b>Obra</b>" }));
        return {
            assunto: assuntoEmailColeta(campos), texto: textoEmailColeta(campos), html: htmlEmailColeta(campos),
            semIe: textoEmailColeta(semIe), semIeHtml: htmlEmailColeta(semIe),
            uma: textoEmailColeta(uma).split("\n").slice(2, 4),
            varias: equipamentosColeta("2x WTE12 + WAE18R001"),
            // bateria (🔋) e diesel (⛽) conforme o motor das máquinas
            motor: Object.fromEntries(["WTE14L039 / WAE18R009", "WAD16060", "2x WTLD25", "WTE12 / WAD16060", "WQ8", "WTE12 / máquina", ""].map(equipamentos => {
                const texto = textoEmailColeta(camposEmailColeta({ ...dados, equipamentos }));
                return [equipamentos, (texto.includes("🔋 Equipamentos elétricos") ? "🔋" : "") + (texto.includes("⛽ Equipamentos a diesel") ? "⛽" : "")];
            })),
            dieselHtml: htmlEmailColeta(camposEmailColeta({ ...dados, equipamentos: "WAD16060" })),
            perigoso: perigoso.includes("&lt;b&gt;Obra&lt;/b&gt;") && !perigoso.includes("<b>Obra</b>")
        };
    });
    // o modelo que o pessoal usa, com o dia da semana escrito certo ("Quarta-feira") e
    // os itens com • (no Outlook eram marcadores de lista)
    const esperado = [
        "⚠️ Instruções para Coleta do Equipamento",
        "📅 Data da coleta: 18/11/2026 – Quarta-feira",
        "🕒 Horário previsto: 23:00",
        "🚜Equipamentos: WTE14L039 / WTE14L060",
        "",
        "📍Local: Balneário Shopping",
        "📍Endereço: Av. Santa Catarina, 1 - Estados, Balneário Camboriú - SC, 88339-005",
        "",
        "• Para garantir agilidade, segurança e evitar contratempos no momento da retirada, solicitamos atenção às orientações abaixo:",
        "🚛 Acesso para o caminhão",
        "• Deixar a máquina em local que permita fácil aproximação e manobra do caminhão transportador.",
        "",
        "📍 Localização clara dentro da obra",
        "• Informar previamente o ponto exato onde o equipamento estará disponível.",
        "• Em obras de grande porte, é indispensável que a equipe responsável saiba indicar corretamente a localização da máquina.",
        "",
        "🔋 Equipamentos elétricos",
        "• Devem ser devolvidos com carga na bateria.",
        "",
        "O não atendimento das orientações acima poderá gerar atrasos e custos adicionais por reprogramação.",
        "",
        "⚠️ Instruções para Emissão de Nota Fiscal",
        "🚫 ATENÇÃO",
        "• A nota de retorno deve referenciar no campo de observação a nota de remessa do equipamento exemplo \"REF NF 018908\"",
        "",
        "⚠️ CFOP aceitos para NF de devolução:",
        "• CFOP 5.909 – Retorno de bem recebido por conta de contrato de comodato.",
        "• CFOP 6.909 – Retorno de bem recebido por conta de contrato de comodato ou locação.",
        "",
        "📎 NF DE REMESSA EM ANEXO",
        "• Encaminharemos em anexo a Nota Fiscal de Remessa para auxiliar na correta emissão da NF de Devolução"
    ].join("\n");
    confere("corpo: o modelo do email real", exemplo.texto === esperado, exemplo.texto);
    confere("assunto: no padrão do da renovação, com os marcadores", exemplo.assunto === "AGENDAMENTO DE COLETA -> NÚMEROCONTRATO ( WTE14L039 / WTE14L060 ) -> NÚMERO - BALNEARIO SHOPPING CENTER LTDA", exemplo.assunto);
    const fimSemIe = "\n\n⚠️ Nota Fiscal de Retorno\n• Como o cliente não possui Inscrição Estadual, a NF de Retorno será emitida pela W Rental: não é necessário emitir a NF de devolução.";
    confere("sem Inscrição Estadual: no lugar das instruções da NF, a W Rental emite", exemplo.semIe === esperado.slice(0, esperado.indexOf("\n\n⚠️ Instruções para Emissão")) + fimSemIe && !exemplo.semIeHtml.includes("CFOP"), exemplo.semIe.slice(-400));
    confere("uma máquina: Equipamento; CONFIRMAR vira A confirmar", JSON.stringify(exemplo.uma) === JSON.stringify(["🕒 Horário previsto: A confirmar", "🚜Equipamento: WAE18R009"]), exemplo.uma);
    confere("bateria e diesel: só elétricas, só a bateria; só a diesel, só o diesel; misturadas ou desconhecidas, as duas",
        JSON.stringify(exemplo.motor) === JSON.stringify({ "WTE14L039 / WAE18R009": "🔋", "WAD16060": "⛽", "2x WTLD25": "⛽", "WTE12 / WAD16060": "🔋⛽", "WQ8": "🔋⛽", "WTE12 / máquina": "🔋⛽", "": "🔋⛽" }), exemplo.motor);
    confere("HTML: só a diesel, sem a da bateria", exemplo.dieselHtml.includes("<b>⛽ Equipamentos a diesel</b>") && !exemplo.dieselHtml.includes("Equipamentos elétricos"));
    confere("quantidade fica junto da máquina", exemplo.varias === "2x WTE12 / WAE18R001", exemplo.varias);
    confere("HTML: Calibri 11, data e horário em amarelo, títulos em negrito", exemplo.html.includes("font-family:Calibri,sans-serif;font-size:11pt") && exemplo.html.includes('<span style="background:yellow">18/11/2026 – Quarta-feira</span>') && exemplo.html.includes('<span style="background:yellow">23:00</span>') && exemplo.html.includes("<b>🚛 Acesso para o caminhão</b>") && exemplo.html.includes("<b>📎 NF DE REMESSA EM ANEXO</b>"));
    confere("HTML: o que vem da agenda entra como texto", exemplo.perigoso);
    // o HTML tem as mesmas linhas do texto (as em branco também)
    const linhasHtml = await pagina.evaluate((html) => { const div = document.createElement("div"); div.innerHTML = html; return [...div.querySelectorAll("p")].map(p => p.textContent.replace(/ /g, " ").trim()).join("\n"); }, exemplo.html);
    confere("HTML: as mesmas linhas do texto", linhasHtml === esperado, linhasHtml);

    // ---------- o da troca técnica: leva uma e traz a outra, do mesmo local ----------
    const troca = await pagina.evaluate(() => {
        const dados = {
            tipo: "troca", cliente: "Delta Troca", data: "2026-11-18", horario: "08:00",
            equipamentos: "WTE12C001", recolha: "WAD16060",
            local: "Obra Delta", endereco: "Rua das Flores, 100 - Centro, Blumenau - SC", semIe: false
        };
        const campos = camposEmailColeta(dados);
        const varias = camposEmailColeta({ ...dados, equipamentos: equipamentosColeta("2x WTE12 + WAE18R001"), recolha: "WTE12C002 / WTE12C003" });
        return {
            assunto: assuntoEmailColeta(campos), texto: textoEmailColeta(campos), html: htmlEmailColeta(campos),
            varias: textoEmailColeta(varias).split("\n").slice(3, 5), assuntoVarias: assuntoEmailColeta(varias),
            semIe: textoEmailColeta(camposEmailColeta({ ...dados, semIe: true })),
            // a recolha só vale na troca (a coleta não leva nada)
            coletaComRecolha: textoEmailColeta(camposEmailColeta({ ...dados, tipo: "coleta" })).split("\n").slice(0, 5)
        };
    });
    const esperadoTroca = [
        "⚠️ Instruções para Troca do Equipamento",
        "📅 Data da troca: 18/11/2026 – Quarta-feira",
        "🕒 Horário previsto: 08:00",
        "🚜Equipamento a entregar: WTE12C001",
        "🚜Equipamento a coletar: WAD16060",
        "",
        "📍Local: Obra Delta",
        "📍Endereço: Rua das Flores, 100 - Centro, Blumenau - SC",
        "",
        "• Para garantir agilidade, segurança e evitar contratempos no momento da troca, solicitamos atenção às orientações abaixo:",
        "🚛 Acesso para o caminhão",
        "• Deixar a máquina em local que permita fácil aproximação e manobra do caminhão transportador.",
        "",
        "📍 Localização clara dentro da obra",
        "• Informar previamente o ponto exato onde o equipamento estará disponível.",
        "• Em obras de grande porte, é indispensável que a equipe responsável saiba indicar corretamente a localização da máquina.",
        "",
        // daqui para baixo, o mesmo da coleta (as instruções da NF de devolução da que volta)
        esperado.slice(esperado.indexOf("O não atendimento"))
    ].join("\n");
    confere("troca: a data da troca, a máquina a entregar e a a coletar; sem a da bateria e a do diesel (a que volta é a com defeito); a NF de devolução como na coleta", troca.texto === esperadoTroca, troca.texto);
    confere("troca: o assunto com as duas máquinas (a que vai e a que volta)", troca.assunto === "AGENDAMENTO DE TROCA -> NÚMEROCONTRATO ( WTE12C001 / WAD16060 ) -> NÚMERO - DELTA TROCA", troca.assunto);
    confere("troca com várias máquinas: Equipamentos a entregar e a coletar, e todas no assunto",
        JSON.stringify(troca.varias) === JSON.stringify(["🚜Equipamentos a entregar: 2x WTE12 / WAE18R001", "🚜Equipamentos a coletar: WTE12C002 / WTE12C003"]) &&
        troca.assuntoVarias.includes("( 2x WTE12 / WAE18R001 / WTE12C002 / WTE12C003 )"), [troca.varias, troca.assuntoVarias]);
    confere("troca sem Inscrição Estadual: o aviso de que a W Rental emite, como na coleta", troca.semIe.endsWith(fimSemIe) && !troca.semIe.includes("CFOP"), troca.semIe.slice(-200));
    confere("coleta não usa a recolha", JSON.stringify(troca.coletaComRecolha) === JSON.stringify(["⚠️ Instruções para Coleta do Equipamento", "📅 Data da coleta: 18/11/2026 – Quarta-feira", "🕒 Horário previsto: 08:00", "🚜Equipamento: WTE12C001", ""]), troca.coletaComRecolha);
    const linhasHtmlTroca = await pagina.evaluate((html) => { const div = document.createElement("div"); div.innerHTML = html; return [...div.querySelectorAll("p")].map(p => p.textContent.replace(/\u00a0/g, " ").trim()).join("\n"); }, troca.html);
    confere("troca: o HTML tem as mesmas linhas do texto, com o título e as máquinas em negrito", linhasHtmlTroca === esperadoTroca && troca.html.includes("<b>⚠️ Instruções para Troca do Equipamento</b>") && troca.html.includes("<b>🚜Equipamento a coletar:</b> WAD16060") && troca.html.includes('<span style="background:yellow">08:00</span>'), linhasHtmlTroca);

    // ---------- o botão ----------
    const botao = (cliente) => pagina.locator("tr.ag-item", { hasText: cliente }).locator(".btn-email");
    // o ✉️ abre o menu dos emails (teste-agenda-email-confirmacao.js); o agendamento da coleta é uma das opções
    const abrirEmailColeta = async (cliente, qual = "coleta") => { await botao(cliente).click(); await pagina.click(`#menuEmails [data-email=agendamento-${qual}]`); };
    confere("agendamento da coleta só no ✉️ da coleta (na entrega e na troca técnica, não)",
        await botao("Balneario").isVisible() && (await botao("Balneario").getAttribute("title")).includes("agendamento da coleta") &&
        !(await botao("Diagonal").getAttribute("title")).includes("agendamento da coleta") &&
        !(await botao("Delta Troca").getAttribute("title")).includes("agendamento da coleta"));
    confere("agendamento da troca só no ✉️ da troca técnica",
        (await botao("Delta Troca").getAttribute("title")) === "Emails para o Outlook: agendamento da troca, confirmação de troca" &&
        !(await botao("Balneario").getAttribute("title")).includes("agendamento da troca") &&
        !(await botao("Diagonal").getAttribute("title")).includes("agendamento da troca"), await botao("Delta Troca").getAttribute("title"));

    // ---------- a janela ----------
    await abrirEmailColeta("Balneario");
    await esperar(() => document.getElementById("modalEmailColeta").classList.contains("aberto"));
    const janela = await pagina.evaluate(() => ({
        renovacao: document.getElementById("modalRenovacao").classList.contains("aberto"),
        data: document.getElementById("emailColetaData").value,
        horario: document.getElementById("emailColetaHorario").value,
        equipamentos: document.getElementById("emailColetaEquipamentos").value,
        local: document.getElementById("emailColetaLocal").value,
        endereco: document.getElementById("emailColetaEndereco").value,
        semIe: document.getElementById("emailColetaSemIe").checked,
        assunto: document.getElementById("assuntoEmailColeta").innerText,
        previa: document.getElementById("previaEmailColeta").innerText,
        alertas: document.getElementById("alertasEmailColeta").innerText,
        semana: diaDaSemanaColeta(document.getElementById("emailColetaData").value)
    }));
    confere("abre preenchida pela coleta (data, horário, máquinas, local e endereço da retirada)", !janela.renovacao && janela.data === dia(3) && janela.horario === "23:00" && janela.equipamentos === "WTE14L039 / WTE14L060" && janela.local === "Balneário Shopping" && janela.endereco.startsWith("Av. Santa Catarina") && !janela.semIe, janela);
    confere("prévia com a data e o dia da semana; sem alertas", janela.previa.includes(`Data da coleta: ${br(dia(3))} – ${janela.semana}`) && janela.previa.includes("CFOP 5.909") && janela.alertas === "" && janela.assunto.includes("( WTE14L039 / WTE14L060 )"), [janela.previa.split("\n").slice(0, 3), janela.alertas]);
    confere("o número do contrato é a ficha de locação da coleta", janela.assunto.startsWith("AGENDAMENTO DE COLETA -> 7788 ( WTE14L039"), janela.assunto);
    // coleta sem a ficha: a da entrega que deixou a máquina no cliente
    const daEntrega = await pagina.evaluate(() => contratoConfirmacao({ id: 99, tipo: TIPO_COLETA, data: agendamentos.find(a => a.id === 3).data, plataforma: "WTE8C15" }, "coleta"));
    confere("coleta sem a ficha: a da entrega da máquina", daEntrega === "3300", daEntrega);
    await pagina.screenshot({ path: path.join(saida, "agenda-email-coleta.png") });

    // sem Inscrição Estadual
    await pagina.check("#emailColetaSemIe");
    const previaSemIe = await pagina.innerText("#previaEmailColeta");
    confere("marcar sem Inscrição Estadual troca as instruções da NF", previaSemIe.includes("a NF de Retorno será emitida pela W Rental") && !previaSemIe.includes("CFOP") && !previaSemIe.includes("NF DE REMESSA EM ANEXO"), previaSemIe.slice(-300));
    await pagina.click("#btnCopiarEmailColeta");
    await pagina.waitForTimeout(100);
    let copia = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    confere("copia o email sem IE (formatado e o texto), sem pedir o anexo", copia.html?.includes("background:yellow") && copia.texto.includes("emitida pela W Rental") && !copia.texto.includes("CFOP") && (await pagina.innerText("#toast")) === "Email copiado", [copia.texto?.slice(-200), await pagina.innerText("#toast")]);
    await pagina.uncheck("#emailColetaSemIe");

    // campos editados entram no email
    await pagina.fill("#emailColetaHorario", "14:00");
    await pagina.fill("#emailColetaLocal", "Balneário Shopping - Doca 2");
    const previaEditada = await pagina.innerText("#previaEmailColeta");
    confere("horário e local digitados entram no email", previaEditada.includes("Horário previsto: 14:00") && previaEditada.includes("Local: Balneário Shopping - Doca 2"), previaEditada.split("\n").slice(0, 7));
    confere("coleta de tesouras elétricas: sem a orientação do diesel", previaEditada.includes("Equipamentos elétricos") && !previaEditada.includes("Equipamentos a diesel"));
    await pagina.fill("#emailColetaEquipamentos", "WTE14L039 / WAD16060");
    const previaMisturada = await pagina.innerText("#previaEmailColeta");
    confere("máquina a diesel digitada junto: as duas orientações", previaMisturada.includes("Equipamentos elétricos") && previaMisturada.includes("Equipamentos a diesel"));
    await pagina.fill("#emailColetaEquipamentos", "WTE14L039 / WTE14L060");

    // copiar
    await pagina.click("#btnCopiarAssuntoEmailColeta");
    await pagina.waitForTimeout(100);
    confere("copia o assunto e avisa o que trocar (com a ficha, só o NÚMERO)", (await pagina.evaluate(() => window.__copiado)) === "AGENDAMENTO DE COLETA -> 7788 ( WTE14L039 / WTE14L060 ) -> NÚMERO - BALNEARIO SHOPPING CENTER LTDA" && (await pagina.innerText("#toast")).includes("troque NÚMERO no Outlook"), [await pagina.evaluate(() => window.__copiado), await pagina.innerText("#toast")]);
    await pagina.click("#btnCopiarEmailColeta");
    await pagina.waitForTimeout(100);
    copia = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    confere("copia o email com as instruções da NF e lembra do anexo", copia.html?.includes("CFOP 6.909") && copia.texto.includes("Horário previsto: 14:00") && copia.texto.endsWith("correta emissão da NF de Devolução") && (await pagina.innerText("#toast")).includes("anexe a NF de remessa"), [copia.texto?.slice(-120), await pagina.innerText("#toast")]);

    // sem data: não copia
    await pagina.fill("#emailColetaData", "");
    await pagina.locator("#emailColetaData").dispatchEvent("change");
    confere("sem data: pede a data e não copia", await pagina.isDisabled("#btnCopiarEmailColeta") && await pagina.isDisabled("#btnCopiarAssuntoEmailColeta") && (await pagina.innerText("#previaEmailColeta")).includes("Informe a data da coleta") && (await pagina.innerText("#alertasEmailColeta")).includes("Informe a data da coleta"));

    await pagina.keyboard.press("Escape");
    confere("Esc fecha", !(await pagina.isVisible("#modalEmailColeta")));

    // ---------- endereço do Sisloc, horário a confirmar, data que passou ----------
    await abrirEmailColeta("Gama Obras");
    await esperar(() => document.getElementById("modalEmailColeta").classList.contains("aberto"));
    const gama = await pagina.evaluate(() => ({
        endereco: document.getElementById("emailColetaEndereco").value,
        previa: document.getElementById("previaEmailColeta").innerText,
        alertas: document.getElementById("alertasEmailColeta").innerText,
        assunto: document.getElementById("assuntoEmailColeta").innerText
    }));
    confere("sem a ficha de locação (nem a da entrega): o marcador e o alerta", gama.assunto.startsWith("AGENDAMENTO DE COLETA -> NÚMEROCONTRATO (") && gama.alertas.includes("Sem o número da ficha de locação"), gama);
    confere("endereço do Sisloc arrumado e CONFIRMAR como A confirmar", gama.endereco === "R Presidente Costa e Silva, 740 - Testo Rega, Pomerode/SC" && gama.previa.includes("Horário previsto: A confirmar") && gama.previa.includes("Equipamento: WAE18R009"), gama);
    confere("data que passou e local em branco: avisa", gama.alertas.includes("A data da coleta já passou") && gama.alertas.includes("Em branco: Local"), gama.alertas);
    await pagina.click("#modalEmailColeta .btn-fechar");
    confere("× fecha", !(await pagina.isVisible("#modalEmailColeta")));

    // ---------- a janela na troca técnica ----------
    const lerJanela = () => pagina.evaluate(() => ({
        titulo: document.getElementById("tituloEmailColeta").innerText,
        rotuloData: document.getElementById("rotuloEmailColetaData").innerText,
        rotuloEquipamentos: document.getElementById("rotuloEmailColetaEquipamentos").innerText,
        comRecolha: document.getElementById("blocoEmailColetaRecolha").style.display !== "none",
        data: document.getElementById("emailColetaData").value,
        equipamentos: document.getElementById("emailColetaEquipamentos").value,
        recolha: document.getElementById("emailColetaRecolha").value,
        local: document.getElementById("emailColetaLocal").value,
        endereco: document.getElementById("emailColetaEndereco").value,
        assunto: document.getElementById("assuntoEmailColeta").innerText,
        previa: document.getElementById("previaEmailColeta").innerText,
        alertas: document.getElementById("alertasEmailColeta").innerText
    }));
    await abrirEmailColeta("Delta Troca", "troca");
    await esperar(() => document.getElementById("modalEmailColeta").classList.contains("aberto"));
    const janelaTroca = await lerJanela();
    confere("troca: a janela diz troca, com a máquina a entregar e a a coletar",
        janelaTroca.titulo === "✉️ Email de agendamento da troca" && janelaTroca.rotuloData === "Data da troca" && janelaTroca.rotuloEquipamentos === "Equipamentos a entregar" &&
        janelaTroca.comRecolha && janelaTroca.equipamentos === "WTE12C001" && janelaTroca.recolha === "WAD16060" && janelaTroca.data === dia(2), janelaTroca);
    confere("troca: o local e o endereço são os da entrega (a do Sisloc arrumado), onde a máquina com defeito é recolhida", janelaTroca.local === "Obra Delta" && janelaTroca.endereco === "R das Flores, 100 - Centro, Blumenau/SC", [janelaTroca.local, janelaTroca.endereco]);
    confere("troca: o assunto com a ficha da troca e as duas máquinas; sem alertas", janelaTroca.assunto === "AGENDAMENTO DE TROCA -> 6600 ( WTE12C001 / WAD16060 ) -> NÚMERO - DELTA TROCA" && janelaTroca.alertas === "", [janelaTroca.assunto, janelaTroca.alertas]);
    confere("troca: a prévia com a data da troca e as duas máquinas, sem a da bateria e a do diesel",
        janelaTroca.previa.includes(`Data da troca: ${br(dia(2))}`) && janelaTroca.previa.includes("Equipamento a entregar: WTE12C001") && janelaTroca.previa.includes("Equipamento a coletar: WAD16060") &&
        !janelaTroca.previa.includes("Equipamentos a diesel") && !janelaTroca.previa.includes("Equipamentos elétricos") && janelaTroca.previa.includes("CFOP 5.909"), janelaTroca.previa.split("\n").slice(0, 6));
    await pagina.screenshot({ path: path.join(saida, "agenda-email-troca.png") });
    // troca sem a ficha: a de quem deixou a máquina que volta (o mesmo contrato)
    const trocaSemFicha = await pagina.evaluate(() => contratoConfirmacao({ id: 98, tipo: TIPO_TROCA_TECNICA, data: agendamentos.find(a => a.id === 4).data, plataforma: "WTE12C009", plataformaRecolha: "WTE8C15" }, "coleta"));
    confere("troca sem a ficha: a da entrega da máquina que volta", trocaSemFicha === "3300", trocaSemFicha);
    await pagina.click("#btnCopiarEmailColeta");
    await pagina.waitForTimeout(100);
    const copiaTroca = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    confere("troca: copia o email e lembra da NF de remessa da máquina que volta", copiaTroca.texto?.startsWith("⚠️ Instruções para Troca do Equipamento") && copiaTroca.html?.includes("Equipamento a coletar") && (await pagina.innerText("#toast")) === "Email copiado: anexe a NF de remessa de WAD16060 no Outlook", [copiaTroca.texto?.slice(0, 60), await pagina.innerText("#toast")]);
    await pagina.fill("#emailColetaRecolha", "");
    await pagina.fill("#emailColetaData", dia(-1));
    await pagina.locator("#emailColetaData").dispatchEvent("change");
    const trocaVazia = await lerJanela();
    confere("troca: data que passou e a máquina a coletar em branco avisam", trocaVazia.alertas.includes("A data da troca já passou") && trocaVazia.alertas.includes("Em branco: Equipamento a coletar") && trocaVazia.assunto.includes("( WTE12C001 )"), [trocaVazia.alertas, trocaVazia.assunto]);
    await pagina.fill("#emailColetaData", "");
    await pagina.locator("#emailColetaData").dispatchEvent("change");
    const trocaSemData = await lerJanela();
    confere("troca sem data: pede a data da troca", trocaSemData.alertas.includes("Informe a data da troca") && trocaSemData.previa.includes("Informe a data da troca para ver o email"), trocaSemData);
    await pagina.keyboard.press("Escape");

    // depois da troca, a coleta volta a ser a coleta
    await abrirEmailColeta("Balneario");
    await esperar(() => document.getElementById("modalEmailColeta").classList.contains("aberto"));
    const deVolta = await lerJanela();
    confere("a coleta depois da troca: o título, os rótulos e sem a máquina a coletar", deVolta.titulo === "✉️ Email de agendamento da coleta" && deVolta.rotuloData === "Data da coleta" && deVolta.rotuloEquipamentos === "Equipamentos" && !deVolta.comRecolha && deVolta.assunto.startsWith("AGENDAMENTO DE COLETA -> 7788 ( WTE14L039 / WTE14L060 )"), deVolta);
    await pagina.keyboard.press("Escape");
    // a entrega não tem o email de agendamento: a janela não abre
    const entregaAbre = await pagina.evaluate(() => { abrirEmailColetaAgenda(agendamentos.find(a => a.id === 3)); return document.getElementById("modalEmailColeta").classList.contains("aberto"); });
    confere("a entrega não abre a janela", !entregaAbre);

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
