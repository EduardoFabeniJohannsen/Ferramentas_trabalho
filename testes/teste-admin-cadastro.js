// Admin: 📇 Cadastro dos clientes. A lista (o mesmo cliente com ou sem LTDA num só, os da lixeira
// fora, o cliente só do cadastro, a pesquisa), o editor (os locais do histórico e do cadastro, ▲ ▼,
// 🗑️ para os Tirados e ↩️ Voltar, ➕ Adicionar local, as dicas do último agendamento), o que o 💾
// Salvar confere e grava (o endereço trocado também vai para os tirados), o 🗑️ Apagar o cadastro,
// o ➕ Novo cliente, o aviso de quando falta a tabela no banco e o cadastro que acompanha o nome
// padronizado no 🏷️ Nomes dos clientes. Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };

// as linhas ficam em window.__tabelas: o select devolve uma cópia (eq/in e range), o update e o
// delete mexem nas que passam no eq, o upsert troca a linha da mesma chave (onConflict) ou cria.
// O que grava vai para window.__gravados; window.__erros[tabela] faz a tabela devolver o erro
const clienteFalso = `
window.__gravados = [];
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falhou) => {
                    try{
                        const erro = (window.__erros || {})[tabela];
                        if(erro) return ok({ data: null, error: erro });
                        const tabelas = window.__tabelas;
                        const linhas = tabelas[tabela] = tabelas[tabela] || [];
                        const copia = (valor) => JSON.parse(JSON.stringify(valor));
                        const filtros = chamadas.filter(c => c[0] === "eq" || c[0] === "in");
                        const passa = (linha) => filtros.every(([op, coluna, valor]) => op === "eq" ? linha[coluna] === valor : valor.includes(linha[coluna]));
                        const upsert = chamadas.find(c => c[0] === "upsert");
                        if(upsert){
                            const dados = copia(upsert[1]);
                            const chave = upsert[2]?.onConflict || "id";
                            const linha = linhas.find(outra => outra[chave] === dados[chave]) || linhas[linhas.push({}) - 1];
                            Object.assign(linha, dados, { atualizado_em: "2026-12-22T13:00:00Z", atualizado_por: "chefe@t" });
                            window.__gravados.push({ tabela, modo: "upsert", dados: upsert[1], opcoes: upsert[2] });
                            return ok({ data: [copia(linha)], error: null });
                        }
                        if(chamadas.some(c => c[0] === "delete")){
                            tabelas[tabela] = linhas.filter(linha => !passa(linha));
                            window.__gravados.push({ tabela, modo: "delete", filtros: copia(filtros) });
                            return ok({ data: null, error: null });
                        }
                        const update = chamadas.find(c => c[0] === "update");
                        if(update){
                            const alvo = linhas.filter(passa);
                            alvo.forEach(linha => Object.assign(linha, copia(update[1])));
                            window.__gravados.push({ tabela, modo: "update", dados: update[1], filtros: copia(filtros) });
                            return ok({ data: copia(alvo), error: null });
                        }
                        const faixa = chamadas.find(c => c[0] === "range");
                        const achadas = linhas.filter(passa);
                        return ok({ data: copia(faixa ? achadas.slice(faixa[1], faixa[2] + 1) : achadas), error: null });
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
        channel: () => ({ on(){ return this; }, subscribe(){ return this; }, track: async () => "ok", send: async () => "ok", presenceState: () => ({}) }),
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

// a agenda: entrega (o cliente no destino) e coleta (o cliente na origem)
let id = 0;
const entrega = (cliente, data, nome, endereco, extra = {}) =>
    ({ id: ++id, tipo: "Entrega", cliente, data, origem_nome: "W Rental", origem_endereco: "Rod. BR 101, km 1", destino_nome: nome, destino_endereco: endereco, ...extra });
const coleta = (cliente, data, nome, endereco, extra = {}) =>
    ({ id: ++id, tipo: "Coleta", cliente, data, origem_nome: nome, origem_endereco: endereco, destino_nome: "W Rental", destino_endereco: "Rod. BR 101, km 1", ...extra });

const AGENDA = [
    entrega("Construtora Alfa Ltda", "2026-12-10", "Obra Centro", "Rua B, 200, Centro, Brusque/SC",
        { link_destino: "https://maps.app/b", contato: "Ana 47 9999", emails: "fin@alfa.com", forma_pagamento: "Boleto", prazos_pagamento: [28, 56] }),
    coleta("Construtora Alfa Ltda", "2026-11-01", "Obra Norte", "Rua C, 5, Itajaí/SC", { contato: "Beto" }),
    entrega("Construtora Alfa Ltda", "2026-09-01", "Lixo", "Rua Lixo, 1", { excluido_em: "2026-09-02T10:00:00Z" }),
    entrega("CONSTRUTORA ALFA", "2026-08-01", "Galpão", "Rua D, 9, Joinville/SC"),
    entrega("Mercado Beta", "2026-12-05", "Loja", "Av. Brasil, 10, Blumenau/SC"),
    entrega("Gama Engenharia", "2026-12-01", "Obra Velha", "Rua Velha, 2, Gaspar/SC"),
    entrega("Gama Engenharia", "2026-11-15", "Obra Nova", "Rua N, 3, Gaspar/SC"),
    entrega("", "2026-12-01", "Sem cliente", "Rua X, 1")
];

const CADASTRO = [
    { chave: "GAMA ENGENHARIA", nome: "Gama Engenharia", locais: [{ nome: "Sede", endereco: "Rua G, 1, Gaspar/SC", link: "", contato: "Gil" }],
        ocultos: ["Rua Velha, 2, Gaspar/SC"], emails: "nf@gama.com", forma_pagamento: "Depósito", prazos_pagamento: [30],
        atualizado_em: "2026-12-20T13:00:00Z", atualizado_por: "chefe@t" },
    { chave: "DELTA MONTAGENS", nome: "Delta Montagens", locais: [{ nome: "Pátio", endereco: "Rua M, 8, Navegantes/SC", link: "", contato: "" }],
        ocultos: [], emails: "", forma_pagamento: "", prazos_pagamento: [], atualizado_em: null, atualizado_por: null }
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
    await contexto.addInitScript(([agenda, cadastro]) => {
        window.__tabelas = { agendamentos: agenda, clientes_cadastro: cadastro };
    }, [AGENDA, CADASTRO]);
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", e => erros.push(e.message));
    pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Erro ao salvar o cadastro/.test(m.text())) erros.push(m.text()); });
    let confirmacao = "";
    pagina.on("dialog", dialogo => { confirmacao = dialogo.message(); return dialogo.accept(); });
    await pagina.goto("http://site.test/admin.html");
    await pagina.waitForSelector("#abasAdmin button[data-arg=cadastro]");

    const esperar = async (condicao, argumento) => {
        for(let vez = 0; vez < 80; vez++){
            if(await pagina.evaluate(condicao, argumento)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };
    const texto = (seletor) => pagina.innerText(seletor);
    const toast = () => texto("#toast");
    const gravados = (modo) => pagina.evaluate((modo) => window.__gravados.filter(g => g.tabela === "clientes_cadastro" && (!modo || g.modo === modo)), modo);
    const lista = () => pagina.$$eval("#listaCadastro .cliente-cadastro", botoes => botoes.map(botao => ({
        nome: botao.querySelector("strong").innerText,
        resumo: botao.querySelector("small").innerText,
        selo: botao.querySelector(".selo-cadastro").innerText,
        com: botao.classList.contains("com-cadastro")
    })));
    const abrir = async (nome) => {
        await pagina.locator("#listaCadastro .cliente-cadastro", { has: pagina.locator("strong", { hasText: new RegExp(`^${nome}$`) }) }).click();
        await pagina.waitForSelector("#editorCadastro:not([hidden])");
    };
    // cada local do editor: o selo e os campos
    const locais = () => pagina.$$eval("#editorCadastro .local-cadastro", cartoes => cartoes.map(cartao => ({
        selo: cartao.querySelector(".local-cadastro-topo span").innerText,
        nome: cartao.querySelector("[data-campo=nome]").value,
        endereco: cartao.querySelector("[data-campo=endereco]").value,
        link: cartao.querySelector("[data-campo=link]").value,
        contato: cartao.querySelector("[data-campo=contato]").value
    })));
    const cartao = (indice) => pagina.locator("#editorCadastro .local-cadastro").nth(indice);
    const enderecos = async () => (await locais()).map(local => local.endereco);
    const salvar = async () => { await pagina.click("#btnSalvarCadastro"); await pagina.waitForTimeout(150); };

    // ---------- a aba e a lista ----------
    confere("o Admin abre na aba dos 👥 Usuários: o 📇 Cadastro escondido e sem ler os clientes",
        await pagina.isVisible("#secaoUsuarios") && await pagina.isHidden("#secaoCadastro") && await pagina.evaluate(() => agendaCadastroAdmin === null));
    await pagina.click("#abasAdmin button[data-arg=cadastro]");
    await esperar(() => document.querySelectorAll("#listaCadastro .cliente-cadastro").length > 0);
    confere("abrir a aba do 📇 Cadastro já carrega os clientes (sem o 🔍); as outras seções somem",
        await pagina.isVisible("#secaoCadastro") && await pagina.isHidden("#secaoUsuarios") && await pagina.isHidden("#secaoErros") &&
        (await pagina.getAttribute("#abasAdmin button[data-arg=cadastro]", "aria-pressed")) === "true");
    let clientes = await lista();
    confere("um cliente por nome (com ou sem LTDA juntos, o nome mais usado), os só do cadastro também, em ordem; sem o cliente em branco",
        JSON.stringify(clientes.map(c => c.nome)) === JSON.stringify(["Construtora Alfa Ltda", "Delta Montagens", "Gama Engenharia", "Mercado Beta"]), clientes.map(c => c.nome));
    confere("a contagem e o botão de carregar de novo", (await texto("#contagemCadastro")) === "4 clientes, 2 com cadastro" && (await texto("#btnCarregarCadastro")).includes("Carregar de novo"), await texto("#contagemCadastro"));
    confere("o resumo: agendamentos fora da lixeira, o último dia e os locais (os do histórico, um por endereço)",
        clientes[0].resumo === "3 agendamentos · último em 10/12/2026 · 3 locais" && clientes[0].selo === "Só o histórico" && !clientes[0].com, clientes[0]);
    confere("com cadastro: os locais dele e os do histórico, sem os tirados; o selo",
        clientes[2].resumo === "2 agendamentos · último em 01/12/2026 · 2 locais" && clientes[2].selo === "📇 Com cadastro" && clientes[2].com, clientes[2]);
    confere("cliente só do cadastro: sem agendamento", clientes[1].resumo === "sem agendamento · 1 local", clientes[1]);
    await pagina.screenshot({ path: path.join(saida, "admin-cadastro-lista.png"), fullPage: false, clip: await pagina.locator("#secaoCadastro").boundingBox() });

    await pagina.fill("#filtroCadastro", "beta");
    confere("a pesquisa filtra enquanto digita (sem acento e maiúscula)", JSON.stringify((await lista()).map(c => c.nome)) === '["Mercado Beta"]', await lista());
    await pagina.fill("#filtroCadastro", "zzz");
    confere("nenhum achado: avisa", (await texto("#listaCadastro")).includes("Nenhum cliente com esse nome."));
    await pagina.fill("#filtroCadastro", "");

    // ---------- o editor: cliente só com o histórico ----------
    await abrir("Construtora Alfa Ltda");
    confere("abre o editor no lugar da lista", await pagina.isHidden("#listaCadastroTudo") && (await texto("#editorCadastro h3")) === "Construtora Alfa Ltda");
    let lidos = await locais();
    confere("os locais do histórico, o mais recente primeiro, com o nome, link e contato da última vez",
        JSON.stringify(lidos.map(l => [l.nome, l.endereco, l.link, l.contato])) === JSON.stringify([
            ["Obra Centro", "Rua B, 200, Centro, Brusque/SC", "https://maps.app/b", "Ana 47 9999"],
            ["Obra Norte", "Rua C, 5, Itajaí/SC", "", "Beto"],
            ["Galpão", "Rua D, 9, Joinville/SC", "", ""]
        ]), lidos);
    confere("cada um diz que é do histórico e quando foi usado", lidos[0].selo === "🕓 do histórico · usado em 10/12/2026" && lidos[1].selo === "🕓 do histórico · usado em 01/11/2026", lidos.map(l => l.selo));
    const dicas = await pagina.evaluate(() => ({
        emails: document.querySelector("#editorCadastro [data-campo=emails]").placeholder,
        forma: document.querySelector("#editorCadastro [data-campo=forma] option").innerText,
        prazos: document.querySelector("#editorCadastro [data-campo=prazos]").placeholder
    }));
    confere("e-mails e pagamento vazios, com os do último agendamento de dica",
        dicas.emails === "Vazio: os do último agendamento (fin@alfa.com)" && dicas.forma === "Do último agendamento (Boleto)" && dicas.prazos === "Vazio: 28/56 (do último agendamento)", dicas);
    confere("sem cadastro: sem o 🗑️ Apagar; o resumo diz que ainda não tem", !(await pagina.isVisible(".perigo-cadastro")) && (await texto("#editorCadastro")).includes("ainda sem cadastro"));
    confere("o ▲ do primeiro e o ▼ do último desligados", await cartao(0).locator("button", { hasText: "▲" }).isDisabled() && await cartao(2).locator("button", { hasText: "▼" }).isDisabled());

    // ▲ ▼, editar, tirar e voltar
    await cartao(2).locator("button", { hasText: "▲" }).click();
    confere("▲ sobe o local", JSON.stringify(await enderecos()) === JSON.stringify(["Rua B, 200, Centro, Brusque/SC", "Rua D, 9, Joinville/SC", "Rua C, 5, Itajaí/SC"]), await enderecos());
    await cartao(0).locator("[data-campo=contato]").fill("Ana 47 9999-0000\n  Portaria 47 3333  ");
    await cartao(1).locator("[data-campo=endereco]").fill("Rua D, 99, Joinville/SC");
    await cartao(2).locator("button", { hasText: "🗑️" }).click();
    confere("🗑️ tira o local e põe nos Tirados", JSON.stringify(await enderecos()) === JSON.stringify(["Rua B, 200, Centro, Brusque/SC", "Rua D, 99, Joinville/SC"]) && (await texto(".tirados-cadastro")).includes("Rua C, 5, Itajaí/SC"), await enderecos());
    confere("o que foi digitado continua depois de redesenhar", (await locais())[1].endereco === "Rua D, 99, Joinville/SC" && (await locais())[0].contato.startsWith("Ana 47 9999-0000"));
    await pagina.click(".tirados-cadastro button");
    confere("↩️ Voltar põe o local de volta como estava no histórico", JSON.stringify((await locais())[2]) === JSON.stringify({ selo: "🕓 do histórico · usado em 01/11/2026", nome: "Obra Norte", endereco: "Rua C, 5, Itajaí/SC", link: "", contato: "Beto" }) && !(await pagina.isVisible(".tirados-cadastro")), await locais());
    await cartao(2).locator("button", { hasText: "🗑️" }).click();

    // ➕ e o que o Salvar confere
    await pagina.click("#editorCadastro button:has-text('➕ Adicionar local')");
    confere("➕ Adicionar local: um cartão novo, vazio, com o cursor nele", (await locais()).length === 3 && (await locais())[2].selo === "➕ novo" && await pagina.evaluate(() => document.activeElement?.dataset.campo === "nome"));
    await salvar();
    confere("local sem endereço: não salva e diz qual", (await toast()) === "O local 3 está sem endereço." && (await gravados()).length === 0, await toast());
    await cartao(2).locator("[data-campo=endereco]").fill("rua b,  200, centro, brusque/sc");
    await salvar();
    confere("dois locais com o mesmo endereço (maiúscula e espaço não contam): não salva", (await toast()) === "Os locais 1 e 3 têm o mesmo endereço." && (await gravados()).length === 0, await toast());
    await cartao(2).locator("[data-campo=endereco]").fill("Rua E, 7, Brusque/SC");
    await cartao(2).locator("[data-campo=nome]").fill(" Depósito ");
    await pagina.fill("#editorCadastro [data-campo=emails]", "fin@alfa.com\n  compras@alfa.com  \n\n");
    await pagina.selectOption("#editorCadastro [data-campo=forma]", "Boleto");
    await pagina.fill("#editorCadastro [data-campo=prazos]", "28/35, 42");
    await pagina.setViewportSize({ width: 1400, height: 1500 });
    await pagina.locator("#secaoCadastro").screenshot({ path: path.join(saida, "admin-cadastro-editor.png") });
    await salvar();
    let gravado = (await gravados("upsert")).pop();
    confere("💾 grava o cadastro do cliente pela chave (upsert), com os locais na ordem da tela, limpos",
        gravado?.opcoes?.onConflict === "chave" && JSON.stringify(gravado.dados) === JSON.stringify({
            chave: "CONSTRUTORA ALFA",
            nome: "Construtora Alfa Ltda",
            locais: [
                { nome: "Obra Centro", endereco: "Rua B, 200, Centro, Brusque/SC", link: "https://maps.app/b", contato: "Ana 47 9999-0000\nPortaria 47 3333" },
                { nome: "Galpão", endereco: "Rua D, 99, Joinville/SC", link: "", contato: "" },
                { nome: "Depósito", endereco: "Rua E, 7, Brusque/SC", link: "", contato: "" }
            ],
            ocultos: ["Rua C, 5, Itajaí/SC", "Rua D, 9, Joinville/SC"],
            emails: "fin@alfa.com\ncompras@alfa.com",
            forma_pagamento: "Boleto",
            prazos_pagamento: [28, 35, 42]
        }), gravado?.dados);
    confere("o tirado e o endereço de antes do local que mudou vão para os ocultos (não voltam pelo histórico)", JSON.stringify(gravado?.dados.ocultos) === '["Rua C, 5, Itajaí/SC","Rua D, 9, Joinville/SC"]');
    confere("avisa que salvou", (await toast()).startsWith("✅ Cadastro de Construtora Alfa Ltda salvo."), await toast());
    lidos = await locais();
    confere("o editor reabre com o que ficou no banco: os locais do cadastro, os dois tirados, quem salvou e quando",
        lidos.length === 3 && lidos.every(l => l.selo === "📇 do cadastro") && (await pagina.$$(".tirado-cadastro")).length === 2 &&
        (await texto("#editorCadastro")).includes("cadastro salvo em 22/12/2026") && (await texto("#editorCadastro")).includes("por chefe@t"), [lidos.map(l => l.selo), await texto("#editorCadastro .dica-admin")]);
    confere("agora tem o 🗑️ Apagar; os campos com o que foi salvo",
        await pagina.isVisible(".perigo-cadastro") && (await pagina.inputValue("#editorCadastro [data-campo=prazos]")) === "28/35/42" && (await pagina.inputValue("#editorCadastro [data-campo=forma]")) === "Boleto");
    confere("a lista conta o cadastro novo", (await texto("#contagemCadastro")) === "4 clientes, 3 com cadastro" && (await lista())[0].selo === "📇 Com cadastro", await texto("#contagemCadastro"));

    // ---------- cliente que já tem cadastro ----------
    await pagina.click("#editorCadastro button:has-text('← Voltar à lista')");
    confere("← Voltar à lista", await pagina.isVisible("#listaCadastroTudo") && await pagina.isHidden("#editorCadastro"));
    await abrir("Gama Engenharia");
    lidos = await locais();
    confere("com cadastro: os do cadastro primeiro, depois os do histórico; o tirado fica nos Tirados",
        JSON.stringify(lidos.map(l => [l.selo, l.endereco])) === JSON.stringify([["📇 do cadastro", "Rua G, 1, Gaspar/SC"], ["🕓 do histórico · usado em 15/11/2026", "Rua N, 3, Gaspar/SC"]]) &&
        (await texto(".tirados-cadastro")).includes("Rua Velha, 2, Gaspar/SC"), lidos);
    confere("os e-mails e o pagamento do cadastro nos campos",
        (await pagina.inputValue("#editorCadastro [data-campo=emails]")) === "nf@gama.com" && (await pagina.inputValue("#editorCadastro [data-campo=forma]")) === "Depósito" && (await pagina.inputValue("#editorCadastro [data-campo=prazos]")) === "30");
    await pagina.click(".perigo-cadastro");
    await pagina.waitForTimeout(150);
    const apagou = (await gravados("delete")).pop();
    confere("🗑️ Apagar o cadastro pergunta antes e apaga pela chave", confirmacao.startsWith("Apagar o cadastro de Gama Engenharia?") && JSON.stringify(apagou?.filtros) === '[["eq","chave","GAMA ENGENHARIA"]]', [confirmacao, apagou]);
    lidos = await locais();
    confere("depois de apagar, volta o histórico inteiro (o tirado também)", (await toast()).startsWith("Cadastro de Gama Engenharia apagado") &&
        JSON.stringify(lidos.map(l => l.endereco)) === JSON.stringify(["Rua Velha, 2, Gaspar/SC", "Rua N, 3, Gaspar/SC"]) && !(await pagina.isVisible(".perigo-cadastro")), lidos);

    // cliente só do cadastro: apagado, sai da lista
    await pagina.click("#editorCadastro button:has-text('Cancelar')");
    await abrir("Delta Montagens");
    await pagina.click(".perigo-cadastro");
    await pagina.waitForTimeout(150);
    confere("cliente só do cadastro: apagado, sai da lista e o editor fecha", await pagina.isHidden("#editorCadastro") && !(await lista()).some(c => c.nome === "Delta Montagens"), (await lista()).map(c => c.nome));

    // ---------- ➕ Novo cliente ----------
    await pagina.click("#listaCadastroTudo button:has-text('➕ Novo cliente')");
    confere("➕ Novo cliente: o editor com o campo do nome e nenhum local", await pagina.isVisible("#editorCadastro [data-campo=nome]") && (await texto("#editorCadastro .locais-cadastro")).includes("Nenhum local ainda."));
    const antes = (await gravados("upsert")).length;
    await salvar();
    confere("sem nome: não salva", (await toast()) === "Escreva o nome do cliente." && (await gravados("upsert")).length === antes, await toast());
    await pagina.locator("#editorCadastro [data-campo=nome]").first().fill("mercado beta ltda");
    await salvar();
    confere("nome de um cliente que já existe: não salva", (await toast()) === "Já existe o cliente mercado beta ltda: abra ele na lista." && (await gravados("upsert")).length === antes, await toast());
    await pagina.locator("#editorCadastro > label [data-campo=nome]").fill("  Epsilon  Obras ");
    await pagina.click("#editorCadastro button:has-text('➕ Adicionar local')");
    await cartao(0).locator("[data-campo=endereco]").fill("Rua Z, 1, Itapema/SC");
    await salvar();
    gravado = (await gravados("upsert")).pop();
    confere("o cliente novo é gravado com a chave do nome", gravado?.dados.chave === "EPSILON OBRAS" && gravado.dados.nome === "Epsilon Obras" && gravado.dados.locais.length === 1 && JSON.stringify(gravado.dados.ocultos) === "[]", gravado?.dados);
    confere("e entra na lista; o editor reabre com o nome como título", (await lista()).some(c => c.nome === "Epsilon Obras" && c.resumo === "sem agendamento · 1 local") && (await texto("#editorCadastro h3")) === "Epsilon Obras", await lista());

    // ---------- 🏷️ Nomes dos clientes: o cadastro acompanha o nome padronizado ----------
    const moveu = await pagina.evaluate(async () => {
        const nomes = () => window.__tabelas.clientes_cadastro.map(linha => `${linha.chave}|${linha.nome}`).sort();
        const desfazer = {};
        await moverCadastroDosNomes(["Construtora Alfa Ltda", "CONSTR. ALFA"], "Alfa Construções", desfazer);
        const depois = nomes();
        await desfazerMoverCadastro(desfazer);
        const desfeito = nomes();
        const jaTem = {};
        await moverCadastroDosNomes(["Epsilon Obras"], "Construtora Alfa", jaTem);
        return { depois, desfazer: desfazer.cadastro, desfeito, jaTem: jaTem.cadastro || null, fim: nomes() };
    });
    confere("padronizar para outro nome leva o cadastro junto (nova chave e nome) e o ↩️ Desfazer traz de volta",
        moveu.depois.includes("ALFA CONSTRUCOES|Alfa Construções") && !moveu.depois.some(n => n.startsWith("CONSTRUTORA ALFA|")) &&
        moveu.desfeito.includes("CONSTRUTORA ALFA|Construtora Alfa Ltda") && JSON.stringify(moveu.desfazer) === JSON.stringify({ chave: "CONSTRUTORA ALFA", nome: "Construtora Alfa Ltda", nova: "ALFA CONSTRUCOES" }), moveu);
    confere("o nome correto que já tem cadastro fica com o dele (não mexe)", moveu.jaTem === null && moveu.fim.includes("EPSILON OBRAS|Epsilon Obras") && moveu.fim.includes("CONSTRUTORA ALFA|Construtora Alfa Ltda"), moveu);

    // ---------- sem a tabela no banco ----------
    await pagina.evaluate(() => { window.__erros = { clientes_cadastro: { code: "PGRST205", message: "Could not find the table 'public.clientes_cadastro' in the schema cache" } }; });
    await pagina.click("#editorCadastro button:has-text('← Voltar à lista')");
    await pagina.click("#btnCarregarCadastro");
    await esperar(() => !document.getElementById("avisoCadastro").hidden);
    clientes = await lista();
    confere("sem a tabela: avisa, mas mostra os clientes da agenda (todos só com o histórico)",
        (await texto("#avisoCadastro")).startsWith("Falta criar a tabela clientes_cadastro no Supabase") && clientes.length === 3 && clientes.every(c => c.selo === "Só o histórico"), [await texto("#avisoCadastro"), clientes]);
    await abrir("Mercado Beta");
    confere("sem a tabela: o editor abre, mas o 💾 Salvar fica desligado, com o aviso", await pagina.isDisabled("#btnSalvarCadastro") && (await texto("#editorCadastro .aviso-cadastro")).startsWith("Falta criar a tabela"));

    // a tabela some entre carregar e salvar: avisa e desliga o Salvar
    await pagina.evaluate(() => { window.__erros = {}; });
    await pagina.click("#editorCadastro button:has-text('← Voltar à lista')");
    await pagina.click("#btnCarregarCadastro");
    await esperar(() => document.getElementById("avisoCadastro").hidden);
    await abrir("Mercado Beta");
    await pagina.evaluate(() => { window.__erros = { clientes_cadastro: { code: "42P01", message: "relation \"public.clientes_cadastro\" does not exist" } }; });
    await salvar();
    confere("erro ao salvar sem a tabela: o toast, o aviso e o Salvar desligado", (await toast()).startsWith("Erro ao salvar o cadastro") && !(await pagina.isHidden("#avisoCadastro")) && await pagina.isDisabled("#btnSalvarCadastro"), await toast());

    // celular
    await pagina.evaluate(() => { window.__erros = {}; });
    await pagina.setViewportSize({ width: 420, height: 1600 });
    await pagina.click("#editorCadastro button:has-text('← Voltar à lista')");
    await abrir("Construtora Alfa Ltda");
    const largura = await pagina.evaluate(() => document.querySelector("#editorCadastro .local-cadastro").scrollWidth <= document.querySelector("#editorCadastro").clientWidth + 1);
    confere("celular: os campos em uma coluna, sem passar da largura", largura);
    await pagina.locator("#secaoCadastro").screenshot({ path: path.join(saida, "admin-cadastro-celular.png") });

    // a última aba aberta volta aberta (e já carregada)
    await pagina.reload();
    await esperar(() => document.querySelectorAll("#listaCadastro .cliente-cadastro").length > 0);
    confere("recarregar a página volta na aba do 📇 Cadastro, já carregada", await pagina.isVisible("#secaoCadastro") && await pagina.isHidden("#secaoUsuarios"));

    confere("sem erros na página", erros.length === 0, erros);

    await navegador.close();
    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;

})().catch(async erro => {
    console.error(erro);
    await navegador?.close();
    process.exitCode = 1;
});
