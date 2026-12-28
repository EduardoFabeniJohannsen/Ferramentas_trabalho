// Estoque (estoque.html): o 🗺️ Mapa do 📍 Nos clientes, em tela cheia: a chave da função mapa-agenda
// (a mesma da agenda), um pino por obra achada e a unidade de Itajaí como W, a lista por cidade com a
// Rota ↗ de cada uma, a janela do pino (o Abrir no Google Maps e o ☐ Visitar), o Esc e o × que
// fecham, o mapa que segue a pesquisa da lista e a lista sem obra com endereço. Google Maps e
// Supabase simulados (apoio-estoque-obras.js): nada aqui sai para a internet.
const { abrirEstoqueObras, igual, curta, mapsBusca, XSS, esperar, lerCard, lerBarra, lerLista, mapaPronto, caixa, clicarBarra } = require("./apoio-estoque-obras.js");

abrirEstoqueObras(async ({ confere, abrirPagina, captura }) => {

    const pagina = await abrirPagina();

    // a vista 📍 Nos clientes, sem nada marcado (como o teste-estoque-obras.js chegava ao mapa)
    await pagina.click(".btn-vista[data-vista='obras']");

    // ----- o 🗺️ Mapa -----
    await pagina.click("#btnMapaObras");
    const tela = await pagina.evaluate(() => {
        const caixa = document.getElementById("painelMapaObras").getBoundingClientRect();
        return { x: caixa.x, y: caixa.y, largura: caixa.width, altura: caixa.height, janela: [innerWidth, innerHeight], trava: document.body.classList.contains("mapa-aberto") };
    });
    confere("🗺️ Mapa em tela cheia; a página de trás não rola", tela.x === 0 && tela.y === 0 && tela.largura === tela.janela[0] && tela.altura === tela.janela[1] && tela.trava, tela);
    confere("o mapa termina de procurar", await esperar(pagina, mapaPronto));
    await pagina.waitForTimeout(100);

    const funcoes = await pagina.evaluate(() => window.__funcoes);
    confere("a chave do mapa vem da função mapa-agenda (a mesma da agenda)", funcoes.length === 1 && funcoes[0].nome === "mapa-agenda" && funcoes[0].acao === "chave", funcoes);
    confere("o mapa fica no #mapaObras", await pagina.evaluate(() => window.__mapa.elemento.id === "mapaObras"));
    const pinos = await pagina.evaluate(() => window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W")
        .map(m => [m.opcoes.label.text, m.opcoes.icon.fillColor, m.opcoes.icon.fillOpacity, m.opcoes.title])
        .sort((a, b) => a[0] - b[0]));
    confere("um pino por obra achada, na cor da cidade (o aproximado apagado)", igual(pinos, [
        ["1", "#60a5fa", 1, "1. CONSTRUTORA ALFA LTDA · 2 máquinas"],
        ["2", "#f472b6", 1, "2. BETA ENGENHARIA · 2 máquinas"],
        ["3", "#34d399", 0.55, "3. GAMA LTDA · 1 máquina"],
        ["4", "#fbbf24", 1, `4. ${XSS} · 1 máquina`]
    ]), pinos);
    const unidades = await pagina.evaluate(() => window.__marcadores.filter(m => m.opcoes.label.text === "W").map(m => m.opcoes.title));
    confere("a unidade de Itajaí aparece como W", igual(unidades, ["W Rental Itajaí"]), unidades);

    const lista = await lerLista(pagina);
    confere("a lista do mapa por cidade, na ordem da lista (a obra sem endereço não entra)", igual(lista, [
        { dia: "📍 Balneário Camboriú/SC", itens: ["1 CONSTRUTORA ALFA LTDA · 2 máquinas | Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC"] },
        { dia: "📍 Camboriú/SC", itens: ["2 BETA ENGENHARIA · 2 máquinas | Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC"] },
        { dia: "📍 Blumenau/SC", itens: ["3 GAMA LTDA · 1 máquina | ≈ aproximado · Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC"] },
        { dia: "📍 Brusque/SC", itens: [`4 ${XSS} · 1 máquina | Rua Um, 10 - CENTRO, Brusque/SC`] },
        { dia: "📍 Sem cidade", itens: ["5 ZETA · 1 máquina | ⚠️ Sem local: não achei o endereço"] }
    ]), lista);
    const resumoMapa = await pagina.textContent("#resumoMapa");
    confere("resumo do mapa", resumoMapa === "4 de 5 no mapa · 1 aproximado(s) · 1 sem local", resumoMapa);
    await pagina.screenshot({ path: captura("estoque-obras-mapa.png") });

    const rotas = await pagina.evaluate(() => [...document.querySelectorAll("#listaMapa .btn-rota-mapa")].map(b => [!b.disabled, b.title]));
    confere("Rota ↗ de cada cidade (desligada na que não achou nenhum local)",
        igual(rotas.map(r => r[0]), [true, true, true, true, false]) &&
            rotas[0][1] === "Abre no Google Maps a rota pelas obras de Balneário Camboriú/SC, saindo de onde você está (na ordem da lista, até 10)", rotas);
    await pagina.locator("#listaMapa .mapa-dia").nth(1).locator(".btn-rota-mapa").click();
    const rotaCidade = Object.fromEntries(new URL(await pagina.evaluate(() => window.__abertos.pop())).searchParams);
    confere("Rota ↗ da cidade: sai de onde a pessoa está (sem origin)", igual(rotaCidade, { api: "1", destination: "-27.02,-48.65", travelmode: "driving" }), rotaCidade);

    await pagina.click("#listaMapa .mapa-parada[data-numero='2']");
    const janela = await pagina.evaluate(() => {
        const conteudo = window.__janela?.conteudo;
        return {
            aberta: !!window.__janela?.aberta,
            titulo: conteudo?.querySelector("strong")?.textContent,
            cliente: conteudo?.querySelector(".mapa-info-cliente")?.textContent,
            linhas: [...(conteudo?.querySelectorAll(".mapa-info-linha") || [])].map(linha => linha.textContent),
            precisao: conteudo?.querySelector(".mapa-info-precisao")?.textContent,
            link: conteudo?.querySelector("a")?.href,
            botao: conteudo?.querySelector("button")?.textContent
        };
    });
    confere("janela do pino: cidade, cliente, obra, endereço e as máquinas", janela.aberta && janela.titulo === "2 · Camboriú/SC" && janela.cliente === "BETA ENGENHARIA" && igual(janela.linhas, [
        "Obra: Torre B",
        "Endereço: Rua das Palmeiras, 200 - TABULEIRO, Camboriú/SC",
        `Máquina: WAE12005 (WAE12) · desde ${curta(-60)} · ⚠️ retorno ${curta(-2)} (passou) · Ref. 1001`,
        `Máquina: WAE12009 (WAE12) · desde ${curta(-20)} · retorno ${curta(10)} · 🔧 em manutenção`
    ]), janela);
    confere("janela do pino: o Abrir no Google Maps no ponto achado e o ☐ Visitar",
        janela.link === "https://www.google.com/maps/search/?api=1&query=-27.02,-48.65" && janela.precisao === "📍 Achado pelo endereço" && janela.botao === "☐ Visitar", janela);
    await pagina.evaluate(() => window.__janela.conteudo.querySelector("button").click());
    confere("o ☐ Visitar do pino marca a obra (a mesma da lista)",
        (await pagina.evaluate(() => window.__janela.conteudo.querySelector("button").textContent)) === "✅ Marcada para visitar" && (await lerCard(pagina, "BETA")).caixa);

    await pagina.keyboard.press("Escape");
    const fechado = await pagina.evaluate(() => ({
        painel: document.getElementById("painelMapaObras").hidden,
        trava: document.body.classList.contains("mapa-aberto"),
        janela: !!window.__janela.aberta
    }));
    confere("Esc fecha o mapa e a janela do pino", fechado.painel && !fechado.trava && !fechado.janela, fechado);
    confere("fechado o mapa, a barra mostra a marcada no pino", (await lerBarra(pagina)).texto === "1 obra marcada");
    await clicarBarra(pagina, "limparObrasMarcadas");

    await pagina.fill("#buscaModelo", "brusque");
    await pagina.click("#btnMapaObras");
    await esperar(pagina, () => !document.getElementById("resumoMapa").textContent.includes("procurando") && document.querySelectorAll("#listaMapa .mapa-parada").length === 1);
    const soBrusque = await lerLista(pagina);
    const corBrusque = await pagina.evaluate(() => window.__marcadores.filter(m => m.mapa && m.opcoes.label.text !== "W").map(m => m.opcoes.icon.fillColor));
    confere("o mapa segue a pesquisa da lista (e a cor, a ordem do mapa aberto)",
        soBrusque.length === 1 && soBrusque[0].dia === "📍 Brusque/SC" && soBrusque[0].itens[0].startsWith("1 ") && igual(corBrusque, ["#60a5fa"]), { soBrusque, corBrusque });
    confere("abrir de novo não pede a chave de novo", (await pagina.evaluate(() => window.__funcoes.length)) === 1);
    await pagina.click(".btn-fechar-mapa");
    confere("× fecha o mapa", !(await pagina.isVisible("#painelMapaObras")) && !(await pagina.evaluate(() => document.body.classList.contains("mapa-aberto"))));

    await pagina.fill("#buscaModelo", "epsilon");
    await pagina.click("#btnMapaObras");
    confere("sem obra com endereço na lista: o mapa avisa", (await pagina.textContent("#listaMapa")) === "Nenhuma obra com endereço na lista para mostrar no mapa.");
    await pagina.keyboard.press("Escape");
    await pagina.fill("#buscaModelo", "");

});
