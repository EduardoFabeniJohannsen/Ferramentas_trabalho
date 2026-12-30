// Apoio dos testes de página (feito para a agenda): o Supabase simulado (banco de mentira
// com as linhas de cada tabela, que guarda o que foi gravado), o login falso, o servidor das
// páginas de site/ e as funções de sempre (conferir, salvar, último gravado, linha da tabela).
// Nada aqui toca o Supabase de produção. Uso:
//
//   const { abrirPagina, dia } = require("./apoio-agenda.js");
//   const linhas = [{ id: 1, tipo: "Entrega", data: dia(0), plataforma: "WTE16R010", ... }];
//   abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, salvar, ultimoGravado }) => {
//       confere("abre", await pagina.isVisible("tr.ag-item"));
//   });
//
// O nome da página fica escrito no teste ("agenda.html"): o `npm test -- --mudados` liga o
// teste à página por ele. No fim, confere sozinho que não houve erro na página, fecha o
// Chrome e mostra "todos ok" ou quantas falhas.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const TIPOS_ARQUIVO = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

// erros do console que não contam (arquivo de propósito ausente, valor salvo quebrado de propósito)
const ERROS_IGNORADOS = /404|ERR_FAILED|Valor salvo inválido/;

// tabelas que toda página da agenda lê
const TABELAS_PADRAO = { transportadoras: [{ id: 1, nome: "Trans A" }] };


// data de hoje + n dias, como o banco guarda (2026-12-03)
const dia = (n) => {
    const data = new Date();
    data.setDate(data.getDate() + n);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
};


// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// o supabase-js trocado por este: select devolve as linhas da tabela (a 2ª página vem
// vazia), insert/update devolvem a linha gravada e guardam tudo em window.__gravados
// ({ tabela, modo, dados }); o delete vai para window.__apagados ({ tabela, filtros }); o que o
// storage apaga vai para window.__removidos e o que sobe, para window.__enviados ({ caminho, tipo,
// tamanho }); o download devolve uma imagem PNG pequena. tabelas["erro:<tabela>"] = o erro que
// toda consulta dela devolve (tabela sem o SQL); tabelas["atraso:<tabela>"] = quantos ms toda
// consulta dela demora para responder. Cada consulta enviada fica em window.__consultas ({ tabela,
// em: performance.now() }). Função do banco (rpc) devolve
// tabelas["rpc:<nome>"] (sem ela, null) e fica em window.__rpcs ([nome, args]). Quem escuta um
// canal fica em window.__ouvintes ({ canal, evento, aviso }): chamar o aviso simula a mensagem
// (o aviso da agenda: canal "agenda-mudancas"); quem se inscreve com aviso de situação fica em
// window.__inscricoes ({ canal, aviso }): aviso("SUBSCRIBED") simula a conexão (de novo: a volta
// dela depois de cair). Ninguém é avisado sozinho
const clienteFalso = (tabelas) => `
window.__gravados = [];
window.__removidos = [];
window.__apagados = [];
window.__enviados = [];
window.supabase = { createClient(){
    const tabelas = ${JSON.stringify(tabelas)};
    const consulta = (tabela) => {
        let inicio = 0;
        let gravando = null;
        let modo = "";
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then"){
                    (window.__consultas = window.__consultas || []).push({ tabela, em: performance.now() });
                    const atraso = tabelas["atraso:" + tabela] || 0;
                    const responder = (resposta) => (ok) => atraso ? setTimeout(() => ok(resposta), atraso) : ok(resposta);
                    if(tabelas["erro:" + tabela]) return responder({ data: null, error: tabelas["erro:" + tabela] });
                    if(gravando){
                        const original = (tabelas[tabela] || []).find(l => l.id === gravando.id) || {};
                        const linha = { ...original, id: 99, ...gravando };
                        if(gravando.id) linha.id = gravando.id;
                        return responder({ data: modo === "insert" ? linha : [linha], error: null });
                    }
                    const data = inicio !== 0 ? [] : (tabelas[tabela] || []);
                    return responder({ data, error: null, count: data.length });
                }
                if(nome === "range") return (a) => { inicio = a; return q; };
                if(nome === "insert" || nome === "update") return (dados) => { modo = nome; gravando = { ...dados }; window.__gravados.push({ tabela, modo: nome, dados }); return q; };
                if(nome === "delete") return () => { modo = "delete"; window.__apagados.push({ tabela, filtros: [] }); return q; };
                if(nome === "eq") return (coluna, valor) => {
                    if(gravando && coluna === "id") gravando.id = valor;
                    if(modo === "delete") window.__apagados[window.__apagados.length - 1].filtros.push([coluna, valor]);
                    return q;
                };
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async (nome, args) => {
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            return { data: tabelas["rpc:" + nome] ?? null, error: null };
        },
        channel: (canal) => ({
            on(tipo, filtro, aviso){ (window.__ouvintes = window.__ouvintes || []).push({ canal, evento: filtro?.event, aviso }); return this; },
            subscribe(aviso){ if(aviso) (window.__inscricoes = window.__inscricoes || []).push({ canal, aviso }); return this; },
            track: async () => "ok", send: async () => "ok"
        }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "t@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({
            remove: async (caminhos) => { window.__removidos.push(...caminhos); return { data: null, error: null }; },
            upload: async (caminho, arquivo) => { window.__enviados.push({ caminho, tipo: arquivo?.type, tamanho: arquivo?.size }); return { data: { path: caminho }, error: null }; },
            download: async () => {
                const bytes = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC"), c => c.charCodeAt(0));
                return { data: new Blob([bytes], { type: "image/png" }), error: null };
            },
            createSignedUrl: async () => ({ data: { signedUrl: "#" }, error: null })
        }) }
    };
}};`;


// o auth-guard.js trocado por este: usuário logado, com acesso a tudo, sem ser admin
const AUTH_FALSO = `
function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "agenda"; }
function nomeArquivoAtual(){ return "agenda.html"; }`;


// abre a página com o banco de mentira e roda o corpo do teste. tabelas: { agendamentos: [...] }
// (transportadoras tem a "Trans A" se não vier). opcoes: esperar (seletor que mostra que a
// página carregou; na agenda, "tr.ag-item"), largura e altura da janela, celular (true: o Chrome
// faz de conta que é um celular, com a meta viewport, o toque e 3 pontos por pixel) e antesDeAbrir
// (async ({ pagina, contexto }) => ..., roda antes de abrir a página: o relógio controlado, por exemplo).
// O corpo recebe { pagina, contexto, confere, erros, dialogos, ultimoGravado, quantosGravados,
// visivel, salvar, linhaDe }. Os diálogos (confirm/alert) são aceitos e guardados em dialogos.
function abrirPagina(arquivo, tabelas, corpo, opcoes = {}){

    const esperar = opcoes.esperar ?? (arquivo === "agenda.html" ? "tr.ag-item" : "body");

    let navegador = null;

    let falhas = 0;

    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        navegador = await chromium.launch({ channel: "chrome", headless: true });
        const celular = opcoes.celular ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {};
        const contexto = await navegador.newContext({ viewport: { width: opcoes.largura || 1500, height: opcoes.altura || 1000 }, ...celular });
        const supabaseFalso = clienteFalso({ ...TABELAS_PADRAO, ...tabelas });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: supabaseFalso });
            if(url.hostname !== "agenda.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: AUTH_FALSO });
            const caminho = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: TIPOS_ARQUIVO[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
        });

        const pagina = await contexto.newPage();
        const erros = [];
        const dialogos = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !ERROS_IGNORADOS.test(m.text())) erros.push(m.text()); });
        pagina.on("dialog", d => { dialogos.push(d.message()); d.accept(); });
        if(opcoes.antesDeAbrir) await opcoes.antesDeAbrir({ pagina, contexto });
        await pagina.goto(`http://agenda.test/${arquivo}`);
        await pagina.waitForSelector(esperar);
        await pagina.waitForTimeout(50);

        const gravadosDe = (tabela) => pagina.evaluate((nome) => window.__gravados.filter(g => g.tabela === nome), tabela);

        await corpo({
            pagina,
            contexto,
            confere,
            erros,
            dialogos,
            // o último insert/update da tabela: { tabela, modo, dados } (dados com os nomes do banco)
            ultimoGravado: async (tabela = "agendamentos") => (await gravadosDe(tabela)).pop(),
            quantosGravados: async (tabela = "agendamentos") => (await gravadosDe(tabela)).length,
            visivel: (seletor) => pagina.isVisible(seletor),
            // clica no Salvar do formulário da agenda e espera o salvarAgendamento terminar
            // (gravar, fechar, o aviso), sem tempo fixo: o clique (acoes.js) chama a função
            // pelo nome em window, então a cópia daqui sabe quando ela termina. Se ela
            // falhar, o erro continua aparecendo na página (vira "sem erros na página")
            salvar: async () => {
                await pagina.evaluate(() => {
                    if(!window.__salvarOriginal){
                        window.__salvarOriginal = window.salvarAgendamento;
                        window.salvarAgendamento = function(...argumentos){
                            const promessa = window.__salvarOriginal.apply(this, argumentos);
                            window.__terminouSalvar = new Promise(pronto => Promise.resolve(promessa).then(pronto, erro => { pronto(); setTimeout(() => { throw erro; }); }));
                            return promessa;
                        };
                    }
                    window.__terminouSalvar = null;
                });
                await pagina.click("#btnSalvarAgenda");
                await pagina.evaluate(() => window.__terminouSalvar);
            },
            // a linha da agenda com esse patrimônio (ou outro texto do título)
            linhaDe: (texto) => pagina.locator("tr.ag-item", { has: pagina.locator(`.ag-titulo:has-text("${texto}")`) })
        });

        confere("sem erros na página", erros.length === 0, erros);

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(async erro => {
        console.error(erro);
        await navegador?.close();
        process.exitCode = 1;
    });
}


module.exports = { abrirPagina, dia, captura };
