// Login (login.html) com o banco simulado (apoio-paginas.js): a página abre, o usuário simples
// do login de terceiro (sem e-mail) vira o e-mail dele, e o captcha da Cloudflare
// (login-captcha.js) com um Turnstile falso: sem chave, com chave, token que demora, erro,
// navegador sem suporte e Cloudflare bloqueada. Liga a: login.js, login-captcha.js,
// login-usuario.js. Saiu do teste-paginas.js.
const fs = require("fs");
const path = require("path");
const { raiz, confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

(async () => {

    const { navegador, novoContexto, abrir } = await abrirNavegador();

    // ---------- sem login: nenhuma página aparece ----------
    const visitante = await novoContexto(null);

    const login = await abrir(visitante.contexto, "login.html");
    confere("login.html: abre sem erro", login.erros.length === 0, login.erros.length ? login.erros : undefined);
    confere("login.html: formulário visível", await login.pagina.locator("input").first().isVisible());

    // ---------- captcha do login (login-captcha.js) ----------
    const tentarLogin = async (pagina, espera = 100) => {
        await pagina.fill("#loginEmail", "a@b.com");
        await pagina.fill("#loginSenha", "senha");
        await pagina.click("[data-clique='fazerLogin']");
        await pagina.waitForTimeout(espera);
        return {
            logins: await pagina.evaluate(() => window.__logins || []),
            erro: await pagina.innerText("#loginErro"),
            botao: await pagina.innerText("#btnEntrar")
        };
    };

    await login.pagina.close();

    // a chave do site (pública) está no repositório
    const textoCaptcha = fs.readFileSync(path.join(raiz, "js", "login", "login-captcha.js"), "utf8");
    confere("captcha: a chave do site está preenchida", /TURNSTILE_SITE_KEY = "0x[0-9A-Za-z_-]+"/.test(textoCaptcha));

    // com chave: Turnstile falso. modoCaptcha diz o que ele faz a cada desenho:
    // "na-hora" entrega o token, "manual" só quando o teste chamar
    // window.__entregarToken(), "erro" avisa o código 600010, "nao-suportado"
    // avisa o navegador. O reset (depois de uma tentativa) não entrega outro token.
    const comCaptcha = await novoContexto(null);
    let modoCaptcha = "na-hora";
    const turnstileFalso = () => `window.turnstile = {
        render(alvo, opcoes){
            const n = window.__renders = (window.__renders || 0) + 1;
            window.__captcha = { alvo, chave: opcoes.sitekey, aparencia: opcoes.appearance };
            const modo = ${JSON.stringify(modoCaptcha)};
            if(modo === "na-hora") setTimeout(() => opcoes.callback("token-" + n), 0);
            if(modo === "manual") window.__entregarToken = () => opcoes.callback("token-" + n);
            if(modo === "erro") setTimeout(() => opcoes["error-callback"]("600010"), 0);
            if(modo === "nao-suportado") setTimeout(() => opcoes["unsupported-callback"](), 0);
            return "w" + n;
        },
        reset(){ window.__resets = (window.__resets || 0) + 1; },
        remove(){ window.__removidos = (window.__removidos || 0) + 1; }
    };`;
    let cloudflareFora = false;
    let chaveTeste = "";
    await comCaptcha.contexto.route("**/*", (rota) => {
        const url = new URL(rota.request().url());
        if(url.hostname === "challenges.cloudflare.com"){
            return cloudflareFora ? rota.abort() : rota.fulfill({ contentType: "text/javascript", body: turnstileFalso() });
        }
        if(url.pathname.endsWith("/login-captcha.js")){
            const texto = fs.readFileSync(path.join(raiz, "js", "login", "login-captcha.js"), "utf8")
                .replace(/TURNSTILE_SITE_KEY = "[^"]*"/, `TURNSTILE_SITE_KEY = "${chaveTeste}"`)
                // no teste a espera pelo token é curta
                .replace(/ESPERA_TOKEN_CAPTCHA_MS = \d+/, "ESPERA_TOKEN_CAPTCHA_MS = 1500");
            return rota.fulfill({ contentType: "text/javascript", body: texto });
        }
        return rota.fallback();
    });

    // sem chave: login normal, sem captcha
    const paginaSemChave = await abrir(comCaptcha.contexto, "login.html");
    const semChave = await tentarLogin(paginaSemChave.pagina);
    confere("captcha: sem chave o login vai sem token", semChave.logins.length === 1 && JSON.stringify(semChave.logins[0].options) === "{}", semChave.logins);
    confere("captcha: senha errada avisa", semChave.erro === "E-mail (ou usuário) ou senha inválidos", semChave.erro);

    // o usuário simples do login de terceiro (sem @) vira o e-mail dele (login-usuario.js)
    await paginaSemChave.pagina.fill("#loginEmail", "  Joao.Dionizio ");
    await paginaSemChave.pagina.fill("#loginSenha", "senha");
    await paginaSemChave.pagina.click("[data-clique='fazerLogin']");
    await paginaSemChave.pagina.waitForTimeout(100);
    const simples = await paginaSemChave.pagina.evaluate(() => (window.__logins || []).pop());
    confere("login: o usuário simples (sem @) entra como o e-mail dele", simples?.email === "joao.dionizio@login.wrental.invalid", simples?.email);
    confere("login: o campo aceita o usuário (não é só e-mail)", (await paginaSemChave.pagina.getAttribute("#loginEmail", "type")) === "text");
    confere("login: a sugestão do usuário (sem acento e sem as palavras vazias)", await paginaSemChave.pagina.evaluate(() =>
        sugestaoUsuarioSimples("João da Silva", "Transportes Dionízio") === "joao.dionizio" && usuarioSimplesValido("joao.dionizio") &&
        !usuarioSimplesValido("jo..ao") && !usuarioSimplesValido("joão") && usuarioDoLogin("joao.dionizio@login.wrental.invalid") === "joao.dionizio" &&
        usuarioDoLogin("ana@empresa.com") === "ana@empresa.com"));
    await paginaSemChave.pagina.close();

    chaveTeste = "chave-teste";
    const comChave = await abrir(comCaptcha.contexto, "login.html");
    const captcha = await comChave.pagina.evaluate(() => window.__captcha);
    confere("captcha: com chave desenha o Turnstile no login", captcha?.alvo === "#captchaLogin" && captcha?.chave === "chave-teste", captcha);
    confere("captcha: a CSP do login deixa a Cloudflare carregar", comChave.erros.length === 0, comChave.erros.length ? comChave.erros : undefined);
    const primeira = await tentarLogin(comChave.pagina);
    confere("captcha: o token vai junto no login", primeira.logins[0]?.options?.captchaToken === "token-1", primeira.logins);
    confere("captcha: depois da tentativa pede outro token", (await comChave.pagina.evaluate(() => window.__resets)) === 1);
    const segunda = await tentarLogin(comChave.pagina, 2000);
    confere("captcha: o token não chega: espera, não tenta o login e avisa", segunda.logins.length === 1 && /está demorando/.test(segunda.erro), segunda.erro);
    confere("captcha: o token não chega: mostra a caixinha da Cloudflare", (await comChave.pagina.evaluate(() => [window.__removidos, window.__captcha.aparencia, window.__captcha.alvo].join())) === "1,always,#captchaLogin", await comChave.pagina.evaluate(() => window.__captcha));
    confere("captcha: o botão volta ao normal", segunda.botao === "Entrar" && !(await comChave.pagina.isDisabled("#btnEntrar")), segunda.botao);
    const terceira = await tentarLogin(comChave.pagina);
    confere("captcha: com a caixinha à mostra, o token novo entra", terceira.logins.length === 2 && terceira.logins[1]?.options?.captchaToken === "token-2", terceira.logins);
    await comChave.pagina.close();

    // verificação demorando (celular): o Entrar espera e segue sozinho
    modoCaptcha = "manual";
    const lenta = await abrir(comCaptcha.contexto, "login.html");
    await lenta.pagina.fill("#loginEmail", "a@b.com");
    await lenta.pagina.fill("#loginSenha", "senha");
    await lenta.pagina.evaluate(() => { fazerLogin(); fazerLogin(); });
    const botaoEsperando = await lenta.pagina.innerText("#btnEntrar");
    const desligado = await lenta.pagina.isDisabled("#btnEntrar");
    await lenta.pagina.evaluate(() => window.__entregarToken());
    await lenta.pagina.waitForTimeout(150);
    const logouLenta = await lenta.pagina.evaluate(() => window.__logins || []);
    confere("captcha demorando: o botão mostra Verificando... e fica desligado", botaoEsperando === "Verificando..." && desligado, botaoEsperando);
    confere("captcha demorando: espera o token e entra sozinho, uma vez só", logouLenta.length === 1 && logouLenta[0].options?.captchaToken === "token-1", logouLenta);
    confere("captcha demorando: sem aviso de verificação", !/verificação/.test(await lenta.pagina.innerText("#loginErro")), await lenta.pagina.innerText("#loginErro"));
    await lenta.pagina.close();

    // erro da Cloudflare: mostra o código e a caixinha
    modoCaptcha = "erro";
    const comErro = await abrir(comCaptcha.contexto, "login.html");
    const erroCf = await tentarLogin(comErro.pagina);
    confere("captcha com erro: não tenta o login e mostra o código", erroCf.logins.length === 0 && /código 600010/.test(erroCf.erro), erroCf.erro);
    confere("captcha com erro: mostra a caixinha da Cloudflare", (await comErro.pagina.evaluate(() => window.__captcha.aparencia)) === "always");
    await comErro.pagina.close();

    modoCaptcha = "nao-suportado";
    const antigo = await abrir(comCaptcha.contexto, "login.html");
    const naoSuportado = await tentarLogin(antigo.pagina);
    confere("captcha: navegador sem suporte avisa", naoSuportado.logins.length === 0 && /navegador/.test(naoSuportado.erro), naoSuportado.erro);
    await antigo.pagina.close();

    modoCaptcha = "na-hora";
    cloudflareFora = true;
    const semCloudflare = await abrir(comCaptcha.contexto, "login.html");
    const bloqueado = await tentarLogin(semCloudflare.pagina);
    confere("captcha: Cloudflare bloqueada avisa (não tenta o login)", bloqueado.logins.length === 0 && /não carregou/.test(bloqueado.erro), bloqueado.erro);
    await comCaptcha.contexto.close();

    await visitante.contexto.close();

    await navegador.close();

    terminar();

})().catch(e => { console.error(e); process.exit(1); });
