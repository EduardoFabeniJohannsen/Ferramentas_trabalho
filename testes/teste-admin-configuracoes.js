// Admin: ⚙️ Configurações (admin.html, admin-configuracoes.js). A aba mostra o cadastro das
// decisões (configuracoes.js) por área, na ordem dele: a decisão com a constante, o valor por
// extenso e o porquê, com 🗄️ e onde fica a que vale no banco; a contagem; a pesquisa (todas as
// palavras, em qualquer ordem, sem acento e sem diferença de maiúscula; sem nada achado, avisa); a
// aba que volta aberta; e no celular cada decisão vira um bloco, sem rolar de lado. Banco
// simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const SUPABASE = "https://qhneylwmrzuesaloqetr.supabase.co";

// o cadastro, lido aqui fora do mesmo arquivo que a página carrega
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, "js", "configuracoes.js"), "utf8"), ctx);
const ITENS = JSON.parse(vm.runInContext("JSON.stringify(CONFIGURACOES_INFO.map(item => ({ ...item, texto: textoConfiguracao(item.constante) })))", ctx));
const AREAS = JSON.parse(vm.runInContext("JSON.stringify(AREAS_CONFIGURACOES.map(a => a.area))", ctx));
const NO_BANCO = ITENS.filter(item => item.banco);

// as tabelas respondem vazio e as funções, nada (as outras abas avisam que falta o SQL, sem erro)
const clienteFalso = `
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
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { access_token: "tok-123", user: { id: "admin1", email: "chefe@t" } } } }),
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
function recursoDaPagina(){ return "admin"; }
function nomeArquivoAtual(){ return "admin.html"; }`;

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });

    const abrir = async (tela = { width: 1400, height: 900 }) => {
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo" });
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
        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        await pagina.goto("http://site.test/admin.html");
        await pagina.waitForSelector("#listaConfiguracoes tr[data-constante]", { state: "attached" });
        return { contexto, pagina, erros };
    };

    // o que a lista mostra: as áreas e, de cada linha, o que está em cada parte (a parte que falta
    // vem null, e a verificação dela diz qual é, em vez de o teste parar no meio)
    const lista = (pagina) => pagina.evaluate(() => ({
        areas: [...document.querySelectorAll("#listaConfiguracoes .area-configuracoes h3")].map(h3 => h3.innerText),
        linhas: [...document.querySelectorAll("#listaConfiguracoes tr[data-constante]")].map(linha => ({
            constante: linha.dataset.constante,
            area: linha.closest(".area-configuracoes")?.dataset.area ?? null,
            nome: linha.querySelector(".col-decisao strong")?.innerText ?? null,
            codigo: linha.querySelector(".col-decisao .constante-configuracao")?.innerText ?? null,
            valor: linha.querySelector(".col-valor")?.innerText ?? null,
            porque: linha.querySelector(".col-porque")?.firstChild?.textContent ?? null,
            banco: linha.querySelector(".banco-configuracao")?.innerText ?? null
        })),
        contagem: document.querySelector("#contagemConfiguracoes").innerText,
        vazio: [...document.querySelectorAll("#listaConfiguracoes > p")].map(p => p.innerText)
    }));

    const pesquisar = async (pagina, texto) => {
        await pagina.fill("#pesquisaConfiguracoes", texto);
        return lista(pagina);
    };

    const contagemTudo = `${ITENS.length} decisões, ${NO_BANCO.length} delas também no banco (🗄️)`;

    // =====================================================================
    // A LISTA
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir();

        const botoes = await pagina.$$eval("#abasAdmin button", lista => lista.map(botao => botao.dataset.arg));
        confere("o botão ⚙️ Configurações é o último da barra das abas", botoes[botoes.length - 1] === "configuracoes", botoes);

        await pagina.click("#abasAdmin button[data-arg=configuracoes]");
        const visiveis = await pagina.$$eval(".card-admin [data-aba]", secoes => secoes.filter(secao => !secao.hidden).map(secao => secao.dataset.aba));
        confere("abrir a aba deixa só a seção das configurações à vista", igual(visiveis, ["configuracoes"]), visiveis);

        const tudo = await lista(pagina);
        confere("uma tabela por área, na ordem do cadastro", igual(tudo.areas, AREAS), tudo.areas);
        confere("uma linha por decisão, na ordem do cadastro, cada uma na área dela",
            igual(tudo.linhas.map(l => [l.constante, l.area]), ITENS.map(item => [item.constante, item.area])));

        const diferentes = tudo.linhas.filter((linha, i) => {
            const item = ITENS[i];
            return !item || linha.nome !== item.nome || linha.codigo !== item.constante || linha.valor !== item.texto || linha.porque !== item.explica;
        }).map(linha => linha.constante);
        confere("cada linha: o nome, a constante (é por ela que se pede a mudança), o valor por extenso e o porquê", diferentes.length === 0, diferentes);

        const dias = tudo.linhas.find(linha => linha.constante === "DIAS_PASSADOS_AGENDA");
        confere("ex.: os dias para trás da agenda saem como 30 dias", dias?.valor === "30 dias" && dias?.area === "Agenda", dias);

        const doBanco = tudo.linhas.filter(linha => linha.banco).map(linha => [linha.constante, linha.banco]);
        confere("a que vale no banco leva 🗄️ e onde ela fica (e só ela)",
            igual(doBanco, NO_BANCO.map(item => [item.constante, `🗄️ No banco: ${item.banco}.`])), doBanco);

        const limpeza = tudo.linhas.find(linha => linha.constante === "MESES_HISTORICO_USO");
        confere("ex.: a limpeza do histórico de uso: 12 meses, na tarefa limpeza-historicos do banco",
            limpeza?.valor === "12 meses" && /limpeza-historicos/.test(limpeza?.banco || ""), limpeza);

        confere("a contagem diz quantas são e quantas também valem no banco", tudo.contagem === contagemTudo, tudo.contagem);

        await pagina.screenshot({ path: path.join(saida, "admin-configuracoes.png"), fullPage: true });

        // ---------- a pesquisa ----------
        let achou = await pesquisar(pagina, "LIMPEZA-HISTÓRICOS");
        confere("pesquisa sem diferença de maiúscula e de acento: acha as da tarefa limpeza-historicos",
            igual(achou.linhas.map(l => l.constante), ["MESES_HISTORICO_USO", "MESES_HISTORICO_AGENDA", "DIAS_REGISTRO_TAREFAS"]), achou.linhas.map(l => l.constante));
        confere("só aparece a área que tem achado", igual(achou.areas, ["Limpeza e guarda no banco"]), achou.areas);
        confere("a contagem diz quantas achou", achou.contagem === `3 de ${ITENS.length} decisões`, achou.contagem);

        achou = await pesquisar(pagina, "foto qualidade");
        confere("pesquisa com duas palavras, fora de ordem: precisa das duas",
            igual(achou.linhas.map(l => l.constante), ["QUALIDADE_FOTO_MAQUINA", "QUALIDADE_FOTO_PAPEL", "QUALIDADE_CANHOTO"]), achou.linhas.map(l => l.constante));

        achou = await pesquisar(pagina, "dias_passados_agenda");
        confere("pesquisa pela constante", igual(achou.linhas.map(l => l.constante), ["DIAS_PASSADOS_AGENDA"]), achou.linhas.map(l => l.constante));

        achou = await pesquisar(pagina, "xyzxyz");
        confere("nada achado: avisa, sem tabela", achou.linhas.length === 0 && achou.areas.length === 0 && igual(achou.vazio, ["Nenhuma decisão com essas palavras."]), achou);
        confere("nada achado: a contagem diz 0", achou.contagem === `0 de ${ITENS.length} decisões`, achou.contagem);

        achou = await pesquisar(pagina, "");
        confere("apagar a pesquisa traz todas de volta", achou.linhas.length === ITENS.length && achou.contagem === contagemTudo && achou.vazio.length === 0, achou.contagem);

        // ---------- a aba volta aberta ----------
        await pagina.reload();
        await pagina.waitForSelector("#listaConfiguracoes tr[data-constante]");
        confere("recarregar a página volta na aba ⚙️ Configurações", await pagina.isVisible("#secaoConfiguracoes"));

        confere("sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // =====================================================================
    // CELULAR
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir({ width: 400, height: 800 });
        await pagina.click("#abasAdmin button[data-arg=configuracoes]");
        const tela = await pagina.evaluate(() => {
            const largura = document.documentElement.clientWidth;
            const linhas = [...document.querySelectorAll("#listaConfiguracoes tr[data-constante]")];
            return {
                blocos: linhas.every(linha => getComputedStyle(linha).display === "block"),
                semCabecalho: [...document.querySelectorAll("#listaConfiguracoes thead")].every(cabeca => getComputedStyle(cabeca).display === "none"),
                cabe: document.querySelector("#secaoConfiguracoes").getBoundingClientRect().right <= largura &&
                    [...document.querySelectorAll("#listaConfiguracoes .area-admin")].every(caixa => caixa.scrollWidth <= caixa.clientWidth)
            };
        });
        confere("no celular: cada decisão vira um bloco, sem a linha dos títulos", tela.blocos && tela.semCabecalho, tela);
        confere("no celular: as tabelas cabem na tela (sem rolar de lado)", tela.cabe, tela);
        await pagina.screenshot({ path: path.join(saida, "admin-configuracoes-celular.png"), fullPage: true });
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
