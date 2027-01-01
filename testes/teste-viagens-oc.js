// Viagens (viagens.html), aba 📄 Ordens de compra: a transportadora anexa a OC (um PDF inventado, lido
// com o pdf.js de verdade: o número, a emissão, o total e os blocos, um deles partido entre as páginas)
// e confere. O banco recebe só a data, o CRM e a ficha de cada bloco; cada um fica ✅ achado, ⚠️ em outro
// dia, 🔒 em outra OC, 🔁 repetido ou ❌ não achado, com o certo já marcado; a soma acompanha as caixas, a
// diferença pergunta antes de salvar e vai no 📋 Copiar, e o PDF sobe na pasta dela e sai se o banco
// recusar. Os arquivos recusados, a OC que já tem, a sem texto (à mão), a lista (o resumo, a NF, conferir
// de novo, apagar, abrir o PDF) e os fretes sem OC. Nos cartões das viagens: o ✅ Já cobrei com a NF, o
// Desfazer, a OC de cada uma, o filtro 🧾 Cobrança e o 📥 Excel. Sem o SQL e com falha, os avisos. O
// admin no "Ver como". Nada entra como HTML. Dados inventados; banco simulado: nada aqui toca o Supabase.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");
const { pdfOc } = require("./dados-oc.js");

const br = (iso) => iso.split("-").reverse().join("/");

const frete = (id, quando, cliente, valor, mais = {}) => ({ id, data: dia(quando), tipo: "Entrega", status: "Concluído", cliente, plataforma: `WAE18R00${id}`, valor, ...mais });

const F1 = frete(1, -3, "Construtora Ficticia", 400);
const F2 = frete(2, -2, "Mercado Inventado Ltda", 300);
const F4 = frete(4, -4, "Obra Exemplo", 250);
const F5 = frete(5, -6, "Fabrica Teste", 100);
const F6 = frete(6, -7, "<img src=x onerror=window.__xss=1>Sobrou", 550);

const OCS = {
    transportadora: { id: 1, nome: "Trans A" },
    ocs: [
        { id: 50, numero: "001200", emissao: dia(-5), total: 100, nf: "77", caminho: "1/oc-50.pdf", criada_em: `${dia(-5)}T12:00:00Z`, fretes: [F5] },
        { id: 51, numero: "001100", emissao: dia(-9), total: 90, nf: null, caminho: "1/oc-51.pdf", criada_em: `${dia(-9)}T12:00:00Z`, fretes: [frete(8, -10, "Cancelada SA", 80, { status: "Cancelado" })] }
    ],
    sem_oc: [F1, F2, F4, F6],
    cobrados: [{ id: 11, nf: "900", em: `${dia(0)}T12:00:00` }]
};

const BLOCOS = [
    { cliente: "CONSTRUTORA FICTICIA", crm: "900001", ficha: "000101/2026", data: br(F1.data) },
    { cliente: "454 - MERCADO INVENTADO", crm: "BID", ficha: "", data: br(F2.data), junto: true },
    { cliente: "CONSTRUTORA FICTICIA", crm: "900001", ficha: "000101/2026", data: br(F1.data), junto: true },
    { cliente: "OBRA EXEMPLO", crm: "900004", ficha: "000104/2026", data: br(dia(-5)) },
    { cliente: "FABRICA TESTE", crm: "900005", ficha: "000105/2026", data: br(F5.data) },
    { cliente: "NADA ACHADO", crm: "900009", ficha: "000109-01/2026", data: br(dia(-1)) }
];

// o que o banco compara: a ficha e o CRM; o do mesmo dia vem também, mesmo sem nenhum dos dois
const SUGESTOES = [
    { bloco: 0, frete: F1, ficha: true, crm: true, oc: null },
    { bloco: 1, frete: F2, ficha: false, crm: false, oc: null },
    { bloco: 2, frete: F1, ficha: true, crm: true, oc: null },
    { bloco: 3, frete: F4, ficha: true, crm: false, oc: null },
    { bloco: 4, frete: F5, ficha: true, crm: true, oc: "001200" },
    { bloco: 5, frete: frete(9, -1, "Outro Cliente", 999), ficha: false, crm: false, oc: null }
];

const base = { data: dia(0), horario: "08:00", status: "Concluído", motorista: "João Silva", frete: 500 };

const VIAGENS = { transportadora: { id: 1, nome: "Trans A" }, motoristas: [], viagens: [
    { ...base, id: 10, tipo: "Entrega", plataforma: "WAE10", cliente: "Paga Ele", frete_conta: "cliente", fatura_cliente: true },
    { ...base, id: 11, tipo: "Entrega", plataforma: "WAE11", cliente: "Ja Paguei", frete_conta: "cliente", fatura_cliente: true },
    { ...base, id: 12, tipo: "Coleta", plataforma: "WAE12", cliente: "Nossa Sem", frete_conta: "nossa" },
    { ...base, id: 5, tipo: "Coleta", plataforma: "WAE05", cliente: "Nossa Com", frete_conta: "nossa" },
    { ...base, id: 13, tipo: "Entrega", plataforma: "WAE13", cliente: "Cancelou", status: "Cancelado", frete_conta: "cliente", fatura_cliente: true }
] };

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("viagens.html#ocs", {
    "rpc:viagens_transportadora": VIAGENS,
    "rpc:ocs_da_transportadora": OCS,
    "rpc:sugerir_fretes_oc": SUGESTOES,
    "rpc:apagar_oc_transportadora": "1/oc-51.pdf"
}, async ({ pagina, confere, dialogos }) => {

    const pedidos = (nome) => pagina.evaluate((nome) => (window.__rpcs || []).filter(([qual]) => qual === nome).map(([, args]) => args), nome);
    const toast = () => pagina.innerText("#toast");
    const toastDiz = (texto) => esperar(pagina, texto => document.getElementById("toast").innerText.includes(texto), texto);
    const conta = () => pagina.innerText("#contaConferenciaOc");
    const anexar = (arquivo) => pagina.setInputFiles("#arquivoOc", { name: "oc.pdf", mimeType: "application/pdf", ...arquivo });
    const painelAberto = () => esperar(pagina, () => !document.getElementById("conferenciaOc").hidden);
    const painelFechado = () => esperar(pagina, () => document.getElementById("conferenciaOc").hidden);
    const cartao = (numero) => pagina.locator(".oc-viagens", { hasText: `OC ${numero}` });
    const viagem = (id) => pagina.locator(`.viagem[data-id="${id}"]`);
    // a função do banco passa a devolver { data, error }; null: volta a do banco simulado
    const bancoDevolve = (nome, resposta) => pagina.evaluate(([nome, resposta]) => {
        window.__rpcDeVerdade = window.__rpcDeVerdade || supabaseClient.rpc;
        window.__respostas = { ...window.__respostas, [nome]: resposta };
        supabaseClient.rpc = async (qual, args) => { const normal = await window.__rpcDeVerdade(qual, args); return window.__respostas[qual] || normal; };
    }, [nome, resposta]);
    const responderPrompt = (texto) => pagina.evaluate((texto) => { window.prompt = (pergunta) => { window.__pergunta = pergunta; return texto; }; }, texto);

    await esperar(pagina, () => document.querySelectorAll(".oc-viagens").length === 2 && document.querySelectorAll(".viagem").length === 5);

    // ---------- a aba e a lista ----------
    confere("o #ocs abre na aba 📄 Ordens de compra", await pagina.isVisible("#parteOcs") && !(await pagina.isVisible("#parteViagens")) && !(await pagina.isVisible("#parteFretes")));
    const pediu = (await pedidos("ocs_da_transportadora"))[0];
    confere("pede as da transportadora do login (sem dizer qual), de 90 dias para cá", JSON.stringify(pediu) === JSON.stringify({ p_desde: dia(-90) }), pediu);
    const resumo = await pagina.$$eval("#resumoOcs .item-resumo-viagens", l => l.map(i => i.innerText.replace(/\s+/g, " ").trim()));
    confere("o resumo: as que não batem, as sem NF e os fretes sem OC com o valor", JSON.stringify(resumo) === JSON.stringify([
        "OCs anexadas 2", "⚠️ OCs que não batem 1", "🧾 OCs sem a sua NF 1", "Fretes sem OC (4) R$ 1.500,00"
    ]), resumo);
    const texto50 = await cartao("001200").innerText();
    confere("a OC que bate, com a NF", texto50.includes("✅ Bate com a OC") && texto50.includes("🧾 Sua NF: 77") && texto50.includes("1 frete"), texto50);
    const texto51 = await cartao("001100").innerText();
    confere("a que não bate diz quanto, e a NF que falta", texto51.includes("⚠️ A OC tem R$ 10,00 a mais que os fretes marcados") && texto51.includes("ainda não informada"), texto51);
    await cartao("001100").locator("summary").click();
    confere("os fretes da OC, com o cancelado avisado", (await cartao("001100").locator(".frete-oc").innerText()).includes("⚠️ cancelado"));
    await pagina.evaluate(() => carregarOcsViagens());
    confere("a recarga não fecha os fretes abertos", await cartao("001100").locator("details").evaluate(d => d.open) && !(await cartao("001200").locator("details").evaluate(d => d.open)));
    confere("os fretes sem OC, e o texto de fora nunca vira HTML", (await pagina.locator("#listaSemOc .frete-oc").count()) === 4 &&
        await pagina.evaluate(() => !window.__xss && !document.querySelector("#parteOcs img")));

    // ---------- o arquivo que não serve ----------
    await anexar({ mimeType: "image/png", buffer: Buffer.from("x") });
    confere("só PDF", await toastDiz("Escolha o PDF da OC"), await toast());
    await anexar({ buffer: Buffer.alloc(5242881) });
    confere("PDF grande demais", await toastDiz("PDF maior que 5 MB"), await toast());
    // (o erro vai para o console de propósito)
    await pagina.evaluate(() => { window.__erroConsole = console.error; console.error = () => {}; });
    await anexar({ buffer: Buffer.from("não é um pdf") });
    confere("o arquivo que não abre", await toastDiz("Não deu para ler este PDF"), await toast());
    await anexar({ buffer: pdfOc({ numero: "001200", emissao: br(dia(-1)), total: "100,00", blocos: BLOCOS }) });
    confere("a OC que já foi anexada: avisa e não abre", await toastDiz("A OC 001200 já foi anexada") && !(await pagina.isVisible("#conferenciaOc")), await toast());

    // ---------- lê e sugere ----------
    const oc = { buffer: pdfOc({ numero: "001234", emissao: br(dia(-1)), total: "1.500,00", blocos: BLOCOS }) };
    await anexar(oc);
    await painelAberto();
    const campos = await pagina.$$eval(".campo-oc input", l => l.map(c => c.value));
    confere("leu o número, a emissão e o total", JSON.stringify(campos) === JSON.stringify(["001234", dia(-1), "1.500,00"]), campos);
    const blocosPedidos = (await pedidos("sugerir_fretes_oc")).pop();
    confere("o banco recebe a data, o CRM e a ficha de cada bloco (também do partido entre as páginas)", JSON.stringify(blocosPedidos) === JSON.stringify({
        p_blocos: BLOCOS.map(({ data, crm, ficha }) => ({ data: data.split("/").reverse().join("-"), crm, ficha }))
    }), blocosPedidos);
    const itens = await pagina.$$eval(".item-oc", l => l.map(i => [i.querySelector(".situacao-oc").innerText, i.querySelector("input")?.checked ?? null]));
    confere("cada frete da OC: certo (marcado), repetido, outro dia, em outra OC e não achado", JSON.stringify(itens) === JSON.stringify([
        ["✅ achado na agenda", true], ["✅ achado na agenda", true], ["🔁 repetido: este mesmo frete já aparece nesta OC", null],
        ["⚠️ achado em outro dia: confira e marque se for este", false], ["🔒 este frete já está na OC 001200", null], ["❌ não achei este frete na agenda", null]
    ]), itens);
    confere("a soma dos marcados contra o total", (await conta()) === "2 fretes: R$ 700,00 · ⚠️ A OC tem R$ 800,00 a mais que os fretes marcados", await conta());
    await pagina.screenshot({ path: captura("viagens-oc-conferir.png"), fullPage: true });

    await pagina.evaluate(() => {
        window.__copiados = [];
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (texto) => { window.__copiados.push(texto); } } });
    });
    await pagina.click("#btnCopiarDiferencaOc");
    await esperar(pagina, () => window.__copiados.length === 1);
    const copiado = await pagina.evaluate(() => window.__copiados[0]);
    confere("📋 Copiar diferença: a conta, o que ficou sem frete e os conferidos", copiado === [
        "OC 001234: R$ 1.500,00", "Fretes conferidos (2): R$ 700,00", "Diferença: R$ 800,00 a mais na OC", "", "Na OC e sem frete marcado:",
        `- CONSTRUTORA FICTICIA, ${br(F1.data)}, CRM 900001, ficha 000101/2026 (repetido)`,
        `- OBRA EXEMPLO, ${br(dia(-5))}, CRM 900004, ficha 000104/2026 (não marcado: achado em outro dia)`,
        `- FABRICA TESTE, ${br(F5.data)}, CRM 900005, ficha 000105/2026 (já na OC 001200)`,
        `- NADA ACHADO, ${br(dia(-1))}, CRM 900009, ficha 000109-01/2026 (não achado)`, "", "Fretes conferidos:",
        `- ${br(F1.data)}, Construtora Ficticia: R$ 400,00`, `- ${br(F2.data)}, Mercado Inventado Ltda: R$ 300,00`
    ].join("\n"), copiado);

    // ---------- salva com diferença: o banco recusa e o PDF sai ----------
    await bancoDevolve("salvar_oc_transportadora", { data: null, error: { code: "P0001", message: "Um dos fretes já está na OC 001100" } });
    await pagina.click(".salvar-oc");
    confere("o banco recusou: diz por quê, o painel fica e o PDF que subiu sai", await toastDiz("Um dos fretes já está na OC 001100") && await pagina.isVisible("#conferenciaOc") &&
        await pagina.evaluate(() => window.__enviados.length === 1 && window.__removidos[0] === window.__enviados[0].caminho), await toast());
    confere("com diferença, pergunta antes", dialogos.some(texto => texto.startsWith("⚠️ A OC tem R$ 800,00 a mais que os fretes marcados. Salvar mesmo assim?")), dialogos);
    await bancoDevolve("salvar_oc_transportadora", null);

    // ---------- marca o que faltava: bate ----------
    await pagina.click('.item-oc input[data-frete="4"]');
    await pagina.click(".outros-oc summary");
    const outros = await pagina.$$eval(".outros-oc input", l => l.map(c => c.dataset.frete));
    confere("os outros sem OC: só os que a OC não sugeriu", JSON.stringify(outros) === '["6"]', outros);
    await pagina.click('.outros-oc input[data-frete="6"]');
    confere("marcou o de outro dia e o que a OC não dizia: bate, sem o Copiar diferença", (await conta()) === "4 fretes: R$ 1.500,00 · ✅ Bate com a OC" &&
        !(await pagina.isVisible("#btnCopiarDiferencaOc")), await conta());
    const quantosDialogos = dialogos.length;
    const pedidosAntes = (await pedidos("ocs_da_transportadora")).length;
    await pagina.click(".salvar-oc");
    await painelFechado();
    const gravada = (await pedidos("salvar_oc_transportadora")).pop();
    const enviado = await pagina.evaluate(() => window.__enviados.pop());
    confere("salvou a OC com os fretes, sem perguntar, e leu a lista de novo", gravada.p_oc.numero === "001234" && gravada.p_oc.total === 1500 && gravada.p_oc.emissao === dia(-1) &&
        JSON.stringify(gravada.p_fretes) === "[1,2,4,6]" && dialogos.length === quantosDialogos && (await pedidos("ocs_da_transportadora")).length === pedidosAntes + 1, gravada);
    confere("o PDF subiu na pasta da transportadora", /^1\/oc-\d+-\w+\.pdf$/.test(enviado.caminho) && gravada.p_oc.caminho === enviado.caminho && enviado.tipo === "application/pdf", enviado);

    // ---------- o PDF sem texto: à mão ----------
    await anexar({ buffer: pdfOc({ numero: "", emissao: "", total: "", blocos: [] }) });
    await painelAberto();
    confere("sem os fretes no PDF: os sem OC abertos para marcar, e falta o total", await pagina.locator(".outros-oc").evaluate(d => d.open) &&
        (await conta()) === "0 fretes: R$ 0,00 · Informe o total da OC para conferir", await conta());
    await pagina.click(".salvar-oc");
    confere("sem o número e o total não salva", await toastDiz("Informe o número e o total da OC"), await toast());
    await pagina.locator(".campo-oc input").nth(0).fill("001300");
    await pagina.locator(".campo-oc input").nth(2).fill("400");
    await pagina.click(".salvar-oc");
    confere("sem frete marcado não salva", await toastDiz("Marque os fretes desta OC"), await toast());
    await pagina.click('.outros-oc input[data-frete="1"]');
    confere("digitou o total: bate", (await conta()).endsWith("✅ Bate com a OC"), await conta());
    confere("a atualização do sistema espera a conferência", await pagina.evaluate(() => temTrabalhoAberto()));
    await pagina.click("#conferenciaOc >> text=Cancelar");
    confere("Cancelar fecha", await painelFechado() && !(await pagina.evaluate(() => temTrabalhoAberto())));

    // ---------- a OC salva ----------
    await responderPrompt(" 1234 ");
    await cartao("001100").locator("text=Informar a NF").click();
    await toastDiz("NF da OC salva");
    const comNf = (await pedidos("salvar_oc_transportadora")).pop();
    confere("🧾 Informar a NF: a mesma OC, com os mesmos fretes", comNf.p_oc.id === 51 && comNf.p_oc.nf === "1234" && comNf.p_oc.total === 90 && JSON.stringify(comNf.p_fretes) === "[8]", comNf);
    await cartao("001200").locator("text=Conferir").click();
    await painelAberto();
    confere("✏️ Conferir: os dela marcados, com os sem OC para pôr", JSON.stringify(await pagina.$$eval(".outros-oc input", l => l.map(c => [c.dataset.frete, c.checked]))) ===
        JSON.stringify([["5", true], ["1", false], ["2", false], ["4", false], ["6", false]]) && (await conta()).endsWith("✅ Bate com a OC"), await conta());
    const enviadosAntes = await pagina.evaluate(() => window.__enviados.length);
    await pagina.click('.outros-oc input[data-frete="1"]');
    await pagina.click(".salvar-oc");
    await painelFechado();
    const editada = (await pedidos("salvar_oc_transportadora")).pop();
    confere("salva de novo, sem subir o PDF outra vez", editada.p_oc.id === 50 && editada.p_oc.nf === "77" && JSON.stringify(editada.p_fretes) === "[5,1]" &&
        (await pagina.evaluate(() => window.__enviados.length)) === enviadosAntes, editada);
    const [baixado] = await Promise.all([pagina.waitForEvent("download"), cartao("001200").locator("text=Abrir o PDF").click()]);
    confere("📄 Abrir o PDF baixa com o número da OC", baixado.suggestedFilename() === "OC 001200.pdf", baixado.suggestedFilename());
    await cartao("001100").locator(".apagar-oc").click();
    await toastDiz("OC 001100 apagada");
    confere("🗑️ Apagar: pergunta, tira do banco e apaga o PDF", dialogos.some(texto => texto.startsWith("Apagar a OC 001100?")) && (await pedidos("apagar_oc_transportadora"))[0].p_id === 51 &&
        await pagina.evaluate(() => window.__removidos.includes("1/oc-51.pdf")));

    // ---------- nos cartões das viagens ----------
    await pagina.click('.aba-viagens[data-arg="viagens"]');
    const linhas = await pagina.$$eval(".viagem", l => l.map(v => [v.dataset.id, [...v.querySelectorAll(".linha-cobranca-viagem, .linha-oc-viagem")].map(p => p.innerText.replace(/\s+/g, " ").trim()).join(" | ")]));
    confere("cada viagem: o ✅ Já cobrei com o frete do cliente, a OC com o da W Rental, e a cancelada sem nada", JSON.stringify(linhas) === JSON.stringify([
        ["10", "🧾 Cobrança do cliente: ainda não marcada ✅ Já cobrei"], ["11", `🧾 Cobrança do cliente: ✅ cobrado em ${br(dia(0))} · NF 900 Desfazer`],
        ["12", "📄 OC: ainda sem OC"], ["5", "📄 OC: 001200"], ["13", ""]
    ]), linhas);
    await viagem(10).scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("viagens-cobranca.png") });
    await responderPrompt(null);
    await viagem(10).locator(".btn-cobranca-viagem").click();
    confere("Cancelar na pergunta da NF: não marca", (await pedidos("marcar_frete_cobrado")).length === 0);
    await responderPrompt("901");
    await viagem(10).locator(".btn-cobranca-viagem").click();
    await toastDiz("Frete marcado como cobrado");
    await viagem(11).locator(".btn-cobranca-viagem").click();
    await toastDiz("Frete desmarcado");
    const marcas = await pedidos("marcar_frete_cobrado");
    confere("✅ Já cobrei com a NF, e o Desfazer", JSON.stringify(marcas) === JSON.stringify([
        { p_agendamento_id: 10, p_cobrado: true, p_nf: "901" }, { p_agendamento_id: 11, p_cobrado: false, p_nf: "" }
    ]), marcas);
    await bancoDevolve("marcar_frete_cobrado", { data: null, error: { message: "caiu" } });
    await viagem(10).locator(".btn-cobranca-viagem").click();
    confere("não deu para marcar: avisa e o botão volta", await toastDiz("Não deu para marcar") && await viagem(10).locator(".btn-cobranca-viagem").isEnabled(), await toast());

    await pagina.click("#btnFiltrosViagens");
    const opcoes = await pagina.$$eval('[data-grupo="cobranca"] label', l => l.map(r => [...r.querySelectorAll("span")].map(s => s.textContent).join(" ")));
    confere("⚙️ Filtros: o grupo 🧾 Cobrança com quantas viagens", JSON.stringify(opcoes) === JSON.stringify([
        "(Selecionar tudo)", "A cobrar do cliente (1)", "Já cobrado do cliente (1)", "W Rental sem OC (1)", "W Rental com OC (1)", "Não precisa (cancelada ou ainda não feita) (1)"
    ]), opcoes);
    await pagina.locator('[data-grupo="cobranca"] label', { hasText: "(Selecionar tudo)" }).click();
    await pagina.locator('[data-grupo="cobranca"] label', { hasText: "A cobrar do cliente" }).click();
    const filtradas = await pagina.$$eval(".viagem", l => l.map(v => v.dataset.id));
    confere("filtra as que faltam cobrar", JSON.stringify(filtradas) === '["10"]' && (await pagina.innerText("#textoFiltrandoViagens")) === "Filtrando: cobrança: A cobrar do cliente", filtradas);
    const excel = await pagina.evaluate((viagens) => linhasExcelViagens(viagens, dataISO(0)).map(linha => linha["Cobrança"]), VIAGENS.viagens);
    confere("📥 Excel: a coluna Cobrança", JSON.stringify(excel) === JSON.stringify(["", `Cliente cobrado em ${br(dia(0))} · NF 900`, "", "OC 001200", ""]), excel);

    // ---------- as contas que a tela não mostrou ----------
    const contas = await pagina.evaluate(([hoje, amanha]) => {
        const cobranca = { cobrados: new Map([[1, {}]]), ocDoFrete: new Map() };
        const dividido = { id: 1, data: hoje, frete: 10, frete_conta: "dividido", fatura_cliente: true };
        const bloco = { cliente: "ALFA", crm: "1", ficha: "2", data: hoje };
        const igual = (id) => ({ bloco: 0, frete: { id, data: hoje, cliente: "Alfa" }, ficha: true, crm: true, oc: null });
        return [
            situacaoCobrancaViagem(dividido, cobranca, hoje), situacaoCobrancaViagem({ ...dividido, id: 2 }, cobranca, hoje),
            situacaoCobrancaViagem({ ...dividido, id: 3, data: amanha }, cobranca, hoje),
            atribuirFretesOc([bloco], [igual(1), igual(2)])[0].situacao, atribuirFretesOc([bloco, bloco], [igual(1), igual(2), { ...igual(1), bloco: 1 }, { ...igual(2), bloco: 1 }]).map(i => i.situacao + i.frete.id).join(),
            dataIsoOc("31/02/2026"), contaDaOc(0.3, [{ valor: 0.1 }, { valor: 0.2 }, { valor: null }])
        ];
    }, [dia(0), dia(1)]);
    confere("dividido: falta o cliente, depois a OC; a futura não precisa; dois fretes iguais (um bloco: conferir; dois: um para cada); data que não existe; centavos", JSON.stringify(contas) === JSON.stringify([
        "sem-oc", "cobrar", "nao-precisa", "mais-de-um", "certo1,certo2", "", { soma: 0.3, diferenca: 0, semValor: 1, bate: true }
    ]), contas);

    // ---------- sem o SQL, com falha e o admin ----------
    await pagina.evaluate(() => limparFiltrosViagens());
    await bancoDevolve("ocs_da_transportadora", { data: null, error: { code: "PGRST202", message: "Could not find the function" } });
    await pagina.evaluate(async () => { ocsViagens = null; await carregarOcsViagens(); mostrarAbaViagens("ocs"); });
    confere("sem o SQL: a aba avisa e os cartões ficam como eram", (await pagina.innerText("#avisoOcs")).includes("Falta rodar no Supabase") && !(await pagina.isVisible("#conteudoOcs")) &&
        (await pagina.locator(".linha-cobranca-viagem, .linha-oc-viagem").count()) === 0);
    await bancoDevolve("ocs_da_transportadora", { data: null, error: { code: "XX000", message: "caiu" } });
    await pagina.evaluate(() => carregarOcsViagens());
    confere("falhou: avisa", (await pagina.innerText("#avisoOcs")).includes("Não deu para carregar as ordens de compra"));
    await bancoDevolve("ocs_da_transportadora", null);
    await pagina.click('.aba-viagens[data-arg="ocs"]');
    confere("tocar na aba de novo tenta outra vez", await esperar(pagina, () => document.querySelectorAll(".oc-viagens").length === 2));
    await pagina.evaluate(async () => { adminNaPaginaViagens = true; removerLocal(CHAVE_VER_COMO_VIAGENS); await carregarOcsViagens(); });
    confere("o admin sem escolher: pede para escolher", (await pagina.innerText("#avisoOcs")).includes("Escolha uma transportadora acima"));
    await pagina.evaluate(async () => { await prepararVerComoViagens(); $("viagensVerComoSelect").value = "1"; trocarVerComoViagens(); });
    confere("escolheu: pede a dela", await esperar(pagina, () => document.querySelectorAll(".oc-viagens").length === 2) && (await pedidos("ocs_da_transportadora")).pop().p_transportadora_id === 1);
    await cartao("001200").locator("text=Conferir").click();
    await pagina.evaluate(() => trocarVerComoViagens());
    confere("trocar com a conferência aberta: pergunta e fecha", dialogos.some(texto => texto.startsWith("A conferência da OC aberta será fechada")) && await painelFechado());
    await pagina.evaluate(() => { console.error = window.__erroConsole; });
}, { esperar: ".card-viagens" });
