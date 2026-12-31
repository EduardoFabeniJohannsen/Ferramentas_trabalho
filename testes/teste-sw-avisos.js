// O sw-avisos.js (o service worker da Minhas entregas: a cópia para abrir sem internet, pelo
// sw-copia.js, e os 🔔 avisos dos serviços do motorista), no vm do Node, sem navegador, com a cópia
// (caches) e a rede (fetch, os arquivos de verdade da pasta site) de mentira. A cópia: ao instalar,
// guarda a motorista.html e os arquivos dela (scripts, CSS, ícone, fonte e o leitor de PDF da NF, os
// mesmos do leitor-pdf.js) numa cópia só dela, com a versão, e assume a página; ao ativar, a cópia
// antiga dela sai e a da agenda (sw.js) fica; com internet, os arquivos vão direto; sem internet, a
// página e os arquivos saem da cópia; os próprios service workers, o POST e outro site, nunca. O aviso
// que chega vira notificação (o texto da Edge Function, o texto solto ou o padrão, nunca nada), com o
// ícone e a tag do agendamento (troca a de antes: a mudança do mesmo serviço fica no lugar do serviço
// novo); o endereço de outro site vira a Minhas entregas; o toque traz a aba aberta da Minhas entregas
// para a frente (e conta para ela qual aviso foi tocado) ou abre uma. O sw-admin.js (os avisos do
// Admin, o 📱 Aparelho novo aguardando), com a mesma notificação e o mesmo toque (sw-notificacoes.js):
// só ouve a instalação (assume na hora), o aviso e o toque, sem cópia; o padrão e o toque vão para o
// 📱 Aparelhos do Admin (a aba aberta lê a lista de novo pela mensagem).
// Liga a: sw-avisos.js, sw-notificacoes.js, sw-admin.js, sw-copia.js.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const pasta = path.join(__dirname, "..", "site");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined && !ok ? "-> " + JSON.stringify(extra) : "");
};

const SITE = "https://site.test/app/";

// a resposta como o fetch devolve (só o que o sw-copia.js usa)
const resposta = (url, corpo, status = 200) => ({
    ok: status === 200, status, url, redirected: false, type: "basic",
    text: async () => String(corpo), json: async () => JSON.parse(String(corpo)), clone(){ return this; }
});

// o service worker num self de mentira; janelas = os endereços das abas abertas; rede.fora = sem
// internet (o fetch falha e o navegador diz offline); guardado = as cópias (nome -> endereço -> resposta);
// arquivo e escopo: o service worker (o da Minhas entregas ou o do Admin)
function carregar(janelas = [], guardado = new Map(), arquivo = "sw-avisos.js", escopo = "motorista.html"){
    const ouvintes = {};
    const rede = { fora: false, pedidos: [] };
    const feito = { mostradas: [], abertas: [], focadas: [], mensagens: [], fechadas: 0, pulou: false, assumiu: false, filtro: null };
    const self = {
        location: new URL(SITE + arquivo),
        navigator: { get onLine(){ return !rede.fora; } },
        addEventListener: (tipo, funcao) => { ouvintes[tipo] = funcao; },
        skipWaiting: () => { feito.pulou = true; },
        registration: { scope: SITE + escopo, showNotification: async (titulo, opcoes) => { feito.mostradas.push({ titulo, opcoes }); } },
        clients: {
            claim: async () => { feito.assumiu = true; },
            matchAll: async (filtro) => {
                feito.filtro = filtro;
                return janelas.map(url => ({ url, focus: async () => { feito.focadas.push(url); }, postMessage: (dado) => { feito.mensagens.push([url, dado]); } }));
            },
            openWindow: async (url) => { feito.abertas.push(url); }
        }
    };
    const caches = {
        open: async (nome) => {
            if(!guardado.has(nome)) guardado.set(nome, new Map());
            const mapa = guardado.get(nome);
            return {
                put: async (chave, valor) => { mapa.set(String(chave), valor); },
                match: async (chave) => mapa.get(String(chave?.url || chave)),
                keys: async () => [...mapa.keys()].map(url => ({ url }))
            };
        },
        keys: async () => [...guardado.keys()],
        delete: async (nome) => guardado.delete(nome)
    };
    // os arquivos de verdade da pasta site
    const fetch = async (pedido) => {
        const url = String(pedido?.url || pedido);
        rede.pedidos.push(url);
        if(rede.fora) throw new TypeError("Failed to fetch");
        const arquivo = path.join(pasta, decodeURIComponent(new URL(url).pathname).replace("/app/", ""));
        return fs.existsSync(arquivo) ? resposta(url, fs.readFileSync(arquivo)) : resposta(url, "", 404);
    };
    class Response { constructor(corpo){ this.corpo = corpo; } async json(){ return JSON.parse(this.corpo); } async text(){ return this.corpo; } }
    const contexto = vm.createContext({ self, URL, console, setTimeout, caches, fetch, Response });
    contexto.importScripts = (...nomes) => nomes.forEach(nome => vm.runInContext(fs.readFileSync(path.join(pasta, nome), "utf8"), contexto, { filename: nome }));
    vm.runInContext(fs.readFileSync(path.join(pasta, arquivo), "utf8"), contexto, { filename: arquivo });
    // devolve a promessa do respondWith (undefined: o pedido vai direto, sem passar por aqui)
    const disparar = async (tipo, evento = {}) => {
        const esperas = [];
        let respondeu;
        ouvintes[tipo]({ ...evento, waitUntil: (promessa) => esperas.push(promessa), respondWith: (promessa) => { respondeu = promessa; } });
        await Promise.all(esperas);
        return respondeu;
    };
    return { feito, disparar, ouvintes, rede, guardado, contexto };
}

// o dado do aviso como o navegador entrega (json() falha no texto que não é JSON)
const dado = (texto) => ({ text: () => texto, json: () => JSON.parse(texto) });

// o pedido de uma página (navigate) ou de um arquivo
const pedido = (caminho, extra = {}) => ({ request: { url: new URL(caminho, SITE).href, method: "GET", mode: "no-cors", ...extra } });

(async () => {

    // ---------- a cópia (sem internet) ----------
    const guardado = new Map([["motorista-offline-v0", new Map()], ["site-offline-v1", new Map()]]);
    let sw = carregar([], guardado);
    confere("ouve a instalação, a ativação, os pedidos (a cópia), o aviso e o toque",
        JSON.stringify(Object.keys(sw.ouvintes).sort()) === JSON.stringify(["activate", "fetch", "install", "notificationclick", "push"]), Object.keys(sw.ouvintes));
    await sw.disparar("install");
    const copia = guardado.get("motorista-offline-v1") || new Map();
    const naCopia = [...copia.keys()].map(url => url.replace(SITE, ""));
    const esperados = ["motorista.html", "js/helpers.js", "js/motorista/motorista-copia.js", "js/motorista/motorista-init.js", "js/vendor/supabase-2.45.0.js", "css/motorista.css",
        "icon.png", "icon-192.png", "fonts/inter-latin-wght-normal.woff2", "js/vendor/pdf-3.11.174.min.js", "js/vendor/pdf.worker-3.11.174.min.js"];
    confere("ao instalar, guarda a motorista.html e os arquivos dela (scripts, CSS, ícones, fonte e o leitor de PDF da NF) e assume na hora",
        esperados.every(caminho => naCopia.includes(caminho)) && sw.feito.pulou, esperados.filter(caminho => !naCopia.includes(caminho)));
    const scripts = [...fs.readFileSync(path.join(pasta, "motorista.html"), "utf8").matchAll(/<script src="([^"]+)"/g)].map(achou => achou[1]);
    confere("todos os scripts da página entram na cópia", scripts.length > 40 && scripts.every(caminho => naCopia.includes(caminho)), scripts.filter(caminho => !naCopia.includes(caminho)));
    const versao = (fs.readFileSync(path.join(pasta, "js", "helpers.js"), "utf8").match(/VERSAO_SISTEMA = "([^"]+)"/) || [])[1];
    const versoes = JSON.parse(copia.get(SITE + "__versoes-da-copia.json")?.corpo || "{}");
    confere("a cópia diz de que versão é (renova sozinha quando o site muda)", versoes[SITE + "motorista.html"] === versao, versoes);
    const leitor = fs.readFileSync(path.join(pasta, "js", "leitor-pdf.js"), "utf8");
    const doLeitor = [...leitor.matchAll(/const LEITOR_PDF(?:_TRABALHO)? = "([^"]+)"/g)].map(achou => achou[1]);
    const extras = vm.runInContext("EXTRAS_OFFLINE", sw.contexto);
    confere("os extras incluem os dois arquivos do leitor de PDF do leitor-pdf.js, e todos existem",
        doLeitor.length === 2 && doLeitor.every(caminho => extras.includes(caminho)) && extras.every(caminho => fs.existsSync(path.join(pasta, caminho))), { doLeitor, extras });

    await sw.disparar("activate");
    confere("ao ativar: a cópia antiga dela sai, a da agenda fica, e assume as abas", !guardado.has("motorista-offline-v0") && guardado.has("site-offline-v1") && sw.feito.assumiu, [...guardado.keys()]);

    confere("com internet, o arquivo vai direto (não passa pelo service worker)", (await sw.disparar("fetch", pedido("js/helpers.js"))) === undefined);
    sw.rede.fora = true;
    const pagina = await sw.disparar("fetch", pedido("motorista.html?ver=1", { mode: "navigate" }));
    confere("sem internet, a página sai da cópia (sem o ?)", !!pagina && (await (await pagina).text()).includes("avisoSemInternet"));
    const arquivo = await sw.disparar("fetch", pedido("js/motorista/motorista-copia.js"));
    confere("sem internet, os arquivos dela também", !!arquivo && (await (await arquivo).text()).includes("lerComCopiaMotorista"));
    const diretos = await Promise.all([
        sw.disparar("fetch", pedido("sw-avisos.js")),
        sw.disparar("fetch", pedido("sw-copia.js")),
        sw.disparar("fetch", pedido("sw.js")),
        sw.disparar("fetch", pedido("js/helpers.js", { method: "POST" })),
        sw.disparar("fetch", { request: { url: "https://banco.test/rest/v1/rpc/x", method: "GET", mode: "cors" } })
    ]);
    confere("os service workers, o POST e outro site (o banco) nunca passam pela cópia", diretos.every(veio => veio === undefined), diretos.map(veio => veio === undefined));

    // ---------- o aviso ----------
    sw = carregar();
    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "🚛 Serviço novo: Entrega", corpo: "Hoje às 08:00\nDelta · WAD16010", tag: "servico-9", url: "motorista.html" })) });
    let mostrada = sw.feito.mostradas.pop();
    confere("o aviso da função vira a notificação, com o ícone, a tag do agendamento e a Minhas entregas",
        mostrada.titulo === "🚛 Serviço novo: Entrega" && mostrada.opcoes.body === "Hoje às 08:00\nDelta · WAD16010" && mostrada.opcoes.icon === "icon-192.png" &&
        mostrada.opcoes.tag === "servico-9" && mostrada.opcoes.renotify === true && mostrada.opcoes.data.url === SITE + "motorista.html", mostrada);

    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "🔄 Serviço mudou: Entrega", corpo: "🕒 Hoje: 08:00 → 13:00\nDelta · WAD16010", tag: "servico-9", url: "motorista.html" })) });
    mostrada = sw.feito.mostradas.pop();
    confere("a mudança do mesmo serviço vem com a mesma tag (fica no lugar da notificação de antes e toca de novo)",
        mostrada.titulo === "🔄 Serviço mudou: Entrega" && mostrada.opcoes.body === "🕒 Hoje: 08:00 → 13:00\nDelta · WAD16010" &&
        mostrada.opcoes.tag === "servico-9" && mostrada.opcoes.renotify === true, mostrada);

    await sw.disparar("push", { data: dado("Serviço novo para amanhã") });
    mostrada = sw.feito.mostradas.pop();
    confere("texto solto (não JSON): o título padrão com o texto", mostrada.titulo === "🚛 Aviso de serviço" && mostrada.opcoes.body === "Serviço novo para amanhã", mostrada);

    await sw.disparar("push", {});
    mostrada = sw.feito.mostradas.pop();
    confere("aviso sem nada: mostra o padrão (nunca fica sem notificação), sem tag",
        mostrada.titulo === "🚛 Aviso de serviço" && mostrada.opcoes.body === "Abra a Minhas entregas para ver." && mostrada.opcoes.tag === undefined &&
        mostrada.opcoes.renotify === false && mostrada.opcoes.data.url === SITE + "motorista.html", mostrada);

    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "x", url: "https://outro.test/golpe" })) });
    confere("endereço de outro site: vira a Minhas entregas", sw.feito.mostradas.pop().opcoes.data.url === SITE + "motorista.html");
    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "x", url: "motorista.html?ver=3" })) });
    confere("endereço do site: fica, ao lado do sw-avisos.js", sw.feito.mostradas.pop().opcoes.data.url === SITE + "motorista.html?ver=3");
    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "x", url: "http://[" })) });
    confere("endereço quebrado: vira a Minhas entregas", sw.feito.mostradas.pop().opcoes.data.url === SITE + "motorista.html");

    // ---------- o toque ----------
    const notificacao = (url) => ({ data: url ? { url } : null, close(){ this.fechada = true; } });
    sw = carregar(["https://site.test/app/agenda.html", "https://site.test/app/motorista.html#topo"]);
    let tocada = notificacao(SITE + "motorista.html");
    await sw.disparar("notificationclick", { notification: tocada });
    confere("com a Minhas entregas aberta: fecha a notificação e traz a aba para a frente, sem abrir outra",
        tocada.fechada && JSON.stringify(sw.feito.focadas) === JSON.stringify(["https://site.test/app/motorista.html#topo"]) && sw.feito.abertas.length === 0, sw.feito);
    confere("e conta só para ela qual aviso foi tocado",
        JSON.stringify(sw.feito.mensagens) === JSON.stringify([["https://site.test/app/motorista.html#topo", { aviso: SITE + "motorista.html" }]]), sw.feito.mensagens);
    confere("procura também as abas abertas antes do sw-avisos.js", sw.feito.filtro?.type === "window" && sw.feito.filtro?.includeUncontrolled === true, sw.feito.filtro);

    sw = carregar(["https://site.test/app/agenda.html"]);
    await sw.disparar("notificationclick", { notification: notificacao(SITE + "motorista.html") });
    confere("sem ela aberta: abre a Minhas entregas", JSON.stringify(sw.feito.abertas) === JSON.stringify([SITE + "motorista.html"]) && sw.feito.focadas.length === 0, sw.feito);
    sw = carregar();
    await sw.disparar("notificationclick", { notification: notificacao(null) });
    confere("notificação sem endereço: abre a Minhas entregas", JSON.stringify(sw.feito.abertas) === JSON.stringify([SITE + "motorista.html"]), sw.feito);

    // ---------- o sw-admin.js (os avisos do Admin) ----------
    const ADMIN = SITE + "admin.html#aparelhos";
    const doAdmin = (janelas = []) => carregar(janelas, new Map(), "sw-admin.js", "admin.html");
    sw = doAdmin();
    confere("o do Admin só ouve a instalação, o aviso e o toque (sem cópia: o Admin precisa da internet)",
        JSON.stringify(Object.keys(sw.ouvintes).sort()) === JSON.stringify(["install", "notificationclick", "push"]), Object.keys(sw.ouvintes));
    await sw.disparar("install");
    confere("a versão nova do service worker do Admin assume na hora", sw.feito.pulou);
    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "📱 Aparelho novo aguardando liberação", corpo: "ana@exemplo.com\nCelular · Android · Chrome", tag: "aparelhos-aguardando", url: "admin.html#aparelhos" })) });
    mostrada = sw.feito.mostradas.pop();
    confere("o aviso de aparelho novo vira a notificação, com a tag única (o novo fica no lugar do de antes) e o 📱 Aparelhos",
        mostrada.titulo === "📱 Aparelho novo aguardando liberação" && mostrada.opcoes.body === "ana@exemplo.com\nCelular · Android · Chrome" &&
        mostrada.opcoes.tag === "aparelhos-aguardando" && mostrada.opcoes.renotify === true && mostrada.opcoes.data.url === ADMIN, mostrada);
    await sw.disparar("push", {});
    mostrada = sw.feito.mostradas.pop();
    confere("aviso sem nada: o padrão do Admin (nunca fica sem notificação)",
        mostrada.titulo === "📱 Aviso do Admin" && mostrada.opcoes.body === "Abra o 📱 Aparelhos do Admin para ver." && mostrada.opcoes.data.url === ADMIN, mostrada);
    await sw.disparar("push", { data: dado(JSON.stringify({ titulo: "x", url: "https://outro.test/golpe" })) });
    confere("endereço de outro site: vira o 📱 Aparelhos", sw.feito.mostradas.pop().opcoes.data.url === ADMIN);

    sw = doAdmin(["https://site.test/app/agenda.html", "https://site.test/app/admin.html"]);
    await sw.disparar("notificationclick", { notification: notificacao(ADMIN) });
    confere("com o Admin aberto: traz para a frente e conta o aviso (a aba abre o 📱 Aparelhos e lê de novo), sem abrir outro",
        JSON.stringify(sw.feito.focadas) === JSON.stringify(["https://site.test/app/admin.html"]) && sw.feito.abertas.length === 0 &&
        JSON.stringify(sw.feito.mensagens) === JSON.stringify([["https://site.test/app/admin.html", { aviso: ADMIN }]]), sw.feito);
    sw = doAdmin(["https://site.test/app/agenda.html"]);
    await sw.disparar("notificationclick", { notification: notificacao(null) });
    confere("sem o Admin aberto: abre o Admin no 📱 Aparelhos", JSON.stringify(sw.feito.abertas) === JSON.stringify([ADMIN]) && sw.feito.mensagens.length === 0, sw.feito);

    console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo certo");
    process.exit(falhas ? 1 : 0);

})().catch(erro => {
    console.error(erro);
    process.exit(1);
});
