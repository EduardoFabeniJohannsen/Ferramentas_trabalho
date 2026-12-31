// Login de motorista: a página "Minhas entregas" (motorista.html) e o Motorista no cartão do
// Admin. A página: abre no 📋 Hoje, as pendências de hoje na ordem do horário (a concluída e as
// de outro dia ficam de fora; a que carrega hoje para entregar amanhã entra, com o dia da entrega;
// a cancelada numa linha, no fim), o 🕘 Anteriores (os dias que passaram e as concluídas de hoje,
// o mais recente primeiro), o que aparece em cada uma (horário, tipo, o status só quando muda
// algo para o motorista, máquina e a que volta, carregamento, onde buscar e para onde levar com o
// mapa, sem o lado da W Rental, contato com Ligar e WhatsApp com a mensagem pronta para o
// cliente (a saudação da hora, entregar, coletar ou os dois, o local do contato), observação),
// texto de fora nunca vira HTML, link estranho não vira link, os avisos (sem motorista
// ligado, sem SQL, sem internet, e o sinal que cai e volta: tenta de novo sozinho), recarga pelo
// aviso da agenda e ao voltar para a aba
// (depois de 30 s ou com aviso que chegou com ela escondida) e o "Ver como" do admin.
// O Admin: escolher o motorista de cada login (perfis.motorista_id) e funcionar sem a
// coluna. Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const { acompanharRede } = require("./rede-parada.js");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const FUSO = "America/Sao_Paulo";

// AAAA-MM-DD de hoje + n dias, no fuso da página
const dia = (n) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO }).format(new Date(Date.now() + n * 86400000));
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const semana = (iso) => {
    const nome = new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" });
    return nome.charAt(0).toUpperCase() + nome.slice(1);
};

// banco simulado: cada consulta guarda as chamadas e a resposta vem de responderFalso
// (no arquivo servido: a CSP não deixa montar função de texto na página)
const clienteFalso = () => `
window.__responder = ${responderFalso.toString()};
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falha) => Promise.resolve(window.__responder(tabela, chamadas)).then(ok, falha);
                return (...args) => { chamadas.push([nome, args]); (window.__chamadas = window.__chamadas || []).push([tabela, nome, args]); return q; };
            }
        });
        return q;
    };
    const canal = () => ({
        on(tipo, filtro, aviso){ (window.__ouvintes = window.__ouvintes || []).push(aviso); return this; },
        subscribe(aviso){ if(typeof aviso === "function") aviso("SUBSCRIBED"); return this; },
        track: async () => "ok", untrack: async () => "ok", send: async () => "ok",
        unsubscribe: async () => "ok", presenceState: () => ({})
    });
    return {
        from: consulta,
        rpc: async (nome, args) => {
            (window.__rpcs = window.__rpcs || []).push([nome, args]);
            if(nome !== "entregas_motorista") return { data: null, error: null };
            return window.__respostaRpc ? window.__respostaRpc(args) : { data: null, error: null };
        },
        channel: canal,
        removeChannel: async () => "ok",
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "joao@motoristas.com", app_metadata: {} } } }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async () => ({ data: null, error: null }) },
        storage: { from: () => ({}) }
    };
}};`;

// o RECURSOS_TERCEIRO vem do paginas.js de verdade
const authFalso = (arquivo) => `
function ehAdmin(){ return Promise.resolve(!!window.__admin); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(nome){ return String(nome || "").replace(/\\.html$/i, "").toLowerCase(); }
function nomeArquivoAtual(){ return "${arquivo}"; }`;

const MOTORISTA = { id: 7, nome: "João Silva", transportadora: "Transportes Alfa" };

const ENTREGAS = [
    { id: 6, data: dia(-2), horario: "09:00", tipo: "Coleta", status: "Concluído", plataforma: "WTE12C090", cliente: "Antiga Ltda",
        origem_nome: "Obra Antiga", origem_endereco: "Rua Velha, 5 - Centro, Itajaí - SC" },
    { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WTE14L039 + WTE14L060", cliente: "Balneario Shopping",
        origem_nome: "", destino_nome: "Balneário Shopping", destino_endereco: "Av. Santa Catarina, 1 - Estados, Balneário Camboriú - SC",
        link_destino: "https://maps.app.goo.gl/abc123", contato: "Carlos (47) 99999-1234", obs_entrega: "Portão 3, falar com a segurança" },
    { id: 2, data: dia(0), horario: "CONFIRMAR", tipo: "Troca técnica", status: "A confirmar", plataforma: "WAE18R009", plataforma_recolha: "WTE12C001",
        cliente: "<img src=x onerror=window.__xss=1>Gama", destino_nome: "Obra Gama", destino_endereco: "Rua B, 200, Centro, Brusque/SC",
        link_destino: "javascript:window.__xss=1", contato: "Ana 47 3333-1234 / Beto (47) 98888-0000" },
    { id: 3, data: dia(0), horario: "07:30", tipo: "Coleta", status: "Em rota", plataforma: "WTE8C15", cliente: "Diagonal",
        origem_nome: "Diagonal Tecidos", origem_endereco: "Rua C, 10 - Centro, Gaspar - SC", destino_nome: "" },
    { id: 4, data: dia(0), horario: "13:00", tipo: "Transferência", status: "Confirmado", plataforma: "WAD16010", cliente: "Construtora Delta",
        origem_nome: "Obra 1", origem_endereco: "Rua 1, 100, Blumenau - SC", destino_nome: "Obra 2", destino_endereco: "Rua 2, 200, Blumenau - SC",
        contato_origem: "Paulo 47 99111-2222", contato: "Rita" },
    { id: 5, data: dia(0), horario: "IMEDIATO", tipo: "Entrega", status: "Cancelado", plataforma: "WAD16011", cliente: "Epsilon", destino_nome: "Obra Epsilon" },
    // carrega hoje na W Rental, entrega amanhã: entra hoje
    { id: 7, data: dia(1), horario: "07:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16012", cliente: "Zeta",
        data_carregamento: dia(0), horario_carregamento: "16:00", destino_nome: "Obra Zeta" },
    // de fora: a concluída de hoje e as de amanhã e depois
    { id: 8, data: dia(0), horario: "06:00", tipo: "Entrega", status: "Concluído", plataforma: "WAD16013", cliente: "Eta", destino_nome: "Obra Eta" },
    { id: 9, data: dia(1), horario: "13:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE8C16", cliente: "Teta", origem_nome: "Obra Teta" },
    { id: 10, data: dia(3), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16014", cliente: "Iota",
        data_carregamento: dia(2), horario_carregamento: "16:00", destino_nome: "Obra Iota" }
];

const MOTORISTAS = [
    { id: 8, transportadora: "Beta Cargas", nome: "Pedro Souza" },
    { id: 7, transportadora: "Transportes Alfa", nome: "João Silva" }
];

const PERFIS = [
    { id: "p1", email: "joao@motoristas.com", acessos: ["motorista"], filiais: [], ativo: true, motorista_id: null },
    { id: "p2", email: "ana@exemplo.com", acessos: ["propostas"], filiais: [], ativo: true, motorista_id: 99 }
];

// a resposta de cada tabela (perfis, motoristas; as outras vêm vazias)
function responderFalso(tabela, chamadas){
    const chamou = (nome) => chamadas.find(([metodo]) => metodo === nome);
    const umaLinha = !!chamou("maybeSingle") || !!chamou("single");
    if(tabela === "motoristas") return { data: window.__motoristas || [], error: null };
    if(tabela === "perfis"){
        const update = chamou("update");
        const campos = String((chamou("select") || [, [""]])[1][0] || "");
        // sem o SQL da coluna: pedir ou gravar motorista_id dá erro, e o "*" vem sem ela
        const pedeColuna = campos.includes("motorista_id") || (update && "motorista_id" in update[1][0]);
        if(window.__semColuna && pedeColuna) return { data: null, error: { code: "42703", message: "column perfis.motorista_id does not exist" } };
        const linha = (perfil) => { const copia = { ...perfil }; if(window.__semColuna) delete copia.motorista_id; return copia; };
        if(update){
            (window.__updates = window.__updates || []).push(update[1][0]);
            if(window.__falharUpdate) return { data: null, error: { message: "falhou" } };
            const id = chamou("eq")[1][1];
            const perfil = window.__perfis.find(p => p.id === id);
            Object.assign(perfil, update[1][0]);
            return { data: [linha(perfil)], error: null };
        }
        return { data: umaLinha ? null : window.__perfis.map(linha), error: null };
    }
    return { data: umaLinha ? null : [], error: null, count: 0 };
}

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

(async () => {

    const navegador = await chromium.launch({ channel: "chrome", headless: true });

    // config: { admin, resposta: "normal" | "sem-motorista" | "erro" | "falha-uma-vez" | "sem-sql" | "vazio", semColuna, verComo }
    const abrir = async (arquivo, config = {}, tela = { width: 1300, height: 900 }) => {
        const contexto = await navegador.newContext({ viewport: tela, timezoneId: FUSO });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso() });
            if(url.hostname !== "motorista.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso(arquivo) });
            const caminho = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
        });
        await contexto.addInitScript(({ config, motorista, entregas, motoristas, perfis }) => {
            window.__admin = !!config.admin;
            window.__semColuna = !!config.semColuna;
            window.__motoristas = motoristas;
            window.__perfis = perfis;
            window.__modoRpc = config.resposta || "normal";
            window.__respostaRpc = (args) => {
                const modo = window.__modoRpc;
                if(modo === "erro") return { data: null, error: { message: "Failed to fetch" } };
                // o sinal que cai e volta: uma falha de rede, depois o normal
                if(modo === "falha-uma-vez"){ window.__modoRpc = "normal"; return { data: null, error: { message: "Failed to fetch" } }; }
                if(modo === "sem-sql") return { data: null, error: { code: "PGRST202", message: "Could not find the function public.entregas_motorista" } };
                if(modo === "sem-motorista") return { data: { motorista: null, entregas: [] }, error: null };
                if(modo === "vazio") return { data: { motorista, entregas: entregas.filter(e => e.data < new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date())) }, error: null };
                return { data: { motorista: args?.p_motorista_id === 8 ? { id: 8, nome: "Pedro Souza", transportadora: "Beta Cargas" } : motorista, entregas }, error: null };
            };
            if(config.verComo) localStorage.setItem("motoristaVerComo", String(config.verComo));
        }, { config, motorista: MOTORISTA, entregas: ENTREGAS, motoristas: MOTORISTAS, perfis: JSON.parse(JSON.stringify(PERFIS)) });
        const pagina = await contexto.newPage();
        const esperarRede = acompanharRede(pagina);
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Falha ao carregar as entregas/.test(m.text())) erros.push(m.text()); });
        await pagina.goto(`http://motorista.test/${arquivo}`);
        await esperarRede();
        return { contexto, pagina, erros };
    };

    // (a CSP barra o waitForFunction: confere de tempo em tempo)
    const esperar = async (pagina, teste, tempo = 4000) => {
        const fim = Date.now() + tempo;
        while(Date.now() < fim){
            if(await pagina.evaluate(teste).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    const textoLista = (pagina) => pagina.innerText("#listaMotorista");

    // ---------- motorista: a página ----------
    {
        const { contexto, pagina, erros } = await abrir("motorista.html");
        await esperar(pagina, () => document.querySelectorAll(".entrega-motorista").length > 0);

        confere("abre sem erro", erros.length === 0, erros);
        confere("título da página", (await pagina.title()) === "Minhas entregas");

        const rpcs = await pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "entregas_motorista"));
        confere("pede as entregas sem escolher motorista (o banco usa o do login)", rpcs.length === 1 && JSON.stringify(rpcs[0][1]) === "{}", rpcs);
        confere("não lê a tabela agendamentos", await pagina.evaluate(() => !(window.__chamadas || []).some(([tabela]) => tabela === "agendamentos")));
        confere("mostra quem é o motorista", (await pagina.innerText("#motoristaQuem")) === "João Silva · Transportes Alfa", await pagina.innerText("#motoristaQuem"));
        confere("sem o Ver como (não é admin)", !(await pagina.isVisible("#motoristaVerComo")));
        confere("mostra a hora da atualização", /^Atualizado às \d{2}:\d{2}$/.test(await pagina.innerText("#motoristaAtualizado")), await pagina.innerText("#motoristaAtualizado"));

        const vistas = () => pagina.$$eval(".vista-motorista:not([hidden])", l => l.map(b => [b.textContent.replace(/\s+/g, " ").trim(), b.getAttribute("aria-pressed")]));
        confere("abre no 📋 Hoje, com o 📅 Próximos e o 🕘 Anteriores ao lado", JSON.stringify(await vistas()) === JSON.stringify([["📋 Hoje", "true"], ["📅 Próximos", "false"], ["🕘 Anteriores", "false"]]), await vistas());
        const titulosDias = () => pagina.$$eval(".lista-motorista > .dia-motorista .titulo-dia-motorista", l => l.map(t => t.firstChild.textContent));
        confere("só o dia de hoje", JSON.stringify(await titulosDias()) === JSON.stringify([`Hoje · ${ddmm(dia(0))} · ${semana(dia(0))}`]), await titulosDias());
        const idsNaTela = () => pagina.$$eval(".entrega-motorista", l => l.map(c => c.dataset.id));
        const ids = await idsNaTela();
        confere("as pendências de hoje e a que carrega hoje para entregar amanhã; a concluída, a de anteontem e as de amanhã em diante ficam de fora",
            JSON.stringify([...ids].sort()) === '["1","2","3","4","5","7"]', ids);
        confere("na ordem do horário (a que carrega hoje, pelo do carregamento); sem horário no fim e a cancelada por último",
            JSON.stringify(ids) === '["3","1","4","7","2","5"]', ids);
        confere("quantos fretes no dia (a cancelada não conta)", (await pagina.innerText(".dia-hoje .quantos-motorista")) === "5 fretes", await pagina.innerText(".dia-hoje .quantos-motorista"));

        // o cartão curto (fechado) e, com o serviço aberto na tela toda, o topo, o serviço e a barra de baixo
        const cartao = (id) => pagina.evaluate((id) => {
            const c = document.querySelector(`.entrega-motorista[data-id="${id}"]`);
            if(!c) return null;
            const linhas = (el) => (el?.innerText || "").replace(/\n+/g, " | ");
            const curto = linhas(c);
            const servico = c.classList.contains("cartao-servico");
            if(servico) abrirServicoMotorista(id);
            const texto = servico ? linhas(c.querySelector(".detalhe-servico")) : curto;
            const dados = {
                curto, texto,
                topo: servico ? linhas(c.querySelector(".topo-servico")) : "",
                barra: servico ? linhas(c.querySelector(".rodape-servico")) : "",
                // o serviço sem o Passo a passo (os passos dizem os lugares das fotos: Carregando na W Rental...)
                semFotos: texto.split(" | Passo a passo")[0],
                classes: c.className,
                status: c.querySelector(".status-motorista")?.className,
                links: [...c.querySelectorAll("a")].map(a => [a.innerText, a.getAttribute("href"), a.target || ""])
            };
            if(servico) fecharServicoMotorista();
            return dados;
        }, id);

        const entrega = await cartao(1);
        confere("entrega: o cartão curto diz hora, tipo, máquina, cliente e cidade e os passos (o Confirmado não vira selo: é o normal)",
            entrega.curto === "08:00 | Entrega | › | 🚜 WTE14L039 + WTE14L060 | 🏢 Balneario Shopping · Balneário Camboriú/SC | Carregar | Descarregar | Canhoto" && !entrega.status, entrega.curto);
        confere("entrega aberta: em cima, o ‹ da lista, a hora e o tipo e o dia; embaixo, o próximo passo",
            entrega.topo === `‹ Hoje | 08:00 · Entrega | Hoje · ${ddmm(dia(0))} · ${semana(dia(0))}` && entrega.barra === "📷 Foto carregando na W Rental", [entrega.topo, entrega.barra]);
        confere("entrega: as máquinas e o cliente", entrega.texto.includes("🚜 Equipamento: WTE14L039 + WTE14L060") && entrega.texto.includes("🏢 Cliente: Balneario Shopping"), entrega.texto);
        confere("entrega: só para onde levar (a W Rental, de onde sai, não aparece)", entrega.texto.includes("🏢 Cliente: Balneario Shopping | Levar para | Balneário Shopping | Av. Santa Catarina") &&
            !entrega.semFotos.includes("W Rental") && !entrega.texto.includes("Buscar em"), entrega.texto);
        confere("entrega: o mapa é o link do agendamento (abre em outra aba)", JSON.stringify(entrega.links[0]) === JSON.stringify(["📍 Abrir no mapa", "https://maps.app.goo.gl/abc123", "_blank"]), entrega.links);
        const semTexto = (links) => links.map(([texto, href, alvo]) => [texto, href.split("?")[0], alvo]);
        confere("entrega: o telefone do contato vira Ligar e WhatsApp", JSON.stringify(semTexto(entrega.links.slice(1))) === JSON.stringify([["📞 Ligar", "tel:+5547999991234", ""], ["💬 WhatsApp", "https://wa.me/5547999991234", "_blank"]]), entrega.links);

        // a mensagem pronta do 💬 WhatsApp (a 1ª linha é a saudação da hora: conferida à parte)
        const mensagem = (link) => decodeURIComponent((link?.[1] || "").split("?text=")[1] || "").split("\n");
        const doZap = (links) => links.find(l => l[0].startsWith("💬"));
        const zapEntrega = mensagem(doZap(entrega.links));
        confere("💬 WhatsApp da entrega: já vem com a mensagem (o primeiro nome, a transportadora, as máquinas e o local)",
            ["Bom dia", "Boa tarde", "Boa noite"].includes(zapEntrega[0]) && JSON.stringify(zapEntrega.slice(1)) === JSON.stringify(["",
                "Sou o João da empresa Transportes Alfa e estou a serviço da W Rental para entregar os equipamentos WTE14L039 + WTE14L060 no endereço abaixo", "",
                "Balneário Shopping", "Av. Santa Catarina, 1 - Estados, Balneário Camboriú - SC"]), zapEntrega);
        const saudacoes = await pagina.evaluate(() => [8, 11, 12, 17, 18, 23].map(hora => saudacaoMotorista(new Date(2026, 11, 29, hora, 59))));
        confere("a saudação pela hora: Bom dia até o meio-dia, Boa tarde até as 18h, depois Boa noite",
            JSON.stringify(saudacoes) === JSON.stringify(["Bom dia", "Bom dia", "Boa tarde", "Boa tarde", "Boa noite", "Boa noite"]), saudacoes);
        const tocado = await pagina.evaluate(() => {
            document.addEventListener("click", evento => { if(evento.target.closest("a.link-zap")) evento.preventDefault(); }, true);
            const link = document.querySelector('.entrega-motorista[data-id="1"] a.link-zap');
            link.href = "https://wa.me/5547999991234?text=velha";
            link.click();
            return link.getAttribute("href");
        });
        confere("no toque, o link é montado de novo (a saudação da hora em que ele chama)", tocado.startsWith("https://wa.me/5547999991234?text=") && !tocado.endsWith("=velha") &&
            mensagem(["", tocado])[2].startsWith("Sou o João"), tocado);
        confere("entrega: a observação de entrega", entrega.texto.includes("📝 Observação: Portão 3, falar com a segurança"), entrega.texto);

        const troca = await cartao(2);
        confere("troca: CONFIRMAR vira A confirmar, com o selo (no cartão curto e no aberto)", troca.curto.startsWith("A confirmar | Troca técnica | A confirmar | › | 🚜 WAE18R009 · traz WTE12C001 | 🏢 <img src=x onerror=window.__xss=1>Gama · Brusque/SC") &&
            troca.topo.startsWith("‹ Hoje | A confirmar · Troca técnica | Hoje · ") && troca.topo.endsWith(" | A confirmar"), [troca.curto, troca.topo]);
        confere("troca: a máquina que volta", troca.texto.includes("🔁 Traz de volta: WTE12C001 (do mesmo local, para a W Rental)"), troca.texto);
        // o Passo a passo do serviço aberto: "nome: botões" (✓ feito, ⏳ esperando a internet)
        const passosDo = (id) => pagina.$$eval(`.entrega-motorista[data-id="${id}"] .passo-servico`, l => l.map(p => {
            const marca = p.classList.contains("feito") ? "✓ " : p.classList.contains("esperando") ? "⏳ " : "";
            const botoes = [...p.querySelectorAll(".btn-foto-motorista, .btn-concluir-motorista")].map(b => b.textContent.trim());
            return marca + p.querySelector(".nome-passo").textContent + (botoes.length ? `: ${botoes.join(" · ")}` : "");
        }));
        const fotosTroca = await passosDo(2);
        confere("troca: um passo por foto da máquina, da nova e da antiga, na ordem da viagem, e o canhoto", JSON.stringify(fotosTroca) === JSON.stringify([
            "Carregando a máquina nova na W Rental: 📷 Tirar foto", "Descarregando a máquina nova no cliente: 📷 Tirar foto",
            "Carregando a máquina antiga no cliente: 📷 Tirar foto", "Descarregando a máquina antiga na W Rental: 📷 Tirar foto",
            "Canhoto assinado: 📝 Foto do canhoto"]), fotosTroca);
        const lidoNaTela = await pagina.$eval('.entrega-motorista[data-id="2"] .foto-maquina[data-marca="carga-volta"]', b => [b.getAttribute("aria-label"), b.nextElementSibling.getAttribute("aria-label")]);
        confere("o 📷 e o 🖼️ dizem o momento para o leitor de tela (o texto é curto: o nome está no passo)", JSON.stringify(lidoNaTela) === JSON.stringify([
            "📷 Tirar foto (Carregando a máquina antiga no cliente)", "Escolher da galeria (Carregando a máquina antiga no cliente)"]), lidoNaTela);
        confere("troca: link estranho não vira link (vai a busca do endereço)", troca.links[0][1] === "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Rua B, 200, Centro, Brusque/SC"), troca.links[0]);
        confere("troca: dois telefones, cada um com o número no botão", JSON.stringify(troca.links.slice(1).map(l => l[1].split("?")[0])) === JSON.stringify(["tel:+554733331234", "https://wa.me/554733331234", "tel:+5547988880000", "https://wa.me/5547988880000"]) && troca.links[1][0] === "📞 Ligar 47 3333-1234", troca.links);
        confere("texto de fora não vira HTML", troca.texto.includes("<img src=x onerror=window.__xss=1>Gama") && !(await pagina.evaluate(() => window.__xss)));
        const zapTroca = mensagem(doZap(troca.links));
        confere("💬 WhatsApp da troca: entregar a nova e coletar a que volta, no local do cliente", JSON.stringify(zapTroca.slice(2)) === JSON.stringify([
            "Sou o João da empresa Transportes Alfa e estou a serviço da W Rental para entregar o equipamento WAE18R009 e coletar o equipamento WTE12C001 no endereço abaixo", "",
            "Obra Gama", "Rua B, 200, Centro, Brusque/SC"]), zapTroca);

        const coleta = await cartao(3);
        confere("coleta: só onde buscar (a W Rental, para onde volta, não aparece)", coleta.texto.includes("Buscar em | Diagonal Tecidos | Rua C, 10 - Centro, Gaspar - SC | 📍 Abrir no mapa") &&
            !coleta.semFotos.includes("W Rental") && !coleta.texto.includes("Levar para"), coleta.texto);
        confere("coleta: o Em rota não vira selo", !coleta.status, coleta.texto);
        const zapColeta = await pagina.evaluate(() => mensagemZapMotorista(dadosMotorista.entregas.find(e => e.id === 3), { rotulo: "Contato", texto: "Davi 47 99000-0000" }, new Date(2026, 11, 29, 15)).split("\n"));
        confere("💬 WhatsApp da coleta: coletar, no local de onde a máquina sai", JSON.stringify(zapColeta) === JSON.stringify(["Boa tarde", "",
            "Sou o João da empresa Transportes Alfa e estou a serviço da W Rental para coletar o equipamento WTE8C15 no endereço abaixo", "",
            "Diagonal Tecidos", "Rua C, 10 - Centro, Gaspar - SC"]), zapColeta);
        const semDados = await pagina.evaluate(() => {
            const antes = dadosMotorista.motorista;
            dadosMotorista.motorista = { nome: "PEDRO DE SOUZA", transportadora: "" };
            const texto = [mensagemZapMotorista({ tipo: "Entrega", plataforma: "" }, { texto: "47 99000-0000" }, new Date(2026, 11, 29, 20))];
            dadosMotorista.motorista = null;
            texto.push(mensagemZapMotorista({ tipo: "Entrega", plataforma: "WAD16010" }, { texto: "47 99000-0000" }, new Date(2026, 11, 29, 9)));
            dadosMotorista.motorista = antes;
            return texto;
        });
        confere("💬 WhatsApp sem o local, a máquina ou a transportadora: a frase sem eles; o nome em maiúsculas vira só a 1ª letra; sem o motorista, \"o motorista\"", JSON.stringify(semDados) === JSON.stringify([
            "Boa noite\n\nSou o Pedro e estou a serviço da W Rental para entregar o equipamento",
            "Bom dia\n\nSou o motorista e estou a serviço da W Rental para entregar o equipamento WAD16010"]), semDados);

        const transferencia = await cartao(4);
        confere("transferência entre obras: o nome do tipo e um contato em cada local", transferencia.topo.includes("13:00 · Transferência entre obras") && transferencia.texto.includes("Contato na coleta: Paulo 47 99111-2222") && transferencia.texto.includes("Contato na entrega: Rita"), transferencia.texto);
        const trocaContrato = await pagina.evaluate(() => contatosMotorista({ tipo: "Troca de contrato", contato_origem: "Ana 47 3333-1234", contato: "Bia" }));
        confere("troca de contrato: um contato em cada local, como a transferência", JSON.stringify(trocaContrato) === JSON.stringify([{ rotulo: "Contato na coleta", texto: "Ana 47 3333-1234", lado: "origem" }, { rotulo: "Contato na entrega", texto: "Bia", lado: "destino" }]), trocaContrato);
        confere("transferência entre obras: os dois locais (onde buscar e para onde levar)", transferencia.texto.includes("Buscar em | Obra 1 | Rua 1, 100, Blumenau - SC") && transferencia.texto.includes("Levar para | Obra 2 | Rua 2, 200, Blumenau - SC"), transferencia.texto);
        confere("transferência: só o contato com telefone ganha os botões", JSON.stringify(transferencia.links.filter(l => l[1].startsWith("tel:")).map(l => l[1])) === '["tel:+5547991112222"]', transferencia.links);
        const zapTransferencia = mensagem(doZap(transferencia.links));
        confere("💬 WhatsApp do contato na coleta da transferência: coletar, no local dele (a obra de onde sai)", JSON.stringify(zapTransferencia.slice(2)) === JSON.stringify([
            "Sou o João da empresa Transportes Alfa e estou a serviço da W Rental para coletar o equipamento WAD16010 no endereço abaixo", "",
            "Obra 1", "Rua 1, 100, Blumenau - SC"]), zapTransferencia);
        const zapDaEntrega = await pagina.evaluate(() => {
            const transferencia = dadosMotorista.entregas.find(e => e.id === 4);
            return mensagemZapMotorista(transferencia, contatosMotorista(transferencia)[1], new Date(2026, 11, 29, 10)).split("\n").slice(2);
        });
        confere("e o do contato na entrega: entregar, na obra para onde vai", JSON.stringify(zapDaEntrega) === JSON.stringify([
            "Sou o João da empresa Transportes Alfa e estou a serviço da W Rental para entregar o equipamento WAD16010 no endereço abaixo", "",
            "Obra 2", "Rua 2, 200, Blumenau - SC"]), zapDaEntrega);

        const cancelada = await cartao(5);
        confere("cancelado numa linha só (para ele saber), sem local, contato nem fotos; IMEDIATO vira Imediato", cancelada.classes.includes("cancelada") &&
            cancelada.texto === "❌ Cancelado | Imediato · Entrega · WAD16011 · Epsilon" && !cancelada.links.length, cancelada);

        const carrega = await cartao(7);
        confere("carrega hoje, entrega amanhã: o topo é o horário do carregamento, e embaixo o que fazer hoje e o dia e a hora da entrega",
            carrega.curto === "16:00 | Entrega | › | 🚜 WAD16012 | 🏢 Zeta | 📦 Hoje: carregar na W Rental · Entrega: Amanhã, 07:00 | Carregar | Descarregar | Canhoto" &&
            carrega.topo.startsWith("‹ Hoje | 16:00 · Entrega | Hoje · ") &&
            carrega.texto.startsWith(`📦 Hoje: carregar na W Rental | 📅 Entrega: Amanhã · ${ddmm(dia(1))} · ${semana(dia(1))} · 07:00 | 🚜 Equipamento: WAD16012`) &&
            !carrega.texto.includes("Carrega na W Rental:"), [carrega.curto, carrega.topo, carrega.texto]);
        const botoesDoCarrega = await passosDo(7);
        confere("carrega hoje, entrega amanhã: todos os passos, nenhum botão some (ele pode entregar antes do dia)",
            JSON.stringify(botoesDoCarrega) === JSON.stringify(["Carregando na W Rental: 📷 Tirar foto", "Descarregando no cliente: 📷 Tirar foto", "Canhoto assinado: 📝 Foto do canhoto"]), botoesDoCarrega);
        confere("a de hoje não repete o dia", !entrega.texto.includes("📅 Entrega"), entrega.texto);
        const linhaCarregamento = await pagina.evaluate((dias) => [
            { id: 1, data: dias[0], tipo: "Entrega", data_carregamento: dias[0], horario_carregamento: "07:00" },
            { id: 2, data: dias[0], tipo: "Entrega", data_carregamento: dias[1], horario_carregamento: "16:00" }
        ].map(e => !!cartaoEntregaMotorista(e, dias[0]).querySelector(".linha-carregamento")), [dia(0), dia(-1)]);
        confere("o carregamento de hoje para a entrega de hoje aparece; o de ontem (já feito) não", JSON.stringify(linhaCarregamento) === "[true,false]", linhaCarregamento);

        // ---------- o cartão curto e o serviço da vez ----------
        const curtos = await pagina.$$eval("#listaMotorista .cartao-servico", l => l.map(c => ({
            id: c.dataset.id,
            passos: [...c.querySelectorAll(".resumo-servico .passo-curto")].map(p => p.textContent + (p.classList.contains("proximo") ? "*" : "")),
            daVez: c.querySelector(".proximo-passo-lista")?.textContent || "",
            borda: c.classList.contains("da-vez")
        })));
        const daVez = curtos.filter(c => c.daVez);
        confere("o serviço da vez (o 1º do dia com o que fazer) é o único com o botão do próximo passo",
            daVez.length === 1 && daVez[0].id === "3" && daVez[0].daVez === "📷 Foto carregando no cliente" && daVez[0].borda && curtos.filter(c => c.borda).length === 1, curtos);
        confere("os passos no cartão curto, o próximo aceso: na troca, os da máquina nova, os da antiga e o canhoto",
            JSON.stringify(curtos.find(c => c.id === "2").passos) === JSON.stringify(["Carregar a nova*", "Descarregar a nova", "Carregar a antiga", "Descarregar a antiga", "Canhoto"]), curtos.find(c => c.id === "2"));
        confere("a que carrega hoje para entregar amanhã: todos os passos, o carregar aceso", JSON.stringify(curtos.find(c => c.id === "7").passos) === '["Carregar*","Descarregar","Canhoto"]', curtos.find(c => c.id === "7"));
        // carregou na véspera: o resto não chama (✓ Feito por hoje) até ele fazer outro passo (aí está
        // entregando antes do dia, e segue)
        const vespera = await pagina.evaluate(() => {
            const guardadas = fotosMotorista.get(7);
            const entrega = entregaDoMotorista(7);
            const foto = (marca) => ({ id: marca, agendamento_id: 7, tipo: "maquina", caminho: `7/maquina-${marca}-1735000000000-a1.jpg` });
            fotosMotorista.set(7, [foto("carga")]);
            const carregou = { proximo: proximoPassoServico(entrega), situacao: situacaoSemPasso(entrega) };
            fotosMotorista.set(7, [foto("carga"), foto("descarga")]);
            const descarregou = proximoPassoServico(entrega)?.tipo || null;
            if(guardadas) fotosMotorista.set(7, guardadas); else fotosMotorista.delete(7);
            return { ...carregou, descarregou };
        });
        confere("carregou na véspera: o botão não chama para entregar (✓ Feito por hoje); descarregou antes do dia, chama o canhoto",
            vespera.proximo === null && vespera.situacao === "✓ Feito por hoje" && vespera.descarregou === "canhoto", vespera);
        const [camera] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click(".proximo-passo-lista")]);
        const campoCamera = await camera.element().evaluate(c => c.getAttribute("capture"));
        await camera.setFiles([]);
        confere("o botão do serviço da vez já abre a câmera (sem abrir o serviço)", campoCamera === "environment" && !(await pagina.$(".cartao-servico.aberto")), campoCamera);

        // ---------- o serviço aberto: o ‹, o voltar do celular e o Esc fecham ----------
        const servicoAberto = () => pagina.evaluate(() => {
            const aberto = document.querySelector(".cartao-servico.aberto");
            const caixa = aberto?.getBoundingClientRect();
            return { id: aberto?.dataset.id || null, corpo: document.body.classList.contains("servico-aberto"), historia: history.state?.servicoMotorista || null,
                papel: aberto?.getAttribute("role") || "", tela: caixa ? [caixa.top, caixa.left, caixa.width, caixa.height].map(Math.round).join(",") : "" };
        });
        const fechado = () => esperar(pagina, () => !document.querySelector(".cartao-servico.aberto") && !document.body.classList.contains("servico-aberto") && !history.state?.servicoMotorista);
        await pagina.click('.cartao-servico[data-id="1"] .abrir-servico-motorista');
        const aberto = await servicoAberto();
        confere("tocar no cartão abre o serviço na tela toda, com um passo no histórico", aberto.id === "1" && aberto.corpo && aberto.historia === 1 && aberto.papel === "dialog" && aberto.tela === "0,0,1300,900", aberto);
        await pagina.evaluate(() => history.back());
        confere("o voltar do celular fecha e fica na lista", await fechado(), await servicoAberto());
        await pagina.click('.cartao-servico[data-id="1"] .abrir-servico-motorista');
        await pagina.click('.cartao-servico[data-id="1"] .btn-voltar-servico');
        confere("o ‹ também fecha (e tira o passo do histórico)", await fechado(), await servicoAberto());
        await pagina.click('.cartao-servico[data-id="2"] .abrir-servico-motorista');
        await pagina.keyboard.press("Escape");
        confere("o Esc também", await fechado(), await servicoAberto());
        await pagina.evaluate(() => { abrirServicoMotorista(1); fecharServicoMotorista(); abrirServicoMotorista(2); });
        await pagina.waitForTimeout(300);
        confere("fechar um e abrir outro na hora (o voltar chega depois): o outro fica aberto, com o passo dele", JSON.stringify(await servicoAberto()) === JSON.stringify({ ...aberto, id: "2", historia: 2 }), await servicoAberto());
        await pagina.evaluate(() => history.back());
        await fechado();

        // nada de valores na lista (a função nem manda; a página também não procura)
        const tudo = await textoLista(pagina);
        confere("sem frete, card, e-mail, pagamento ou proposta na tela", !/R\$|CARD|Financeiro|Pagamento|Proposta/i.test(tudo), tudo.match(/R\$|CARD|Financeiro|Pagamento|Proposta/i));

        // ---------- recarga ----------
        const quantasCargas = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length);
        await pagina.evaluate(() => window.__ouvintes.forEach(aviso => aviso({})));
        confere("a agenda avisou que mudou: recarrega", await esperar(pagina, () => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length === 2), await quantasCargas());
        await pagina.evaluate(() => { for(let i = 0; i < 3; i++) window.__ouvintes.forEach(aviso => aviso({})); });
        await pagina.waitForTimeout(1200);
        confere("vários avisos seguidos: uma recarga só", (await quantasCargas()) === 3, await quantasCargas());
        await pagina.click("#btnAtualizarMotorista");
        confere("↻ Atualizar recarrega", await esperar(pagina, () => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length === 4), await quantasCargas());

        // voltar para a aba (recarga-viva.js): só recarrega se a última carga foi há mais de 30 s ou se chegou aviso com ela escondida
        const aba = (visivel) => pagina.evaluate((v) => {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v ? "visible" : "hidden" });
            Object.defineProperty(document, "hidden", { configurable: true, get: () => !v });
            document.dispatchEvent(new Event("visibilitychange"));
        }, visivel);
        await aba(false);
        await aba(true);
        await pagina.waitForTimeout(300);
        confere("voltar para a aba logo depois de carregar: não recarrega", (await quantasCargas()) === 4, await quantasCargas());
        await aba(false);
        await pagina.evaluate(() => { ultimaCargaMotorista = Date.now() - 31000; });
        await aba(true);
        confere("voltar com a última carga há mais de 30 s: recarrega", await esperar(pagina, () => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length === 5), await quantasCargas());
        await aba(false);
        await pagina.evaluate(() => window.__ouvintes.forEach(aviso => aviso({})));
        await pagina.waitForTimeout(1200);
        confere("aba escondida: o aviso da agenda espera a volta", (await quantasCargas()) === 5, await quantasCargas());
        await aba(true);
        confere("e recarrega ao voltar", await esperar(pagina, () => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length === 6), await quantasCargas());
        // (a recarga de tempo em tempo em si: teste-recarga-viva.js)
        const recargaSozinha = await pagina.evaluate(() => ({ ms: recargaMotorista.intervaloMs(), soMexendo: recargaMotorista.soMexendo }));
        confere("e busca de novo de minuto em minuto, mesmo sem ele mexer (o celular no painel do caminhão)",
            recargaSozinha.ms === 60000 && recargaSozinha.soMexendo === false, recargaSozinha);

        // o sinal caiu e voltou: tenta de novo sozinho (banco.js) e a lista vem, sem aviso
        await pagina.evaluate(() => { window.__antes = window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length; window.__modoRpc = "falha-uma-vez"; $("toast").innerText = ""; });
        await pagina.click("#btnAtualizarMotorista");
        const voltou = await esperar(pagina, () => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length === window.__antes + 2 && !cargaMotoristaAndando, 8000);
        confere("o sinal caiu e voltou: tenta de novo sozinho e a lista vem, sem aviso", voltou && (await pagina.$$(".entrega-motorista")).length === 6 && !(await pagina.innerText("#toast")).includes("Não deu"), await quantasCargas());

        // falhou com a lista na tela (também nas duas novas tentativas, 1 s e 3 s depois): ela fica e avisa
        await pagina.evaluate(() => { window.__antes = window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length; window.__modoRpc = "erro"; });
        await pagina.click("#btnAtualizarMotorista");
        await esperar(pagina, () => document.querySelector("#toast")?.innerText.includes("Não deu para atualizar"), 10000);
        confere("sem internet: a lista fica e aparece o aviso", (await pagina.$$(".entrega-motorista")).length === 6 && (await pagina.innerText("#toast")).includes("Não deu para atualizar as entregas"), await pagina.innerText("#toast"));
        confere("sem internet: tenta mais duas vezes antes de avisar", await pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length - window.__antes) === 3, await quantasCargas());

        // celular: cabe na tela, botões de toque
        await pagina.evaluate(() => { window.__modoRpc = "normal"; });
        await pagina.setViewportSize({ width: 390, height: 844 });
        await pagina.waitForTimeout(200);
        const celular = await pagina.evaluate(() => {
            const lista = document.documentElement.scrollWidth > document.documentElement.clientWidth;
            abrirServicoMotorista(4);
            return {
                rola: lista || document.documentElement.scrollWidth > document.documentElement.clientWidth,
                locais: getComputedStyle(document.querySelector('.entrega-motorista[data-id="4"] .locais-motorista')).gridTemplateColumns.split(" ").length,
                botao: document.querySelector('.entrega-motorista[data-id="4"] .link-mapa').getBoundingClientRect().height
            };
        });
        confere("celular: nada rola para o lado (na lista e no serviço aberto), um local embaixo do outro", !celular.rola && celular.locais === 1, celular);
        confere("celular: botões com altura para o dedo", celular.botao >= 32, celular);
        // (sem o aviso do teste de sem internet por cima)
        const semToast = async () => { await pagina.evaluate(() => document.getElementById("toast")?.classList.remove("show")); await pagina.waitForTimeout(350); };
        await semToast();
        await pagina.screenshot({ path: path.join(saida, "motorista-servico.png") });

        // a recarga com o serviço aberto: ele fica aberto, na mesma rolagem; o que sai da lista fecha
        const rolagem = () => pagina.evaluate(() => document.querySelector('.cartao-servico[data-id="4"].aberto .detalhe-servico')?.scrollTop ?? -1);
        await pagina.evaluate(() => { document.querySelector('.cartao-servico[data-id="4"] .detalhe-servico').scrollTop = 150; });
        const antesDaRecarga = await rolagem();
        await pagina.evaluate(() => carregarEntregasMotorista());
        confere("a recarga com o serviço aberto: fica aberto, na mesma rolagem", antesDaRecarga > 0 && (await rolagem()) === antesDaRecarga &&
            (await servicoAberto()).historia === 4, [antesDaRecarga, await rolagem()]);
        await pagina.evaluate(() => {
            window.__rpcDeAntes = window.__respostaRpc;
            window.__respostaRpc = (args) => { const r = window.__rpcDeAntes(args); return { ...r, data: { ...r.data, entregas: r.data.entregas.filter(e => e.id !== 4) } }; };
            return carregarEntregasMotorista();
        });
        confere("o serviço aberto que sai da lista (passado para outro, cancelado) fecha", await fechado(), await servicoAberto());
        await pagina.evaluate(() => { window.__respostaRpc = window.__rpcDeAntes; return carregarEntregasMotorista(); });
        await pagina.screenshot({ path: path.join(saida, "motorista-celular.png"), fullPage: true });

        // ---------- 🕘 Anteriores ----------
        await pagina.click('.vista-motorista[data-arg="anteriores"]');
        confere("🕘 Anteriores: o botão acende", JSON.stringify(await vistas()) === JSON.stringify([["📋 Hoje", "false"], ["📅 Próximos", "false"], ["🕘 Anteriores", "true"]]), await vistas());
        confere("🕘 Anteriores: as concluídas de hoje e os dias que passaram, o mais recente primeiro",
            JSON.stringify(await titulosDias()) === JSON.stringify([`Hoje · ${ddmm(dia(0))} · ${semana(dia(0))}`, `${ddmm(dia(-2))} · ${semana(dia(-2))}`]) &&
            JSON.stringify(await idsNaTela()) === '["8","6"]', [await titulosDias(), await idsNaTela()]);
        const antiga = await cartao(6);
        confere("🕘 Anteriores: o Concluído aparece e dá para pôr foto (o canhoto que faltou)", antiga.curto.startsWith("09:00 | Coleta | Concluído | ›") && antiga.status.includes("status-concluido") &&
            antiga.topo.startsWith("‹ Anteriores | 09:00 · Coleta | ") && antiga.barra === "✅ Serviço concluído" &&
            JSON.stringify(await passosDo(6)) === JSON.stringify(["Carregando no cliente: 📷 Tirar foto", "Descarregando na W Rental: 📷 Tirar foto"]), antiga);
        await semToast();
        await pagina.screenshot({ path: path.join(saida, "motorista-anteriores.png"), fullPage: true });
        await pagina.click("#btnAtualizarMotorista");
        await esperar(pagina, () => !cargaMotoristaAndando);
        confere("🕘 Anteriores: continua escolhido depois do ↻ Atualizar", JSON.stringify(await idsNaTela()) === '["8","6"]', await idsNaTela());
        confere("🕘 Anteriores: sem nenhum, avisa até quantos dias mostra", await pagina.evaluate(() =>
            listaAnterioresMotorista([], dataISO(0))[0].textContent === `Nenhum frete seu nos últimos ${textoConfiguracao("DIAS_ANTERIORES_MOTORISTA")}.`));
        await pagina.click('.vista-motorista[data-arg="hoje"]');
        confere("📋 Hoje: volta para as pendências", JSON.stringify(await idsNaTela()) === JSON.stringify(ids) && (await vistas())[0][1] === "true", await idsNaTela());

        await contexto.close();
    }

    // ---------- os avisos ----------
    {
        const { contexto, pagina } = await abrir("motorista.html", { resposta: "sem-motorista" });
        await esperar(pagina, () => !document.querySelector("#listaMotorista").innerText.includes("Carregando"));
        confere("login sem motorista ligado: avisa para falar com o admin", (await textoLista(pagina)).includes("Este login ainda não está ligado a um motorista"), await textoLista(pagina));
        await contexto.close();
    }

    {
        const { contexto, pagina } = await abrir("motorista.html", { resposta: "vazio" });
        await esperar(pagina, () => !document.querySelector("#listaMotorista").innerText.includes("Carregando"));
        confere("sem entrega hoje (só as de antes): avisa", (await textoLista(pagina)) === "Nenhuma entrega sua para hoje.", await textoLista(pagina));
        await pagina.click('.vista-motorista[data-arg="anteriores"]');
        confere("e as de antes estão no 🕘 Anteriores", JSON.stringify(await pagina.$$eval(".entrega-motorista", l => l.map(c => c.dataset.id))) === '["6"]');
        await contexto.close();
    }

    {
        const { contexto, pagina } = await abrir("motorista.html", { resposta: "erro" });
        // depois das duas novas tentativas (1 s e 3 s)
        await esperar(pagina, () => !document.querySelector("#listaMotorista").innerText.includes("Carregando"), 10000);
        confere("sem internet ao abrir: avisa e o ↻ Atualizar continua", (await textoLista(pagina)).includes("Não deu para carregar as entregas") && !(await pagina.isDisabled("#btnAtualizarMotorista")), await textoLista(pagina));
        await contexto.close();
    }

    {
        const { contexto, pagina } = await abrir("motorista.html", { resposta: "sem-sql" });
        await esperar(pagina, () => !document.querySelector("#listaMotorista").innerText.includes("Carregando"));
        confere("sem o SQL no banco: diz o que falta", (await textoLista(pagina)).includes("Falta rodar no Supabase o SQL do login de motorista"), await textoLista(pagina));
        await contexto.close();
    }

    // ---------- admin: ver como o motorista ----------
    {
        const { contexto, pagina, erros } = await abrir("motorista.html", { admin: true });
        await esperar(pagina, () => !document.querySelector("#listaMotorista").innerText.includes("Carregando"));

        confere("admin: abre sem erro", erros.length === 0, erros);
        confere("admin: o Ver como aparece com os motoristas", await pagina.isVisible("#motoristaVerComo") &&
            JSON.stringify(await pagina.$$eval("#motoristaVerComoSelect option", l => l.map(o => o.innerText))) === JSON.stringify(["Escolha o motorista", "Pedro Souza · Beta Cargas", "João Silva · Transportes Alfa"]));
        confere("admin: sem escolher, pede para escolher (e não consulta)", (await textoLista(pagina)).includes("Escolha um motorista acima") &&
            (await pagina.evaluate(() => (window.__rpcs || []).filter(([nome]) => nome === "entregas_motorista").length)) === 0, await textoLista(pagina));

        await pagina.selectOption("#motoristaVerComoSelect", "8");
        await esperar(pagina, () => document.querySelector("#motoristaQuem").innerText.includes("Pedro"));
        const pedido = await pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").pop());
        confere("admin: escolher pede as entregas daquele motorista", JSON.stringify(pedido[1]) === '{"p_motorista_id":8}' && (await pagina.innerText("#motoristaQuem")) === "Pedro Souza · Beta Cargas", pedido);
        confere("admin: a escolha fica guardada no aparelho", (await pagina.evaluate(() => localStorage.getItem("motoristaVerComo"))) === "8");

        await contexto.close();
    }

    {
        const { contexto, pagina } = await abrir("motorista.html", { admin: true, verComo: 7 });
        await esperar(pagina, () => document.querySelectorAll(".entrega-motorista").length > 0);
        confere("admin: abrir de novo já mostra o motorista guardado", (await pagina.inputValue("#motoristaVerComoSelect")) === "7" && (await pagina.innerText("#motoristaQuem")) === "João Silva · Transportes Alfa");
        await contexto.close();
    }

    // ---------- Admin: o Motorista no cartão do usuário ----------
    {
        const { contexto, pagina, erros } = await abrir("admin.html", { admin: true });
        await esperar(pagina, () => document.querySelectorAll("#corpoAdmin select.select-motorista-admin optgroup").length > 0);

        confere("Admin: abre sem erro", erros.length === 0, erros);

        const par = await pagina.evaluate(() => {
            const caixa = document.querySelector('#corpoAdmin .cartao-usuario-admin input[title="Minhas entregas (motorista)"]');
            const junto = caixa?.closest(".par-terceiro-admin");
            return { nome: caixa?.closest(".chip-admin").innerText.trim(), escolha: junto?.querySelector(".escolha-admin")?.innerText.split("\n")[0].trim(), lista: !!junto?.querySelector("select.select-motorista-admin") };
        });
        confere("Admin: o botão Minhas entregas e o Motorista logo depois", par.nome === "Minhas entregas" && par.escolha === "Motorista" && par.lista, par);

        const linha = (email) => pagina.locator("#corpoAdmin .cartao-usuario-admin", { hasText: email }).locator("select.select-motorista-admin");
        const grupos = await linha("joao@").evaluate(s => [...s.querySelectorAll("optgroup")].map(g => `${g.label}: ${[...g.querySelectorAll("option")].map(o => o.innerText).join(", ")}`));
        confere("Admin: os motoristas separados por transportadora", JSON.stringify(grupos) === JSON.stringify(["Beta Cargas: Pedro Souza", "Transportes Alfa: João Silva"]), grupos);
        confere("Admin: sem motorista, fica o —", (await linha("joao@").inputValue()) === "");
        confere("Admin: motorista fora do cadastro não some", (await linha("ana@").evaluate(s => s.selectedOptions[0].innerText)) === "Motorista nº 99 (fora do cadastro)");

        await linha("joao@").selectOption("7");
        await esperar(pagina, () => (window.__updates || []).length === 1);
        confere("Admin: escolher salva o motorista do login", JSON.stringify(await pagina.evaluate(() => window.__updates)) === '[{"motorista_id":7}]');

        await linha("ana@").selectOption("8");
        await esperar(pagina, () => document.querySelector("#toast")?.innerText.includes("Marque também"));
        confere("Admin: sem a caixinha Minhas entregas, lembra de marcar", (await pagina.innerText("#toast")).includes("Marque também \"Minhas entregas (motorista)\""), await pagina.innerText("#toast"));

        await linha("joao@").selectOption("");
        await esperar(pagina, () => (window.__updates || []).length === 3);
        confere("Admin: o — tira o motorista", JSON.stringify((await pagina.evaluate(() => window.__updates))[2]) === '{"motorista_id":null}');

        await pagina.evaluate(() => { window.__falharUpdate = true; });
        await linha("joao@").selectOption("8");
        await esperar(pagina, () => (window.__updates || []).length === 4);
        await pagina.waitForTimeout(100);
        confere("Admin: não salvou, volta para o que estava", (await linha("joao@").inputValue()) === "", await linha("joao@").inputValue());

        await pagina.screenshot({ path: path.join(saida, "motorista-admin.png") });
        await contexto.close();
    }

    {
        const { contexto, pagina, erros } = await abrir("admin.html", { admin: true, semColuna: true });
        await esperar(pagina, () => document.querySelectorAll("#corpoAdmin .cartao-usuario-admin").length === 2);
        const selects = await pagina.$$eval("#corpoAdmin select.select-motorista-admin", l => l.map(s => s.disabled));
        confere("Admin sem o SQL: os usuários aparecem e o Motorista fica desligado", erros.length === 0 && selects.length === 2 && selects.every(Boolean), { erros, selects });
        const caixa = pagina.locator("#corpoAdmin .cartao-usuario-admin", { hasText: "ana@" }).locator('input[title="Leads"]');
        await caixa.check();
        await esperar(pagina, () => (window.__updates || []).length === 1);
        const enviado = await pagina.evaluate(() => window.__updates[0]);
        confere("Admin sem o SQL: marcar acesso continua salvando (sem a coluna)", !("motorista_id" in enviado) && (await caixa.isChecked()), enviado);
        await contexto.close();
    }

    await navegador.close();

    console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos ok");
    process.exit(falhas ? 1 : 0);
})();
