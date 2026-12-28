// Apoio dos testes do registro de erros, que eram um arquivo só, o teste-erros.js (a parte de todas
// as páginas; e os teste-registro-erros, teste-arquivo-faltando e teste-admin-erros): o supabase-js
// de verdade (2.45.0, a mesma das páginas) falando com um servidor simulado, a sessão de um admin
// já logado e as linhas da tabela erros_site. Cada abrir(arquivo, opcoes) é uma janela nova, com o
// servidor dela (o que chegou na função registrar_erro_site, os arquivos faltando, sem rede ou
// segurados) e os erros e diálogos da página. No fim, fecha o Chrome e mostra "todos ok" ou
// quantas falhas. Nada aqui toca o Supabase de produção. Uso:
//
//   const { abrirErros } = require("./apoio-erros.js");
//   abrirErros(async ({ confere, abrir, enviar, comTexto }) => {
//       const { contexto, pagina, servidor } = await abrir("index.html");
//       ...
//       await contexto.close();
//   });
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const { acompanharRede } = require("./rede-parada.js");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const umd = fs.readFileSync(path.join(__dirname, "..", "node_modules/@supabase/supabase-js/dist/umd/supabase.js"));

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

const base64 = (dados) => Buffer.from(JSON.stringify(dados)).toString("base64url");

const TOKEN = `${base64({ alg: "HS256", typ: "JWT" })}.${base64({ sub: "u1", exp: 4102444800 })}.assinatura`;

const SESSAO = {
    access_token: TOKEN,
    refresh_token: "renovar",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: 4102444800,
    user: { id: "u1", aud: "authenticated", email: "chefe@exemplo.com", app_metadata: { role: "admin" }, user_metadata: {} }
};

const agora = new Date().toISOString();

const LINHAS_ERROS = () => [
    { id: 1, criado_em: "2026-10-01T12:00:00Z", atualizado_em: agora, pagina: "agenda", versao: "16.30.0", tipo: "tratado", mensagem: "Falha ao salvar agendamento", detalhe: "at salvar (/js/agenda/agenda-salvar.js:10:5)", usuario_email: "ana@exemplo.com", vezes: 3 },
    { id: 2, criado_em: agora, atualizado_em: agora, pagina: "leads", versao: "16.29.10", tipo: "codigo", mensagem: "<img src=x onerror=\"window.__xss=1\">", detalhe: "<script>window.__xss=1</script>", usuario_email: "bia@exemplo.com", vezes: 1 },
    { id: 3, criado_em: agora, atualizado_em: agora, pagina: "agenda", versao: "16.30.0", tipo: "arquivo", mensagem: "Arquivo não carregou: /js/menu.js", detalhe: null, usuario_email: null, vezes: 2 }
];

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe { confere, abrir, enviar, esperarAnotado,
// comTexto, captura }
function abrirErros(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        const navegador = await chromium.launch({ channel: "chrome", headless: true });

        const abrir = async (arquivo = "index.html", opcoes = {}) => {

            const servidor = {
                rpc: [],
                cabecalhosRpc: [],
                gets: [],
                deletes: [],
                linhas: opcoes.linhas || [],
                faltando: new Set(opcoes.faltando || []),
                semRede: new Set(opcoes.semRede || []),
                // cai só no primeiro pedido (falha passageira)
                falhaUmaVez: new Set(opcoes.falhaUmaVez || []),
                extras: opcoes.extras || {},
                respostaRpc: "ok",
                respostaErros: "ok",
                // arquivo que só chega quando o teste soltar (internet lenta)
                segurando: new Map((opcoes.segurar || []).map(caminho => {
                    let soltar;
                    const promessa = new Promise(pronto => { soltar = pronto; });
                    return [caminho, { promessa, soltar }];
                }))
            };

            servidor.soltar = (caminho) => servidor.segurando.get(caminho)?.soltar();

            // bypassCSP: o waitForFunction do Playwright avalia texto como código, o que a CSP
            // das páginas bloqueia (a CSP em si é conferida no teste-paginas.js)
            const contexto = await navegador.newContext({ viewport: opcoes.tela || { width: 1300, height: 800 }, bypassCSP: true });

            await contexto.route("**/*", async (rota) => {

                const pedido = rota.request();
                const url = new URL(pedido.url());
                const json = (corpo, status = 200) => rota.fulfill({ status, contentType: "application/json", body: JSON.stringify(corpo) });

                if(servidor.falhaUmaVez.delete(url.pathname)) return rota.abort();

                // o site parou de responder depois de mandar a página
                if(opcoes.paginaSemRede && pedido.resourceType() === "fetch" && url.pathname === `/${arquivo}`) return rota.abort();

                if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: umd });
                if(url.hostname !== "site.test") return rota.abort();

                if(url.pathname === "/rest/v1/rpc/registrar_erro_site"){
                    servidor.rpc.push(pedido.postDataJSON());
                    servidor.cabecalhosRpc.push(await pedido.allHeaders());
                    if(servidor.respostaRpc === "erro") return json({ code: "PGRST202", message: "Função não existe" }, 404);
                    if(servidor.respostaRpc === "sem-rede") return rota.abort();
                    return rota.fulfill({ status: 204 });
                }

                if(url.pathname === "/rest/v1/erros_site"){
                    if(pedido.method() === "DELETE"){
                        servidor.deletes.push(url.search);
                        const ids = (url.searchParams.get("id") || "").replace(/^in\.\(|\)$/g, "").split(",").map(Number);
                        servidor.linhas = servidor.linhas.filter(linha => !ids.includes(linha.id));
                        return rota.fulfill({ status: 204 });
                    }
                    servidor.gets.push(url.search);
                    if(servidor.respostaErros === "sem-tabela") return json({ code: "PGRST205", message: "Tabela não existe" }, 404);
                    if(servidor.respostaErros === "falha") return json({ code: "500", message: "Falhou" }, 500);
                    return json(servidor.linhas);
                }

                if(url.pathname.startsWith("/rest/")) return json([]);

                if(url.pathname.endsWith("supabase-config.js")){
                    return rota.fulfill({ contentType: "text/javascript", body: 'const SUPABASE_URL = "http://site.test"; const SUPABASE_ANON_KEY = "chave-falsa"; const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);' });
                }

                if(servidor.extras[url.pathname]) return rota.fulfill({ contentType: "text/javascript", body: servidor.extras[url.pathname] });
                if(servidor.faltando.has(url.pathname)) return rota.fulfill({ status: 404, body: "" });
                if(servidor.semRede.has(url.pathname)) return rota.abort();

                if(servidor.segurando.has(url.pathname)) await servidor.segurando.get(url.pathname).promessa;

                const local = path.join(raiz, decodeURIComponent(url.pathname));
                if(!fs.existsSync(local)) return rota.fulfill({ status: 404, body: "" });
                return rota.fulfill({ contentType: tipos[path.extname(local)] || "text/plain", body: fs.readFileSync(local) });
            });

            await contexto.addInitScript(({ sessao }) => {
                localStorage.setItem("sb-site-auth-token", JSON.stringify(sessao));
                // o tempo real não faz parte deste teste
                window.WebSocket = class { constructor(){ this.readyState = 0; } close(){} send(){} };
            }, { sessao: SESSAO });

            // o navegador acha que está sem internet até o teste dizer que voltou
            if(opcoes.semInternet){
                await contexto.addInitScript(() => {
                    window.__semInternet = true;
                    Object.defineProperty(Navigator.prototype, "onLine", { configurable: true, get: () => !window.__semInternet });
                });
            }

            if(opcoes.semSessionStorage){
                await contexto.addInitScript(() => {
                    Object.defineProperty(window, "sessionStorage", { configurable: true, get(){ throw new DOMException("bloqueado", "SecurityError"); } });
                });
            }

            // quem já usou o site: sem o banco, o auth-guard.js usa esta cópia em vez de
            // mandar para a página que todos podem ver
            if(opcoes.perfilSalvo){
                await contexto.addInitScript(() => {
                    localStorage.setItem("authPerfil", JSON.stringify({ id: "u1", perfil: { admin: true, acessos: [], filiais: [], ativo: true } }));
                });
            }

            const pagina = await contexto.newPage();
            const esperarRede = acompanharRede(pagina);
            const errosPagina = [];
            const consoleErros = [];
            const dialogos = { aceitar: true, vistos: [] };

            pagina.on("pageerror", e => errosPagina.push(e.message));
            pagina.on("console", m => { if(m.type() === "error") consoleErros.push(m.text()); });
            pagina.on("dialog", d => { dialogos.vistos.push(d.message()); return dialogos.aceitar ? d.accept() : d.dismiss(); });
            let vezesCarregou = 0;
            pagina.on("load", () => { vezesCarregou++; });
            const cargas = () => vezesCarregou;

            // segurando um arquivo, a página ainda não terminou de carregar: o teste segue
            if(opcoes.segurar){
                await pagina.goto(`http://site.test/${arquivo}`, { waitUntil: "commit" });
            }else{
                await pagina.goto(`http://site.test/${arquivo}`);
                await esperarRede();
            }

            return { contexto, pagina, servidor, errosPagina, consoleErros, dialogos, cargas, esperarRede };
        };

        const enviar = (pagina) => pagina.evaluate(() => enviarErrosPendentes());

        // o navegador avisa do erro quando puder: espera ele chegar, sem tempo fixo
        const esperarAnotado = (pagina, texto) =>
            pagina.waitForFunction(
                (procurado) => [...errosPendentes.values()].some(erro => erro.mensagem.includes(procurado)),
                texto
            );

        const comTexto = (servidor, texto) => servidor.rpc.filter(chamada => chamada.p_mensagem.includes(texto));

        await corpo({ confere, abrir, enviar, esperarAnotado, comTexto, captura });

        await navegador.close();

        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exit(falhas ? 1 : 0);

    })().catch(e => { console.error(e); process.exit(1); });
}


module.exports = { abrirErros, TOKEN, LINHAS_ERROS };
