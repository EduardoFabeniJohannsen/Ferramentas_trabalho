// Apoio dos testes da agenda sem internet (agenda.html, agenda-offline-dados/fila/tela.js e site/sw.js),
// que eram um arquivo só, o teste-agenda-offline.js: um servidor de verdade em 127.0.0.1 (o navegador
// só liga o service worker em https ou no próprio computador) com o "Supabase" simulado nele
// (/__supabase, o banco que guarda cada chamada e pode perder a resposta, recusar ou não ter a coluna
// id_local), o celular, o login falso (ou o auth-guard de verdade) e as funções que leem a tela, a fila
// e o aviso de conexão. O teste muda o estado da rede em rede: fora (derrubar o servidor é ficar sem
// internet), authReal, marcaArquivo e versaoPublicada. No fim, confere que não houve erro na página,
// fecha o Chrome e o servidor e mostra "todos ok" ou quantas falhas. Nada aqui sai para a internet.
// Uso:
//
//   const { abrirAgendaOffline, banco, rede } = require("./apoio-agenda-offline.js");
//   abrirAgendaOffline(async ({ confere, pagina, endereco }) => {
//       await pagina.goto(endereco);
//       ...
//   });
const { chromium } = require("playwright-core");
const http = require("http");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const dia = (n) => {
    const data = new Date();
    data.setDate(data.getDate() + n);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
};

// updated_at: como no banco (obrigatório; o gatilho muda a cada gravação: carimbo), para a recarga
// ao vivo trazer só o que mudou (agenda-sincronizar.js) como faria lá
const base = { status: "Confirmado", periodo: "28 dias", frete_conta: "nossa", excluido_em: null, id_local: null, updated_at: "2025-12-31T12:00:00.000Z" };

const linhasIniciais = () => [
    { ...base, id: 1, tipo: "Entrega", data: dia(0), horario: "08:00", plataforma: "WAE18R001", cliente: "Construtora Alfa", proposta: "1", transportadora: "Trans A" },
    { ...base, id: 2, tipo: "Coleta", data: dia(0), horario: "10:00", plataforma: "WTE12R002", cliente: "Beta Ltda", proposta: "2" },
    { ...base, id: 3, tipo: "Coleta", data: dia(1), horario: "14:00", plataforma: "WAE15R003", cliente: "Delta", proposta: "3", obs_entrega: "portão azul" }
];

// ---------- o "banco" do servidor ----------
const banco = { agendamentos: linhasIniciais(), proximoId: 100, chamadas: [], semIdLocal: false, perderResposta: false, recusar: null, carimbos: 0 };
const carimbo = () => new Date(Date.UTC(2026, 0, 1) + ++banco.carimbos).toISOString();

const executar = (p) => {

    if(p.rpc){
        if(p.rpc !== "mover_agendamento_lixeira") return { data: null, error: null };
        const linha = banco.agendamentos.find(l => l.id === p.args.p_id && !l.excluido_em);
        if(linha) Object.assign(linha, { excluido_em: new Date().toISOString(), updated_at: carimbo() });
        return { data: !!linha, error: null };
    }

    const tabela =
        p.tabela === "agendamentos" ? banco.agendamentos :
        p.tabela === "transportadoras" ? [{ id: 1, nome: "Trans A" }] :
        p.tabela === "motoristas" ? [{ id: 1, transportadora: "Trans A", nome: "João" }] :
        // o index: a outra página do passo 11 (sem acesso, o auth-guard de verdade mandaria para a agenda)
        p.tabela === "perfis" ? [{ id: "u1", acessos: ["agenda", "index"], filiais: [], ativo: true }] : [];

    const filtradas = () => tabela.filter(l => p.filtros.every(([tipo, coluna, valor]) => tipo === "in" ? valor.includes(l[coluna]) : (l[coluna] ?? null) === valor || tipo === "outro"));

    if(p.acao === "insert"){
        if(banco.semIdLocal && "id_local" in p.valores){
            return { data: null, error: { code: "PGRST204", message: "Could not find the 'id_local' column of 'agendamentos' in the schema cache", details: "", hint: "" } };
        }
        if(p.valores.id_local && banco.agendamentos.some(l => l.id_local === p.valores.id_local)){
            return { data: null, error: { code: "23505", message: "duplicate key value violates unique constraint \"agendamentos_id_local_key\"", details: `Key (id_local)=(${p.valores.id_local}) already exists.`, hint: "" } };
        }
        const nova = { ...base, id: banco.proximoId++, ...p.valores, updated_at: carimbo() };
        banco.agendamentos.push(nova);
        return { data: p.unico ? nova : [nova], error: null };
    }

    if(p.acao === "update"){
        const alvo = filtradas();
        if(banco.recusar && alvo.some(l => l.id === banco.recusar)){
            return { data: null, error: { code: "42501", message: "new row violates row-level security policy for table \"agendamentos\"", details: "", hint: "" } };
        }
        alvo.forEach(l => Object.assign(l, p.valores, { updated_at: carimbo() }));
        return { data: alvo, error: null };
    }

    const resultado = p.inicio ? [] : filtradas();
    if(p.unico === "maybe") return { data: resultado[0] || null, error: null };
    if(p.unico === "single") return { data: resultado[0] || null, error: null };
    return { data: resultado, error: null };
};

// o supabase-js da página: manda cada consulta para /__supabase (falha de rede vira o
// mesmo erro que o supabase-js de verdade devolve). Cada consulta que falhou por falta de rede fica
// em window.__falharam (o pedido e o resto da cadeia: select, ordem...): a que tentou de novo aparece
// repetida
const clienteFalso = `
window.supabase = { createClient(){
    const chamar = async (pedido, cadeia = []) => {
        try{
            const resposta = await fetch("/__supabase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(pedido) });
            return await resposta.json();
        }catch(erro){
            (window.__falharam = window.__falharam || []).push(JSON.stringify([pedido, cadeia]));
            return { data: null, error: { message: erro.name + ": " + erro.message, details: "", hint: "", code: "" } };
        }
    };
    const consulta = (tabela) => {
        const pedido = { tabela, acao: "select", filtros: [], valores: null, unico: "", inicio: 0 };
        const cadeia = [];
        const q = new Proxy({}, { get(_, nome){
            if(nome === "then") return (ok, falha) => chamar(pedido, cadeia).then(ok, falha);
            if(nome === "insert" || nome === "update") return (valores) => { pedido.acao = nome; pedido.valores = valores; return q; };
            if(nome === "eq") return (coluna, valor) => { pedido.filtros.push(["eq", coluna, valor]); return q; };
            if(nome === "is") return (coluna, valor) => { pedido.filtros.push(["is", coluna, valor]); return q; };
            if(nome === "in") return (coluna, valores) => { pedido.filtros.push(["in", coluna, valores]); return q; };
            if(nome === "single") return () => { pedido.unico = "single"; return q; };
            if(nome === "maybeSingle") return () => { pedido.unico = "maybe"; return q; };
            if(nome === "range") return (inicio) => { pedido.inicio = inicio; return q; };
            return (...args) => { cadeia.push([nome, args]); return q; };
        } });
        return q;
    };
    return {
        from: consulta,
        rpc: (nome, args) => ({ then: (ok, falha) => chamar({ rpc: nome, args }).then(ok, falha) }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", untrack: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
        removeChannel(){},
        auth: {
            // login vencido sem internet: o supabase-js fica 30 s tentando renovar
            getSession: async () => {
                if(localStorage.getItem("__loginVencido") === "1" && !navigator.onLine){
                    await new Promise(pronto => setTimeout(pronto, 30000));
                    return { data: { session: null }, error: { name: "AuthRetryableFetchError", message: "Failed to fetch" } };
                }
                return { data: { session: { user: { id: "u1", email: "t@t", app_metadata: {} } } }, error: null };
            },
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
            signOut: async () => ({ error: null })
        },
        storage: { from: () => ({ remove: async () => ({}), upload: async () => ({}), createSignedUrl: async () => ({ data: { signedUrl: "#" } }) }) }
    };
}};`;

const authFalso = `
function ehAdmin(){ return Promise.resolve(false); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(){ return "agenda"; }
function nomeArquivoAtual(){ return "agenda.html"; }`;

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

// o estado da rede, que o teste muda
const rede = {
    // fora = sem internet (derruba toda conexão, como o celular sem sinal)
    fora: false,
    // true = o auth-guard.js de verdade (a abertura com o login vencido)
    authReal: false,
    // a marca que o servidor põe no agenda-tema.js (window.__arquivoMudou = "1"), sem versão nova; "" = sem marca
    marcaArquivo: "",
    // a VERSAO_SISTEMA do helpers.js que o servidor manda ("" = a do arquivo): versão nova publicada
    versaoPublicada: ""
};

const servidor = http.createServer((pedido, resposta) => {

    if(rede.fora) return pedido.socket.destroy();

    const url = new URL(pedido.url, "http://x");

    if(url.pathname === "/__supabase"){
        let corpo = "";
        pedido.on("data", parte => { corpo += parte; });
        pedido.on("end", () => {
            const p = JSON.parse(corpo);
            banco.chamadas.push(p);
            const resultado = executar(p);
            // gravou, mas a resposta se perdeu no caminho (sinal caiu). Vale até o teste
            // desligar: o Chrome repete sozinho o POST que ficou sem resposta
            if(banco.perderResposta && p.acao === "insert") return pedido.socket.destroy();
            resposta.writeHead(200, { "content-type": "application/json" });
            resposta.end(JSON.stringify(resultado));
        });
        return;
    }

    if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")){
        resposta.writeHead(200, { "content-type": "text/javascript" });
        return resposta.end(clienteFalso);
    }

    if(url.pathname.endsWith("/auth-guard.js") && !rede.authReal){
        resposta.writeHead(200, { "content-type": "text/javascript" });
        return resposta.end(authFalso);
    }

    const arquivo = path.join(raiz, decodeURIComponent(url.pathname));

    if(!arquivo.startsWith(raiz) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()){
        resposta.writeHead(404);
        return resposta.end("");
    }

    resposta.writeHead(200, { "content-type": tipos[path.extname(arquivo)] || "text/plain" });
    let corpo = fs.readFileSync(arquivo);
    if(rede.marcaArquivo && url.pathname.endsWith("/agenda/agenda-tema.js")) corpo = corpo + `\nwindow.__arquivoMudou = "${rede.marcaArquivo}";\n`;
    if(rede.versaoPublicada && url.pathname.endsWith("/js/helpers.js")) corpo = String(corpo).replace(/VERSAO_SISTEMA = "[^"]+"/, `VERSAO_SISTEMA = "${rede.versaoPublicada}"`);
    resposta.end(corpo);
});

// caminho de uma imagem em testes/capturas/
const captura = (nome) => path.join(saida, nome);


// abre o servidor e o Chrome (a página ainda em branco) e roda o corpo do teste. O corpo recebe
// { confere, contexto, pagina, endereco, dialogos, responder, esperar, aviso, avisoMostra, toast,
// fila, naTela, filaVazia, subirFila, sincronizar, captura }
function abrirAgendaOffline(corpo){

    let falhas = 0;
    const confere = (nome, ok, extra) => {
        if(!ok) falhas++;
        console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
    };

    let navegador = null;

    return (async () => {

        await new Promise(resolve => servidor.listen(0, "127.0.0.1", resolve));
        const endereco = `http://127.0.0.1:${servidor.address().port}/agenda.html`;

        navegador = await chromium.launch({ channel: "chrome", headless: true });
        const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        // fora do 127.0.0.1 (Google, cidade pelo IP): nada sai
        await contexto.route(/^https?:\/\/(?!127\.0\.0\.1)/, rota => rota.abort());

        const pagina = await contexto.newPage();
        const erros = [];
        pagina.on("pageerror", e => erros.push(e.message));
        // antivírus (ex: Kaspersky) que mexe nas páginas http do próprio computador: põe um
        // script dele e emenda a CSP ("'form-action' contains 'child-src'"). Não é da página
        const doAntivirus = /kaspersky|'child-src' as a source expression/i;
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_|Failed to load resource/.test(m.text()) && !doAntivirus.test(m.text())) erros.push(m.text()); });

        // janelas de confirmar/avisar: guarda o texto e responde o que o teste mandar
        const dialogos = [];
        const respostas = [];
        pagina.on("dialog", d => { dialogos.push(d.message()); const sim = respostas.length ? respostas.shift() : true; (sim ? d.accept() : d.dismiss()).catch(() => {}); });
        // as respostas das próximas janelas, na ordem: true = sim, false = não (sem resposta: sim)
        const responder = (...sims) => { respostas.splice(0, respostas.length, ...sims); };

        const esperar = async (condicao, arg, ms = 8000) => {
            const fim = Date.now() + ms;
            while(Date.now() < fim){
                if(await pagina.evaluate(condicao, arg).catch(() => false)) return true;
                await pagina.waitForTimeout(100);
            }
            return false;
        };
        const aviso = () => pagina.evaluate(() => { const b = $("btnOffline"); return b.style.display === "none" ? "" : b.textContent; });
        // o aviso atualiza depois de a fila ser gravada no aparelho: espera ele chegar ao texto
        const avisoMostra = (texto) => esperar((t) => { const b = $("btnOffline"); return b.style.display !== "none" && b.textContent.includes(t); }, texto);
        const toast = () => pagina.innerText("#toast");
        const fila = () => pagina.evaluate(async () => (await lerFilaOffline()).itens.map(e => ({ acao: e.acao, id: e.id, dados: e.dados, antes: e.antes, erro: e.erro, idLocal: e.idLocal })));
        const naTela = () => pagina.evaluate(() => agendamentos.map(a => ({ id: a.id, cliente: a.cliente, status: a.status, horario: a.horario, pendente: !!a.pendenteOffline })));
        const filaVazia = () => esperar(() => !enviandoFilaOffline && filaOffline.itens.length === 0);
        // sobe a fila. A subida sozinha (300 ms depois de ir para a fila) pode ter começado com o servidor
        // ainda fora: com ela andando, o enviarFilaOffline volta sem subir nada e ela termina com erro de
        // rede, sem nova tentativa. Então espera ela terminar antes
        const subirFila = () => pagina.evaluate(async () => {
            const fim = Date.now() + 8000;
            while(enviandoFilaOffline && Date.now() < fim) await new Promise(pronto => setTimeout(pronto, 50));
            await enviarFilaOffline(false);
        });
        const sincronizar = async () => { await subirFila(); return filaVazia(); };

        await corpo({ confere, contexto, pagina, endereco, dialogos, responder, esperar, aviso, avisoMostra, toast, fila, naTela, filaVazia, subirFila, sincronizar, captura });

        confere("sem erros na página", erros.length === 0, erros);

        await navegador.close();
        servidor.close();
        console.log(falhas ? `${falhas} falha(s)` : "todos ok");
        process.exitCode = falhas ? 1 : 0;

    })().catch(async erro => {
        console.error(erro);
        await navegador?.close();
        servidor.close();
        process.exitCode = 1;
    });
}


module.exports = { abrirAgendaOffline, banco, carimbo, rede };
