// Apoio dos testes que abrem as páginas com o auth-guard real e o banco simulado
// (teste-paginas, teste-login e teste-acessos): a lista das páginas (do cadastro, paginas.js;
// também usada pelo teste-erros e pelo teste-versao), o Supabase falso
// (usuário, acessos, tabelas e a situação do aparelho), o contexto que acusa arquivo
// que não existe e o abrir que junta os erros da página.
//
// paginasDoTeste: com `npm test -- --mudados`, o rodar.js passa em TESTE_PAGINAS só as
// páginas ligadas ao que mudou, e o teste abre só elas. Sem TESTE_PAGINAS (npm test,
// GitHub, o teste rodado sozinho ou o próprio teste mudou): todas. Também usado pelo
// teste-erros e pelo teste-armazenamento.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { acompanharRede } = require("./rede-parada.js");

const raiz = path.resolve(__dirname, "..", "site");

// o cadastro das páginas do site (paginas.js), lido como o navegador lê: { PAGINAS_INFO,
// RECURSOS_TERCEIRO, PAGINAS_DESTINO }. Página nova entra lá (o teste-paginas acusa página do
// site fora dele)
const CADASTRO_PAGINAS = JSON.parse(JSON.stringify(vm.runInNewContext(
    fs.readFileSync(path.join(raiz, "js", "paginas.js"), "utf8") +
    "\n;({ PAGINAS_INFO, RECURSOS_TERCEIRO, PAGINAS_DESTINO })"
)));

// página -> acesso exigido por ela: o nome do arquivo sem .html, em minúsculas ("WEG.html" ->
// "weg"). É a regra do recursoDaPagina (paginas.js), escrita de novo aqui para conferir a dele
const PAGINAS = Object.fromEntries(
    CADASTRO_PAGINAS.PAGINAS_INFO.map(pagina => [pagina.arquivo, pagina.arquivo.replace(/\.html$/i, "").toLowerCase()])
);

// as páginas que abrem com o login de colaborador: todas menos as de terceiro (essas abrem com o
// login delas, no teste-viagens e no teste-motorista). O teste que abre todas elas é geral no
// --mudados (mudados.js), como o que cita 5 páginas ou mais
const PAGINAS_COLABORADOR =
    CADASTRO_PAGINAS.PAGINAS_INFO.filter(pagina => !pagina.terceiro).map(pagina => pagina.arquivo);

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

let falhas = 0;

const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const terminar = () => {
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exit(falhas ? 1 : 0);
};

let avisouPaginas = false;

// todas: a lista de páginas do teste ("agenda.html"...); devolve só as de TESTE_PAGINAS.
// Deixou alguma de fora: avisa na saída (o rodar.js não guarda o tempo) e marca
// __paginasFiltradas (o cobertura.js não grava o mapa, que ficaria pela metade)
function paginasDoTeste(todas){

    const lista = process.env.TESTE_PAGINAS;

    if(lista === undefined) return todas;

    const escolhidas = lista.toLowerCase().split(",").filter(Boolean);

    const ficam = todas.filter(pagina => escolhidas.includes(pagina.toLowerCase()));

    if(ficam.length < todas.length){

        global.__paginasFiltradas = true;

        if(!avisouPaginas){
            avisouPaginas = true;
            console.log(`(só as páginas ligadas ao que mudou: ${lista || "nenhuma"})`);
        }
    }

    return ficam;
}

// usuario: null = sem login; acessos, ativo e grupo ("terceiro": transportadora e motorista)
// vêm da tabela "perfis" simulada
const clienteFalso = (usuario) => `
window.supabase = { createClient(url, chave, opcoes){
    const usuario = ${JSON.stringify(usuario)};
    window.__opcoesCliente = opcoes;
    // usuario.tabelas: dados por tabela (lista, ou objeto no maybeSingle); usuario.tabelasComErro:
    // a tabela responde com esse erro ({ code, message }), como a que ainda não existe no banco
    const tabelas = (usuario && usuario.tabelas) || {};
    const comErro = (usuario && usuario.tabelasComErro) || {};
    const consulta = (tabela) => {
        let umaLinha = false;
        const perfil = usuario && { acessos: usuario.acessos || [], filiais: usuario.filiais || [], ativo: usuario.ativo !== false, grupo: usuario.grupo || "colaborador" };
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => ok(tabela in comErro ? { data: null, error: comErro[tabela], count: null } : {
                    data: tabela === "perfis" && umaLinha ? perfil : (tabela in tabelas ? tabelas[tabela] : (umaLinha ? null : [])),
                    error: null,
                    count: 0
                });
                if(nome === "maybeSingle" || nome === "single") return () => { umaLinha = true; return q; };
                return (...args) => { (window.__chamadas = window.__chamadas || []).push([tabela, nome, args]); return q; };
            }
        });
        return q;
    };
    const canal = () => ({
        on(){ return this; },
        subscribe(aviso){ if(aviso) aviso("SUBSCRIBED"); return this; },
        track: async () => "ok",
        untrack: async () => "ok",
        send: async () => "ok",
        unsubscribe: async () => "ok",
        presenceState: () => ({})
    });
    const sessao = () => ({
        data: {
            session: usuario && !localStorage.getItem("__saiu") && {
                user: { id: "u1", email: "teste@exemplo.com", app_metadata: usuario.admin ? { role: "admin" } : {} }
            }
        },
        error: null
    });
    return {
        from: consulta,
        // registrar_dispositivo: a situação do aparelho (usuario.dispositivo; sem nada = liberado).
        // "erro" ou window.__falharRpc: o banco não respondeu. window.__situacaoRpc troca a
        // situação; no localStorage, valendo também depois de recarregar: __situacaoRpc e
        // __atrasoRpc (ms até responder). window.__rpcsRespondidas conta as respostas
        rpc: async (nome, args) => {
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            if(nome !== "registrar_dispositivo") return { data: [], error: null };
            const atraso = Number(localStorage.getItem("__atrasoRpc")) || 0;
            if(atraso) await new Promise(pronto => setTimeout(pronto, atraso));
            window.__rpcsRespondidas = (window.__rpcsRespondidas || 0) + 1;
            const situacao = window.__situacaoRpc || localStorage.getItem("__situacaoRpc") || (usuario && usuario.dispositivo) || "liberado";
            if(window.__falharRpc || situacao === "erro") return { data: null, error: { message: "Failed to fetch" } };
            return { data: situacao, error: null };
        },
        channel: canal,
        removeChannel: async () => "ok",
        auth: {
            getSession: async () => sessao(),
            getUser: async () => ({ data: { user: sessao().data.session?.user || null }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            // login: guarda o que foi enviado e recusa (a página fica no login)
            signInWithPassword: async (dados) => { (window.__logins = window.__logins || []).push(dados); return { data: {}, error: { status: 400, message: "Invalid login credentials" } }; },
            signOut: async () => { localStorage.setItem("__saiu", "1"); return { error: null }; }
        },
        storage: { from: () => ({}) },
        functions: { invoke: async () => ({ data: null, error: null }) }
    };
}};`;


// o Chrome e as duas funções de sempre: novoContexto(usuario) e abrir(contexto, arquivo)
async function abrirNavegador(){

    const navegador = await chromium.launch({ channel: "chrome", headless: true });

    // sumiram: os arquivos que a página pediu e não existem
    const novoContexto = async (usuario) => {

        const contexto = await navegador.newContext({ viewport: { width: 1300, height: 700 } });
        const sumiram = [];

        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso(usuario) });
            if(url.hostname !== "site.test") return rota.abort();
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()){
                sumiram.push(url.pathname);
                return rota.fulfill({ status: 404, body: "" });
            }
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });

        return { contexto, sumiram };
    };

    // abre e devolve a página já parada, com tudo o que deu errado no caminho
    // https: o código do aparelho (crypto.subtle) só existe em conexão segura
    // esperarRede: para depois de um reload (rede-parada.js)
    const abrir = async (contexto, arquivo, protocolo = "http") => {

        const pagina = await contexto.newPage();
        const erros = [];
        const esperarRede = acompanharRede(pagina);

        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => {
            if(m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push(m.text());
        });
        pagina.on("dialog", d => d.accept());

        await pagina.goto(`${protocolo}://site.test/${arquivo}`);
        await esperarRede();

        return { pagina, erros, esperarRede };
    };

    return { navegador, novoContexto, abrir };
}


module.exports = { raiz, CADASTRO_PAGINAS, PAGINAS, PAGINAS_COLABORADOR, tipos, confere, terminar, paginasDoTeste, abrirNavegador };
