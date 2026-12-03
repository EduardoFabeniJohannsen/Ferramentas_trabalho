// Agenda: tipo "Troca de contrato" (a máquina sai do cliente de antes direto para o cliente novo,
// sem passar pela W Rental). Dois contratos como a entrega/coleta (referência da coleta = o contrato
// que termina; a de sempre e o faturamento = o contrato novo) e dois locais de cliente como a
// transferência entre obras (local de coleta e de entrega, cada um com o seu contato). Fica só no
// Transportador, reserva a máquina, não entra na Demanda; o ↩️ cria a coleta no cliente novo de
// volta para a W Rental; o mapa mostra os dois locais. Cada cliente paga a sua parte do frete
// (frete da coleta e e-mails do cliente de antes; o banco guarda o total em frete).
// Banco simulado: nada aqui toca o Supabase de produção.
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

const REF_COLETA = "ORÇAMENTO DE LOCAÇÃO DE PLATAFORMA CONSTRUTORA ALFA_WTE16_15 DIAS - Proposta: 712804";

const linhas = [
    // a WTE16 sai da obra da Alfa (contrato que termina) direto para a obra da Beta (contrato novo)
    { ...base, id: 1, tipo: "Troca de contrato", data: dia(0), plataforma: "WTE16R010",
        cliente: "Construtora Beta", proposta: "714000", periodo: "30 dias", referencia_recolha: REF_COLETA,
        origem_nome: "Obra Alfa", origem_endereco: "Rua X, 10, Brusque/SC", contato_origem: "Ana 47 3333-1234",
        destino_nome: "Obra Beta", destino_endereco: "Rua Y, 20, Itajaí/SC", contato: "Bia 47 98888-0000",
        frete: 350, frete_coleta: 200, emails_coleta: "fin@alfa.com", emails: "fin@beta.com", card: "CARD-1", vendedor: "Eduardo" },
    // a Beta já recebeu antes em outro lugar: o local aparece nos botões da entrega
    { ...base, id: 2, tipo: "Entrega", data: dia(-10), horario: "09:00", plataforma: "WAE18R030", cliente: "Construtora Beta", proposta: "700100",
        destino_nome: "Obra Beta Centro", destino_endereco: "Rua Z, 30, Gaspar/SC", contato: "Caio", frete: 200 },
    { ...base, id: 3, tipo: "Entrega", data: dia(0), horario: "10:00", plataforma: "WTE12R040", cliente: "Gama", proposta: "713500",
        destino_endereco: "Rua W, Itajaí/SC", frete: 300 }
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

    // ---------- o tipo e a lista ----------
    confere("Troca de contrato na lista de tipos do formulário (depois da Entrega/Coleta)", await pagina.evaluate(() => {
        const valores = [...document.getElementById("agTipo").options].map(opcao => opcao.value);
        return valores.indexOf("Troca de contrato") === valores.indexOf("Entrega/Coleta") + 1;
    }));
    confere("não vai para a expedição; tem faturamento e ↩️; reserva a máquina; não sai na demanda", await pagina.evaluate(() =>
        !TIPOS_EXPEDICAO.includes("Troca de contrato") &&
        TIPOS_CONTRATO_NOVO.includes("Troca de contrato") &&
        TIPOS_GERAM_COLETA.includes("Troca de contrato") &&
        agendamentoReservaMaquina({ tipo: "Troca de contrato", status: "Confirmado", plataforma: "WTE16R010" }) &&
        !TIPOS_SAEM_DEMANDA.includes("Troca de contrato")
    ));
    const linha1 = linhaDe("WTE16R010");
    const tag = await linha1.locator(".tag[data-tipo]").evaluate(t => [t.textContent, getComputedStyle(t).backgroundColor]);
    confere("na lista: a etiqueta Troca de contrato em rosa", tag[0] === "Troca de contrato" && tag[1] === "rgb(190, 24, 93)", tag);
    const botoes = await linha1.evaluate(linha => [linha.querySelector(".btn-faturamento").style.visibility, linha.querySelector(".btn-coleta").style.visibility, linha.querySelector(".btn-coleta").title]);
    confere("na lista: o 🧾 do faturamento e o ↩️ da coleta (contrato novo)", botoes[0] !== "hidden" && botoes[1] !== "hidden" && botoes[2] === "Criar uma coleta a partir desta troca de contrato", botoes);
    const contato = await pagina.evaluate(() => textoContatoCelula(agendamentos.find(a => a.id === 1)));
    confere("coluna Contato: o do local de coleta e o do local de entrega", contato === "Coleta: Ana 47 3333-1234 · Entrega: Bia 47 98888-0000", contato);
    const textoLinha = await linha1.innerText();
    confere("na lista: a retirada é a obra do cliente de antes (não a W Rental)", textoLinha.includes("Obra Alfa") && !textoLinha.includes("W Rental"), textoLinha);
    await pagina.screenshot({ path: path.join(saida, "agenda-troca-contrato.png") });

    // ---------- expedição: não sai da W Rental ----------
    await pagina.click("#btnModoExpedicao");
    await pagina.waitForTimeout(100);
    confere("🏭 Expedição: a troca de contrato não aparece (a entrega sim)", (await linhaDe("WTE16R010").count()) === 0 && (await linhaDe("WTE12R040").count()) === 1);
    await pagina.click("#btnModoTransportador");
    await pagina.waitForTimeout(100);
    confere("🚚 Transportador: aparece", (await linhaDe("WTE16R010").count()) === 1);

    // ---------- mensagem do Zap ----------
    const zap = await pagina.evaluate(() => montarTextoZap(agendamentos.find(a => a.id === 1)).texto || "");
    confere("Zap: o nome do tipo no título", zap.startsWith("🚚 AGENDAMENTO DE TROCA DE CONTRATO"), zap.split("\n")[0]);
    confere("Zap: sai da obra do cliente de antes e vai para a do novo (nada de WR)", zap.includes("*Local de Saída:* Obra Alfa\n*Endereço:* Rua X, 10, Brusque/SC") && zap.includes("*Local de Entrega:* Obra Beta\n*Endereço:* Rua Y, 20, Itajaí/SC") && !zap.includes("WR"), zap);
    confere("Zap: uma máquina só, sem a coleta no mesmo local", zap.includes("*Equipamento:* WTE16R010") && !zap.includes("🔁"), zap);
    confere("Zap: um contato em cada local", zap.includes("Contato no local de coleta: Ana 47 3333-1234\nContato no local de entrega: Bia 47 98888-0000"), zap);
    confere("Zap: as duas referências, a do contrato que termina e depois a do novo (montada)", zap.includes(`* ${REF_COLETA}\n* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000\n* CARD:CARD-1`), zap);
    const erroZap = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), referenciaRecolha: "" }).erro);
    confere("Zap sem a referência da coleta: avisa", erroZap === "Informe a referência da coleta (mensagem do Zap)", erroZap);
    confere("Zap por nossa conta: o frete total", zap.includes("* FRETE POR NOSSA CONTA - R$ 350,00"), zap);
    const zapClientes = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente" }).texto || "");
    confere("Zap por conta dos clientes: a parte de cada um, as referências na mesma ordem e o financeiro de cada um (sem CARD)", zapClientes.endsWith([
        "* FRETE DA COLETA POR CONTA DO CLIENTE - R$ 200,00",
        "* FRETE DA ENTREGA POR CONTA DO CLIENTE - R$ 150,00",
        `* ${REF_COLETA}`,
        "* CONSTRUTORA BETA_WTE16_30 DIAS - Proposta: 714000",
        "* Contatos: ⤵️",
        "📍Financeiro da coleta:",
        "fin@alfa.com",
        "📍Financeiro da entrega:",
        "fin@beta.com"
    ].join("\n")) && !zapClientes.includes("CARD"), zapClientes);
    const erroParte = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente", freteColeta: "" }).erro);
    confere("Zap por conta dos clientes sem o frete da coleta: avisa", erroParte === "Informe o frete da coleta (pago pelo cliente de antes)", erroParte);
    const zapEntrega = await pagina.evaluate(() => montarTextoZap({ ...agendamentos.find(a => a.id === 3), freteConta: "cliente", emails: "fin@gama.com" }).texto || "");
    confere("Zap da entrega continua igual (um frete e um financeiro)", zapEntrega.includes("* FRETE POR CONTA DO CLIENTE - R$ 300,00") && zapEntrega.endsWith("📍Financeiro:\nfin@gama.com"), zapEntrega);
    const conta = await pagina.evaluate(() => [textoContaFreteTroca({ ...agendamentos.find(a => a.id === 1), freteConta: "cliente" }), textoContaFreteTroca(agendamentos.find(a => a.id === 1))]);
    confere("coluna Frete por conta de: a parte de cada cliente (por nossa conta, o texto de sempre)", conta[0] === "Coleta R$ 200,00 + entrega R$ 150,00 (clientes)" && conta[1] === "", conta);

    // ---------- mapa: os dois locais ----------
    const mapa = await pagina.evaluate(() => ladosNoMapa("Troca de contrato", { nome: "Obra Alfa", endereco: "Rua X" }, { nome: "Obra Beta", endereco: "Rua Y" }).map(lado => `${lado.papel}:${lado.nome}`).join(" "));
    confere("mapa: o local de coleta e o de entrega", mapa === "Retirada:Obra Alfa Entrega:Obra Beta", mapa);

    // ---------- formulário ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.waitForTimeout(50);
    const formulario = await pagina.evaluate(() => ({
        cliente: document.getElementById("rotuloCliente").innerText,
        referencia: document.getElementById("rotuloReferencia").innerText,
        referenciaColeta: document.getElementById("rotuloReferenciaRecolha").innerText,
        retirada: document.getElementById("textoTituloRetirada").innerText,
        entrega: document.getElementById("tituloEntregaLocal").innerText,
        contato: document.getElementById("rotuloContato").innerText,
        retiradaRecolhida: document.getElementById("tituloRetirada").classList.contains("recolhida"),
        contatoOrigem: document.getElementById("agContatoOrigem").value,
        valorReferenciaColeta: document.getElementById("agReferenciaRecolha").value
    }));
    confere("formulário: o aviso do que é de cada contrato", await visivel("#dicaTrocaContrato") && (await pagina.innerText("#dicaTrocaContrato")).includes("direto para o cliente novo"));
    confere("formulário: cliente novo, referência da coleta (contrato que termina) e da entrega (contrato novo)",
        formulario.cliente === "Cliente novo (recebe a máquina)" && formulario.referenciaColeta.startsWith("Referência da coleta (contrato que termina)") &&
        formulario.referencia.startsWith("Referência da entrega (contrato novo)") && await visivel("#agReferenciaRecolha") && formulario.valorReferenciaColeta === REF_COLETA, formulario);
    confere("formulário: uma máquina só (sem a máquina que volta)", !(await visivel("#blocoRecolha")));
    confere("formulário: local de coleta (aberto) e de entrega, cada um com o seu contato",
        formulario.retirada === "📍 Local de coleta (cliente de antes)" && formulario.entrega === "📍 Local de entrega (cliente novo)" &&
        !formulario.retiradaRecolhida && await visivel("#agOrigemEndereco") && await visivel("#agContatoOrigem") &&
        formulario.contatoOrigem === "Ana 47 3333-1234" && formulario.contato === "Contato no local de entrega", formulario);
    confere("formulário: tem o faturamento (contrato novo)", await visivel(".etapa-faturamento"));
    confere("formulário: os locais já usados pela Beta só no lado da entrega", await pagina.evaluate(() => {
        const lados = ladosLocalCliente();
        return lados.length === 1 && lados[0].endereco === "agDestinoEndereco" && lados[0].contato === "agContato";
    }) && await visivel("#blocoLocaisEntrega") && !(await visivel("#blocoLocaisCliente")) && (await pagina.innerText("#chipsLocaisEntrega")).includes("Obra Beta Centro"));
    confere("locais da Beta: a troca conta só o local de entrega (a coleta é de outro cliente)", await pagina.evaluate(() =>
        JSON.stringify(locaisDoItem(agendamentos.find(a => a.id === 1)).map(local => local.nome)) === '["Obra Beta"]'));
    await pagina.locator("#dicaTrocaContrato").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: path.join(saida, "agenda-troca-contrato-formulario.png") });
    const frete = await pagina.evaluate(() => ({
        coleta: document.getElementById("agFreteColeta").value,
        entrega: document.getElementById("agFrete").value,
        rotulo: document.getElementById("rotuloFrete").innerText,
        total: document.getElementById("textoFreteTroca").innerText,
        emailsColeta: document.getElementById("agEmailsColeta").value,
        rotuloEmails: document.getElementById("rotuloEmails").innerText,
        opcaoClientes: document.querySelector('#agFreteConta option[value="cliente"]').textContent,
        divididoFora: document.querySelector('#agFreteConta option[value="dividido"]').disabled
    }));
    confere("formulário: o frete da coleta e o da entrega (o total salvo é separado), com o total embaixo",
        frete.coleta === "200,00" && frete.entrega === "150,00" && frete.rotulo === "Frete da entrega (R$) — cliente novo" &&
        frete.total === "Total do frete: R$ 350,00 (coleta R$ 200,00 + entrega R$ 150,00)", frete);
    confere("formulário: os e-mails de faturamento de cada cliente e a conta dos clientes (sem o dividido)",
        await visivel("#agEmailsColeta") && frete.emailsColeta === "fin@alfa.com" && frete.rotuloEmails === "E-mails do cliente novo (faturamento)" &&
        frete.opcaoClientes === "Conta dos clientes (cada um a sua parte)" && frete.divididoFora, frete);
    await pagina.fill("#agFreteColeta", "220,00");
    confere("formulário: o total acompanha o que é digitado", (await pagina.innerText("#textoFreteTroca")) === "Total do frete: R$ 370,00 (coleta R$ 220,00 + entrega R$ 150,00)", await pagina.innerText("#textoFreteTroca"));
    await pagina.locator("#agEmailsColeta").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: path.join(saida, "agenda-troca-contrato-frete.png") });

    await pagina.fill("#agContatoOrigem", "Ana 47 3333-9999");
    await salvar();
    let gravado = await ultimoGravado();
    confere("salva o tipo, a referência da coleta, os dois locais e os dois contatos", gravado?.modo === "update" && gravado.dados.tipo === "Troca de contrato" &&
        gravado.dados.referencia_recolha === REF_COLETA && gravado.dados.contato_origem === "Ana 47 3333-9999" && gravado.dados.contato === "Bia 47 98888-0000" &&
        gravado.dados.origem_nome === "Obra Alfa" && gravado.dados.destino_nome === "Obra Beta" && gravado.dados.plataforma_recolha === "" && gravado.dados.proposta === "714000", gravado?.dados);
    confere("salva o total em frete, a parte da coleta e os e-mails do cliente de antes", gravado?.dados.frete === 370 && gravado.dados.frete_coleta === 220 && gravado.dados.emails_coleta === "fin@alfa.com", gravado?.dados);
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.fill("#agFreteColeta", "x");
    const antesInvalido = await quantosGravados();
    await salvar();
    confere("frete da coleta inválido: avisa e não salva", (await quantosGravados()) === antesInvalido && (await pagina.innerText("#toast")).includes("Frete da coleta inválido"), await pagina.innerText("#toast"));
    await pagina.evaluate(() => encerrarModalAgenda());
    await pagina.waitForTimeout(100);

    // ---------- virou entrega: some o que é só da troca de contrato ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.selectOption("#agTipo", "Entrega");
    const juntou = await pagina.evaluate(() => [document.getElementById("agFrete").value, document.getElementById("agFreteColeta").value, document.getElementById("rotuloFrete").innerText, document.querySelector('#agFreteConta option[value="dividido"]').disabled]);
    confere("virou Entrega: as duas partes voltam a ser um frete só e o dividido volta", juntou[0] === "370,00" && juntou[1] === "" && juntou[2] === "Frete (R$)" && !juntou[3], juntou);
    confere("virou Entrega: sem o aviso, cliente de sempre, sem a referência e o contato da coleta", !(await visivel("#dicaTrocaContrato")) &&
        (await pagina.innerText("#rotuloCliente")) === "Cliente" && !(await visivel("#agReferenciaRecolha")) && !(await visivel("#agContatoOrigem")) &&
        (await pagina.innerText("#textoTituloRetirada")).startsWith("📍 Retirada") && (await pagina.innerText("#tituloEntregaLocal")).startsWith("📍 Entrega"));
    await salvar();
    gravado = await ultimoGravado();
    confere("virou Entrega: a referência e o contato da coleta são apagados", gravado?.dados.tipo === "Entrega" && gravado.dados.referencia_recolha === "" && gravado.dados.contato_origem === "", gravado?.dados);
    confere("virou Entrega: o frete total fica e o frete e os e-mails da coleta são apagados", gravado?.dados.frete === 370 && gravado.dados.frete_coleta === null && gravado.dados.emails_coleta === "", gravado?.dados);

    // ---------- outro tipo que nunca teve: nada da troca vai para o banco ----------
    await pagina.evaluate(() => abrirModalAgenda(3));
    await salvar();
    gravado = await ultimoGravado();
    confere("entrega que nunca teve: o frete e os e-mails da coleta nem vão para o banco (salvar funciona antes do SQL)", gravado?.dados.tipo === "Entrega" && !("frete_coleta" in gravado.dados) && !("emails_coleta" in gravado.dados), gravado && Object.keys(gravado.dados));

    // ---------- agendamento novo: virou troca de contrato, os clientes pagam ----------
    await pagina.evaluate(() => { removerRascunho("novo"); abrirModalAgenda(); });
    await pagina.selectOption("#agTipo", "Troca de contrato");
    confere("novo: escolher Troca de contrato passa a conta para os clientes (sem o Card)", (await pagina.inputValue("#agFreteConta")) === "cliente" && !(await visivel("#blocoCard")) && await visivel("#agFreteColeta"));
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); });
    await pagina.waitForTimeout(100);

    // ---------- ↩️ coleta no cliente novo, de volta para a W Rental ----------
    await pagina.evaluate((ref) => copiarEntregaParaColeta({ ...agendamentos.find(a => a.id === 1), tipo: "Troca de contrato", referenciaRecolha: ref, frete: "350,00", freteColeta: "200,00", emailsColeta: "fin@alfa.com",
        origemNome: "Obra Alfa", origemEndereco: "Rua X, 10, Brusque/SC", contatoOrigem: "Ana", destinoNome: "Obra Beta", destinoEndereco: "Rua Y, 20, Itajaí/SC", contato: "Bia" }), REF_COLETA);
    await pagina.waitForTimeout(50);
    const coleta = await pagina.evaluate(() => ({
        tipo: document.getElementById("agTipo").value,
        plataforma: document.getElementById("agPlataforma").value,
        cliente: document.getElementById("agCliente").value,
        proposta: document.getElementById("agProposta").value,
        retirada: document.getElementById("agOrigemEndereco").value,
        entrega: document.getElementById("agDestinoEndereco").value,
        entregaNome: document.getElementById("agDestinoNome").value,
        contato: document.getElementById("agContato").value,
        referenciaColeta: document.getElementById("agReferenciaRecolha").value,
        frete: document.getElementById("agFrete").value,
        freteColeta: document.getElementById("agFreteColeta").value,
        emailsColeta: document.getElementById("agEmailsColeta").value,
        aviso: document.getElementById("avisoRascunho").innerText
    }));
    confere("↩️: coleta da máquina no cliente novo, de volta para a W Rental (não para o cliente de antes)",
        coleta.tipo === "Coleta" && coleta.plataforma === "WTE16R010" && coleta.cliente === "Construtora Beta" && coleta.proposta === "714000" &&
        coleta.retirada === "Rua Y, 20, Itajaí/SC" && !coleta.entrega && !coleta.entregaNome && coleta.contato === "Bia" && !coleta.referenciaColeta, coleta);
    confere("↩️: o frete sugerido é o da entrega (nada da coleta)", coleta.frete === "150,00" && !coleta.freteColeta && !coleta.emailsColeta, coleta);
    confere("↩️: o aviso fala da troca de contrato", coleta.aviso.includes("Coleta criada a partir da troca de contrato de WTE16R010"), coleta.aviso);
    await pagina.evaluate(() => fecharModalAgenda?.());
    await pagina.waitForTimeout(100);

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
