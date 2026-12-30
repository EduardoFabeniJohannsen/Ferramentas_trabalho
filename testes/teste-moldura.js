// A página dentro da moldura (iframe) de outro site some (sem-moldura.js), com o auth-guard real e o
// banco simulado (apoio-paginas.js): outro endereço (outro.test) abre o login e o Início do site
// numa moldura, e eles ficam escondidos, também depois de o auth-guard.js mostrar a página. A
// moldura do próprio site continua mostrando, e a página aberta direto também. E o sem-moldura.js é
// o primeiro script de toda página, também do login.
// Liga a: sem-moldura.js, auth-guard.js.
const fs = require("fs");
const path = require("path");
const { raiz, PAGINAS, confere, terminar, abrirNavegador } = require("./apoio-paginas.js");

const moldura = (endereco) => `<!DOCTYPE html><html><body><iframe id="moldura" src="${endereco}" width="900" height="600"></iframe></body></html>`;

(async () => {

    // ---------- o primeiro script de toda página ----------
    const foraDoLugar = [...Object.keys(PAGINAS), "login.html"].filter(arquivo => {
        const srcs = [...fs.readFileSync(path.join(raiz, arquivo), "utf8").matchAll(/<script[^>]+src="([^"]+)"/g)].map(achou => achou[1]);
        return srcs[0] !== "js/sem-moldura.js";
    });
    confere("o sem-moldura.js é o primeiro script de toda página, também do login", foraDoLugar.length === 0, foraDoLugar);

    const { navegador, novoContexto } = await abrirNavegador();

    // usuario: null = sem login (o login.html fica nele); com login, ele pularia para outra página.
    // As molduras: a do outro site (depois do route do apoio, que recusa outro endereço: o último
    // registrado vale) e a do próprio site
    const abrirComMolduras = async (usuario) => {
        const { contexto } = await novoContexto(usuario);
        await contexto.route("http://outro.test/**", rota => {
            const url = new URL(rota.request().url());
            return rota.fulfill({ contentType: "text/html", body: moldura(`http://site.test${url.pathname}`) });
        });
        await contexto.route("http://site.test/__moldura/**", rota => {
            const url = new URL(rota.request().url());
            return rota.fulfill({ contentType: "text/html", body: moldura(url.pathname.replace("/__moldura", "")) });
        });
        const aberta = await contexto.newPage();
        aberta.on("dialog", d => d.accept());
        return aberta;
    };

    const semLogin = await abrirComMolduras(null);
    const comLogin = await abrirComMolduras({ acessos: ["index"] });

    // como a página da moldura está: o display do <html> e se o auth-guard.js já mostrou
    const naMoldura = async (pagina, endereco, esperarMostrar) => {
        await pagina.goto(endereco);
        const quadro = await (await pagina.waitForSelector("#moldura")).contentFrame();
        await quadro.waitForLoadState("load");
        if(esperarMostrar) await quadro.waitForFunction(() => document.documentElement.style.visibility === "", null, { timeout: 10000 }).catch(() => {});
        await quadro.waitForTimeout(300);
        return quadro.evaluate(() => ({
            display: getComputedStyle(document.documentElement).display,
            visibilidade: document.documentElement.style.visibility,
            endereco: location.pathname
        }));
    };

    const login = await naMoldura(semLogin, "http://outro.test/login.html", false);
    confere("na moldura de outro site, o login some", login.display === "none" && login.endereco === "/login.html", login);

    const inicio = await naMoldura(comLogin, "http://outro.test/index.html", true);
    confere("o Início também, mesmo depois de o auth-guard.js mostrar a página", inicio.display === "none" && inicio.visibilidade === "" && inicio.endereco === "/index.html", inicio);

    const propria = await naMoldura(semLogin, "http://site.test/__moldura/login.html", false);
    confere("na moldura do próprio site, continua aparecendo", propria.display !== "none" && propria.endereco === "/login.html", propria);

    await semLogin.goto("http://site.test/login.html");
    const direto = await semLogin.evaluate(() => getComputedStyle(document.documentElement).display);
    confere("aberta direto, aparece", direto !== "none", direto);

    await navegador.close();

    terminar();

})().catch(erro => {

    console.error(erro);

    process.exit(1);
});
