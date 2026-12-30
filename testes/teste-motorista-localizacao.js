// Minhas entregas: o 📍 Ligar a localização, o aviso curto em cima da lista para o local sair nas fotos.
// Sem a permissão: a frase e o Ligar numa linha (o GPS não liga sozinho nem no toque do 📷, para o
// celular não perguntar por cima da câmera) e, ligada, o aviso some; a permissão que muda em outro
// lugar também tira o aviso. Bloqueada: o Tentar de novo e o Como liberar ›, que abre os passos só do
// celular dele (iPhone ou Android; sem saber qual, os dois) e continua aberto. Com a permissão: sem aviso e o
// GPS começa a procurar no toque do 📷, antes da câmera abrir. E o 🖼️ da galeria com várias fotos de
// uma vez, que sobem na fila. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 3, data: dia(0), horario: "07:30", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", destino_nome: "Obra Delta" }
    ]
};

// o GPS e a permissão de mentira, escolhidos antes de abrir (sessionStorage): __gpsModo "ok" (responde
// em 10 ms), "negado" ou "mudo"; __permissao, o que o navigator.permissions diz ("prompt", "granted"
// ou "denied"); __celular, "iphone" ou "android" (o navigator.userAgent; sem ele, o do Chrome do
// computador, que não é nenhum dos dois). Conta quantas vezes o GPS ligou (__vigias)
const gpsFalso = () => {
    const celular = sessionStorage.getItem("__celular");
    if(celular) Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => celular === "iphone"
        ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
        : "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36" });
    window.__gpsModo = sessionStorage.getItem("__gpsModo") || "ok";
    window.__permissao = sessionStorage.getItem("__permissao") || "prompt";
    window.__vigias = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok, erro){
            window.__vigias++;
            if(window.__gpsModo === "ok") setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10);
            if(window.__gpsModo === "negado") setTimeout(() => erro({ code: 1 }), 10);
            return window.__vigias;
        },
        clearWatch(){},
        getCurrentPosition(){}
    } });
    window.__estadoPermissao = new EventTarget();
    Object.defineProperty(window.__estadoPermissao, "state", { get: () => window.__permissao });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: {
        query: async ({ name }) => {
            if(name !== "geolocation") throw new TypeError("só a localização");
            return window.__estadoPermissao;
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

abrirPagina("motorista.html", { fotos_entregas: [], "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, confere }) => {

    const aviso = () => pagina.evaluate(() => {
        const caixa = document.getElementById("avisoLocalizacao");
        const botao = caixa.querySelector(".btn-ligar-localizacao");
        const frase = caixa.querySelector(".linha-aviso-motorista p")?.getBoundingClientRect();
        const lado = botao?.getBoundingClientRect();
        const comoLiberar = caixa.querySelector(".btn-como-liberar");
        return { visivel: !caixa.hidden, situacao: caixa.dataset.situacao, texto: caixa.innerText, vigias: window.__vigias,
            botao: botao?.textContent, rotulo: botao?.getAttribute("aria-label"),
            // a frase e o botão lado a lado (o aviso numa linha)
            numaLinha: !!frase && !!lado && lado.left >= frase.right - 1 && lado.top < frase.bottom,
            comoLiberar: comoLiberar ? [comoLiberar.textContent, comoLiberar.getAttribute("aria-expanded")] : null };
    });
    // abre a câmera (ou a galeria) e escolhe os arquivos; sem arquivos = cancelou (os botões ficam no
    // Passo a passo do serviço aberto, motorista-servico.js)
    const escolher = async (seletor, arquivos) => {
        await pagina.evaluate(() => { if(servicoAbertoMotorista !== 3) abrirServicoMotorista(3); });
        const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click(seletor)]);
        const vigiasNaHora = await pagina.evaluate(() => window.__vigias);
        await escolha.setFiles(arquivos);
        return vigiasNaHora;
    };
    const reabrir = async (gps, permissao, celular = "") => {
        await pagina.evaluate(([g, p, c]) => {
            sessionStorage.setItem("__gpsModo", g);
            sessionStorage.setItem("__permissao", p);
            if(c) sessionStorage.setItem("__celular", c);
            else sessionStorage.removeItem("__celular");
        }, [gps, permissao, celular]);
        await pagina.reload();
        await pagina.waitForSelector(".entrega-motorista");
        await pagina.waitForTimeout(100);
    };
    const camera = '.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="carga"]';

    // ---------- sem a permissão ainda ----------
    let estado = await aviso();
    confere("sem a permissão: o aviso pede para ligar, e o GPS não liga sozinho", estado.visivel && estado.situacao === "ligar" &&
        estado.texto.includes("📍 Ligue a localização") && estado.vigias === 0, estado);
    confere("o aviso curto: a frase e o Ligar numa linha (o leitor de tela ouve Ligar a localização)",
        estado.numaLinha && estado.botao === "Ligar" && estado.rotulo === "Ligar a localização" && !estado.comoLiberar, estado);
    await pagina.screenshot({ path: captura("motorista-ligar-localizacao.png") });
    const vigiasNoToque = await escolher(camera, []);
    confere("o toque no 📷 não liga o GPS (o celular perguntaria por cima da câmera)", vigiasNoToque === 0, vigiasNoToque);
    // o aviso fica na lista: volta para ela
    await pagina.click(".cartao-servico.aberto .btn-voltar-servico");
    await pagina.click("#avisoLocalizacao .btn-ligar-localizacao");
    confere("📍 Ligar a localização: o GPS liga e, com a resposta, o aviso some e avisa", await esperar(pagina, () => document.getElementById("avisoLocalizacao").hidden) &&
        (await pagina.innerText("#toast")).includes("📍 Localização ligada") && (await aviso()).vigias === 1, await pagina.innerText("#toast"));

    // a permissão dada em outro lugar (os ajustes do celular): o aviso some sozinho
    await reabrir("mudo", "prompt");
    confere("de novo sem a permissão: o aviso volta", (await aviso()).situacao === "ligar");
    await pagina.evaluate(() => { window.__permissao = "granted"; window.__estadoPermissao.dispatchEvent(new Event("change")); });
    confere("a permissão mudou para liberada: o aviso some", (await aviso()).visivel === false);

    // ---------- bloqueada ----------
    await reabrir("negado", "prompt");
    await pagina.click("#avisoLocalizacao .btn-ligar-localizacao");
    await esperar(pagina, () => document.getElementById("avisoLocalizacao").dataset.situacao === "bloqueada");
    estado = await aviso();
    confere("o motorista negou: o aviso curto, com o Tentar de novo e o Como liberar fechado", estado.situacao === "bloqueada" && estado.texto.includes("bloqueada") &&
        estado.texto.includes("🔄 Tentar de novo") && JSON.stringify(estado.comoLiberar) === JSON.stringify(["Como liberar ›", "false"]) &&
        !estado.texto.includes("iPhone:") && !estado.texto.includes("Android:"), estado);
    await pagina.click("#avisoLocalizacao .btn-como-liberar");
    estado = await aviso();
    confere("Como liberar ›: sem saber qual é o celular, os passos do iPhone e do Android", JSON.stringify(estado.comoLiberar) === JSON.stringify(["Como liberar ▾", "true"]) &&
        estado.texto.includes("iPhone:") && estado.texto.includes("Sites do Safari") && estado.texto.includes("Android:"), estado);
    await pagina.screenshot({ path: captura("motorista-localizacao-bloqueada.png") });
    await pagina.click("#avisoLocalizacao .btn-ligar-localizacao");
    confere("🔄 Tentar de novo liga o GPS de novo", await esperar(pagina, () => window.__vigias === 2));
    await esperar(pagina, () => document.getElementById("avisoLocalizacao").dataset.situacao === "bloqueada");
    estado = await aviso();
    confere("negou de novo: o Como liberar continua aberto", estado.situacao === "bloqueada" && estado.comoLiberar?.[1] === "true" && estado.texto.includes("Android:"), estado);
    await reabrir("negado", "denied");
    estado = await aviso();
    confere("já bloqueada ao abrir: o aviso de como liberar, sem ligar o GPS", estado.situacao === "bloqueada" && estado.vigias === 0, estado);
    await reabrir("negado", "denied", "iphone");
    await pagina.click("#avisoLocalizacao .btn-como-liberar");
    estado = await aviso();
    confere("no iPhone: só os passos do iPhone", estado.texto.includes("iPhone:") && estado.texto.includes("Sites do Safari") && !estado.texto.includes("Android:"), estado);
    await reabrir("negado", "denied", "android");
    await pagina.click("#avisoLocalizacao .btn-como-liberar");
    estado = await aviso();
    confere("no Android: só os passos do Android", estado.texto.includes("Android:") && estado.texto.includes("cadeado") && !estado.texto.includes("iPhone:"), estado);

    // ---------- com a permissão ----------
    await reabrir("ok", "granted");
    estado = await aviso();
    confere("com a permissão: sem aviso", !estado.visivel, estado);
    const antes = await pagina.evaluate(() => window.__enviados.length);
    const vigiasComPermissao = await escolher(camera, { name: "foto.png", mimeType: "image/png", buffer: PNG });
    confere("o toque no 📷 já liga o GPS, antes da câmera abrir", vigiasComPermissao === 1, vigiasComPermissao);
    confere("a foto sobe com o local", await esperar(pagina, (de) => window.__enviados.length === de + 1, antes) && (await pagina.innerText("#toast")) === "Foto enviada",
        await pagina.innerText("#toast"));

    // ---------- 🖼️ galeria: várias de uma vez ----------
    await escolher('.fotos-motorista[data-agendamento="3"] .galeria-maquina[data-marca="descarga"]', [
        { name: "a.png", mimeType: "image/png", buffer: PNG }, { name: "b.png", mimeType: "image/png", buffer: PNG }]);
    confere("🖼️ galeria: as duas sobem no momento do botão", await esperar(pagina, (de) => window.__enviados.length === de + 3, antes) &&
        await pagina.evaluate((de) => window.__enviados.slice(de + 1).every(e => /^3\/maquina-descarga-/.test(e.caminho)), antes) &&
        (await pagina.innerText("#toast")) === "2 fotos enviadas", await pagina.evaluate(() => window.__enviados.map(e => e.caminho)));
    const passos = await pagina.$$eval('.fotos-motorista[data-agendamento="3"] .passo-servico:not(.passo-canhoto)', l => l.map(p =>
        (p.classList.contains("feito") ? "✓ " : "") + p.querySelector(".nome-passo").textContent + ": " + p.querySelector(".btn-foto-motorista").textContent.trim()));
    confere("os dois momentos ganham o ✓ (e o 📷 vira Mais uma foto)",
        JSON.stringify(passos) === JSON.stringify(["✓ Carregando na W Rental: 📷 Mais uma foto", "✓ Descarregando no cliente: 📷 Mais uma foto"]), passos);
    await pagina.screenshot({ path: captura("motorista-camera-galeria.png") });

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(gpsFalso) });
