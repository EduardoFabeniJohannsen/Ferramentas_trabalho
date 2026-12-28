// Apoio dos testes da página de leads (leads.html), que eram um arquivo só, o teste-leads.js: os
// leads, as configurações de busca e os perfis de mentira, o banco falso que aplica os filtros (eq,
// is) e fica no localStorage, compartilhado entre as abas (cada aba é uma pessoa diferente: ana,
// bia, caio ou o chefe, que é admin), com o auth-guard, o menu e os helpers de verdade. Cada parte
// começa com o banco do zero. Sem tempo fixo depois de cada clique: o banco falso conta as consultas
// andando (__bancoAndando) e o calma espera chegar a zero. No fim, confere que não houve erro de
// página, fecha o Chrome e mostra "todos ok" ou quantas falhas. Nada aqui sai para a internet. Uso:
//
//   const { abrirLeads } = require("./apoio-leads.js");
//   abrirLeads(async ({ confere, abrir, card }) => {
//       const ana = await abrir("ana"); // ou abrir("chefe", "admin.html")
//       ...
//   });
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const agora = new Date().toISOString();

const baseLead = { created_at: agora, status: "novo", chamado_por: null, chamado_por_email: null, chamado_em: null, observacao: null, uf: "SC" };

const inicial = {
    leads: [
        { ...baseLead, id: 1, empresa: "Construtora Alfa", segmento: "Construção civil", porte: "grande", cidade: "Itajaí", telefone: "(47) 3333-1111", whatsapp: "(47) 99999-1111", email: "contato@alfa.com", site: "alfa.com.br", motivo: "Obra nova anunciada" },
        { ...baseLead, id: 2, empresa: "Metalúrgica Beta", segmento: "Indústria", porte: "media", cidade: "Brusque", telefone: "47 3222-2222", motivo: "Ampliação da fábrica" },
        { ...baseLead, id: 3, empresa: "Galpões Gama", segmento: "Logística", porte: "pequena", cidade: "ITAJAI", whatsapp: "5547988887777" },
        { ...baseLead, id: 4, empresa: "Delta & Filhos", segmento: "Comércio", porte: "pequena", cidade: null, telefone: "0800 123 4567" },
        { ...baseLead, id: 5, empresa: "Santa Maria Obras", segmento: "Construção", porte: "media", cidade: "Santa Maria", uf: "RS", whatsapp: "55 99999-8888" },
        { ...baseLead, id: 6, empresa: "<img src=x onerror=window.__xss=1>", segmento: "<b>Tag</b>", porte: "media", cidade: "Blumenau", site: "javascript:window.__xss=1", motivo: "<script>window.__xss=1</script>", telefone: "123" },
        { ...baseLead, id: 7, empresa: "Já Interessada", segmento: "Indústria", porte: "grande", cidade: "Itajaí", status: "interessado", chamado_por: "ana", chamado_por_email: "ana@exemplo.com", chamado_em: agora }
    ],
    leads_config: [
        { id: 1, nome: "Vale do Itajaí", cidades: ["Itajaí", "Brusque"], uf: "SC", segmentos: ["Indústria"], portes: ["media"], palavras_chave: "obra nova", ativo: true }
    ],
    perfis: [
        { id: "ana", email: "ana.silva@exemplo.com", acessos: ["leads", "propostas"], filiais: [], ativo: true },
        { id: "bia", email: "bia@exemplo.com", acessos: ["leads"], filiais: [], ativo: true },
        { id: "caio", email: "caio@exemplo.com", acessos: ["propostas"], filiais: [], ativo: true },
        { id: "chefe", email: "chefe@exemplo.com", acessos: [], filiais: [], ativo: true }
    ]
};

const clienteFalso = `
const lerDb = () => JSON.parse(localStorage.getItem("__db"));
const gravarDb = (d) => localStorage.setItem("__db", JSON.stringify(d));
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const filtros = [];
        let operacao = "ler", dados = null, modo = "lista", inicio = 0;
        const executar = () => {
            if(window.__falharBanco && (operacao !== "ler" || tabela === "leads")) return { data: null, error: window.__falharBanco };
            const db = lerDb();
            const linhas = db[tabela] || [];
            const passa = (l) => filtros.every(f => f(l));
            let data = [];
            if(operacao === "inserir"){
                const nova = { ativo: true, ...dados, id: Math.max(0, ...linhas.map(l => l.id)) + 1 };
                linhas.push(nova);
                db[tabela] = linhas;
                gravarDb(db);
                data = [nova];
            }else if(operacao === "atualizar"){
                data = linhas.filter(passa);
                data.forEach(l => Object.assign(l, dados));
                gravarDb(db);
            }else{
                data = inicio === 0 ? linhas.filter(passa) : [];
            }
            if(modo === "um") return { data: data[0] || null, error: null };
            return { data, error: null };
        };
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok) => {
                    window.__bancoAndando = (window.__bancoAndando || 0) + 1;
                    const responder = () => { window.__bancoAndando--; ok(executar()); };
                    if(window.__atrasoBanco) return setTimeout(responder, window.__atrasoBanco);
                    responder();
                };
                if(nome === "eq") return (c, v) => { filtros.push(l => l[c] === v); return q; };
                if(nome === "is") return (c, v) => { filtros.push(l => (l[c] ?? null) === v); return q; };
                if(nome === "update") return (d) => { operacao = "atualizar"; dados = d; return q; };
                if(nome === "insert") return (d) => { operacao = "inserir"; dados = d; return q; };
                if(nome === "range") return (a) => { inicio = a; return q; };
                if(nome === "maybeSingle" || nome === "single") return () => { modo = "um"; return q; };
                return () => q;
            }
        });
        return q;
    };
    const usuarios = { chefe: { id: "chefe", email: "chefe@exemplo.com", app_metadata: { role: "admin" } } };
    const usuario = () => {
        const id = sessionStorage.getItem("__usuario") || "ana";
        return usuarios[id] || { id, email: ({ ana: "ana.silva@exemplo.com" })[id] || id + "@exemplo.com", app_metadata: {} };
    };
    return {
        from: consulta,
        rpc: async () => ({ data: [], error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { user: usuario() } }, error: null }),
            signOut: async () => ({}),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        storage: { from: () => ({}) }
    };
}};`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o Chrome e roda o corpo do teste. O corpo recebe
// { confere, abrir, calma, esperarPronta, card, nomes, toast, db, lead, captura }
function abrirLeads(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    return (async () => {

        const navegador = await chromium.launch({ channel: "chrome", headless: true });
        const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 } });
        const erros = [];

        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
            if(url.hostname !== "agenda.test") return rota.abort();
            const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
        });

        await contexto.addInitScript((db) => {
            if(!localStorage.getItem("__db")) localStorage.setItem("__db", JSON.stringify(db));
        }, inicial);

        // o banco falso sem consulta andando, duas vezes seguidas (a ação grava e depois recarrega
        // a lista); cada conferência roda depois do que a página já tinha para fazer
        const calma = async (p) => {
            const fim = Date.now() + 5000;
            for(let seguidas = 0; seguidas < 2 && Date.now() < fim; ){
                const andando = await p.evaluate(() => new Promise(pronto => setTimeout(() => pronto(window.__bancoAndando || 0), 10))).catch(() => 1);
                seguidas = andando ? 0 : seguidas + 1;
            }
        };
        // a página pronta (marcarPaginaPronta, uso-registro.js) e o banco parado. A CSP barra o
        // waitForFunction: confere de tempo em tempo (quem não tem acesso troca de página no meio)
        const esperarPronta = async (p) => {
            const fim = Date.now() + 8000;
            while(Date.now() < fim){
                if(await p.evaluate(() => typeof visitaUso !== "undefined" && visitaUso.msPronta > 0).catch(() => false)) break;
                await new Promise(pronto => setTimeout(pronto, 25));
            }
            await calma(p);
        };

        const abrir = async (usuario, pagina = "leads.html") => {
            const p = await contexto.newPage();
            await p.addInitScript((u) => {
                sessionStorage.setItem("__usuario", u);
                window.__copiado = null;
                Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copiado = t; } } });
            }, usuario);
            p.on("pageerror", e => erros.push(`${usuario}: ${e.message}`));
            p.on("dialog", d => d.accept());
            await p.goto(`http://agenda.test/${pagina}`);
            await esperarPronta(p);
            return p;
        };

        const card = (p, empresa) => p.locator(".lead", { hasText: empresa });
        const nomes = (p, id = "listaLeads") => p.$$eval(`#${id} .lead-empresa`, l => l.map(e => e.textContent));
        const toast = (p) => p.innerText("#toast");
        const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("__db")));
        const lead = async (p, id) => (await db(p)).leads.find(l => l.id === id);

        await corpo({ confere, abrir, calma, esperarPronta, card, nomes, toast, db, lead, captura });

        confere("sem erros de página", erros.length === 0, erros);

        await navegador.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(e => { console.error(e); process.exit(1); });
}


module.exports = { abrirLeads };
