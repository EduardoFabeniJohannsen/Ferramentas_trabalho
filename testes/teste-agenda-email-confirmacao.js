// Agenda: o ✉️ da linha (um botão só, com o menu dos emails que valem para o tipo) e os emails de
// confirmação de entrega e de coleta. Os textos dos modelos reais (entrega: WAE16L022, NF de
// remessa 000019125; coleta: WAE1501) saem iguais; mais de uma máquina vai no plural; o nome do
// contato e a NF em branco saem como marcador (NOMECONTATO, NÚMERONF). A coleta da entrega/coleta é
// a máquina que voltou. A troca técnica tem um email só, a 🔄 Confirmação de troca: o da entrega
// (a máquina nova, com a NF) e "E a coleta do equipamento" com a que voltou. A troca de contrato tem as duas: a entrega no
// cliente novo e a coleta no cliente de antes (o da entrega anterior da máquina; sem ela, o local
// de coleta). O número do contrato do assunto é a ficha de locação: a do agendamento ou, na coleta
// da entrega/coleta e da troca de contrato, a de quem deixou a máquina (sem ela, o marcador e o
// alerta). O menu: as opções de cada tipo, fecha com clique
// fora, Esc e clicando de novo. A janela: preenchida, alertas, prévia, cópias, Esc e ×. Banco
// simulado: nada aqui toca o Supabase de produção.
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
    // o exemplo do email real de entrega
    { ...base, id: 1, tipo: "Entrega", data: dia(-1), plataforma: "WAE16L022", cliente: "Weg Tintas Ltda", destino_nome: "WEG Tintas", ficha_locacao: "5100" },
    // duas máquinas, entrega daqui a 2 dias
    { ...base, id: 2, tipo: "Entrega", status: "Confirmado", data: dia(2), plataforma: "WTE14L039 + 2x WTE12", cliente: "Gama Obras" },
    { ...base, id: 3, tipo: "Troca técnica", data: dia(-3), plataforma: "WTE12C001", plataforma_recolha: "WTE12C002", cliente: "Delta Troca", destino_nome: "Obra Delta", ficha_locacao: "8001" },
    { ...base, id: 4, tipo: "Entrega/Coleta", data: dia(-2), plataforma: "WAE18R001", plataforma_recolha: "WAE18R002", cliente: "Epsilon Mista", ficha_locacao: "7001" },
    // o exemplo do email real de coleta
    { ...base, id: 5, tipo: "Coleta", data: dia(-4), plataforma: "WAE1501", cliente: "Construtora Beta", origem_nome: "Obra Beta" },
    // sem email nenhum
    { ...base, id: 6, tipo: "Transferência entre unidades", data: dia(-5), plataforma: "WAE18R010", cliente: "Unidade Zeta" },
    // troca de contrato: a máquina foi entregue antes para Alfa Antiga, que encerrou o contrato
    { ...base, id: 7, tipo: "Entrega", data: dia(-6), plataforma: "WAE20R018", cliente: "Alfa Antiga Ltda", destino_nome: "Obra Alfa", ficha_locacao: "6001" },
    { ...base, id: 8, tipo: "Troca de contrato", data: dia(-1), plataforma: "WAE20R018", cliente: "Nova Beta Construções",
        origem_nome: "Obra Alfa", destino_nome: "Obra Nova", ficha_locacao: "6002" },
    // troca de contrato sem a entrega de antes na agenda: o local de coleta
    { ...base, id: 9, tipo: "Troca de contrato", data: dia(-1), plataforma: "WTE10X001", cliente: "Omega Nova", origem_nome: "Obra Sigma", ficha_locacao: "6003" }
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

    // ---------- os textos dos exemplos reais ----------
    const exemplo = await pagina.evaluate(() => {
        const tarde = new Date(2026, 10, 27, 17, 41);
        const entrega = { tipo: "entrega", cliente: "Weg Tintas Ltda", equipamentos: equipamentosColeta("WAE16L022"), contato: "Iago", nf: "000019125", agora: tarde };
        const coleta = { tipo: "coleta", cliente: "Construtora Beta", equipamentos: "WAE1501", contato: "Fagner", nf: "", agora: tarde };
        const campos = camposConfirmacao(entrega);
        const camposColeta = camposConfirmacao(coleta);
        const variasColeta = camposConfirmacao({ ...coleta, equipamentos: "WAE1501 / WAE1502" });
        const marcadoresColeta = camposConfirmacao({ ...coleta, contato: "" });
        const perigoso = htmlConfirmacao(camposConfirmacao({ ...entrega, contato: "<b>Iago</b>" }));
        return {
            assunto: assuntoConfirmacao(campos), texto: textoConfirmacao(campos), html: htmlConfirmacao(campos),
            manha: textoConfirmacao(camposConfirmacao({ ...entrega, agora: new Date(2026, 10, 27, 9, 0) })).split("\n")[0],
            varias: textoConfirmacao(camposConfirmacao({ ...entrega, equipamentos: equipamentosColeta("WTE14L039 + 2x WTE12") })).split("\n")[2],
            marcadores: textoConfirmacao(camposConfirmacao({ ...entrega, contato: " ", nf: "" })),
            quaisMarcadores: marcadoresConfirmacao(camposConfirmacao({ ...entrega, contato: " ", nf: "" })),
            nenhumMarcador: marcadoresConfirmacao(campos),
            perigoso: perigoso.includes("&lt;b&gt;Iago&lt;/b&gt;") && !perigoso.includes("<b>Iago</b>"),
            assuntoColeta: assuntoConfirmacao(camposColeta), textoColeta: textoConfirmacao(camposColeta), htmlColeta: htmlConfirmacao(camposColeta),
            variasColeta: textoConfirmacao(variasColeta).split("\n")[2],
            marcadoresColeta: marcadoresConfirmacao(marcadoresColeta),
            maquinas: [
                maquinasConfirmacao({ tipo: "Troca técnica", plataforma: "WTE12C001", plataformaRecolha: "WTE12C002" }, "entrega"),
                maquinasConfirmacao({ tipo: "Troca técnica", plataforma: "WTE12C001", plataformaRecolha: "WTE12C002" }, "coleta"),
                maquinasConfirmacao({ tipo: "Coleta", plataforma: "WAE1501 + WAE1502", plataformaRecolha: "" }, "coleta"),
                maquinasConfirmacao({ tipo: "Troca de contrato", plataforma: "WAE20R018", plataformaRecolha: "" }, "coleta")
            ]
        };
    });
    const esperado = [
        "Boa tarde Iago, tudo bem?",
        "",
        "Segue abaixo confirmação de entrega do equipamento solicitado WAE16L022",
        "Referente a nota de remessa 000019125 abaixo"
    ].join("\n");
    confere("entrega: o modelo do email real", exemplo.texto === esperado, exemplo.texto);
    confere("entrega: o assunto do email real, com os marcadores do contrato e do cliente", exemplo.assunto === "Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA", exemplo.assunto);
    confere("de manhã: Bom dia", exemplo.manha === "Bom dia Iago, tudo bem?", exemplo.manha);
    confere("entrega com mais de uma máquina: no plural, com a quantidade junto", exemplo.varias === "Segue abaixo confirmação de entrega dos equipamentos solicitados WTE14L039 / 2x WTE12", exemplo.varias);
    confere("contato e NF em branco: saem os marcadores", exemplo.marcadores === "Boa tarde NOMECONTATO, tudo bem?\n\nSegue abaixo confirmação de entrega do equipamento solicitado WAE16L022\nReferente a nota de remessa NÚMERONF abaixo" && exemplo.quaisMarcadores.join() === "NOMECONTATO,NÚMERONF" && exemplo.nenhumMarcador.length === 0, exemplo.marcadores);
    confere("HTML: Calibri 11, máquina em negrito", exemplo.html.includes("font-family:Calibri,sans-serif;font-size:11pt") && exemplo.html.includes("solicitado <b>WAE16L022</b>"), exemplo.html);
    confere("HTML: o que vem da agenda entra como texto", exemplo.perigoso);
    // o HTML tem as mesmas linhas do texto (a em branco também)
    const linhasDoHtml = (html) => pagina.evaluate((html) => { const div = document.createElement("div"); div.innerHTML = html; return [...div.querySelectorAll("p")].map(p => p.textContent.trim()).join("\n"); }, html);
    confere("HTML: as mesmas linhas do texto", (await linhasDoHtml(exemplo.html)) === esperado, await linhasDoHtml(exemplo.html));

    const esperadoColeta = "Boa tarde Fagner, tudo bem?\n\nSegue abaixo foto de confirmação de coleta do equipamento WAE1501";
    confere("coleta: o modelo do email real", exemplo.textoColeta === esperadoColeta, exemplo.textoColeta);
    confere("coleta: o assunto do email real", exemplo.assuntoColeta === "CONFIRMAÇÃO DE COLETA -> NÚMEROCONTRATO ( WAE1501 ) -> NÚMERO - CONSTRUTORA BETA", exemplo.assuntoColeta);
    confere("coleta: máquina em negrito, as mesmas linhas no HTML", exemplo.htmlColeta.includes("do equipamento <b>WAE1501</b>") && (await linhasDoHtml(exemplo.htmlColeta)) === esperadoColeta, exemplo.htmlColeta);
    confere("coleta com mais de uma máquina: fotos, no plural", exemplo.variasColeta === "Segue abaixo fotos de confirmação de coleta dos equipamentos WAE1501 / WAE1502", exemplo.variasColeta);
    confere("coleta: sem NF (só o contato vira marcador)", exemplo.marcadoresColeta.join() === "NOMECONTATO", exemplo.marcadoresColeta);
    confere("as máquinas: troca técnica entrega a nova e coleta a que volta; coleta e troca de contrato: a plataforma", JSON.stringify(exemplo.maquinas) === JSON.stringify(["WTE12C001", "WTE12C002", "WAE1501 / WAE1502", "WAE20R018"]), exemplo.maquinas);

    // a troca técnica: o da entrega e, embaixo, a coleta da que voltou
    const troca = await pagina.evaluate(() => {
        const dados = { tipo: "troca", cliente: "Delta Troca", contrato: "8001", equipamentos: "WTE12C001", recolha: "WTE12C002", contato: "Iago", nf: "000019130", agora: new Date(2026, 10, 27, 15, 0) };
        const campos = camposConfirmacao(dados);
        return {
            assunto: assuntoConfirmacao(campos), texto: textoConfirmacao(campos), html: htmlConfirmacao(campos),
            varias: textoConfirmacao(camposConfirmacao({ ...dados, recolha: "WTE12C002 / WTE12C003" })).split("\n").pop(),
            semRecolha: textoConfirmacao(camposConfirmacao({ ...dados, recolha: " " })),
            marcadores: marcadoresConfirmacao(camposConfirmacao({ ...dados, nf: "" }))
        };
    });
    const esperadoTroca = [
        "Boa tarde Iago, tudo bem?",
        "",
        "Segue abaixo confirmação de entrega do equipamento solicitado WTE12C001",
        "Referente a nota de remessa 000019130 abaixo",
        "E a coleta do equipamento WTE12C002"
    ].join("\n");
    confere("troca: o da entrega e, embaixo, a coleta da máquina que voltou", troca.texto === esperadoTroca, troca.texto);
    confere("troca: o assunto começa em Confirmação de troca (a máquina entregue)", troca.assunto === "Confirmação de troca -> 8001 ( WTE12C001 ) -> NÚMERO - DELTA TROCA", troca.assunto);
    confere("troca: as duas máquinas em negrito, as mesmas linhas no HTML", troca.html.includes("solicitado <b>WTE12C001</b>") && troca.html.includes("coleta do equipamento <b>WTE12C002</b>") &&
        (await linhasDoHtml(troca.html)) === esperadoTroca, troca.html);
    confere("troca: mais de uma que voltou no plural; sem ela, sem a linha; a NF em branco vira marcador", troca.varias === "E a coleta dos equipamentos WTE12C002 / WTE12C003" &&
        !troca.semRecolha.includes("coleta") && troca.marcadores.join() === "NÚMERONF", [troca.varias, troca.semRecolha, troca.marcadores]);

    // ---------- o botão e o menu ----------
    const linha = (cliente) => pagina.locator("tr.ag-item", { hasText: cliente });
    const botao = (cliente) => linha(cliente).locator(".btn-email");
    const opcoes = () => pagina.$$eval("#menuEmails.aberto button", botoes => botoes.map(b => b.dataset.email).join(","));
    const menuAberto = () => pagina.isVisible("#menuEmails");
    confere("um ✉️ só por linha (sem o 📨 separado)", await pagina.locator("tr.ag-item .btn-email").count() === 9 && await pagina.locator("tr.ag-item .btn-confirmacao").count() === 0 && await pagina.locator("tr.ag-item .btn-renovacao").count() === 0);
    confere("transferência entre unidades: ✉️ invisível (sem email)", (await botao("Unidade Zeta").evaluate(b => b.style.visibility)) === "hidden");
    confere("o título diz os emails do tipo", (await botao("Weg Tintas").getAttribute("title")) === "Emails para o Outlook: renovação, confirmação de entrega" && (await botao("Construtora Beta").getAttribute("title")) === "Emails para o Outlook: agendamento da coleta, confirmação de coleta", await botao("Construtora Beta").getAttribute("title"));

    const menus = {};
    for(const cliente of ["Weg Tintas", "Epsilon Mista", "Delta Troca", "Construtora Beta", "Nova Beta"]){
        await botao(cliente).click();
        await esperar(() => document.getElementById("menuEmails").classList.contains("aberto"));
        // o clique rola a tabela até o botão: o menu continua aberto, junto dele
        await pagina.waitForTimeout(100);
        menus[cliente] = (await menuAberto()) ? await opcoes() : "fechou";
        if(cliente === "Weg Tintas") await pagina.screenshot({ path: path.join(saida, "agenda-menu-emails.png") });
        await pagina.mouse.click(5, 5);
    }
    confere("entrega: renovação e confirmação de entrega", menus["Weg Tintas"] === "renovacao,confirmacao-entrega", menus);
    confere("entrega/coleta: renovação, confirmação de entrega e de coleta", menus["Epsilon Mista"] === "renovacao,confirmacao-entrega,confirmacao-coleta", menus);
    confere("troca técnica: o agendamento da troca e a confirmação de troca (a entrega e a coleta num email)", menus["Delta Troca"] === "agendamento-troca,confirmacao-troca", menus);
    confere("coleta: agendamento e confirmação da coleta", menus["Construtora Beta"] === "agendamento-coleta,confirmacao-coleta", menus);
    confere("troca de contrato: renovação, confirmação de entrega e de coleta", menus["Nova Beta"] === "renovacao,confirmacao-entrega,confirmacao-coleta", menus);
    confere("clique fora fecha o menu", !(await menuAberto()));

    await botao("Weg Tintas").click();
    const posicao = await pagina.evaluate(() => {
        const menu = document.getElementById("menuEmails").getBoundingClientRect();
        const botaoEmail = [...document.querySelectorAll("tr.ag-item")].find(tr => tr.innerText.includes("Weg Tintas")).querySelector(".btn-email").getBoundingClientRect();
        return { perto: Math.abs(menu.top - botaoEmail.bottom) < 10 || Math.abs(menu.bottom - botaoEmail.top) < 10, dentro: menu.left >= 0 && menu.right <= window.innerWidth };
    });
    confere("o menu abre junto do botão, dentro da tela", posicao.perto && posicao.dentro, posicao);
    await pagina.evaluate(() => window.dispatchEvent(new Event("scroll")));
    confere("a página rolou com o botão à vista: o menu continua aberto", await menuAberto());
    await pagina.setViewportSize({ width: 1400, height: 400 });
    await pagina.waitForTimeout(100);
    confere("o botão saiu da tela: o menu fecha", !(await menuAberto()));
    await pagina.setViewportSize({ width: 1400, height: 1000 });
    await pagina.waitForTimeout(100);
    await botao("Weg Tintas").click();
    await botao("Weg Tintas").click();
    confere("clicar de novo no ✉️ fecha o menu", !(await menuAberto()));
    await botao("Weg Tintas").click();
    await pagina.keyboard.press("Escape");
    confere("Esc fecha o menu", !(await menuAberto()));

    // a renovação abre pela opção do menu
    await botao("Weg Tintas").click();
    await pagina.click("#menuEmails [data-email=renovacao]");
    confere("a opção abre a janela do email e fecha o menu", await esperar(() => document.getElementById("modalRenovacao").classList.contains("aberto")) && !(await menuAberto()));
    await pagina.keyboard.press("Escape");

    // ---------- a janela: confirmação de entrega ----------
    const abrirConfirmacao = async (cliente, tipo) => {
        await botao(cliente).click();
        await pagina.click(`#menuEmails [data-email=confirmacao-${tipo}]`);
        await esperar(() => document.getElementById("modalConfirmacao").classList.contains("aberto"));
    };
    const janela = () => pagina.evaluate(() => ({
        titulo: document.getElementById("tituloConfirmacao").innerText,
        resumo: document.getElementById("resumoConfirmacao").innerText,
        rotulo: document.getElementById("rotuloConfirmacaoMaquinas").innerText,
        maquinas: document.getElementById("confirmacaoMaquinas").value,
        contato: document.getElementById("confirmacaoContato").value,
        nf: document.getElementById("confirmacaoNf").value,
        comNf: getComputedStyle(document.getElementById("blocoConfirmacaoNf")).display !== "none",
        assunto: document.getElementById("assuntoConfirmacao").innerText,
        previa: document.getElementById("previaConfirmacao").innerText,
        alertas: document.getElementById("alertasConfirmacao").innerText,
        dica: document.getElementById("dicaConfirmacao").innerText
    }));
    await abrirConfirmacao("Weg Tintas", "entrega");
    let jan = await janela();
    confere("entrega: abre preenchida pelas máquinas, com a NF; contato e NF em branco", jan.titulo.includes("confirmação de entrega") && jan.rotulo === "Equipamentos entregues" && jan.maquinas === "WAE16L022" && jan.contato === "" && jan.nf === "" && jan.comNf, jan);
    confere("entrega: prévia com os marcadores; sem alertas; dica da NF", jan.previa.includes("NOMECONTATO, tudo bem?") && jan.previa.includes("nota de remessa NÚMERONF abaixo") && jan.alertas === "" && jan.assunto === "Confirmação de Entrega -> 5100 ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA" && jan.dica.includes("troque NÚMERO (código do cliente) no assunto e anexe a NF de remessa"), jan);

    await pagina.fill("#confirmacaoContato", "Iago");
    await pagina.fill("#confirmacaoNf", "000019125");
    const previa = await pagina.innerText("#previaConfirmacao");
    confere("contato e NF digitados entram no email", previa.includes("Iago, tudo bem?") && previa.includes("nota de remessa 000019125 abaixo"), previa);
    await pagina.screenshot({ path: path.join(saida, "agenda-email-confirmacao-entrega.png") });

    await pagina.click("#btnCopiarAssuntoConfirmacao");
    await pagina.waitForTimeout(100);
    confere("copia o assunto (com a ficha de locação) e avisa o que trocar", (await pagina.evaluate(() => window.__copiado)) === "Confirmação de Entrega -> 5100 ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA" && (await pagina.innerText("#toast")).includes("troque NÚMERO no Outlook"), [await pagina.evaluate(() => window.__copiado), await pagina.innerText("#toast")]);
    await pagina.click("#btnCopiarEmailConfirmacao");
    await pagina.waitForTimeout(100);
    let copia = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    let toast = await pagina.innerText("#toast");
    // a janela usa a hora de agora: antes do meio-dia sai "Bom dia"
    const saudacaoAgora = (texto) => texto.replace(/^Boa tarde/, new Date().getHours() < 12 ? "Bom dia" : "Boa tarde");
    confere("entrega: copia o email (formatado e o texto) e lembra das fotos e do anexo", copia.html?.includes("<b>WAE16L022</b>") && copia.texto === saudacaoAgora(esperado) && toast === "Email copiado: cole as fotos da entrega e anexe a NF de remessa no Outlook", [copia.texto, toast]);

    await pagina.fill("#confirmacaoNf", "");
    await pagina.click("#btnCopiarEmailConfirmacao");
    await pagina.waitForTimeout(100);
    toast = await pagina.innerText("#toast");
    confere("NF em branco: copia com NÚMERONF e avisa para trocar", (await pagina.evaluate(() => window.__copiado)).includes("nota de remessa NÚMERONF abaixo") && toast.includes("troque NÚMERONF,") && !toast.includes("NOMECONTATO"), toast);

    await pagina.fill("#confirmacaoMaquinas", "");
    confere("sem máquina: pede o equipamento e não copia", await pagina.isDisabled("#btnCopiarEmailConfirmacao") && await pagina.isDisabled("#btnCopiarAssuntoConfirmacao") && (await pagina.innerText("#previaConfirmacao")).includes("Informe o equipamento") && (await pagina.innerText("#alertasConfirmacao")).includes("Informe o equipamento entregue"));
    await pagina.keyboard.press("Escape");
    confere("Esc fecha a janela", !(await pagina.isVisible("#modalConfirmacao")));

    // duas máquinas, entrega que ainda não aconteceu
    await abrirConfirmacao("Gama Obras", "entrega");
    jan = await janela();
    confere("duas máquinas no plural; entrega futura avisa a data", jan.maquinas === "WTE14L039 / 2x WTE12" && jan.previa.includes("dos equipamentos solicitados WTE14L039 / 2x WTE12") && jan.alertas.includes(`A entrega é só em ${br(dia(2))}`), jan);
    await pagina.click("#modalConfirmacao .btn-fechar");
    confere("× fecha", !(await pagina.isVisible("#modalConfirmacao")));

    // ---------- a janela: confirmação de coleta ----------
    await abrirConfirmacao("Construtora Beta", "coleta");
    jan = await janela();
    confere("coleta: a mesma janela, com o título e as máquinas da coleta, sem a NF", jan.titulo.includes("confirmação de coleta") && jan.rotulo === "Equipamentos coletados" && jan.maquinas === "WAE1501" && !jan.comNf && !jan.dica.includes("NF de remessa") && jan.dica.includes("as fotos marcadas com ✉️ já vão junto"), jan);
    confere("coleta: prévia e assunto do modelo", jan.previa.includes("NOMECONTATO, tudo bem?") && jan.previa.includes("Segue abaixo foto de confirmação de coleta do equipamento WAE1501") && !jan.previa.includes("nota de remessa") && jan.assunto === "CONFIRMAÇÃO DE COLETA -> NÚMEROCONTRATO ( WAE1501 ) -> NÚMERO - CONSTRUTORA BETA", jan);
    confere("coleta sem a ficha de locação: o marcador, o alerta e a dica", jan.alertas.includes("Sem o número da ficha de locação: o contrato sai como NÚMEROCONTRATO.") && jan.dica.includes("troque NÚMEROCONTRATO e NÚMERO (código do cliente) no assunto"), [jan.alertas, jan.dica]);
    await pagina.fill("#confirmacaoContato", "Fagner");
    await pagina.screenshot({ path: path.join(saida, "agenda-email-confirmacao-coleta.png") });
    await pagina.click("#btnCopiarEmailConfirmacao");
    await pagina.waitForTimeout(100);
    copia = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    toast = await pagina.innerText("#toast");
    confere("coleta: copia o email e lembra só das fotos", copia.texto === saudacaoAgora(esperadoColeta) && copia.html?.includes("<b>WAE1501</b>") && toast === "Email copiado: cole as fotos da coleta no Outlook", [copia.texto, toast]);
    await pagina.fill("#confirmacaoMaquinas", "");
    confere("coleta sem máquina: pede o equipamento coletado", (await pagina.innerText("#alertasConfirmacao")).includes("Informe o equipamento coletado"));
    await pagina.keyboard.press("Escape");

    // troca técnica: um email só, a entrega da máquina nova (com a NF) e a coleta da que volta (a
    // janela da coleta aberta antes não deixa a NF nem a máquina que volta escondidas)
    await abrirConfirmacao("Construtora Beta", "coleta");
    await pagina.keyboard.press("Escape");
    await abrirConfirmacao("Delta Troca", "troca");
    const trocaJanela = { ...(await janela()), recolha: await pagina.inputValue("#confirmacaoRecolha"), comRecolha: await pagina.isVisible("#blocoConfirmacaoRecolha") };
    confere("troca técnica: a janela da troca, com a máquina nova, a que volta e a NF; a ficha dela no assunto", trocaJanela.titulo === "🔄 Email de confirmação de troca" &&
        trocaJanela.maquinas === "WTE12C001" && trocaJanela.recolha === "WTE12C002" && trocaJanela.comRecolha && trocaJanela.comNf &&
        trocaJanela.assunto.startsWith("Confirmação de troca -> 8001 ( WTE12C001 )") && trocaJanela.previa.includes("E a coleta do equipamento WTE12C002") &&
        trocaJanela.dica.includes("as fotos marcadas com ✉️ já vão junto") && trocaJanela.dica.includes("anexe a NF de remessa"), trocaJanela);
    await pagina.screenshot({ path: path.join(saida, "agenda-email-confirmacao-troca.png") });
    await pagina.fill("#confirmacaoRecolha", "");
    confere("troca sem a máquina que volta: avisa e o email sai sem a coleta", (await pagina.innerText("#alertasConfirmacao")).includes("Informe o equipamento coletado") &&
        !(await pagina.innerText("#previaConfirmacao")).includes("E a coleta"));
    await pagina.click("#btnCopiarEmailConfirmacao");
    await pagina.waitForTimeout(100);
    confere("troca: copia lembrando das fotos da troca e da NF", (await pagina.innerText("#toast")).includes("cole as fotos da troca e anexe a NF de remessa no Outlook"), await pagina.innerText("#toast"));
    await pagina.keyboard.press("Escape");
    await abrirConfirmacao("Weg Tintas", "entrega");
    confere("na entrega, sem o campo da máquina que volta", !(await pagina.isVisible("#blocoConfirmacaoRecolha")));
    await pagina.keyboard.press("Escape");
    await abrirConfirmacao("Epsilon Mista", "coleta");
    confere("entrega/coleta: a coleta é a máquina que volta", (await pagina.inputValue("#confirmacaoMaquinas")) === "WAE18R002", await pagina.inputValue("#confirmacaoMaquinas"));
    confere("entrega/coleta: a coleta é de outro contrato (não vai a ficha do novo; sem a entrega dela na agenda, o marcador)", (await pagina.innerText("#assuntoConfirmacao")).startsWith("CONFIRMAÇÃO DE COLETA -> NÚMEROCONTRATO ("), await pagina.innerText("#assuntoConfirmacao"));
    await pagina.keyboard.press("Escape");

    // troca de contrato: a coleta no cliente de antes, a entrega no cliente novo
    await abrirConfirmacao("Nova Beta", "coleta");
    const contratoColeta = await janela();
    await pagina.screenshot({ path: path.join(saida, "agenda-email-confirmacao-troca-contrato.png") });
    await pagina.keyboard.press("Escape");
    confere("troca de contrato, coleta: a máquina, sem NF, e o cliente e a ficha de antes (os da entrega anterior) no assunto e no topo",
        contratoColeta.maquinas === "WAE20R018" && !contratoColeta.comNf &&
        contratoColeta.assunto === "CONFIRMAÇÃO DE COLETA -> 6001 ( WAE20R018 ) -> NÚMERO - ALFA ANTIGA LTDA" &&
        contratoColeta.resumo === "Alfa Antiga Ltda (cliente de antes, que encerrou o contrato) · WAE20R018", contratoColeta);
    await abrirConfirmacao("Nova Beta", "entrega");
    const contratoEntrega = await janela();
    await pagina.keyboard.press("Escape");
    confere("troca de contrato, entrega: a mesma máquina, com a NF, e o cliente novo",
        contratoEntrega.maquinas === "WAE20R018" && contratoEntrega.comNf &&
        contratoEntrega.assunto === "Confirmação de Entrega -> 6002 ( WAE20R018 ) -> NÚMERO - NOVA BETA CONSTRUÇÕES", contratoEntrega);
    await abrirConfirmacao("Omega Nova", "coleta");
    const semAnterior = await janela();
    await pagina.keyboard.press("Escape");
    confere("troca de contrato sem a entrega de antes na agenda: o nome do local de coleta e o marcador (não a ficha do contrato novo)",
        semAnterior.assunto === "CONFIRMAÇÃO DE COLETA -> NÚMEROCONTRATO ( WTE10X001 ) -> NÚMERO - OBRA SIGMA", semAnterior.assunto);

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
