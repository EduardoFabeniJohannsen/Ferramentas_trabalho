// Minhas entregas: o 🔔 Ligar os avisos de serviço novo, o aviso curto em cima da lista. Sem a
// permissão: a frase e o Ligar numa linha (o celular só pergunta no toque) e, ligado, o celular
// inscrito no sw-avisos.js (só para a
// motorista.html, com a chave pública) e guardado no banco pela ligar_avisos_motorista; o aviso some.
// Já ligado: ao abrir, guarda de novo sem perguntar (e inscreve, se o celular perdeu a inscrição ou
// ela é de outra chave).
// Bloqueado: o Tentar de novo e o Como liberar › (os passos do iPhone e do Android). iPhone fora da
// Tela de Início: a frase e o Como pôr › (os passos fechados). Sem o SQL,
// login sem motorista, banco que recusa e sem internet: o aviso de cada um, e nada quebra. O admin e o
// login sem motorista não veem. Banco e celular de mentira: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 3, data: dia(0), horario: "07:30", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", destino_nome: "Obra Delta" }
    ]
};

// o celular de mentira, escolhido antes de abrir (sessionStorage): __avisoPermissao (a de agora:
// "default", "granted" ou "denied"), __avisoResposta (o que o celular responde ao perguntar),
// __avisoInscrito ("1": já inscrito), __avisoInstalando ("1": o sw-avisos.js ainda instalando),
// __avisoChave (a chave da inscrição de antes: "velha", "mesma" ou nada, o navegador que não diz),
// __avisoFalhaInscrever ("1"), __avisoDemora (ms até responder ao perguntar) e __avisoIphone ("1":
// Safari do iPhone fora da Tela de Início, sem avisos; "tela": aberto pela Tela de Início de um iOS
// sem avisos). Conta as perguntas (__pedidos), as inscrições (__inscricoesPush), as saídas
// (__saidas) e os registros (__registros)
const celularFalso = () => {
    const ler = (nome, padrao) => sessionStorage.getItem(nome) ?? padrao;
    window.__pedidos = 0;
    window.__inscricoesPush = [];
    window.__saidas = 0;
    window.__registros = [];
    Object.defineProperty(window, "isSecureContext", { configurable: true, get: () => true });
    if(ler("__avisoIphone", "")){
        Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1" });
        Object.defineProperty(navigator, "standalone", { configurable: true, get: () => ler("__avisoIphone", "") === "tela" });
        delete window.PushManager;
        delete window.Notification;
        return;
    }
    let permissao = ler("__avisoPermissao", "default");
    window.Notification = class {
        static get permission(){ return permissao; }
        static async requestPermission(){
            window.__pedidos++;
            await new Promise(pronto => setTimeout(pronto, Number(ler("__avisoDemora", "0"))));
            permissao = ler("__avisoResposta", "granted");
            return permissao;
        }
    };
    window.PushManager = window.PushManager || function(){};
    let inscrito = ler("__avisoInscrito", "") === "1";
    let chave = ler("__avisoChave", "");
    const inscricao = {
        endpoint: "https://fcm.googleapis.com/fcm/send/celular-1",
        get options(){
            if(chave === "velha") return { applicationServerKey: new Uint8Array(65).fill(4, 0, 1).buffer };
            return { applicationServerKey: chave === "mesma" ? bytesDaChaveAvisos(CHAVE_PUBLICA_AVISOS).buffer : null };
        },
        unsubscribe: async () => { window.__saidas++; inscrito = false; return true; },
        toJSON(){ return { endpoint: this.endpoint, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }; }
    };
    const pushManager = {
        getSubscription: async () => inscrito ? inscricao : null,
        subscribe: async (opcoes) => {
            window.__inscricoesPush.push({ visivel: opcoes.userVisibleOnly, bytes: opcoes.applicationServerKey.length, primeiro: opcoes.applicationServerKey[0] });
            if(ler("__avisoFalhaInscrever", "") === "1") throw new DOMException("sem serviço de notificações", "AbortError");
            inscrito = true;
            chave = "mesma";
            return inscricao;
        }
    };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: {
        register: async (script, opcoes) => {
            window.__registros.push([script, opcoes?.scope]);
            if(ler("__avisoInstalando", "") !== "1") return { active: {}, installing: null, waiting: null, pushManager };
            const trabalhador = new EventTarget();
            trabalhador.state = "installing";
            setTimeout(() => { trabalhador.state = "activated"; trabalhador.dispatchEvent(new Event("statechange")); }, 30);
            return { active: null, installing: trabalhador, waiting: null, pushManager };
        }
    } });
};

const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { fotos_entregas: [], "rpc:entregas_motorista": entregasMotorista, "rpc:ligar_avisos_motorista": true }, async ({ pagina, confere }) => {

    const aviso = () => pagina.evaluate(() => {
        const caixa = document.getElementById("avisoServicos");
        const botao = caixa.querySelector(".btn-ligar-avisos");
        const frase = caixa.querySelector(".linha-aviso-motorista p")?.getBoundingClientRect();
        const lado = botao?.getBoundingClientRect();
        return {
            visivel: !caixa.hidden, situacao: caixa.dataset.situacao, texto: caixa.innerText,
            botao: botao?.textContent, rotulo: botao?.getAttribute("aria-label"),
            // a frase e o botão lado a lado (o aviso numa linha)
            numaLinha: !!frase && !!lado && lado.left >= frase.right - 1 && lado.top < frase.bottom,
            comoLiberar: caixa.querySelector(".btn-como-liberar")?.textContent,
            pedidos: window.__pedidos, inscricoes: window.__inscricoesPush, saidas: window.__saidas, registros: window.__registros,
            guardados: (window.__rpcs || []).filter(([nome]) => nome === "ligar_avisos_motorista").map(([, args]) => args)
        };
    });
    const reabrir = async (celular) => {
        await pagina.evaluate((escolha) => {
            ["__avisoPermissao", "__avisoResposta", "__avisoInscrito", "__avisoChave", "__avisoInstalando", "__avisoFalhaInscrever", "__avisoDemora", "__avisoIphone"]
                .forEach(nome => sessionStorage.removeItem(nome));
            Object.entries(escolha).forEach(([nome, valor]) => sessionStorage.setItem(nome, valor));
        }, celular);
        await pagina.reload();
        await pagina.waitForSelector(".entrega-motorista");
        await pagina.waitForTimeout(150);
    };
    // o banco responde à ligar_avisos_motorista com { data, error } (sem o SQL, login sem motorista...)
    const bancoResponde = (resposta) => pagina.evaluate((r) => {
        const original = window.__rpcOriginal || supabaseClient.rpc;
        window.__rpcOriginal = original;
        supabaseClient.rpc = async (nome, args) => {
            if(nome !== "ligar_avisos_motorista") return original(nome, args);
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            return r;
        };
    }, resposta);
    const tocar = async (esperado) => {
        await pagina.click("#avisoServicos button");
        return esperar(pagina, (texto) => document.getElementById("toast").innerText.includes(texto), esperado);
    };

    // ---------- sem a permissão ainda ----------
    let estado = await aviso();
    confere("sem a permissão: o aviso pede para ligar, sem perguntar nem inscrever sozinho",
        estado.visivel && estado.situacao === "ligar" && estado.texto.includes("🔔 Ligue os avisos") &&
        estado.pedidos === 0 && estado.inscricoes.length === 0 && estado.guardados.length === 0, estado);
    confere("a cada abertura, registra o sw-avisos.js só da motorista.html (a página abre sem internet), mesmo sem os avisos",
        JSON.stringify(estado.registros) === JSON.stringify([["sw-avisos.js", "motorista.html"]]), estado.registros);
    confere("o aviso curto: a frase e o Ligar numa linha (o leitor de tela ouve Ligar os avisos)",
        estado.numaLinha && estado.botao === "Ligar" && estado.rotulo === "Ligar os avisos" && !estado.comoLiberar, estado);
    await pagina.screenshot({ path: captura("motorista-ligar-avisos.png") });

    confere("🔔 Ligar: o celular pergunta, inscreve e guarda; o aviso some e avisa", await tocar("🔔 Avisos ligados"));
    estado = await aviso();
    confere("inscrito no sw-avisos.js só da motorista.html, visível, com a chave pública (65 bytes, a 1ª 4)",
        estado.pedidos === 1 && estado.registros.length === 2 && estado.registros.every(registro => JSON.stringify(registro) === JSON.stringify(["sw-avisos.js", "motorista.html"])) &&
        estado.inscricoes.length === 1 && estado.inscricoes[0].visivel === true && estado.inscricoes[0].bytes === 65 && estado.inscricoes[0].primeiro === 4, estado);
    confere("guardado no banco: o endereço e as chaves do celular", !estado.visivel && estado.guardados.length === 1 &&
        JSON.stringify(estado.guardados[0]) === JSON.stringify({ p_endpoint: "https://fcm.googleapis.com/fcm/send/celular-1", p_p256dh: "B".repeat(87), p_auth: "a".repeat(22) }), estado.guardados);

    // ---------- já ligado ----------
    await reabrir({ __avisoPermissao: "granted", __avisoInscrito: "1" });
    estado = await aviso();
    confere("já ligado: sem aviso; guarda de novo ao abrir, sem perguntar nem inscrever de novo",
        !estado.visivel && estado.pedidos === 0 && estado.inscricoes.length === 0 && estado.guardados.length === 1, estado);
    await reabrir({ __avisoPermissao: "granted", __avisoInscrito: "1", __avisoChave: "mesma" });
    estado = await aviso();
    confere("inscrição da chave de agora: fica", !estado.visivel && estado.saidas === 0 && estado.inscricoes.length === 0 && estado.guardados.length === 1, estado);
    await reabrir({ __avisoPermissao: "granted", __avisoInscrito: "1", __avisoChave: "velha" });
    estado = await aviso();
    confere("inscrição de outra chave (as chaves trocaram): sai, inscreve de novo com a de agora e guarda, sem perguntar",
        !estado.visivel && estado.pedidos === 0 && estado.saidas === 1 && estado.inscricoes.length === 1 && estado.guardados.length === 1, estado);
    await reabrir({ __avisoPermissao: "granted", __avisoInstalando: "1" });
    estado = await aviso();
    confere("com a permissão e sem a inscrição: espera o sw-avisos.js ativar, inscreve e guarda sem perguntar",
        !estado.visivel && estado.pedidos === 0 && estado.inscricoes.length === 1 && estado.guardados.length === 1, estado);
    await reabrir({ __avisoPermissao: "granted", __avisoFalhaInscrever: "1" });
    estado = await aviso();
    confere("o celular não inscreveu sozinho: o 🔔 Ligar aparece", estado.visivel && estado.situacao === "ligar" && estado.guardados.length === 0, estado);

    // ---------- bloqueado ----------
    await reabrir({ __avisoResposta: "denied", __avisoDemora: "300" });
    await pagina.click("#avisoServicos button");
    estado = await aviso();
    confere("perguntando: o aviso diz para tocar em Permitir", estado.situacao === "ligando" && estado.texto.includes("toque em Permitir"), estado);
    await pagina.evaluate(() => ligarAvisosMotorista());
    confere("o 2º toque enquanto pergunta não pergunta de novo", (await aviso()).pedidos === 1);
    await esperar(pagina, () => document.getElementById("avisoServicos").dataset.situacao === "bloqueado");
    estado = await aviso();
    confere("o motorista negou: o aviso curto, com os passos fechados no Como liberar ›", estado.situacao === "bloqueado" &&
        estado.comoLiberar === "Como liberar ›" && !estado.texto.includes("iPhone:") && !estado.texto.includes("Android:"), estado);
    await pagina.click("#avisoServicos .btn-como-liberar");
    estado = await aviso();
    confere("o motorista negou: o aviso diz como liberar no iPhone e no Android", estado.situacao === "bloqueado" && estado.texto.includes("bloqueados") &&
        estado.texto.includes("iPhone:") && estado.texto.includes("Permitir Notificações") && estado.texto.includes("Android:") &&
        estado.texto.includes("🔄 Tentar de novo") && estado.inscricoes.length === 0, estado);
    await pagina.screenshot({ path: captura("motorista-avisos-bloqueados.png") });
    await pagina.click("#avisoServicos button");
    confere("🔄 Tentar de novo pergunta de novo", await esperar(pagina, () => window.__pedidos === 2));
    await reabrir({ __avisoPermissao: "denied" });
    estado = await aviso();
    confere("já bloqueado ao abrir: o aviso de como liberar, sem perguntar", estado.situacao === "bloqueado" && estado.pedidos === 0, estado);

    // ---------- o banco ----------
    await reabrir({});
    await bancoResponde({ data: null, error: { code: "PGRST202", message: "Could not find the function public.ligar_avisos_motorista" } });
    confere("sem o SQL: avisa que ainda não está pronto e o 🔔 continua", await tocar("ainda não estão prontos") && (await aviso()).situacao === "ligar");
    await bancoResponde({ data: false, error: null });
    confere("login sem motorista ligado: avisa", await tocar("não está ligado a um motorista") && (await aviso()).situacao === "ligar");
    await bancoResponde({ data: null, error: { code: "42501", message: "Sem acesso aos avisos do motorista" } });
    confere("o banco recusou: avisa", await tocar("O sistema recusou") && (await aviso()).situacao === "ligar");
    await pagina.evaluate(() => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }));
    confere("sem internet: avisa para conferir a internet", await tocar("confira a internet") && (await aviso()).situacao === "ligar");
    await reabrir({ __avisoPermissao: "granted", __avisoInscrito: "1" });
    await bancoResponde({ data: null, error: { code: "PGRST202", message: "Could not find the function public.ligar_avisos_motorista" } });
    await pagina.evaluate(() => prepararAvisosMotorista());
    confere("já ligado, mas sem o SQL: o 🔔 Ligar aparece", (await aviso()).situacao === "ligar");
    await pagina.evaluate(() => Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }));
    await pagina.evaluate(() => prepararAvisosMotorista());
    confere("já ligado e sem internet ao abrir: continua ligado (sem aviso)", !(await aviso()).visivel);

    // ---------- quem não vê ----------
    await reabrir({});
    await pagina.evaluate(() => { adminNaPaginaMotorista = true; desenharAvisosServico(); });
    confere("o admin não vê o aviso", !(await aviso()).visivel);
    await pagina.evaluate(() => { adminNaPaginaMotorista = false; dadosMotorista = { motorista: null, entregas: [] }; desenharAvisosServico(); });
    confere("o login sem motorista ligado não vê o aviso", !(await aviso()).visivel);

    // ---------- iPhone ----------
    await reabrir({ __avisoIphone: "1" });
    estado = await aviso();
    confere("iPhone no Safari: o aviso curto pede para pôr na Tela de Início, com os passos fechados no Como pôr ›", estado.situacao === "iphone" &&
        estado.texto.includes("ponha o site na Tela de Início") && estado.comoLiberar === "Como pôr ›" && !estado.texto.includes("Adicionar à Tela de Início"), estado);
    await pagina.click("#avisoServicos .btn-como-liberar");
    estado = await aviso();
    confere("iPhone no Safari: o Como pôr › ensina a pôr na Tela de Início", estado.situacao === "iphone" && estado.texto.includes("Adicionar à Tela de Início") &&
        estado.texto.includes("abra pelo ícone") && !estado.texto.includes("Ligar"), estado);
    await pagina.screenshot({ path: captura("motorista-avisos-iphone.png") });
    await reabrir({ __avisoIphone: "tela" });
    confere("iPhone pela Tela de Início, mas sem avisos (iOS antigo): sem aviso", !(await aviso()).visivel);

    // ---------- a página ----------
    const cabeca = await pagina.evaluate(() => ({
        manifesto: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
        icone: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href")
    }));
    const manifesto = await pagina.evaluate(async (endereco) => (await fetch(endereco)).json(), cabeca.manifesto);
    const icone = await pagina.evaluate(async (endereco) => {
        const imagem = new Image();
        imagem.src = endereco;
        await imagem.decode();
        return [imagem.naturalWidth, imagem.naturalHeight];
    }, cabeca.icone);
    confere("o manifesto abre a Minhas entregas sozinha, com o ícone de 192 px", manifesto.start_url === "motorista.html" && manifesto.display === "standalone" &&
        manifesto.icons?.[0]?.src === cabeca.icone && JSON.stringify(icone) === "[192,192]", { manifesto, icone });

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(celularFalso) });
