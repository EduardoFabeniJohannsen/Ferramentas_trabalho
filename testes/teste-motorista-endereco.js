// O endereço do carimbo (motorista.html, motorista-endereco.js): o carimbo das fotos e da assinatura
// diz o Local exato (as coordenadas do GPS) e o Local aproximado (a rua com o número, o bairro e a
// cidade, que a busca de endereços do Google acha pelas coordenadas). O texto montado das respostas
// do Google (com e sem rua, bairro e cidade), uma busca só por lugar, a espera de no máximo
// ESPERA_ENDERECO_MS, a busca que falhou (sem internet: procura de novo na próxima) e a que não acha
// nada (não procura de novo); sem o GPS, nem procura. A foto e o canhoto assinado na tela saem com
// as duas linhas. O Google é de mentira (window.google.maps.Geocoder) e o banco é simulado: nada
// aqui toca o Google nem o Supabase de produção.
const fs = require("fs");
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
            destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC", nf_remessa: "4600" }
    ]
};

// o GPS e o Google de mentira. window.__geoModo: "ok" (responde), "mudo" (nunca responde), "fora"
// (falha, como sem internet) ou "nada" (não tem endereço ali); cada busca fica em window.__geocodes
const falsos = () => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok){ setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10); return 1; },
        clearWatch(){}, getCurrentPosition(){}
    } });
    const parte = (longo, curto, ...types) => ({ long_name: longo, short_name: curto, types });
    window.__geoModo = "ok";
    window.__geocodes = [];
    window.__respostaGeo = [
        { types: ["plus_code"], address_components: [parte("4W8Q+2G", "4W8Q+2G", "plus_code"), parte("Itajaí", "Itajaí", "administrative_area_level_2", "political")] },
        { types: ["street_address"], address_components: [
            parte("358", "358", "street_number"), parte("Rua das Flores", "R. das Flores", "route"),
            parte("Centro", "Centro", "political", "sublocality", "sublocality_level_1"),
            parte("Itajaí", "Itajaí", "administrative_area_level_2", "political"),
            parte("Santa Catarina", "SC", "administrative_area_level_1", "political"), parte("Brasil", "BR", "country", "political"),
            parte("88300-000", "88300-000", "postal_code")] },
        { types: ["country", "political"], address_components: [parte("Brasil", "BR", "country", "political")] }
    ];
    window.google = { maps: { Geocoder: class {
        geocode(pedido){
            window.__geocodes.push(pedido.location);
            if(window.__geoModo === "mudo") return new Promise(() => {});
            if(window.__geoModo === "fora") return Promise.reject({ code: "UNKNOWN_ERROR" });
            if(window.__geoModo === "nada") return Promise.reject({ code: "ZERO_RESULTS" });
            return Promise.resolve({ results: window.__respostaGeo });
        }
    } } };
};

const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

// a NF que o escritório anexou (o ✍️ só aparece com ela): a foto da nota
const NF = { id: 21, agendamento_id: 1, tipo: "nf", caminho: "1/nf-1.jpg", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:00:00Z`, numero: "4600" };

const ENDERECO = "R. das Flores, 358 - Centro, Itajaí/SC";
const EXATO = "Local exato: -26.91234, -48.66123 (± 12 m)";

abrirPagina("motorista.html", { fotos_entregas: [NF], "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, confere }) => {

    // ---------- o texto, das respostas do Google ----------
    const textos = await pagina.evaluate(() => {
        const parte = (longo, curto, ...types) => ({ long_name: longo, short_name: curto, types });
        const cidade = [parte("Navegantes", "Navegantes", "administrative_area_level_2"), parte("Santa Catarina", "SC", "administrative_area_level_1")];
        return [
            textoEnderecoGoogle(window.__respostaGeo),
            textoEnderecoGoogle([{ address_components: [parte("Rodovia SC-412", "SC-412", "route"), ...cidade] }]),
            textoEnderecoGoogle([{ address_components: [parte("São Domingos", "São Domingos", "sublocality_level_1"), ...cidade] }]),
            textoEnderecoGoogle([{ address_components: cidade }]),
            textoEnderecoGoogle([{ address_components: [parte("Santa Catarina", "SC", "administrative_area_level_1"), parte("Brasil", "BR", "country")] }]),
            textoEnderecoGoogle([])
        ];
    });
    confere("o endereço: a rua (abreviada) com o número, o bairro e a cidade/UF, cada parte da resposta que tem ela (a 1ª é só o plus code)",
        textos[0] === ENDERECO, textos[0]);
    confere("sem número nem bairro (rodovia), só o bairro ou só a cidade; sem a cidade (o estado, o país, nada), nenhum",
        JSON.stringify(textos.slice(1)) === JSON.stringify(["SC-412, Navegantes/SC", "São Domingos, Navegantes/SC", "Navegantes/SC", "", ""]), textos.slice(1));

    // ---------- a busca: uma por lugar, a espera e as falhas ----------
    const buscas = await pagina.evaluate(async () => {
        const local = { latitude: -26.91234, longitude: -48.66123, precisao: 12 };
        const primeiro = await localComEndereco(local);
        // a uns 2 m dali (o GPS mexe um pouco), com as mesmas 4 casas: o mesmo lugar, sem buscar de novo
        const perto = await localComEndereco({ ...local, latitude: -26.91232 });
        const semGps = await localComEndereco({ erro: "GPS não respondeu" });
        return { primeiro, perto: perto.endereco, semGps, geocodes: window.__geocodes };
    });
    confere("o local ganha o endereço (e continua com as coordenadas)", buscas.primeiro.endereco === ENDERECO && buscas.primeiro.latitude === -26.91234 && buscas.primeiro.precisao === 12, buscas.primeiro);
    confere("perto dali (o mesmo lugar): o mesmo endereço, sem buscar de novo; sem o GPS, nem busca",
        buscas.perto === ENDERECO && JSON.stringify(buscas.semGps) === JSON.stringify({ erro: "GPS não respondeu" }) &&
        JSON.stringify(buscas.geocodes) === JSON.stringify([{ lat: -26.91234, lng: -48.66123 }]), buscas);

    const mudo = await pagina.evaluate(async () => {
        window.__geoModo = "mudo";
        const original = window.setTimeout;
        window.setTimeout = (funcao, ms, ...resto) => original(funcao, ms === ESPERA_ENDERECO_MS ? 80 : ms, ...resto);
        const inicio = Date.now();
        const local = await localComEndereco({ latitude: -27.1, longitude: -48.9, precisao: 5 });
        window.setTimeout = original;
        return { endereco: local.endereco ?? null, ms: Date.now() - inicio, espera: textoConfiguracao("ESPERA_ENDERECO_MS") };
    });
    confere(`o Google que não responde: segue só com o local exato depois da espera (${mudo.espera})`, mudo.endereco === null && mudo.ms < 1000, mudo);

    const falhas = await pagina.evaluate(async () => {
        const local = { latitude: -27.2, longitude: -48.8, precisao: 5 };
        window.__geoModo = "fora";
        const fora = await localComEndereco(local);
        window.__geoModo = "ok";
        const voltou = await localComEndereco(local);
        window.__geoModo = "nada";
        const mar = { latitude: -27.5, longitude: -47.9, precisao: 5 };
        const nada = await localComEndereco(mar);
        window.__geoModo = "ok";
        const antes = window.__geocodes.length;
        const deNovo = await localComEndereco(mar);
        window.__geoModo = "ok";
        return { fora: fora.endereco ?? null, voltou: voltou.endereco, nada: nada.endereco ?? null, deNovo: deNovo.endereco ?? null, buscouDeNovo: window.__geocodes.length > antes };
    });
    confere("sem internet: sai sem o endereço e a próxima foto procura de novo (e acha)", falhas.fora === null && falhas.voltou === ENDERECO, falhas);
    confere("lugar sem endereço (o Google não acha nada): não procura de novo", falhas.nada === null && falhas.deNovo === null && !falhas.buscouDeNovo, falhas);

    // ---------- o carimbo ----------
    const carimbos = await pagina.evaluate((endereco) => {
        const agora = new Date(2026, 11, 24, 14, 32);
        const local = { latitude: -26.91234, longitude: -48.66123, precisao: 12.4, endereco };
        const dados = { quando: new Date(2026, 11, 28, 14, 32), nome: "Fulano de Tal", cpf: "" };
        return {
            naHora: linhasCarimbo(agora, null, local, "Descarregando no cliente"),
            antiga: linhasCarimbo(agora, new Date(2026, 11, 24, 10, 5), local),
            nf: linhasNfAssinada(dados, local, "4530"),
            nfSemGps: linhasNfAssinada(dados, { erro: "GPS não respondeu" }, "4530")
        };
    }, ENDERECO);
    confere("foto na hora: o momento, o dia e a hora com o local exato e, embaixo, o local aproximado", JSON.stringify(carimbos.naHora) === JSON.stringify(
        ["Descarregando no cliente", `24/12/2026 14:32 · ${EXATO}`, `Local aproximado: ${ENDERECO}`]), carimbos.naHora);
    confere("foto antiga da galeria: os dois são os do envio", JSON.stringify(carimbos.antiga) === JSON.stringify(
        ["Foto de 24/12/2026 10:05", "Enviada em 24/12/2026 14:32 · Local exato do envio: -26.91234, -48.66123 (± 12 m)", `Local aproximado do envio: ${ENDERECO}`]), carimbos.antiga);
    confere("o canhoto assinado na NF: quando, o local exato, o aproximado e quem recebeu, cada um numa linha", JSON.stringify(carimbos.nf) === JSON.stringify(
        ["Assinado na tela do celular em 28/12/2026 14:32", EXATO, `Local aproximado: ${ENDERECO}`, "Recebido por: Fulano de Tal · NF de remessa nº 4530"]), carimbos.nf);
    confere("sem o GPS: a linha do local diz o motivo", JSON.stringify(carimbos.nfSemGps.slice(1, 2)) === JSON.stringify(["Local: GPS não respondeu"]), carimbos.nfSemGps);

    // a foto carimbada, para ver (vai para capturas/)
    const png = await pagina.evaluate((endereco) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1600; canvas.height = 1200;
        const contexto = canvas.getContext("2d");
        contexto.fillStyle = "#7a8a99"; contexto.fillRect(0, 0, 1600, 1200);
        desenharCarimbo(canvas, linhasCarimbo(new Date(2026, 11, 24, 14, 32), null, { latitude: -26.91234, longitude: -48.66123, precisao: 12.4, endereco }, "Descarregando no cliente"));
        return canvas.toDataURL("image/png");
    }, ENDERECO);
    fs.writeFileSync(captura("motorista-carimbo-endereco.png"), Buffer.from(png.split(",")[1], "base64"));

    // ---------- o envio de verdade: a foto e a assinatura ----------
    await pagina.evaluate(() => {
        window.__carimbos = [];
        const original = window.desenharCarimbo;
        window.desenharCarimbo = (canvas, linhas) => { window.__carimbos.push(linhas); return original(canvas, linhas); };
    });
    await esperar(pagina, () => !!document.querySelector('.fotos-motorista[data-agendamento="1"] .foto-maquina[data-marca="descarga"]'));
    // (os botões ficam no Passo a passo do serviço aberto)
    await pagina.click('.entrega-motorista[data-id="1"] .abrir-servico-motorista');
    const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click('.fotos-motorista[data-agendamento="1"] .foto-maquina[data-marca="descarga"]')]);
    await escolha.setFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
    await esperar(pagina, () => window.__enviados.length === 1 && !document.querySelector(".envio-fotos"));
    const daFoto = await pagina.evaluate(() => window.__carimbos.at(-1) || []);
    confere("a foto enviada sai com o local exato e o aproximado no carimbo", daFoto.length === 3 && daFoto[0] === "Descarregando no cliente" &&
        daFoto[1].endsWith(` · ${EXATO}`) && daFoto[2] === `Local aproximado: ${ENDERECO}`, daFoto);
    confere("e o aviso é o de sempre", (await pagina.innerText("#toast")) === "Foto enviada", await pagina.innerText("#toast"));

    await pagina.click('.entrega-motorista[data-id="1"] .foto-assinar');
    await pagina.waitForSelector("#painelAssinatura:not([hidden])");
    await pagina.fill("#nomeAssinatura", "Fulano de Tal");
    await pagina.locator("#quadroAssinatura").scrollIntoViewIfNeeded();
    const caixa = await pagina.locator("#quadroAssinatura").boundingBox();
    await pagina.mouse.move(caixa.x + 30, caixa.y + 150);
    await pagina.mouse.down();
    for(const [x, y] of [[80, 90], [130, 160], [190, 70], [250, 150], [320, 100]]) await pagina.mouse.move(caixa.x + x, caixa.y + y, { steps: 4 });
    await pagina.mouse.up();
    await pagina.click("#btnSalvarAssinatura");
    await esperar(pagina, () => document.getElementById("painelAssinatura").hidden);
    const doCanhoto = await pagina.evaluate(() => ({ linhas: window.__carimbos.at(-1) || [], subiu: window.__enviados.at(-1)?.caminho || "" }));
    confere("o canhoto assinado na tela (a NF em foto: o feito pelo site) sai com os dois locais", /^1\/canhoto-tela-/.test(doCanhoto.subiu) && doCanhoto.linhas.length === 2 &&
        doCanhoto.linhas[0].endsWith(` · ${EXATO}`) && doCanhoto.linhas[1] === `Local aproximado: ${ENDERECO}`, doCanhoto);
}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(falsos) });
