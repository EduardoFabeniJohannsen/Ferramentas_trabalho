// Admin: ⚙️ Configurações (admin.html, admin-configuracoes.js). A aba mostra o cadastro das
// decisões (configuracoes.js) por área, na ordem dele: a decisão com a constante, o valor por
// extenso e o porquê, com 🗄️ e onde fica a que vale no banco; a contagem; a pesquisa (todas as
// palavras, em qualquer ordem, sem acento e sem diferença de maiúscula; sem nada achado, avisa); a
// aba que volta aberta; o ✏️ Mudar da que o admin muda (a guarda das 📷 fotos da máquina): o número
// de agora, os limites, o mesmo valor que só fecha, o Enter, o Salvar e o Esc, a pergunta antes de
// diminuir, quem mudou e quando, a linha que já vem do banco (e a de uma decisão que não muda por
// aqui, que não vale), os erros ao salvar (sem permissão, sem internet, sem o SQL) e a aba antes do
// SQL; e no celular cada decisão vira um bloco, sem rolar de lado, também com o ✏️ aberto. Banco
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

// as tabelas respondem vazio e as funções, nada (as outras abas avisam que falta o SQL, sem erro). A
// configuracoes_mudadas responde as linhas de window.__mudadas (postas antes de a página carregar) e
// guarda o que o upsert manda em window.__gravadas (com as opções em window.__opcoesUpsert);
// window.__erroLer e window.__erroSalvar = o erro que a leitura e a gravação dela devolvem
const clienteFalso = `
window.__gravadas = [];
window.supabase = { createClient(){
    const consulta = (tabela) => {
        let gravando = null;
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    if(tabela !== "configuracoes_mudadas") return (ok) => ok({ data: [], error: null });
                    if(!gravando) return (ok) => ok(window.__erroLer ? { data: null, error: window.__erroLer } : { data: window.__mudadas || [], error: null });
                    if(window.__erroSalvar) return (ok) => ok({ data: null, error: window.__erroSalvar });
                    window.__gravadas.push(gravando);
                    const linha = { ...gravando, mudado_por: "chefe@empresa.com", mudado_em: "2026-12-28T16:05:00Z" };
                    window.__mudadas = [...(window.__mudadas || []).filter(l => l.constante !== linha.constante), linha];
                    return (ok) => ok({ data: [linha], error: null });
                }
                if(nome === "upsert") return (dados, opcoes) => { gravando = { ...dados }; window.__opcoesUpsert = opcoes; return q; };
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

    // estado: { mudadas, erroLer } da configuracoes_mudadas antes de a página carregar
    const abrir = async (tela = { width: 1400, height: 900 }, estado = {}) => {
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
        await pagina.addInitScript((inicio) => { window.__mudadas = inicio.mudadas || []; window.__erroLer = inicio.erroLer || null; }, estado);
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
            valor: linha.querySelector(".col-valor .valor-configuracao")?.innerText ?? null,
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

    // (a CSP barra o waitForFunction: confere de tempo em tempo)
    const esperar = async (pagina, teste, arg, tempo = 4000) => {
        const fim = Date.now() + tempo;
        while(Date.now() < fim){
            if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    // a linha da guarda das 📷 fotos da máquina: o valor, o ✏️, o número sendo escrito e a nota
    const LINHA_FOTOS = 'tr[data-constante="MESES_FOTOS_MAQUINA"]';
    const NUMERO_FOTOS = `${LINHA_FOTOS} .numero-configuracao`;
    const linhaFotos = (pagina) => pagina.evaluate((seletor) => {
        const linha = document.querySelector(seletor);
        const salvar = linha?.querySelector(".btn-salvar-configuracao");
        return {
            valor: linha?.querySelector(".valor-configuracao")?.innerText ?? null,
            botao: !!linha?.querySelector(".btn-mudar-configuracao"),
            editor: !!linha?.querySelector(".numero-configuracao"),
            numero: linha?.querySelector(".numero-configuracao")?.value ?? null,
            salvar: salvar ? { texto: salvar.innerText, desligado: salvar.disabled } : null,
            nota: linha?.querySelector(".nota-configuracao")?.innerText ?? null
        };
    }, LINHA_FOTOS);
    const gravadas = (pagina) => pagina.evaluate(() => window.__gravadas);
    const valorFotos = (pagina, texto) => esperar(pagina, ([seletor, esperado]) => document.querySelector(seletor)?.innerText === esperado, [`${LINHA_FOTOS} .valor-configuracao`, texto]);
    const escreverFotos = async (pagina, texto, tecla = "Enter") => {
        await pagina.fill(NUMERO_FOTOS, texto);
        await pagina.press(NUMERO_FOTOS, tecla);
    };
    const AVISO_LIMITES = "Escreva um número inteiro de 1 mês a 60 meses.";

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
    // O ✏️ MUDAR (a guarda das 📷 fotos da máquina)
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir();
        const dialogos = [];
        let resposta = "dismiss";
        pagina.on("dialog", dialogo => { dialogos.push(dialogo.message()); resposta === "accept" ? dialogo.accept() : dialogo.dismiss(); });
        await pagina.click("#abasAdmin button[data-arg=configuracoes]");

        const comBotao = await pagina.$$eval("#listaConfiguracoes tr[data-constante]", linhas =>
            linhas.filter(linha => linha.querySelector(".btn-mudar-configuracao")).map(linha => linha.dataset.constante));
        confere("o ✏️ Mudar só na que o admin muda (a guarda das 📷 fotos da máquina)",
            igual(comBotao, ITENS.filter(item => item.editavel).map(item => item.constante)) && comBotao.includes("MESES_FOTOS_MAQUINA"), comBotao);
        let fotos = await linhaFotos(pagina);
        confere("ninguém mudou: o valor do cadastro (12 meses), sem nota", fotos.valor === "12 meses" && fotos.nota === null, fotos);

        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        const editor = await pagina.evaluate((seletor) => {
            const campo = document.querySelector(seletor);
            const celula = campo?.closest("td");
            return {
                valor: campo?.value, min: campo?.min, max: campo?.max, foco: document.activeElement === campo,
                unidade: celula?.querySelector(".unidade-configuracao")?.innerText, limites: celula?.querySelector(".limites-configuracao")?.innerText,
                botoes: [...(celula?.querySelectorAll("button") || [])].map(botao => botao.innerText)
            };
        }, NUMERO_FOTOS);
        confere("✏️ Mudar: o número de agora, já com o cursor, a unidade, o Salvar e o Cancelar e de quanto a quanto pode",
            editor.valor === "12" && editor.min === "1" && editor.max === "60" && editor.foco && editor.unidade === "meses" &&
                editor.limites === "De 1 mês a 60 meses." && igual(editor.botoes, ["Salvar", "Cancelar"]), editor);

        // fora dos limites, quebrado ou vazio: avisa e não grava
        const recusados = [];
        for(const texto of ["0", "61", "2.5", ""]){
            await pagina.evaluate(() => { document.querySelector("#toast").innerText = ""; });
            await escreverFotos(pagina, texto);
            const aviso = await pagina.innerText("#toast");
            fotos = await linhaFotos(pagina);
            if(aviso !== AVISO_LIMITES || !fotos.editor) recusados.push([texto, aviso, fotos.editor]);
        }
        confere("0, 61, 2.5 e vazio: avisa de quanto a quanto pode e continua escrevendo, sem gravar",
            recusados.length === 0 && (await gravadas(pagina)).length === 0, recusados);

        await escreverFotos(pagina, "12");
        fotos = await linhaFotos(pagina);
        confere("o mesmo valor (12) só fecha, sem gravar", !fotos.editor && fotos.botao && fotos.valor === "12 meses" && (await gravadas(pagina)).length === 0, fotos);

        // aumentar: grava sem perguntar
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        await pagina.fill(NUMERO_FOTOS, "18");
        await pagina.click(`${LINHA_FOTOS} .btn-salvar-configuracao`);
        confere("Salvar com 18: a linha diz 18 meses", await valorFotos(pagina, "18 meses"), await linhaFotos(pagina));
        confere("grava a decisão e o número (quem e quando, o banco anota), pela constante",
            igual(await gravadas(pagina), [{ constante: "MESES_FOTOS_MAQUINA", valor: 18 }]) &&
                (await pagina.evaluate(() => window.__opcoesUpsert?.onConflict)) === "constante", await gravadas(pagina));
        confere("aumentar não pergunta nada", dialogos.length === 0, dialogos);
        fotos = await linhaFotos(pagina);
        confere("a linha diz quem mudou, quando e o valor de quando ninguém mudou",
            fotos.nota === "✏️ Mudado no Admin por chefe@empresa.com em 28/12/2026 13:05; sem mudar, 12 meses." && fotos.botao && !fotos.editor, fotos);
        confere("o aviso diz o valor novo", (await pagina.innerText("#toast")) === "Guarda das 📷 fotos da máquina: 18 meses.", await pagina.innerText("#toast"));
        const achou = await pesquisar(pagina, "18 meses");
        confere("a pesquisa acha pelo valor de agora", achou.linhas.some(linha => linha.constante === "MESES_FOTOS_MAQUINA"), achou.linhas.map(l => l.constante));
        await pesquisar(pagina, "");
        await pagina.screenshot({ path: path.join(saida, "admin-configuracoes-mudada.png"), fullPage: true });

        // diminuir: pergunta antes, dizendo o que se perde
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        await escreverFotos(pagina, "6");
        fotos = await linhaFotos(pagina);
        confere("diminuir pergunta antes: de quanto para quanto e que as fotos mais antigas somem e não voltam",
            dialogos.length === 1 && dialogos[0].startsWith("Guarda das 📷 fotos da máquina: de 18 meses para 6 meses?") &&
                dialogos[0].includes(ITENS.find(item => item.constante === "MESES_FOTOS_MAQUINA").editavel.aoDiminuir), dialogos);
        confere("disse não: não grava e continua escrevendo", fotos.editor && fotos.numero === "6" && (await gravadas(pagina)).length === 1, fotos);
        resposta = "accept";
        await pagina.press(NUMERO_FOTOS, "Enter");
        confere("disse sim: grava 6 meses", await valorFotos(pagina, "6 meses") && (await gravadas(pagina))[1]?.valor === 6, await gravadas(pagina));

        // Esc e Cancelar fecham sem gravar
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        await escreverFotos(pagina, "30", "Escape");
        fotos = await linhaFotos(pagina);
        const fechouEsc = !fotos.editor && fotos.valor === "6 meses";
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        await pagina.fill(NUMERO_FOTOS, "30");
        await pagina.click(`${LINHA_FOTOS} .btn-cancelar-configuracao`);
        fotos = await linhaFotos(pagina);
        confere("Esc e Cancelar fecham sem gravar", fechouEsc && !fotos.editor && fotos.valor === "6 meses" && (await gravadas(pagina)).length === 2, fotos);

        // os erros ao salvar
        const salvarComErro = async (erro) => {
            await pagina.evaluate((e) => { window.__erroSalvar = e; document.querySelector("#toast").innerText = ""; }, erro);
            await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
            await escreverFotos(pagina, "24");
            await esperar(pagina, () => document.querySelector("#toast").innerText !== "");
            return { aviso: await pagina.innerText("#toast"), ...(await linhaFotos(pagina)) };
        };
        let comErro = await salvarComErro({ code: "42501", message: "new row violates row-level security policy for table \"configuracoes_mudadas\"" });
        confere("sem permissão: avisa que só o admin muda e continua escrevendo, com o Salvar de volta",
            comErro.aviso === "Só o admin muda as configurações: o valor não mudou." && comErro.editor && igual(comErro.salvar, { texto: "Salvar", desligado: false }), comErro);
        await pagina.click(`${LINHA_FOTOS} .btn-cancelar-configuracao`);
        comErro = await salvarComErro({ message: "TypeError: Failed to fetch" });
        confere("sem internet: avisa e continua escrevendo", /sem internet\?/.test(comErro.aviso) && /o valor não mudou/.test(comErro.aviso) && comErro.editor, comErro);
        await pagina.click(`${LINHA_FOTOS} .btn-cancelar-configuracao`);
        comErro = await salvarComErro({ code: "PGRST205", message: "Could not find the table 'public.configuracoes_mudadas' in the schema cache" });
        confere("sem o SQL: avisa, fecha e tira o ✏️ (não adianta tentar de novo)",
            /SQL da tabela configuracoes_mudadas/.test(comErro.aviso) && !comErro.editor && !comErro.botao, comErro);
        confere("nada mais foi gravado", (await gravadas(pagina)).length === 2 && comErro.valor === "6 meses", await gravadas(pagina));

        const soNoCodigo = await pagina.evaluate(() => erroValorConfiguracao("DIAS_PASSADOS_AGENDA", 5));
        confere("a que não tem o ✏️ não grava (muda só no código, pelo nome)", /muda só no código/.test(soNoCodigo) && soNoCodigo.includes("DIAS_PASSADOS_AGENDA"), soNoCodigo);

        confere("✏️ Mudar: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- a linha que já vem do banco ----------
    {
        const { contexto, pagina, erros } = await abrir(undefined, { mudadas: [
            { constante: "MESES_FOTOS_MAQUINA", valor: 24, mudado_por: "fulana@empresa.com", mudado_em: "2026-11-03T12:30:00Z" },
            { constante: "DIAS_PASSADOS_AGENDA", valor: 5, mudado_por: "fulana@empresa.com", mudado_em: "2026-11-03T12:30:00Z" }
        ] });
        await pagina.click("#abasAdmin button[data-arg=configuracoes]");
        confere("o valor mudado chega do banco: 24 meses", await valorFotos(pagina, "24 meses"), await linhaFotos(pagina));
        const fotos = await linhaFotos(pagina);
        confere("com quem mudou e quando", fotos.nota === "✏️ Mudado no Admin por fulana@empresa.com em 03/11/2026 09:30; sem mudar, 12 meses.", fotos);
        const dias = (await lista(pagina)).linhas.find(linha => linha.constante === "DIAS_PASSADOS_AGENDA");
        confere("a linha de uma decisão sem o ✏️ não vale (os dias para trás da agenda seguem 30)", dias?.valor === "30 dias", dias);
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
        confere("o ✏️ começa do valor de agora (24)", (await linhaFotos(pagina)).numero === "24");
        confere("a linha do banco: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- antes do SQL ----------
    {
        const { contexto, pagina, erros } = await abrir(undefined, {
            erroLer: { code: "PGRST205", message: "Could not find the table 'public.configuracoes_mudadas' in the schema cache" }
        });
        await pagina.click("#abasAdmin button[data-arg=configuracoes]");
        confere("sem o SQL: a linha avisa que falta ele", await esperar(pagina, (seletor) => /configuracoes_mudadas/.test(document.querySelector(seletor)?.innerText || ""), `${LINHA_FOTOS} .nota-configuracao`));
        const fotos = await linhaFotos(pagina);
        confere("sem o SQL: vale o do cadastro (12 meses), sem o ✏️", fotos.valor === "12 meses" && !fotos.botao, fotos);
        const tudo = await lista(pagina);
        confere("sem o SQL: as outras decisões aparecem como sempre", tudo.linhas.length === ITENS.length && tudo.contagem === contagemTudo, tudo.contagem);
        confere("sem o SQL: sem erros", erros.length === 0, erros);
        await contexto.close();
    }

    // =====================================================================
    // CELULAR
    // =====================================================================
    {
        const { contexto, pagina, erros } = await abrir({ width: 400, height: 800 });
        await pagina.click("#abasAdmin button[data-arg=configuracoes]");
        await pagina.click(`${LINHA_FOTOS} .btn-mudar-configuracao`);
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
        confere("no celular: as tabelas cabem na tela (sem rolar de lado), também com o ✏️ aberto", tela.cabe, tela);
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
