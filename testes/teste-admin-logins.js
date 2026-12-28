// Admin: os usuários e os logins de terceiro (admin.html). O cartão de cada login (à esquerda o
// usuário, o grupo e o Ativo; à direita as páginas, o estoque e as de terceiro, em botões que
// quebram a linha: cabe na tela, no computador e no celular), o Grupo (🏢 Colaborador / 🤝
// Terceiro: passar para terceiro pergunta e tira as páginas internas e as filiais), o cartão do
// terceiro só com as páginas de terceiro, o filtro dos grupos, a Transportadora ao lado das Viagens
// (qual transportadora é o login), o usuário simples sem o domínio, o "Novo usuário" de terceiro num passo (o usuário sugerido pelo nome, o 🎲
// da senha, a função gerenciar-logins e o acesso para mandar com o 📋), o 🔑 que troca a senha e os
// avisos (função não publicada, usuário que já existe, sem o SQL dos terceiros). Liga a:
// admin-tela.js, admin-grupos.js, admin-transportadora.js, admin-logins.js, login-usuario.js.
// Banco simulado: nada aqui toca o Supabase de produção.
const { chromium } = require("playwright-core");
const { acompanharRede } = require("./rede-parada.js");
const fs = require("fs");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");
const saida = path.join(__dirname, "capturas");
fs.mkdirSync(saida, { recursive: true });

const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2" };

// banco simulado: cada consulta guarda as chamadas e a resposta vem de responderFalso; a Edge
// Function responde por window.__funcao (as chamadas ficam em window.__invocacoes). No arquivo
// servido: a CSP não deixa montar função de texto na página
const clienteFalso = () => `
window.__responder = ${responderFalso.toString()};
window.supabase = { createClient(){
    const consulta = (tabela) => {
        const chamadas = [];
        const q = new Proxy(function(){}, {
            get(_, nome){
                if(nome === "then") return (ok, falha) => Promise.resolve(window.__responder(tabela, chamadas)).then(ok, falha);
                return (...args) => { chamadas.push([nome, args]); return q; };
            }
        });
        return q;
    };
    const canal = () => ({
        on(){ return this; }, subscribe(aviso){ if(typeof aviso === "function") aviso("SUBSCRIBED"); return this; },
        track: async () => "ok", untrack: async () => "ok", send: async () => "ok", unsubscribe: async () => "ok", presenceState: () => ({})
    });
    return {
        from: consulta,
        rpc: async () => ({ data: null, error: null }),
        channel: canal,
        removeChannel: async () => "ok",
        auth: {
            getSession: async () => ({ data: { session: { user: { id: "adm", email: "admin@wrental.com", app_metadata: { role: "admin" } } } }, error: null }),
            onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } })
        },
        functions: { invoke: async (nome, opcoes) => {
            if(nome !== "gerenciar-logins") return { data: null, error: null };
            (window.__invocacoes = window.__invocacoes || []).push(opcoes?.body);
            return window.__funcao(opcoes?.body);
        } },
        storage: { from: () => ({}) }
    };
}};`;

// o RECURSOS_TERCEIRO vem do paginas.js de verdade
const authFalso = `
function ehAdmin(){ return Promise.resolve(true); }
function temAcesso(){ return true; }
function temFilial(){ return true; }
function existeLoginSalvo(){ return true; }
function carregarPerfil(){ return Promise.resolve({}); }
function fazerLogout(){}
function recursoDaPagina(nome){ return String(nome || "").replace(/\\.html$/i, "").toLowerCase(); }
function nomeArquivoAtual(){ return "admin.html"; }`;

const TRANSPORTADORAS = [{ id: 2, nome: "Magnus" }, { id: 1, nome: "Transportes Dionizio" }];

const MOTORISTAS = [
    { id: 7, transportadora: "Transportes Dionizio", nome: "João Silva" },
    { id: 8, transportadora: "Magnus", nome: "Pedro Souza" }
];

const PERFIS = [
    { id: "p1", email: "ana@wrental.com", acessos: ["propostas", "agenda"], filiais: ["ITAJAI"], ativo: true, motorista_id: null, grupo: "colaborador", transportadora_id: null },
    // a agenda marcada por engano num terceiro: fica travada
    { id: "p2", email: "dionizio@login.wrental.invalid", acessos: ["viagens", "agenda"], filiais: [], ativo: true, motorista_id: null, grupo: "terceiro", transportadora_id: 1 },
    { id: "p3", email: "joao.silva@login.wrental.invalid", acessos: ["motorista"], filiais: [], ativo: true, motorista_id: 7, grupo: "terceiro", transportadora_id: null }
];

// a resposta de cada tabela (perfis, motoristas, transportadoras; as outras vêm vazias)
function responderFalso(tabela, chamadas){
    const chamou = (nome) => chamadas.find(([metodo]) => metodo === nome);
    const umaLinha = !!chamou("maybeSingle") || !!chamou("single");
    if(tabela === "motoristas") return { data: window.__motoristas, error: null };
    if(tabela === "transportadoras") return { data: window.__transportadoras, error: null };
    if(tabela === "perfis"){
        // sem o SQL dos terceiros: as linhas vêm sem o grupo e sem a transportadora
        const linha = (perfil) => { const copia = { ...perfil }; if(window.__semSql){ delete copia.grupo; delete copia.transportadora_id; } return copia; };
        const update = chamou("update");
        if(update){
            (window.__updates = window.__updates || []).push(update[1][0]);
            const perfil = window.__perfis.find(p => p.id === chamou("eq")[1][1]);
            Object.assign(perfil, update[1][0]);
            return { data: [linha(perfil)], error: null };
        }
        return { data: umaLinha ? null : window.__perfis.map(linha), error: null };
    }
    return { data: umaLinha ? null : [], error: null, count: 0 };
}

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

(async () => {

    const navegador = await chromium.launch({ channel: "chrome", headless: true });

    // config: { semSql }
    const abrir = async (config = {}) => {
        const contexto = await navegador.newContext({ viewport: { width: 1400, height: 900 } });
        await contexto.route("**/*", (rota) => {
            const url = new URL(rota.request().url());
            if(url.pathname.endsWith("/vendor/supabase-2.45.0.js")) return rota.fulfill({ contentType: "text/javascript", body: clienteFalso() });
            if(url.hostname !== "admin.test") return rota.abort();
            if(url.pathname.endsWith("auth-guard.js")) return rota.fulfill({ contentType: "text/javascript", body: authFalso });
            const caminho = path.join(raiz, decodeURIComponent(url.pathname));
            if(!fs.existsSync(caminho)) return rota.fulfill({ status: 404, body: "" });
            return rota.fulfill({ contentType: tipos[path.extname(caminho)] || "text/plain", body: fs.readFileSync(caminho) });
        });
        await contexto.addInitScript(({ config, perfis, motoristas, transportadoras }) => {
            window.__semSql = !!config.semSql;
            window.__perfis = perfis;
            window.__motoristas = motoristas;
            window.__transportadoras = transportadoras;
            // "ok" | "existe" (o usuário já existe) | "sem-funcao" (não publicada)
            window.__modoFuncao = "ok";
            window.__funcao = async (corpo) => {
                if(window.__modoFuncao === "sem-funcao") return { data: null, error: { name: "FunctionsHttpError", context: { status: 404, json: async () => ({}) } } };
                if(window.__modoFuncao === "existe") return { data: null, error: { name: "FunctionsHttpError", context: { status: 409, json: async () => ({ erro: "Esse usuário já existe: escolha outro" }) } } };
                if(corpo.acao === "senha") return { data: { ok: true }, error: null };
                window.__perfis.push({ id: "p9", email: corpo.email, acessos: [corpo.tipo === "motorista" ? "motorista" : "viagens"], filiais: [], ativo: true,
                    motorista_id: corpo.motorista_id || null, grupo: "terceiro", transportadora_id: corpo.transportadora_id || null });
                return { data: { id: "p9", email: corpo.email }, error: null };
            };
        }, { config, perfis: JSON.parse(JSON.stringify(PERFIS)), motoristas: MOTORISTAS, transportadoras: TRANSPORTADORAS });
        const pagina = await contexto.newPage();
        const esperarRede = acompanharRede(pagina);
        const erros = [];
        const dialogos = [];
        pagina.on("pageerror", e => erros.push(e.message));
        pagina.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED/.test(m.text())) erros.push(m.text()); });
        // o prompt do 🔑 aceita a senha que já vem sugerida
        pagina.on("dialog", d => { dialogos.push([d.type(), d.message(), d.defaultValue()]); d.accept(d.type() === "prompt" ? d.defaultValue() : undefined); });
        await pagina.goto("http://admin.test/admin.html");
        await esperarRede();
        return { contexto, pagina, erros, dialogos };
    };

    // (a CSP barra o waitForFunction: confere de tempo em tempo)
    const esperar = async (pagina, teste, arg, tempo = 4000) => {
        const fim = Date.now() + tempo;
        while(Date.now() < fim){
            if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
            await pagina.waitForTimeout(50);
        }
        return false;
    };

    {
        const { contexto, pagina, erros, dialogos } = await abrir();
        await esperar(pagina, () => document.querySelectorAll("#corpoAdmin .cartao-usuario-admin").length === 3);

        // o cartão pelo usuário exato (o nome das transportadoras está nas opções de todo cartão)
        const linha = (usuario) => pagina.locator("#corpoAdmin .cartao-usuario-admin", { has: pagina.locator(".nome-usuario-admin", { hasText: new RegExp(`^${usuario.replace(/\./g, "\\.")}$`) }) });
        const caixa = (texto, rotulo) => linha(texto).locator(`input[title^="${rotulo}"]`);
        const toast = () => pagina.innerText("#toast");

        confere("Admin: abre sem erro", erros.length === 0, erros);

        // ---------- os cartões ----------
        const usuarios = await pagina.$$eval("#corpoAdmin .nome-usuario-admin", l => l.map(u => u.textContent));
        confere("o usuário simples aparece sem o domínio (o e-mail, inteiro)", JSON.stringify(usuarios) === JSON.stringify(["ana@wrental.com", "dionizio", "joao.silva"]), usuarios);
        const cartao = await pagina.evaluate(() => {
            const primeiro = document.querySelector("#corpoAdmin .cartao-usuario-admin");
            const viagens = primeiro.querySelector('input[title="Viagens (transportadora)"]');
            return {
                quem: !!primeiro.querySelector(".quem-usuario-admin select.select-grupo-admin") && !!primeiro.querySelector('.quem-usuario-admin input[title="Usuário ativo"]'),
                linhas: [...primeiro.querySelectorAll(".rotulo-acessos-admin")].map(rotulo => rotulo.textContent),
                nomeViagens: viagens.closest(".chip-admin").innerText.trim(),
                aoLado: viagens.closest(".par-terceiro-admin").querySelector("select")?.className
            };
        });
        confere("o cartão: o usuário, o grupo e o Ativo à esquerda; as páginas, o estoque e as de terceiro, com a transportadora logo depois de Viagens",
            cartao.quem && JSON.stringify(cartao.linhas) === '["Páginas","Estoque","Terceiro"]' && cartao.nomeViagens === "Viagens" && cartao.aoLado === "select-transportadora-admin", cartao);
        confere("os cartões cabem na largura da tela (sem rolar para o lado)", await pagina.evaluate(() =>
            document.getElementById("corpoAdmin").scrollWidth <= document.getElementById("corpoAdmin").clientWidth && document.documentElement.scrollWidth <= innerWidth));
        await pagina.locator("#corpoAdmin").screenshot({ path: path.join(saida, "admin-usuarios.png") });
        // no celular: um cartão embaixo do outro, os botões quebrando a linha
        await pagina.setViewportSize({ width: 390, height: 844 });
        confere("no celular também cabem (sem rolar para o lado)", await esperar(pagina, () =>
            document.getElementById("corpoAdmin").scrollWidth <= document.getElementById("corpoAdmin").clientWidth && document.documentElement.scrollWidth <= innerWidth));
        await pagina.locator("#corpoAdmin .cartao-usuario-admin").first().screenshot({ path: path.join(saida, "admin-usuarios-celular.png") });
        await pagina.setViewportSize({ width: 1400, height: 900 });
        const grupos = await pagina.$$eval("#corpoAdmin select.select-grupo-admin", l => l.map(s => s.value));
        confere("o grupo de cada login", JSON.stringify(grupos) === '["colaborador","terceiro","terceiro"]', grupos);
        confere("terceiro: o cartão só tem as páginas de terceiro (a agenda marcada por engano nem aparece)", (await caixa("dionizio", "Agenda").count()) === 0 &&
            (await linha("dionizio").locator(".nota-terceiro-admin").innerText()).includes("não valem para terceiro"));
        confere("terceiro: a página dele continua marcada e livre", !(await caixa("dionizio", "Viagens").isDisabled()) && (await caixa("dionizio", "Viagens").isChecked()));
        confere("terceiro: sem as filiais", (await caixa("dionizio", "Estoque Itajaí").count()) === 0);
        confere("colaborador: nada travado", !(await caixa("ana@wrental.com", "Agenda").isDisabled()) && (await caixa("ana@wrental.com", "Agenda").isChecked()) && (await caixa("ana@wrental.com", "Estoque Itajaí").isChecked()));
        confere("a transportadora do login", (await linha("dionizio").locator("select.select-transportadora-admin").inputValue()) === "1" &&
            (await linha("ana@wrental.com").locator("select.select-transportadora-admin").inputValue()) === "");

        // ---------- o filtro dos grupos ----------
        await pagina.selectOption("#filtroGrupoUsuarios", "terceiro");
        confere("filtro: só os terceiros", JSON.stringify(await pagina.$$eval("#corpoAdmin .nome-usuario-admin", l => l.map(u => u.textContent))) === '["dionizio","joao.silva"]' &&
            (await pagina.innerText("#contagemUsuarios")) === "2 usuário(s)");
        await pagina.selectOption("#filtroGrupoUsuarios", "colaborador");
        confere("filtro: só os colaboradores", (await pagina.locator("#corpoAdmin .cartao-usuario-admin").count()) === 1);
        await pagina.selectOption("#filtroGrupoUsuarios", "");

        // ---------- a transportadora do login ----------
        await linha("ana@wrental.com").locator("select.select-transportadora-admin").selectOption("2");
        await esperar(pagina, () => (window.__updates || []).length === 1);
        confere("escolher a transportadora salva o login", JSON.stringify(await pagina.evaluate(() => window.__updates[0])) === '{"transportadora_id":2}');
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("Marque também"));
        confere("sem a caixinha Viagens, lembra de marcar", (await toast()).includes("Marque também \"Viagens (transportadora)\""), await toast());

        // ---------- o grupo ----------
        await linha("ana@wrental.com").locator("select.select-grupo-admin").selectOption("terceiro");
        await esperar(pagina, () => (window.__updates || []).length === 2);
        confere("virar terceiro pergunta antes, dizendo o que perde", dialogos.some(([tipo, texto]) => tipo === "confirm" && texto.includes("perde as páginas Propostas, Agenda e as filiais do estoque")), dialogos);
        confere("virar terceiro tira as páginas internas e as filiais", JSON.stringify(await pagina.evaluate(() => window.__updates[1])) === '{"grupo":"terceiro","acessos":[],"filiais":[]}',
            await pagina.evaluate(() => window.__updates[1]));
        await esperar(pagina, () => document.querySelectorAll("#corpoAdmin .cartao-usuario-admin.terceiro").length === 3);
        confere("o cartão dele fica só com as páginas de terceiro", (await caixa("ana@wrental.com", "Agenda").count()) === 0);
        await linha("ana@wrental.com").locator("select.select-grupo-admin").selectOption("colaborador");
        await esperar(pagina, () => (window.__updates || []).length === 3);
        confere("voltar a colaborador só troca o grupo (as páginas voltam desmarcadas: marque de novo)", JSON.stringify(await pagina.evaluate(() => window.__updates[2])) === '{"grupo":"colaborador"}' &&
            (await caixa("ana@wrental.com", "Agenda").count()) === 1 && !(await caixa("ana@wrental.com", "Agenda").isChecked()));

        // ---------- novo login de transportadora ----------
        await pagina.selectOption("#novoTipo", "transportadora");
        const quem = await pagina.$$eval("#novoQuem option", l => l.map(o => o.textContent));
        confere("transportadora: escolhe qual (as do cadastro)", (await pagina.isVisible("#novoQuem")) && JSON.stringify(quem) === '["Escolha a transportadora","Magnus","Transportes Dionizio"]', quem);
        confere("a dica diz o que o login vê", (await pagina.innerText("#dicaNovoLogin")).includes("todas as viagens, de todos os motoristas"));
        await pagina.click("#btnCriarUsuario");
        confere("sem escolher, pede a transportadora (e não chama a função)", (await toast()) === "Escolha a transportadora" && !(await pagina.evaluate(() => window.__invocacoes)));
        await pagina.selectOption("#novoQuem", "1");
        confere("o usuário já vem sugerido pelo nome", (await pagina.inputValue("#novoEmail")) === "dionizio", await pagina.inputValue("#novoEmail"));
        await pagina.click(".btn-gerar-senha");
        const senha = await pagina.inputValue("#novaSenha");
        confere("🎲 gera uma senha fácil de ditar", /^[a-z]{3}-\d{4}-[a-z]{3}$/.test(senha), senha);

        await pagina.evaluate(() => { window.__modoFuncao = "sem-funcao"; });
        await pagina.click("#btnCriarUsuario");
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("gerenciar-logins"));
        confere("função não publicada: avisa o que falta", (await toast()).startsWith("Falta publicar no Supabase a função gerenciar-logins"), await toast());
        await pagina.evaluate(() => { window.__modoFuncao = "existe"; });
        await pagina.click("#btnCriarUsuario");
        await esperar(pagina, () => document.getElementById("toast").innerText.includes("já existe"));
        confere("usuário que já existe: a mensagem da função", (await toast()) === "Esse usuário já existe: escolha outro", await toast());

        await pagina.evaluate(() => { window.__modoFuncao = "ok"; });
        await pagina.click("#btnCriarUsuario");
        await esperar(pagina, () => !document.getElementById("acessoLogin").hidden);
        const pedido = await pagina.evaluate(() => window.__invocacoes.pop());
        confere("cria pela função: terceiro, o usuário vira e-mail, a transportadora escolhida",
            JSON.stringify(pedido) === JSON.stringify({ acao: "criar-terceiro", tipo: "transportadora", email: "dionizio@login.wrental.invalid", senha, transportadora_id: 1 }), pedido);
        const acesso = await pagina.innerText("#textoAcessoLogin");
        confere("mostra o acesso para mandar: endereço, usuário e senha", acesso === `Acesso ao sistema da W Rental\nEndereço: http://admin.test/login.html\nUsuário: dionizio\nSenha: ${senha}`, acesso);
        confere("o título diz quem", (await pagina.innerText("#tituloAcessoLogin")) === "🚚 Transportadora Transportes Dionizio: login criado");
        confere("os campos limpam e o login novo aparece na lista", (await pagina.inputValue("#novoEmail")) === "" && (await pagina.inputValue("#novaSenha")) === "" &&
            await esperar(pagina, () => document.querySelectorAll("#corpoAdmin .cartao-usuario-admin").length === 4));

        await pagina.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (texto) => { window.__copiado = texto; } } }));
        await pagina.click('[data-clique="copiarAcessoLogin"]');
        await esperar(pagina, () => !!window.__copiado);
        confere("📋 copia o acesso inteiro, para o WhatsApp", (await pagina.evaluate(() => window.__copiado)) === acesso && (await toast()).includes("cole no WhatsApp"));
        await pagina.screenshot({ path: path.join(saida, "admin-logins.png") });
        await pagina.click('[data-clique="fecharAcessoLogin"]');
        confere("fechar tira a senha da tela", !(await pagina.isVisible("#acessoLogin")) && (await pagina.evaluate(() => document.getElementById("textoAcessoLogin").innerText)) === "");

        // ---------- novo login de motorista ----------
        await pagina.selectOption("#novoTipo", "motorista");
        const motoristas = await pagina.$$eval("#novoQuem optgroup", l => l.map(g => `${g.label}: ${[...g.querySelectorAll("option")].map(o => o.textContent).join(", ")}`));
        confere("motorista: os motoristas separados por transportadora", JSON.stringify(motoristas) === JSON.stringify(["Magnus: Pedro Souza", "Transportes Dionizio: João Silva"]), motoristas);
        await pagina.selectOption("#novoQuem", "7");
        confere("o usuário sugerido: o nome e a transportadora", (await pagina.inputValue("#novoEmail")) === "joao.dionizio", await pagina.inputValue("#novoEmail"));
        await pagina.fill("#novoEmail", "jo ão");
        await pagina.fill("#novaSenha", "senha-boa-123");
        const antes = await pagina.evaluate(() => window.__invocacoes.length);
        await pagina.click("#btnCriarUsuario");
        confere("usuário com espaço ou acento: recusa antes de chamar a função", (await toast()).startsWith("Usuário: de 3 a 40 letras") && (await pagina.evaluate(() => window.__invocacoes.length)) === antes, await toast());
        await pagina.fill("#novoEmail", "Joao.Silva2");
        await pagina.click("#btnCriarUsuario");
        await esperar(pagina, (n) => window.__invocacoes.length > n, antes);
        const pedidoMotorista = await pagina.evaluate(() => window.__invocacoes.pop());
        confere("motorista: o motorista escolhido e o usuário em minúsculas", pedidoMotorista?.tipo === "motorista" && pedidoMotorista.motorista_id === 7 &&
            pedidoMotorista.email === "joao.silva2@login.wrental.invalid" && !("transportadora_id" in pedidoMotorista), pedidoMotorista);
        await pagina.click('[data-clique="fecharAcessoLogin"]');

        // ---------- 🔑 trocar a senha ----------
        await linha("joao.silva").locator(".btn-senha-admin").click();
        await esperar(pagina, () => !document.getElementById("acessoLogin").hidden);
        const prompt = dialogos.find(([tipo]) => tipo === "prompt");
        const troca = await pagina.evaluate(() => window.__invocacoes.pop());
        confere("🔑 pergunta a senha nova, já com uma sugerida", prompt?.[1].startsWith("Senha nova de joao.silva") && /^[a-z]{3}-\d{4}-[a-z]{3}$/.test(prompt?.[2]), prompt);
        confere("🔑 troca pela função, só com o id e a senha", JSON.stringify(troca) === JSON.stringify({ acao: "senha", id: "p3", senha: prompt?.[2] }), troca);
        confere("🔑 mostra o acesso novo para mandar", (await pagina.innerText("#tituloAcessoLogin")) === "🔑 joao.silva: senha trocada" &&
            (await pagina.innerText("#textoAcessoLogin")).endsWith(`Senha: ${prompt?.[2]}`));

        confere("Admin: sem erros no caminho", erros.length === 0, erros);
        await contexto.close();
    }

    // ---------- sem o SQL dos terceiros ----------
    {
        const { contexto, pagina, erros } = await abrir({ semSql: true });
        await esperar(pagina, () => document.querySelectorAll("#corpoAdmin .cartao-usuario-admin").length === 3);
        const desligados = await pagina.$$eval("#corpoAdmin select.select-grupo-admin, #corpoAdmin select.select-transportadora-admin", l => l.map(s => s.disabled));
        confere("sem o SQL: os usuários aparecem e o Grupo e a Transportadora ficam desligados", erros.length === 0 && desligados.length === 6 && desligados.every(Boolean), { erros, desligados });
        const titulo = await pagina.locator("#corpoAdmin select.select-grupo-admin").first().getAttribute("title");
        confere("sem o SQL: diz o que falta", titulo.includes("terceiros.sql"), titulo);
        await contexto.close();
    }

    await navegador.close();

    console.log(falhas ? `\n${falhas} falha(s)` : "\ntodos ok");
    process.exit(falhas ? 1 : 0);
})();
