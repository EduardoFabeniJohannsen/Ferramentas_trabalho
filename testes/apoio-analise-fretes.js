// Apoio dos testes da página Análise de fretes (analise-fretes.html, só admin), que eram um arquivo
// só: os agendamentos de outubro de 2026 e os do 1º semestre (feitos à mão: os números esperados
// dos testes saem deles), o Supabase simulado que guarda cada consulta e responde a faixa pedida em
// .range(), o login falso de admin e as funções que leem a tela. abrir(tela, agendamentos, opcoes)
// abre a página numa janela nova (opcoes: celular, falha do banco, quantos agendamentos inventar) e
// devolve { contexto, pagina, erros }: cada parte confere os erros dela. No fim, fecha o Chrome e
// mostra "todos ok" ou quantas falhas. Nada aqui toca o Supabase de produção. Uso:
//
//   const { abrirAnaliseFretes, AGENDAMENTOS } = require("./apoio-analise-fretes.js");
//   abrirAnaliseFretes(async ({ confere, abrir, definirPeriodo }) => {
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
function recursoDaPagina(){ return "analise-fretes"; }
function nomeArquivoAtual(){ return "analise-fretes.html"; }`;

const ag = (id, data, tipo, status, transportadora, plataforma, frete, conta, extra = {}) => ({
    id, data, tipo, status, transportadora, plataforma, frete, frete_conta: conta,
    frete_nossa: null, origem_endereco: "W Rental", destino_endereco: "", ...extra
});

// outubro/2026 (1º de outubro é quinta)
const AGENDAMENTOS = [
    ag(1, "2026-10-02", "Entrega", "Concluído", "Transp A", "WAE1520", 300, "nossa", { destino_endereco: "Rua X, 10, Centro, Brusque/SC", horario: "10:00", cliente: "Construtora Alfa", proposta: "712804", motorista: "João", origem_nome: "W Rental Itajaí", origem_endereco: "Av. Abrahão, 3455, Itajaí/SC", destino_nome: "Obra Alfa",
        ficha_locacao: "F-123", contrato_bid: true, vendedor: "Ana", nf_remessa: "88123", data_cobranca: "2026-10-03", forma_pagamento: "Boleto", prazos_pagamento: [28, 35], pedido_compra: true, pedido_numero: "PC-77" }),
    ag(2, "2026-10-02", "Entrega", "Concluído", "Transp A", "2x WAE15 + WTE14046", 600, "nossa", { destino_endereco: "Rua Y, Brusque - SC", horario: "08:00", cliente: "Beta" }),
    // coleta: a cidade do cliente é a origem; o frete é por conta do cliente
    ag(3, "2026-10-03", "Coleta", "Confirmado", "Transp B", "WAE1530", 250, "cliente", { origem_endereco: "Rua Z, 5, Brusque/SC", destino_endereco: "W Rental" }),
    // dividido: nosso custo é só a nossa parte
    ag(4, "2026-10-05", "Entrega", "Concluído", "Transp B", "WTE14046", 400, "dividido", { frete_nossa: 100, destino_endereco: "Av. Brasil, 200, Blumenau/SC", tarefas_adm: { nf: { numero: "77001" } } }),
    ag(5, "2026-10-05", "Entrega", "Cancelado", "Transp A", "WAE1520", 999, "nossa", { destino_endereco: "Brusque/SC" }),
    ag(6, "2026-10-07", "Entrega", "Confirmado", "Transp A", "WAE1520", null, "nossa", { destino_endereco: "Rua A, Brusque/SC" }),
    ag(7, "2026-10-07", "Troca técnica", "Concluído", "", "WAE1540", null, null, { plataforma_recolha: "WAE1541" }),
    // fora do período (o banco simulado não filtra: a página confere também)
    ag(8, "2026-09-15", "Entrega", "Concluído", "Transp B", "WAE1520", 100, "nossa", { destino_endereco: "Itajaí/SC" }),
    ag(9, "2026-10-10", "Entrega", "Concluído", "Transp A", "WAE1520", 500, "nossa", { destino_endereco: "Rua B, Itajaí/SC" }),
    ag(10, "2026-10-11", "Entrega", "Concluído", "Transp A", "WAE1520", 540, "nossa", { destino_endereco: "Rua C, Itajaí/SC" }),
    ag(11, "2026-10-12", "Entrega", "Concluído", "Transp B", "WAE1520", 400, "nossa", { destino_endereco: "Rua D, Itajaí/SC" })
];

// 1º semestre de 2026, para o frete por modelo e cidade (tendência e mês a mês)
const brusque = { destino_endereco: "Rua X, 10, Brusque/SC" };
const AGENDAMENTOS_MODELO = [
    ag(21, "2026-01-10", "Entrega", "Concluído", "Transp A", "WAD12001", 400, "nossa", brusque),
    ag(22, "2026-01-20", "Entrega", "Concluído", "Transp B", "WAD12002", 350, "nossa", brusque),
    // coleta: a cidade é a da origem
    ag(23, "2026-02-15", "Coleta", "Concluído", "Transp A", "WAD12003", 420, "nossa", { origem_endereco: "Rua Z, Brusque/SC", destino_endereco: "W Rental" }),
    ag(24, "2026-04-05", "Entrega", "Concluído", "Transp A", "WAD12004", 460, "nossa", brusque),
    // mesmo dia: a de 14:00 é a última
    ag(25, "2026-05-10", "Entrega", "Concluído", "Transp A", "WAD12005", 480, "nossa", { ...brusque, horario: "09:00" }),
    ag(26, "2026-05-10", "Entrega", "Concluído", "Transp B", "WAD12006", 390, "nossa", { ...brusque, horario: "14:00", cliente: "Obra Beta" }),
    ag(27, "2026-04-20", "Entrega", "Concluído", "", "WAD12007", 410, "nossa", brusque),
    ag(28, "2026-03-01", "Entrega", "Concluído", "Transp A", "WTE16001", 900, "nossa", brusque),
    // fora: 2 máquinas (negociado à parte), troca técnica e sem cidade no endereço
    ag(29, "2026-03-02", "Entrega", "Concluído", "Transp A", "WAD12008 + WTE16002", 1200, "nossa", brusque),
    ag(30, "2026-03-03", "Troca técnica", "Concluído", "Transp A", "WAD12009", 300, "nossa", { ...brusque, plataforma_recolha: "WAD12010" }),
    ag(31, "2026-03-04", "Entrega", "Concluído", "Transp A", "WAD12011", 500, "nossa", { destino_endereco: "Rua sem cidade, 100" }),
    ag(32, "2026-02-01", "Entrega", "Concluído", "Transp A", "WAD12012", 500, "nossa", { destino_endereco: "Rua B, Itajaí/SC" }),
    ag(33, "2026-05-01", "Entrega", "Concluído", "Transp A", "WAD12013", 450, "nossa", { destino_endereco: "Rua C, Itajaí/SC" })
];

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe
// { confere, abrir, esperar, definirPeriodo, resumo, tabela, captura }
function abrirAnaliseFretes(corpo){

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
                    ? Array.from({ length: quantos }, (_, i) => ({ id: i + 1, data: "2026-10-15", tipo: "Entrega", status: "Confirmado", transportadora: "Transp A", plataforma: "WAE1520", frete: 100, frete_conta: "nossa", destino_endereco: "Itajaí/SC" }))
                    : agendamentos;
                window.__falhaBanco = !!falha;
            }, { agendamentos, falha: opcoes.falha, quantos: opcoes.quantos });
            const pagina = await contexto.newPage();
            const erros = [];
            pagina.on("pageerror", e => erros.push(e.message));
            pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
            await pagina.goto("http://admin.test/analise-fretes.html");
            await pagina.waitForSelector("#resumoFretes .cartao-resumo");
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
                document.getElementById("analiseDe").value = de;
                document.getElementById("analiseAte").value = ate;
                document.getElementById("analiseAte").dispatchEvent(new Event("change", { bubbles: true }));
            }, [de, ate]);
            await esperar(pagina, () => !carregandoAnalise);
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


module.exports = { abrirAnaliseFretes, AGENDAMENTOS, AGENDAMENTOS_MODELO };
