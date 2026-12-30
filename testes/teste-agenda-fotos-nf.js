// NF de remessa e assinatura na tela. Na agenda: o 📄 Pôr a NF de remessa da janela do 📷 (PDF sobe
// como está, com o número, sugerido pelo nome do arquivo ou pelo agendamento), o quadro do PDF (baixa,
// sem o 📋 Copiar), o title do 📷 com fotos e NF e o aviso sem o SQL da NF. Na Minhas entregas (motorista.html, aberta na mesma sessão): o carimbo das fotos (dia,
// hora e local; foto antiga da galeria diz quando foi tirada e de onde foi enviada; a data do EXIF),
// a NF no cartão, o 📝 e o ✍️ só nos tipos com NF de remessa, o ✍️ só com a NF anexada (somem depois de assinado na tela e
// voltam se apagar o canhoto), o ✍️ Assinar na tela (o painel, o número da NF sempre no canhoto, as conferências,
// o canhoto que sobe, o teclado do celular: Enter passa de campo, o quadro fecha o teclado, o Salvar
// fica à vista na tela pequena) e a assinatura guardada sem internet, que sobe quando a internet volta. Banco simulado: nada aqui toca o Supabase de produção.
const fs = require("fs");
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n");

// um JPEG só com o EXIF (DateTimeOriginal 2026:12:24 10:05:00), como a câmera grava
const tiff = Buffer.alloc(64);
tiff.write("II", 0); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
tiff.writeUInt16LE(1, 8); tiff.writeUInt16LE(0x8769, 10); tiff.writeUInt16LE(4, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt32LE(26, 18);
tiff.writeUInt16LE(1, 26); tiff.writeUInt16LE(0x9003, 28); tiff.writeUInt16LE(2, 30); tiff.writeUInt32LE(20, 32); tiff.writeUInt32LE(44, 36);
tiff.write("2026:12:24 10:05:00\0", 44, "latin1");
const JPEG_EXIF = [...Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x48]), Buffer.from("Exif\0\0", "latin1"), tiff, Buffer.from([0xFF, 0xD9])])];

const linhas = [
    { id: 1, tipo: "Entrega", status: "Confirmado", data: dia(0), horario: "08:00", plataforma: "WAE18R001", cliente: "Construtora Alfa",
        proposta: "700201", periodo: "28 dias", transportadora: "Trans A", destino_endereco: "Rua X, 10, Brusque/SC", frete: 350, frete_conta: "nossa", nf_remessa: "4600" }
];

const fotos = [
    { id: 11, agendamento_id: 1, tipo: "maquina", caminho: "1/maquina-1.jpg", usuario: "u2", email: "joao@motoristas.com", criado_em: `${dia(0)}T14:32:00Z` },
    { id: 21, agendamento_id: 1, tipo: "nf", caminho: "1/nf-1.pdf", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:00:00Z`, numero: "4530" }
];

// a NF da entrega 3 na Minhas entregas: a foto da nota, sem o número (o motorista escreve). Só lá: o
// banco de mentira devolve todas as fotos, e na agenda ela cairia na janela da 1
const NF_DA_3 = { id: 31, agendamento_id: 3, tipo: "nf", caminho: "3/nf-3.jpg", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:10:00Z` };

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
            destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC", nf_remessa: "4521" },
        { id: 2, data: dia(0), horario: "10:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE12C002", cliente: "Obra Beta" },
        { id: 3, data: dia(0), horario: "07:30", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", destino_nome: "Obra Delta" },
        // sem NF anexada: sem o ✍️
        { id: 4, data: dia(0), horario: "11:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16020", cliente: "Epsilon", destino_nome: "Obra Epsilon", nf_remessa: "4700" }
    ]
};

const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("agenda.html", { agendamentos: linhas, fotos_entregas: fotos, "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, contexto, confere, linhaDe, ultimoGravado }) => {

    // ---------- agenda: a NF na janela do 📷 ----------
    const botao = linhaDe("WAE18R001").locator(".btn-fotos");
    await esperar(pagina, () => !!document.querySelector(".btn-fotos[data-fotos]"));
    confere("o title do 📷 separa fotos e NF", (await botao.getAttribute("title")).includes("1 foto e a NF"), await botao.getAttribute("title"));
    await botao.click();
    await pagina.waitForSelector("#modalFotos.aberto");
    confere("janela: 📷 Fotos e NF da entrega", (await pagina.innerText("#modalFotos h3")).includes("Fotos e NF"));
    confere("o 📄 Pôr a NF de remessa aceita PDF e foto, uma de cada vez", await pagina.evaluate(() => {
        const campo = document.querySelector('#modalFotos input[data-tipo="nf"]');
        return campo.accept === "application/pdf,image/*" && !campo.multiple;
    }));
    await esperar(pagina, () => !!document.querySelector('#galeriaFotosAgenda .grupo-fotos[data-tipo="nf"]'));
    const blocos = await pagina.$$eval("#galeriaFotosAgenda .secao-fotos:not([hidden])", s => s.map(x => `${x.dataset.tipo}:${x.querySelector(".conta-secao-fotos").textContent}`));
    confere("a NF tem o bloco dela, o primeiro, com o botão de pôr e quantas tem", JSON.stringify(blocos) === JSON.stringify(["nf:1", "canhoto:", "maquina:1"]) &&
        (await pagina.locator('#galeriaFotosAgenda .secao-fotos[data-tipo="nf"] input[data-tipo="nf"]').count()) === 1, blocos);
    confere("o PDF: quadro que baixa (sem miniatura), sem o 📋 Copiar, com o ⬇️", await pagina.evaluate(() => {
        const cartao = document.querySelector('#galeriaFotosAgenda .grupo-fotos[data-tipo="nf"] .foto-entrega');
        const link = cartao.querySelector(".abrir-foto");
        return link.classList.contains("arquivo-pdf") && link.download === "nf-1-21.pdf" && !cartao.querySelector("img") &&
            link.innerText.includes("Abrir a NF nº 4530") && cartao.querySelector(".legenda-foto").innerText.startsWith("Nº 4530 · fulana") &&
            !cartao.querySelector(".btn-copiar-foto") && !!cartao.querySelector(".btn-baixar-foto");
    }));

    // o número sugerido: pelo nome do arquivo (chave de acesso ou "NF 4521"), senão o do agendamento
    const sugeridos = await pagina.evaluate(() => {
        const item = agendamentos.find(a => a.id === 1);
        return [
            numeroNfSugerido(item, "NFe42261212345678000190550010000045211000045210.pdf"),
            numeroNfSugerido(item, "4226 1212 3456 7800 0190 5500 1000 0045 2110 0004 5210.pdf"),
            numeroNfSugerido(item, "NF 000004522.pdf"),
            numeroNfSugerido(item, "scan.pdf"),
            numeroNfSugerido({ ...item, nfRemessa: "4530" }, "scan.pdf")
        ];
    });
    confere("número sugerido: chave de acesso, NF no nome, o do agendamento (se nenhuma anexada já tem ele)",
        JSON.stringify(sugeridos) === JSON.stringify(["4521", "4521", "4522", "4600", ""]), sugeridos);

    await pagina.setInputFiles('#modalFotos input[data-tipo="nf"]', { name: "nf-4521.pdf", mimeType: "application/pdf", buffer: PDF });
    await pagina.waitForSelector("#nfEscolhida:not([hidden])");
    await pagina.locator("#modalFotos .modal-fotos").screenshot({ path: captura("agenda-fotos-nf.png") });
    confere("escolher a NF não sobe ainda: pede o número, já sugerido pelo nome", (await pagina.inputValue("#numeroNfEscolhida")) === "4521" &&
        (await pagina.innerText("#nomeNfEscolhida")).includes("nf-4521.pdf") && (await pagina.evaluate(() => window.__enviados.length)) === 0);
    await pagina.fill("#numeroNfEscolhida", "");
    await pagina.click('[data-clique="enviarNfAgenda"]');
    confere("sem o número não sobe", (await pagina.innerText("#toast")).includes("número da NF") && (await pagina.evaluate(() => window.__enviados.length)) === 0 &&
        await pagina.isVisible("#nfEscolhida"), await pagina.innerText("#toast"));
    await pagina.fill("#numeroNfEscolhida", " 4521 ");
    await pagina.press("#numeroNfEscolhida", "Enter");
    await esperar(pagina, () => window.__enviados.length === 1 && !document.getElementById("envioFotos").innerText);
    const enviado = await pagina.evaluate(() => window.__enviados[0]);
    confere("Enter envia; o PDF sobe como está (.pdf, application/pdf, mesmo tamanho)", /^1\/nf-\d+-[a-z0-9]+\.pdf$/.test(enviado.caminho) && enviado.tipo === "application/pdf" && enviado.tamanho === PDF.length, enviado);
    const gravado = await ultimoGravado("fotos_entregas");
    confere("vira a linha do tipo nf, com o número", gravado.dados.tipo === "nf" && gravado.dados.caminho === enviado.caminho && gravado.dados.numero === "4521", gravado);
    confere("avisa NF enviada e o pedido do número some", (await pagina.innerText("#toast")).includes("NF enviada") && !(await pagina.isVisible("#nfEscolhida")), await pagina.innerText("#toast"));
    confere("aparece no bloco da NF, com o número", (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="nf"] .foto-entrega').count()) === 2 &&
        (await pagina.innerText('#galeriaFotosAgenda .grupo-fotos[data-tipo="nf"]')).includes("Abrir a NF nº 4521"));
    await pagina.click('#modalFotos [data-clique="fecharFotosAgenda"]');
    confere("o title do 📷 conta as NFs", (await botao.getAttribute("title")).includes("1 foto e 2 NFs"), await botao.getAttribute("title"));

    const semSqlNf = await pagina.evaluate(() => {
        const mime = { error: "invalid_mime_type", message: "mime type application/pdf is not supported" };
        const regra = { code: "23514", message: 'new row for relation "fotos_entregas" violates check constraint "fotos_entregas_tipo_check"' };
        const coluna = { code: "PGRST204", message: "Could not find the 'numero' column of 'fotos_entregas' in the schema cache" };
        return [faltaSqlNf(mime), faltaSqlNf(regra), faltaSqlNf(coluna), faltaSqlFotos(mime), faltaSqlFotos(regra), faltaSqlFotos(coluna), mensagemErroFoto(mime)];
    });
    confere("sem o SQL da NF (PDF, tipo nf ou a coluna do número): reconhece, sem confundir com a falta do SQL das fotos",
        JSON.stringify(semSqlNf.slice(0, 6)) === "[true,true,true,false,false,false]" && semSqlNf[6].includes("SQL da NF"), semSqlNf);
    const grande = await pagina.evaluate(() => enviarFotoEntrega(1, "nf", new File([new Uint8Array(6 * 1024 * 1024)], "x.pdf", { type: "application/pdf" })).then(() => "foi", e => e.message));
    confere("PDF de mais de 5 MB não sobe", grande.includes("5 MB"), grande);

    // ---------- Minhas entregas ----------
    const motorista = await contexto.newPage();
    const erros = [];
    motorista.on("pageerror", e => erros.push(e.message));
    motorista.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Falha ao/.test(m.text())) erros.push(m.text()); });
    // o GPS do celular (http não tem: o site publicado é https)
    await motorista.addInitScript(() => {
        Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
            watchPosition: (ok) => { setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10); return 1; },
            clearWatch(){}
        } });
    });
    await motorista.setViewportSize({ width: 420, height: 900 });
    await motorista.goto("http://agenda.test/motorista.html");
    await motorista.waitForSelector(".entrega-motorista");
    await esperar(motorista, () => !!document.querySelector('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="nf"]'));
    await motorista.evaluate((nf) => {
        const ler = window.lerFotosEntregas;
        window.lerFotosEntregas = async (...argumentos) => [...await ler(...argumentos), nf];
        return atualizarFotosMotorista(dadosMotorista.entregas);
    }, NF_DA_3);
    await esperar(motorista, () => !!document.querySelector('.fotos-motorista[data-agendamento="3"] .grupo-fotos[data-tipo="nf"]'));

    // o carimbo
    const carimbos = await motorista.evaluate(() => {
        const agora = new Date(2026, 11, 24, 14, 32);
        const local = { latitude: -26.91234, longitude: -48.66123, precisao: 12.4 };
        return [
            linhasCarimbo(agora, null, local),
            linhasCarimbo(agora, new Date(2026, 11, 24, 14, 27), local),
            linhasCarimbo(agora, new Date(2026, 11, 24, 10, 5), local),
            linhasCarimbo(agora, null, { erro: "sem permissão de localização" }),
            linhasCarimbo(agora, null, local, "Carregando na W Rental")
        ];
    });
    confere("carimbo da foto na hora: dia, hora e local exato, numa linha (sem o endereço achado, sem o aproximado)", JSON.stringify(carimbos[0]) === JSON.stringify(["24/12/2026 14:32 · Local exato: -26.91234, -48.66123 (± 12 m)"]), carimbos[0]);
    confere("tirada há 5 min ainda é na hora (vale a hora da foto)", JSON.stringify(carimbos[1]) === JSON.stringify(["24/12/2026 14:27 · Local exato: -26.91234, -48.66123 (± 12 m)"]), carimbos[1]);
    confere("foto antiga da galeria: quando foi tirada e, à parte, quando e de onde foi enviada",
        JSON.stringify(carimbos[2]) === JSON.stringify(["Foto de 24/12/2026 10:05", "Enviada em 24/12/2026 14:32 · Local exato do envio: -26.91234, -48.66123 (± 12 m)"]), carimbos[2]);
    confere("sem GPS: o carimbo diz o motivo", carimbos[3][0].endsWith("Local: sem permissão de localização"), carimbos[3]);
    confere("a foto da máquina: o momento na 1ª linha do carimbo",
        JSON.stringify(carimbos[4]) === JSON.stringify(["Carregando na W Rental", "24/12/2026 14:32 · Local exato: -26.91234, -48.66123 (± 12 m)"]), carimbos[4]);
    const exif = await motorista.evaluate(async (bytes) => {
        const data = await dataTiradaFoto(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }));
        const png = await dataTiradaFoto(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
        return [data && [data.getFullYear(), data.getMonth() + 1, data.getDate(), data.getHours(), data.getMinutes()], png];
    }, JPEG_EXIF);
    confere("lê a data que a câmera gravou (EXIF); PNG não tem", JSON.stringify(exif) === JSON.stringify([[2026, 12, 24, 10, 5], null]), exif);
    const pixels = await motorista.evaluate(async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 800; canvas.height = 600;
        const contexto = canvas.getContext("2d");
        contexto.fillStyle = "#fff"; contexto.fillRect(0, 0, 800, 600);
        const original = await new Promise(ok => canvas.toBlob(ok, "image/png"));
        const reduzida = await reduzirFoto(original, await carimboDaFoto(original, { latitude: -26.9, longitude: -48.6, precisao: 5 }));
        const imagem = await createImageBitmap(reduzida);
        contexto.drawImage(imagem, 0, 0);
        return [contexto.getImageData(400, 10, 1, 1).data[0], contexto.getImageData(780, 595, 1, 1).data[0]];
    });
    confere("o carimbo fica gravado embaixo da foto (faixa escura; o resto como estava)", pixels[0] > 240 && pixels[1] < 140, pixels);

    // os botões são do serviço aberto (motorista-servico.js)
    await motorista.evaluate(() => abrirServicoMotorista(3));
    const [escolha] = await Promise.all([motorista.waitForEvent("filechooser"), motorista.click('.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="carga"]')]);
    await escolha.setFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
    await esperar(motorista, () => window.__enviados.length === 1 && !document.querySelector(".envio-fotos"));
    confere("a foto do motorista sobe (com o GPS: o aviso não fala do local)", (await motorista.innerText("#toast")) === "Foto enviada", await motorista.innerText("#toast"));

    // a NF e o ✍️ no Passo a passo: "nome: botões" (✓ feito, ⏳ esperando a internet)
    const botoesDo = (id) => motorista.$$eval(`.entrega-motorista[data-id="${id}"] .fotos-motorista .passo-servico`, l => l.map(p => {
        const marca = p.classList.contains("feito") ? "✓ " : p.classList.contains("esperando") ? "⏳ " : "";
        const botoes = [...p.querySelectorAll(".btn-foto-motorista")].map(b => b.textContent.trim());
        return marca + p.querySelector(".nome-passo").textContent + (botoes.length ? `: ${botoes.join(" · ")}` : "");
    }));
    const botoes = { 1: await botoesDo(1), 2: await botoesDo(2), 3: await botoesDo(3), 4: await botoesDo(4) };
    const daEntrega = ["Carregando na W Rental: 📷 Tirar foto", "Descarregando no cliente: 📷 Tirar foto"];
    const comCanhoto = [...daEntrega, "Canhoto assinado: 📝 Foto do canhoto · ✍️ Assinar na tela"];
    // (a 3 já tem a foto de carregar: o ✓)
    const daEntrega3 = ["✓ Carregando na W Rental: 📷 Mais uma foto", "Descarregando no cliente: 📷 Tirar foto"];
    confere("📝 Canhoto assinado e ✍️ Assinar na tela só nos tipos com NF de remessa (a coleta, só os 📷), o ✍️ só com a NF anexada (a 4 não tem: só o 📝); a NF o motorista não põe",
        JSON.stringify(botoes) === JSON.stringify({ 1: comCanhoto, 2: ["Carregando no cliente: 📷 Tirar foto", "Descarregando na W Rental: 📷 Tirar foto"],
            3: [...daEntrega3, "Canhoto assinado: 📝 Foto do canhoto · ✍️ Assinar na tela"], 4: [...daEntrega, "Canhoto assinado: 📝 Foto do canhoto"] }), botoes);
    const nfNoPasso = await motorista.$$eval('.fotos-motorista[data-agendamento="1"] .passo-canhoto .titulo-grupo-fotos', l => l.map(t => t.textContent));
    confere("a NF fica no passo do canhoto, em cima dos botões (o cliente confere antes de assinar)", JSON.stringify(nfNoPasso) === JSON.stringify(["📄 NF de remessa (1)"]), nfNoPasso);
    confere("a NF que o escritório pôs aparece no cartão (PDF, sem 🗑️)", (await motorista.locator('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="nf"] .arquivo-pdf').count()) === 1 &&
        (await motorista.locator('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="nf"] .btn-apagar-foto').count()) === 0);

    // ---------- a assinatura ----------
    await motorista.evaluate(() => abrirServicoMotorista(1));
    await motorista.click('.entrega-motorista[data-id="1"] .foto-assinar');
    await motorista.waitForSelector("#painelAssinatura:not([hidden])");
    const texto = await motorista.innerText("#textoAssinatura");
    confere("o painel: o recebimento com o nº da NF anexada (não o do agendamento), a máquina, o cliente e o local",
        texto.includes("Recebi os equipamentos abaixo, da NF de remessa nº 4530.") && texto.includes("Equipamento: WAE18R001") && texto.includes("Cliente: Construtora Alfa") && texto.includes("Local: Obra Alfa · Rua X, 10, Brusque/SC"), texto);
    confere("o 📄 Abrir a NF nº 4530, para o cliente conferir; o número não é pedido", (await motorista.innerText("#nfAssinatura")).includes("📄 Abrir a NF nº 4530") && !(await motorista.isVisible("#campoNumeroNf")));
    const numeros = await motorista.evaluate(() => [
        numerosNfDaEntrega({ id: 1, nf_remessa: "4521" }), numerosNfDaEntrega({ id: 3, nf_remessa: "4521" }), numerosNfDaEntrega({ id: 3 }),
        textoRecebimento(["4530", "4531", "4532"])
    ]);
    confere("o número: o das NFs anexadas, senão o do agendamento, senão nenhum (o motorista escreve); várias NFs",
        JSON.stringify(numeros) === JSON.stringify([["4530"], ["4521"], [], "Recebi os equipamentos abaixo, das NFs de remessa nº 4530, 4531 e 4532."]), numeros);

    // o teclado do celular: o Enter passa de campo; no último, fecha o teclado
    await motorista.focus("#nomeAssinatura");
    await motorista.keyboard.press("Enter");
    const depoisDoNome = await motorista.evaluate(() => document.activeElement.id);
    await motorista.keyboard.press("Enter");
    confere("Enter no nome vai para o CPF; no CPF, fecha o teclado", depoisDoNome === "cpfAssinatura" &&
        !(await motorista.evaluate(() => document.activeElement.matches("input"))), depoisDoNome);
    await motorista.click("#btnSalvarAssinatura");
    confere("sem o nome: avisa", (await motorista.innerText("#avisoAssinatura")).includes("nome de quem recebeu"), await motorista.innerText("#avisoAssinatura"));
    await motorista.fill("#nomeAssinatura", "Fulano de Tal");
    await motorista.click("#btnSalvarAssinatura");
    confere("sem a assinatura: avisa", (await motorista.innerText("#avisoAssinatura")).includes("Falta a assinatura"), await motorista.innerText("#avisoAssinatura"));

    const assinar = async () => {
        // rola até o quadro, como quem assina (com a NF no painel, ele fica embaixo dela)
        await motorista.locator("#quadroAssinatura").scrollIntoViewIfNeeded();
        const caixa = await motorista.locator("#quadroAssinatura").boundingBox();
        await motorista.mouse.move(caixa.x + 30, caixa.y + 150);
        await motorista.mouse.down();
        for(const [x, y] of [[80, 90], [130, 160], [190, 70], [250, 150], [320, 100]]) await motorista.mouse.move(caixa.x + x, caixa.y + y, { steps: 4 });
        await motorista.mouse.up();
    };
    await motorista.focus("#nomeAssinatura");
    await assinar();
    confere("o dedo desenha no quadro (a dica e o aviso somem)", await motorista.evaluate(() => tracosAssinatura === 1 &&
        document.getElementById("painelAssinatura").classList.contains("assinado") && !document.getElementById("avisoAssinatura").innerText));
    confere("encostar no quadro fecha o teclado (o campo perde o foco)", !(await motorista.evaluate(() => document.activeElement.matches("input"))));
    await motorista.fill("#cpfAssinatura", "123.456.789-09");
    await motorista.screenshot({ path: captura("motorista-assinatura.png") });

    // o canhoto que sobe (a imagem vai para capturas/, para ver)
    const canhoto = await motorista.evaluate(() => {
        const canvas = canvasCanhotoDigital(entregaAssinatura, numerosDoCanhoto(), { nome: "Fulano de Tal", cpf: "123.456.789-09", assinatura: assinaturaRecortada });
        desenharCarimbo(canvas, linhasCarimbo(new Date(), null, { latitude: -26.91234, longitude: -48.66123, precisao: 12 }));
        return { largura: canvas.width, altura: canvas.height, padrao: configuracao("LARGURA_CANHOTO"), png: canvas.toDataURL("image/png") };
    });
    fs.writeFileSync(captura("motorista-canhoto-assinado.png"), Buffer.from(canhoto.png.split(",")[1], "base64"));
    confere("o canhoto feito pelo site (a NF de mentira daqui não abre): na largura do canhoto, com espaço para texto, assinatura e carimbo",
        canhoto.largura === canhoto.padrao && canhoto.altura > 600 && canhoto.altura < 1300, [canhoto.largura, canhoto.altura]);

    await motorista.click("#btnSalvarAssinatura");
    await esperar(motorista, () => document.getElementById("painelAssinatura").hidden);
    const subiu = await motorista.evaluate(() => ({ arquivo: window.__enviados.at(-1), linha: window.__gravados.filter(g => g.tabela === "fotos_entregas").at(-1) }));
    confere("salvar: o canhoto sobe como JPEG, no 📝 Canhoto assinado da entrega, com \"tela\" no nome", /^1\/canhoto-tela-/.test(subiu.arquivo.caminho) && subiu.arquivo.tipo === "image/jpeg" &&
        subiu.linha.dados.tipo === "canhoto" && subiu.linha.dados.agendamento_id === 1, subiu);
    confere("fecha e avisa", (await motorista.innerText("#toast")).includes("Assinatura salva"), await motorista.innerText("#toast"));
    confere("aparece no cartão", (await motorista.locator('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="canhoto"] .foto-entrega').count()) === 1);
    const naTela = (id) => motorista.evaluate((id) => document.querySelector(`.fotos-motorista[data-agendamento="${id}"] .canhoto-na-tela`)?.textContent || "", id);
    const avisoNaTela = "✅ Canhoto assinado na tela. Para assinar de novo, apague o canhoto (🗑️) embaixo.";
    const assinada = { botoes: await botoesDo(1), aviso: await naTela(1) };
    confere("assinado na tela: o 📝 Canhoto assinado e o ✍️ somem e o cartão diz como assinar de novo",
        JSON.stringify(assinada) === JSON.stringify({ botoes: [...daEntrega, "✓ Canhoto assinado"], aviso: avisoNaTela }), assinada);
    motorista.once("dialog", d => d.accept());
    await motorista.locator('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="canhoto"] .btn-apagar-foto').click();
    await esperar(motorista, () => !!document.querySelector('.entrega-motorista[data-id="1"] .foto-assinar'));
    const apagada = { botoes: await botoesDo(1), aviso: await naTela(1) };
    confere("apagou o canhoto: o 📝 e o ✍️ voltam e o aviso sai", JSON.stringify(apagada) === JSON.stringify({ botoes: comCanhoto, aviso: "" }), apagada);

    await motorista.evaluate(() => abrirServicoMotorista(3));
    await motorista.click('.entrega-motorista[data-id="3"] .foto-assinar');
    confere("abre limpo (nome, CPF e quadro)", await motorista.evaluate(() => !document.getElementById("nomeAssinatura").value && !document.getElementById("cpfAssinatura").value && tracosAssinatura === 0));
    confere("sem número no sistema (nem na NF anexada nem no agendamento): pede o da nota", await motorista.isVisible("#campoNumeroNf") && (await motorista.innerText("#textoAssinatura")).includes("da NF de remessa nº ___.") &&
        (await motorista.innerText("#nfAssinatura")).includes("📄 Abrir a NF de remessa"), await motorista.innerText("#nfAssinatura"));
    await motorista.fill("#nomeAssinatura", "Ciclano");
    await assinar();
    await motorista.click("#btnSalvarAssinatura");
    confere("sem o número não salva (o canhoto tem que ter o número)", (await motorista.innerText("#avisoAssinatura")).includes("número da NF de remessa") &&
        (await motorista.evaluate(() => document.activeElement.id)) === "numeroNfAssinatura", await motorista.innerText("#avisoAssinatura"));
    await motorista.type("#numeroNfAssinatura", "7777");
    confere("o número escrito aparece no texto e o aviso some", (await motorista.innerText("#textoAssinatura")).includes("da NF de remessa nº 7777.") &&
        !(await motorista.innerText("#avisoAssinatura")));
    await motorista.keyboard.press("Enter");
    confere("Enter no número vai para o nome", (await motorista.evaluate(() => document.activeElement.id)) === "nomeAssinatura");

    // tela pequena (teclado aberto): o painel cabe nela, o Salvar e o × ficam à vista, o meio rola
    await motorista.setViewportSize({ width: 420, height: 430 });
    await motorista.evaluate(() => ajustarPainelAoTeclado());
    const tela = await motorista.evaluate(() => {
        const caixa = (id) => document.getElementById(id).getBoundingClientRect();
        const meio = document.querySelector(".assinatura-caixa");
        return { altura: document.getElementById("painelAssinatura").getBoundingClientRect().height, salvar: caixa("btnSalvarAssinatura").bottom,
            fechar: caixa("tituloAssinatura").top, rola: meio.scrollHeight > meio.clientHeight, assinatura: tracosAssinatura };
    });
    confere("tela pequena: o Salvar e o × à vista, o meio rola, a assinatura continua", tela.altura === 430 && tela.salvar <= 430 && tela.fechar >= 0 && tela.rola && tela.assinatura === 1, tela);
    await motorista.screenshot({ path: captura("motorista-assinatura-teclado.png") });
    await motorista.setViewportSize({ width: 420, height: 900 });
    await motorista.evaluate(() => ajustarPainelAoTeclado());
    await motorista.keyboard.press("Escape");
    confere("Esc fecha", await motorista.evaluate(() => document.getElementById("painelAssinatura").hidden));

    // ---------- sem internet: fica guardada e sobe depois ----------
    await motorista.evaluate(() => {
        window.__storageDeVerdade = supabaseClient.storage.from;
        supabaseClient.storage.from = () => ({ upload: async () => ({ data: null, error: { message: "Failed to fetch" } }), remove: async () => ({ error: null }) });
    });
    const enviadosAntes = await motorista.evaluate(() => window.__enviados.length);
    await motorista.click('.entrega-motorista[data-id="3"] .foto-assinar');
    await motorista.fill("#numeroNfAssinatura", "7777");
    await motorista.fill("#nomeAssinatura", "Ciclano");
    await assinar();
    await motorista.click("#btnSalvarAssinatura");
    await esperar(motorista, () => document.getElementById("painelAssinatura").hidden);
    confere("sem internet: fecha e avisa que ficou guardada", (await motorista.innerText("#toast")).includes("ficou guardada no celular"), await motorista.innerText("#toast"));
    const guardadas = await motorista.evaluate(() => JSON.parse(localStorage.getItem("motoristaAssinaturasPendentes") || "[]").map(p => [p.agendamento, p.imagem.slice(0, 23)]));
    confere("a imagem pronta fica no celular", JSON.stringify(guardadas) === JSON.stringify([[3, "data:image/jpeg;base64,"]]), guardadas);
    confere("o cartão mostra a guardada, com o Enviar agora e o ⬇️ Baixar", (await motorista.innerText('.fotos-motorista[data-agendamento="3"] .pendentes-assinatura')).includes("esperando internet") &&
        (await motorista.locator('.fotos-motorista[data-agendamento="3"] .pendentes-assinatura button').count()) === 2);
    const guardada = { botoes: await botoesDo(3), aviso: await naTela(3) };
    confere("guardada no celular: o 📝 e o ✍️ somem (o aviso de esperando internet já diz por quê)",
        JSON.stringify(guardada) === JSON.stringify({ botoes: [...daEntrega3, "⏳ Canhoto assinado"], aviso: "" }), guardada);
    const esperandoNaBarra = await motorista.evaluate(() => ({
        barra: document.querySelector('.cartao-servico[data-id="3"] .rodape-servico').innerText.split("\n")[0],
        passo: document.querySelector('.fotos-motorista[data-agendamento="3"] .passo-canhoto .estado-passo')?.textContent
    }));
    confere("guardada: o passo do canhoto espera a internet e a barra pede o passo que falta (o descarregar)",
        JSON.stringify(esperandoNaBarra) === JSON.stringify({ barra: "📷 Foto descarregando no cliente", passo: "⏳ guardado no celular" }), esperandoNaBarra);
    await esperar(motorista, () => [...document.querySelectorAll(".fotos-motorista .miniatura-foto")].every(img => img.complete && img.naturalWidth > 0));
    await motorista.screenshot({ path: captura("motorista-fotos-nf.png"), fullPage: true });

    await motorista.evaluate(() => { supabaseClient.storage.from = window.__storageDeVerdade; window.dispatchEvent(new Event("online")); });
    await esperar(motorista, () => !localStorage.getItem("motoristaAssinaturasPendentes"));
    const depois = await motorista.evaluate(() => window.__enviados.slice(-1)[0]);
    confere("a internet voltou: sobe sozinha e sai do celular", (await motorista.evaluate(() => window.__enviados.length)) === enviadosAntes + 1 && /^3\/canhoto-tela-/.test(depois.caminho) &&
        !(await motorista.evaluate(() => localStorage.getItem("motoristaAssinaturasPendentes"))), depois);
    confere("o aviso some do cartão e o canhoto aparece", (await motorista.locator('.fotos-motorista[data-agendamento="3"] .pendentes-assinatura').count()) === 0 &&
        (await motorista.locator('.fotos-motorista[data-agendamento="3"] .grupo-fotos[data-tipo="canhoto"] .foto-entrega').count()) === 1);
    confere("avisa", (await motorista.innerText("#toast")).includes("assinatura guardada foi enviada"), await motorista.innerText("#toast"));
    const subida = { botoes: await botoesDo(3), aviso: await naTela(3) };
    confere("subiu: continua sem o 📝 e o ✍️, agora com o ✅ assinado na tela",
        JSON.stringify(subida) === JSON.stringify({ botoes: [...daEntrega3, "✓ Canhoto assinado"], aviso: avisoNaTela }), subida);

    confere("Minhas entregas sem erros", erros.length === 0, erros);
    await motorista.close();
});
