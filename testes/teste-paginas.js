// Abre as páginas com o auth-guard real e o banco simulado (apoio-paginas.js). É a rede
// de segurança das reorganizações: arquivo que mudou de lugar, script fora de ordem,
// função que sumiu ou página que aparece antes de conferir o login.
//
// As conferências dos arquivos (CSP, ordem, pastas, scripts sem uso) valem sempre para
// todas as páginas. As que abrem o navegador (abre inteira como admin, sem login fica
// escondida, sem acesso vai para outra) abrem só as páginas ligadas ao que mudou no
// `npm test -- --mudados` (paginasDoTeste); no npm test completo e no GitHub, todas.
// O login e o captcha ficam no teste-login.js; os acessos, o menu de cada perfil e a
// trava de aparelhos, no teste-acessos.js.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { raiz, CADASTRO_PAGINAS, PAGINAS, confere, terminar, paginasDoTeste, abrirNavegador } = require("./apoio-paginas.js");

// páginas que não buscam nada no banco: não marcam os dados na tela (marcarPaginaPronta)
const PAGINAS_SEM_DADOS = ["index.html", "WEG.html"];

(async () => {

    // ---------- organização dos arquivos ----------
    const paginasDoScript = {};

    // ---------- segurança: política de conteúdo (CSP) ----------
    // Todas as páginas com a mesma CSP, logo no começo do <head>; só scripts
    // do próprio site (js/...), nenhum <script> com código dentro e nenhum CDN.
    const cspDe = (html) => (html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/) || [])[1];
    const cspPadrao = cspDe(fs.readFileSync(path.join(raiz, "index.html"), "utf8"));

    // login: a padrão + a Cloudflare do captcha (login-captcha.js), só nesta página
    const CLOUDFLARE = "https://challenges.cloudflare.com";
    const cspLogin = (cspPadrao || "")
        .replace("script-src 'self';", `script-src 'self' ${CLOUDFLARE};`)
        .replace("https://get.geojs.io;", `https://get.geojs.io ${CLOUDFLARE}; frame-src ${CLOUDFLARE};`);

    // agenda, Minhas entregas e estoque (📍 Nos clientes): a padrão + o Google Maps do
    // 🗺️ Mapa (js/mapa-*.js), só nessas páginas. É a lista que o Google pede (scripts,
    // fontes, imagens dos mapas e conexões dele)
    const cspMapa = (cspPadrao || "")
        .replace("script-src 'self';", "script-src 'self' https://maps.googleapis.com https://maps.gstatic.com;")
        .replace("style-src 'self' 'unsafe-inline';", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com;")
        .replace("img-src 'self' data:;", "img-src 'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com;")
        .replace("https://get.geojs.io;", "https://get.geojs.io https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob:; worker-src 'self' blob:; frame-src 'self' https://*.google.com;");
    // Viagens (as fotos das viagens, sem mapa): a padrão + blob: nas imagens (a foto vem do
    // supabase-js como blob:, e a que sobe é reduzida no aparelho, fotos-entregas.js)
    const cspFotos = (cspPadrao || "").replace("img-src 'self' data:;", "img-src 'self' data: blob:;");
    const cspDaPagina = { "login.html": cspLogin, "agenda.html": cspMapa, "motorista.html": cspMapa, "estoque.html": cspMapa, "viagens.html": cspFotos };

    confere("CSP: só scripts do próprio site", /(^|; )script-src 'self'(;|$)/.test(cspPadrao || ""), cspPadrao);
    confere("CSP: dados só para o Supabase do projeto", /connect-src 'self' https:\/\/qhneylwmrzuesaloqetr\.supabase\.co wss:\/\/qhneylwmrzuesaloqetr\.supabase\.co https:\/\/get\.geojs\.io;/.test(cspPadrao || ""), cspPadrao);

    // o cadastro das páginas (paginas.js): toda página do site está nele, com o texto do menu e o
    // nome. Toda página (menos o Admin) pode ser liberada na página Admin e serve de destino para
    // quem abriu uma página sem acesso (senão quem só tem ela sai do sistema)
    {
        const { PAGINAS_INFO, PAGINAS_DESTINO } = CADASTRO_PAGINAS;
        const noSite = fs.readdirSync(raiz).filter(nome => nome.endsWith(".html") && nome !== "login.html");
        confere("toda página do site está no cadastro das páginas (paginas.js)", noSite.every(nome => nome in PAGINAS), noSite.filter(nome => !(nome in PAGINAS)));
        confere("toda página do cadastro existe", Object.keys(PAGINAS).every(nome => noSite.includes(nome)), Object.keys(PAGINAS).filter(nome => !noSite.includes(nome)));
        confere("toda página do cadastro tem o texto do menu e o nome", PAGINAS_INFO.every(pagina => pagina.menu && pagina.nome), PAGINAS_INFO.filter(pagina => !pagina.menu || !pagina.nome).map(pagina => pagina.arquivo));
        confere("o acesso de cada página é o nome do arquivo sem .html, em minúsculas", PAGINAS_INFO.every(pagina => pagina.acesso === PAGINAS[pagina.arquivo]), PAGINAS_INFO.map(pagina => pagina.acesso));
        // a mesma do login (login.js): quem tem a Propostas vai para ela, mesmo tendo o Início
        confere("sem acesso: o primeiro destino é a Propostas", PAGINAS_DESTINO[0] === "propostas.html", PAGINAS_DESTINO.slice(0, 3));
        // as caixinhas: o admin-config.js de verdade, rodado depois do cadastro (como na página)
        const contexto = vm.createContext({ FILIAIS_WRENTAL: [] });
        vm.runInContext(fs.readFileSync(path.join(raiz, "js", "paginas.js"), "utf8"), contexto);
        const liberaveis = JSON.parse(vm.runInContext(fs.readFileSync(path.join(raiz, "js", "admin", "admin-config.js"), "utf8") + "\n;JSON.stringify(ACESSOS_ADMIN.map(acesso => acesso.chave))", contexto));
        const paginasComAcesso = PAGINAS_INFO.filter(pagina => !pagina.soAdmin);
        const semCaixa = paginasComAcesso.filter(pagina => !liberaveis.includes(PAGINAS[pagina.arquivo])).map(pagina => pagina.arquivo);
        const semDestino = paginasComAcesso.filter(pagina => !PAGINAS_DESTINO.includes(pagina.arquivo)).map(pagina => pagina.arquivo);
        const vezes = paginasComAcesso.map(pagina => pagina.destino);
        confere("toda página (menos o Admin) tem a caixinha de acesso na página Admin", semCaixa.length === 0, semCaixa);
        confere("o Admin libera também os dados de frete, e só uma caixinha de cada", liberaveis.includes("fretes") && new Set(liberaveis).size === liberaveis.length, liberaveis);
        confere("toda página (menos o Admin) é destino de quem abriu uma página sem acesso", semDestino.length === 0, semDestino);
        confere("cada destino na sua vez (sem repetir)", new Set(vezes).size === vezes.length, vezes);
    }

    for(const arquivo of [...Object.keys(PAGINAS), "login.html"]){
        const html = fs.readFileSync(path.join(raiz, arquivo), "utf8");
        for(const achou of html.matchAll(/src="(js\/[^"]+)"/g)){
            (paginasDoScript[achou[1]] = paginasDoScript[achou[1]] || []).push(arquivo);
        }
        const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map(achou => achou[1]);
        // o menu (menu.js) e o auth-guard.js usam o cadastro: ele vem antes
        if(arquivo !== "login.html"){
            const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(achou => achou[1]);
            confere(`${arquivo}: carrega o cadastro das páginas antes do auth-guard.js`, srcs.includes("js/paginas.js") && srcs.indexOf("js/paginas.js") < srcs.indexOf("js/auth-guard.js"), srcs.slice(0, 8));
            // o jeito comum de ler do banco (banco.js), logo depois do helpers.js: os scripts da página usam
            confere(`${arquivo}: carrega o banco.js logo depois do helpers.js`, srcs.includes("js/helpers.js") && srcs.indexOf("js/banco.js") === srcs.indexOf("js/helpers.js") + 1, srcs.slice(0, 8));
            // as decisões do site (configuracoes.js) logo depois do arquivo-faltando.js: o que vem
            // depois lê delas ao carregar, e se ele faltar, o arquivo-faltando.js já está ligado
            confere(`${arquivo}: carrega o configuracoes.js logo depois do arquivo-faltando.js`, srcs.includes("js/arquivo-faltando.js") && srcs.indexOf("js/configuracoes.js") === srcs.indexOf("js/arquivo-faltando.js") + 1, srcs.slice(0, 8));
        }else{
            confere("login.html: não carrega o configuracoes.js (nada do login lê dele)", !html.includes("js/configuracoes.js"));
        }
        confere(`${arquivo}: tem a CSP padrão`, cspDe(html) === (cspDaPagina[arquivo] || cspPadrao), cspDe(html));
        confere(`${arquivo}: a CSP vem antes de qualquer script`, html.indexOf("Content-Security-Policy") < html.indexOf("<script"));
        // sem ela o celular desenha a página com 980px e diminui: nada feito para o celular vale. O
        // interactive-widget: o teclado aberto encolhe a página (no Android), em vez de cobrir os
        // botões de baixo das janelas (antes, era preciso fechar o teclado para chegar neles)
        confere(`${arquivo}: tem a meta viewport (largura do celular, o teclado encolhe a página)`,
            html.includes('<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">'));
        confere(`${arquivo}: nenhum <script> com código dentro`, scripts.every(atributos => /\bsrc="/.test(atributos)));
        // a <meta> da CSP desliga a busca antecipada do Chrome: sem defer, cada script só começa
        // a baixar quando o anterior termina (uns 3 s pra abrir a agenda com o cache vencido)
        confere(`${arquivo}: todo script com defer (baixam juntos)`, scripts.every(atributos => /\bdefer\b/.test(atributos)), scripts.filter(atributos => !/\bdefer\b/.test(atributos)));
        confere(`${arquivo}: já abre a conexão com o Supabase`, html.includes("<link rel=\"preconnect\" href=\"https://qhneylwmrzuesaloqetr.supabase.co\" crossorigin>"));
        confere(`${arquivo}: nenhum script de fora (CDN)`, scripts.every(atributos => /\bsrc="js\//.test(atributos)), scripts.filter(atributos => !/\bsrc="js\//.test(atributos)));
    }

    // biblioteca de js/vendor/ que um script do site só baixa quando precisa (o leitor de PDF do
    // folder, no estoque): conta como usada pelas páginas desse script
    for(const [script, paginas] of Object.entries(paginasDoScript)){
        if(script.startsWith("js/vendor/")) continue;
        for(const achou of fs.readFileSync(path.join(raiz, script), "utf8").matchAll(/"(js\/vendor\/[^"]+\.js)"/g)){
            (paginasDoScript[achou[1]] = paginasDoScript[achou[1]] || []).push(...paginas);
        }
    }

    // a biblioteca do Supabase fica no site: tem que ser a do pacote (mesma versão do package.json)
    const pacote = path.resolve(__dirname, "..", "node_modules", "@supabase", "supabase-js");
    const versaoPacote = require(path.join(pacote, "package.json")).version;
    const copiaSite = path.join(raiz, "js", "vendor", `supabase-${versaoPacote}.js`);
    confere(
        "js/vendor: Supabase igual ao do pacote",
        fs.existsSync(copiaSite) && fs.readFileSync(copiaSite).equals(fs.readFileSync(path.join(pacote, "dist", "umd", "supabase.js"))),
        versaoPacote
    );

    const scriptsNoDisco = fs.readdirSync(path.join(raiz, "js"), { recursive: true })
        .filter(nome => nome.endsWith(".js"))
        .map(nome => "js/" + nome.split(path.sep).join("/"));

    const semUso = scriptsNoDisco.filter(script => !paginasDoScript[script]);
    confere("todo script é carregado por alguma página", semUso.length === 0, semUso.length ? semUso : undefined);

    // js/agenda/ só na agenda; quem é usado por mais de uma página fica direto em js/
    // (js/vendor/: bibliotecas de terceiros, em qualquer página)
    const foraDoLugar = Object.entries(paginasDoScript).filter(([script, paginas]) => {
        const pasta = script.split("/").length > 2 ? script.split("/")[1] : null;
        if(pasta === "vendor") return false;
        return pasta
            ? !(paginas.length === 1 && paginas[0].toLowerCase() === `${pasta}.html`)
            : paginas.length === 1;
    }).map(([script]) => script);
    confere("cada script está na pasta certa", foraDoLugar.length === 0, foraDoLugar.length ? foraDoLugar : undefined);

    // js/agenda/ é dividida por assunto: na raiz ficam só os de base, que as subpastas usam.
    // Script novo da agenda vai para a subpasta do assunto (regra no CLAUDE.md)
    const BASE_AGENDA = ["agenda-carregamento.js", "agenda-config.js", "agenda-init.js", "agenda-patrimonio.js", "agenda-tema.js", "agenda-utils.js"];
    const itensAgenda = fs.readdirSync(path.join(raiz, "js", "agenda"), { withFileTypes: true });
    const soltosAgenda = itensAgenda.filter(item => item.isFile() && !BASE_AGENDA.includes(item.name)).map(item => "js/agenda/" + item.name);
    confere("js/agenda/: na raiz só os de base (script novo vai para a subpasta do assunto)", soltosAgenda.length === 0, soltosAgenda.length ? soltosAgenda : undefined);

    // e cada subpasta explicada no ARQUIVOS.md (a frase das pastas é escrita à mão)
    const textoMapa = fs.readFileSync(path.resolve(__dirname, "..", "ARQUIVOS.md"), "utf8");
    const pastasSemExplicacao = itensAgenda.filter(item => item.isDirectory() && !textoMapa.includes("`" + item.name + "/`")).map(item => item.name);
    confere("js/agenda/: cada subpasta explicada no ARQUIVOS.md", pastasSemExplicacao.length === 0, pastasSemExplicacao.length ? pastasSemExplicacao : undefined);

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    // daqui para baixo o navegador abre só as páginas ligadas ao que mudou (--mudados)
    const paginasAbertas = paginasDoTeste(Object.keys(PAGINAS));

    // ---------- admin: toda página abre inteira ----------
    const admin = await novoContexto({ admin: true });

    for(const arquivo of paginasAbertas){

        const { pagina, erros, esperarRede } = await abrir(admin.contexto, arquivo);
        const sumiramAqui = admin.sumiram.splice(0).filter(item => item !== "/favicon.ico");

        confere(`${arquivo}: sem erro ao abrir`, erros.length === 0, erros.length ? erros : undefined);
        confere(`${arquivo}: todos os arquivos existem`, sumiramAqui.length === 0, sumiramAqui.length ? sumiramAqui : undefined);
        confere(`${arquivo}: fica visível`, (await pagina.evaluate(() => document.documentElement.style.visibility)) === "");
        // o tempo para abrir do Histórico de uso (uso-registro.js; o detalhe fica no teste-uso-tempos)
        confere(`${arquivo}: guarda quando apareceu`, await pagina.evaluate(() => typeof msPaginaMostrada === "number" && msPaginaMostrada > 0));
        if(!PAGINAS_SEM_DADOS.includes(arquivo)){
            const marcou = await pagina.waitForFunction(() => visitaUso.msPronta > 0, null, { timeout: 5000 }).then(() => true, () => false);
            confere(`${arquivo}: marca quando os dados ficam na tela`, marcou);
        }

        const resumo = await pagina.evaluate(() => {

            // data-clique="abrirX" (acoes.js): a função precisa existir em window
            // (function dos scripts; const e let não ficam em window)
            const ATRIBUTOS_ACAO = ["data-clique", "data-clique-fora", "data-mudanca", "data-entrada"];
            const chamadas = new Set();
            const inline = [];

            document.querySelectorAll("*").forEach(elemento => {
                for(const atributo of elemento.attributes){
                    if(ATRIBUTOS_ACAO.includes(atributo.name)) chamadas.add(atributo.value);
                    // onclick="..." a CSP bloqueia: o botão não faria nada
                    if(/^on/.test(atributo.name)) inline.push(`${elemento.tagName} ${atributo.name}`);
                }
            });

            return {
                semFuncao: [...chamadas].filter(nome => typeof window[nome] !== "function"),
                inline,
                versao: document.querySelector(".versao")?.innerText,
                versaoCerta: "v" + new Function("return VERSAO_SISTEMA")(),
                links: [...document.querySelectorAll(".topbar a[href]")].map(link => link.getAttribute("href")),
                // os links do menu entram antes do Sair (menu.js)
                linksDepoisDoSair: (() => {
                    const sair = document.querySelector('.topbar button[data-clique="fazerLogout"]');
                    return !!sair && [...document.querySelectorAll(".topbar a[href]")].some(link => sair.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_PRECEDING ? false : true);
                })(),
                // no computador a barra é fixa na lateral: o conteúdo começa ao lado dela
                topbarCobre: (() => {
                    const topbar = document.querySelector(".topbar");
                    const container = document.querySelector(".container");
                    if(!topbar || !container) return false;
                    return container.getBoundingClientRect().left + parseFloat(getComputedStyle(container).paddingLeft) < topbar.getBoundingClientRect().right;
                })(),
                scripts: [...document.scripts].map(script => script.getAttribute("src")).filter(Boolean)
            };
        });

        confere(`${arquivo}: botões chamam funções que existem`, resumo.semFuncao.length === 0, resumo.semFuncao.length ? resumo.semFuncao : undefined);
        confere(`${arquivo}: nenhum onclick (a CSP bloqueia)`, resumo.inline.length === 0, resumo.inline.length ? resumo.inline : undefined);

        // a CSP vale de verdade: código enfiado na página não roda (o aviso da CSP no console
        // é esperado aqui e sai da lista de erros)
        const antesDaInjecao = erros.length;
        const injetado = await pagina.evaluate(() => {
            const script = document.createElement("script");
            script.textContent = "window.__injetado = true";
            document.head.appendChild(script);
            const div = document.createElement("div");
            div.innerHTML = '<img src="data:,x" onerror="window.__injetado = true">';
            document.body.appendChild(div);
            return new Promise(pronto => setTimeout(() => { div.remove(); pronto(window.__injetado === true); }, 100));
        });
        erros.push(...erros.splice(antesDaInjecao).filter(mensagem => !/Content Security Policy/.test(mensagem)));
        confere(`${arquivo}: CSP bloqueia código injetado`, !injetado);
        confere(`${arquivo}: mostra a versão`, resumo.versao === resumo.versaoCerta, resumo.versao);

        confere(`${arquivo}: a topbar não cobre o conteúdo`, !resumo.topbarCobre);
        confere(`${arquivo}: os links do menu ficam antes do Sair`, !resumo.linksDepoisDoSair);

        const linksQuebrados = resumo.links.filter(link => !fs.existsSync(path.join(raiz, link.split(/[?#]/)[0])));
        confere(`${arquivo}: menu montado e sem link quebrado`, resumo.links.length > 0 && linksQuebrados.length === 0, linksQuebrados.length ? linksQuebrados : undefined);

        const repetidos = resumo.scripts.filter((src, i) => resumo.scripts.indexOf(src) !== i);
        confere(`${arquivo}: nenhum script carregado duas vezes`, repetidos.length === 0, repetidos.length ? repetidos : undefined);

        // a atualização automática das abas abertas depende deste endereço
        confere(`${arquivo}: usa js/helpers.js`, resumo.scripts.includes("js/helpers.js"), resumo.scripts.length);

        // ☰ Menu (menu.js): no computador não aparece; no celular a barra fica
        // numa linha e os links só aparecem com o menu aberto
        const menu = () => pagina.evaluate(() => ({
            botao: !!document.querySelector(".btn-menu-celular")?.offsetParent,
            esconder: !!document.querySelector(".btn-esconder-barra")?.offsetParent,
            altura: document.querySelector(".topbar").offsetHeight,
            largura: Math.round(document.querySelector(".topbar").getBoundingClientRect().width),
            links: [...document.querySelectorAll(".topbar a.botao-topbar")].filter(link => link.offsetParent).length,
            sair: !!document.querySelector('.topbar button[data-clique="fazerLogout"]')?.offsetParent,
            // onde o conteúdo começa (à esquerda e em cima)
            esquerda: Math.round(document.querySelector(".container").getBoundingClientRect().left),
            embaixoDaBarra: parseFloat(getComputedStyle(document.querySelector(".container")).paddingTop) >= document.querySelector(".topbar").offsetHeight
        }));
        const noComputador = await menu();
        confere(`${arquivo}: no computador a barra fica na lateral, do alto ao pé da tela, com o « Esconder e o Sair`,
            noComputador.largura === 200 && noComputador.altura === 700 && noComputador.esconder && noComputador.sair && noComputador.esquerda >= 200, noComputador);
        // o admin vê todas as outras páginas do cadastro, na ordem dele, com o texto do menu
        const linksAdmin = await pagina.$$eval(".topbar a.botao-topbar", links => links.filter(link => link.offsetParent).map(link => [link.getAttribute("href"), link.innerText]));
        const linksCadastro = CADASTRO_PAGINAS.PAGINAS_INFO.filter(info => info.arquivo !== arquivo).map(info => [info.arquivo, info.menu]);
        confere(`${arquivo}: o menu do admin tem as outras páginas do cadastro, na ordem, com o texto do menu`, JSON.stringify(linksAdmin) === JSON.stringify(linksCadastro), linksAdmin);

        // « Esconder: fica só a faixa com o », o conteúdo ganha o espaço e a
        // escolha fica guardada (a próxima página já abre assim)
        await pagina.click(".btn-esconder-barra");
        const escondida = await menu();
        const salvo = await pagina.evaluate(() => localStorage.getItem("barraLateralEscondida"));
        confere(`${arquivo}: « Esconder deixa só a faixa com o » e o conteúdo vai para a esquerda`,
            escondida.largura === 44 && escondida.links === 0 && !escondida.sair && escondida.esconder && escondida.esquerda === 44 && (await pagina.innerText(".btn-esconder-barra")) === "»" && salvo === "1",
            { escondida, salvo });
        if(arquivo === paginasAbertas[0]){
            await pagina.reload();
            await esperarRede();
            const depoisDeRecarregar = await menu();
            confere(`${arquivo}: recarregando, a barra continua escondida`, depoisDeRecarregar.largura === 44 && depoisDeRecarregar.links === 0, depoisDeRecarregar);
        }
        await pagina.click(".btn-esconder-barra");
        const mostrada = await menu();
        confere(`${arquivo}: » mostra a barra de novo`,
            mostrada.largura === 200 && mostrada.links === noComputador.links && mostrada.esquerda === noComputador.esquerda && (await pagina.evaluate(() => localStorage.getItem("barraLateralEscondida"))) === null,
            mostrada);

        await pagina.setViewportSize({ width: 390, height: 800 });
        const fechado = await menu();
        confere(`${arquivo}: no celular a barra fica em cima (sem o « Esconder) e o conteúdo começa abaixo dela`,
            fechado.largura === 390 && !fechado.esconder && fechado.sair && fechado.embaixoDaBarra, fechado);
        await pagina.click(".btn-menu-celular");
        const aberto = await menu();
        await pagina.mouse.click(200, 700);
        const fechouFora = await menu();
        confere(`${arquivo}: ☰ Menu só no celular; fechado, a barra tem uma linha`,
            !noComputador.botao && noComputador.links > 0 && fechado.botao && fechado.links === 0 && fechado.altura <= 70,
            { noComputador, fechado });
        confere(`${arquivo}: ☰ Menu abre os links e tocar fora fecha`,
            aberto.links === noComputador.links && fechouFora.links === 0, { aberto, fechouFora });

        // o erro que só aparece depois de abrir (num timer, na 2ª carga): a página ficou aberta
        // mais de 1 s nas conferências acima
        const sumiramDepois = admin.sumiram.splice(0).filter(item => item !== "/favicon.ico");
        confere(`${arquivo}: sem erro nem arquivo faltando depois de abrir`, erros.length === 0 && sumiramDepois.length === 0, erros.length || sumiramDepois.length ? { erros, sumiramDepois } : undefined);

        await pagina.close();
    }

    await admin.contexto.close();

    // ---------- sem login: a página fica escondida e vai para o login ----------
    const visitante = await novoContexto(null);

    for(const arquivo of paginasAbertas){

        const pagina = await visitante.contexto.newPage();

        // visibilidade quando o HTML terminou de carregar: a página precisa estar
        // escondida até o login ser conferido
        let apareceu = null;

        await pagina.exposeFunction("__anotar", valor => { if(apareceu === null) apareceu = valor; });
        await pagina.addInitScript(() => {
            document.addEventListener("DOMContentLoaded", () => {
                if(!location.pathname.endsWith("login.html")) window.__anotar(document.documentElement.style.visibility);
            });
        });

        await pagina.goto(`http://site.test/${arquivo}`);
        await pagina.waitForURL("**/login.html", { timeout: 5000 }).catch(() => {});

        confere(`${arquivo}: sem login vai para o login`, pagina.url().endsWith("/login.html"), pagina.url());
        confere(`${arquivo}: sem login fica escondida`, apareceu === "hidden" || apareceu === null, apareceu);

        await pagina.close();
    }

    await visitante.contexto.close();

    // ---------- sem acesso: vai para uma página liberada ----------
    const vendedor = await novoContexto({ acessos: ["propostas"] });

    for(const arquivo of paginasAbertas.filter(nome => nome !== "propostas.html")){

        const pagina = await vendedor.contexto.newPage();

        pagina.on("dialog", d => d.accept());

        await pagina.goto(`http://site.test/${arquivo}`);
        await pagina.waitForURL("**/propostas.html", { timeout: 5000 }).catch(() => {});

        confere(`${arquivo}: sem acesso vai para propostas`, pagina.url().endsWith("/propostas.html"), pagina.url());

        await pagina.close();
    }

    await vendedor.contexto.close();

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
