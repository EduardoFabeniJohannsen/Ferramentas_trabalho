// ✍️ Assinar na tela com a NF (motorista.html): a NF em PDF aparece no painel e a assinatura sai
// carimbada no canhoto dela. Uma NF de mentira no formato do DANFE (o canhoto em cima: DATA DE
// RECEBIMENTO e IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR), feita aqui: os quadros achados pelo texto
// e pelas linhas, os quadros em amarelo antes de assinar, a prévia com a assinatura em azul, a data,
// o nome e o CPF, a máscara e a conferência do CPF, a imagem que sobe (a página da NF com o carimbo
// embaixo, sem cobrir nada) e, sem a NF (não abriu, foto, PDF sem o canhoto), o canhoto feito pelo
// site. A localização: o GPS liga quando o painel abre e o painel diz se está pronta; sem permissão
// ou sem resposta, o Salvar não espera mais que ESPERA_GPS_MS, com a contagem dos segundos na tela
// (e o envio das fotos também). Banco simulado: nada aqui toca o Supabase de produção (e os dados
// da NF são de mentira).
const fs = require("fs");
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

// ---------- a NF de mentira (A4, 595 x 842 pontos; y de baixo para cima) ----------
function pdfDanfe(){
    const texto = (x, y, tamanho, conteudo) => `BT /F1 ${tamanho} Tf ${x} ${y} Td (${conteudo}) Tj ET`;
    const conteudo = [
        "1 w",
        // o canhoto: a linha de cima (RECEBEMOS), embaixo a data e a assinatura; à direita, o número
        "20 762 555 60 re S", "20 792 m 475 792 l S", "475 762 m 475 822 l S", "130 762 m 130 792 l S",
        texto(24, 812, 6, "RECEBEMOS DE EMPRESA DE TESTE LTDA OS PRODUTOS CONSTANTES DA NOTA FISCAL INDICADA AO LADO"),
        texto(24, 785, 5, "DATA DE RECEBIMENTO"),
        texto(134, 785, 5, "IDENTIFICA\\307\\303O E ASSINATURA DO RECEBEDOR"),
        texto(507, 806, 10, "NF-e"), texto(484, 792, 9, "N\\272 000.004.530"), texto(500, 778, 9, "S\\311RIE 1"),
        // o corte (tracejado) e o começo do DANFE
        "[4 3] 0 d 20 752 m 575 752 l S [] 0 d",
        "20 560 555 180 re S",
        texto(30, 720, 12, "EMPRESA DE TESTE LTDA"), texto(30, 704, 8, "RUA DE TESTE, 100 - CIDADE TESTE/SC"),
        texto(300, 720, 16, "DANFE"), texto(300, 704, 7, "DOCUMENTO AUXILIAR DA NOTA FISCAL ELETR\\324NICA"),
        texto(30, 640, 7, "NATUREZA DA OPERA\\307\\303O"), texto(30, 628, 9, "REMESSA DE BEM POR CONTA DE LOCA\\307\\303O"),
        texto(30, 590, 7, "DESTINAT\\301RIO"), texto(30, 578, 9, "CONSTRUTORA ALFA LTDA")
    ].join("\n");
    const objetos = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        `<< /Length ${Buffer.byteLength(conteudo, "latin1")} >>\nstream\n${conteudo}\nendstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    ];
    let pdf = "%PDF-1.4\n";
    const posicoes = objetos.map((objeto, i) => {
        const posicao = Buffer.byteLength(pdf, "latin1");
        pdf += `${i + 1} 0 obj\n${objeto}\nendobj\n`;
        return posicao;
    });
    const xref = Buffer.byteLength(pdf, "latin1");
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` + posicoes.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("") +
        `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf, "latin1");
}

const fotos = [
    { id: 21, agendamento_id: 1, tipo: "nf", caminho: "1/nf-1.pdf", usuario: "u2", email: "fulana@exemplo.com.br", criado_em: `${dia(0)}T09:00:00Z`, numero: "4530" }
];

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa",
            destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC" },
        { id: 3, data: dia(0), horario: "07:30", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", destino_nome: "Obra Delta", nf_remessa: "4600" }
    ]
};

// o GPS de mentira: window.__gpsModo "ok" (responde em 10 ms), "negado" (sem permissão) ou "mudo"
// (nunca responde); conta quantas vezes ligou (__vigias) e desligou (__paradas)
const gpsFalso = () => {
    window.__gpsModo = "ok";
    window.__vigias = 0;
    window.__paradas = 0;
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok, erro){
            window.__vigias++;
            if(window.__gpsModo === "ok") setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10);
            if(window.__gpsModo === "negado") setTimeout(() => erro({ code: 1 }), 10);
            return window.__vigias;
        },
        clearWatch(){ window.__paradas++; },
        getCurrentPosition(){}
    } });
};

const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { fotos_entregas: fotos, "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, confere, ultimoGravado }) => {

    // o storage devolve a NF de mentira para o PDF (o resto, a imagem de sempre); window.__nfFora: sem internet
    await pagina.evaluate((base64) => {
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        const deVerdade = supabaseClient.storage.from;
        supabaseClient.storage.from = (balde) => {
            const storage = deVerdade(balde);
            return { ...storage, download: async (caminho) => {
                if(!caminho.endsWith(".pdf")) return storage.download(caminho);
                if(window.__nfFora) return { data: null, error: { message: "Failed to fetch" } };
                return { data: new Blob([bytes], { type: "application/pdf" }), error: null };
            } };
        };
        // o cartão já tinha baixado a NF (a imagem de sempre) ao aparecer
        arquivosFotos.clear();
    }, pdfDanfe().toString("base64"));
    await esperar(pagina, () => !!document.querySelector('.fotos-motorista[data-agendamento="1"] .grupo-fotos[data-tipo="nf"]'));
    // o ✍️ e os 📷 ficam no Passo a passo do serviço aberto (motorista-servico.js)
    const abrirServico = (id) => pagina.evaluate((id) => { if(servicoAbertoMotorista !== id) abrirServicoMotorista(id); }, id);
    const assinarNaTela = async (id) => {
        await abrirServico(id);
        await pagina.click(`.entrega-motorista[data-id="${id}"] .foto-assinar`);
    };

    // ---------- o painel abre: o GPS liga e a NF aparece ----------
    await assinarNaTela(1);
    await pagina.waitForSelector("#painelAssinatura:not([hidden])");
    confere("abrir o painel já liga o GPS (antes do Salvar)", await pagina.evaluate(() => window.__vigias) === 1);
    confere("o painel diz que a localização está pronta, com a precisão", await esperar(pagina, () => document.getElementById("localAssinatura").innerText === "📍 Localização pronta (± 12 m)"),
        await pagina.innerText("#localAssinatura"));
    confere("a NF aparece no painel (a 1ª página)", await esperar(pagina, () => !!document.querySelector("#previaNfAssinatura .previa-nf")));

    const escala = await pagina.evaluate(() => configuracao("LARGURA_CANHOTO") / 595);
    const nf = await pagina.evaluate(() => ({ largura: nfsProntasAssinatura[0]?.pagina.width, quadros: nfsProntasAssinatura[0]?.quadros, numero: nfsProntasAssinatura[0]?.numero }));
    confere("a página na largura do canhoto, com o número da NF", nf.largura === Math.round(595 * escala) && nf.numero === "4530", nf);
    // os quadros da NF (em pontos, y de baixo para cima): a data de 20 a 130 e a assinatura de 130 a 475,
    // os dois de 762 a 792 (embaixo dos títulos, que ficam em 785)
    const dentro = (q, esquerda, direita, larguraMinima) => !!q && q.x >= esquerda * escala && q.x + q.largura <= direita * escala && q.largura >= larguraMinima * escala &&
        q.y > (842 - 785) * escala && q.y + q.altura <= (842 - 762) * escala && q.altura >= 15 * escala;
    confere("acha o quadro da DATA DE RECEBIMENTO (pelo texto e pelas linhas da página)", dentro(nf.quadros?.data, 20, 130, 95), nf.quadros?.data);
    confere("acha o quadro da IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR, até a borda do número da NF", dentro(nf.quadros?.assinatura, 130, 475, 320), nf.quadros?.assinatura);
    // ao lado do título (que acaba perto de 250): da borda de cima (792) à de baixo (762)
    const aoLado = nf.quadros?.aoLado;
    confere("e o pedaço ao lado do título, da borda de cima à de baixo (onde a assinatura cabe maior)", !!aoLado && aoLado.x > 230 * escala && aoLado.x < 290 * escala &&
        aoLado.y >= (842 - 792) * escala && aoLado.y < (842 - 788) * escala && aoLado.y + aoLado.altura <= (842 - 762) * escala &&
        aoLado.x + aoLado.largura <= 475 * escala && aoLado.altura > nf.quadros.assinatura.altura * 1.2, aoLado);

    // a cor no meio de um quadro da prévia
    const corNoQuadro = (nome) => pagina.evaluate((qual) => {
        const q = nfsProntasAssinatura[0].quadros[qual];
        const ponto = document.querySelector("#previaNfAssinatura .previa-nf").getContext("2d").getImageData(Math.round(q.x + q.largura / 2), Math.round(q.y + q.altura / 2), 1, 1).data;
        return [...ponto.slice(0, 3)];
    }, nome);
    // quantos pontos de tinta azul (de caneta) num quadro da prévia
    const azulNoQuadro = (nome) => pagina.evaluate((qual) => {
        const q = nfsProntasAssinatura[0].quadros[qual];
        const { data } = document.querySelector("#previaNfAssinatura .previa-nf").getContext("2d").getImageData(Math.round(q.x), Math.round(q.y), Math.round(q.largura), Math.round(q.altura));
        let azuis = 0;
        for(let i = 0; i < data.length; i += 4) if(data[i + 2] > 100 && data[i + 2] > data[i] + 50) azuis++;
        return azuis;
    }, nome);
    const amarelo = ([r, g, b]) => r > 200 && g > 180 && b < 190;
    const [corData, corAssinatura] = [await corNoQuadro("data"), await corNoQuadro("assinatura")];
    confere("antes de assinar, os quadros do canhoto ficam em amarelo (é ali que vai a assinatura)", amarelo(corData) && amarelo(corAssinatura), [corData, corAssinatura]);
    await pagina.screenshot({ path: captura("motorista-nf-painel.png") });

    // ---------- o CPF ----------
    await pagina.fill("#nomeAssinatura", "Fulano de Tal");
    await pagina.type("#cpfAssinatura", "12345678900");
    confere("o CPF ganha os pontos e o traço enquanto digita", (await pagina.inputValue("#cpfAssinatura")) === "123.456.789-00", await pagina.inputValue("#cpfAssinatura"));
    const assinar = async () => {
        // rola até o quadro, como quem assina (no celular ele fica embaixo da NF)
        await pagina.locator("#quadroAssinatura").scrollIntoViewIfNeeded();
        const caixa = await pagina.locator("#quadroAssinatura").boundingBox();
        await pagina.mouse.move(caixa.x + 30, caixa.y + 150);
        await pagina.mouse.down();
        for(const [x, y] of [[80, 90], [130, 160], [190, 70], [250, 150], [320, 100]]) await pagina.mouse.move(caixa.x + x, caixa.y + y, { steps: 4 });
        await pagina.mouse.up();
    };
    await assinar();
    await pagina.click("#btnSalvarAssinatura");
    confere("CPF com os dígitos do fim errados: não salva e diz para conferir", (await pagina.innerText("#avisoAssinatura")).includes("CPF não confere") &&
        (await pagina.evaluate(() => document.activeElement.id)) === "cpfAssinatura", await pagina.innerText("#avisoAssinatura"));
    await pagina.fill("#cpfAssinatura", "");
    await pagina.type("#cpfAssinatura", "123.456.789-0999");
    confere("o que passa de 11 números não entra", (await pagina.inputValue("#cpfAssinatura")) === "123.456.789-09", await pagina.inputValue("#cpfAssinatura"));
    confere("cpfValido: o certo, os errados, todos iguais e o curto", await pagina.evaluate(() =>
        cpfValido("123.456.789-09") && !cpfValido("123.456.789-00") && !cpfValido("111.111.111-11") && !cpfValido("123.456")));

    // ---------- a prévia: a assinatura no canhoto ----------
    const [azulData, azulAssinatura] = [await azulNoQuadro("data"), await azulNoQuadro("assinatura")];
    confere("assinou: a data no quadro da data e a assinatura, o nome e o CPF no outro, em azul de caneta", azulData > 30 && azulAssinatura > 150, [azulData, azulAssinatura]);
    // onde cai a tinta azul no quadro da assinatura: quantos pontos, a altura e o topo de cada pedaço
    const azul = await pagina.evaluate(() => {
        const { assinatura: q, aoLado } = nfsProntasAssinatura[0].quadros;
        const previa = document.querySelector("#previaNfAssinatura .previa-nf");
        const regiao = (x1, x2, y1, y2) => {
            const largura = Math.round(x2 - x1);
            const { data } = previa.getContext("2d").getImageData(Math.round(x1), Math.round(y1), largura, Math.round(y2 - y1));
            let [quantos, topo, fundo] = [0, Infinity, -Infinity];
            for(let i = 0; i < data.length; i += 4){
                if(!(data[i + 2] > 100 && data[i + 2] > data[i] + 50)) continue;
                const y = Math.floor(i / 4 / largura);
                quantos++;
                topo = Math.min(topo, y);
                fundo = Math.max(fundo, y);
            }
            return { quantos, altura: quantos ? fundo - topo + 1 : 0, topo: Math.round(y1) + topo };
        };
        return {
            texto: regiao(q.x, aoLado.x, q.y, q.y + q.altura),
            sobreTitulo: regiao(q.x, aoLado.x, aoLado.y, q.y),
            assinatura: regiao(aoLado.x, q.x + q.largura, aoLado.y, aoLado.y + aoLado.altura),
            alturaDeBaixo: q.altura, topoDeBaixo: q.y
        };
    });
    confere("o nome (em cima) e o CPF (embaixo) à esquerda, embaixo do título, sem cobrir o título", azul.texto.quantos > 150 && azul.texto.altura > azul.alturaDeBaixo * 0.5 &&
        azul.sobreTitulo.quantos === 0, azul);
    confere("a assinatura logo à direita, ao lado do título, mais alta que a faixa embaixo dele", azul.assinatura.quantos > 150 && azul.assinatura.topo < azul.topoDeBaixo &&
        azul.assinatura.altura > azul.alturaDeBaixo, azul);
    confere("a assinatura vai recortada (só o pedaço assinado do quadro)", await pagina.evaluate(() => {
        const quadro = document.getElementById("quadroAssinatura");
        return !!assinaturaRecortada && assinaturaRecortada.width < quadro.width && assinaturaRecortada.height < quadro.height;
    }));
    await pagina.screenshot({ path: captura("motorista-nf-assinando.png") });

    // a imagem que sobe (vai para capturas/, para ver)
    const final = await pagina.evaluate(async () => {
        const dados = { ...dadosDoCanhoto(), quando: new Date(2026, 11, 28, 14, 32) };
        const local = { latitude: -26.91234, longitude: -48.66123, precisao: 12 };
        const imagens = imagensDoCanhoto(entregaAssinatura, numerosDoCanhoto(), dados, local, await nfsAssinatura);
        const duas = imagensDoCanhoto(entregaAssinatura, numerosDoCanhoto(), dados, local, [nfsProntasAssinatura[0], nfsProntasAssinatura[0]]).length;
        const pagina = nfsProntasAssinatura[0].pagina;
        return { quantas: imagens.length, duas, largura: imagens[0].width, altura: imagens[0].height, alturaPagina: pagina.height,
            carimbo: linhasNfAssinada(dados, local, "4530"), png: imagens[0].toDataURL("image/png") };
    });
    fs.writeFileSync(captura("motorista-nf-assinada.png"), Buffer.from(final.png.split(",")[1], "base64"));
    confere("sobe a página da NF com o canhoto assinado e o carimbo embaixo, sem cobrir a página (uma imagem por NF)",
        final.quantas === 1 && final.duas === 2 && final.largura === nf.largura && final.altura > final.alturaPagina + 60, [final.quantas, final.duas, final.largura, final.altura, final.alturaPagina]);
    confere("o carimbo: quando, onde, quem recebeu (com o CPF) e o número da NF", JSON.stringify(final.carimbo) === JSON.stringify([
        "Assinado na tela do celular em 28/12/2026 14:32",
        "Local exato: -26.91234, -48.66123 (± 12 m)",
        "Recebido por: Fulano de Tal · CPF 123.456.789-09 · NF de remessa nº 4530"]), final.carimbo);

    await pagina.click("#btnSalvarAssinatura");
    await esperar(pagina, () => document.getElementById("painelAssinatura").hidden);
    const subiu = await pagina.evaluate(() => window.__enviados.filter(e => /\/canhoto-/.test(e.caminho)));
    const linha = await ultimoGravado("fotos_entregas");
    confere("salvar: sobe uma imagem (JPEG) no 📝 Canhoto assinado da entrega", subiu.length === 1 && /^1\/canhoto-tela-/.test(subiu[0].caminho) && subiu[0].tipo === "image/jpeg" &&
        linha?.dados.tipo === "canhoto" && linha?.dados.agendamento_id === 1, [subiu, linha]);
    confere("avisa que salvou", (await pagina.innerText("#toast")).includes("Assinatura salva"), await pagina.innerText("#toast"));
    confere("fechar solta o GPS (desliga sozinho depois) e esquece a NF", await pagina.evaluate(() =>
        !localizacaoSegura && !nfsProntasAssinatura.length && !document.querySelector("#previaNfAssinatura").children.length));

    // assinado na tela, o cartão tira o ✍️ (teste-agenda-fotos-nf.js): para assinar de novo a mesma
    // entrega, os canhotos saem, como se o motorista tivesse apagado pela 🗑️
    const apagarCanhotos = () => pagina.evaluate(() => fotosMotorista.forEach((fotos, id) => {
        fotosMotorista.set(id, fotos.filter(foto => foto.tipo !== "canhoto"));
        redesenharFotosMotorista(id);
    }));

    // ---------- sem a NF: o canhoto feito pelo site ----------
    const canhotoSemNf = async (id) => {
        await assinarNaTela(id);
        await pagina.waitForSelector("#painelAssinatura:not([hidden])");
        await pagina.fill("#nomeAssinatura", "Ciclano");
        await assinar();
        const antes = await pagina.evaluate(() => window.__enviados.length);
        await pagina.click("#btnSalvarAssinatura");
        await esperar(pagina, () => document.getElementById("painelAssinatura").hidden);
        return pagina.evaluate((de) => window.__enviados.slice(de), antes);
    };
    const semNf = await pagina.$$eval('.entrega-motorista[data-id="3"] .btn-foto-motorista', lista => lista.map(b => b.textContent.trim()));
    confere("entrega sem NF anexada: sem o ✍️ (fica o 📝, a foto do canhoto de papel)", !semNf.some(texto => texto.startsWith("✍️")) && semNf.includes("📝 Foto do canhoto"), semNf);
    let enviados;
    const digital = await pagina.evaluate(() => {
        const dados = { quando: new Date(), nome: "Ciclano", cpf: "123.456.789-09", assinatura: null };
        const [canvas] = imagensDoCanhoto({ id: 3, plataforma: "WAD16010", cliente: "Delta" }, ["4600"], dados, { erro: "GPS não respondeu" }, []);
        return { largura: canvas.width, altura: canvas.height };
    });
    confere("o canhoto feito pelo site: na largura do canhoto", digital.largura === nf.largura && digital.altura > 500, digital);

    await apagarCanhotos();
    await pagina.evaluate(() => { window.__nfFora = true; arquivosFotos.clear(); });
    await assinarNaTela(1);
    confere("a NF não abre (sem internet): o painel avisa e manda usar o 📄", await esperar(pagina, () => (document.querySelector("#previaNfAssinatura .aviso-previa-nf.erro")?.innerText || "").includes("Não deu para abrir a NF")));
    await pagina.keyboard.press("Escape");
    enviados = await canhotoSemNf(1);
    confere("e o canhoto sai feito pelo site", enviados.length === 1 && /^1\/canhoto-/.test(enviados[0].caminho), enviados);
    await pagina.evaluate(() => { window.__nfFora = false; });

    confere("PDF sem os títulos do canhoto: sem quadros (o canhoto sai feito pelo site)", await pagina.evaluate(() => {
        const branca = document.createElement("canvas");
        branca.width = 600; branca.height = 800;
        return quadrosDoCanhoto(branca, [{ texto: "DANFE", x: 100, y: 100, largura: 80, altura: 16 }]) === null;
    }));

    // NF em foto (o escritório pôs a foto da nota, não o PDF): aparece no painel, mas sem os quadros
    const foto = await pagina.evaluate(async () => {
        const nf = await prepararNf({ caminho: "1/nf-foto.jpg", tipo: "nf" }, "4531");
        const dados = { quando: new Date(), nome: "Ciclano", cpf: "", assinatura: null };
        const imagens = imagensDoCanhoto({ id: 1, plataforma: "WAE18R001", cliente: "Construtora Alfa" }, ["4531"], dados, { erro: "GPS não respondeu" }, [nf]);
        return { largura: nf.pagina.width, quadros: nf.quadros, numero: nf.numero, quantas: imagens.length, alturaImagem: imagens[0].height, alturaFoto: nf.pagina.height };
    });
    confere("NF em foto: a foto na largura do canhoto, sem quadros; o canhoto sai feito pelo site", foto.largura === nf.largura && foto.quadros === null &&
        foto.numero === "4531" && foto.quantas === 1 && foto.alturaImagem !== foto.alturaFoto, foto);

    // ---------- a localização ----------
    await apagarCanhotos();
    await pagina.evaluate(() => { window.__gpsModo = "negado"; ultimaLocalizacao = null; pararLocalizacao(); });
    await assinarNaTela(1);
    confere("sem permissão: o painel diz que o canhoto sai sem o local", await esperar(pagina, () => document.getElementById("localAssinatura").innerText.includes("Sem permissão de localização")),
        await pagina.innerText("#localAssinatura"));
    const semPermissao = await pagina.evaluate(async () => { const inicio = Date.now(); const local = await localizacaoAgora(); return { local, ms: Date.now() - inicio }; });
    confere("sem permissão: o Salvar não espera o GPS", semPermissao.local.erro === "sem permissão de localização" && semPermissao.ms < 1000, semPermissao);
    await pagina.keyboard.press("Escape");

    // GPS que nunca responde: o Salvar segue depois de ESPERA_GPS_MS (aqui encurtado)
    const mudo = await pagina.evaluate(async () => {
        window.__gpsModo = "mudo";
        ultimaLocalizacao = null;
        pararLocalizacao();
        const original = window.setTimeout;
        window.setTimeout = (funcao, ms, ...resto) => original(funcao, ms === ESPERA_GPS_MS ? 80 : ms, ...resto);
        const inicio = Date.now();
        const local = await localizacaoAgora();
        window.setTimeout = original;
        return { local, ms: Date.now() - inicio, espera: textoConfiguracao("ESPERA_GPS_MS") };
    });
    confere(`GPS que não responde: segue sem o local depois da espera (${mudo.espera})`, mudo.local.erro === "GPS não respondeu" && mudo.ms < 1000, mudo);

    // a contagem na tela enquanto espera o GPS mudo (a espera encurtada para 2,2 s: dá para ver o 10 e o 9)
    await pagina.evaluate(() => {
        window.__setTimeoutDeVerdade = window.setTimeout;
        window.setTimeout = (funcao, ms, ...resto) => window.__setTimeoutDeVerdade(funcao, ms === ESPERA_GPS_MS ? 2200 : ms, ...resto);
    });
    const contou = (achar, texto) => Promise.all([10, 9].map(segundos => esperar(pagina, achar, texto(segundos), 3000)));
    await assinarNaTela(1);
    await pagina.waitForSelector("#painelAssinatura:not([hidden])");
    await pagina.fill("#nomeAssinatura", "Ciclano");
    await assinar();
    const antesDaContagem = await pagina.evaluate(() => window.__enviados.length);
    await pagina.click("#btnSalvarAssinatura");
    const contagem = await contou((texto) => document.getElementById("avisoAssinatura").innerText === texto &&
        document.getElementById("avisoAssinatura").classList.contains("contagem-gps"),
        segundos => `⏳ Pegando a localização... ${segundos} s`);
    await pagina.evaluate(() => document.getElementById("toast")?.classList.remove("show"));
    await pagina.waitForTimeout(350);
    await pagina.screenshot({ path: captura("motorista-gps-contagem.png") });
    confere("o Salvar mostra a contagem até desistir do GPS (10 s, 9 s...), em destaque", contagem.every(Boolean), contagem);
    confere("acabou a contagem: o canhoto sobe sem o local", await esperar(pagina, () => document.getElementById("painelAssinatura").hidden) &&
        await pagina.evaluate((de) => window.__enviados.length === de + 1, antesDaContagem));

    // o envio das fotos: a contagem no lugar do "Enviando..." (na barra do serviço aberto), trocando só o
    // texto (as fotos não piscam)
    const envio = '.cartao-servico[data-id="3"] .rodape-servico .envio-fotos';
    const tirar = async (seletor) => {
        await abrirServico(3);
        const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click(seletor)]);
        await escolha.setFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
    };
    const antesDasFotos = await pagina.evaluate(() => window.__enviados.length);
    await tirar('.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="carga"]');
    const contagemFoto = await contou(([envio, texto]) => {
        const linha = document.querySelector(envio);
        if(linha?.innerText !== texto || !linha.classList.contains("contagem-gps")) return false;
        window.__linhaEnvio = window.__linhaEnvio || linha;
        return window.__linhaEnvio === linha;
    }, segundos => [envio, `⏳ Pegando a localização... ${segundos} s (se não achar, a foto vai sem o local)`]);
    confere("a foto mostra a contagem do GPS em destaque, sem redesenhar o bloco (10 s, 9 s...)", contagemFoto.every(Boolean), contagemFoto);
    // enquanto a 1ª espera o GPS, o motorista já tira a próxima: ela entra na fila
    await tirar('.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="descarga"]');
    const naFila = await pagina.evaluate((envio) => ({ fila: filaFotosMotorista.length, desligados: document.querySelectorAll(".fotos-motorista .desligado").length,
        linha: document.querySelector(envio)?.className }), envio);
    confere("esperando o GPS, o motorista tira outra foto: entra na fila e a contagem segue em destaque", naFila.fila === 1 && naFila.desligados === 0 && naFila.linha.includes("contagem-gps"), naFila);
    confere("acabou a contagem: a foto vai sem o local e o aviso diz", await esperar(pagina, () => (document.getElementById("toast")?.innerText || "").includes("sem o local: GPS não respondeu")),
        await pagina.innerText("#toast"));
    confere("e a da fila sobe depois, na vez dela", await esperar(pagina, ([de, envio]) => window.__enviados.length === de + 2 && !filaFotosMotorista.length && !document.querySelector(envio), [antesDasFotos, envio], 9000),
        await pagina.evaluate(() => window.__enviados.map(e => e.caminho)));
    await pagina.evaluate(() => { window.setTimeout = window.__setTimeoutDeVerdade; });
    confere("a posição recente vale de novo, sem esperar o GPS", await pagina.evaluate(async () => {
        ultimaLocalizacao = { latitude: -26.9, longitude: -48.6, precisao: 8, em: Date.now() };
        const local = await localizacaoAgora();
        return local.latitude === -26.9 && !local.erro;
    }));
}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(gpsFalso) });
