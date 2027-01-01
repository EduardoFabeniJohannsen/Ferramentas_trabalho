// Apoio dos testes da página Análise de movimentações (analise-movimentacoes.html, só admin), que
// eram um arquivo só: os agendamentos de outubro de 2026 (feitos à mão: os números esperados dos
// testes saem deles; vendedores, clientes e endereços inventados), o Supabase simulado que guarda
// cada consulta e responde a faixa pedida em .range(), o login falso de admin e as funções que leem
// a tela. abrir(tela, agendamentos, opcoes) abre a página numa janela nova (opcoes: celular, falha
// do banco, quantos agendamentos inventar) e devolve { contexto, pagina, erros }: cada parte confere
// os erros dela. No fim, fecha o Chrome e mostra "todos ok" ou quantas falhas. Nada aqui toca o
// Supabase de produção. Uso:
//
//   const { abrirAnaliseMovimentos, AGENDAMENTOS } = require("./apoio-analise-movimentacoes.js");
//   abrirAnaliseMovimentos(async ({ confere, abrir, definirPeriodo }) => {
//       const { contexto, pagina, erros } = await abrir({ width: 1400, height: 900 }, AGENDAMENTOS);
//       ...
//   });
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

// guarda cada consulta (tabela e chamadas) e responde a faixa pedida em .range()
const clienteFalso = `
window.__consultas = [];
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        window.__consultas.push({ tabela, chamadas });
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    if(tabela !== "agendamentos") return ok({ data: [], error: null });
                    if(window.__falhaBanco) return ok({ data: null, error: { message: "falhou", code: "500" } });
                    const faixa = chamadas.find(chamada => chamada[0] === "range");
                    const linhas = window.__agendamentos || [];
                    return ok({ data: faixa ? linhas.slice(faixa[1], faixa[2] + 1) : linhas, error: null });
                };
                return (...argumentos) => { chamadas.push([nome, ...argumentos]); return q; };
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "u1", email: "chefe@t" } } } }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async () => ({ data: null, error: null }) },
        storage: { from: () => ({}) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(true); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "analise-movimentacoes"; }
function nomeArquivoAtual(){ return "analise-movimentacoes.html"; }`;

// extra: plataforma_recolha, vendedor e os endereços (a cidade do cliente sai deles)
const ag = (id, data, tipo, status, plataforma, cliente, extra = {}) => ({
    id, data, tipo, status, plataforma, plataforma_recolha: null, cliente, ...extra
});

const ana = { vendedor: "Ana", destino_endereco: "Rua A, 1, Brusque/SC" };

// outubro/2026 (1º de outubro é quinta)
const AGENDAMENTOS = [
    ag(1, "2026-10-02", "Entrega", "Concluído", "WTE12045", "Construtora Alfa", ana),
    ag(2, "2026-10-02", "Entrega", "Concluído", "2x WTE12 + WAE15030", "Construtora Alfa", ana),
    // coleta: o cliente é a origem
    ag(3, "2026-10-03", "Coleta", "Confirmado", "WAE15030", "Beta Obras", { vendedor: "Bruno", origem_endereco: "Rua B, 2, Itajaí/SC", destino_endereco: "W Rental" }),
    // troca: vai uma, volta a recolha (o mesmo cliente escrito em minúsculas)
    ag(4, "2026-10-05", "Troca técnica", "Concluído", "WTE12050", "construtora alfa", { ...ana, plataforma_recolha: "WTE12045" }),
    ag(5, "2026-10-05", "Entrega", "Cancelado", "WTE12", "Gama"),
    // fora do saldo
    ag(6, "2026-10-07", "Transferência", "Concluído", "WAE15030", "Beta Obras", { vendedor: "Bruno", destino_endereco: "Rua C, 3, Gaspar/SC" }),
    ag(7, "2026-10-07", "Transferência entre unidades", "Concluído", "2x WTE14", "W Rental Joinville"),
    ag(8, "2026-10-08", "Frete frustrado", "Concluído", "WTE12", "Delta", { vendedor: "Carla", destino_endereco: "Rua D, Blumenau/SC" }),
    ag(13, "2026-10-14", "Manutenção terceirizada", "Concluído", "WTE12060", "Oficina Zeta", { destino_endereco: "Rua Z, Itajaí/SC" }),
    // fora do período de outubro (o banco simulado não filtra: a página confere também)
    ag(9, "2026-09-15", "Entrega", "Concluído", "WTE12", "Alfa"),
    // coleta sem máquina nem cliente: conta 1, "sem máquina informada"
    ag(10, "2026-10-09", "Coleta", "Concluído", "", ""),
    // o mesmo cliente com LTDA e espaço sobrando
    ag(11, "2026-10-10", "Coleta", "Concluído", "WTE12045 + WTE12050", " CONSTRUTORA  ALFA LTDA.", { vendedor: "Ana", origem_endereco: "Rua A, 1, Brusque/SC" }),
    ag(12, "2026-10-12", "Entrega", "Confirmado", "WAE15", "Beta Obras", { vendedor: "Bruno", destino_endereco: "Rua B, 2, Itajaí/SC" })
];

// os de cima e mais uma articulada diesel (cliente com acento) e uma telescópica diesel
const AGENDAMENTOS_FILTROS = [
    ...AGENDAMENTOS,
    ag(14, "2026-10-15", "Entrega", "Confirmado", "WAD16060", "Gama Metalúrgica", { vendedor: "Carla", destino_endereco: "Av. G, 7, Blumenau/SC" }),
    ag(15, "2026-10-16", "Coleta", "Concluído", "WTLD25010", "Beta Obras", { vendedor: "Bruno", origem_endereco: "Rua B, 2, Itajaí/SC", destino_endereco: "W Rental" })
];

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe
// { confere, abrir, esperar, definirPeriodo, resumo, tabela, captura }
function abrirAnaliseMovimentos(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    // fora do bloco: uma exceção no meio fecha o navegador (senão o processo fica preso)
    let navegador = null;

    return (async () => {

        navegador = await chromium.launch({ channel: "chrome", headless: true });

        const abrir = async (tela, agendamentos, opcoes = {}) => {
            // celular: como o iPhone (respeita a meta viewport e o toque)
            const contexto = await navegador.newContext({ viewport: tela, timezoneId: "America/Sao_Paulo", ...(opcoes.celular ? { isMobile: true, hasTouch: true } : {}) });
            await contexto.route("**/*", (rota) => {
                const url = new URL(rota.request().url());
                if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
                if(url.hostname !== "admin.test") return rota.abort();
                if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
                const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
                if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
                return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
            });
            await contexto.addInitScript(({ agendamentos, falha, quantos }) => {
                window.__agendamentos = quantos
                    ? Array.from({ length: quantos }, (_, i) => ({ id: i + 1, data: "2026-10-15", tipo: "Entrega", status: "Confirmado", plataforma: "WTE12", plataforma_recolha: null, cliente: `Cliente ${String(i % 20).padStart(2, "0")}` }))
                    : agendamentos;
                window.__falhaBanco = !!falha;
            }, { agendamentos, falha: opcoes.falha, quantos: opcoes.quantos });
            const pagina = await contexto.newPage();
            const erros = [];
            pagina.on("pageerror", e => erros.push(e.message));
            pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
            await pagina.goto("http://admin.test/analise-movimentacoes.html");
            await pagina.waitForSelector("#resumoMovimentos .cartao-resumo");
            return { contexto, pagina, erros };
        };

        // espera a página terminar (sem waitForFunction: a CSP da página bloqueia)
        const esperar = async (pagina, condicao, argumento) => {
            for(let vez = 0; vez < 60; vez++){
                if(await pagina.evaluate(condicao, argumento)) return true;
                await pagina.waitForTimeout(50);
            }
            return false;
        };

        const definirPeriodo = async (pagina, de, ate) => {
            await pagina.evaluate(([de, ate]) => {
                document.getElementById("movimentosDe").value = de;
                document.getElementById("movimentosAte").value = ate;
                document.getElementById("movimentosAte").dispatchEvent(new Event("change", { bubbles: true }));
            }, [de, ate]);
            await esperar(pagina, () => !carregandoMovimentos);
        };

        const resumo = (pagina) => pagina.$$eval(".cartao-resumo", cartoes => Object.fromEntries(cartoes.map(cartao => [
            cartao.querySelector(".cartao-titulo").innerText,
            [cartao.querySelector(".cartao-valor").innerText, cartao.querySelector(".cartao-detalhe")?.innerText || ""]
        ])));

        const tabela = (pagina, id) => pagina.$$eval(`#${id} tr`, linhas => linhas.map(linha => [...linha.cells].map(celula => celula.innerText.trim())));

        await corpo({ confere, abrir, esperar, definirPeriodo, resumo, tabela, captura });

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(async erro => {
        console.error(erro);
        await navegador?.close();
        process.exitCode = 1;
    });
}


module.exports = { abrirAnaliseMovimentos, AGENDAMENTOS, AGENDAMENTOS_FILTROS };
