// Admin: 💾 Armazenamento (admin.html, admin-armazenamento*.js). Os medidores (banco, arquivos,
// disco e tráfego de saída contra os limites do plano, com a situação ✅ ⚠️ 🔴 em texto), o número
// no botão da aba acima de 80%, a previsão de quando enche, o gráfico do crescimento (as duas
// linhas, a legenda, os nomes no fim, a dica pelo mouse e pelo teclado, a tabela dos dias), as
// tabelas (tráfego por serviço, maiores tabelas, buckets), o ↻ Atualizar (os números de antes
// ficam até chegar os novos; o plano Pro troca os limites), a leitura que falha (avisa, registra
// e não apaga a anterior) e os avisos sem o SQL, sem a função uso-projeto, sem o token e com o
// tráfego ainda não liberado pelo Supabase, sem registrar erro. Banco simulado: nada aqui toca o
// Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const SUPABASE = "https://qhneylwmrzuesaloqetr.supabase.co";

// as tabelas respondem vazio; a função uso_armazenamento e a Edge Function respondem o que está
// em window.__rpc e window.__funcao (os nomes vão para window.__rpcs e window.__invocacoes).
// window.__segurar (uma promessa) faz as duas esperarem: é a leitura em andamento
const clienteFalso = `
window.__rpcs = [];
window.__invocacoes = [];
window.supabase = { createClient(){
    const consulta = () => {
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => ok({ data: [], error: null });
                return () => q;
            }
        });
        return q;
    };
    const copia = (valor) => valor === undefined ? { data: null, error: null } : JSON.parse(JSON.stringify(valor));
    return {
        from: consulta,
        rpc: async (nome) => {
            window.__rpcs.push(nome);
            if(nome !== "uso_armazenamento") return { data: null, error: null };
            await window.__segurar;
            return copia(window.__rpc);
        },
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { access_token: "tok-123", user: { id: "admin1", email: "chefe@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async (nome) => { window.__invocacoes.push(nome); await window.__segurar; return copia(window.__funcao); } },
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
function recursoDaPagina(){ return "admin"; }
function nomeArquivoAtual(){ return "admin.html"; }`;

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// espera algo acontecer na página (espera de verdade aqui fora)
const esperar = async (condicao) => {
    for(let vez = 0; vez < 60; vez++){
        if(await condicao()) return true;
        await new Promise(pronto => setTimeout(pronto, 50));
    }
    return false;
};

// ---------- dados (26/12/2026 é sábado; horário de São Paulo = UTC-3) ----------
// 17/12 a 26/12: o banco cresce 600 KB e os arquivos 100 KB por dia; o WAL do dia 20 não veio.
// O banco devolve os dias do mais novo para o mais antigo (a tela põe em ordem)
const DIAS = Array.from({ length: 10 }, (_, i) => ({
    dia: `2026-12-${17 + i}`,
    banco_bytes: 35511093 - (9 - i) * 600000,
    arquivos_bytes: 3921934 - (9 - i) * 100000,
    wal_bytes: i === 3 ? null : 134218095
})).reverse();

const NUMEROS = { data: {
    medido_em: "2026-12-26T13:30:00Z",
    banco_bytes: 35511093,
    // o bigint pode vir como texto
    banco_projeto_bytes: "20237459",
    arquivos_bytes: 3921934,
    wal_bytes: 134218095,
    tabelas: [
        { esquema: "public", tabela: "agendamentos_log", bytes: 1540000, linhas: 4200 },
        { esquema: "public", tabela: "propostas_copiadas", bytes: 1030000, linhas: 2100 },
        { esquema: "auth", tabela: "refresh_tokens", bytes: 549000, linhas: 3000 },
        { esquema: "public", tabela: "<img src=x onerror=window.__xss=1>", bytes: 100000, linhas: 10 }
    ],
    buckets: [
        { bucket: "docs-transportadoras", arquivos: 11, bytes: 2250205, maior: 600000 },
        { bucket: "fotos-entregas", arquivos: 4, bytes: 943090, maior: 400000 },
        { bucket: "pedidos-compra", arquivos: 12, bytes: 728639, maior: 150000 }
    ],
    dias: DIAS
}, error: null };

const EGRESS = { data: {
    ok: true,
    plano: { id: "free", nome: "Free" },
    ciclo: { inicio: "2026-12-12T00:00:00Z", fim: "2027-01-12T00:00:00Z" },
    limites: { semCache: 5e9, comCache: 5e9 },
    inicio: "2026-12-12T00:00:00Z",
    fim: "2026-12-26T13:00:00Z",
    semCache: 1.2e9,
    comCache: 50e6,
    total: 1.25e9,
    porServico: [{ servico: "storage", bytes: 250e6 }, { servico: "rest", bytes: 900e6 }, { servico: "auth", bytes: 50e6 }, { servico: "realtime", bytes: 0 }]
}, error: null };

// perto do limite: banco a 92% (cresce 2 MB por dia) e arquivos a 85% (parados)
const PERTO = { data: {
    medido_em: "2026-12-26T13:30:00Z",
    banco_bytes: 460e6, banco_projeto_bytes: 440e6, arquivos_bytes: 850e6, wal_bytes: 100e6,
    tabelas: [], buckets: [],
    dias: [22, 23, 24, 25, 26].map((dia, i) => ({ dia: `2026-12-${dia}`, banco_bytes: 452e6 + i * 2e6, arquivos_bytes: 850e6, wal_bytes: 100e6 }))
}, error: null };

// antes de publicar a função, o Supabase responde 404
const SEM_FUNCAO = { data: null, error: { name: "FunctionsHttpError", message: "Edge Function returned a non-2xx status code", context: { status: 404 } } };

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    // opcoes: { rpc, funcao (as respostas), tela }
    const abrir = async (opcoes = {}) => {
        const contexto = await navegador.newContext({ viewport: opcoes.tela || { width: 1400, height: 900 }, timezoneId: "America/Sao_Paulo" });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.origin === SUPABASE) return rota.fulfill({ status: 204, body: "" });
            if(url.hostname !== "site.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        await contexto.addInitScript((opcoes) => {
            window.__rpc = opcoes.rpc;
            window.__funcao = opcoes.funcao;
        }, opcoes);
        await contexto.clock.install({ time: new Date("2026-12-26T10:30:00-03:00") });
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://site.test/admin.html");
        await lido(pagina);
        return { contexto, pagina, erros };
    };

    const lido = (pagina) => esperar(() => pagina.evaluate(() => !carregandoArmazenamento && !carregandoEgress));

    const tabela = (pagina, id) => pagina.$$eval(`#${id} tr`, linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));

    // [id, número, situação] de cada medidor; o sem números: [id, aviso]
    const medidores = (pagina) => pagina.$$eval(".medidor-armazenamento", itens => itens.map(item => {
        const texto = (classe) => item.querySelector(classe)?.innerText;
        return item.querySelector(".aviso-medidor") ? [item.dataset.medidor, texto(".aviso-medidor")] : [item.dataset.medidor, texto(".numero-medidor"), texto(".situacao-medidor")];
    }));

    const registrouErro = (pagina) => pagina.evaluate(() => window.__rpcs.includes("registrar_erro_site"));

    const dica = (pagina) => pagina.innerText("#dicaArmazenamento");

    // =====================================================================
    // TUDO FUNCIONANDO
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir({ rpc: NUMEROS, funcao: EGRESS });

        confere("aba fechada: o gráfico espera a aba abrir (escondido, não tem largura)", (await pagina.locator("#graficoArmazenamento svg").count()) === 0);
        confere("nada passou de 80%: o botão da aba fica sem número", await pagina.isHidden("#contaAbaArmazenamento"));
        await pagina.click("#abasAdmin button[data-arg=armazenamento]");

        let lista = await medidores(pagina);
        confere("um medidor por limite (o disco é o banco mais o WAL), com o número e a situação em texto", JSON.stringify(lista) === JSON.stringify([
            ["banco", "35,5 MB de 500 MB · 7,1%", "✅ Tranquilo"],
            ["arquivos", "3,9 MB de 1 GB · 0,4%", "✅ Tranquilo"],
            ["disco", "170 MB de 2 GB · 8,5%", "✅ Tranquilo"],
            ["egress", "1,2 GB de 5 GB · 24%", "✅ Tranquilo"]
        ]), lista);
        const barra = await pagina.$eval("[data-medidor=banco] .trilho-medidor", trilho => [trilho.getAttribute("role"), trilho.getAttribute("aria-valuenow"), trilho.querySelector(".preenchido-medidor").style.width]);
        confere("a barra: role meter, o valor e o tamanho do preenchido", barra[0] === "meter" && barra[1] === "7.1" && barra[2].startsWith("7.1"), barra);
        const detalhe = await pagina.innerText("[data-medidor=egress] .detalhe-medidor");
        confere("tráfego: o ciclo, com quanto fecha no ritmo do ciclo e o com cache", detalhe === "O que o site baixou do Supabase no ciclo de 12/12/2026 a 12/01/2027 (zera no próximo). No ritmo do ciclo, fecha em ≈ 2,6 GB (51%). Com cache: 50 MB de 5 GB.", detalhe);
        confere("quando mediu e o plano", (await pagina.innerText("#contagemArmazenamento")) === "Medido em 26/12/2026 10:30 · plano grátis do Supabase", await pagina.innerText("#contagemArmazenamento"));
        confere("sem aviso", await pagina.isHidden("#avisoArmazenamento"));

        lista = await pagina.locator("#previsaoArmazenamento li").allInnerTexts();
        confere("previsão: quanto cresce por dia e quando chega ao limite", JSON.stringify(lista) === JSON.stringify([
            "🗄️ Banco: cresce ≈ 600 KB por dia; no ritmo dos últimos 30 dias, chega ao limite (500 MB) em ≈ 2 anos.",
            "📁 Arquivos: cresce ≈ 100 KB por dia; no ritmo dos últimos 30 dias, chega ao limite (1 GB) em mais de 10 anos."
        ]), lista);

        // ---------- gráfico ----------
        const svg = pagina.locator("#graficoArmazenamento svg");
        confere("gráfico: duas linhas, a legenda e o nome com o número no fim de cada linha",
            (await pagina.locator("#graficoArmazenamento path.linha-armazenamento").count()) === 2 &&
            JSON.stringify(await pagina.locator(".item-legenda-armazenamento").allInnerTexts()) === JSON.stringify(["Banco", "Arquivos"]) &&
            JSON.stringify(await pagina.locator(".rotulo-fim-armazenamento").allTextContents()) === JSON.stringify(["Banco 35,5 MB", "Arquivos 3,9 MB"]),
            await pagina.locator(".rotulo-fim-armazenamento").allTextContents());
        const rotulo = await svg.getAttribute("aria-label");
        confere("gráfico: o resumo para leitor de tela", rotulo.startsWith("Crescimento de 17/12/2026 a 26/12/2026: Banco de 30,1 MB para 35,5 MB; Arquivos de 3 MB para 3,9 MB."), rotulo);

        const caixa = await svg.boundingBox();
        await pagina.mouse.move(caixa.x + 64, caixa.y + 100);
        let texto = await dica(pagina);
        confere("passar o mouse: a régua acha o dia mais perto e a dica mostra a data e os números",
            await pagina.isVisible("#dicaArmazenamento") && texto.includes("qui, 17/12/2026") && texto.includes("30,1 MB Banco") && texto.includes("3 MB Arquivos") &&
            (await pagina.getAttribute(".regua-armazenamento", "visibility")) === "visible", texto);
        await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height + 150);
        confere("tirar o mouse: a dica some", await pagina.isHidden("#dicaArmazenamento"));

        await svg.focus();
        await pagina.keyboard.press("End");
        texto = await dica(pagina);
        confere("teclado: End vai para o último dia", texto.includes("sáb, 26/12/2026") && texto.includes("35,5 MB Banco") && texto.includes("3,9 MB Arquivos"), texto);
        await pagina.keyboard.press("ArrowLeft");
        texto = await dica(pagina);
        confere("teclado: a seta volta um dia", texto.includes("sex, 25/12/2026") && texto.includes("34,9 MB Banco"), texto);
        await pagina.keyboard.press("Home");
        confere("teclado: Home vai para o primeiro dia", (await dica(pagina)).includes("qui, 17/12/2026"), await dica(pagina));

        await pagina.click(".numeros-armazenamento summary");
        lista = await tabela(pagina, "corpoDiasArmazenamento");
        confere("a tabela do gráfico: um dia por linha, o mais recente primeiro (o WAL que não veio fica —)",
            lista.length === 10 && JSON.stringify(lista[0]) === JSON.stringify(["sáb, 26/12/2026", "35,5 MB", "3,9 MB", "134 MB"]) &&
            JSON.stringify(lista[6]) === JSON.stringify(["dom, 20/12/2026", "31,9 MB", "3,3 MB", "—"]), [lista[0], lista[6]]);

        // ---------- tabelas ----------
        confere("tráfego: o resumo do ciclo", (await pagina.innerText("#resumoEgressArmazenamento")) === "Ciclo de 12/12/2026 a 12/01/2027: 1,2 GB sem cache (de 5 GB) e 50 MB com cache (de 5 GB).", await pagina.innerText("#resumoEgressArmazenamento"));
        lista = await tabela(pagina, "corpoEgressArmazenamento");
        confere("tráfego por serviço: o maior primeiro, com o nome técnico embaixo (o que ficou em zero não aparece)", JSON.stringify(lista) === JSON.stringify([
            ["Banco (API REST)\nrest", "900 MB", "75%"],
            ["Arquivos (Storage)\nstorage", "250 MB", "21%"],
            ["Login (Auth)\nauth", "50 MB", "4,2%"]
        ]), lista);
        lista = await tabela(pagina, "corpoTabelasArmazenamento");
        confere("maiores tabelas: o nome no sistema, o do banco, o tamanho, a parte do banco do projeto e as linhas", JSON.stringify(lista) === JSON.stringify([
            ["📜 Histórico da agenda\nagendamentos_log", "1,5 MB", "7,6%", "4.200"],
            ["Propostas Zap copiadas\npropostas_copiadas", "1 MB", "5,1%", "2.100"],
            ["Renovação dos logins\nauth.refresh_tokens", "549 KB", "2,7%", "3.000"],
            ["<img src=x onerror=window.__xss=1>", "100 KB", "0,5%", "10"]
        ]), lista);
        confere("o nome da tabela vira texto, não HTML", (await pagina.locator("#secaoArmazenamento img").count()) === 0 && (await pagina.evaluate(() => window.__xss)) === undefined);
        lista = await tabela(pagina, "corpoBucketsArmazenamento");
        confere("buckets: quantos arquivos, o total, a média e o maior", JSON.stringify(lista) === JSON.stringify([
            ["🚚 Documentos das transportadoras\ndocs-transportadoras", "11", "2,3 MB", "205 KB", "600 KB"],
            ["📷 Fotos das entregas\nfotos-entregas", "4", "943 KB", "236 KB", "400 KB"],
            ["🧾 Pedidos de compra\npedidos-compra", "12", "729 KB", "60,7 KB", "150 KB"]
        ]), lista);

        await pagina.mouse.move(caixa.x + caixa.width - 130, caixa.y + 100);
        await pagina.screenshot({ path: path.join(saida, "admin-armazenamento.png"), fullPage: true });

        // ---------- ↻ Atualizar: lê de novo; os números de antes ficam até chegar os novos ----------
        await pagina.evaluate(() => {
            window.__segurar = new Promise(pronto => { window.__soltar = pronto; });
            window.__rpc.data.banco_bytes = 40e6;
            window.__funcao.data.plano = { id: "pro", nome: "Pro" };
            window.__funcao.data.limites = { semCache: 250e9, comCache: 250e9 };
        });
        await pagina.click("#secaoArmazenamento [data-clique=carregarArmazenamento]");
        confere("↻ Atualizar: enquanto lê, os números de antes ficam (mais apagados)",
            (await pagina.getAttribute("#secaoArmazenamento", "class")).includes("lendo-armazenamento") &&
            (await pagina.innerText("[data-medidor=banco] .numero-medidor")) === "35,5 MB de 500 MB · 7,1%");
        await pagina.evaluate(() => window.__soltar());
        await lido(pagina);
        lista = await medidores(pagina);
        confere("↻ Atualizar: os números novos, com os limites do plano Pro (o disco cresce sozinho: sem medidor)", JSON.stringify(lista) === JSON.stringify([
            ["banco", "40 MB de 8 GB · 0,5%", "✅ Tranquilo"],
            ["arquivos", "3,9 MB de 100 GB · menos de 0,1%", "✅ Tranquilo"],
            ["egress", "1,2 GB de 250 GB · 0,5%", "✅ Tranquilo"]
        ]) && !(await pagina.getAttribute("#secaoArmazenamento", "class")).includes("lendo-armazenamento"), lista);
        confere("↻ Atualizar: perguntou de novo ao banco e à função", await pagina.evaluate(() =>
            window.__rpcs.filter(nome => nome === "uso_armazenamento").length === 2 && window.__invocacoes.length === 2 && window.__invocacoes.every(nome => nome === "uso-projeto")));
        confere("↻ Atualizar: o plano na contagem", (await pagina.innerText("#contagemArmazenamento")).endsWith("plano Pro do Supabase"), await pagina.innerText("#contagemArmazenamento"));

        confere("tudo funcionando: sem erros e sem registrar erro", erros.length === 0 && !(await registrouErro(pagina)), erros);
        await contexto.close();
    }

    // =====================================================================
    // PERTO DO LIMITE (e a função do tráfego ainda não publicada)
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir({ rpc: PERTO, funcao: SEM_FUNCAO });

        confere("o botão da aba conta os medidores acima de 80%, com a aba fechada", (await pagina.innerText("#contaAbaArmazenamento")) === "2" && await pagina.isVisible("#contaAbaArmazenamento"), await pagina.innerText("#contaAbaArmazenamento"));
        await pagina.click("#abasAdmin button[data-arg=armazenamento]");

        const lista = await medidores(pagina);
        confere("acima de 90% 🔴, de 70% a 90% ⚠️; sem a função, o tráfego diz o que falta", JSON.stringify(lista) === JSON.stringify([
            ["banco", "460 MB de 500 MB · 92%", "🔴 Perto do limite"],
            ["arquivos", "850 MB de 1 GB · 85%", "⚠️ Atenção"],
            ["disco", "560 MB de 2 GB · 28%", "✅ Tranquilo"],
            ["egress", "O tráfego de saída precisa da função uso-projeto no Supabase (o passo a passo está no começo do código dela)."]
        ]), lista);
        confere("a cor vem da classe da situação", await pagina.evaluate(() =>
            document.querySelector("[data-medidor=banco]").classList.contains("medidor-critico") && document.querySelector("[data-medidor=arquivos]").classList.contains("medidor-atencao")));
        const previsao = await pagina.locator("#previsaoArmazenamento li").allInnerTexts();
        confere("previsão em dias, com a data; o que não cresce diz que não cresceu", JSON.stringify(previsao) === JSON.stringify([
            "🗄️ Banco: cresce ≈ 2 MB por dia; no ritmo dos últimos 30 dias, chega ao limite (500 MB) em ≈ 20 dias (15/01/2027).",
            "📁 Arquivos: não cresceu nos últimos 30 dias."
        ]), previsao);
        confere("as tabelas vazias e o tráfego sem a função avisam", (await pagina.innerText("#corpoTabelasArmazenamento")) === "Nenhuma tabela." &&
            (await pagina.innerText("#corpoBucketsArmazenamento")) === "Nenhum bucket." && (await pagina.innerText("#corpoEgressArmazenamento")).includes("precisa da função uso-projeto"));
        confere("sem a função do tráfego: sem erros e sem registrar erro", erros.length === 0 && !(await registrouErro(pagina)), erros);
        await pagina.locator("#secaoArmazenamento").screenshot({ path: path.join(saida, "admin-armazenamento-perto.png") });

        // uma falha de verdade avisa e vai para o registro, mas não apaga os números lidos antes
        await pagina.evaluate(() => { window.__rpc = { data: null, error: { code: "57014", message: "canceling statement due to statement timeout" } }; });
        await pagina.click("#secaoArmazenamento [data-clique=carregarArmazenamento]");
        await lido(pagina);
        confere("leitura que falha: avisa e mantém os números de antes", (await pagina.innerText("#avisoArmazenamento")) === "Não foi possível ler o armazenamento (verifique a conexão)." &&
            (await pagina.innerText("[data-medidor=banco] .numero-medidor")) === "460 MB de 500 MB · 92%", await pagina.innerText("#avisoArmazenamento"));
        confere("leitura que falha: vai para o console (e o registro de erros)", erros.some(erro => erro.includes("Falha ao ler o armazenamento")), erros);
        await contexto.close();
    }

    // =====================================================================
    // ANTES DO SQL E SEM O TOKEN
    // =====================================================================
    {
        const semFuncao = { data: null, error: { code: "PGRST202", message: "Could not find the function public.uso_armazenamento without parameters in the schema cache" } };
        const { contexto, pagina, erros } = await abrir({ rpc: semFuncao, funcao: { data: { ok: false, codigo: "sem_token" }, error: null } });
        await pagina.click("#abasAdmin button[data-arg=armazenamento]");

        confere("sem o SQL: avisa o que fazer", (await pagina.innerText("#avisoArmazenamento")) === "Os números do armazenamento ainda não existem: rode o SQL do armazenamento no Supabase.", await pagina.innerText("#avisoArmazenamento"));
        const lista = await medidores(pagina);
        confere("sem o token: o medidor do tráfego diz onde guardar", JSON.stringify(lista) === JSON.stringify([
            ["egress", "Falta o token da API de gerenciamento do Supabase: guarde no segredo TOKEN_GESTAO das Edge Functions."]
        ]), lista);
        confere("sem o SQL: as tabelas avisam, sem gráfico, sem previsão e sem número na aba", (await pagina.innerText("#corpoTabelasArmazenamento")).includes("rode o SQL") &&
            (await pagina.locator("#graficoArmazenamento svg").count()) === 0 && (await pagina.locator("#previsaoArmazenamento li").count()) === 0 &&
            await pagina.isHidden("#contaAbaArmazenamento") && (await pagina.innerText("#contagemArmazenamento")) === "");
        confere("sem o SQL e sem o token: sem erros e sem registrar erro (é o esperado até rodar)", erros.length === 0 && !(await registrouErro(pagina)), erros);
        await contexto.close();
    }

    // ---------- respostas fora do formato (SQL de outra versão; o banco simulado dos outros testes) ----------
    {
        const { contexto, pagina, erros } = await abrir({ rpc: { data: [], error: null }, funcao: { data: null, error: null } });
        await pagina.click("#abasAdmin button[data-arg=armazenamento]");
        confere("resposta fora do formato: avisa para rodar o SQL de novo", (await pagina.innerText("#avisoArmazenamento")).includes("rode de novo o SQL do armazenamento"), await pagina.innerText("#avisoArmazenamento"));
        confere("função que não devolve nada: o tráfego avisa", JSON.stringify(await medidores(pagina)) === JSON.stringify([["egress", "A função uso-projeto não devolveu os números do tráfego."]]), await medidores(pagina));

        // as rotas de uso da API ainda são Alpha: sem a conta liberada, a função responde indisponivel
        await pagina.evaluate(() => { window.__funcao = { data: { ok: false, codigo: "indisponivel" }, error: null }; });
        await pagina.click("#secaoArmazenamento [data-clique=carregarArmazenamento]");
        await lido(pagina);
        const aviso = (await medidores(pagina))[0];
        confere("tráfego ainda não liberado pelo Supabase: diz isso (sem culpar o token)", aviso[0] === "egress" && aviso[1].startsWith("O Supabase ainda não liberou o tráfego de saída pela API"), aviso);
        confere("fora do formato e não liberado: sem erros e sem registrar erro", erros.length === 0 && !(await registrouErro(pagina)), erros);
        await contexto.close();
    }

    // =====================================================================
    // CELULAR
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir({ rpc: NUMEROS, funcao: EGRESS, tela: { width: 400, height: 800 } });
        await pagina.click("#abasAdmin button[data-arg=armazenamento]");
        confere("no celular: a seção e os medidores não estouram a tela", await pagina.evaluate(() => {
            const largura = document.documentElement.clientWidth;
            const secao = document.querySelector("#secaoArmazenamento").getBoundingClientRect();
            return secao.left >= 0 && secao.right <= largura &&
                [...document.querySelectorAll(".medidor-armazenamento")].every(medidor => medidor.scrollWidth <= medidor.clientWidth && medidor.getBoundingClientRect().right <= largura);
        }));
        confere("no celular: o gráfico cabe e os nomes ficam só na legenda", await pagina.evaluate(() => {
            const area = document.querySelector("#graficoArmazenamento");
            return area.querySelector("svg").getBoundingClientRect().width <= area.clientWidth && area.querySelectorAll(".rotulo-fim-armazenamento").length === 0 && area.querySelectorAll(".item-legenda-armazenamento").length === 2;
        }));
        await pagina.screenshot({ path: path.join(saida, "admin-armazenamento-celular.png"), fullPage: true });
        confere("celular: sem erros", erros.length === 0, erros);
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
