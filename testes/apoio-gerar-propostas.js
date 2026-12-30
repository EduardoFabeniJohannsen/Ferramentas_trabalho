// Apoio dos testes da fila "Gerar no Zoho" (o 📤 Mandar para gerar e as Minhas mandadas da tela de
// propostas, e a página da fila): o Supabase simulado da tabela propostas_gerar, com o que o gatilho
// do banco faz (quem gerou, quem está gerando, o Nº do Zoho), o login falso, o servidor das páginas
// de site/, o relógio parado em AGORA e as funções de sempre. Nada aqui toca o Supabase de produção.
// Uso:
//
//   const { iniciar, proposta } = require("./apoio-gerar-propostas.js");
//   iniciar(async ({ abrir, confere, esperar, toast }) => {
//       const { pagina } = await abrir("gerar-propostas.html", [proposta(1, "Alfa", "2026-12-09T12:00:00Z")]);
//       confere("abre", await pagina.isVisible(".cartao-gerar"));
//   });
//
// O nome da página fica escrito em cada teste: o `npm test -- --mudados` liga o teste à página por
// ele. No fim, fecha o Chrome e mostra "todos ok" ou quantas falhas.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const { LINHAS_REGRAS_COMERCIAIS } = require("./dados-regras-comerciais.js");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// 14:00 em São Paulo
const AGORA = "2026-12-09T17:00:00Z";

// erros do console que não contam (arquivo de propósito ausente). O que falta SQL vai como aviso
// (console.warn), não como erro: conferir isso é parte dos testes
const ERROS_IGNORADOS = /404|ERR_FAILED/;

// window.__fila: a tabela propostas_gerar. O que o site fez: __inseridos, __updates, __exclusoes,
// __consultas (os filtros de cada leitura da tabela) e __avisos (o canal, que repete o aviso para
// quem escuta, como o self: true). O banco: __login (quem está logado), __erroInsert e __erroFila
// (o erro que devolve), __semExcluir (sem a policy de excluir: não apaga e não dá erro),
// __semColunasNovas (antes do SQL do Nº do Zoho e do ✋: gravar essas colunas dá erro) e
// __semEditar (antes do SQL do ✏️ Editar: mudar cliente, textos ou dados dá erro de permissão).
// A regras_comerciais devolve as regras de mentira (dados-regras-comerciais.js), para a tela de
// propostas. O som (Web Audio) também é de mentira: cada nota tocada vai para window.__notas (a frequência do
// começo). Como no navegador, ele nasce parado ("suspended") e liga no resume() do primeiro clique;
// __somLiberado faz ele nascer tocando (a aba recarregou sozinha depois de um clique: o Chrome deixa).
const clienteFalso = `
window.supabase = { createClient(){
    window.__fila = window.__fila || [];
    window.__login = window.__login || { id: "u1", email: "eu@t" };
    window.__inseridos = [];
    window.__updates = [];
    window.__exclusoes = [];
    window.__consultas = [];
    window.__avisos = [];
    const COLUNAS_NOVAS = ["numero_zoho", "gerando_em", "gerando_por"];
    const agora = () => new Date().toISOString();
    // o gatilho propostas_gerar_marcar
    const gatilho = (linha, valores) => {
        if("gerada_em" in valores){
            linha.gerada_em = valores.gerada_em ? agora() : null;
            linha.gerada_por = valores.gerada_em ? window.__login.email : null;
            if(valores.gerada_em){ linha.gerando_em = null; linha.gerando_por = null; }
        }
        if("gerando_em" in valores){
            linha.gerando_em = valores.gerando_em ? agora() : null;
            linha.gerando_por = valores.gerando_em ? window.__login.email : null;
        }
        if("numero_zoho" in valores) linha.numero_zoho = String(valores.numero_zoho || "").trim() || null;
        // a correção do ✏️ Editar
        ["cliente", "textos", "dados"].filter(coluna => coluna in valores).forEach(coluna => { linha[coluna] = valores[coluna]; });
    };
    const consulta = (tabela) => {
        const estado = { filtros: [] };
        const filtradas = () => window.__fila.filter(item => estado.filtros.every(([coluna, valor]) => (item[coluna] ?? null) === valor));
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    const id = (estado.filtros.find(([coluna]) => coluna === "id") || [])[1];
                    if(estado.insert){
                        window.__inseridos.push({ tabela, linha: JSON.parse(JSON.stringify(estado.insert)) });
                        if(window.__erroInsert) return ok({ data: null, error: window.__erroInsert });
                        if(tabela === "propostas_gerar") window.__fila.push({ ...estado.insert, id: 100 + window.__inseridos.length, criado_em: agora(), usuario_id: window.__login.id, usuario_email: window.__login.email, gerada_em: null, gerada_por: null });
                        return ok({ data: null, error: null });
                    }
                    if(estado.excluir){
                        window.__exclusoes.push({ tabela, id });
                        const indice = window.__semExcluir ? -1 : window.__fila.findIndex(item => item.id === id);
                        if(indice >= 0) window.__fila.splice(indice, 1);
                        return ok({ data: indice >= 0 ? [{ id }] : [], error: null });
                    }
                    if(estado.update){
                        // uma cópia, como vai pela rede (mexer no objeto depois não muda o que foi)
                        window.__updates.push({ tabela, valores: JSON.parse(JSON.stringify(estado.update)), id });
                        const nova = Object.keys(estado.update).find(coluna => COLUNAS_NOVAS.includes(coluna));
                        if(window.__semColunasNovas && nova) return ok({ data: null, error: { code: "PGRST204", message: "Could not find the '" + nova + "' column of 'propostas_gerar' in the schema cache" } });
                        const correcao = ["cliente", "textos", "dados"].some(coluna => coluna in estado.update);
                        if(window.__semEditar && correcao) return ok({ data: null, error: { code: "42501", message: "permission denied for table propostas_gerar" } });
                        const linha = window.__fila.find(item => item.id === id);
                        if(linha) gatilho(linha, estado.update);
                        return ok({ data: null, error: null });
                    }
                    if(tabela === "regras_comerciais") return ok({ data: ${JSON.stringify(LINHAS_REGRAS_COMERCIAIS)}, error: null });
                    if(tabela !== "propostas_gerar") return ok({ data: [], error: null, count: 0 });
                    window.__consultas.push(estado.filtros.slice());
                    if(window.__erroFila) return ok({ data: null, error: window.__erroFila, count: null });
                    let linhas = filtradas();
                    if(estado.ordem){
                        const [coluna, crescente] = estado.ordem;
                        linhas.sort((a, b) => String(a[coluna]).localeCompare(String(b[coluna])) * (crescente ? 1 : -1));
                    }
                    if(estado.limite) linhas = linhas.slice(0, estado.limite);
                    return ok({ data: JSON.parse(JSON.stringify(linhas)), error: null, count: linhas.length });
                };
                if(nome === "insert") return (valor) => { estado.insert = valor; return q; };
                if(nome === "update") return (valor) => { estado.update = valor; return q; };
                if(nome === "delete") return () => { estado.excluir = true; return q; };
                if(nome === "eq" || nome === "is") return (coluna, valor) => { estado.filtros.push([coluna, valor]); return q; };
                if(nome === "order") return (coluna, opcoes) => { estado.ordem = [coluna, opcoes?.ascending !== false]; return q; };
                if(nome === "limit") return (limite) => { estado.limite = limite; return q; };
                return () => q;
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: (nome) => {
            const ouvintes = [];
            return {
                on(tipo, filtro, funcao){ ouvintes.push([filtro.event, funcao]); return this; },
                subscribe(aviso){ if(aviso) aviso("SUBSCRIBED"); return this; },
                send: async (mensagem) => { window.__avisos.push([nome, mensagem.event]); ouvintes.filter(([evento]) => evento === mensagem.event).forEach(([, funcao]) => funcao()); return "ok"; },
                track: async () => "ok", untrack: async () => "ok", presenceState: () => ({})
            };
        },
        auth: {
            getSession: async () => ({ data: { session: { user: window.__login } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(arquivo){ return String(arquivo || "").replace(/\\.html$/i, "").toLowerCase(); }
function nomeArquivoAtual(){ return location.pathname.split("/").pop(); }`;

const TIPOS_ARQUIVO = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };


// a tela da proposta como o 📤 Mandar para gerar guarda (dadosDaTelaProposta), para o 📄 Abrir
const telaDe = (cliente, extra = {}) => ({
    nomeCliente: cliente, periodo: "28", periodos: "", cidade: "Brusque", valorFrete: "500,00",
    contatoGerar: "", observacaoGerar: "", freteBonificado: "", formaPagamento: "", prazoPagamento: "",
    pagamentoClienteNovoPadrao: true, locacaoComplementarAtiva: false, bitributacaoAtiva: true,
    valorDiariaAtivo: false, emojisAtivo: true, cidadeSaida: "ITAJAI", separarPagamentoAtivo: false,
    freteNoTotalAtivo: false, aprovacaoCadastralAtiva: true,
    equipamentos: [{ modelo: "WAE18", quantidade: "2", valorTabelaManual: "", percentual: "", valorDesejado: "", totalComSeguro: "" }],
    ...extra
});


// uma linha da propostas_gerar, mandada pela Ana (u2)
const proposta = (id, cliente, criado, extra = {}) => ({
    id, criado_em: criado, usuario_id: "u2", usuario_email: "ana@exemplo.com", cliente, cidade: "Brusque", valor_total: 1100,
    gerada_em: null, gerada_por: null, numero_zoho: null, gerando_em: null, gerando_por: null,
    textos: { oportunidade: `${cliente.toUpperCase()}_09/12/2026`, propostaZoho: `${cliente.toUpperCase()}_WAE18_28 DIAS`, frete: "- Frete entrega: R$ 500,00 - ITAJAI x BRUSQUE", faturamento: "Boleto, prazo de 30 dias.", zap: `*🟡 Modelo: WAE18*\nProposta de ${cliente}` },
    dados: { dias: 28, multiplicador: 1, frete: 500, cidadeSaida: "Itajaí", configuracoes: {}, equipamentos: [{ modelo: "WAE18", quantidade: 1, valorTabela: 1100, valorFinal: 1000 }] },
    ...extra
});


// a linha antes do SQL do Nº do Zoho e do ✋ (sem as colunas novas)
const semColunasNovas = (linha) => {
    const copia = { ...linha };
    delete copia.numero_zoho;
    delete copia.gerando_em;
    delete copia.gerando_por;
    return copia;
};


function iniciar(corpo){

    let falhas = 0;

    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    let navegador = null;

    (async () => {

        navegador = await chromium.launch({ channel: "chrome", headless: true });

        // extra vai para o window antes da página (ex: __login, __erroFila)
        const abrir = async (arquivo, fila, { tela = { width: 1400, height: 900 }, extra = {}, agora = AGORA } = {}) => {
            const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo" });
            await contexto.clock.setFixedTime(agora);
            await contexto.route("**/*", (rota) => {
                const url = new URL(rota.request().url());
                if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
                if(url.hostname !== "gerar.test") return rota.abort();
                if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
                const caminho = path.join(raiz, decodeURIComponent(url.pathname));
                if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
                return rota.fulfill({ contentType: TIPOS_ARQUIVO[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
            });
            // roda de novo a cada página aberta no contexto (o 📄 Abrir leva para a propostas.html)
            await contexto.addInitScript(([fila, extra]) => {
                window.__fila = JSON.parse(JSON.stringify(fila));
                Object.assign(window, extra);
                window.__copiado = null;
                Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (texto) => { window.__copiado = texto; } } });
                // o som de mentira (gerar-som.js): cada nota tocada entra em __notas
                window.__notas = [];
                window.AudioContext = class {
                    constructor(){ this.state = window.__somLiberado ? "running" : "suspended"; this.currentTime = 0; this.destination = {}; window.__audios = (window.__audios || 0) + 1; }
                    resume(){ if(this.state !== "running"){ this.state = "running"; this.onstatechange?.(); } return Promise.resolve(); }
                    createOscillator(){
                        const nota = { type: "", frequency: { setValueAtTime: (valor) => { nota.hz = valor; }, exponentialRampToValueAtTime: (valor) => { nota.ate = valor; } }, connect: (no) => no, stop(){} };
                        nota.start = () => window.__notas.push(nota.hz);
                        return nota;
                    }
                    createGain(){ return { gain: { setValueAtTime(){}, exponentialRampToValueAtTime(){} }, connect: (no) => no }; }
                };
            }, [fila, extra]);
            const pagina = await contexto.newPage();
            const erros = [];
            const avisos = [];
            pagina.on("pageerror", e => erros.push(e.message));
            pagina.on("console", m => {
                if(m.type() === "error" && !ERROS_IGNORADOS.test(m.text())) erros.push(m.text());
                if(m.type() === "warning") avisos.push(m.text());
            });
            await pagina.goto(`http://gerar.test/${arquivo}`);
            return { contexto, pagina, erros, avisos };
        };

        // espera a página (sem waitForFunction: a CSP bloqueia)
        const esperar = async (pagina, condicao, argumento) => {
            for(let vez = 0; vez < 60; vez++){
                if(await pagina.evaluate(condicao, argumento).catch(() => false)) return true;
                await pagina.waitForTimeout(50);
            }
            return false;
        };

        const toast = (pagina) => pagina.innerText("#toast");

        // a próxima pergunta (confirm/prompt): responde e devolve o texto
        const responder = (pagina, resposta) => new Promise(resolver => {
            pagina.once("dialog", async (dialogo) => {
                const texto = dialogo.message();
                if(resposta === false) await dialogo.dismiss();
                else await dialogo.accept(typeof resposta === "string" ? resposta : undefined);
                resolver(texto);
            });
        });

        const captura = (nome) => path.join(saida, nome);

        await corpo({ abrir, confere, esperar, toast, responder, captura });

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(async erro => {
        console.error(erro);
        await navegador?.close();
        process.exitCode = 1;
    });
}

module.exports = { iniciar, proposta, telaDe, semColunasNovas, AGORA };
