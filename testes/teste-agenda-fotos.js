// Fotos da entrega (📷 máquina e 📝 canhoto assinado). Na agenda: o 📷 da linha com o número de
// fotos, a janela (um bloco por tipo, cada um com o botão de pôr e, vazio, o que fazer: a NF e o canhoto
// lado a lado e a máquina embaixo, por momento; no celular, um embaixo do outro; ver, copiar para o
// Outlook, baixar, pôr mais, apagar só as do login), as fotos na
// confirmação do ✉️, o aviso sem o SQL, o aviso da guarda com o prazo que o admin pôs e a foto
// reduzida antes de subir. Na Minhas entregas
// (motorista.html, aberta na mesma sessão): os botões em cada entrega (nenhum na cancelada; o 📝
// canhoto e o ✍️ só nos tipos com NF de remessa, a coleta tem só o 📷), as
// miniaturas, o envio, o aviso sem internet e o 🗑️. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma imagem PNG pequena de verdade (o envio reduz e vira JPEG)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");
const arquivo = (nome) => ({ name: nome, mimeType: "image/png", buffer: PNG });

const linhas = [
    { id: 1, tipo: "Entrega", status: "Confirmado", data: dia(0), horario: "08:00", plataforma: "WAE18R001", cliente: "Construtora Alfa",
        proposta: "700201", periodo: "28 dias", transportadora: "Trans A", destino_endereco: "Rua X, 10, Brusque/SC", frete: 350, frete_conta: "nossa" },
    { id: 2, tipo: "Coleta", status: "Confirmado", data: dia(1), horario: "09:00", plataforma: "WTE12C002", cliente: "Obra Beta",
        proposta: "700202", periodo: "", transportadora: "Trans A", origem_endereco: "Rua Y, 20, Itajaí/SC", frete: 300, frete_conta: "nossa" }
];

// o login dos testes é o "u1": só a foto 12 é dele
const fotos = [
    { id: 11, agendamento_id: 1, tipo: "maquina", caminho: "1/maquina-1.jpg", usuario: "u2", email: "joao@motoristas.com", criado_em: `${dia(0)}T14:32:00Z` },
    { id: 12, agendamento_id: 1, tipo: "canhoto", caminho: "1/canhoto-1.jpg", usuario: "u1", email: "t@t", criado_em: `${dia(0)}T14:40:00Z` }
];

const entregasMotorista = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        { id: 1, data: dia(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R001", cliente: "Construtora Alfa", destino_nome: "Obra Alfa" },
        { id: 2, data: dia(0), horario: "10:00", tipo: "Coleta", status: "Cancelado", plataforma: "WTE12C002", cliente: "Obra Beta" },
        { id: 3, data: dia(0), horario: "07:30", tipo: "Entrega", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", destino_nome: "Obra Delta" },
        { id: 4, data: dia(0), horario: "11:00", tipo: "Coleta", status: "Confirmado", plataforma: "WTE12C004", cliente: "Obra Gama", origem_nome: "Obra Gama" }
    ]
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 4000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

const miniaturasProntas = (seletor) => [...document.querySelectorAll(`${seletor} .miniatura-foto`)].every(img => img.src.startsWith("blob:") && img.complete && img.naturalWidth > 0);

// o admin pôs 18 meses na guarda das 📷 fotos da máquina (aba ⚙️ Configurações); a linha de uma
// decisão que não muda pelo Admin não vale
const mudadas = [
    { constante: "MESES_FOTOS_MAQUINA", valor: 18, mudado_por: "chefe@t", mudado_em: `${dia(0)}T12:00:00Z` },
    { constante: "DIAS_PASSADOS_AGENDA", valor: 5, mudado_por: "chefe@t", mudado_em: `${dia(0)}T12:00:00Z` }
];

abrirPagina("agenda.html", { agendamentos: linhas, fotos_entregas: fotos, configuracoes_mudadas: mudadas, "rpc:entregas_motorista": entregasMotorista }, async ({ pagina, contexto, confere, dialogos, linhaDe, quantosGravados, ultimoGravado }) => {

    // ---------- o 📷 da linha ----------
    const botao1 = linhaDe("WAE18R001").locator(".btn-fotos");
    const botao2 = linhaDe("WTE12C002").locator(".btn-fotos");
    confere("📷 em todas as linhas", (await botao1.count()) === 1 && (await botao2.count()) === 1);
    // a lista não espera as fotos: o número entra no lugar quando elas chegam
    await esperar(pagina, () => !!document.querySelector(".btn-fotos[data-fotos]"));
    confere("o número de fotos no canto (2) e nada onde não tem", (await botao1.getAttribute("data-fotos")) === "2" && (await botao2.getAttribute("data-fotos")) === null);
    confere("o title diz quantas", (await botao1.getAttribute("title")).includes("2 fotos"), await botao1.getAttribute("title"));
    confere("fica depois do ✉️", await pagina.evaluate(() => {
        const classes = [...document.querySelector("tr.ag-item .ag-botoes").children].map(b => b.className);
        return classes.indexOf("btn-fotos") === classes.indexOf("btn-email") + 1;
    }));
    confere("agendamento que ainda não subiu (sem id): 📷 invisível, para alinhar", await pagina.evaluate(() =>
        criarItemAgenda({ ...agendamentos[0], id: "local-abc", pendenteOffline: true }).querySelector(".btn-fotos").style.visibility === "hidden"));

    // ---------- a janela ----------
    await botao1.click();
    await pagina.waitForSelector("#modalFotos.aberto");
    confere("abre a janela com o cliente e a máquina", (await pagina.innerText("#resumoFotos")).includes("Construtora Alfa · WAE18R001"), await pagina.innerText("#resumoFotos"));
    await esperar(pagina, () => (document.querySelector("#modalFotos .fotos-guarda")?.innerText || "").includes("18 meses"));
    const guarda = await pagina.evaluate(() => ({ texto: document.querySelector("#modalFotos .fotos-guarda")?.innerText || "", cadastro: textoConfiguracao("MESES_FOTOS_MAQUINA") }));
    confere("a janela diz por quanto tempo as fotos da máquina ficam (o prazo que o admin pôs, 18 meses, no lugar dos 12 do cadastro) e que o canhoto e a NF ficam sempre",
        guarda.texto.includes("fotos da máquina ficam guardadas por 18 meses") && guarda.cadastro === "12 meses" && guarda.texto.includes("o canhoto e a NF, sempre"), guarda);
    confere("a linha de uma decisão que não muda pelo Admin não vale (os dias para trás da agenda seguem os do cadastro)",
        await pagina.evaluate(() => valorAtualConfiguracao("DIAS_PASSADOS_AGENDA") === configuracao("DIAS_PASSADOS_AGENDA") && mudancaConfiguracao("DIAS_PASSADOS_AGENDA") === null));
    await esperar(pagina, () => document.querySelectorAll("#galeriaFotosAgenda .foto-entrega").length === 2);
    // os blocos que aparecem: [título, quantos, o que fazer quando vazio, tem o botão de pôr]
    const lerSecoes = () => pagina.evaluate(() => [...document.querySelectorAll("#galeriaFotosAgenda .secao-fotos")].filter(secao => !secao.hidden).map(secao => [
        secao.querySelector(".titulo-secao-fotos").firstChild.textContent.trim(),
        secao.querySelector(".conta-secao-fotos").textContent,
        secao.querySelector(".vazio-secao-fotos").hidden ? "" : secao.querySelector(".vazio-secao-fotos").textContent.split(".")[0],
        !!secao.querySelector(".btn-foto-agenda input[type=file]")
    ]));
    const secoes = await lerSecoes();
    confere("um bloco por tipo, sempre na mesma ordem (NF, canhoto, máquina), cada um com o seu botão de pôr e o número de arquivos; a NF vazia diz o que fazer",
        JSON.stringify(secoes) === JSON.stringify([
            ["📄 NF de remessa", "", "Nenhuma ainda", true],
            ["📝 Canhoto assinado", "1", "", true],
            ["📷 Fotos da máquina", "1", "", true]
        ]), secoes);
    const momentosJanela = await pagina.$$eval('#galeriaFotosAgenda .secao-fotos[data-tipo="maquina"] .titulo-grupo-fotos', t => t.map(x => x.textContent));
    const faltam = await pagina.$$eval('#galeriaFotosAgenda .secao-fotos[data-tipo="maquina"] .momento-sem-foto', g => g.map(x => x.innerText.replace(/\s+/g, " ")));
    confere("a máquina: um bloco por momento da viagem (o que ainda não tem foto diz nenhuma ainda) e a sem momento em Outras fotos, no fim",
        JSON.stringify(momentosJanela) === JSON.stringify(["Carregando na W Rental", "Descarregando no cliente", "Outras fotos (1)"]) &&
        JSON.stringify(faltam) === JSON.stringify(["Carregando na W Rental nenhuma ainda", "Descarregando no cliente nenhuma ainda"]), [momentosJanela, faltam]);
    const lugar = await pagina.evaluate(() => {
        const caixa = (tipo) => document.querySelector(`#galeriaFotosAgenda .secao-fotos[data-tipo="${tipo}"]`).getBoundingClientRect();
        const [nf, canhoto, maquina, todos] = [caixa("nf"), caixa("canhoto"), caixa("maquina"), document.getElementById("galeriaFotosAgenda").getBoundingClientRect()];
        return { ladoALado: Math.abs(nf.top - canhoto.top) < 1 && canhoto.left > nf.right, embaixo: maquina.top >= Math.max(nf.bottom, canhoto.bottom), largura: Math.abs(maquina.width - todos.width) < 1 };
    });
    confere("no computador: a NF e o canhoto lado a lado; a máquina embaixo, de um lado ao outro", lugar.ladoALado && lugar.embaixo && lugar.largura, lugar);
    confere("as miniaturas aparecem (vêm do storage como blob:)", await esperar(pagina, miniaturasProntas, "#galeriaFotosAgenda"));
    const legenda = await pagina.innerText('#galeriaFotosAgenda .grupo-fotos[data-tipo="maquina"] .legenda-foto');
    confere("legenda: quem enviou e quando", legenda.startsWith("joao · ") && legenda.includes(`${dia(0).slice(8, 10)}/${dia(0).slice(5, 7)}`), legenda);
    confere("🗑️ só na foto do login (o canhoto)",
        (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="maquina"] .btn-apagar-foto').count()) === 0 &&
        (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="canhoto"] .btn-apagar-foto').count()) === 1);
    confere("📋 Copiar e ⬇️ em cada foto", (await pagina.locator("#galeriaFotosAgenda .btn-copiar-foto").count()) === 2 && (await pagina.locator("#galeriaFotosAgenda .btn-baixar-foto").count()) === 2);

    // ---------- os momentos da foto da máquina (fotos-momentos.js) ----------
    const momentos = await pagina.evaluate(() => {
        const rotulos = (tipo, origem, destino) => momentosFotoMaquina(tipo, origem, destino).map(m => `${m.marca}: ${m.rotulo}`);
        return {
            entrega: rotulos(TIPO_ENTREGA, "", "Obra Alfa"),
            coleta: rotulos(TIPO_COLETA, "Obra Gama", ""),
            troca: rotulos(TIPO_TROCA_TECNICA, "", "Obra Alfa"),
            entregaColeta: rotulos(TIPO_ENTREGA_COLETA, "", "Obra Alfa"),
            obras: rotulos(TIPO_TRANSFERENCIA_OBRAS, "Obra Alfa", "Obra Beta"),
            unidades: rotulos(TIPO_TRANSFERENCIA_UNIDADES, "Itajaí", "Joinville"),
            manutencao: rotulos(TIPO_MANUTENCAO_TERCEIRIZADA, "WR", "Oficina Delta"),
            daAgenda: momentosDoAgendamento({ tipo: TIPO_COLETA, origemNome: "Obra Gama", destinoNome: "W Rental" }).map(m => m.rotulo),
            daMotorista: momentosDoAgendamento({ tipo: TIPO_ENTREGA, origem_nome: "WR", destino_nome: "Obra Alfa" }).map(m => m.rotulo)
        };
    });
    confere("entrega: carregando na W Rental e descarregando no cliente",
        JSON.stringify(momentos.entrega) === JSON.stringify(["carga: Carregando na W Rental", "descarga: Descarregando no cliente"]), momentos.entrega);
    confere("coleta: carregando no cliente e descarregando na W Rental",
        JSON.stringify(momentos.coleta) === JSON.stringify(["carga: Carregando no cliente", "descarga: Descarregando na W Rental"]), momentos.coleta);
    confere("troca técnica: 4 momentos, da máquina nova e da antiga", JSON.stringify(momentos.troca) === JSON.stringify([
        "carga: Carregando a máquina nova na W Rental", "descarga: Descarregando a máquina nova no cliente",
        "carga-volta: Carregando a máquina antiga no cliente", "descarga-volta: Descarregando a máquina antiga na W Rental"]), momentos.troca);
    confere("entrega/coleta: os mesmos 4, da máquina que vai e da que volta", JSON.stringify(momentos.entregaColeta) === JSON.stringify([
        "carga: Carregando a máquina que vai na W Rental", "descarga: Descarregando a máquina que vai no cliente",
        "carga-volta: Carregando a máquina que volta no cliente", "descarga-volta: Descarregando a máquina que volta na W Rental"]), momentos.entregaColeta);
    confere("transferência entre obras: o local de coleta e o de entrega",
        JSON.stringify(momentos.obras) === JSON.stringify(["carga: Carregando no local de coleta", "descarga: Descarregando no local de entrega"]), momentos.obras);
    confere("transferência entre unidades: a unidade de saída e a de chegada",
        JSON.stringify(momentos.unidades) === JSON.stringify(["carga: Carregando na unidade de saída", "descarga: Descarregando na unidade de chegada"]), momentos.unidades);
    confere("manutenção: a W Rental pelo nome (WR) e a oficina",
        JSON.stringify(momentos.manutencao) === JSON.stringify(["carga: Carregando na W Rental", "descarga: Descarregando na oficina"]), momentos.manutencao);
    confere("lê o agendamento da agenda (origemNome) e o da Minhas entregas (origem_nome)",
        JSON.stringify([momentos.daAgenda, momentos.daMotorista]) === JSON.stringify([["Carregando no cliente", "Descarregando na W Rental"], ["Carregando na W Rental", "Descarregando no cliente"]]), momentos);
    const marcas = await pagina.evaluate(() => ["1/maquina-1.jpg", "1/maquina-carga-1735000000000-k3j9x2.jpg", "1/maquina-carga-volta-1735000000000-ab12.jpg", "1/canhoto-tela-1735000000000-x.jpg", ""]
        .map(caminho => marcaDaFoto({ caminho })));
    confere("a marca sai do nome do arquivo (sem marca: vazio)", JSON.stringify(marcas) === JSON.stringify(["", "carga", "carga-volta", "tela", ""]), marcas);
    const gruposMomentos = await pagina.evaluate(() => gruposFotosEntrega([
        { tipo: "maquina", caminho: "1/maquina-descarga-1-a.jpg" },
        { tipo: "maquina", caminho: "1/maquina-1.jpg" },
        { tipo: "maquina", caminho: "1/maquina-carga-volta-1-b.jpg" },
        { tipo: "maquina", caminho: "1/maquina-carga-2-c.jpg" },
        { tipo: "canhoto", caminho: "1/canhoto-1.jpg" }
    ], momentosFotoMaquina(TIPO_ENTREGA, "", "Obra Alfa")).map(g => `${g.titulo} (${g.fotos.length})`));
    confere("a galeria: um bloco por momento, na ordem da viagem; a sem momento e a de momento que o tipo não tem, em Fotos da máquina",
        JSON.stringify(gruposMomentos) === JSON.stringify(["📷 Carregando na W Rental (1)", "📷 Descarregando no cliente (1)", "📷 Fotos da máquina (2)", "📝 Canhoto assinado (1)"]), gruposMomentos);

    // copiar: a área de transferência recebe a foto em PNG (o Outlook cola)
    await pagina.evaluate(() => {
        window.ClipboardItem = class { constructor(itens){ this.itens = itens; } };
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
            write: async (lista) => { const blob = await lista[0].itens["image/png"]; window.__copiado = { tipo: blob.type, tamanho: blob.size }; },
            writeText: async () => {}
        } });
    });
    await pagina.locator("#galeriaFotosAgenda .btn-copiar-foto").first().click();
    confere("📋 Copiar põe a foto (PNG) na área de transferência", await esperar(pagina, () => window.__copiado?.tipo === "image/png" && window.__copiado.tamanho > 0), await pagina.evaluate(() => window.__copiado));
    confere("e avisa", (await pagina.innerText("#toast")).includes("Foto copiada"), await pagina.innerText("#toast"));

    // pôr duas fotos da máquina de uma vez
    await pagina.setInputFiles('#modalFotos input[data-tipo="maquina"]', [arquivo("a.png"), arquivo("b.png")]);
    await esperar(pagina, () => window.__enviados.length === 2 && !document.getElementById("envioFotos").innerText);
    const enviados = await pagina.evaluate(() => window.__enviados);
    confere("sobem as duas, reduzidas para JPEG, na pasta do agendamento", enviados.length === 2 && enviados.every(e => /^1\/maquina-\d+-[a-z0-9]+\.jpg$/.test(e.caminho) && e.tipo === "image/jpeg" && e.tamanho > 0), enviados);
    const gravado = await ultimoGravado("fotos_entregas");
    confere("cada uma vira uma linha (agendamento, tipo e caminho; quem e quando, o banco põe)",
        (await quantosGravados("fotos_entregas")) === 2 && gravado.modo === "insert" && gravado.dados.agendamento_id === 1 && gravado.dados.tipo === "maquina" &&
        gravado.dados.caminho === enviados[1].caminho && Object.keys(gravado.dados).length === 3, gravado);
    confere("aparecem na janela, com o 🗑️ (são do login)", (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="maquina"] .foto-entrega').count()) === 3 &&
        (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="maquina"] .btn-apagar-foto').count()) === 2);
    confere("avisa", (await pagina.innerText("#toast")).includes("2 fotos enviadas"), await pagina.innerText("#toast"));
    await esperar(pagina, miniaturasProntas, "#galeriaFotosAgenda");
    await pagina.screenshot({ path: captura("agenda-fotos.png") });

    // apagar o canhoto (é do login)
    await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="canhoto"] .btn-apagar-foto').click();
    await esperar(pagina, () => window.__removidos.length === 1);
    const apagados = await pagina.evaluate(() => window.__apagados.filter(a => a.tabela === "fotos_entregas"));
    confere("apagar pergunta antes", dialogos.some(d => d.startsWith("Apagar esta foto?")), dialogos);
    confere("apaga a linha (pelo id) e o arquivo", JSON.stringify(apagados) === JSON.stringify([{ tabela: "fotos_entregas", filtros: [["id", 12]] }]) &&
        JSON.stringify(await pagina.evaluate(() => window.__removidos)) === JSON.stringify(["1/canhoto-1.jpg"]), apagados);
    const canhotoVazio = (await lerSecoes())[1];
    confere("o canhoto fica vazio: sem foto e sem o número, dizendo o que fazer (o bloco continua no lugar)",
        (await pagina.locator('#galeriaFotosAgenda .grupo-fotos[data-tipo="canhoto"]').count()) === 0 &&
        JSON.stringify(canhotoVazio) === JSON.stringify(["📝 Canhoto assinado", "", "Nenhum ainda", true]), canhotoVazio);

    // tema claro (o do escritório) e o celular: um bloco embaixo do outro
    await pagina.evaluate(() => document.body.classList.add("tema-claro"));
    await pagina.locator("#modalFotos .modal-fotos").screenshot({ path: captura("agenda-fotos-claro.png") });
    await pagina.setViewportSize({ width: 420, height: 900 });
    const celular = await pagina.evaluate(() => {
        const caixa = (tipo) => document.querySelector(`#galeriaFotosAgenda .secao-fotos[data-tipo="${tipo}"]`).getBoundingClientRect();
        const pagina = document.documentElement;
        return { umEmbaixoDoOutro: caixa("canhoto").top >= caixa("nf").bottom && caixa("maquina").top >= caixa("canhoto").bottom, semRolarDeLado: pagina.scrollWidth <= pagina.clientWidth };
    });
    confere("no celular: um bloco embaixo do outro, sem rolar de lado", celular.umEmbaixoDoOutro && celular.semRolarDeLado, celular);
    await pagina.locator("#modalFotos .modal-fotos").screenshot({ path: captura("agenda-fotos-celular.png") });
    await pagina.setViewportSize({ width: 1500, height: 1000 });
    await pagina.evaluate(() => document.body.classList.remove("tema-claro"));

    // fechar redesenha a lista: o 📷 conta de novo
    await pagina.click('#modalFotos [data-clique="fecharFotosAgenda"]');
    confere("fecha", !(await pagina.isVisible("#modalFotos.aberto")));
    confere("o número do 📷 muda (3 da máquina, sem o canhoto)", (await linhaDe("WAE18R001").locator(".btn-fotos").getAttribute("data-fotos")) === "3");

    // Esc fecha
    await linhaDe("WAE18R001").locator(".btn-fotos").click();
    await pagina.waitForSelector("#modalFotos.aberto");
    await pagina.keyboard.press("Escape");
    confere("Esc fecha a janela", !(await pagina.isVisible("#modalFotos.aberto")));
    confere("o prazo da guarda vem do banco uma vez só (abrir a janela de novo não lê de novo)",
        await pagina.evaluate(() => window.__consultas.filter(c => c.tabela === "configuracoes_mudadas").length) === 1);

    // ---------- na confirmação do ✉️ ----------
    await pagina.evaluate(() => abrirConfirmacaoAgenda(agendamentos.find(a => a.id === 1), "entrega"));
    await esperar(pagina, () => document.querySelectorAll("#fotosConfirmacao .foto-entrega").length === 2);
    confere("✉️ confirmação: as fotos do sistema embaixo, com o 📋 Copiar",
        (await pagina.innerText("#fotosConfirmacao")).includes("Fotos do sistema") && (await pagina.locator("#fotosConfirmacao .btn-copiar-foto").count()) === 2,
        await pagina.innerText("#fotosConfirmacao"));
    await pagina.evaluate(() => fecharConfirmacaoAgenda());

    // ---------- sem o SQL das fotos ----------
    confere("reconhece a falta do SQL (tabela ou bucket)", await pagina.evaluate(() =>
        faltaSqlFotos({ code: "PGRST205", message: "Could not find the table 'public.fotos_entregas' in the schema cache" }) &&
        faltaSqlFotos({ message: "Bucket not found" }) && !faltaSqlFotos({ message: "Failed to fetch" })));
    const mensagens = await pagina.evaluate(() => [
        mensagemErroFoto({ message: "Failed to fetch" }),
        mensagemErroFoto({ message: "new row violates row-level security policy" }),
        mensagemErroFoto({ message: "Bucket not found" })
    ]);
    confere("as mensagens de erro do envio", mensagens[0].startsWith("Sem internet") && mensagens[1].startsWith("Sem permissão") && mensagens[2].includes("falta rodar o SQL"), mensagens);
    await pagina.evaluate(() => {
        window.__lerFotosDeVerdade = lerFotosEntregas;
        window.lerFotosEntregas = async () => { throw { code: "PGRST205", message: "Could not find the table 'public.fotos_entregas' in the schema cache" }; };
    });
    await linhaDe("WAE18R001").locator(".btn-fotos").click();
    await esperar(pagina, () => document.getElementById("galeriaFotosAgenda").innerText.includes("falta rodar o SQL"));
    confere("sem o SQL: a janela avisa e não deixa pôr foto", (await pagina.innerText("#galeriaFotosAgenda")).includes("falta rodar o SQL") &&
        (await pagina.locator("#modalFotos .btn-foto-agenda.desligado").count()) === 3, await pagina.innerText("#galeriaFotosAgenda"));
    await pagina.evaluate(() => { window.lerFotosEntregas = window.__lerFotosDeVerdade; fecharFotosAgenda(); });

    // ---------- a foto reduzida antes de subir ----------
    // [tipo, largura, altura, qualidade pedida ao JPEG]; o tamanho e a qualidade vêm do cadastro
    const tamanhos = await pagina.evaluate(async () => {
        const toBlobDeVerdade = HTMLCanvasElement.prototype.toBlob;
        let qualidade = null;
        HTMLCanvasElement.prototype.toBlob = function(volta, tipo, pedida){ if(tipo === "image/jpeg") qualidade = pedida; return toBlobDeVerdade.call(this, volta, tipo, pedida); };
        const medir = async (largura, altura, papel) => {
            const canvas = document.createElement("canvas");
            canvas.width = largura;
            canvas.height = altura;
            canvas.getContext("2d").fillRect(0, 0, 10, 10);
            const original = await new Promise(ok => toBlobDeVerdade.call(canvas, ok, "image/png"));
            const reduzida = await reduzirFoto(original, undefined, papel);
            const imagem = await createImageBitmap(reduzida);
            return [reduzida.type, imagem.width, imagem.height, qualidade];
        };
        const medidas = {
            maquina: [await medir(3200, 2400), await medir(1200, 3000), await medir(800, 600)],
            papel: await medir(3200, 2400, true),
            cadastro: ["LADO_MAIOR_FOTO_MAQUINA", "QUALIDADE_FOTO_MAQUINA", "LADO_MAIOR_FOTO_PAPEL", "QUALIDADE_FOTO_PAPEL"].map(configuracao)
        };
        HTMLCanvasElement.prototype.toBlob = toBlobDeVerdade;
        return medidas;
    });
    const [ladoMaquina, qualidadeMaquina, ladoPapel, qualidadePapel] = tamanhos.cadastro;
    confere("a foto da máquina: em JPEG, com o lado maior e a qualidade do cadastro; a pequena não aumenta",
        JSON.stringify(tamanhos.maquina) === JSON.stringify([
            ["image/jpeg", ladoMaquina, ladoMaquina * 2400 / 3200, qualidadeMaquina],
            ["image/jpeg", Math.round(1200 * ladoMaquina / 3000), ladoMaquina, qualidadeMaquina],
            ["image/jpeg", 800, 600, qualidadeMaquina]
        ]), tamanhos);
    confere("a de papel (canhoto e NF): maior e com mais qualidade que a da máquina, para a letra continuar legível",
        ladoPapel > ladoMaquina && qualidadePapel > qualidadeMaquina &&
        JSON.stringify(tamanhos.papel) === JSON.stringify(["image/jpeg", ladoPapel, ladoPapel * 2400 / 3200, qualidadePapel]), tamanhos);

    // o envio escolhe pelo tipo (o envio para antes de subir: nada é gravado)
    const papelDoTipo = await pagina.evaluate(async () => {
        const reduzirDeVerdade = window.reduzirFoto;
        const storageDeVerdade = supabaseClient.storage.from;
        const pedidos = [];
        window.reduzirFoto = (arquivo, desenhar, papel) => { pedidos.push(papel === true); return reduzirDeVerdade(arquivo, desenhar, papel); };
        supabaseClient.storage.from = () => ({ upload: async () => ({ data: null, error: { message: "parou antes de subir" } }), remove: async () => ({ error: null }) });
        const canvas = document.createElement("canvas");
        canvas.width = 40;
        canvas.height = 30;
        const png = await new Promise(ok => canvas.toBlob(ok, "image/png"));
        for(const tipo of ["maquina", "canhoto", "nf"]) await enviarFotoEntrega(1, tipo, png).catch(() => {});
        window.reduzirFoto = reduzirDeVerdade;
        supabaseClient.storage.from = storageDeVerdade;
        return pedidos;
    });
    confere("o envio usa a de papel no canhoto e na NF fotografados, e a da máquina na foto da máquina", JSON.stringify(papelDoTipo) === JSON.stringify([false, true, true]), papelDoTipo);

    // ---------- Minhas entregas (motorista.html, na mesma sessão) ----------
    const motorista = await contexto.newPage();
    const errosMotorista = [];
    motorista.on("pageerror", e => errosMotorista.push(e.message));
    motorista.on("console", m => { if(m.type() === "error" && !/404|ERR_FAILED|Falha ao enviar a foto/.test(m.text())) errosMotorista.push(m.text()); });
    motorista.on("dialog", d => d.accept());
    await motorista.setViewportSize({ width: 420, height: 1000 });
    await motorista.goto("http://agenda.test/motorista.html");
    await motorista.waitForSelector(".entrega-motorista");
    await esperar(motorista, () => document.querySelectorAll(".fotos-motorista .foto-entrega").length === 2);

    // o Passo a passo de cada serviço: "nome: botões" (✓ feito)
    const passosDoCartao = (id) => motorista.$$eval(`.entrega-motorista[data-id="${id}"] .fotos-motorista .passo-servico`, l => l.map(p =>
        (p.classList.contains("feito") ? "✓ " : "") + p.querySelector(".nome-passo").textContent + ": " + [...p.querySelectorAll(".btn-foto-motorista")].map(b => b.textContent.trim()).join(" · ")));
    const blocos = { 1: await passosDoCartao(1), 2: await passosDoCartao(2), 3: await passosDoCartao(3), 4: await passosDoCartao(4) };
    // (aqui nenhuma tem a NF anexada: sem o ✍️ Assinar na tela, que aparece com ela, teste-agenda-fotos-nf.js)
    const daEntrega = ["Carregando na W Rental: 📷 Tirar foto", "Descarregando no cliente: 📷 Tirar foto"];
    const comCanhoto = [...daEntrega, "Canhoto assinado: 📝 Foto do canhoto"];
    confere("Minhas entregas: um passo por momento da máquina (📷) e o do canhoto (📝; ✓: já tem foto) na entrega, sem o ✍️ (sem a NF anexada), nada na cancelada",
        JSON.stringify([blocos[1], blocos[2], blocos[3]]) === JSON.stringify([[...daEntrega, "✓ Canhoto assinado: 📝 Foto do canhoto"], [], comCanhoto]), blocos);
    confere("a coleta não tem canhoto assinado: só os 📷 (carregando no cliente e descarregando na W Rental)",
        JSON.stringify(blocos[4]) === JSON.stringify(["Carregando no cliente: 📷 Tirar foto", "Descarregando na W Rental: 📷 Tirar foto"]), blocos[4]);
    // os botões são do serviço aberto (motorista-servico.js)
    await motorista.evaluate(() => abrirServicoMotorista(3));
    // o 📷 abre a câmera direto (uma foto) e o 🖼️ do lado, a galeria (várias); cancelar não envia nada
    const abreCom = async (seletor) => {
        const [escolha] = await Promise.all([motorista.waitForEvent("filechooser"), motorista.click(seletor)]);
        const campo = await escolha.element().evaluate(c => ({ accept: c.accept, capture: c.getAttribute("capture"), fixo: c.parentElement === document.body }));
        await escolha.setFiles([]);
        return { ...campo, varias: escolha.isMultiple() };
    };
    const camera = await abreCom('.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="carga"]');
    const galeria = await abreCom('.fotos-motorista[data-agendamento="3"] .galeria-maquina[data-marca="carga"]');
    confere("o 📷 abre a câmera direto e o 🖼️ do lado, a galeria (várias de uma vez)",
        camera.accept === "image/*" && camera.capture === "environment" && !camera.varias && camera.fixo &&
        galeria.accept === "image/*" && galeria.capture === null && galeria.varias && galeria.fixo, { camera, galeria });
    confere("um 🖼️ ao lado de cada botão de foto", (await motorista.locator(".fotos-motorista .btn-galeria-motorista").count()) === (await motorista.locator(".fotos-motorista .btn-foto-motorista:not(.foto-assinar)").count()));
    confere("cancelar a câmera não envia nada", (await motorista.evaluate(() => window.__enviados.length)) === 0);
    confere("as fotos da entrega em miniatura", await esperar(motorista, miniaturasProntas, '.fotos-motorista[data-agendamento="1"]'));
    confere("🗑️ só na que ele mandou", (await motorista.locator('.fotos-motorista[data-agendamento="1"] .btn-apagar-foto').count()) === 1 &&
        (await motorista.locator('.fotos-motorista[data-agendamento="1"] .btn-copiar-foto').count()) === 0);

    const tirar = async (seletor, arquivos) => {
        const [escolha] = await Promise.all([motorista.waitForEvent("filechooser"), motorista.click(seletor)]);
        await escolha.setFiles(arquivos);
    };
    await tirar('.fotos-motorista[data-agendamento="3"] .foto-maquina[data-marca="carga"]', arquivo("foto.png"));
    await esperar(motorista, () => window.__enviados.length === 1 && !document.querySelector(".envio-fotos"));
    const enviadoMotorista = await motorista.evaluate(() => ({ arquivo: window.__enviados[0], linha: window.__gravados.filter(g => g.tabela === "fotos_entregas").pop() }));
    confere("envia a foto da entrega 3 (JPEG, pasta 3, com o momento no nome)", /^3\/maquina-carga-\d+-[a-z0-9]+\.jpg$/.test(enviadoMotorista.arquivo.caminho) && enviadoMotorista.arquivo.tipo === "image/jpeg" &&
        enviadoMotorista.linha?.dados.agendamento_id === 3 && enviadoMotorista.linha.dados.tipo === "maquina", enviadoMotorista);
    confere("aparece no cartão, com o 🗑️", (await motorista.locator('.fotos-motorista[data-agendamento="3"] .foto-entrega').count()) === 1 &&
        (await motorista.locator('.fotos-motorista[data-agendamento="3"] .btn-apagar-foto').count()) === 1);
    confere("avisa", (await motorista.innerText("#toast")).includes("Foto enviada"), await motorista.innerText("#toast"));
    const depoisDoEnvio = await motorista.evaluate(() => ({
        estado: document.querySelector('.fotos-motorista[data-agendamento="3"] .passo-servico[data-passo="carga"] .estado-passo')?.textContent,
        grupos: [...document.querySelectorAll('.fotos-motorista[data-agendamento="3"] .passo-servico[data-passo="carga"] .titulo-grupo-fotos')].map(t => t.textContent)
    }));
    depoisDoEnvio.passos = await passosDoCartao(3);
    confere("o passo do momento fica ✓ (o 📷 vira Mais uma foto), diz quantas e a hora, e a foto vai para ele",
        JSON.stringify(depoisDoEnvio.passos) === JSON.stringify(["✓ Carregando na W Rental: 📷 Mais uma foto", "Descarregando no cliente: 📷 Tirar foto", "Canhoto assinado: 📝 Foto do canhoto"]) &&
        /^1 foto · \d{2}:\d{2}$/.test(depoisDoEnvio.estado) && JSON.stringify(depoisDoEnvio.grupos) === JSON.stringify(["📷 Carregando na W Rental (1)"]), depoisDoEnvio);
    await esperar(motorista, miniaturasProntas, ".fotos-motorista");
    await motorista.screenshot({ path: captura("motorista-fotos.png"), fullPage: true });

    // sem internet: avisa, nada é gravado e os botões voltam
    await motorista.evaluate(() => {
        window.__storageDeVerdade = supabaseClient.storage.from;
        supabaseClient.storage.from = () => ({ upload: async () => ({ data: null, error: { message: "Failed to fetch" } }), remove: async () => ({ error: null }) });
    });
    await tirar('.fotos-motorista[data-agendamento="3"] .foto-canhoto', arquivo("canhoto.png"));
    await esperar(motorista, () => document.getElementById("toast").innerText.includes("Sem internet"));
    confere("sem internet: avisa que a foto não foi", (await motorista.innerText("#toast")).includes("Sem internet"), await motorista.innerText("#toast"));
    confere("e não grava linha nenhuma", (await motorista.evaluate(() => window.__gravados.filter(g => g.tabela === "fotos_entregas").length)) === 1);
    confere("os botões voltam", (await motorista.locator('.fotos-motorista[data-agendamento="3"] .btn-foto-motorista.desligado').count()) === 0);
    await motorista.evaluate(() => { supabaseClient.storage.from = window.__storageDeVerdade; });

    // apagar a que ele mandou
    await motorista.evaluate(() => abrirServicoMotorista(1));
    await motorista.locator('.fotos-motorista[data-agendamento="1"] .btn-apagar-foto').click();
    await esperar(motorista, () => window.__removidos.length === 1);
    confere("apaga a foto dele (linha e arquivo)", JSON.stringify(await motorista.evaluate(() => [window.__apagados.map(a => a.filtros), window.__removidos])) === JSON.stringify([[[["id", 12]]], ["1/canhoto-1.jpg"]]));
    confere("sai do cartão", (await motorista.locator('.fotos-motorista[data-agendamento="1"] .foto-entrega').count()) === 1);

    // sem o SQL: o aviso no cartão
    await motorista.evaluate(() => { semSqlFotosMotorista = true; redesenharFotosMotorista(1); });
    confere("sem o SQL: o cartão avisa", (await motorista.innerText('.fotos-motorista[data-agendamento="1"]')).includes("falta rodar o SQL"));

    confere("Minhas entregas sem erros", errosMotorista.length === 0, errosMotorista);
    await motorista.close();
});
