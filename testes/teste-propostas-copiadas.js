// Página "Propostas Zap copiadas" (propostas-copiadas.html, acesso marcado no Admin; antes era uma
// seção do Admin): largura da página e os filtros (busca em qualquer campo, usuário,
// local de quem fez, aparelho, modelo, prazo de pagamento, desconto e datas) e a tabela de 20 em
// 20 (+ Mostrar mais, Mostrar todas; filtros, pesquisa e desconto médio usam todas).
// Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const clienteFalso = `
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => ok({ data: tabela === "propostas_copiadas" ? window.__propostas : [], error: null, count: 0 });
                return () => q;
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
function recursoDaPagina(){ return "propostas-copiadas"; }
function nomeArquivoAtual(){ return "propostas-copiadas.html"; }`;

const PROPOSTAS = [
    {
        id: 3, criado_em: "2026-11-01T15:00:00Z", usuario_email: "ana@exemplo.com", cliente: "Gama", cidade: "Itajaí", valor_total: 1100,
        aparelho: { tipo: "computador", aparelho: "Windows", navegador: "Chrome" },
        dados: { dias: 28, frete: 0, configuracoes: { emojis: true }, equipamentos: [{ modelo: "THP", quantidade: 1, valorTabela: null, valorFinal: 1000 }] },
        texto: "Proposta com observação especial"
    },
    {
        id: 2, criado_em: "2026-10-20T15:00:00Z", usuario_email: "bia@exemplo.com", cliente: "Beta Ltda", cidade: "Blumenau", valor_total: 5000,
        aparelho: { tipo: "computador", aparelho: "Windows", navegador: "Edge", cidade: "Joinville/Santa Catarina" },
        dados: { dias: 28, frete: 300, freteBonificado: "entrega", configuracoes: { emojis: true }, pagamento: { forma: "Depósito", prazo: "30/60" }, equipamentos: [
            { modelo: "WAE18", quantidade: 1, valorTabela: 3000, valorFinal: 2850 },
            { modelo: "WAE16", quantidade: 1, valorTabela: 2000, valorFinal: 2000 }
        ] },
        texto: "Proposta Beta"
    },
    {
        id: 1, criado_em: "2026-10-05T15:00:00Z", usuario_email: "ana@exemplo.com", cliente: "Construtora Alfa", cidade: "Brusque", valor_total: 1570,
        aparelho: { tipo: "celular", aparelho: "Samsung SM-S918B", navegador: "Chrome", cidade: "Itajaí/Santa Catarina" },
        dados: { dias: 28, frete: 500, configuracoes: { emojis: true, locacaoComplementar: true, bitributacao: true }, pagamento: { forma: "Boleto", prazo: "30" },
            equipamentos: [{ modelo: "WAE16", quantidade: 1, valorTabela: 2000, valorFinal: 1500 }] },
        texto: "Proposta Alfa"
    }
];

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

(async () => {

    const navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (tela, propostas = PROPOSTAS) => {
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo" });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "admin.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });
        await contexto.addInitScript((propostas) => { window.__propostas = propostas; }, propostas);
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://admin.test/propostas-copiadas.html");
        await pagina.waitForSelector("#corpoPropostas td.col-quando");
        return { contexto, pagina, erros };
    };

    const { contexto, pagina, erros } = await abrir({ width: 1600, height: 900 });

    const clientes = () => pagina.$$eval("#corpoPropostas td.col-proposta-cliente strong", l => l.map(c => c.innerText));
    const contagem = () => pagina.innerText("#contagemPropostas");

    // ---------- saiu do Admin ----------
    const htmlAdmin = fs.readFileSync(path.join(raiz, "admin.html"), "utf8");
    confere("o Admin não tem mais as propostas", !htmlAdmin.includes("corpoPropostas") && !htmlAdmin.includes("propostas-copiadas/"));
    const menu = await pagina.$$eval(".topbar a", l => l.map(a => a.getAttribute("href")));
    confere("menu: link do Admin e sem link para a própria página", menu.includes("admin.html") && !menu.includes("propostas-copiadas.html"), menu);
    confere("título da página", (await pagina.title()) === "Propostas Zap copiadas");

    // ---------- largura ----------
    const larguras = await pagina.evaluate(() => {
        const area = document.querySelector(".tabela-propostas").parentElement;
        // a tela menos a barra lateral (style.css)
        return { card: document.querySelector(".card-admin").getBoundingClientRect().width, tela: document.documentElement.clientWidth - document.querySelector(".topbar").getBoundingClientRect().width, rola: area.scrollWidth > area.clientWidth };
    });
    confere("a página usa a largura da tela (ao lado da barra lateral)", larguras.card > larguras.tela - 60, larguras);
    confere("a tabela de propostas não rola pro lado", !larguras.rola, larguras);

    // ---------- começo ----------
    confere("mostra todas", (await clientes()).length === 3, await clientes());
    confere("contagem sem filtro", (await contagem()) === "3 proposta(s)", await contagem());
    confere("Limpar filtros escondido sem filtro", !(await pagina.isVisible("#btnLimparFiltrosPropostas")));
    confere("desconto continua na tabela", (await pagina.innerText("#corpoPropostas")).includes("(−25%)"));

    // ---------- desconto médio por usuário ----------
    const descontos = () => pagina.$$eval("#corpoDescontosUsuarios tr", l => l.map(t => [...t.cells].map(c => c.innerText.trim())));
    confere("desconto médio por usuário (maior média primeiro; sem tabela não entra)", JSON.stringify(await descontos()) === JSON.stringify([
        ["ana@exemplo.com", "2", "1", "25%", "25%", "R$ 500,00", "25%"],
        ["bia@exemplo.com", "1", "2", "2,5%", "3%", "R$ 150,00", "5%"]
    ]), await descontos());

    const opcoes = (id) => pagina.$$eval(`#${id} option`, l => l.map(o => o.innerText));
    confere("locais de quem fez", JSON.stringify(await opcoes("filtroPropostasLocal")) === JSON.stringify(["Todos os locais", "Itajaí/Santa Catarina", "Joinville/Santa Catarina", "(sem cidade)"]), await opcoes("filtroPropostasLocal"));
    confere("modelos", JSON.stringify(await opcoes("filtroPropostasModelo")) === JSON.stringify(["Todos os modelos", "THP", "WAE16", "WAE18"]), await opcoes("filtroPropostasModelo"));
    confere("aparelhos", (await opcoes("filtroPropostasAparelho")).length === 3, await opcoes("filtroPropostasAparelho"));
    confere("aparelho com o nome (presenca.js)", (await pagina.innerText("#corpoPropostas")).includes("📱 Celular: Samsung SM-S918B (Chrome) · Itajaí/Santa Catarina"));
    confere("prazos que saíram nas mensagens", JSON.stringify(await opcoes("filtroPropostasPrazo")) === JSON.stringify(["Todos os prazos", "30 dias", "30/60 dias", "Sem prazo na mensagem"]), await opcoes("filtroPropostasPrazo"));

    // ---------- busca em qualquer campo ----------
    const buscar = async (texto) => { await pagina.fill("#buscaPropostas", texto); return clientes(); };
    confere("busca pelo cliente", JSON.stringify(await buscar("alfa")) === '["Construtora Alfa"]');
    confere("busca pela configuração", JSON.stringify(await buscar("boleto")) === '["Construtora Alfa"]');
    confere("busca pelo frete bonificado", JSON.stringify(await buscar("bonificada")) === '["Beta Ltda"]');
    const textosBonificado = await pagina.evaluate(() => ["entrega", "retirada", "ambas", ""].map(v => textoBonificadoAdmin({ freteBonificado: v })).join("|"));
    confere("frete bonificado: o texto de cada opção", textosBonificado === "Entrega bonificada|Retirada bonificada|Entrega e retirada bonificadas|", textosBonificado);
    confere("busca pelo aparelho", JSON.stringify(await buscar("samsung")) === '["Construtora Alfa"]');
    confere("busca pela mensagem, sem acento", JSON.stringify(await buscar("observacao")) === '["Gama"]');
    confere("busca pelo usuário", (await buscar("bia@")).length === 1);
    confere("várias palavras: todas precisam aparecer", JSON.stringify(await buscar("wae16 blumenau")) === '["Beta Ltda"]');
    confere("contagem filtrando", (await contagem()) === "1 de 3 proposta(s)", await contagem());
    confere("Limpar filtros aparece", await pagina.isVisible("#btnLimparFiltrosPropostas"));
    await buscar("nada disso");
    confere("sem resultado: avisa", (await pagina.innerText("#corpoPropostas")).includes("Nenhuma proposta com esses filtros"));
    await buscar("");

    // ---------- selects ----------
    await pagina.selectOption("#filtroPropostasLocal", "Joinville/Santa Catarina");
    confere("local de quem fez", JSON.stringify(await clientes()) === '["Beta Ltda"]', await clientes());
    await pagina.selectOption("#filtroPropostasLocal", "__vazio__");
    confere("local: sem cidade", JSON.stringify(await clientes()) === '["Gama"]', await clientes());
    await pagina.selectOption("#filtroPropostasLocal", "");
    await pagina.selectOption("#filtroPropostasAparelho", "celular");
    confere("aparelho", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.selectOption("#filtroPropostasAparelho", "");
    await pagina.selectOption("#filtroPropostasUsuario", "ana@exemplo.com");
    confere("usuário", JSON.stringify(await clientes()) === '["Gama","Construtora Alfa"]', await clientes());
    confere("desconto médio segue os filtros", (await descontos()).length === 1 && (await descontos())[0][0] === "ana@exemplo.com", await descontos());
    await pagina.selectOption("#filtroPropostasUsuario", "");
    await pagina.selectOption("#filtroPropostasModelo", "WAE16");
    confere("modelo", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]', await clientes());
    await pagina.selectOption("#filtroPropostasModelo", "");

    // ---------- prazo de pagamento ----------
    await pagina.selectOption("#filtroPropostasPrazo", "30");
    confere("prazo 30 dias (o 30/60 não entra)", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.selectOption("#filtroPropostasPrazo", "30/60");
    confere("prazo 30/60 dias", JSON.stringify(await clientes()) === '["Beta Ltda"]', await clientes());
    confere("contagem com o prazo", (await contagem()) === "1 de 3 proposta(s)" && await pagina.isVisible("#btnLimparFiltrosPropostas"), await contagem());
    await pagina.selectOption("#filtroPropostasPrazo", "__vazio__");
    confere("sem prazo na mensagem", JSON.stringify(await clientes()) === '["Gama"]', await clientes());
    await pagina.selectOption("#filtroPropostasPrazo", "");
    // sem a forma, o prazo padrão é regra comercial (do banco, muda com o tempo): vale o que a
    // mensagem citou (sem emojis ou sem a aprovação cadastral); com emojis, ela não cita
    const prazos = await pagina.evaluate(() => [
        prazoPagamentoAdmin({ dados: { configuracoes: { emojis: false } }, texto: "Forma de pagamento: 35 dias, mediante aprovação cadastral." }),
        prazoPagamentoAdmin({ dados: { configuracoes: { emojis: true } }, texto: "📄 Forma de pagamento: Mediante aprovação cadastral." }),
        prazoPagamentoAdmin({ dados: { pagamento: { forma: "Boleto", prazo: "" } }, texto: "" }),
        prazoPagamentoAdmin({ dados: { pagamento: { forma: "", prazo: "45" }, configuracoes: { emojis: true } }, texto: "📄 Forma de pagamento: Mediante aprovação cadastral." }),
        prazoPagamentoAdmin(null),
        prazoPagamentoAdmin({ dados: { configuracoes: { emojis: true, aprovacaoCadastral: false } }, texto: "📄 Forma de pagamento: 35 dias." }),
        prazoPagamentoAdmin({ dados: { pagamento: { forma: "Boleto", prazo: "30/60" } }, texto: "📄 Forma de pagamento: Boleto com emissão no dia seguinte à entrega do equipamento, prazo de 30/60 dias." })
    ]);
    confere("prazo do texto padrão: o que a mensagem citou (sem emojis ou sem a aprovação cadastral); prazo escondido sem forma não conta; com a forma, o escolhido", JSON.stringify(prazos) === JSON.stringify(["35", "", "", "", "", "35", "30/60"]), prazos);
    const tagsAprovacao = await pagina.evaluate(() => [
        configuracoesAdmin({ configuracoes: { aprovacaoCadastral: false } }).includes("Sem aprovação cadastral"),
        configuracoesAdmin({ configuracoes: { aprovacaoCadastral: true } }).includes("Sem aprovação cadastral"),
        configuracoesAdmin({ configuracoes: {} }).includes("Sem aprovação cadastral")
    ]);
    confere("tag Sem aprovação cadastral só quando foi desativada (registro antigo saiu com ela)", JSON.stringify(tagsAprovacao) === JSON.stringify([true, false, false]), tagsAprovacao);
    await pagina.selectOption("#filtroPropostasModelo", "WAE16");

    // ---------- desconto ----------
    await pagina.fill("#filtroPropostasDescontoMin", "1");
    confere("modelo + desconto valem para o mesmo equipamento", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.selectOption("#filtroPropostasModelo", "");
    confere("desconto a partir de 1%", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]', await clientes());
    await pagina.fill("#filtroPropostasDescontoMin", "20");
    await pagina.fill("#filtroPropostasDescontoMax", "30");
    confere("desconto de 20% a 30%", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.fill("#filtroPropostasDescontoMin", "");
    await pagina.fill("#filtroPropostasDescontoMax", "0");
    confere("sem desconto (até 0%); sem valor de tabela não entra", JSON.stringify(await clientes()) === '["Beta Ltda"]', await clientes());
    await pagina.fill("#filtroPropostasDescontoMax", "");

    // ---------- filtro nos títulos da tabela (estilo Excel) ----------
    const abrirColuna = async (coluna) => {
        await pagina.click(`th[data-coluna="${coluna}"]`);
        await pagina.waitForSelector("#painelFiltroColuna.aberto");
    };
    // "texto (quantas)" de cada caixinha (grupo = posição do grupo no painel, 1 em diante)
    const opcoesPainel = (grupo = 1) => pagina.$$eval(
        `#painelFiltroColuna .filtro-coluna-grupo:nth-child(${grupo}) .filtro-coluna-opcao`,
        l => l.map(o => `${o.dataset.texto} ${o.querySelector(".filtro-coluna-quantos").textContent}`)
    );
    const opcaoPainel = (texto) => pagina.locator("#painelFiltroColuna .filtro-coluna-opcao", { hasText: texto }).locator("input");
    const todosPainel = () => pagina.locator("#painelFiltroColuna .filtro-coluna-todos input").first();
    const colunaEmDestaque = (coluna) => pagina.$eval(`th[data-coluna="${coluna}"]`, th => th.classList.contains("filtrando"));

    confere("títulos com filtro têm a setinha (Mensagem não)", (await pagina.$$eval(".tabela-propostas th .seta-filtro-coluna", l => l.length)) === 6);
    await abrirColuna("equipamentos");
    confere("Equipamentos: modelos com quantas propostas têm cada um", JSON.stringify(await opcoesPainel()) === JSON.stringify(["THP (1)", "WAE16 (2)", "WAE18 (1)"]), await opcoesPainel());
    await todosPainel().uncheck();
    confere("desmarcar tudo esconde todas", (await clientes()).length === 0, await clientes());
    await opcaoPainel("WAE18").check();
    confere("só WAE18", JSON.stringify(await clientes()) === '["Beta Ltda"]', await clientes());
    confere("coluna em destaque, contagem e Limpar filtros", (await colunaEmDestaque("equipamentos")) && (await contagem()) === "1 de 3 proposta(s)" && await pagina.isVisible("#btnLimparFiltrosPropostas"), await contagem());
    confere("(Selecionar tudo) fica no meio-termo", await todosPainel().evaluate(c => c.indeterminate));
    await opcaoPainel("WAE16").check();
    confere("WAE18 ou WAE16: a proposta com algum deles aparece", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]', await clientes());
    await pagina.screenshot({ path: path.join(saida, "94-propostas-filtro-coluna.png") });
    await pagina.keyboard.press("Escape");
    confere("Esc fecha o painel", !(await pagina.isVisible("#painelFiltroColuna")));

    await abrirColuna("config");
    const grupos = await pagina.$$eval("#painelFiltroColuna .filtro-coluna-titulo-grupo", l => l.map(g => g.textContent));
    confere("Configurações: um grupo por tipo", JSON.stringify(grupos) === JSON.stringify(["Cidade de saída", "Locação complementar", "Pagamento", "Diária", "Emojis", "Linha em branco no pagamento", "Aprovação cadastral", "Frete bonificado"]), grupos);
    confere("lista só o que existe com os outros filtros (como no Excel)", JSON.stringify(await opcoesPainel(3)) === JSON.stringify(["Boleto 30 dias (1)", "Depósito 30/60 dias (1)"]), await opcoesPainel(3));
    await opcaoPainel("Depósito 30/60 dias").uncheck();
    confere("desmarcar Depósito tira a Beta (junto com o filtro de Equipamentos)", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.click("h2");
    confere("clicar fora fecha o painel", !(await pagina.isVisible("#painelFiltroColuna")));
    await pagina.click("#btnLimparFiltrosPropostas");
    confere("Limpar filtros tira também os das colunas", (await clientes()).length === 3 && !(await colunaEmDestaque("equipamentos")) && !(await colunaEmDestaque("config")), await clientes());

    await abrirColuna("config");
    await pagina.fill("#painelFiltroColuna .filtro-coluna-busca", "boleto");
    const achadas = await pagina.$$eval("#painelFiltroColuna .filtro-coluna-opcao", l => l.filter(o => o.style.display !== "none").map(o => o.dataset.texto));
    confere("pesquisa dentro do painel", JSON.stringify(achadas) === '["Boleto 30 dias"]', achadas);
    await pagina.fill("#painelFiltroColuna .filtro-coluna-busca", "padrão");
    await opcaoPainel("Pagamento padrão").uncheck();
    confere("desmarcar Pagamento padrão tira a Gama; a pesquisa continua", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]' && (await pagina.inputValue("#painelFiltroColuna .filtro-coluna-busca")) === "padrão", await clientes());

    await abrirColuna("total");
    await pagina.fill("#painelFiltroColuna input[data-campo='minimo']", "1500");
    confere("Total a partir de R$ 1.500", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]', await clientes());
    await pagina.fill("#painelFiltroColuna input[data-campo='minimo']", "1000");
    await pagina.fill("#painelFiltroColuna input[data-campo='maximo']", "2000");
    confere("Total de R$ 1.000 a R$ 2.000 (Gama segue fora pelo pagamento)", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    confere("digitando, o campo não perde o foco", await pagina.evaluate(() => document.activeElement?.dataset.campo === "maximo"));
    await pagina.click("#painelFiltroColuna .btn-limpar-filtro-coluna");
    confere("Limpar filtro da coluna tira só o do Total", JSON.stringify(await clientes()) === '["Beta Ltda","Construtora Alfa"]' && !(await colunaEmDestaque("total")) && (await colunaEmDestaque("config")), await clientes());

    await abrirColuna("quando");
    confere("Quando: dias do mais novo pro mais antigo (com os outros filtros)", JSON.stringify(await opcoesPainel()) === JSON.stringify(["20/10/2026 (1)", "05/10/2026 (1)"]), await opcoesPainel());
    await abrirColuna("usuario");
    await opcaoPainel("📱 Celular").uncheck();
    confere("Usuário e aparelho: tirar o celular", JSON.stringify(await clientes()) === '["Beta Ltda"]', await clientes());
    await pagina.keyboard.press("Escape");
    await pagina.click("#btnLimparFiltrosPropostas");
    confere("tudo limpo de novo", (await clientes()).length === 3, await clientes());

    // ---------- datas ----------
    await pagina.fill("#filtroPropostasDataDe", "2026-10-20");
    confere("data a partir de", JSON.stringify(await clientes()) === '["Gama","Beta Ltda"]', await clientes());
    await pagina.fill("#filtroPropostasDataDe", "");
    await pagina.fill("#filtroPropostasDataAte", "2026-10-19");
    confere("data até", JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());

    // ---------- atualizar mantém, limpar tira tudo ----------
    await pagina.selectOption("#filtroPropostasUsuario", "ana@exemplo.com");
    await pagina.click(".secao-propostas button:has-text('Atualizar')");
    await pagina.waitForFunction(() => document.querySelectorAll("#corpoPropostas td.col-quando").length > 0);
    confere("Atualizar mantém os filtros", (await pagina.inputValue("#filtroPropostasUsuario")) === "ana@exemplo.com" && JSON.stringify(await clientes()) === '["Construtora Alfa"]', await clientes());
    await pagina.click("#btnLimparFiltrosPropostas");
    confere("Limpar filtros mostra todas", (await clientes()).length === 3 && (await contagem()) === "3 proposta(s)", await contagem());
    confere("Limpar filtros esvazia os campos", await pagina.evaluate(() => IDS_FILTROS_PROPOSTAS.every(id => $(id).value === "")));

    await pagina.screenshot({ path: path.join(saida, "92-propostas-copiadas.png"), fullPage: true });
    confere("poucas propostas: sem o + Mostrar mais", !(await pagina.isVisible("#maisPropostas")));
    confere("sem erros no console", erros.length === 0, erros);
    await contexto.close();

    // ---------- muitas: a tabela mostra de 20 em 20 ----------
    {
        // Cliente 1 é a mais recente; 2 de cada 3 são da Ana
        const MUITAS = Array.from({ length: 45 }, (_, i) => ({
            id: 100 + i, criado_em: new Date(Date.UTC(2026, 10, 30, 12) - i * 3600000).toISOString(),
            usuario_email: i % 3 === 0 ? "bia@exemplo.com" : "ana@exemplo.com", cliente: `Cliente ${i + 1}`, cidade: "Itajaí", valor_total: 1800,
            aparelho: { tipo: "computador", aparelho: "Windows", navegador: "Chrome" },
            dados: { dias: 28, frete: 0, configuracoes: {}, equipamentos: [{ modelo: "WAE16", quantidade: 1, valorTabela: 2000, valorFinal: 1800 }] },
            texto: `Proposta ${i + 1}`
        }));
        const { contexto, pagina, erros } = await abrir({ width: 1600, height: 900 }, MUITAS);
        const clientes = () => pagina.$$eval("#corpoPropostas td.col-proposta-cliente strong", l => l.map(c => c.innerText));
        const descontos = () => pagina.$$eval("#corpoDescontosUsuarios tr", l => l.map(t => [...t.cells].map(c => c.innerText.trim())));

        let lista = await clientes();
        confere("muitas: a tabela mostra as 20 mais recentes", lista.length === 20 && lista[0] === "Cliente 1" && lista[19] === "Cliente 20", [lista.length, lista[0], lista[19]]);
        confere("muitas: a contagem continua com todas", (await pagina.innerText("#contagemPropostas")) === "45 proposta(s)", await pagina.innerText("#contagemPropostas"));
        confere("muitas: embaixo diz quantas estão na tela e que os filtros procuram em todas", (await pagina.innerText("#textoMaisPropostas")) === "Mostrando as 20 mais recentes de 45 (os filtros e a pesquisa procuram em todas)", await pagina.innerText("#textoMaisPropostas"));
        confere("muitas: + Mostrar mais 20 e Mostrar todas (45)", (await pagina.innerText("#btnMaisPropostas")) === "+ Mostrar mais 20" && (await pagina.innerText("#btnTodasPropostas")) === "Mostrar todas (45)");
        confere("muitas: o desconto médio conta todas, não só as da tela", JSON.stringify((await descontos()).map(l => l.slice(0, 2))) === JSON.stringify([["ana@exemplo.com", "30"], ["bia@exemplo.com", "15"]]), await descontos());
        await pagina.locator("#maisPropostas").scrollIntoViewIfNeeded();
        await pagina.screenshot({ path: path.join(saida, "92-propostas-copiadas-muitas.png") });

        await pagina.click("#btnMaisPropostas");
        lista = await clientes();
        confere("+ Mostrar mais: mais 20", lista.length === 40 && lista[39] === "Cliente 40", lista.length);
        confere("faltando 5: + Mostrar mais 5 e sem o Mostrar todas", (await pagina.innerText("#btnMaisPropostas")) === "+ Mostrar mais 5" && !(await pagina.isVisible("#btnTodasPropostas")));
        await pagina.click("#btnMaisPropostas");
        confere("todas na tela: os botões somem", (await clientes()).length === 45 && !(await pagina.isVisible("#maisPropostas")));

        await pagina.fill("#buscaPropostas", "Cliente 45");
        confere("a pesquisa procura em todas (a 45ª não estava entre as 20)", JSON.stringify(await clientes()) === '["Cliente 45"]', await clientes());
        await pagina.fill("#buscaPropostas", "");
        confere("mudou o filtro: volta para as 20", (await clientes()).length === 20 && await pagina.isVisible("#maisPropostas"), (await clientes()).length);
        await pagina.selectOption("#filtroPropostasUsuario", "bia@exemplo.com");
        confere("filtro com 15: todas na tela, sem o + Mostrar mais", (await clientes()).length === 15 && !(await pagina.isVisible("#maisPropostas")) && (await pagina.innerText("#contagemPropostas")) === "15 de 45 proposta(s)", await pagina.innerText("#contagemPropostas"));
        await pagina.selectOption("#filtroPropostasUsuario", "");
        await pagina.click("#btnTodasPropostas");
        confere("Mostrar todas: as 45 de uma vez", (await clientes()).length === 45 && !(await pagina.isVisible("#maisPropostas")));
        confere("muitas: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- celular ----------
    {
        const { contexto, pagina, erros } = await abrir({ width: 400, height: 800 });
        await pagina.screenshot({ path: path.join(saida, "93-propostas-copiadas-celular.png"), fullPage: true });
        confere("no celular: os filtros não estouram a tela", await pagina.evaluate(() => {
            const filtros = document.querySelector(".filtros-propostas").getBoundingClientRect();
            return filtros.left >= 0 && filtros.right <= document.documentElement.clientWidth;
        }));
        await pagina.click('th[data-coluna="config"]');
        await pagina.waitForSelector("#painelFiltroColuna.aberto");
        confere("no celular: o painel do filtro cabe na tela", await pagina.evaluate(() => {
            const painel = document.querySelector("#painelFiltroColuna").getBoundingClientRect();
            return painel.left >= 0 && painel.right <= document.documentElement.clientWidth;
        }));
        confere("no celular: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(e => { console.error(e); process.exit(1); });
