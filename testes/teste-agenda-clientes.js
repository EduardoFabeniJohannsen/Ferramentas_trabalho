// Sugestões de cliente no formulário da agenda: nome completo dos clientes
// anteriores (inclusive os de antes dos 30 dias), e ao escolher puxa endereço,
// contato, e-mails, CNPJ e pagamento só nos campos vazios. Sem a coluna contato_origem ou a
// cnpj_faturamento no banco (SQL não aplicado), busca de novo sem ela; sem internet, os clientes da
// cópia do aparelho. Banco simulado.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");

const hoje = new Date().toISOString().slice(0, 10);

const base = {
    horario: "08:00", status: "Confirmado", transportadora: "Trans A", motorista: "",
    periodo: "3 dias", frete: 500, frete_conta: "nossa", prazos_pagamento: []
};

// os que a agenda carrega (últimos 30 dias)
const linhas = [
    { ...base, id: 1, data: hoje, tipo: "Entrega", plataforma: "WAE18R001", cliente: "Construtora Alfa Ltda",
      destino_nome: "Obra Centro", destino_endereco: "Rua B, 200, Centro, Brusque/SC", link_destino: "",
      contato: "João 47 9999", emails: "fin@alfa.com", forma_pagamento: "Boleto", prazos_pagamento: ["28", "56"] },
    { ...base, id: 2, data: hoje, tipo: "Transferência", plataforma: "WTE14", cliente: "Gama Transferências",
      origem_nome: "Obra 1", origem_endereco: "Rua X, 1, Itajaí/SC", destino_nome: "Obra 2", destino_endereco: "Rua Y, 2, Itajaí/SC",
      contato_origem: "Ana 47 1111", contato: "Bia 47 2222" }
];

// só no histórico (mais antigos que os 30 dias)
const antigas = [
    { ...base, id: 10, data: "2026-01-10", tipo: "Coleta", plataforma: "WAE18R002", cliente: "CONSTRUTORA ALFA LTDA",
      origem_nome: "Obra Norte", origem_endereco: "Rua C, 5, Itajaí/SC", link_origem: "https://maps/norte",
      contato: "Pedro 47 8888", emails: "velho@alfa.com" },
    { ...base, id: 11, data: "2025-12-01", tipo: "Entrega", plataforma: "WAE18R003", cliente: "Mercado Beta",
      destino_nome: "Loja", destino_endereco: "Av D, 9, Blumenau/SC", contato: "Ana", emails: "beta@x.com",
      forma_pagamento: "Depósito", prazos_pagamento: ["30"], cnpj_faturamento: "11.222.333/0001-81" },
    // o mesmo cliente com e sem LTDA e com espaço sobrando: um só, com o nome do jeito mais usado
    { ...base, id: 12, data: "2025-11-20", tipo: "Entrega", plataforma: "WAE18R004", cliente: " ELETRICA NSC ",
      destino_nome: "Galpão", destino_endereco: "Rua E, 10, Joinville/SC", contato: "Rui", emails: "nsc@x.com" },
    { ...base, id: 13, data: "2025-11-10", tipo: "Coleta", plataforma: "WAE18R005", cliente: "ELETRICA NSC LTDA",
      origem_nome: "Obra Sul", origem_endereco: "Rua F, 20, Gaspar/SC", contato: "Leo" },
    { ...base, id: 14, data: "2025-11-01", tipo: "Entrega", plataforma: "WAE18R006", cliente: "ELETRICA NSC LTDA",
      destino_nome: "Obra Sul", destino_endereco: "Rua F, 20, Gaspar/SC", contato: "Leo" }
];

// guarda o que é gravado (insert/update) em window.__gravados
const clienteFalso = `
window.__gravados = [];
window.supabase = { createClient(){
    const linhas = ${JSON.stringify(linhas)};
    const antigas = ${JSON.stringify(antigas)};
    const consulta = (tabela) => {
        let inicio = 0;
        let colunas = "*";
        let gravando = null;
        let modo = "";
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "insert" || nome === "update") return (dados) => { modo = nome; gravando = { ...dados }; window.__gravados.push({ modo: nome, dados }); return q; };
                if(nome === "then"){
                    if(gravando){
                        const linha = { id: 99, ...gravando };
                        return (ok) => ok({ data: modo === "insert" ? linha : [linha], error: null });
                    }
                    // window.__semContatoOrigem e __semCnpj: o banco sem a coluna (o SQL dela não aplicado)
                    if(window.__semContatoOrigem && colunas.includes("contato_origem")){
                        return (ok) => ok({ data: null, error: { code: "42703", message: "column agendamentos.contato_origem does not exist" } });
                    }
                    if(window.__semCnpj && colunas.includes("cnpj_faturamento")){
                        return (ok) => ok({ data: null, error: { code: "42703", message: "column agendamentos.cnpj_faturamento does not exist" } });
                    }
                    // window.__semRede: a leitura dos clientes antigos falha por falta de rede
                    if(window.__semRede && colunas.includes("forma_pagamento")){
                        return (ok) => ok({ data: null, error: { message: "TypeError: Failed to fetch" } });
                    }
                    let data = [];
                    if(tabela === "agendamentos" && inicio === 0){
                        data = colunas.includes("forma_pagamento") ? [...linhas, ...antigas] : linhas;
                        // a coluna que não foi pedida não vem
                        if(colunas !== "*" && !colunas.includes("cnpj_faturamento")) data = data.map(({ cnpj_faturamento, ...resto }) => resto);
                    }
                    if(tabela === "transportadoras") data = [{ id: 1, nome: "Trans A" }];
                    return (ok) => ok({ data, error: null, count: data.length });
                }
                if(nome === "range") return (a) => { inicio = a; return q; };
                if(nome === "select") return (c) => { colunas = c || "*"; return q; };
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
        storage: { from: () => ({}) }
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

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

(async () => {

    const navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 } });
    const erros = [];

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
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });

    await pagina.goto("http://agenda.test/agenda.html");
    await pagina.waitForSelector(".ag-tabela thead th");
    await pagina.waitForFunction(() => typeof agendamentos !== "undefined" && agendamentos.length === 2);

    // formulário novo, limpo, no tipo pedido
    const novo = async (tipo = "Entrega") => {
        await pagina.evaluate((tipo) => {
            encerrarModalAgenda();
            removerRascunho("novo");
            abrirModalAgenda(null);
            $("agTipo").value = tipo;
            $("agTipo").dispatchEvent(new Event("change", { bubbles: true }));
        }, tipo);
        await pagina.waitForFunction(() => historicoClientesEm > 0 && !cargaHistoricoClientes);
    };
    // escolher na lista do navegador
    const escolher = (id, valor) => pagina.evaluate(([id, valor]) => {
        $(id).value = valor;
        $(id).dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText" }));
    }, [id, valor]);
    const valor = (id) => pagina.inputValue("#" + id);
    const opcoes = (id) => pagina.$$eval(`#${id} option`, l => l.map(o => [o.value, o.label]));

    // ---------- sugestões ----------
    await novo();
    const clientes = await opcoes("listaClientesAgenda");
    confere("sugere os clientes da agenda e os antigos, um de cada (maiúsculas juntas)", JSON.stringify(clientes.map(c => c[0])) === JSON.stringify(["Construtora Alfa Ltda", "ELETRICA NSC LTDA", "Gama Transferências", "Mercado Beta"]), clientes);
    confere("cada cliente mostra o local (nome e cidade) ou quantos locais tem", clientes[0][1] === "2 locais · último: Obra Centro · Brusque/SC" && clientes[3][1] === "Loja · Blumenau/SC", clientes);
    confere("com e sem LTDA e espaço sobrando: um cliente só, com o nome mais usado e os locais de todos", clientes[1][1] === "2 locais · último: Galpão · Joinville/SC", clientes[1]);
    const chaves = await pagina.evaluate(() => ["ELETRICA NSC LTDA", " Elétrica  NSC ", "ELETRICA NSC - ME", "Eletrica NSC Ltda.", "NSC S/A", "NSC S.A.", "LTDA", "Casa e Cia"].map(chaveEmpresa));
    confere("chaveEmpresa: sem acento, pontuação, espaço sobrando e o tipo de empresa no fim", JSON.stringify(chaves) === JSON.stringify(["ELETRICA NSC", "ELETRICA NSC", "ELETRICA NSC", "ELETRICA NSC", "NSC", "NSC", "LTDA", "CASA E CIA"]), chaves);

    const botoesLocais = () => pagina.$$eval("#chipsLocaisCliente .chip-local", l => l.map(b => [b.innerText.replace(/\s*\n\s*/g, " | "), b.classList.contains("ativo")]));

    // ---------- cliente com dois locais: digitar o nome inteiro e sair do campo ----------
    await pagina.fill("#agCliente", "construtora alfa ltda");
    await pagina.press("#agCliente", "Tab");
    confere("nome fica como no cadastro", (await valor("agCliente")) === "Construtora Alfa Ltda", await valor("agCliente"));
    confere("com dois locais, o endereço espera a escolha", (await valor("agDestinoEndereco")) === "" && (await valor("agContato")) === "");
    confere("e-mails do último", (await valor("agEmails")) === "fin@alfa.com");
    const pagamento = await pagina.evaluate(() => [$("agFormaPagamento").value, prazosFormulario]);
    confere("pagamento da última entrega", JSON.stringify(pagamento) === JSON.stringify(["Boleto", ["28", "56"]]), pagamento);
    confere("avisa o que foi puxado e pede pra escolher o local", (await pagina.innerText("#toast")).includes("e-mails, pagamento") && (await pagina.innerText("#toast")).includes("Escolha um dos 2 locais"), await pagina.innerText("#toast"));
    confere("botões com nome do local e cidade, o mais recente primeiro", JSON.stringify(await botoesLocais()) === JSON.stringify([["Obra Centro | Brusque/SC", false], ["Obra Norte | Itajaí/SC", false]]), await botoesLocais());
    confere("título diz quantos locais", (await pagina.innerText("#tituloLocaisCliente")).includes("já usou 2 locais"));
    const locais = await opcoes("listaLocaisCliente");
    confere("lista do endereço também mostra nome e cidade", JSON.stringify(locais) === JSON.stringify([["Rua B, 200, Centro, Brusque/SC", "Obra Centro · Brusque/SC"], ["Rua C, 5, Itajaí/SC", "Obra Norte · Itajaí/SC"]]), locais);
    confere("lista ligada no endereço de entrega", (await pagina.getAttribute("#agDestinoEndereco", "list")) === "listaLocaisCliente" && !(await pagina.getAttribute("#agOrigemEndereco", "list")));

    // ---------- clicou no local errado e depois no certo ----------
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=1");
    confere("clicar no local preenche tudo dele", (await valor("agDestinoEndereco")) === "Rua C, 5, Itajaí/SC" && (await valor("agDestinoNome")) === "Obra Norte" && (await valor("agLinkDestino")) === "https://maps/norte" && (await valor("agContato")) === "Pedro 47 8888");
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=0");
    confere("clicar no outro troca endereço, nome, link e contato", (await valor("agDestinoEndereco")) === "Rua B, 200, Centro, Brusque/SC" && (await valor("agDestinoNome")) === "Obra Centro" && (await valor("agLinkDestino")) === "" && (await valor("agContato")) === "João 47 9999");
    confere("botão do local escolhido fica marcado", JSON.stringify((await botoesLocais()).map(b => b[1])) === "[true,false]", await botoesLocais());
    await pagina.$eval("#blocoLocaisCliente", e => e.scrollIntoView({ block: "center" }));
    await pagina.screenshot({ path: path.join(__dirname, "capturas", "agenda-locais-cliente.png") });
    await pagina.fill("#agContato", "Carlos 47 7777");
    await escolher("agDestinoEndereco", "Rua C, 5, Itajaí/SC");
    confere("escolher na lista do endereço também troca tudo, até o contato digitado", (await valor("agDestinoNome")) === "Obra Norte" && (await valor("agContato")) === "Pedro 47 8888");
    confere("retirada continua W Rental", (await valor("agOrigemEndereco")) === "");

    // ---------- um local só: já vem preenchido ----------
    await novo();
    await pagina.fill("#agEmails", "meu@x.com");
    await escolher("agCliente", "Mercado Beta");
    confere("um local só: escolher da lista já preenche", (await valor("agDestinoEndereco")) === "Av D, 9, Blumenau/SC" && (await valor("agDestinoNome")) === "Loja" && (await valor("agContato")) === "Ana");
    confere("e-mail digitado fica", (await valor("agEmails")) === "meu@x.com");
    confere("o CNPJ do faturamento do último agendamento dele", (await valor("agCnpj")) === "11.222.333/0001-81", await valor("agCnpj"));
    confere("pagamento do cliente", (await pagina.inputValue("#agFormaPagamento")) === "Depósito");
    confere("um local só: botão já marcado", JSON.stringify(await botoesLocais()) === JSON.stringify([["Loja | Blumenau/SC", true]]), await botoesLocais());

    // ---------- trocou de cliente antes de salvar ----------
    await pagina.fill("#agObsEntrega", "x");
    await pagina.fill("#agDestinoNome", "Loja Nova");
    await pagina.fill("#agCliente", "Construtora Alfa Ltda");
    await pagina.press("#agCliente", "Tab");
    confere("trocar de cliente: o que veio sozinho do outro sai (o CNPJ também)", (await valor("agDestinoEndereco")) === "" && (await valor("agContato")) === "" && (await valor("agCnpj")) === "");
    confere("trocar de cliente: o que foi digitado fica", (await valor("agDestinoNome")) === "Loja Nova" && (await valor("agEmails")) === "meu@x.com");
    confere("trocar de cliente: pagamento que veio sozinho é trocado", (await pagina.inputValue("#agFormaPagamento")) === "Boleto");

    // ---------- o mesmo cliente digitado sem o LTDA ----------
    await novo();
    await pagina.fill("#agCliente", "Elétrica NSC");
    await pagina.press("#agCliente", "Tab");
    confere("sem LTDA: acha o cliente e fica o nome mais usado", (await valor("agCliente")) === "ELETRICA NSC LTDA", await valor("agCliente"));
    confere("sem LTDA: os locais de todos os jeitos de escrever, e os e-mails", JSON.stringify((await botoesLocais()).map(b => b[0])) === JSON.stringify(["Galpão | Joinville/SC", "Obra Sul | Gaspar/SC"]) && (await valor("agEmails")) === "nsc@x.com", await botoesLocais());

    // ---------- coleta: local do cliente é a retirada ----------
    await novo("Coleta");
    await escolher("agCliente", "Construtora Alfa Ltda");
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=0");
    confere("coleta: endereço vai na retirada", (await valor("agOrigemEndereco")) === "Rua B, 200, Centro, Brusque/SC" && (await valor("agOrigemNome")) === "Obra Centro" && (await valor("agDestinoEndereco")) === "");
    confere("coleta: sem pagamento", (await pagina.inputValue("#agFormaPagamento")) === "");
    confere("coleta: lista na retirada", (await pagina.getAttribute("#agOrigemEndereco", "list")) === "listaLocaisCliente");

    // ---------- transferência entre obras: local de coleta e local de entrega ----------
    const botoes = (id) => pagina.$$eval(`#${id} .chip-local`, l => l.map(b => [b.innerText.replace(/\s*\n\s*/g, " | "), b.classList.contains("ativo")]));
    await novo("Transferência");
    const telaTransferencia = await pagina.evaluate(() => ({
        coleta: $("textoTituloRetirada").innerText, entrega: $("tituloEntregaLocal").innerText,
        contato: $("rotuloContato").innerText, contatoColeta: !!$("agContatoOrigem").offsetParent,
        retiradaAberta: !$("tituloRetirada").classList.contains("recolhida")
    }));
    confere("transferência: Local de coleta e Local de entrega, cada um com o seu contato", JSON.stringify(telaTransferencia) === JSON.stringify({ coleta: "📍 Local de coleta", entrega: "📍 Local de entrega", contato: "Contato no local de entrega", contatoColeta: true, retiradaAberta: true }), telaTransferencia);
    await escolher("agCliente", "Construtora Alfa Ltda");
    confere("transferência: com dois locais, os dois lados esperam a escolha", (await valor("agOrigemEndereco")) === "" && (await valor("agDestinoEndereco")) === "" && (await valor("agEmails")) === "fin@alfa.com");
    confere("transferência: uma fileira de botões para cada lado", JSON.stringify(await botoes("chipsLocaisCliente")) === JSON.stringify([["Obra Centro | Brusque/SC", false], ["Obra Norte | Itajaí/SC", false]]) && JSON.stringify(await botoes("chipsLocaisEntrega")) === JSON.stringify(await botoes("chipsLocaisCliente")), [await botoes("chipsLocaisCliente"), await botoes("chipsLocaisEntrega")]);
    confere("transferência: cada fileira diz o lado", (await pagina.innerText("#tituloLocaisCliente")).includes("escolha o de coleta") && (await pagina.innerText("#tituloLocaisEntrega")).includes("escolha o de entrega"), [await pagina.innerText("#tituloLocaisCliente"), await pagina.innerText("#tituloLocaisEntrega")]);
    confere("transferência: avisa para escolher os dois", (await pagina.innerText("#toast")).includes("Escolha os locais de coleta e de entrega"), await pagina.innerText("#toast"));
    confere("transferência: lista nos dois endereços", (await pagina.getAttribute("#agOrigemEndereco", "list")) === "listaLocaisCliente" && (await pagina.getAttribute("#agDestinoEndereco", "list")) === "listaLocaisCliente");
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=1");
    confere("botão de cima: vai no local de coleta, com o contato da coleta", (await valor("agOrigemEndereco")) === "Rua C, 5, Itajaí/SC" && (await valor("agOrigemNome")) === "Obra Norte" && (await valor("agLinkOrigem")) === "https://maps/norte" && (await valor("agContatoOrigem")) === "Pedro 47 8888" && (await valor("agContato")) === "" && (await valor("agDestinoEndereco")) === "");
    await pagina.click("#chipsLocaisEntrega .chip-local >> nth=0");
    confere("botão de baixo: vai no local de entrega, com o contato da entrega", (await valor("agDestinoEndereco")) === "Rua B, 200, Centro, Brusque/SC" && (await valor("agDestinoNome")) === "Obra Centro" && (await valor("agContato")) === "João 47 9999" && (await valor("agOrigemEndereco")) === "Rua C, 5, Itajaí/SC" && (await valor("agContatoOrigem")) === "Pedro 47 8888");
    confere("cada fileira marca o local do seu lado", JSON.stringify((await botoes("chipsLocaisCliente")).map(b => b[1])) === "[false,true]" && JSON.stringify((await botoes("chipsLocaisEntrega")).map(b => b[1])) === "[true,false]");
    await pagina.$eval("#blocoLocaisCliente", e => e.scrollIntoView({ block: "start" }));
    await pagina.screenshot({ path: path.join(__dirname, "capturas", "agenda-transferencia-locais.png") });
    await escolher("agDestinoEndereco", "Rua C, 5, Itajaí/SC");
    confere("escolher na lista do endereço de entrega troca só a entrega", (await valor("agDestinoNome")) === "Obra Norte" && (await valor("agContato")) === "Pedro 47 8888" && (await valor("agOrigemNome")) === "Obra Norte" && (await valor("agContatoOrigem")) === "Pedro 47 8888");

    // salvar: o contato da coleta vai na coluna contato_origem
    await pagina.fill("#agContatoOrigem", "Ana 47 1111");
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WAE18R009");
    await pagina.evaluate(() => { window.__gravados.length = 0; });
    await pagina.click("#btnSalvarAgenda");
    await pagina.waitForTimeout(200);
    const gravado = await pagina.evaluate(() => window.__gravados.pop());
    confere("salvar a transferência grava os dois contatos", gravado?.modo === "insert" && gravado.dados.contato_origem === "Ana 47 1111" && gravado.dados.contato === "Pedro 47 8888" && gravado.dados.origem_endereco === "Rua C, 5, Itajaí/SC", gravado?.dados);

    // um local só: vai na coleta (a máquina está lá); a entrega a pessoa escolhe
    await novo("Transferência");
    await escolher("agCliente", "Mercado Beta");
    confere("transferência com um local só: já vem no local de coleta, com o contato", (await valor("agOrigemEndereco")) === "Av D, 9, Blumenau/SC" && (await valor("agOrigemNome")) === "Loja" && (await valor("agContatoOrigem")) === "Ana" && (await valor("agDestinoEndereco")) === "" && (await valor("agContato")) === "");
    confere("e pede o local de entrega", (await pagina.innerText("#toast")).includes("Escolha o local de entrega"), await pagina.innerText("#toast"));

    // os locais de uma transferência antiga também são sugeridos, cada um com o seu contato
    await novo("Entrega");
    await escolher("agCliente", "Gama Transferências");
    confere("transferência antiga: os dois locais viram sugestão (a entrega primeiro)", JSON.stringify((await botoes("chipsLocaisCliente")).map(b => b[0])) === JSON.stringify(["Obra 2 | Itajaí/SC", "Obra 1 | Itajaí/SC"]) && !(await pagina.isVisible("#blocoLocaisEntrega")), await botoes("chipsLocaisCliente"));
    await pagina.click("#chipsLocaisCliente .chip-local >> nth=1");
    confere("o local de coleta antigo vem com o contato da coleta", (await valor("agDestinoEndereco")) === "Rua X, 1, Itajaí/SC" && (await valor("agContato")) === "Ana 47 1111", await valor("agContato"));

    // fora da transferência o contato da coleta não vai para o banco (funciona antes do SQL)
    await pagina.evaluate(() => { $("agContatoOrigem").value = "sobrou"; });
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WAE18R008");
    await pagina.evaluate(() => { window.__gravados.length = 0; });
    await pagina.click("#btnSalvarAgenda");
    await pagina.waitForTimeout(200);
    const entrega = await pagina.evaluate(() => window.__gravados.pop());
    confere("entrega: sem a coluna contato_origem", entrega?.modo === "insert" && !("contato_origem" in entrega.dados), entrega && Object.keys(entrega.dados));
    const regras = await pagina.evaluate(() => {
        const conferir = (dados, anterior) => { conferirContatoColeta(dados, anterior); return "contatoOrigem" in dados ? dados.contatoOrigem : "(fora)"; };
        return [
            conferir({ tipo: "Transferência", contatoOrigem: "" }, null),
            conferir({ tipo: "Transferência", contatoOrigem: "" }, { contatoOrigem: "Ana" }),
            conferir({ tipo: "Entrega", contatoOrigem: "x" }, { contatoOrigem: "Ana" })
        ];
    });
    confere("contato da coleta vazio e sem ter tido: não vai; apagado ou trocou de tipo: vai vazio", JSON.stringify(regras) === JSON.stringify(["(fora)", "", ""]), regras);

    // Zap e coluna Contato
    const zap = await pagina.evaluate(() => {
        const item = { ...agendamentos.find(ag => ag.id === 2), data: "2026-12-01", frete: "450,00" };
        const contatos = (texto) => texto.split("\n").filter(linha => linha.startsWith("Contato"));
        return {
            transferencia: contatos(montarTextoZap(item).texto),
            semColeta: contatos(montarTextoZap({ ...item, contatoOrigem: "", freteConta: "cliente" }).texto),
            entrega: contatos(montarTextoZap({ ...agendamentos.find(ag => ag.id === 1), data: "2026-12-01" }).texto),
            celula: textoContatoCelula(item),
            celulaEntrega: textoContatoCelula(agendamentos.find(ag => ag.id === 1))
        };
    });
    confere("Zap da transferência: o contato de cada local", JSON.stringify(zap.transferencia) === JSON.stringify(["Contato no local de coleta: Ana 47 1111", "Contato no local de entrega: Bia 47 2222"]), zap.transferencia);
    confere("Zap: sem o contato da coleta e frete do cliente, aponta para baixo", JSON.stringify(zap.semColeta) === JSON.stringify(["Contato no local de coleta: abaixo ⤵️", "Contato no local de entrega: Bia 47 2222"]), zap.semColeta);
    confere("Zap dos outros tipos continua igual", JSON.stringify(zap.entrega) === JSON.stringify(["Contato de quem vai receber: João 47 9999"]), zap.entrega);
    confere("coluna Contato: os dois, com o local", zap.celula === "Coleta: Ana 47 1111 · Entrega: Bia 47 2222" && zap.celulaEntrega === "João 47 9999", [zap.celula, zap.celulaEntrega]);

    // ---------- cliente novo e edição ----------
    await novo();
    await pagina.fill("#agCliente", "Cliente Novo");
    await pagina.press("#agCliente", "Tab");
    confere("cliente desconhecido não puxa nada", (await valor("agDestinoEndereco")) === "" && (await valor("agEmails")) === "");

    await pagina.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    await pagina.fill("#agContato", "");
    await pagina.fill("#agCliente", "Construtora Alfa Ltda");
    await pagina.press("#agCliente", "Tab");
    confere("editando: o cliente que já estava não puxa de novo", (await valor("agContato")) === "");
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho(1); });

    // ---------- sem a coluna contato_origem no banco: busca de novo sem ela ----------
    const semColuna = await pagina.evaluate(async () => {
        window.__semContatoOrigem = true;
        historicoClientes = [];
        historicoClientesEm = 0;
        await carregarHistoricoClientes();
        window.__semContatoOrigem = false;
        return { semContato: colunasFaltandoHistorico.has("contato_origem"), clientes: historicoClientes.length };
    });
    confere("sem a coluna contato_origem: busca de novo sem ela, com os mesmos clientes", semColuna.semContato === true && semColuna.clientes === 7, semColuna);

    // ---------- sem as duas colunas novas (contato_origem e cnpj_faturamento): busca sem as duas ----------
    const semAsDuas = await pagina.evaluate(async () => {
        colunasFaltandoHistorico.clear();
        window.__semContatoOrigem = true;
        window.__semCnpj = true;
        historicoClientes = [];
        historicoClientesEm = 0;
        await carregarHistoricoClientes();
        window.__semContatoOrigem = false;
        window.__semCnpj = false;
        return { faltando: [...colunasFaltandoHistorico].sort(), clientes: historicoClientes.length, cnpj: historicoClientes.find(item => item.id === 11)?.cnpjFaturamento };
    });
    confere("sem as colunas contato_origem e cnpj_faturamento: busca sem as duas, com os mesmos clientes (sem o CNPJ)", JSON.stringify(semAsDuas.faltando) === JSON.stringify(["cnpj_faturamento", "contato_origem"]) && semAsDuas.clientes === 7 && semAsDuas.cnpj === "", semAsDuas);

    // ---------- sem internet: os clientes da cópia do aparelho ----------
    const daCopia = await pagina.evaluate(async () => {
        window.__semRede = true;
        historicoClientes = [];
        historicoClientesEm = 0;
        await carregarHistoricoClientes();
        window.__semRede = false;
        return { clientes: historicoClientes.length, em: historicoClientesEm };
    });
    confere("sem internet: os clientes da cópia do aparelho (e a próxima abertura tenta o banco de novo)", daCopia.clientes === 7 && daCopia.em === 0, daCopia);

    confere("sem erros no console", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
