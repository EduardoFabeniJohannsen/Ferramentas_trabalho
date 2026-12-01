// Agenda: 📨 Email de confirmação de entrega (na entrega, na troca técnica e na entrega/coleta).
// O texto do modelo real (WAE16L022, NF de remessa 000019125) sai igual; mais de uma máquina vai
// no plural; o nome do contato e a NF em branco saem como marcador (NOMECONTATO, NÚMERONF). A
// janela: preenchida pela entrega, alertas, prévia, cópias (assunto e email formatado), o Esc e
// o ×. Banco simulado: nada aqui toca o Supabase de produção.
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
    // o exemplo do email real
    { ...base, id: 1, tipo: "Entrega", data: dia(-1), plataforma: "WAE16L022", cliente: "Weg Tintas Ltda", destino_nome: "WEG Tintas" },
    // duas máquinas, entrega daqui a 2 dias
    { ...base, id: 2, tipo: "Entrega", status: "Confirmado", data: dia(2), plataforma: "WTE14L039 + 2x WTE12", cliente: "Gama Obras" },
    { ...base, id: 3, tipo: "Troca técnica", data: dia(-3), plataforma: "WTE12C001", plataforma_recolha: "WTE12C002", cliente: "Delta Troca", destino_nome: "Obra Delta" },
    { ...base, id: 4, tipo: "Entrega/Coleta", data: dia(-2), plataforma: "WAE18R001", plataforma_recolha: "WAE18R002", cliente: "Epsilon Mista" },
    { ...base, id: 5, tipo: "Coleta", data: dia(-4), plataforma: "WAE18R009", cliente: "Beta Coleta", origem_nome: "Obra Beta" }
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
        const tarde = new Date(2026, 10, 27, 17, 41);
        const dados = { cliente: "Weg Tintas Ltda", equipamentos: equipamentosColeta("WAE16L022"), contato: "Iago", nf: "000019125", agora: tarde };
        const campos = camposEmailEntrega(dados);
        const manha = camposEmailEntrega({ ...dados, agora: new Date(2026, 10, 27, 9, 0) });
        const varias = camposEmailEntrega({ ...dados, equipamentos: equipamentosColeta("WTE14L039 + 2x WTE12") });
        const marcadores = camposEmailEntrega({ ...dados, contato: " ", nf: "" });
        const perigoso = htmlEmailEntrega(camposEmailEntrega({ ...dados, contato: "<b>Iago</b>" }));
        return {
            assunto: assuntoEmailEntrega(campos), texto: textoEmailEntrega(campos), html: htmlEmailEntrega(campos),
            manha: textoEmailEntrega(manha).split("\n")[0],
            varias: textoEmailEntrega(varias).split("\n")[2],
            assuntoVarias: assuntoEmailEntrega(varias),
            marcadores: textoEmailEntrega(marcadores), quaisMarcadores: marcadoresEmailEntrega(marcadores), nenhumMarcador: marcadoresEmailEntrega(campos),
            perigoso: perigoso.includes("&lt;b&gt;Iago&lt;/b&gt;") && !perigoso.includes("<b>Iago</b>")
        };
    });
    const esperado = [
        "Boa tarde Iago, tudo bem?",
        "",
        "Segue abaixo confirmação de entrega do equipamento solicitado WAE16L022",
        "Referente a nota de remessa 000019125 em anexo"
    ].join("\n");
    confere("corpo: o modelo do email real", exemplo.texto === esperado, exemplo.texto);
    confere("assunto: o do email real, com os marcadores do contrato e do cliente", exemplo.assunto === "Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA", exemplo.assunto);
    confere("de manhã: Bom dia", exemplo.manha === "Bom dia Iago, tudo bem?", exemplo.manha);
    confere("mais de uma máquina: no plural, com a quantidade junto", exemplo.varias === "Segue abaixo confirmação de entrega dos equipamentos solicitados WTE14L039 / 2x WTE12" && exemplo.assuntoVarias.includes("( WTE14L039 / 2x WTE12 )"), [exemplo.varias, exemplo.assuntoVarias]);
    confere("contato e NF em branco: saem os marcadores", exemplo.marcadores === "Boa tarde NOMECONTATO, tudo bem?\n\nSegue abaixo confirmação de entrega do equipamento solicitado WAE16L022\nReferente a nota de remessa NÚMERONF em anexo" && exemplo.quaisMarcadores.join() === "NOMECONTATO,NÚMERONF" && exemplo.nenhumMarcador.length === 0, exemplo.marcadores);
    confere("HTML: Calibri 11, máquina em negrito", exemplo.html.includes("font-family:Calibri,sans-serif;font-size:11pt") && exemplo.html.includes("solicitado <b>WAE16L022</b>"), exemplo.html);
    confere("HTML: o que vem da agenda entra como texto", exemplo.perigoso);
    // o HTML tem as mesmas linhas do texto (a em branco também)
    const linhasHtml = await pagina.evaluate((html) => { const div = document.createElement("div"); div.innerHTML = html; return [...div.querySelectorAll("p")].map(p => p.textContent.replace(/ /g, " ").trim()).join("\n"); }, exemplo.html);
    confere("HTML: as mesmas linhas do texto", linhasHtml === esperado, linhasHtml);

    // ---------- o botão ----------
    const botao = (cliente) => pagina.locator("tr.ag-item", { hasText: cliente }).locator(".btn-confirmacao");
    const titulo = async (cliente) => (await botao(cliente).getAttribute("title")) || "";
    confere("📨 na entrega, na troca técnica e na entrega/coleta; na coleta fica invisível",
        await botao("Weg Tintas").isVisible() && (await titulo("Weg Tintas")).includes("confirmação de entrega") &&
        await botao("Delta Troca").isVisible() && await botao("Epsilon Mista").isVisible() &&
        (await botao("Beta Coleta").evaluate(b => b.style.visibility)) === "hidden");
    confere("📨 fica ao lado do ✉️", await pagina.locator("tr.ag-item", { hasText: "Weg Tintas" }).locator(".ag-botoes").evaluate(b => {
        const classes = [...b.children].map(c => c.className);
        return classes.indexOf("btn-confirmacao") === classes.indexOf("btn-renovacao") + 1;
    }));

    // ---------- a janela ----------
    await botao("Weg Tintas").click();
    await esperar(() => document.getElementById("modalEmailEntrega").classList.contains("aberto"));
    const janela = await pagina.evaluate(() => ({
        renovacao: document.getElementById("modalRenovacao").classList.contains("aberto"),
        equipamentos: document.getElementById("emailEntregaEquipamentos").value,
        contato: document.getElementById("emailEntregaContato").value,
        nf: document.getElementById("emailEntregaNf").value,
        assunto: document.getElementById("assuntoEmailEntrega").innerText,
        previa: document.getElementById("previaEmailEntrega").innerText,
        alertas: document.getElementById("alertasEmailEntrega").innerText
    }));
    confere("abre preenchida pela entrega (as máquinas), contato e NF em branco", !janela.renovacao && janela.equipamentos === "WAE16L022" && janela.contato === "" && janela.nf === "", janela);
    confere("prévia com os marcadores; sem alertas", janela.previa.includes("NOMECONTATO, tudo bem?") && janela.previa.includes("nota de remessa NÚMERONF em anexo") && janela.alertas === "" && janela.assunto === "Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA", janela);

    // contato e NF digitados entram no email
    await pagina.fill("#emailEntregaContato", "Iago");
    await pagina.fill("#emailEntregaNf", "000019125");
    const previa = await pagina.innerText("#previaEmailEntrega");
    confere("contato e NF digitados entram no email", previa.includes("Iago, tudo bem?") && previa.includes("nota de remessa 000019125 em anexo"), previa);
    await pagina.screenshot({ path: path.join(saida, "agenda-email-entrega.png") });

    // copiar
    await pagina.click("#btnCopiarAssuntoEmailEntrega");
    await pagina.waitForTimeout(100);
    confere("copia o assunto e avisa o que trocar", (await pagina.evaluate(() => window.__copiado)) === "Confirmação de Entrega -> NÚMEROCONTRATO ( WAE16L022 ) -> NÚMERO - WEG TINTAS LTDA" && (await pagina.innerText("#toast")).includes("troque NÚMEROCONTRATO e NÚMERO"), await pagina.evaluate(() => window.__copiado));
    await pagina.click("#btnCopiarEmailEntrega");
    await pagina.waitForTimeout(100);
    let copia = await pagina.evaluate(() => ({ texto: window.__copiado, html: window.__copiadoHtml }));
    let toast = await pagina.innerText("#toast");
    confere("copia o email (formatado e o texto) e lembra das fotos e do anexo", copia.html?.includes("<b>WAE16L022</b>") && copia.texto.endsWith("Referente a nota de remessa 000019125 em anexo") && copia.texto.includes("Iago, tudo bem?") && toast === "Email copiado: cole as fotos da entrega e anexe a NF de remessa no Outlook", [copia.texto, toast]);

    // NF apagada: o aviso pede para trocar o marcador
    await pagina.fill("#emailEntregaNf", "");
    await pagina.click("#btnCopiarEmailEntrega");
    await pagina.waitForTimeout(100);
    copia = await pagina.evaluate(() => window.__copiado);
    toast = await pagina.innerText("#toast");
    confere("NF em branco: copia com NÚMERONF e avisa para trocar", copia.includes("nota de remessa NÚMERONF em anexo") && toast.includes("troque NÚMERONF,") && !toast.includes("NOMECONTATO"), toast);

    // sem máquina: não copia
    await pagina.fill("#emailEntregaEquipamentos", "");
    confere("sem máquina: pede o equipamento e não copia", await pagina.isDisabled("#btnCopiarEmailEntrega") && await pagina.isDisabled("#btnCopiarAssuntoEmailEntrega") && (await pagina.innerText("#previaEmailEntrega")).includes("Informe o equipamento entregue") && (await pagina.innerText("#alertasEmailEntrega")).includes("Informe o equipamento entregue"));

    await pagina.keyboard.press("Escape");
    confere("Esc fecha", !(await pagina.isVisible("#modalEmailEntrega")));

    // ---------- duas máquinas, entrega que ainda não aconteceu ----------
    await botao("Gama Obras").click();
    await esperar(() => document.getElementById("modalEmailEntrega").classList.contains("aberto"));
    const gama = await pagina.evaluate(() => ({
        equipamentos: document.getElementById("emailEntregaEquipamentos").value,
        previa: document.getElementById("previaEmailEntrega").innerText,
        alertas: document.getElementById("alertasEmailEntrega").innerText
    }));
    confere("duas máquinas no plural; entrega futura avisa a data", gama.equipamentos === "WTE14L039 / 2x WTE12" && gama.previa.includes("dos equipamentos solicitados WTE14L039 / 2x WTE12") && gama.alertas.includes(`A entrega é só em ${br(dia(2))}`), gama);
    await pagina.click("#modalEmailEntrega .btn-fechar");
    confere("× fecha", !(await pagina.isVisible("#modalEmailEntrega")));

    // troca técnica: a máquina entregue (não a que volta)
    await botao("Delta Troca").click();
    await esperar(() => document.getElementById("modalEmailEntrega").classList.contains("aberto"));
    const troca = await pagina.inputValue("#emailEntregaEquipamentos");
    confere("troca técnica: a máquina que foi entregue", troca === "WTE12C001", troca);
    await pagina.keyboard.press("Escape");

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
