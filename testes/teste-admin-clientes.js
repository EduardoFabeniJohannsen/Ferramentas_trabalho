// Admin: 🏷️ Nomes dos clientes. Os grupos (sem tela): 🟢 o mesmo nome com ou sem LTDA, acento,
// pontuação, espaço ou sigla separada; 🟡 abreviação, o código do cliente na frente, erro de
// digitação e um nome que começa com o outro; 🔵 a mesma marca (os nomes da WEG da agenda real),
// cada família marcada à parte; o que não junta (OBRA 1 e OBRA 2, o CONDOMINIO RESIDENCIAL que
// começa dois, a 1ª palavra que não diz o cliente). A seção: lê a agenda inteira (os da lixeira e os outros contratos
// da coleta também), o cartão com o mais usado como correto, desmarcar um nome, padronizar (com a
// confirmação, o aviso para a agenda aberta e o ↩️ Desfazer), o 🚫 guardado no navegador e o ✋
// Juntar à mão. Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// o update muda as linhas de window.__tabelas que passam no eq/in e devolve
// os ids; o select devolve uma cópia, de 1000 em 1000 (range)
const clienteFalso = `
window.__updates = [];
window.__avisosAgenda = 0;
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falhou) => {
                    try{
                        const linhas = (window.__tabelas || {})[tabela] || [];
                        const filtros = chamadas.filter(c => c[0] === "eq" || c[0] === "in");
                        const passa = (linha) => filtros.every(([op, coluna, valor]) => op === "eq" ? linha[coluna] === valor : valor.includes(linha[coluna]));
                        const update = chamadas.find(c => c[0] === "update");
                        if(update){
                            const alvo = linhas.filter(passa);
                            alvo.forEach(linha => Object.assign(linha, JSON.parse(JSON.stringify(update[1]))));
                            window.__updates.push({ valores: update[1], ids: alvo.map(linha => linha.id) });
                            return ok({ data: alvo.map(linha => ({ id: linha.id })), error: null });
                        }
                        const faixa = chamadas.find(c => c[0] === "range");
                        const achadas = linhas.filter(passa);
                        return ok({ data: JSON.parse(JSON.stringify(faixa ? achadas.slice(faixa[1], faixa[2] + 1) : achadas)), error: null });
                    }catch(erro){ falhou(erro); }
                };
                return (...argumentos) => { chamadas.push([nome, ...argumentos]); return q; };
            }
        });
        return q;
    };
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async (mensagem) => { if(mensagem?.event) window.__avisosAgenda++; return "ok"; }, presenceState: () => ({}) }),
        auth: {
            getSession: async () => ({ data: { session: { access_token: "tok", user: { id: "admin1", email: "chefe@t" } } } }),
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
function recursoDaPagina(){ return "admin"; }
function nomeArquivoAtual(){ return "admin.html"; }`;

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

// a agenda: cada linha é um agendamento
let id = 0;
const ag = (cliente, data, extra = {}) => ({ id: ++id, cliente, data, outros_contratos: null, ...extra });
const AGENDA = [
    ag("ELETRICA NSC LTDA", "2026-12-18"), ag("ELETRICA NSC LTDA", "2026-12-10"), ag("ELETRICA NSC LTDA", "2026-11-02"),
    ag("ELETRICA NSC", "2026-11-02"), ag("ELETRICA NSC", "2026-03-01", { excluido_em: "2026-03-02T10:00:00Z" }),
    ag("Eletrica N.S.C. Ltda", "2026-09-10"),
    // o nome também no outro contrato de uma coleta
    ag("Beta Locações", "2026-12-01", { outros_contratos: [{ cliente: "ELETRICA NSC", proposta: "712804", periodo: "30 dias" }] }),
    ag("Beta Locações", "2026-12-05"),
    ag("CONSTRUTORA ALFA", "2026-12-01"), ag("CONSTRUTORA ALFA", "2026-12-02"), ag("CONSTR. ALFA", "2026-10-01"), ag("Construtora Alfha", "2026-08-01"),
    // a WEG da agenda real: abreviado, com o código do cliente na frente e outras empresas da marca
    ag("WEG EQUIPAMENTOS ELETRICOS S/A", "2026-12-01"), ag("WEG EQUIPAMENTOS ELETRICOS S/A", "2026-12-02"), ag("WEG EQUIPAMENTOS ELETRICOS S/A", "2026-12-03"),
    ag("WEG EQUIP. ELETRICOS SA", "2026-11-01"),
    ag("1888 - WEG DRIVES & CONTROLS - AUTOMACAO LTDA", "2026-11-02"), ag("WEG DRIVES & CONTROLS AUTOMACAO", "2026-11-03"),
    ag("WEG JARAGUA", "2026-10-01"), ag("WEG TINTAS LTDA", "2026-10-02"),
    ag("OBRA 1", "2026-12-01"), ag("OBRA 2", "2026-12-02"),
    ag("Gama Engenharia", "2026-12-01"), ag("Gama Engenharia Montagens", "2026-11-01"),
    ag("CONDOMINIO RESIDENCIAL", "2026-12-01"), ag("CONDOMINIO RESIDENCIAL ALFA", "2026-12-01"), ag("CONDOMINIO RESIDENCIAL BETA", "2026-12-01"),
    ag("Delta Locações ", "2026-12-01"), ag("Delta Locações", "2026-12-03"),
    ag("BC Shopping", "2026-12-01"), ag("Balneário Shopping", "2026-12-02"),
    ag("", "2026-12-01")
];

let navegador = null;

(async () => {

    navegador = await chromium.launch({ channel: "chrome", headless: true });
    const contexto = await navegador.newContext({ viewport: { width: 1400, height: 1000 } });
    await contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso });
        if(url.hostname !== "site.test") return rota.abort();
        if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
        const arquivo = path.join(raiz, decodeURIComponent(url.pathname));
        if(!fs.existsSync(arquivo)) return rota.fulfill({ status: 404, body: "" });
        return rota.fulfill({ contentType: tipos[path.extname(arquivo)] || "text/plain", body: fs.readFileSync(arquivo) });
    });
    await contexto.addInitScript((agenda) => {
        window.__tabelas = { agendamentos: agenda };
    }, AGENDA);
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
    let confirmacao = "";
    let aceitar = true;
    pagina.on("dialog", dialogo => { confirmacao = dialogo.message(); return aceitar ? dialogo.accept() : dialogo.dismiss(); });
    await pagina.goto("http://site.test/admin.html");
    await pagina.waitForSelector("#abasAdmin button[data-arg=nomes]");

    const esperar = async (condicao) => {
        for(let vez = 0; vez < 80; vez++){
            if(await pagina.evaluate(condicao)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    // ---------- os grupos (sem tela) ----------
    const contas = await pagina.evaluate(() => {
        const nomes = contarNomesClientes(window.__tabelas.agendamentos);
        const grupos = gruposNomesClientes(nomes);
        const doNome = (nome) => grupos.find(grupo => grupo.nomes.some(info => info.nome === nome));
        const resumo = (grupo) => grupo && { nomes: grupo.nomes.map(info => `${info.nome}:${info.quantos}`), sugerido: grupo.sugerido, mesmoNome: grupo.mesmoNome };
        return {
            nsc: resumo(doNome("ELETRICA NSC")), alfa: resumo(doNome("CONSTR. ALFA")), gama: resumo(doNome("Gama Engenharia")),
            delta: resumo(doNome("Delta Locações")),
            weg: doNome("WEG TINTAS LTDA") && { ...resumo(doNome("WEG TINTAS LTDA")), marca: doNome("WEG TINTAS LTDA").marca,
                familias: Object.values(doNome("WEG TINTAS LTDA").nomes.reduce((porFamilia, info) => ({ ...porFamilia, [info.familia]: [...(porFamilia[info.familia] || []), info.nome] }), {})).map(lista => lista.sort().join(" | ")).sort() },
            construtoraCondominio: doNome("CONSTRUTORA ALFA") === doNome("CONDOMINIO RESIDENCIAL ALFA"),
            obra: !!doNome("OBRA 1"), condominio: !!doNome("CONDOMINIO RESIDENCIAL"), shopping: !!doNome("BC Shopping"),
            total: grupos.length, vazio: nomes.some(info => !info.nome.trim()),
            ultimo: nomes.find(info => info.nome === "ELETRICA NSC LTDA").ultimo,
            distancias: [distanciaNomes("CONSTRUTORAALFA", "CONSTRUTORAALFHA", 2), distanciaNomes("ABCDEFGH", "HGFEDCBA", 2)]
        };
    });
    confere("🟢 mesmo nome: com ou sem LTDA, pontuação e sigla separada (N.S.C.); o mais usado é o sugerido",
        contas.nsc?.mesmoNome && contas.nsc.sugerido === "ELETRICA NSC LTDA" && JSON.stringify(contas.nsc.nomes) === JSON.stringify(["ELETRICA NSC LTDA:3", "ELETRICA NSC:3", "Eletrica N.S.C. Ltda:1"]), contas.nsc);
    confere("conta a lixeira e o cliente dos outros contratos da coleta; o último dia", contas.nsc?.nomes[1] === "ELETRICA NSC:3" && contas.ultimo === "2026-12-18", contas);
    confere("🟡 parecido: abreviação (CONSTR.) e erro de digitação (ALFHA) juntos", contas.alfa && !contas.alfa.mesmoNome && contas.alfa.nomes.length === 3 && contas.alfa.sugerido === "CONSTRUTORA ALFA", contas.alfa);
    confere("🟡 parecido: um nome que começa com o outro (2 palavras ou mais)", contas.gama && !contas.gama.mesmoNome && contas.gama.nomes.length === 2, contas.gama);
    confere("🟢 espaço sobrando", contas.delta?.mesmoNome && contas.delta.nomes.length === 2 && contas.delta.sugerido === "Delta Locações", contas.delta);
    confere("🔵 mesma marca: os nomes da WEG num grupo só, com o mais usado sugerido", contas.weg?.marca === "WEG" && !contas.weg.mesmoNome && contas.weg.nomes.length === 6 && contas.weg.sugerido === "WEG EQUIPAMENTOS ELETRICOS S/A", contas.weg);
    confere("🔵 as famílias: WEG EQUIP. com WEG EQUIPAMENTOS (abreviação), o 1888 - WEG DRIVES com o WEG DRIVES (código na frente); JARAGUA e TINTAS sozinhos",
        JSON.stringify(contas.weg?.familias) === JSON.stringify(["1888 - WEG DRIVES & CONTROLS - AUTOMACAO LTDA | WEG DRIVES & CONTROLS AUTOMACAO", "WEG EQUIP. ELETRICOS SA | WEG EQUIPAMENTOS ELETRICOS S/A", "WEG JARAGUA", "WEG TINTAS LTDA"]), contas.weg?.familias);
    confere("não junta: OBRA 1 e OBRA 2, o curto que começa dois, 1ª palavra que não diz o cliente (CONSTRUTORA, CONDOMINIO), nomes diferentes",
        !contas.obra && !contas.condominio && !contas.shopping && !contas.construtoraCondominio && contas.total === 5, contas);
    confere("cliente em branco não conta; a distância para no limite", !contas.vazio && contas.distancias[0] === 1 && contas.distancias[1] === 3, contas.distancias);

    // ---------- a seção ----------
    confere("a aba dos 🏷️ Nomes começa escondida", await pagina.isHidden("#secaoClientes"));
    await pagina.click("#abasAdmin button[data-arg=nomes]");
    confere("a aba dos 🏷️ Nomes abre a seção, sem ler a agenda antes do 🔍", await pagina.isVisible("#secaoClientes") && await pagina.isHidden("#ferramentasClientes") && (await pagina.innerText("#gruposClientes")) === "");
    await pagina.click("#btnProcurarClientes");
    await esperar(() => document.querySelectorAll(".grupo-clientes").length > 0);
    const cartoes = () => pagina.evaluate(() => [...document.querySelectorAll(".grupo-clientes")].map(cartao => ({
        titulo: cartao.querySelector(".grupo-clientes-topo strong").innerText,
        tag: cartao.querySelector(".tag-clientes").innerText,
        linhas: [...cartao.querySelectorAll("tr")].map(linha => linha.innerText.replace(/\s+/g, " ").trim()),
        correto: cartao.querySelector(".correto-clientes").value,
        botao: cartao.querySelector(".btn-padronizar-clientes").innerText
    })));
    let lista = await cartoes();
    confere("um cartão por grupo, 🟢, 🟡 e 🔵 nessa ordem; a contagem", lista.length === 5 && lista[0].tag.includes("Mesmo nome") && lista[2].tag.includes("Parecido") && lista[4].tag === "🔵 Mesma marca: WEG" && (await pagina.innerText("#contagemClientes")).includes("5 grupos para conferir"), [lista.map(c => c.tag), await pagina.innerText("#contagemClientes")]);
    const nsc = lista.find(cartao => cartao.titulo === "ELETRICA NSC LTDA");
    confere("o cartão: cada nome com quantos e o último dia; o correto é o mais usado; o botão conta os que mudam",
        nsc && nsc.linhas[0].includes("ELETRICA NSC LTDA 3 agendamentos último 18/12/2026") && nsc.correto === "ELETRICA NSC LTDA" && nsc.botao === "✅ Padronizar 4 agendamentos", nsc);
    const delta = lista.find(cartao => cartao.titulo === "Delta Locações");
    confere("o espaço sobrando aparece escrito", delta?.linhas.some(linha => linha.includes("Delta Locações (com espaço sobrando)")), delta);
    await pagina.screenshot({ path: path.join(saida, "admin-clientes.png"), fullPage: true });

    // 🔵 a WEG: vem marcado só o da família do correto; escolher outro correto marca a família dele
    const cartaoWeg = pagina.locator(".grupo-clientes", { hasText: "Mesma marca: WEG" });
    const marcadosWeg = () => cartaoWeg.evaluate(cartao => [...cartao.querySelectorAll("tr")].filter(linha => linha.querySelector("input[type=checkbox]").checked && !linha.querySelector("input[type=checkbox]").disabled).map(linha => linha.querySelector(".nome-clientes").innerText));
    confere("🔵: vem marcado só o parecido com o correto (WEG EQUIP.); as outras empresas da marca, não",
        JSON.stringify(await marcadosWeg()) === JSON.stringify(["WEG EQUIP. ELETRICOS SA"]) && (await cartaoWeg.locator(".btn-padronizar-clientes").innerText()) === "✅ Padronizar 1 agendamento", await marcadosWeg());
    await cartaoWeg.locator("tr", { has: pagina.locator("td.nome-clientes", { hasText: /^WEG DRIVES & CONTROLS AUTOMACAO$/ }) }).locator("input[type=radio]").check();
    confere("🔵: escolher o WEG DRIVES como correto marca o 1888 - WEG DRIVES e desmarca os outros",
        JSON.stringify(await marcadosWeg()) === JSON.stringify(["1888 - WEG DRIVES & CONTROLS - AUTOMACAO LTDA"]) && (await cartaoWeg.locator(".correto-clientes").inputValue()) === "WEG DRIVES & CONTROLS AUTOMACAO", await marcadosWeg());

    // escolher outro correto e desmarcar um nome (a linha pelo nome exato)
    const cartaoNsc = pagina.locator(".grupo-clientes", { hasText: "Eletrica N.S.C. Ltda" });
    const linhaNome = (cartao, nome) => cartao.locator("tr", { has: pagina.locator("td.nome-clientes", { hasText: new RegExp(`^${nome.replace(/\./g, "\\.")}$`) }) });
    await linhaNome(cartaoNsc, "ELETRICA NSC").locator("input[type=radio]").check();
    confere("escolher outro nome muda o correto e o botão", (await cartaoNsc.locator(".correto-clientes").inputValue()) === "ELETRICA NSC" && (await cartaoNsc.locator(".btn-padronizar-clientes").innerText()) === "✅ Padronizar 4 agendamentos");
    await cartaoNsc.locator(".correto-clientes").fill("ELETRICA NSC LTDA");
    await linhaNome(cartaoNsc, "Eletrica N.S.C. Ltda").locator("input[type=checkbox]").uncheck();
    confere("digitar o correto marca o nome igual; desmarcado fica de fora da conta",
        await linhaNome(cartaoNsc, "ELETRICA NSC LTDA").locator("input[type=radio]").isChecked() && (await cartaoNsc.locator(".btn-padronizar-clientes").innerText()) === "✅ Padronizar 3 agendamentos");

    // cancelar a confirmação não muda nada
    aceitar = false;
    await cartaoNsc.locator(".btn-padronizar-clientes").click();
    await pagina.waitForTimeout(100);
    confere("a confirmação lista o que muda; cancelar não grava", confirmacao.includes('Padronizar 3 agendamentos para "ELETRICA NSC LTDA"?') && confirmacao.includes("• ELETRICA NSC (3) → ELETRICA NSC LTDA") && !confirmacao.includes("N.S.C.") && (await pagina.evaluate(() => window.__updates.length)) === 0, confirmacao);

    aceitar = true;
    await cartaoNsc.locator(".btn-padronizar-clientes").click();
    await esperar(() => !document.getElementById("avisoClientes").hidden);
    await esperar(() => !document.getElementById("btnProcurarClientes").disabled);
    const depois = await pagina.evaluate(() => ({
        clientes: window.__tabelas.agendamentos.filter(linha => [4, 5].includes(linha.id)).map(linha => linha.cliente),
        contrato: window.__tabelas.agendamentos.find(linha => linha.id === 7).outros_contratos,
        nsc: window.__tabelas.agendamentos.find(linha => linha.id === 6).cliente,
        aviso: document.getElementById("textoAvisoClientes").innerText,
        desfazer: !document.getElementById("btnDesfazerClientes").hidden,
        avisos: window.__avisosAgenda
    }));
    confere("padronizar: o cliente (com o da lixeira) e o dos outros contratos; o desmarcado fica",
        JSON.stringify(depois.clientes) === JSON.stringify(["ELETRICA NSC LTDA", "ELETRICA NSC LTDA"]) && depois.contrato[0].cliente === "ELETRICA NSC LTDA" && depois.contrato[0].proposta === "712804" && depois.nsc === "Eletrica N.S.C. Ltda", depois);
    confere("o aviso diz quantos, mostra o ↩️ e avisa a agenda aberta", depois.aviso === '✅ 3 agendamentos agora com "ELETRICA NSC LTDA".' && depois.desfazer && depois.avisos >= 1, depois);
    lista = await cartoes();
    const nscDepois = lista.find(cartao => cartao.titulo === "ELETRICA NSC LTDA");
    // 6: os 3 de antes, os 2 mudados e a coleta com o outro contrato
    confere("procura de novo sozinho: o que ficou (o desmarcado) continua no grupo", nscDepois && nscDepois.linhas.length === 2 && nscDepois.linhas[0].includes("ELETRICA NSC LTDA 6 agendamentos"), nscDepois);

    await pagina.click("#btnDesfazerClientes");
    await esperar(() => document.getElementById("textoAvisoClientes").innerText.startsWith("↩️"));
    await esperar(() => !document.getElementById("btnProcurarClientes").disabled);
    const desfeito = await pagina.evaluate(() => ({
        clientes: window.__tabelas.agendamentos.filter(linha => [4, 5].includes(linha.id)).map(linha => linha.cliente),
        contrato: window.__tabelas.agendamentos.find(linha => linha.id === 7).outros_contratos[0].cliente,
        desfazer: !document.getElementById("btnDesfazerClientes").hidden
    }));
    confere("↩️ Desfazer volta os nomes e o outro contrato; o botão some", JSON.stringify(desfeito.clientes) === JSON.stringify(["ELETRICA NSC", "ELETRICA NSC"]) && desfeito.contrato === "ELETRICA NSC" && !desfeito.desfazer, desfeito);

    // 🚫 não são o mesmo: some e fica guardado
    await pagina.locator(".grupo-clientes", { hasText: "Gama Engenharia Montagens" }).locator("button", { hasText: "Não são o mesmo cliente" }).click();
    lista = await cartoes();
    confere("🚫 esconde o grupo e guarda no navegador", !lista.some(cartao => cartao.titulo.startsWith("Gama")) && (await pagina.evaluate(() => JSON.parse(localStorage.getItem("adminClientesIgnorados")).length)) === 1 && (await pagina.innerText("#contagemClientes")).includes("1 ignorado"), await pagina.innerText("#contagemClientes"));
    await pagina.check("#mostrarIgnoradosClientes");
    const ignorado = pagina.locator(".grupo-clientes-ignorado", { hasText: "Gama Engenharia" });
    confere("Mostrar os ignorados traz de volta, com o 👁️", await ignorado.count() === 1 && (await ignorado.locator("button", { hasText: "Voltar a mostrar" }).count()) === 1);
    await pagina.uncheck("#mostrarIgnoradosClientes");

    // pesquisa
    await pagina.fill("#filtroClientes", "alfha");
    lista = await cartoes();
    confere("a pesquisa filtra pelos nomes (sem acento e maiúscula)", lista.length === 1 && lista[0].titulo === "CONSTRUTORA ALFA", lista.map(cartao => cartao.titulo));
    await pagina.fill("#filtroClientes", "");

    // ✋ juntar à mão
    await pagina.fill("#juntarClienteA", "BC Shopping");
    await pagina.fill("#juntarClienteB", "Balneário Shopping");
    await pagina.click("button[data-clique=juntarNomesClientes]");
    lista = await cartoes();
    confere("✋ juntar à mão: o cartão fica em cima", lista[0].tag.includes("Juntado à mão") && lista[0].linhas.length === 2, lista[0]);
    await pagina.fill("#juntarClienteA", "Não existe");
    await pagina.fill("#juntarClienteB", "BC Shopping");
    await pagina.click("button[data-clique=juntarNomesClientes]");
    confere("nome que não está na agenda: avisa", (await pagina.innerText("#toast")).includes("não estão na agenda"), await pagina.innerText("#toast"));
    await pagina.locator(".grupo-clientes", { hasText: "Juntado à mão" }).locator(".correto-clientes").fill("Balneário Shopping");
    await pagina.locator(".grupo-clientes", { hasText: "Juntado à mão" }).locator(".btn-padronizar-clientes").click();
    await esperar(() => document.getElementById("textoAvisoClientes").innerText.includes("Balneário Shopping"));
    await esperar(() => !document.getElementById("btnProcurarClientes").disabled);
    confere("padronizar o juntado à mão: o cartão some", (await pagina.evaluate(() => window.__tabelas.agendamentos.find(linha => linha.cliente === "BC Shopping"))) === undefined && !(await cartoes()).some(cartao => cartao.tag.includes("Juntado")));

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
