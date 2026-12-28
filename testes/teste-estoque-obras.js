// Estoque (estoque.html): 📍 Nos clientes, onde estão as máquinas locadas, para o consultor
// visitar: a troca de vista (guardada no navegador), as obras por cidade, o cartão da obra, a
// pesquisa, os filtros de prazo, as cidades fechadas quando são muitas obras, o ☐ Visitar com a
// 🚗 Rota, o 📋 Copiar e o Limpar, a ficha do patrimônio com a obra, o estoque publicado antes dos
// endereços e o celular. A cidade que sai do endereço fica no teste-estoque-cidades.js e o 🗺️
// Mapa das obras no teste-estoque-mapa.js (o mesmo apoio-estoque-obras.js). Google Maps e
// Supabase simulados: nada aqui sai para a internet.
const { abrirEstoqueObras, igual, br, curta, mapsBusca, XSS, ESTOQUES_ANTIGOS, esperar, esperarToast, lerObras, lerCard, lerBarra, caixa, clicarBarra } = require("./apoio-estoque-obras.js");

abrirEstoqueObras(async ({ confere, abrirPagina, usarEstoques, captura }) => {

    let pagina = await abrirPagina();

    // ----- a troca de vista -----
    const inicio = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        cards: !!document.querySelector("#resumoEstoque .card-status.locado")
    }));
    confere("começa no 📦 Resumo, com os cards de status", inicio.vista === "resumo" && !inicio.barra && inicio.cards, inicio);

    await pagina.click(".btn-vista[data-vista='obras']");
    const trocou = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        apertado: document.querySelector(".btn-vista[data-vista='obras']").getAttribute("aria-pressed"),
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        cards: !!document.querySelector("#resumoEstoque .card-status"),
        dica: document.getElementById("buscaModelo").placeholder,
        guardada: localStorage.getItem("estoqueVista")
    }));
    confere("📍 Nos clientes: no lugar dos cards, com o filtro e o 🗺️ Mapa; a vista fica guardada",
        trocou.vista === "obras" && trocou.apertado === "true" && trocou.barra && !trocou.cards &&
            trocou.dica === "🔍 Cidade, cliente, obra ou patrimônio" && trocou.guardada === "obras", trocou);

    // ----- as obras por cidade -----
    const vista = await lerObras(pagina);
    confere("cidades: a com mais máquinas primeiro, Sem cidade no fim", igual(vista.cidades.map(c => [c.nome, c.total]), [
        ["📍 Balneário Camboriú/SC", "1 obra · 2 máquinas"],
        ["📍 Camboriú/SC", "1 obra · 2 máquinas"],
        ["📍 Blumenau/SC", "1 obra · 1 máquina"],
        ["📍 Brusque/SC", "1 obra · 1 máquina"],
        ["📍 Sem cidade", "2 obras · 2 máquinas"]
    ]), vista.cidades);
    confere("quantas obras, máquinas e cidades (só as nos clientes)", vista.resumo === "6 de 6 obras · 8 máquinas · 5 cidades", vista.resumo);
    confere("com poucas obras as cidades vêm abertas", vista.cidades.every(c => c.aberta));
    const larguras = await pagina.evaluate(() => [...document.querySelectorAll("#resumoEstoque .cidade-obras")]
        .map(cidade => Math.round(cidade.getBoundingClientRect().width) === Math.round(document.getElementById("resumoEstoque").getBoundingClientRect().width)));
    confere("cada cidade ocupa a largura toda (as obras lado a lado)", larguras.every(Boolean), larguras);
    confere("na cidade, as obras pelo nome do cliente", igual(vista.cidades[4].obras, ["EPSILON", "ZETA"]), vista.cidades[4].obras);

    const alfa = await lerCard(pagina, "CONSTRUTORA ALFA");
    confere("obra: cliente (fantasia), nome da obra, endereço arrumado e o 📍 Maps",
        alfa.cliente === "CONSTRUTORA ALFA LTDA (Alfa)" && igual(alfa.nomes, ["🏗️ Residencial Mar Azul"]) &&
            alfa.endereco === "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC 📍 Maps" && alfa.maps === mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"), alfa);
    confere("obra: as máquinas na ordem do patrimônio, com desde, retorno perto e referência", igual(alfa.maquinas, [
        `WTE14046 | WTE14 | desde ${curta(-2)} | ⏰ retorno ${curta(3)} | Ref. 004843-01/2026`,
        `WTE14047 | WTE14 | desde ${curta(-30)} | retorno ${curta(40)}`
    ]) && igual(alfa.prazos, ["ret prazo-perto", "ret"]), alfa);

    const beta = await lerCard(pagina, "BETA");
    confere("obra: o nome igual ao do cliente não repete; a locada em manutenção entra na mesma obra",
        beta.cliente === "BETA ENGENHARIA" && igual(beta.nomes, ["🏗️ Torre B"]) && igual(beta.maquinas, [
            `WAE12005 | WAE12 | desde ${curta(-60)} | ⚠️ retorno ${curta(-2)} (passou) | Ref. 1001`,
            `WAE12009 | WAE12 | desde ${curta(-20)} | retorno ${curta(10)} | 🔧 em manutenção`
        ]) && igual(beta.prazos, ["ret prazo-passou", "ret"]), beta);

    const gama = await lerCard(pagina, "GAMA");
    confere("obra: a cidade escrita errada (BLUEMENAU) vai para Blumenau; retorno sem data",
        gama.endereco === "Rodovia SC 486, S/N - ITOUPAVA CENTRAL, Blumenau/SC 📍 Maps" &&
            igual(gama.maquinas, [`WAD16010 | WAD16 | desde ${curta(-10)} | retorno: Sem previsão`]), gama);

    const delta = await lerCard(pagina, "<img");
    confere("texto do relatório não vira HTML", delta?.cliente === XSS && igual(delta.nomes, ["🏗️ Obra <b>Delta</b>"]) && !(await pagina.evaluate(() => window.__xss)), delta);

    const epsilon = await lerCard(pagina, "EPSILON");
    confere("sem endereço: avisa, sem 📍 Maps", epsilon.endereco === "Sem endereço no estoque" && !epsilon.maps && igual(epsilon.maquinas, ["WTE10003 | WTE10"]), epsilon);
    const zeta = await lerCard(pagina, "ZETA");
    confere("endereço sem cidade: em Sem cidade, com o 📍 Maps", zeta.endereco === "Galpão 3, Distrito Industrial 📍 Maps" && zeta.maps === mapsBusca("Galpão 3, Distrito Industrial"), zeta);
    await pagina.screenshot({ path: captura("estoque-obras.png"), fullPage: true });

    // ----- a pesquisa e os filtros de prazo -----
    const ALFA = "CONSTRUTORA ALFA LTDA (Alfa)";
    const pesquisas = [
        ["cidade", "brusque", "1 de 6 obras · 1 máquina · 1 cidade", [["📍 Brusque/SC", [XSS]]]],
        ["cidade sem acento, nas duas Camboriú", "camboriu", "2 de 6 obras · 4 máquinas · 2 cidades", [["📍 Balneário Camboriú/SC", [ALFA]], ["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["patrimônio (a obra vem com todas as máquinas)", "wae12009", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["nome da obra", "torre", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Camboriú/SC", ["BETA ENGENHARIA"]]]],
        ["referência", "004843", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Balneário Camboriú/SC", [ALFA]]]],
        ["modelo", "WAD16", "2 de 6 obras · 2 máquinas · 2 cidades", [["📍 Blumenau/SC", ["GAMA LTDA"]], ["📍 Brusque/SC", [XSS]]]],
        ["todas as palavras", "mar azul", "1 de 6 obras · 2 máquinas · 1 cidade", [["📍 Balneário Camboriú/SC", [ALFA]]]]
    ];
    for(const [nome, texto, resumo, cidades] of pesquisas){
        await pagina.fill("#buscaModelo", texto);
        const achou = await lerObras(pagina);
        confere(`pesquisa: ${nome}`, achou.resumo === resumo && igual(achou.cidades.map(c => [c.nome, c.obras]), cidades), achou);
    }
    await pagina.fill("#buscaModelo", "alfa brusque");
    const nada = await lerObras(pagina);
    confere("pesquisa sem obra: avisa", nada.vazio === "Nenhuma obra com esta pesquisa." && nada.resumo === "0 de 6 obras · 0 máquinas · 0 cidades", nada);
    await pagina.fill("#buscaModelo", "");

    await pagina.selectOption("#filtroPrazoObras", "retorno");
    const retorno = await lerObras(pagina);
    confere("⏰ retorno em até 7 dias ou que já passou", igual(retorno.cidades.map(c => c.obras), [[ALFA], ["BETA ENGENHARIA"]]), retorno.cidades);
    await pagina.selectOption("#filtroPrazoObras", "chegaram");
    const chegaram = await lerObras(pagina);
    confere("🆕 chegaram nos últimos 7 dias", igual(chegaram.cidades.map(c => c.obras), [[ALFA], [XSS]]), chegaram.cidades);
    await pagina.fill("#buscaModelo", "delta");
    confere("o filtro e a pesquisa juntos", igual((await lerObras(pagina)).cidades.map(c => c.obras), [[XSS]]));
    await pagina.fill("#buscaModelo", "");
    await pagina.selectOption("#filtroPrazoObras", "");

    // ----- ☐ Visitar, 🚗 Rota, 📋 Copiar e Limpar -----
    confere("sem marcadas, sem a barra de baixo", !(await lerBarra(pagina)).visivel);
    await caixa(pagina, "<img").check();
    await caixa(pagina, "CONSTRUTORA ALFA").check();
    await caixa(pagina, "EPSILON").check();
    const barra = await lerBarra(pagina);
    confere("☐ Visitar: a barra de baixo diz quantas", barra.visivel && barra.texto === "3 obras marcadas" && barra.comMarcadas, barra);
    confere("a obra marcada fica destacada", (await lerCard(pagina, "<img")).marcada);
    await pagina.fill("#buscaModelo", "camboriu");
    confere("a pesquisa não desmarca as que sumiram da lista", (await lerBarra(pagina)).texto === "3 obras marcadas" && (await lerCard(pagina, "CONSTRUTORA ALFA")).caixa);
    await pagina.fill("#buscaModelo", "");
    confere("de volta à lista, continuam marcadas", (await lerCard(pagina, "<img")).caixa && (await lerCard(pagina, "EPSILON")).caixa);
    await pagina.screenshot({ path: captura("estoque-obras-marcadas.png") });

    await clicarBarra(pagina, "abrirRotaObras");
    const rota = await pagina.evaluate(() => window.__abertos.pop());
    const rotaParametros = rota ? Object.fromEntries(new URL(rota).searchParams) : {};
    confere("🚗 Rota: sai de onde a pessoa está, na ordem em que marcou, sem a obra sem endereço",
        rota?.startsWith("https://www.google.com/maps/dir/?") && igual(rotaParametros, {
            api: "1", destination: "Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC", travelmode: "driving", waypoints: "Rua Um, 10 - CENTRO, Brusque - SC"
        }), rotaParametros);

    await clicarBarra(pagina, "copiarObrasMarcadas");
    const copiado = await esperar(pagina, () => window.__copiado);
    confere("📋 Copiar: as marcadas na ordem, com o endereço, o link do Maps e as máquinas", copiado === [
        "📍 Visitas: 3 obras",
        "",
        `*${XSS}*`, "Obra: Obra <b>Delta</b>", "Rua Um, 10 - CENTRO, Brusque/SC", mapsBusca("Rua Um, 10 - CENTRO, Brusque - SC"),
        `- WAD16011 (WAD16) · desde ${curta(-1)}`,
        "",
        "*CONSTRUTORA ALFA LTDA* (Alfa)", "Obra: Residencial Mar Azul", "Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC",
        mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"),
        `- WTE14046 (WTE14) · desde ${curta(-2)} · ⏰ retorno ${curta(3)} · Ref. 004843-01/2026`,
        `- WTE14047 (WTE14) · desde ${curta(-30)} · retorno ${curta(40)}`,
        "",
        "*EPSILON*", "Sem endereço no estoque", "- WTE10003 (WTE10)"
    ].join("\n"), copiado);
    confere("📋 Copiar avisa", await esperarToast(pagina, "Obras copiadas"));

    await caixa(pagina, "EPSILON").uncheck();
    confere("desmarcar tira da barra", (await lerBarra(pagina)).texto === "2 obras marcadas");
    await clicarBarra(pagina, "limparObrasMarcadas");
    const limpo = await pagina.evaluate(() => ({
        barra: !document.getElementById("barraMarcadas").classList.contains("oculto"),
        marcadas: document.querySelectorAll(".obra-card input[data-obra]:checked").length,
        destacadas: document.querySelectorAll(".obra-card.marcada").length
    }));
    confere("Limpar desmarca tudo e tira a barra", !limpo.barra && !limpo.marcadas && !limpo.destacadas, limpo);

    await caixa(pagina, "EPSILON").check();
    await clicarBarra(pagina, "abrirRotaObras");
    confere("🚗 Rota só com obra sem endereço: avisa e não abre nada",
        await esperarToast(pagina, "As obras marcadas não têm endereço no estoque") && (await pagina.evaluate(() => window.__abertos.length)) === 0);
    await clicarBarra(pagina, "limparObrasMarcadas");

    // ----- a ficha do patrimônio (📦 Resumo) -----
    await pagina.click(".btn-vista[data-vista='resumo']");
    const voltou = await pagina.evaluate(() => ({
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        dica: document.getElementById("buscaModelo").placeholder,
        cards: !!document.querySelector("#resumoEstoque .card-status.locado")
    }));
    confere("de volta ao 📦 Resumo: os cards, sem o filtro das obras", !voltou.barra && voltou.cards && voltou.dica === "🔍 Modelo ou patrimônio (ex: WAD26)", voltou);
    await pagina.fill("#buscaModelo", "WTE14046");
    const fichaObra = await pagina.evaluate(() => {
        const linha = document.querySelector("#resumoEstoque .ficha .ficha-obra");
        return linha ? { texto: linha.textContent.replace(/\s+/g, " ").trim(), link: linha.querySelector("a")?.href } : null;
    });
    confere("ficha da máquina locada: a obra, o endereço, desde quando e o Maps",
        fichaObra?.texto === `📍 Residencial Mar Azul — Av. Brasil, 1500 - CENTRO, Balneário Camboriú/SC · desde ${br(-2)} Abrir no Maps ↗` &&
            fichaObra.link === mapsBusca("Av. Brasil, 1500 - CENTRO, Balneário Camboriú - SC"), fichaObra);
    await pagina.fill("#buscaModelo", "WTE8O079");
    confere("ficha da máquina no pátio: sem a obra", await pagina.evaluate(() => !!document.querySelector("#resumoEstoque .ficha") && !document.querySelector("#resumoEstoque .ficha-obra")));
    await pagina.fill("#buscaModelo", "");
    await pagina.click(".btn-vista[data-vista='obras']");

    // ----- muitas obras: as cidades fechadas -----
    await pagina.selectOption("#escolhaFilial", "JOINVILLE");
    await esperar(pagina, () => document.getElementById("resumoObras").textContent.startsWith("13 de 13"));
    let jlle = await lerObras(pagina);
    confere("muitas obras (13): as cidades começam fechadas", igual(jlle.cidades.map(c => [c.nome, c.total, c.aberta]), [
        ["📍 Joinville/SC", "11 obras · 11 máquinas", false], ["📍 Araquari/SC", "2 obras · 2 máquinas", false]
    ]), jlle.cidades);
    await pagina.click(".cidade-obras[data-cidade='Araquari/SC'] > summary");
    await pagina.fill("#buscaModelo", "cliente");
    jlle = await lerObras(pagina);
    confere("com pesquisa, as cidades abrem", jlle.cidades.every(c => c.aberta), jlle.cidades.map(c => c.aberta));
    await pagina.fill("#buscaModelo", "");
    jlle = await lerObras(pagina);
    confere("sem a pesquisa, a cidade que a pessoa abriu continua aberta", igual(jlle.cidades.map(c => c.aberta), [false, true]), jlle.cidades.map(c => c.aberta));

    await pagina.click(".cidade-obras[data-cidade='Joinville/SC'] > summary");
    for(const letra of "ABCDEFGHIJK") await caixa(pagina, `CLIENTE ${letra}`).check();
    confere("mais de 10 marcadas: a barra avisa", (await lerBarra(pagina)).texto === "11 obras marcadas (a rota leva as 10 primeiras)");
    await clicarBarra(pagina, "abrirRotaObras");
    confere("🚗 Rota com mais de 10: avisa", await esperarToast(pagina, "O Google Maps abre até 10 paradas: foram as 10 primeiras marcadas"));
    const rotaLonga = Object.fromEntries(new URL(await pagina.evaluate(() => window.__abertos.pop())).searchParams);
    const caminho = (rotaLonga.waypoints || "").split("|");
    confere("🚗 Rota com mais de 10: as 10 primeiras marcadas",
        rotaLonga.destination === "Rua 10, 100 - CENTRO, Joinville - SC" && caminho.length === 9 &&
            caminho[0] === "Rua 1, 10 - CENTRO, Joinville - SC" && caminho[8] === "Rua 9, 90 - CENTRO, Joinville - SC", rotaLonga);
    await clicarBarra(pagina, "limparObrasMarcadas");
    await pagina.selectOption("#escolhaFilial", "ITAJAI");
    await esperar(pagina, () => document.getElementById("resumoObras").textContent.startsWith("6 de 6"));

    // ----- celular -----
    await pagina.setViewportSize({ width: 390, height: 844 });
    await caixa(pagina, "CONSTRUTORA ALFA").check();
    const celular = await pagina.evaluate(() => {
        const barra = document.getElementById("barraMarcadas").getBoundingClientRect();
        return {
            rolaDoLado: document.documentElement.scrollWidth > innerWidth + 1,
            barra: [Math.round(barra.left), Math.round(barra.right), Math.round(barra.bottom)]
        };
    });
    confere("celular: nada rola para o lado e a barra das marcadas cabe na tela", !celular.rolaDoLado && celular.barra[0] >= 0 && celular.barra[1] <= 390 && celular.barra[2] <= 844, celular);
    await pagina.screenshot({ path: captura("estoque-obras-celular.png") });
    await clicarBarra(pagina, "limparObrasMarcadas");
    await pagina.close();

    // ----- a vista guardada -----
    pagina = await abrirPagina();
    const guardada = await pagina.evaluate(() => ({
        vista: document.querySelector(".btn-vista.ativo")?.dataset.vista,
        barra: !document.getElementById("barraObras").classList.contains("oculto"),
        obras: document.querySelectorAll(".obra-card").length
    }));
    confere("ao abrir de novo, volta no 📍 Nos clientes", guardada.vista === "obras" && guardada.barra && guardada.obras === 6, guardada);
    await pagina.close();

    // ----- estoque publicado antes dos endereços -----
    usarEstoques(ESTOQUES_ANTIGOS);
    pagina = await abrirPagina();
    const antigo = await lerObras(pagina);
    confere("estoque publicado antes dos endereços: avisa para subir a planilha de novo",
        antigo.vazio.startsWith("⚠️ Este estoque foi publicado antes de o site guardar os endereços das obras.") && antigo.resumo === "" && !antigo.cidades.length, antigo);
    await pagina.selectOption("#escolhaFilial", "JOINVILLE");
    await esperar(pagina, () => !!document.querySelector("#resumoEstoque .vazio-estoque"));
    const semLocadas = await lerObras(pagina);
    confere("sem máquina locada: avisa (sem o 0 de 0 obras)", semLocadas.vazio === "Nenhuma máquina locada neste estoque." && semLocadas.resumo === "", semLocadas);
    await pagina.close();

});
