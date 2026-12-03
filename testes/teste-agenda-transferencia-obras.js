// Agenda: o 🏗️ da linha cria uma transferência entre obras a partir de uma entrega ou de outra
// transferência entre obras (a máquina está na obra onde foi entregue e vai para outra obra do
// mesmo cliente). O local de entrega, com o contato, vira o local de coleta; o novo local de
// entrega, o contato dele, a data, o motorista e o frete ficam em branco. Nada é salvo até
// clicar em Salvar. Banco simulado: nada aqui toca o Supabase de produção.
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

const base = { status: "Confirmado", horario: "08:00", transportadora: "Trans A", frete_conta: "nossa", prazos_pagamento: [] };

const linhas = [
    // a WTE16 foi entregue na obra Centro da Alfa (frete do cliente)
    { ...base, id: 1, tipo: "Entrega", data: dia(0), plataforma: "WTE16R010", cliente: "Construtora Alfa", proposta: "714000",
        periodo: "30 dias", vendedor: "Eduardo", motorista: "João", referencia: "FICHA ALFA 30 DIAS",
        destino_nome: "Obra Alfa Centro", destino_endereco: "Rua X, 10, Brusque/SC", link_destino: "https://maps.app/centro",
        contato: "Ana 47 3333-1234", frete: 350, frete_conta: "cliente", emails: "fin@alfa.com", card: "CARD-1",
        obs_expedicao: "levar cinta", obs_entrega: "portão 2", forma_pagamento: "Boleto", prazos_pagamento: [28] },
    // a WAE18 já foi da obra Centro para a obra Norte da Alfa
    { ...base, id: 2, tipo: "Transferência", data: dia(0), horario: "10:00", plataforma: "WAE18R030", cliente: "Construtora Alfa", proposta: "714100",
        origem_nome: "Obra Alfa Centro", origem_endereco: "Rua X, 10, Brusque/SC", contato_origem: "Ana",
        destino_nome: "Obra Alfa Norte", destino_endereco: "Rua Y, 20, Gaspar/SC", contato: "Bia 47 98888-0000", frete: 200 },
    // coleta e troca técnica não criam transferência
    { ...base, id: 3, tipo: "Coleta", data: dia(0), horario: "11:00", plataforma: "WTE12R040", cliente: "Gama", proposta: "713500",
        origem_endereco: "Rua W, Itajaí/SC", frete: 300 },
    { ...base, id: 4, tipo: "Troca técnica", data: dia(0), horario: "12:00", plataforma: "WTE12R050", plataforma_recolha: "WTE12R051",
        cliente: "Gama", proposta: "713501", destino_endereco: "Rua W, Itajaí/SC", frete: 300 }
];

const clienteFalso = `
window.__gravados = [];
window.supabase = { createClient(){
    const linhas = ${JSON.stringify(linhas)};
    const consulta = (tabela) => {
        let inicio = 0;
        let gravando = null;
        let modo = "";
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    if(gravando){
                        const original = linhas.find(l => l.id === gravando.id) || {};
                        const linha = { ...original, id: 99, ...gravando };
                        if(gravando.id) linha.id = gravando.id;
                        return (ok) => ok({ data: modo === "insert" ? linha : [linha], error: null });
                    }
                    const data = inicio !== 0 ? [] : tabela === "agendamentos" ? linhas : tabela === "transportadoras" ? [{ id: 1, nome: "Trans A" }] : [];
                    return (ok) => ok({ data, error: null, count: data.length });
                }
                if(nome === "range") return (a) => { inicio = a; return q; };
                if(nome === "insert" || nome === "update") return (dados) => { modo = nome; gravando = { ...dados }; window.__gravados.push({ tabela, modo: nome, dados }); return q; };
                if(nome === "eq") return (coluna, valor) => { if(gravando && coluna === "id") gravando.id = valor; return q; };
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok" }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({
            remove: async () => ({ data: null, error: null }),
            upload: async () => ({ data: null, error: null }),
            createSignedUrl: async () => ({ data: { signedUrl: "#" }, error: null })
        }) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(false); }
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
    const contexto = await navegador.newContext({ viewport: { width: 1500, height: 1000 } });
    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
        if(url.hostname !== "agenda.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });
    const pagina = await contexto.newPage();
    const erros = [];
    const dialogos = [];
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Valor salvo inválido/.test(m.text())) erros.push(m.text()); });
    pagina.on("dialog", d => { dialogos.push(d.message()); d.accept(); });
    await pagina.goto("http://agenda.test/agenda.html");
    await pagina.waitForSelector("tr.ag-item");
    await pagina.waitForTimeout(50);

    const ultimoGravado = () => pagina.evaluate(() => window.__gravados.filter(g => g.tabela === "agendamentos").pop());
    const quantosGravados = () => pagina.evaluate(() => window.__gravados.filter(g => g.tabela === "agendamentos").length);
    const visivel = (seletor) => pagina.isVisible(seletor);
    const salvar = async () => { await pagina.click("#btnSalvarAgenda"); await pagina.waitForTimeout(200); };
    const linhaDe = (id) => pagina.locator("tr.ag-item", { has: pagina.locator(`.ag-titulo:has-text("${id}")`) });

    // ---------- o botão ----------
    // depois de salvar a transferência nova, a WTE16 tem duas linhas: esta é a da entrega
    const linhaEntrega = linhaDe("WTE16R010").filter({ has: pagina.locator('.tag[data-tipo="Entrega"]') });
    const linhaTransf = linhaDe("WAE18R030");
    const estado = (linha) => linha.locator(".btn-transferencia").evaluate(b => [b.style.visibility, b.title, b.textContent, b.tabIndex]);
    const naEntrega = await estado(linhaEntrega);
    const naTransf = await estado(linhaTransf);
    confere("🏗️ na entrega e na transferência entre obras, com a dica", naEntrega[0] !== "hidden" && naTransf[0] !== "hidden" && naEntrega[2] === "🏗️" && naEntrega[1].startsWith("Criar uma transferência entre obras"), [naEntrega, naTransf]);
    const naColeta = await estado(linhaDe("WTE12R040"));
    const naTroca = await estado(linhaDe("WTE12R050"));
    confere("coleta e troca técnica: o botão fica invisível (só para alinhar) e fora do Tab", naColeta[0] === "hidden" && naTroca[0] === "hidden" && naColeta[3] === -1, [naColeta, naTroca]);
    const ordem = await linhaEntrega.locator(".ag-botoes").evaluate(b => [...b.children].map(c => c.className).join("|"));
    confere("logo depois do ↩️ da coleta", ordem.includes("btn-coleta|btn-transferencia"), ordem);
    await linhaEntrega.locator(".ag-botoes").screenshot({ path: path.join(saida, "agenda-botao-transferencia.png") });

    // ---------- a partir da entrega ----------
    await linhaEntrega.locator(".btn-transferencia").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    const valor = (id) => pagina.inputValue(`#${id}`);
    const form = async () => ({
        tipo: await valor("agTipo"), data: await valor("agData"), motorista: await valor("agMotorista"),
        plataforma: await valor("agPlataforma"), cliente: await valor("agCliente"), proposta: await valor("agProposta"),
        periodo: await valor("agPeriodo"), referencia: await valor("agReferencia"),
        coletaNome: await valor("agOrigemNome"), coletaEndereco: await valor("agOrigemEndereco"), coletaLink: await valor("agLinkOrigem"),
        contatoColeta: await valor("agContatoOrigem"),
        entregaNome: await valor("agDestinoNome"), entregaEndereco: await valor("agDestinoEndereco"), entregaLink: await valor("agLinkDestino"),
        contato: await valor("agContato"), frete: await valor("agFrete"), freteConta: await valor("agFreteConta"),
        card: await valor("agCard"), emails: await valor("agEmails"), obsExpedicao: await valor("agObsExpedicao"), obsEntrega: await valor("agObsEntrega"),
        aviso: await pagina.innerText("#avisoRascunho")
    });
    let f = await form();
    confere("abre como transferência entre obras, com a máquina, o cliente e o contrato da entrega",
        f.tipo === "Transferência" && f.plataforma === "WTE16R010" && f.cliente === "Construtora Alfa" && f.proposta === "714000" && f.periodo === "30 dias" && f.referencia === "FICHA ALFA 30 DIAS", f);
    confere("o local de coleta é a obra onde a máquina foi entregue, com o contato de lá",
        f.coletaNome === "Obra Alfa Centro" && f.coletaEndereco === "Rua X, 10, Brusque/SC" && f.coletaLink === "https://maps.app/centro" && f.contatoColeta === "Ana 47 3333-1234", f);
    confere("o local de entrega, o contato dele, a data, o motorista e o frete ficam em branco",
        !f.entregaNome && !f.entregaEndereco && !f.entregaLink && !f.contato && !f.data && !f.motorista && !f.frete, f);
    confere("quem paga o frete e os e-mails do cliente vêm junto; card e observações não", f.freteConta === "cliente" && f.emails === "fin@alfa.com" && !f.card && !f.obsExpedicao && !f.obsEntrega, f);
    confere("o aviso diz de onde veio e o que falta", f.aviso.includes("Transferência entre obras criada a partir da entrega de WTE16R010") && f.aviso.includes("Informe o local de entrega"), f.aviso);
    confere("o formulário fica no jeito da transferência (local de coleta aberto, contato da coleta)",
        await visivel("#agContatoOrigem") && await visivel("#agOrigemEndereco") && (await pagina.innerText("#textoTituloRetirada")).includes("Local de coleta"));
    confere("os locais da Alfa nos dois lados", await visivel("#blocoLocaisCliente") && await visivel("#blocoLocaisEntrega") && (await pagina.innerText("#chipsLocaisEntrega")).includes("Obra Alfa Norte"));
    confere("nada foi salvo ainda", (await quantosGravados()) === 0);
    await pagina.screenshot({ path: path.join(saida, "agenda-transferencia-da-entrega.png") });

    // escolhe a outra obra, a data e salva
    await pagina.locator("#chipsLocaisEntrega .chip-local", { hasText: "Obra Alfa Norte" }).click();
    await pagina.fill("#agData", dia(2));
    await pagina.fill("#agFrete", "180,00");
    await salvar();
    const gravado = await ultimoGravado();
    const d = gravado?.dados || {};
    confere("salva uma transferência nova com a coleta na obra Centro e a entrega na Norte",
        gravado?.modo === "insert" && d.tipo === "Transferência" && d.plataforma === "WTE16R010" && d.cliente === "Construtora Alfa" &&
        d.origem_nome === "Obra Alfa Centro" && d.contato_origem === "Ana 47 3333-1234" &&
        d.destino_nome === "Obra Alfa Norte" && d.destino_endereco === "Rua Y, 20, Gaspar/SC" && d.contato === "Bia 47 98888-0000" &&
        d.data === dia(2) && Number(d.frete) === 180 && d.frete_conta === "cliente", d);
    confere("a entrega de antes não mudou (salvou um só)", (await quantosGravados()) === 1);

    // ---------- a partir de outra transferência ----------
    await linhaTransf.locator(".btn-transferencia").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    f = await form();
    confere("da transferência: a coleta é a obra para onde ela foi, com o contato de lá",
        f.tipo === "Transferência" && f.plataforma === "WAE18R030" && f.coletaNome === "Obra Alfa Norte" && f.coletaEndereco === "Rua Y, 20, Gaspar/SC" &&
        f.contatoColeta === "Bia 47 98888-0000" && !f.entregaNome && !f.entregaEndereco && !f.contato && !f.frete && f.freteConta === "nossa", f);
    confere("o aviso fala da transferência", f.aviso.includes("criada a partir da transferência de WAE18R030"), f.aviso);

    // ---------- rascunho de agendamento novo: pergunta antes de trocar ----------
    await pagina.fill("#agObsEntrega", "rascunho em andamento");
    await pagina.waitForTimeout(700);
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.waitForTimeout(100);
    confere("ficou um rascunho do agendamento novo", await pagina.evaluate(() => !!lerRascunhos().novo));
    const antes = dialogos.length;
    pagina.removeAllListeners("dialog");
    pagina.once("dialog", dl => { dialogos.push(dl.message()); dl.dismiss(); });
    await linhaEntrega.locator(".btn-transferencia").click();
    await pagina.waitForTimeout(150);
    confere("pergunta antes de substituir o rascunho e, cancelando, não abre nada",
        dialogos.length === antes + 1 && dialogos[antes].includes("Substituir por esta transferência?") && !(await visivel(".modal-overlay.aberto")) && await pagina.evaluate(() => !!lerRascunhos().novo), dialogos.slice(antes));
    pagina.on("dialog", dl => { dialogos.push(dl.message()); dl.accept(); });

    // ---------- 🔘 Botões ----------
    await pagina.click("#btnFiltros");
    await pagina.waitForTimeout(50);
    await pagina.click("#btnBotoes");
    await pagina.waitForTimeout(50);
    const caixa = pagina.locator("#listaBotoesLinha label", { hasText: "Criar transferência entre obras" }).locator("input");
    confere("no 🔘 Botões, ligado de início", (await caixa.count()) === 1 && await caixa.isChecked());
    await caixa.uncheck();
    confere("desligando, some das linhas", (await linhaEntrega.locator(".btn-transferencia").count()) === 0 && (await linhaDe("WTE12R040").locator(".btn-transferencia").count()) === 0);
    await caixa.check();
    confere("ligando, volta", (await linhaEntrega.locator(".btn-transferencia").count()) === 1);
    await pagina.mouse.click(5, 5);

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
