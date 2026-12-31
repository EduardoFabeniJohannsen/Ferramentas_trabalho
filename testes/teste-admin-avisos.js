// Admin: o 🔔 aviso de aparelho novo, a linha em cima do 📱 Aparelhos (admin-avisos.js). Sem a
// permissão: a frase e o Ligar (o navegador só pergunta no clique) e, ligado, o navegador inscrito no
// sw-admin.js (só para a admin.html, com a chave pública) e guardado no banco pela
// ligar_avisos_admin; a linha diz que está ligado e tem o Desligar (sai da inscrição e apaga pela
// desligar_avisos_admin). Já ligado: ao abrir, guarda de novo sem perguntar; a inscrição de outra
// chave, ou só o sw.js da agenda, não conta. Bloqueado: como liberar e o Tentar de novo. iPhone fora
// da Tela de Início: a frase, sem botão. Sem o SQL e o banco que recusa: o aviso de cada um, e nada
// quebra. O toque na notificação com o Admin aberto (a mensagem do sw-notificacoes.js) e o endereço
// admin.html#aparelhos abrem o 📱 Aparelhos; o Sair tira a inscrição do sw-admin.js e deixa a do
// sw.js. Banco e navegador de mentira (apoio-paginas.js): nada aqui toca o Supabase de produção.
// Liga a: admin-avisos.js, avisos-push.js, admin-abas.js, dados-no-aparelho.js.
const path = require("path");
const { confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

const captura = (nome) => path.join(__dirname, "capturas", nome);

const PERFIS = [{ id: "ana", email: "ana@exemplo.com", acessos: [], filiais: [], ativo: true }];

const DISPOSITIVOS = [{
    id: 1, usuario: "ana", chave_hash: "eee555" + "0".repeat(58), situacao: "pendente", nome: null, aparelho: "Celular · iPhone · Safari",
    cidade: "Joinville/Santa Catarina", ip: null, criado_em: "2026-12-31T10:00:00Z", ultimo_acesso: "2026-12-31T11:00:00Z"
}];

// o navegador de mentira, escolhido antes de abrir (sessionStorage, vale também depois do Sair):
// __avisoPermissao (a de agora: "default", "granted" ou "denied"), __avisoResposta (o que o
// navegador responde ao perguntar), __avisoRegistrado ("admin": o sw-admin.js já registrado; "raiz":
// só o sw.js da agenda, com uma inscrição dele), __avisoInscrito ("1": inscrito no sw-admin.js),
// __avisoChave ("velha": a inscrição é de outra chave) e __avisoIphone ("1": Safari do iPhone fora da
// Tela de Início). Conta as perguntas (__pedidos), as inscrições (__inscricoesPush), os registros
// (__registros) e as saídas do sw-admin.js e do sw.js (__avisoSaidas e __avisoSaidasRaiz, no
// sessionStorage)
const navegadorFalso = () => {
    const ler = (nome, padrao = "") => sessionStorage.getItem(nome) ?? padrao;
    const contar = (nome) => sessionStorage.setItem(nome, String(Number(ler(nome, "0")) + 1));
    window.__pedidos = 0;
    window.__inscricoesPush = [];
    window.__registros = [];
    Object.defineProperty(window, "isSecureContext", { configurable: true, get: () => true });
    if(ler("__avisoIphone")){
        Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1" });
        Object.defineProperty(navigator, "standalone", { configurable: true, get: () => false });
        delete window.PushManager;
        delete window.Notification;
        return;
    }
    let permissao = ler("__avisoPermissao", "default");
    window.Notification = class {
        static get permission(){ return permissao; }
        static async requestPermission(){
            window.__pedidos++;
            permissao = ler("__avisoResposta", "granted");
            return permissao;
        }
    };
    window.PushManager = window.PushManager || function(){};
    const inscricao = {
        endpoint: "https://fcm.googleapis.com/fcm/send/admin-1",
        get options(){
            return { applicationServerKey: ler("__avisoChave") === "velha" ? new Uint8Array(65).fill(4, 0, 1).buffer : bytesDaChaveAvisos(CHAVE_PUBLICA_AVISOS).buffer };
        },
        unsubscribe: async () => { contar("__avisoSaidas"); sessionStorage.setItem("__avisoInscrito", ""); return true; },
        toJSON(){ return { endpoint: this.endpoint, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }; }
    };
    const registroAdmin = {
        scope: location.origin + "/admin.html", active: {}, installing: null, waiting: null,
        pushManager: {
            getSubscription: async () => ler("__avisoInscrito") === "1" ? inscricao : null,
            subscribe: async (opcoes) => {
                window.__inscricoesPush.push({ visivel: opcoes.userVisibleOnly, bytes: opcoes.applicationServerKey.length, primeiro: opcoes.applicationServerKey[0] });
                sessionStorage.setItem("__avisoInscrito", "1");
                sessionStorage.removeItem("__avisoChave");
                return inscricao;
            }
        }
    };
    const registroRaiz = {
        scope: location.origin + "/", active: {},
        pushManager: { getSubscription: async () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/raiz", unsubscribe: async () => { contar("__avisoSaidasRaiz"); return true; } }) }
    };
    const trabalhadores = new EventTarget();
    trabalhadores.register = async (script, opcoes) => {
        window.__registros.push([script, opcoes?.scope]);
        sessionStorage.setItem("__avisoRegistrado", "admin");
        return registroAdmin;
    };
    trabalhadores.getRegistration = async () => ({ admin: registroAdmin, raiz: registroRaiz })[ler("__avisoRegistrado")];
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: trabalhadores });
};

const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();
    const { contexto } = await novoContexto({ admin: true, tabelas: { perfis: PERFIS, dispositivos: DISPOSITIVOS, trava_dispositivos: { ligada: true } } });
    await contexto.addInitScript(navegadorFalso);
    const { pagina, erros } = await abrir(contexto, "admin.html");

    const linha = () => pagina.evaluate(() => {
        const caixa = document.getElementById("avisosAdmin");
        const botao = caixa.querySelector("button");
        return {
            visivel: !caixa.hidden, situacao: caixa.dataset.situacao, texto: caixa.innerText, botao: botao?.textContent || "",
            pedidos: window.__pedidos, inscricoes: window.__inscricoesPush, registros: window.__registros,
            saidas: Number(sessionStorage.getItem("__avisoSaidas") || 0),
            ligados: (window.__rpcs || []).filter(([nome]) => nome === "ligar_avisos_admin").map(([, args]) => args),
            desligados: (window.__rpcs || []).filter(([nome]) => nome === "desligar_avisos_admin").map(([, args]) => args)
        };
    });
    const desenhada = () => esperar(pagina, () => document.getElementById("avisosAdmin").dataset.situacao !== undefined);
    const reabrir = async (escolha, endereco = "admin.html") => {
        await pagina.evaluate((valores) => {
            ["__avisoPermissao", "__avisoResposta", "__avisoRegistrado", "__avisoInscrito", "__avisoChave", "__avisoIphone", "__avisoSaidas", "__avisoSaidasRaiz"]
                .forEach(nome => sessionStorage.removeItem(nome));
            Object.entries(valores).forEach(([nome, valor]) => sessionStorage.setItem(nome, valor));
        }, escolha);
        await pagina.goto(`http://site.test/${endereco}`);
        await desenhada();
    };
    // o banco responde à função dos avisos com { data, error } (sem o SQL, banco que recusa)
    const bancoResponde = (resposta) => pagina.evaluate((r) => {
        const original = supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => {
            if(!/_avisos_admin$/.test(nome)) return original(nome, args);
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            return r;
        };
    }, resposta);
    const clicar = async (aviso) => {
        await pagina.click("#avisosAdmin button");
        return esperar(pagina, (texto) => document.getElementById("toast").innerText.includes(texto), aviso);
    };
    const ESPERADA = { p_endpoint: "https://fcm.googleapis.com/fcm/send/admin-1", p_p256dh: "B".repeat(87), p_auth: "a".repeat(22) };

    // ---------- sem a permissão ainda ----------
    await desenhada();
    await pagina.click("#abasAdmin button[data-arg=aparelhos]");
    let estado = await linha();
    confere("sem a permissão: a frase e o Ligar, sem perguntar, registrar nem guardar sozinho",
        estado.visivel && estado.situacao === "ligar" && estado.texto.includes("Ligue o aviso de aparelho novo") && estado.botao === "Ligar" &&
        estado.pedidos === 0 && estado.registros.length === 0 && estado.ligados.length === 0, estado);
    await pagina.screenshot({ path: captura("admin-avisos-ligar.png"), clip: { x: 0, y: 0, width: 1300, height: 420 } });

    confere("Ligar: o navegador pergunta, inscreve e guarda; avisa", await clicar("🔔 Aviso ligado"));
    estado = await linha();
    confere("registra o sw-admin.js só para a admin.html e inscreve com a chave pública (65 bytes, a 1ª 4), visível",
        JSON.stringify(estado.registros) === JSON.stringify([["sw-admin.js", "admin.html"]]) && estado.pedidos === 1 &&
        JSON.stringify(estado.inscricoes) === JSON.stringify([{ visivel: true, bytes: 65, primeiro: 4 }]), estado);
    confere("guarda no banco o endereço e as chaves da inscrição", JSON.stringify(estado.ligados) === JSON.stringify([ESPERADA]), estado.ligados);
    confere("ligado: a linha diz e tem o Desligar", estado.situacao === "ligado" && estado.texto.includes("Este navegador avisa") && estado.botao === "🔕 Desligar", estado);
    await pagina.screenshot({ path: captura("admin-avisos-ligado.png"), clip: { x: 0, y: 0, width: 1300, height: 420 } });

    // ---------- já ligado, ao abrir ----------
    await reabrir({ __avisoPermissao: "granted", __avisoRegistrado: "admin", __avisoInscrito: "1" });
    estado = await linha();
    confere("já ligado: ao abrir, guarda de novo sem perguntar nem registrar", estado.situacao === "ligado" && estado.pedidos === 0 &&
        estado.registros.length === 0 && JSON.stringify(estado.ligados) === JSON.stringify([ESPERADA]), estado);

    confere("Desligar: sai da inscrição, apaga do banco e avisa", await clicar("🔕 Aviso desligado"));
    estado = await linha();
    confere("o navegador saiu e o banco apagou aquele endereço; volta o Ligar",
        estado.saidas === 1 && JSON.stringify(estado.desligados) === JSON.stringify([{ p_endpoint: ESPERADA.p_endpoint }]) && estado.situacao === "ligar" && estado.botao === "Ligar", estado);

    await reabrir({ __avisoPermissao: "granted", __avisoRegistrado: "admin", __avisoInscrito: "1", __avisoChave: "velha" });
    estado = await linha();
    confere("inscrição de outra chave: não guarda (não recebe mais); mostra o Ligar", estado.situacao === "ligar" && estado.ligados.length === 0, estado);
    await clicar("🔔 Aviso ligado");
    estado = await linha();
    confere("o Ligar sai da velha e inscreve de novo", estado.saidas === 1 && estado.inscricoes.length === 1 && estado.ligados.length === 1, estado);

    await reabrir({ __avisoPermissao: "granted", __avisoRegistrado: "raiz" });
    estado = await linha();
    confere("só o sw.js da agenda: não conta como ligado (o aviso é do sw-admin.js)", estado.situacao === "ligar" && estado.ligados.length === 0, estado);

    // ---------- bloqueado, iPhone, sem o SQL ----------
    await reabrir({ __avisoPermissao: "denied" });
    estado = await linha();
    confere("bloqueado: diz como liberar e tem o Tentar de novo", estado.situacao === "bloqueado" && estado.texto.includes("bloqueadas") && estado.botao === "🔄 Tentar de novo", estado);
    await reabrir({ __avisoResposta: "denied" });
    await pagina.click("#avisosAdmin button");
    confere("negou ao perguntar: fica bloqueado, sem inscrever", await esperar(pagina, () => document.getElementById("avisosAdmin").dataset.situacao === "bloqueado") &&
        (await linha()).inscricoes.length === 0);

    await reabrir({ __avisoIphone: "1" });
    estado = await linha();
    confere("iPhone fora da Tela de Início: a frase, sem botão", estado.situacao === "iphone" && estado.texto.includes("Tela de Início") && !estado.botao, estado);

    await reabrir({});
    await bancoResponde({ data: null, error: { code: "PGRST202", message: "Could not find the function public.ligar_avisos_admin" } });
    confere("sem o SQL: avisa que ainda não está pronto", await clicar("ainda não está pronto no banco"));
    estado = await linha();
    confere("e a linha volta ao Ligar", estado.situacao === "ligar", estado);
    await bancoResponde({ data: null, error: { code: "42501", message: "Só o admin recebe o aviso de aparelho novo" } });
    confere("o banco recusou: diz que é só do admin", await clicar("só o login de admin recebe"));

    // ---------- o toque na notificação e o endereço com a aba ----------
    await reabrir({});
    await pagina.click("#abasAdmin button[data-arg=usuarios]");
    const leiturasAparelhos = () => pagina.evaluate(() => (window.__chamadas || []).filter(([tabela, nome]) => tabela === "dispositivos" && nome === "select").length);
    const antes = await leiturasAparelhos();
    await pagina.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { aviso: location.origin + "/admin.html#aparelhos" } })));
    confere("toque com o Admin aberto: abre o 📱 Aparelhos e lê a lista de novo",
        await esperar(pagina, (leiturasDeAntes) => !document.getElementById("secaoAparelhos").hidden &&
            (window.__chamadas || []).filter(([tabela, nome]) => tabela === "dispositivos" && nome === "select").length > leiturasDeAntes, antes));
    await pagina.click("#abasAdmin button[data-arg=usuarios]");
    await pagina.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { aviso: location.origin + "/admin.html#nada" } })));
    await pagina.waitForTimeout(150);
    confere("mensagem com um # que não é aba: fica onde está", await pagina.evaluate(() => document.getElementById("secaoAparelhos").hidden));

    // a janela nova que o toque abre (o ? faz outra página: da admin.html para a admin.html#aparelhos, o
    // navegador só trocaria o #, sem abrir de novo)
    await reabrir({}, "admin.html?aviso=1#aparelhos");
    confere("o endereço admin.html#aparelhos abre o 📱 Aparelhos e o # sai do endereço (o resto fica)",
        await pagina.evaluate(() => !document.getElementById("secaoAparelhos").hidden && location.hash === "" && location.search === "?aviso=1" && localStorage.getItem("adminAba") === "aparelhos"));

    // ---------- o Sair ----------
    await reabrir({ __avisoRegistrado: "raiz" });
    await pagina.evaluate(() => tirarAvisosAdminAoSair());
    confere("o Sair não mexe na inscrição do sw.js da agenda", await pagina.evaluate(() => !sessionStorage.getItem("__avisoSaidasRaiz")));
    confere("sem erros na página", erros.length === 0, erros);
    await reabrir({ __avisoPermissao: "granted", __avisoRegistrado: "admin", __avisoInscrito: "1" });
    await Promise.all([pagina.waitForURL("**/login.html", { timeout: 10000 }).catch(() => {}), pagina.evaluate(() => { fazerLogout(); })]);
    confere("o Sair tira deste navegador a inscrição do aviso do admin", pagina.url().endsWith("/login.html") &&
        await pagina.evaluate(() => sessionStorage.getItem("__avisoSaidas") === "1" && !sessionStorage.getItem("__avisoInscrito")), pagina.url());

    await navegador.close();
    terminar();

})().catch(erro => {
    console.error(erro);
    process.exit(1);
});
