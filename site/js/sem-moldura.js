// ======================================
// SEM MOLDURA DE OUTRO SITE
// ======================================
// A página aberta dentro de uma moldura (iframe) de outro site some: não aparece nem recebe clique. Impede que outro site ponha a nossa página por baixo de um botão dele, para a pessoa clicar nela sem saber (clickjacking). O GitHub Pages não deixa mandar o cabeçalho que faria isso (frame-ancestors), e a CSP da <meta> não vale para ele. A moldura do próprio site continua valendo. É o primeiro script de toda página, também do login.
//
// O risco já era baixo: dentro da moldura de outro site, o navegador separa o que fica guardado
// (localStorage), e a página abre sem o login. Esconde pelo display com !important no <html>,
// que ninguém mais mexe (o auth-guard.js esconde e mostra pelo visibility). Não tenta tirar o site
// de cima da moldura: sem um clique da pessoa, o navegador não deixa.

(function semMolduraDeOutroSite(){

    if(window.top === window.self) return;

    let doMesmoSite = false;

    // a moldura de outro site não deixa ler o endereço de cima: dá erro
    try{

        doMesmoSite = window.top.location.origin === window.location.origin;

    }catch(erro){

        doMesmoSite = false;
    }

    if(doMesmoSite) return;

    document.documentElement.style.setProperty("display", "none", "important");
})();
