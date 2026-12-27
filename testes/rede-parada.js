// Espera a página abrir e a rede parar, como o waitForLoadState("networkidle") do Playwright,
// sem os 500 ms fixos dele: lá a rede só conta como parada depois de meio segundo sem pedido
// nenhum, em toda abertura de página. Aqui bastam QUIETO_MS, porque os arquivos vêm do disco
// (o route do teste): o pedido que depende de outro sai em poucos milissegundos.
//
//   const esperarRede = acompanharRede(pagina);   // antes do goto, para ver todos os pedidos
//   await pagina.goto(...);
//   await esperarRede();                          // e de novo depois de cada reload
//
// Página nova (goto, reload ou o site recarregando sozinho): o Chrome larga os pedidos da
// anterior sem avisar o fim deles, então a conta recomeça, como no networkidle. Demorou mais
// que LIMITE_MS (um pedido que nunca termina): segue, e o teste confere o que precisar.
// Fica fora dos apoio-*.js de propósito: mudou, o --mudados roda todos os testes (mudados.js).
const QUIETO_MS = 150;

const LIMITE_MS = 15000;

function acompanharRede(pagina){

    const andando = new Set();
    let mexeu = Date.now();
    let trocandoDePagina = false;

    const principal = (pedido) => pedido.frame() === pagina.mainFrame();

    pagina.on("request", pedido => {
        if(pedido.isNavigationRequest() && principal(pedido)) trocandoDePagina = true;
        andando.add(pedido);
        mexeu = Date.now();
    });

    const terminou = (pedido) => { andando.delete(pedido); mexeu = Date.now(); };

    pagina.on("requestfinished", terminou);
    pagina.on("requestfailed", terminou);

    // a página nova entrou (o replaceState, que fica na mesma página, não conta)
    pagina.on("framenavigated", frame => {
        if(frame !== pagina.mainFrame() || !trocandoDePagina) return;
        trocandoDePagina = false;
        [...andando].filter(pedido => !pedido.isNavigationRequest()).forEach(pedido => andando.delete(pedido));
        mexeu = Date.now();
    });

    return async (quieto = QUIETO_MS) => {
        await pagina.waitForLoadState("load");
        const fim = Date.now() + LIMITE_MS;
        while((andando.size > 0 || Date.now() - mexeu < quieto) && Date.now() < fim){
            await new Promise(pronto => setTimeout(pronto, 20));
        }
    };
}

module.exports = { acompanharRede };
