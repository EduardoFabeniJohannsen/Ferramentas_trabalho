// O sw-avisos.js (o service worker dos 🔔 avisos dos serviços do motorista), no vm do Node, sem
// navegador: instala e assume na hora; o aviso que chega vira notificação (o texto da Edge Function, o
// texto solto ou o padrão, nunca nada), com o ícone e a tag do agendamento (troca a de antes: a
// mudança do mesmo serviço fica no lugar do serviço novo); o
// endereço de outro site vira a Minhas entregas; o toque traz a aba aberta da Minhas entregas para a
// frente ou abre uma.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const codigo = fs.readFileSync(path.join(__dirname, "..", "site", "sw-avisos.js"), "utf8");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined && !ok ? "-> " + JSON.stringify(extra) : "");
};

const SITE = "https://site.test/app/";

// o service worker num self de mentira; janelas = os endereços das abas abertas
function carregar(janelas = []){
    const ouvintes = {};
    const feito = { mostradas: [], abertas: [], focadas: [], fechadas: 0, pulou: false, assumiu: false, filtro: null };
    const self = {
        location: new URL(SITE + "sw-avisos.js"),
        addEventListener: (tipo, funcao) => { ouvintes[tipo] = funcao; },
        skipWaiting: () => { feito.pulou = true; },
        registration: { showNotification: async (titulo, opcoes) => { feito.mostradas.push({ titulo, opcoes }); } },
        clients: {
            claim: async () => { feito.assumiu = true; },
            matchAll: async (filtro) => { feito.filtro = filtro; return janelas.map(url => ({ url, focus: async () => { feito.focadas.push(url); } })); },
            openWindow: async (url) => { feito.abertas.push(url); }
        }
    };
    vm.runInNewContext(codigo, { self, URL, console }, { filename: "sw-avisos.js" });
    const disparar = async (tipo, evento = {}) => {
        const esperas = [];
        ouvintes[tipo]({ ...evento, waitUntil: (promessa) => esperas.push(promessa) });
        await Promise.all(esperas);
    };
    return { feito, disparar, ouvintes };
}

// o dado do aviso como o navegador entrega (json() falha no texto que não é JSON)
const dado = (texto) => ({ text: () => texto, json: () => JSON.parse(texto) });

(async () => {

    let sw = carregar();
    confere("ouve só a instalação, a ativação, o aviso e o toque (sem fetch: não passa pelas páginas)",
        JSON.stringify(Object.keys(sw.ouvintes).sort()) === JSON.stringify(["activate", "install", "notificationclick", "push"]), Object.keys(sw.ouvintes));
    await sw.disparar("install");
    await sw.disparar("activate");
    confere("instala e assume na hora", sw.feito.pulou && sw.feito.assumiu);

    // ---------- o aviso ----------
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
    confere("procura também as abas abertas antes do sw-avisos.js", sw.feito.filtro?.type === "window" && sw.feito.filtro?.includeUncontrolled === true, sw.feito.filtro);

    sw = carregar(["https://site.test/app/agenda.html"]);
    await sw.disparar("notificationclick", { notification: notificacao(SITE + "motorista.html") });
    confere("sem ela aberta: abre a Minhas entregas", JSON.stringify(sw.feito.abertas) === JSON.stringify([SITE + "motorista.html"]) && sw.feito.focadas.length === 0, sw.feito);
    sw = carregar();
    await sw.disparar("notificationclick", { notification: notificacao(null) });
    confere("notificação sem endereço: abre a Minhas entregas", JSON.stringify(sw.feito.abertas) === JSON.stringify([SITE + "motorista.html"]), sw.feito);

    console.log(falhas ? `\n${falhas} FALHA(S)` : "\nTudo certo");
    process.exit(falhas ? 1 : 0);

})().catch(erro => {
    console.error(erro);
    process.exit(1);
});
