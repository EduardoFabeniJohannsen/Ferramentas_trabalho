// Página "Análise de fretes" (analise-fretes.html, só admin): resumo (fretes, valor, nosso
// custo, médias, viagens por dia), tabela por transportadora, gráfico de viagens com a dica,
// comparação por cidade (alerta por modelo quando a mais usada cobra mais), frete por modelo e
// cidade (só entregas e coletas de 1 máquina: tendência, transportadoras, mês a mês), filtros
// (inclusive transportadora), o 📥 Excel (a janela do relatório: abas, resumo, ordem, total e as informações; o arquivo baixado é aberto e conferido) e a busca no banco (período, lixeira, de 1000 em 1000). Os números esperados foram feitos
// à mão a partir dos agendamentos abaixo. Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// guarda cada consulta (tabela e chamadas) e responde a faixa pedida em .range()
const clienteFalso = `
window.__consultas = [];
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        window.__consultas.push({ tabela, chamadas });
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    if(tabela !== "agendamentos") return ok({ data: [], error: null });
                    if(window.__falhaBanco) return ok({ data: null, error: { message: "falhou", code: "500" } });
                    const faixa = chamadas.find(chamada => chamada[0] === "range");
                    const linhas = window.__agendamentos || [];
                    return ok({ data: faixa ? linhas.slice(faixa[1], faixa[2] + 1) : linhas, error: null });
                };
                return (...argumentos) => { chamadas.push([nome, ...argumentos]); return q; };
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "chefe@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async () => ({ data: null, error: null }) },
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
function recursoDaPagina(){ return "analise-fretes"; }
function nomeArquivoAtual(){ return "analise-fretes.html"; }`;

const ag = (id, data, tipo, status, transportadora, plataforma, frete, conta, extra = {}) => ({
    id, data, tipo, status, transportadora, plataforma, frete, frete_conta: conta,
    frete_nossa: null, origem_endereco: "W Rental", destino_endereco: "", ...extra
});

// outubro/2026 (1º de outubro é quinta)
const AGENDAMENTOS = [
    ag(1, "2026-10-02", "Entrega", "Concluído", "Transp A", "WAE1520", 300, "nossa", { destino_endereco: "Rua X, 10, Centro, Brusque/SC", horario: "10:00", cliente: "Construtora Alfa", proposta: "712804", motorista: "João", origem_nome: "W Rental Itajaí", origem_endereco: "Av. Abrahão, 3455, Itajaí/SC", destino_nome: "Obra Alfa",
        ficha_locacao: "F-123", contrato_bid: true, vendedor: "Ana", nf_remessa: "88123", data_cobranca: "2026-10-03", forma_pagamento: "Boleto", prazos_pagamento: [28, 35], pedido_compra: true, pedido_numero: "PC-77" }),
    ag(2, "2026-10-02", "Entrega", "Concluído", "Transp A", "2x WAE15 + WTE14046", 600, "nossa", { destino_endereco: "Rua Y, Brusque - SC", horario: "08:00", cliente: "Beta" }),
    // coleta: a cidade do cliente é a origem; o frete é por conta do cliente
    ag(3, "2026-10-03", "Coleta", "Confirmado", "Transp B", "WAE1530", 250, "cliente", { origem_endereco: "Rua Z, 5, Brusque/SC", destino_endereco: "W Rental" }),
    // dividido: nosso custo é só a nossa parte
    ag(4, "2026-10-05", "Entrega", "Concluído", "Transp B", "WTE14046", 400, "dividido", { frete_nossa: 100, destino_endereco: "Av. Brasil, 200, Blumenau/SC", tarefas_adm: { nf: { numero: "77001" } } }),
    ag(5, "2026-10-05", "Entrega", "Cancelado", "Transp A", "WAE1520", 999, "nossa", { destino_endereco: "Brusque/SC" }),
    ag(6, "2026-10-07", "Entrega", "Confirmado", "Transp A", "WAE1520", null, "nossa", { destino_endereco: "Rua A, Brusque/SC" }),
    ag(7, "2026-10-07", "Troca técnica", "Concluído", "", "WAE1540", null, null, { plataforma_recolha: "WAE1541" }),
    // fora do período (o banco simulado não filtra: a página confere também)
    ag(8, "2026-09-15", "Entrega", "Concluído", "Transp B", "WAE1520", 100, "nossa", { destino_endereco: "Itajaí/SC" }),
    ag(9, "2026-10-10", "Entrega", "Concluído", "Transp A", "WAE1520", 500, "nossa", { destino_endereco: "Rua B, Itajaí/SC" }),
    ag(10, "2026-10-11", "Entrega", "Concluído", "Transp A", "WAE1520", 540, "nossa", { destino_endereco: "Rua C, Itajaí/SC" }),
    ag(11, "2026-10-12", "Entrega", "Concluído", "Transp B", "WAE1520", 400, "nossa", { destino_endereco: "Rua D, Itajaí/SC" })
];

// 1º semestre de 2026, para o frete por modelo e cidade (tendência e mês a mês)
const brusque = { destino_endereco: "Rua X, 10, Brusque/SC" };
const AGENDAMENTOS_MODELO = [
    ag(21, "2026-01-10", "Entrega", "Concluído", "Transp A", "WAD12001", 400, "nossa", brusque),
    ag(22, "2026-01-20", "Entrega", "Concluído", "Transp B", "WAD12002", 350, "nossa", brusque),
    // coleta: a cidade é a da origem
    ag(23, "2026-02-15", "Coleta", "Concluído", "Transp A", "WAD12003", 420, "nossa", { origem_endereco: "Rua Z, Brusque/SC", destino_endereco: "W Rental" }),
    ag(24, "2026-04-05", "Entrega", "Concluído", "Transp A", "WAD12004", 460, "nossa", brusque),
    // mesmo dia: a de 14:00 é a última
    ag(25, "2026-05-10", "Entrega", "Concluído", "Transp A", "WAD12005", 480, "nossa", { ...brusque, horario: "09:00" }),
    ag(26, "2026-05-10", "Entrega", "Concluído", "Transp B", "WAD12006", 390, "nossa", { ...brusque, horario: "14:00", cliente: "Obra Beta" }),
    ag(27, "2026-04-20", "Entrega", "Concluído", "", "WAD12007", 410, "nossa", brusque),
    ag(28, "2026-03-01", "Entrega", "Concluído", "Transp A", "WTE16001", 900, "nossa", brusque),
    // fora: 2 máquinas (negociado à parte), troca técnica e sem cidade no endereço
    ag(29, "2026-03-02", "Entrega", "Concluído", "Transp A", "WAD12008 + WTE16002", 1200, "nossa", brusque),
    ag(30, "2026-03-03", "Troca técnica", "Concluído", "Transp A", "WAD12009", 300, "nossa", { ...brusque, plataforma_recolha: "WAD12010" }),
    ag(31, "2026-03-04", "Entrega", "Concluído", "Transp A", "WAD12011", 500, "nossa", { destino_endereco: "Rua sem cidade, 100" }),
    ag(32, "2026-02-01", "Entrega", "Concluído", "Transp A", "WAD12012", 500, "nossa", { destino_endereco: "Rua B, Itajaí/SC" }),
    ag(33, "2026-05-01", "Entrega", "Concluído", "Transp A", "WAD12013", 450, "nossa", { destino_endereco: "Rua C, Itajaí/SC" })
];

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// fora do bloco: uma exceção no meio fecha o navegador (senão o processo fica preso)
let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (tela, agendamentos, opcoes = {}) => {
        // celular: como o iPhone (respeita a meta viewport e o toque)
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo", ...(opcoes.celular ? { isMobile: true, hasTouch: true } : {}) });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "admin.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        await contexto.addInitScript(({ agendamentos, falha, quantos }) => {
            window.__agendamentos = quantos
                ? Array.from({ length: quantos }, (_, i) => ({ id: i + 1, data: "2026-10-15", tipo: "Entrega", status: "Confirmado", transportadora: "Transp A", plataforma: "WAE1520", frete: 100, frete_conta: "nossa", destino_endereco: "Itajaí/SC" }))
                : agendamentos;
            window.__falhaBanco = !!falha;
        }, { agendamentos, falha: opcoes.falha, quantos: opcoes.quantos });
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://admin.test/analise-fretes.html");
        await pagina.waitForSelector("#resumoFretes .cartao-resumo");
        return { contexto, pagina, erros };
    };

    // espera a página terminar (sem waitForFunction: a CSP da página bloqueia)
    const esperar = async (pagina, condicao, argumento) => {
        for(let vez = 0; vez < 60; vez++){
            if(await pagina.evaluate(condicao, argumento)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    const definirPeriodo = async (pagina, de, ate) => {
        await pagina.evaluate(([de, ate]) => {
            document.getElementById("analiseDe").value = de;
            document.getElementById("analiseAte").value = ate;
            document.getElementById("analiseAte").dispatchEvent(new Event("change", { bubbles: true }));
        }, [de, ate]);
        await esperar(pagina, () => !carregandoAnalise);
    };

    const resumo = (pagina) => pagina.$$eval(".cartao-resumo", cartoes => Object.fromEntries(cartoes.map(cartao => [
        cartao.querySelector(".cartao-titulo").innerText,
        [cartao.querySelector(".cartao-valor").innerText, cartao.querySelector(".cartao-detalhe")?.innerText || ""]
    ])));

    const tabela = (pagina, id) => pagina.$$eval(`#${id} tr`, linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));

    // ---------- abre: últimos 30 dias, busca no banco certo ----------
    const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);

    const busca = await pagina.evaluate(() => {
        const consulta = window.__consultas.filter(item => item.tabela === "agendamentos").pop();
        return { chamadas: consulta.chamadas, de: document.getElementById("analiseDe").value, ate: document.getElementById("analiseAte").value };
    });
    const chamada = (nome) => busca.chamadas.find(item => item[0] === nome);
    const hoje = await pagina.evaluate(() => isoDaData(new Date()));
    const trintaDias = await pagina.evaluate(() => isoDaData(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 29)));
    confere("abre nos últimos 30 dias (com hoje)", busca.de === trintaDias && busca.ate === hoje, [busca.de, busca.ate]);
    confere("o atalho 30 dias fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="30"]').classList.contains("ativo")));
    confere("pede ao banco só o período", JSON.stringify(chamada("gte")) === JSON.stringify(["gte", "data", busca.de]) && JSON.stringify(chamada("lte")) === JSON.stringify(["lte", "data", busca.ate]), busca.chamadas);
    confere("sem os da lixeira", JSON.stringify(chamada("is")) === JSON.stringify(["is", "excluido_em", null]), busca.chamadas);
    confere("só as colunas que usa (com as do 📥 Excel)", !chamada("select")[1].includes("*") && ["frete_nossa", "ficha_locacao", "nf_remessa", "data_cobranca", "prazos_pagamento"].every(coluna => chamada("select")[1].includes(coluna)), chamada("select"));
    confere("na própria página, o menu não repete o link dela", await pagina.evaluate(() => !!document.querySelector('.topbar a[href="admin.html"]') && !document.querySelector('.topbar a[href="analise-fretes.html"]')));

    // ---------- outubro ----------
    await definirPeriodo(pagina, "2026-10-01", "2026-10-31");

    let r = await resumo(pagina);
    confere("conta 9 agendamentos (sem o cancelado e o de setembro)", (await pagina.innerText("#contagemAnalise")) === "9 agendamentos", await pagina.innerText("#contagemAnalise"));
    confere("resumo: fretes, com o que está sem transportadora", r["Fretes"][0] === "9" && r["Fretes"][1] === "1 sem transportadora", r["Fretes"]);
    confere("resumo: valor (só o que tem valor) e aviso dos sem valor", r["Valor dos fretes"][0] === "R$ 2.990,00" && r["Valor dos fretes"][1].includes("2 fretes sem valor"), r["Valor dos fretes"]);
    confere("resumo: nosso custo (conta do cliente fica fora; do dividido, só a nossa parte)", r["Nosso custo"][0] === "R$ 2.440,00" && r["Nosso custo"][1] === "R$ 550,00 por conta do cliente", r["Nosso custo"]);
    confere("resumo: frete médio", r["Frete médio"][0] === "R$ 427,14", r["Frete médio"]);
    confere("resumo: frete por máquina (2x conta 2)", r["Frete por máquina"][0] === "R$ 332,22" && r["Frete por máquina"][1] === "11 máquinas transportadas", r["Frete por máquina"]);
    confere("resumo: viagens por dia e o dia mais cheio", r["Viagens por dia"][0] === "1,3" && r["Viagens por dia"][1].includes("02/10 (2)"), r["Viagens por dia"]);

    let linhas = await tabela(pagina, "corpoTransportadorasAnalise");
    confere("por transportadora: mais fretes primeiro, sem transportadora por último", linhas.map(l => l[0]).join("|") === "Transp A|Transp B|(Sem transportadora)", linhas.map(l => l[0]));
    confere("Transp A: fretes, parte, valor, parte do valor, custo, médio, por máquina e sem valor", JSON.stringify(linhas[0]) === JSON.stringify(["Transp A", "5", "56%", "R$ 1.940,00", "65%", "R$ 1.940,00", "R$ 485,00", "R$ 323,33", "1"]), linhas[0]);
    confere("Transp B: nosso custo menor que o valor (cliente e dividido)", JSON.stringify(linhas[1]) === JSON.stringify(["Transp B", "3", "33%", "R$ 1.050,00", "35%", "R$ 500,00", "R$ 350,00", "R$ 350,00", ""]), linhas[1]);
    confere("a barrinha da parte acompanha o número", (await pagina.$eval("#corpoTransportadorasAnalise tr .preenchido-parte", barra => barra.style.width)).startsWith("55.5"));

    linhas = await tabela(pagina, "corpoCidadesAnalise");
    confere("cidades com 2 ou mais transportadoras (Blumenau só teve uma)", linhas.filter(l => l.length === 1).map(l => l[0].split(" · ")[0]).join("|") === "Brusque/SC|Itajaí/SC", linhas);
    confere("coleta conta a cidade da origem (Transp B em Brusque)", linhas.some(l => l[0] === "Transp B" && l[1] === "1" && l[2] === "R$ 250,00"), linhas);
    confere("Brusque: no mesmo modelo (WAE15, 1 máquina) as duas fizeram 1 frete: sem alerta", !linhas.find(l => l[0].startsWith("Brusque")).join(" ").includes("⚠️"), linhas);
    confere("Itajaí: alerta do modelo em que a mais usada cobra mais", linhas.find(l => l[0].startsWith("Itajaí"))[0].includes("⚠️ WAE15: Transp A é a mais usada e cobra 30% a mais que Transp B"), linhas.find(l => l[0].startsWith("Itajaí")));

    // ---------- frete por modelo e cidade (outubro) ----------
    confere("modelo e cidade: o que entra e o que fica de fora", (await pagina.innerText("#foraPrecoModelo")) === "6 entregas e coletas entram na conta; ficam de fora 1 com mais de uma máquina, 1 sem valor.", await pagina.innerText("#foraPrecoModelo"));
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("modelo: só fretes de 1 máquina (o de 2x WAE15 + WTE14 fica fora), sem tendência sem frete na 2ª metade", JSON.stringify(linhas) === JSON.stringify([
        ["WAE15", "5", "R$ 398,00", "R$ 250,00", "R$ 540,00", "R$ 400,00 em 12/10/2026", "—"],
        ["WTE14", "1", "R$ 400,00", "R$ 400,00", "R$ 400,00", "R$ 400,00 em 05/10/2026", "—"]
    ]), linhas);
    confere("modelo: as caixas com os modelos e as cidades do período", JSON.stringify(await pagina.$$eval("#analiseModelo option", o => o.map(x => x.value))) === JSON.stringify(["", "WAE15", "WTE14"]) && (await pagina.$$eval("#analiseCidade option", o => o.length)) === 4);
    await pagina.click('#corpoPrecoModelo button[data-arg="WAE15"]');
    linhas = await tabela(pagina, "corpoPrecoModelo");
    confere("clicar no modelo: uma linha por cidade (a coleta conta a cidade da origem)", (await pagina.inputValue("#analiseModelo")) === "WAE15" && (await pagina.innerText("#tituloNomePreco")) === "Cidade" && JSON.stringify(linhas) === JSON.stringify([
        ["Itajaí/SC", "3", "R$ 480,00", "R$ 400,00", "R$ 540,00", "R$ 400,00 em 12/10/2026", "—"],
        ["Brusque/SC", "2", "R$ 275,00", "R$ 250,00", "R$ 300,00", "R$ 250,00 em 03/10/2026", "—"]
    ]), linhas);
    confere("com o modelo, a caixa de cidade só tem as dele", JSON.stringify(await pagina.$$eval("#analiseCidade option", o => o.map(x => x.value))) === JSON.stringify(["", "Brusque/SC", "Itajaí/SC"]));
    await pagina.selectOption("#analiseTipo", "Troca técnica");
    confere("tipo que não é entrega nem coleta: explica", (await pagina.innerText("#corpoPrecoModelo")).includes("Esta comparação usa só entregas e coletas"), await pagina.innerText("#corpoPrecoModelo"));
    await pagina.selectOption("#analiseTipo", "");
    await pagina.click("#btnLimparPreco");
    confere("✕ Limpar volta para todos os modelos (e o botão some)", (await pagina.inputValue("#analiseModelo")) === "" && (await tabela(pagina, "corpoPrecoModelo")).length === 2 && !(await pagina.isVisible("#btnLimparPreco")));

    // ---------- gráfico ----------
    confere("uma coluna por dia com viagem (31 dias, 7 com viagem)", (await pagina.$$("#graficoViagens .barra-viagens")).length === 7 && (await pagina.innerText("#tituloViagens")) === "Viagens por dia");
    // a letra do site (Inter) chegando depois muda a altura do texto e o gráfico desce:
    // mede só com ela carregada, senão o mouse cai fora do gráfico
    await pagina.evaluate(() => document.fonts.ready.then(() => true));
    const caixa = await pagina.$eval("#graficoViagens svg", svg => { const c = svg.getBoundingClientRect(); return { x: c.x, y: c.y, w: c.width, h: c.height }; });
    const passo = (caixa.w - 32 - 8) / 31;
    await pagina.mouse.move(caixa.x + 32 + passo * 1.5, caixa.y + caixa.h - 30);
    let dica = await pagina.innerText("#dicaViagens");
    confere("passar o mouse: dia, viagens, valor e quem fez", dica.includes("sex, 02/10") && dica.includes("2 viagens") && dica.includes("R$ 900,00 em fretes") && dica.includes("Transp A: 2"), dica);
    confere("a coluna fica em destaque", (await pagina.$$("#graficoViagens .barra-viagens.destacada")).length === 1);
    await pagina.mouse.move(caixa.x + 32 + passo * 3.5, caixa.y + 20);
    dica = await pagina.innerText("#dicaViagens");
    confere("o alto da coluna (fora da barra) também responde; dia vazio diz isso", dica.includes("dom, 04/10") && dica.includes("Nenhuma viagem"), dica);
    await pagina.mouse.move(caixa.x + caixa.w / 2, caixa.y + caixa.h + 60);
    confere("saiu do gráfico: a dica some", await pagina.$eval("#dicaViagens", d => d.hidden));
    await pagina.click(".numeros-viagens summary");
    linhas = await tabela(pagina, "corpoViagensAnalise");
    confere("os números do gráfico em tabela (só dias com viagem)", linhas.length === 7 && JSON.stringify(linhas[0]) === JSON.stringify(["sex, 02/10", "2", "R$ 900,00", "Transp A: 2"]), linhas[0]);
    await pagina.screenshot({ path: path.join(saida, "analise-fretes.png"), fullPage: true });

    // ---------- filtros ----------
    await pagina.selectOption("#analiseTipo", "Coleta");
    r = await resumo(pagina);
    confere("tipo Coleta: só a coleta, por conta do cliente", r["Fretes"][0] === "1" && r["Valor dos fretes"][0] === "R$ 250,00" && r["Nosso custo"][0] === "R$ 0,00", r);
    confere("tipo mostra o nome da tela (Transferência entre obras)", await pagina.evaluate(() => [...document.getElementById("analiseTipo").options].some(opcao => opcao.value === "Transferência" && opcao.text === "Transferência entre obras")));
    await pagina.selectOption("#analiseTipo", "");
    await pagina.check("#analiseConcluidos");
    confere("só concluídos", (await resumo(pagina))["Fretes"][0] === "7", (await resumo(pagina))["Fretes"]);
    await pagina.uncheck("#analiseConcluidos");

    // ---------- transportadora e 📥 Excel ----------
    confere("transportadoras na caixa: as do período, sem transportadora por último", JSON.stringify(await pagina.$$eval("#analiseTransportadora option", opcoes => opcoes.map(opcao => opcao.value))) === JSON.stringify(["", "Transp A", "Transp B", "(Sem transportadora)"]));
    await pagina.selectOption("#analiseTransportadora", "Transp A");
    confere("transportadora: só os fretes dela", (await resumo(pagina))["Fretes"][0] === "5" && (await tabela(pagina, "corpoTransportadorasAnalise")).length === 1, (await resumo(pagina))["Fretes"]);
    confere("a planilha só é baixada no clique", await pagina.evaluate(() => !window.XLSX && !document.querySelector('script[src*="xlsx"]')));

    // abre a janela do 📥 Excel, faz o que for preciso nela (escolher) e baixa; o arquivo é aberto
    // na própria página (com a biblioteca que ela carregou)
    const abrirRelatorio = async () => {
        await pagina.click("#btnExcelFretes");
        await pagina.waitForSelector("#modalRelatorioFretes.aberto");
    };
    const baixarExcel = async (escolher) => {
        await abrirRelatorio();
        if(escolher) await escolher();
        const [download] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btnBaixarRelatorio")]);
        const conteudo = fs.readFileSync(await download.path()).toString("base64");
        const livro = await pagina.evaluate((base64) => {
            const lido = XLSX.read(base64, { type: "base64", cellNF: true });
            const abas = {};
            lido.SheetNames.forEach(nome => {
                const aba = lido.Sheets[nome];
                abas[nome] = {
                    linhas: XLSX.utils.sheet_to_json(aba, { header: 1, raw: true, defval: "" }),
                    celulas: Object.fromEntries(Object.entries(aba).filter(([chave]) => !chave.startsWith("!")).map(([chave, celula]) => [chave, { v: celula.v, w: celula.w, f: celula.f, z: celula.z }])),
                    filtro: aba["!autofilter"]?.ref || ""
                };
            });
            return { nomes: lido.SheetNames, abas };
        }, conteudo);
        return { nome: download.suggestedFilename(), ...livro };
    };
    const marcadas = () => pagina.$$eval("#gruposRelatorioFretes input:checked", lista => lista.map(marca => marca.dataset.coluna));
    const ordemColunas = () => pagina.$$eval("#ordemRelatorioFretes li span", lista => lista.map(nome => nome.textContent));

    await abrirRelatorio();
    const inicial = await pagina.evaluate(() => ({
        abas: document.getElementById("relatorioAbas").value, resumo: document.getElementById("relatorioResumo").value,
        ordem: document.getElementById("relatorioOrdem").value, total: document.getElementById("relatorioTotal").checked,
        grupos: [...document.querySelectorAll("#gruposRelatorioFretes legend")].map(legenda => legenda.textContent),
        info: document.getElementById("infoRelatorioFretes").innerText, previa: document.getElementById("previaRelatorioFretes").innerText
    }));
    confere("janela do relatório: de início, como era (uma aba por transportadora, resumo, data, total)", inicial.abas === "transportadora" && inicial.resumo === "transportadora" && inicial.ordem === "data" && inicial.total, inicial);
    confere("janela: as informações em grupos", JSON.stringify(inicial.grupos) === JSON.stringify(["Agendamento", "Cliente e contrato", "Máquinas", "Locais", "Frete", "NFs e cobrança", "Faturamento", "Observações e contato"]), inicial.grupos);
    confere("janela: as de sempre marcadas (com a transportadora)", (await marcadas()).join("|") === "data|horario|tipo|status|transportadora|motorista|cliente|proposta|maquinas|origem|destino|conta|valor|nossoCusto|doCliente", await marcadas());
    confere("janela: quantos fretes e os filtros da tela", inicial.info.startsWith("5 fretes com os filtros da tela") && inicial.info.includes("Transp A"), inicial.info);
    confere("janela: a prévia do arquivo", inicial.previa === "O arquivo vai ter: 1 aba: Transp A (5 fretes) · 15 colunas, com a linha de total.", inicial.previa);
    await pagina.screenshot({ path: path.join(saida, "analise-relatorio.png") });
    await pagina.keyboard.press("Escape");
    confere("Esc fecha a janela", !(await pagina.isVisible("#modalRelatorioFretes")));

    let excel = await baixarExcel();
    let aba = excel.abas["Transp A"];
    confere("baixou: a janela fecha", !(await pagina.isVisible("#modalRelatorioFretes")));
    confere("Excel de uma transportadora: nome do arquivo com ela e o período", excel.nome === "Fretes - Transp A - 01-10-2026 a 31-10-2026.xlsx", excel.nome);
    confere("Excel: uma aba só (sem Resumo)", JSON.stringify(excel.nomes) === JSON.stringify(["Transp A"]), excel.nomes);
    confere("Excel: título e filtros em cima", aba.linhas[0][0] === "Fretes - Transp A" && aba.linhas[1][0] === "Período: 01/10/2026 a 31/10/2026 · Todos os tipos · Concluídos e não concluídos (sem os cancelados)", aba.linhas.slice(0, 2));
    confere("Excel: títulos das colunas", aba.linhas[3].join("|") === "Data|Horário|Tipo|Status|Transportadora|Motorista|Cliente|Proposta|Máquinas|Sai de|Vai para|Frete por conta de|Valor do frete|Por nossa conta|Por conta do cliente", aba.linhas[3]);
    confere("Excel: 5 fretes na ordem da data e do horário", aba.linhas.length === 10 && aba.linhas[4][1] === "08:00" && aba.linhas[5][1] === "10:00", aba.linhas.map(l => l[1]));
    confere("Excel: o frete com transportadora, motorista, cliente, proposta, máquina, de onde sai e para onde vai", JSON.stringify(aba.linhas[5].slice(2, 13)) === JSON.stringify(["Entrega", "Concluído", "Transp A", "João", "Construtora Alfa", "712804", "WAE1520", "W Rental Itajaí - Itajaí/SC", "Obra Alfa - Brusque/SC", "Nossa conta", 300]), aba.linhas[5]);
    confere("Excel: data de verdade (número com formato de data)", typeof aba.celulas.A5.v === "number" && aba.celulas.A5.w === "02/10/2026" && aba.celulas.A5.z === "dd/mm/yyyy", aba.celulas.A5);
    confere("Excel: valor em número com formato de dinheiro", aba.celulas.M5.v === 600 && aba.celulas.M5.z === '"R$" #,##0.00', aba.celulas.M5);
    confere("Excel: frete sem valor fica em branco", aba.linhas[6][12] === "" && aba.linhas[6][0] !== "", aba.linhas[6]);
    confere("Excel: total em fórmula (soma de novo se mudarem um valor)", aba.linhas[9][0] === "Total: 5 fretes" && aba.celulas.M10.f === "SUM(M5:M9)" && aba.celulas.M10.v === 1940 && aba.celulas.N10.v === 1940 && aba.celulas.O10.v === 0, [aba.linhas[9], aba.celulas.M10]);
    confere("Excel: filtro nos títulos das colunas", aba.filtro === "A4:O9", aba.filtro);

    await pagina.selectOption("#analiseTransportadora", "");
    excel = await baixarExcel();
    confere("Excel de todas: Resumo na frente e uma aba por transportadora", excel.nome === "Fretes - 01-10-2026 a 31-10-2026.xlsx" && JSON.stringify(excel.nomes) === JSON.stringify(["Resumo", "Transp A", "Transp B", "(Sem transportadora)"]), [excel.nome, excel.nomes]);
    aba = excel.abas["Resumo"];
    confere("Resumo: cada transportadora com fretes, máquinas, valor, nossa parte e a do cliente", aba.linhas[3][0] === "Transportadora" && JSON.stringify(aba.linhas[5]) === JSON.stringify(["Transp B", 3, 3, 1050, 500, 550, 0]), aba.linhas[5]);
    confere("Resumo: total de tudo", JSON.stringify(aba.linhas[7]) === JSON.stringify(["Total", 9, 11, 2990, 2440, 550, 2]) && aba.celulas.B8.f === "SUM(B5:B7)", aba.linhas[7]);
    confere("Excel: troca técnica mostra a máquina recolhida", excel.abas["(Sem transportadora)"].linhas[4][8] === "WAE1540 (recolhe WAE1541)", excel.abas["(Sem transportadora)"].linhas[4]);
    confere("Excel: conta do cliente e dividido separam a nossa parte", JSON.stringify(excel.abas["Transp B"].linhas.slice(4, 6).map(l => l.slice(11))) === JSON.stringify([["Conta do cliente", 250, 0, 250], ["Dividido", 400, 100, 300]]), excel.abas["Transp B"].linhas.slice(4, 6));

    // ---------- uma aba só, com as informações escolhidas e na ordem escolhida ----------
    excel = await baixarExcel(async () => {
        await pagina.selectOption("#relatorioAbas", "nenhuma");
        await pagina.selectOption("#relatorioResumo", "nenhuma");
        await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="nenhuma"]');
        confere("nenhuma informação: a prévia avisa", (await pagina.innerText("#previaRelatorioFretes")).includes("Marque pelo menos uma informação"));
        await pagina.click("#btnBaixarRelatorio");
        confere("nenhuma informação: não baixa e avisa", (await pagina.innerText("#toast")).includes("Marque pelo menos uma informação") && await pagina.isVisible("#modalRelatorioFretes"));
        for(const id of ["valor", "pedido", "data", "transportadora", "cliente", "ficha", "bid", "vendedor", "nfRemessa", "inicioCobranca", "formaPagamento", "prazos"]){
            await pagina.check(`#gruposRelatorioFretes input[data-coluna="${id}"]`);
        }
        confere("marcada entra no lugar de sempre", (await ordemColunas()).join("|") === "Data|Transportadora|Cliente|Ficha de locação|Contrato BID|Vendedor|Valor do frete|NF de remessa|Início da cobrança|Forma de pagamento|Prazo de pagamento|Pedido de compra", await ordemColunas());
        await pagina.click('#ordemRelatorioFretes li[data-coluna="data"] button:last-of-type');
        await pagina.click('#ordemRelatorioFretes li[data-coluna="valor"] button:first-of-type');
        confere("◀ ▶ mudam a coluna de lugar", (await ordemColunas()).slice(0, 7).join("|") === "Transportadora|Data|Cliente|Ficha de locação|Contrato BID|Valor do frete|Vendedor", await ordemColunas());
        confere("a primeira não vai mais para a esquerda", await pagina.isDisabled('#ordemRelatorioFretes li:first-child button:first-of-type'));
        await pagina.selectOption("#relatorioOrdem", "valor");
        await pagina.uncheck("#relatorioTotal");
        confere("a prévia acompanha", (await pagina.innerText("#previaRelatorioFretes")) === "O arquivo vai ter: 1 aba: Fretes (9 fretes) · 12 colunas.", await pagina.innerText("#previaRelatorioFretes"));
        await pagina.screenshot({ path: path.join(saida, "analise-relatorio-escolhido.png") });
    });
    aba = excel.abas["Fretes"];
    confere("uma aba só, com todos", JSON.stringify(excel.nomes) === '["Fretes"]' && aba.linhas[0][0] === "Fretes", excel.nomes);
    confere("as colunas escolhidas, na ordem escolhida", aba.linhas[3].join("|") === "Transportadora|Data|Cliente|Ficha de locação|Contrato BID|Valor do frete|Vendedor|NF de remessa|Início da cobrança|Forma de pagamento|Prazo de pagamento|Pedido de compra", aba.linhas[3]);
    confere("maior valor primeiro, sem linha de total", JSON.stringify(aba.linhas.slice(4).map(l => l[5])) === JSON.stringify([600, 540, 500, 400, 400, 300, 250, "", ""]), aba.linhas.slice(4).map(l => l[5]));
    const alfa = aba.linhas.find(l => l[2] === "Construtora Alfa");
    confere("os campos novos do agendamento", JSON.stringify(alfa.slice(3, 5).concat(alfa.slice(6, 8), alfa.slice(9))) === JSON.stringify(["F-123", "Sim", "Ana", "88123", "Boleto", "28/35 DD", "Sim: PC-77"]), alfa);
    const celulaCobranca = Object.entries(aba.celulas).find(([chave, celula]) => chave.startsWith("I") && celula.w === "03/10/2026");
    confere("início da cobrança é data de verdade", !!celulaCobranca && celulaCobranca[1].z === "dd/mm/yyyy", celulaCobranca);
    const dividido = aba.linhas.find(l => l[0] === "Transp B" && l[5] === 400);
    confere("NF de remessa marcada no Administrativo antes da coluna; sem início da cobrança: o dia da entrega", dividido[7] === "77001" && typeof dividido[8] === "number", dividido);
    confere("coleta: sem início da cobrança", aba.linhas.find(l => l[5] === 250)[8] === "", aba.linhas.find(l => l[5] === 250));
    confere("uma aba só: a transportadora em cada linha (e a sem transportadora)", aba.linhas.slice(4).some(l => l[0] === "(Sem transportadora)"));

    // a escolha fica guardada
    await abrirRelatorio();
    const guardada = await pagina.evaluate(() => ({ abas: document.getElementById("relatorioAbas").value, ordem: document.getElementById("relatorioOrdem").value, total: document.getElementById("relatorioTotal").checked, salvo: JSON.parse(localStorage.getItem("analiseFretesRelatorio")) }));
    confere("abrir de novo: a escolha continua (guardada no navegador)", guardada.abas === "nenhuma" && guardada.ordem === "valor" && !guardada.total && guardada.salvo.colunas.length === 12 && (await ordemColunas())[0] === "Transportadora", guardada);
    await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="padrao"]');
    confere("As de sempre: volta às de sempre", (await marcadas()).length === 15 && (await ordemColunas())[0] === "Data");
    await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="todas"]');
    confere("Todas: marca tudo", (await marcadas()).length === await pagina.evaluate(() => COLUNAS_EXCEL.length));
    await pagina.click(".relatorio-cancelar");
    confere("Cancelar fecha sem baixar", !(await pagina.isVisible("#modalRelatorioFretes")));

    // ---------- uma aba por mês, com o resumo por tipo ----------
    excel = await baixarExcel(async () => {
        await pagina.selectOption("#relatorioAbas", "mes");
        await pagina.selectOption("#relatorioResumo", "tipo");
        await pagina.selectOption("#relatorioOrdem", "data");
        await pagina.check("#relatorioTotal");
        await pagina.click('[data-clique="marcarColunasRelatorio"][data-arg="padrao"]');
    });
    aba = excel.abas["Resumo"];
    confere("uma aba por mês e o resumo por tipo", JSON.stringify(excel.nomes) === '["Resumo","Outubro 2026"]' && aba.linhas[0][0] === "Fretes por tipo" && aba.linhas[3][0] === "Tipo" && JSON.stringify(aba.linhas.slice(4, 7).map(l => l.slice(0, 2))) === JSON.stringify([["Entrega", 7], ["Coleta", 1], ["Troca técnica", 1]]), [excel.nomes, aba.linhas.slice(3, 8)]);

    // troca de contrato: o frete da coleta e o da entrega (o banco guarda o total)
    const troca = await pagina.evaluate(() => [
        partesFreteExcel({ tipo: TIPO_TROCA_CONTRATO, valor: 500, banco: { frete_coleta: 200 } }),
        partesFreteExcel({ tipo: TIPO_ENTREGA, valor: 500, banco: { frete_coleta: 200 } })
    ]);
    confere("troca de contrato: o frete da coleta e o da entrega; nos outros tipos, vazio", JSON.stringify(troca) === JSON.stringify([{ coleta: 200, entrega: 300 }, null]), troca);
    await pagina.evaluate(() => localStorage.removeItem("analiseFretesRelatorio"));

    await pagina.selectOption("#analiseTipo", "Frete frustrado");
    let baixou = false;
    pagina.once("download", () => { baixou = true; });
    await pagina.click("#btnExcelFretes");
    await pagina.waitForTimeout(300);
    confere("nenhum frete com os filtros: avisa e não baixa", !baixou && (await pagina.innerText("#toast")).includes("Nenhum frete com esses filtros"), await pagina.innerText("#toast"));
    await pagina.selectOption("#analiseTipo", "");

    await definirPeriodo(pagina, "2026-01-01", "2026-10-31");
    confere("período longo: uma coluna por semana", (await pagina.innerText("#tituloViagens")) === "Viagens por semana" && (await pagina.$$("#graficoViagens .barra-viagens")).length === 4, (await pagina.$$("#graficoViagens .barra-viagens")).length);
    confere("a semana na tabela: segunda a domingo", (await tabela(pagina, "corpoViagensAnalise"))[1][0] === "28/09 a 04/10" && (await tabela(pagina, "corpoViagensAnalise"))[1][1] === "3", (await tabela(pagina, "corpoViagensAnalise"))[1]);
    confere("nenhum atalho marcado com datas escolhidas à mão", await pagina.evaluate(() => !document.querySelector(".atalhos-periodo .ativo")));

    await definirPeriodo(pagina, "2026-10-31", "2026-10-01");
    confere("data inicial depois da final: avisa", (await pagina.innerText("#corpoTransportadorasAnalise")).includes("a data inicial não pode passar da final"));

    await pagina.click('[data-arg="mes-passado"]');
    await esperar(pagina, () => !carregandoAnalise);
    const mesPassado = await pagina.evaluate(() => [document.getElementById("analiseDe").value, document.getElementById("analiseAte").value, periodoDoAtalho("mes-passado", new Date(2026, 0, 17))]);
    confere("mês passado: do dia 1 ao último dia (e em janeiro volta para dezembro)", mesPassado[0].endsWith("-01") && mesPassado[2].de === "2025-12-01" && mesPassado[2].ate === "2025-12-31", mesPassado);
    confere("o atalho clicado fica marcado", await pagina.evaluate(() => document.querySelector('[data-arg="mes-passado"]').classList.contains("ativo")));

    await pagina.click('[data-arg="365"]');
    await esperar(pagina, () => !carregandoAnalise);
    const dozeMeses = await pagina.evaluate(() => [document.getElementById("analiseDe").value, document.getElementById("analiseAte").value, isoDaData(new Date()), isoDaData(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() - 364))]);
    confere("12 meses: os últimos 365 dias, com hoje (e fica marcado)", dozeMeses[0] === dozeMeses[3] && dozeMeses[1] === dozeMeses[2] && await pagina.evaluate(() => document.querySelector('[data-arg="365"]').classList.contains("ativo")), dozeMeses);

    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- frete por modelo e cidade: 1º semestre (tendência e mês a mês) ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS_MODELO);
        // 01/01 a 30/06: a 2ª metade começa em 01/04
        await definirPeriodo(pagina, "2026-01-01", "2026-06-30");

        confere("semestre: o que fica de fora (2 máquinas, sem cidade; a troca nem conta)", (await pagina.innerText("#foraPrecoModelo")) === "10 entregas e coletas entram na conta; ficam de fora 1 com mais de uma máquina, 1 sem cidade no endereço.", await pagina.innerText("#foraPrecoModelo"));
        let linhas = await tabela(pagina, "corpoPrecoModelo");
        confere("semestre: por modelo, com a tendência (2ª metade contra a 1ª) e o último pelo horário", JSON.stringify(linhas) === JSON.stringify([
            ["WAD12", "9", "R$ 428,89", "R$ 350,00", "R$ 500,00", "R$ 390,00 em 10/05/2026", "▲ 5%"],
            ["WTE16", "1", "R$ 900,00", "R$ 900,00", "R$ 900,00", "R$ 900,00 em 01/03/2026", "—"]
        ]), linhas);
        confere("a tendência mostra as duas médias ao parar o mouse", (await pagina.$eval("#corpoPrecoModelo tr td:last-child", td => td.title)) === "2ª metade do período: R$ 438,00 (5 fretes) · 1ª metade: R$ 417,50 (4 fretes)", await pagina.$eval("#corpoPrecoModelo tr td:last-child", td => td.title));

        await pagina.selectOption("#analiseCidade", "Brusque/SC");
        linhas = await tabela(pagina, "corpoPrecoModelo");
        confere("só a cidade: os modelos dela", (await pagina.innerText("#tituloNomePreco")) === "Modelo" && JSON.stringify(linhas.map(l => l.slice(0, 3))) === JSON.stringify([["WAD12", "7", "R$ 415,71"], ["WTE16", "1", "R$ 900,00"]]), linhas);
        await pagina.selectOption("#analiseCidade", "");

        await pagina.click('#corpoPrecoModelo button[data-arg="WAD12"]');
        linhas = await tabela(pagina, "corpoPrecoModelo");
        confere("WAD12 por cidade: preço descendo em Itajaí", JSON.stringify(linhas) === JSON.stringify([
            ["Brusque/SC", "7", "R$ 415,71", "R$ 350,00", "R$ 480,00", "R$ 390,00 em 10/05/2026", "▲ 12%"],
            ["Itajaí/SC", "2", "R$ 475,00", "R$ 450,00", "R$ 500,00", "R$ 450,00 em 01/05/2026", "▼ 10%"]
        ]), linhas);
        confere("subindo em vermelho, descendo em verde", JSON.stringify(await pagina.$$eval("#corpoPrecoModelo tr td:last-child", tds => tds.map(td => td.className))) === JSON.stringify(["variacao-sobe", "variacao-desce"]));

        await pagina.click('#corpoPrecoModelo button[data-arg="Brusque/SC"]');
        confere("modelo e cidade: a tabela dá lugar ao detalhe", (await pagina.inputValue("#analiseCidade")) === "Brusque/SC" && !(await pagina.isVisible("#resumoPrecoModelo")) && await pagina.isVisible("#detalhePrecoModelo"));
        const rota = await pagina.innerText("#resumoRotaPreco");
        confere("detalhe: resumo da rota e o ⚠️ da mais usada cobrando mais", rota.includes("WAD12 · Brusque/SC: 7 fretes, média de R$ 415,71 (de R$ 350,00 a R$ 480,00)") && rota.includes("⚠️ Transp A é a mais usada e cobra 19% a mais que Transp B"), rota);
        linhas = await tabela(pagina, "corpoPrecoTransportadoras");
        confere("detalhe: por transportadora (sem transportadora por último)", JSON.stringify(linhas) === JSON.stringify([
            ["Transp A", "4", "R$ 440,00", "R$ 400,00", "R$ 480,00", "R$ 480,00 em 10/05/2026", "▲ 15%"],
            ["Transp B", "2", "R$ 370,00", "R$ 350,00", "R$ 390,00", "R$ 390,00 em 10/05/2026", "▲ 11%"],
            ["(Sem transportadora)", "1", "R$ 410,00", "R$ 410,00", "R$ 410,00", "R$ 410,00 em 20/04/2026", "—"]
        ]), linhas);
        const cabeca = await pagina.$$eval("#cabecaMesesPreco th", ths => ths.map(th => th.innerText.trim()));
        confere("mês a mês: uma coluna por transportadora", JSON.stringify(cabeca) === JSON.stringify(["Mês", "Fretes", "Frete médio", "Variação", "Transp A", "Transp B", "(Sem transportadora)"]), cabeca);
        linhas = await tabela(pagina, "corpoMesesPreco");
        confere("mês a mês: só os meses com frete, a variação para o de cima e cada transportadora", JSON.stringify(linhas) === JSON.stringify([
            ["jan/2026", "2", "R$ 375,00", "—", "R$ 400,00 (1)", "R$ 350,00 (1)", "—"],
            ["fev/2026", "1", "R$ 420,00", "▲ 12%", "R$ 420,00 (1)", "—", "—"],
            ["abr/2026", "2", "R$ 435,00", "▲ 4%", "R$ 460,00 (1)", "—", "R$ 410,00 (1)"],
            ["mai/2026", "2", "R$ 435,00", "= estável", "R$ 480,00 (1)", "R$ 390,00 (1)", "—"]
        ]), linhas);
        await pagina.click("#tituloFretesPreco");
        linhas = await tabela(pagina, "corpoFretesPreco");
        confere("os fretes da rota, o mais novo primeiro (no mesmo dia, pelo horário)", (await pagina.innerText("#tituloFretesPreco")) === "Ver os fretes (7)" && linhas.length === 7 && JSON.stringify(linhas[0]) === JSON.stringify(["10/05/2026", "Entrega", "Transp B", "Obra Beta", "R$ 390,00"]) && linhas[1][2] === "Transp A" && linhas[6][0] === "10/01/2026", linhas);
        await pagina.screenshot({ path: path.join(saida, "analise-fretes-modelo.png"), fullPage: true });

        linhas = await tabela(pagina, "corpoCidadesAnalise");
        confere("comparação por cidade: o ⚠️ do WAD12 em Brusque (o WTE16 e o frete de 2 máquinas não entram)", linhas.find(l => l[0].startsWith("Brusque"))[0].includes("⚠️ WAD12: Transp A é a mais usada e cobra 19% a mais que Transp B") && !linhas.find(l => l[0].startsWith("Brusque"))[0].includes("WTE16"), linhas.find(l => l[0].startsWith("Brusque")));

        await pagina.selectOption("#analiseModelo", "WTE16");
        confere("trocar o modelo mantém a cidade (para comparar os modelos na mesma cidade)", (await pagina.inputValue("#analiseCidade")) === "Brusque/SC" && (await pagina.innerText("#resumoRotaPreco")).startsWith("WTE16 · Brusque/SC: 1 frete") && (await pagina.$$("#cabecaMesesPreco th")).length === 4);
        confere("com o WTE16, a caixa de cidade só tem Brusque", JSON.stringify(await pagina.$$eval("#analiseCidade option", o => o.map(x => x.value))) === JSON.stringify(["", "Brusque/SC"]));
        await pagina.selectOption("#analiseModelo", "WAD12");
        await pagina.selectOption("#analiseCidade", "Itajaí/SC");
        await pagina.selectOption("#analiseModelo", "WTE16");
        confere("modelo que não foi para a cidade: avisa na tabela", (await pagina.isVisible("#resumoPrecoModelo")) && (await pagina.innerText("#corpoPrecoModelo")).includes("Nenhuma entrega ou coleta de 1 máquina de WTE16 em Itajaí/SC com valor e cidade no período"), await pagina.innerText("#corpoPrecoModelo"));

        confere("semestre: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- celular ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 390, height: 844 }, AGENDAMENTOS, { celular: true });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const larguras = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: a página não passa da largura da tela (as tabelas rolam dentro)", larguras[0] <= larguras[1], larguras);
        const caixa = await pagina.$eval("#graficoViagens svg", svg => svg.getBoundingClientRect().width);
        confere("celular: o gráfico cabe na tela", caixa <= larguras[1], caixa);
        await pagina.tap("#graficoViagens svg");
        await pagina.waitForTimeout(150);
        confere("celular: tocar no gráfico mostra a dica (e ela fica depois de soltar o dedo)", !(await pagina.$eval("#dicaViagens", d => d.hidden)));
        await pagina.tap("h2");
        confere("celular: tocar fora do gráfico fecha a dica", await pagina.$eval("#dicaViagens", d => d.hidden));
        await pagina.tap('#corpoPrecoModelo button[data-arg="WAE15"]');
        await pagina.tap('#corpoPrecoModelo button[data-arg="Itajaí/SC"]');
        const comDetalhe = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        confere("celular: o detalhe do modelo na cidade também cabe (as tabelas rolam dentro)", (await pagina.isVisible("#detalhePrecoModelo")) && comDetalhe[0] <= comDetalhe[1], comDetalhe);
        await pagina.screenshot({ path: path.join(saida, "analise-fretes-celular.png"), fullPage: true });
        confere("celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- muitos agendamentos: busca de 1000 em 1000 ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { quantos: 2300 });
        await definirPeriodo(pagina, "2026-10-01", "2026-10-31");
        const faixas = await pagina.evaluate(() => window.__consultas.filter(item => item.tabela === "agendamentos").slice(-3).map(item => item.chamadas.find(chamada => chamada[0] === "range")));
        confere("busca em páginas de 1000 até acabar", (await pagina.innerText("#contagemAnalise")) === "2.300 agendamentos" && JSON.stringify(faixas) === JSON.stringify([["range", 0, 999], ["range", 1000, 1999], ["range", 2000, 2999]]), faixas);
        confere("muitos: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- banco fora ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, [], { falha: true });
        await esperar(pagina, () => !carregandoAnalise);
        confere("falha no banco: avisa nas tabelas", (await pagina.innerText("#corpoTransportadorasAnalise")).includes("Não foi possível carregar os agendamentos"));
        confere("falha no banco: registra o erro para o admin", erros.some(texto => texto.includes("[analise-fretes] Falha ao carregar")), erros);
        await contexto.close();
    }

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
