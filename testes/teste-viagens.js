// Login da transportadora: a página "Viagens" (viagens.html). As viagens do mês pela função
// viagens_transportadora (o período do mês, ◀ e ▶), o resumo (viagens, o frete por conta da W Rental
// e do cliente, o total e as sem canhoto; a cancelada não conta), cada viagem (o frete e quem paga, o
// ⚠️ Sem canhoto, o 💳 card com o frete da W Rental ou dividido, o motorista ou "ainda sem motorista",
// contato com Ligar e WhatsApp), os motoristas dela e quem tem login, o ⚙️ Filtros (as caixinhas do
// tipo, do motorista, de quem é o frete, do card e do canhoto, quantas tem cada opção, o que está filtrando e o
// Limpar; antes do SQL do card, nada de card), o 👷 Motorista de hoje em diante numa lista para passar
// o serviço (pergunta, chama a passar_servico_motorista e recarrega; sem o SQL, avisa e volta ao de
// antes; o motorista fora do cadastro dela), o 🚫 frete frustrado que o motorista registrou (o motivo e
// quando), texto de fora nunca vira HTML, as
// fotos (só baixam ao abrir; a transportadora põe 📷 e 📝, não a NF, e apaga só as dela; a coleta
// não tem o 📝; a de carregar a põe Em rota, em qualquer dia), o 📥 Excel,
// a recarga pelo aviso da agenda, os avisos (sem o SQL, sem internet, login sem transportadora), o
// "Ver como" do admin e o celular (a 1ª carga do mês de agora abre no dia de hoje; a recarga não
// rola de novo). Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma imagem PNG pequena de verdade (o envio reduz e vira JPEG)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");
const arquivo = (nome) => ({ name: nome, mimeType: "image/png", buffer: PNG });

const VIAGENS = [
    // já feita, por conta da W Rental, sem o canhoto: ⚠️
    { id: 1, data: dia(-1), horario: "08:00", tipo: "Entrega", status: "Concluído", plataforma: "WAE18R001", cliente: "Construtora Alfa", motorista: "João Silva",
        destino_nome: "Obra Alfa", destino_endereco: "Rua X, 10, Brusque/SC", contato: "Carlos (47) 99999-1234", obs_entrega: "Portão 3\nfalar com a segurança",
        frete: 650, frete_conta: "nossa", card: "C-1001", nf_remessa: "12345", referencia: "OC 77" },
    // cancelada: fica na lista, sem contar e sem fotos
    { id: 4, data: dia(-1), horario: "10:00", tipo: "Entrega", status: "Cancelado", plataforma: "WAD16011", cliente: "Epsilon", motorista: "João Silva", frete: 300, frete_conta: "nossa", card: null },
    // hoje, por conta do cliente, com o canhoto; o cliente e o link vêm de fora
    { id: 2, data: dia(0), horario: "CONFIRMAR", tipo: "Entrega", status: "Confirmado", plataforma: "WTE14L039", cliente: "<img src=x onerror=window.__xss=1>Gama",
        motorista: "Pedro Souza", destino_nome: "Obra Gama", link_destino: "javascript:window.__xss=1", frete: 400, frete_conta: "cliente", card: null },
    // depois, dividido, ainda sem motorista
    { id: 3, data: dia(2), horario: "07:30", tipo: "Coleta", status: "A confirmar", plataforma: "WTE8C15", cliente: "Diagonal", motorista: "",
        origem_nome: "Diagonal Tecidos", origem_endereco: "Rua C, 10 - Centro, Gaspar - SC", frete: 900, frete_conta: "dividido", frete_nossa: 600, card: null },
    // sem o valor do frete
    { id: 5, data: dia(2), horario: "13:00", tipo: "Transferência", status: "Confirmado", plataforma: "WAD16010", cliente: "Delta", motorista: "João Silva",
        origem_nome: "Obra 1", destino_nome: "Obra 2", contato_origem: "Paulo 47 99111-2222", contato: "Rita", frete: null, card: null }
];

const RESPOSTA = {
    transportadora: { id: 1, nome: "Trans A" },
    motoristas: [{ id: 7, nome: "João Silva", login: true }, { id: 8, nome: "Pedro Souza", login: false }],
    viagens: VIAGENS
};

// o login dos testes é o "u1": só a foto 22 é dele
const FOTOS = [
    { id: 21, agendamento_id: 2, tipo: "canhoto", caminho: "2/canhoto-1.jpg", usuario: "u2", email: "pedro@motoristas.com", criado_em: `${dia(0)}T14:32:00Z` },
    { id: 22, agendamento_id: 2, tipo: "maquina", caminho: "2/maquina-1.jpg", usuario: "u1", email: "t@t", criado_em: `${dia(0)}T14:40:00Z` }
];

// "AAAA-MM" -> o que a página pede ao banco
const periodo = (mes) => {
    const [ano, numero] = mes.split("-").map(Number);
    return { p_de: `${mes}-01`, p_ate: `${mes}-${String(new Date(ano, numero, 0).getDate()).padStart(2, "0")}` };
};
const mesAnterior = (mes) => {
    const [ano, numero] = mes.split("-").map(Number);
    const data = new Date(ano, numero - 2, 1);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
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

abrirPagina("viagens.html", { "rpc:viagens_transportadora": RESPOSTA, fotos_entregas: FOTOS, "rpc:servico_em_rota": { status: "Em rota", mudou: true } }, async ({ pagina, confere, erros, dialogos }) => {

    const mes = dia(0).slice(0, 7);
    const pedidos = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").map(([, args]) => args));
    const cartao = (id) => pagina.locator(`.viagem[data-id="${id}"]`);
    const ids = () => pagina.$$eval(".viagem", cartoes => cartoes.map(c => c.dataset.id));
    const resumo = () => pagina.$$eval("#resumoViagens .item-resumo-viagens", itens => itens.map(item =>
        [item.querySelector(".rotulo-resumo-viagens").textContent, item.querySelector(".valor-resumo-viagens").textContent]));

    // ---------- a página ----------
    confere("título da página", (await pagina.title()) === "Viagens");
    confere("pede as viagens do mês, sem escolher a transportadora (o banco usa a do login)", JSON.stringify(await pedidos()) === JSON.stringify([periodo(mes)]), await pedidos());
    confere("o mês na barra e a transportadora no alto", (await pagina.inputValue("#viagensMes")) === mes && (await pagina.innerText("#viagensQuem")) === "Trans A");
    confere("o Ver como é só do admin", !(await pagina.isVisible("#viagensVerComo")));
    confere("no computador, a lista abre no alto (não rola até hoje)", await pagina.evaluate(() => rolouParaHojeViagens && scrollY === 0));
    confere("as viagens por dia, hoje em destaque", JSON.stringify(await ids()) === '["1","4","2","3","5"]' &&
        (await pagina.locator(".dia-viagens").count()) === 3 && (await pagina.locator(".dia-viagens.dia-hoje .viagem").count()) === 1, await ids());

    // a lista não espera as fotos: as contagens (e o ⚠️) entram quando elas chegam
    await esperar(pagina, () => document.querySelector('.fotos-viagem[data-agendamento="2"] .contagem-fotos-viagem')?.textContent === "📷 1 · 📝 1");
    const contagens = await pagina.$$eval(".fotos-viagem", blocos => blocos.map(b => [b.dataset.agendamento, b.querySelector(".contagem-fotos-viagem").textContent]));
    confere("quantas fotos cada viagem tem (a cancelada fica sem o bloco)",
        JSON.stringify(contagens) === JSON.stringify([["1", "Nenhuma foto ainda"], ["2", "📷 1 · 📝 1"], ["3", "Nenhuma foto ainda"], ["5", "Nenhuma foto ainda"]]), contagens);
    confere("as imagens só baixam ao abrir as fotos da viagem", (await pagina.locator(".foto-entrega").count()) === 0);

    confere("o resumo: a cancelada não conta, a W Rental e o cliente separados", JSON.stringify(await resumo()) === JSON.stringify([
        ["Viagens (+ 1 cancelada)", "4"], ["Por conta da W Rental", "R$ 1.250,00"], ["Por conta do cliente", "R$ 700,00"],
        ["Total dos fretes", "R$ 1.950,00"], ["⚠️ Sem canhoto", "1"], ["💳 Sem card", "2"]
    ]), await resumo());
    confere("avisa a viagem sem o valor do frete", (await pagina.innerText("#resumoViagens .nota-resumo-viagens")).startsWith("1 viagem sem o valor do frete"),
        await pagina.innerText("#resumoViagens .nota-resumo-viagens"));
    await pagina.evaluate(() => desenharResumoViagens([1, 2].map(id => ({ id, data: dataISO(0), tipo: "Entrega", status: "Confirmado", frete: null })), dataISO(0)));
    const semValorDuas = await pagina.innerText("#resumoViagens .nota-resumo-viagens");
    await pagina.evaluate(() => desenharViagens());
    confere("duas sem o valor do frete: no plural", semValorDuas.startsWith("2 viagens sem o valor do frete"), semValorDuas);

    const fretes = await pagina.$$eval(".viagem", cartoes => cartoes.map(c => c.querySelector(".frete-viagem").textContent));
    confere("o frete de cada viagem e quem paga", JSON.stringify(fretes) === JSON.stringify([
        "R$ 650,00 · por conta da W Rental", "R$ 300,00 · por conta da W Rental", "R$ 400,00 · por conta do cliente",
        "R$ 900,00 · W Rental R$ 600,00 + cliente R$ 300,00", "Frete não informado"
    ]), fretes);
    const semCanhoto = await pagina.$$eval(".viagem.sem-canhoto", cartoes => cartoes.map(c => c.dataset.id));
    confere("⚠️ Sem canhoto só na entrega já feita sem o 📝 (a de hoje tem; a cancelada e a coleta não precisam)",
        JSON.stringify(semCanhoto) === '["1"]' && (await cartao(1).locator(".selo-sem-canhoto").count()) === 1, semCanhoto);

    const texto1 = await cartao(1).innerText();
    confere("a viagem: máquina, cliente, motorista, saída e entrega, contato, observação, NF e referência",
        ["WAE18R001", "Construtora Alfa", "João Silva", "W Rental", "Obra Alfa", "Rua X, 10, Brusque/SC", "Carlos (47) 99999-1234",
            "Portão 3\nfalar com a segurança", "remessa 12345", "OC 77"].every(texto => texto1.includes(texto)), texto1);
    confere("📞 Ligar e 💬 WhatsApp do contato", (await cartao(1).locator('a[href="tel:+5547999991234"]').count()) === 1 &&
        (await cartao(1).locator('a[href="https://wa.me/5547999991234"]').count()) === 1);
    confere("o 📍 Mapa busca o endereço", (await cartao(1).locator(".link-mapa-viagem").getAttribute("href")).startsWith("https://www.google.com/maps/search/?api=1&query=Rua"));
    const passada = await pagina.evaluate(() => linhaMotoristaViagem({ id: 9, data: "2020-01-02", status: "Confirmado", motorista: "" }, dataISO(0)).innerText);
    confere("a que já passou, sem motorista: diz que ainda não tem", passada.includes("ainda sem motorista"), passada);
    const cards = await pagina.$$eval(".viagem", cartoes => cartoes.map(c => [c.dataset.id, c.querySelector(".linha-card-viagem, .sem-card-viagem")?.innerText || ""]));
    confere("💳 o card só com o frete da W Rental ou dividido: o número, ou ainda sem card (o do cliente e a cancelada não têm)", JSON.stringify(cards) === JSON.stringify([
        ["1", "💳 Card: C-1001"], ["4", ""], ["2", ""], ["3", "💳 Card: ainda sem card"], ["5", "💳 Card: ainda sem card"]
    ]) && JSON.stringify(await pagina.$$eval(".viagem.sem-card", l => l.map(c => c.dataset.id))) === '["3","5"]', cards);
    confere("cancelada: apagada", await cartao(4).evaluate(c => c.classList.contains("cancelada")));
    confere("texto de fora nunca vira HTML", await pagina.evaluate(() => !window.__xss && !document.querySelector(".viagem img")) &&
        (await cartao(2).innerText()).includes("<img src=x onerror=window.__xss=1>Gama"));
    confere("link estranho não vira link", (await pagina.locator('.viagem a[href^="javascript"]').count()) === 0);
    const motoristas = await pagina.$$eval("#motoristasViagens .motorista-viagens", l => l.map(m => m.textContent));
    confere("os motoristas dela e quem tem login", JSON.stringify(motoristas) === JSON.stringify(["João Silva 🔑 tem login", "Pedro Souza · sem login"]), motoristas);
    await pagina.screenshot({ path: captura("viagens.png"), fullPage: true });

    // ---------- ⚙️ Filtros (caixinhas, como na agenda) ----------
    const painel = "#painelFiltrosViagens";
    const grupo = (id) => pagina.locator(`${painel} [data-grupo="${id}"]`);
    const opcao = (id, texto) => grupo(id).locator("label", { hasText: texto }).locator("input");
    const linhas = (id) => grupo(id).locator("label").evaluateAll(l => l.map(r => [...r.querySelectorAll("span")].map(s => s.textContent).join(" ")));
    const botaoFiltros = () => pagina.innerText("#btnFiltrosViagens");
    const filtrando = () => pagina.innerText("#textoFiltrandoViagens");
    confere("o ⚙️ Filtros começa fechado e sem filtrar", !(await pagina.isVisible(painel)) && (await botaoFiltros()) === "⚙️ Filtros ▾" &&
        !(await pagina.isVisible("#viagensFiltrando")), await botaoFiltros());
    await pagina.click("#btnFiltrosViagens");
    const grupos = await pagina.$$eval(`${painel} .grupo-filtro-viagens`, l => l.map(g => [g.dataset.grupo, g.querySelector("legend").textContent]));
    confere("aberto: os grupos de caixinhas (tipo, motorista, frete, card e canhoto)", JSON.stringify(grupos) === JSON.stringify([
        ["tipo", "📦 Tipo de viagem"], ["motorista", "👷 Motorista"], ["conta", "💰 Frete por conta de"], ["card", "💳 Card"], ["canhoto", "📝 Canhoto assinado"]
    ]), grupos);
    confere("os motoristas com quantas viagens cada um, e as sem motorista", JSON.stringify(await linhas("motorista")) === JSON.stringify([
        "(Selecionar tudo)", "João Silva (3)", "Pedro Souza (1)", "(Sem motorista) (1)"
    ]), await linhas("motorista"));

    await opcao("motorista", "(Selecionar tudo)").click();
    confere("(Selecionar tudo) desmarcado: nenhuma viagem, e o botão e a linha dizem", (await ids()).length === 0 &&
        (await botaoFiltros()) === "⚙️ Filtros (1) ▾" && (await filtrando()) === "Filtrando: motorista: nenhum", [await botaoFiltros(), await filtrando()]);
    await opcao("motorista", "Pedro Souza").click();
    confere("só o Pedro: as dele, e o resumo segue", JSON.stringify(await ids()) === '["2"]' && (await resumo())[0][1] === "1" && (await resumo())[2][1] === "R$ 400,00" &&
        (await filtrando()) === "Filtrando: motorista: Pedro Souza", [await ids(), await filtrando()]);
    confere("marcar não fecha o painel", await pagina.isVisible(painel));
    await opcao("motorista", "(Sem motorista)").click();
    confere("Pedro + (Sem motorista); o (Selecionar tudo) fica no meio-termo", JSON.stringify(await ids()) === '["2","3"]' &&
        (await filtrando()) === "Filtrando: motorista: Pedro Souza + (Sem motorista)" && await opcao("motorista", "(Selecionar tudo)").evaluate(c => c.indeterminate), await filtrando());
    await opcao("motorista", "João Silva").click();
    confere("tudo marcado de novo: o grupo não filtra", (await ids()).length === 5 && (await botaoFiltros()) === "⚙️ Filtros ▾" && !(await pagina.isVisible("#viagensFiltrando")));

    // o tipo: todos os tipos do cadastro, como na agenda (o "Coleta" também está no "Entrega/Coleta": começa com)
    const tiposEsperados = await pagina.evaluate(() => ["(Selecionar tudo)", ...TIPOS.map(tipo =>
        `${rotuloTipo(tipo)} (${({ [TIPO_ENTREGA]: 3, [TIPO_COLETA]: 1, [TIPO_TRANSFERENCIA_OBRAS]: 1 })[tipo] || 0})`)]);
    confere("o tipo: todos os tipos do cadastro, na ordem do formulário e com o nome da tela, com quantas viagens cada um",
        JSON.stringify(await linhas("tipo")) === JSON.stringify(tiposEsperados) && tiposEsperados.includes("Transferência entre obras (1)"), await linhas("tipo"));
    await opcao("tipo", "(Selecionar tudo)").click();
    await opcao("tipo", /^Coleta/).click();
    confere("só a coleta: a lista, o botão e a linha dizem", JSON.stringify(await ids()) === '["3"]' &&
        (await botaoFiltros()) === "⚙️ Filtros (1) ▾" && (await filtrando()) === "Filtrando: tipo: Coleta", [await ids(), await filtrando()]);
    await opcao("tipo", "Transferência entre obras").click();
    confere("coleta + transferência entre obras", JSON.stringify(await ids()) === '["3","5"]' &&
        (await filtrando()) === "Filtrando: tipo: Coleta + Transferência entre obras", [await ids(), await filtrando()]);
    confere("as quantas de cada motorista seguem o tipo", JSON.stringify(await linhas("motorista")) === JSON.stringify([
        "(Selecionar tudo)", "João Silva (1)", "Pedro Souza (0)", "(Sem motorista) (1)"
    ]), await linhas("motorista"));
    await opcao("tipo", "(Selecionar tudo)").click();
    confere("o tipo tudo marcado de novo: não filtra", (await ids()).length === 5 && (await botaoFiltros()) === "⚙️ Filtros ▾");

    // cada opção sozinha: desmarca tudo, marca ela, olha a lista e marca tudo de novo
    const sozinha = {};
    for(const [id, textos] of [["conta", ["W Rental", "Dividido", "Cliente"]], ["card", ["Sem card", "Com card", "Não precisa"]], ["canhoto", ["Sem canhoto", "Com canhoto", "Não precisa"]]]){
        for(const texto of textos){
            await opcao(id, "(Selecionar tudo)").click();
            await opcao(id, texto).click();
            sozinha[`${id}: ${texto}`] = (await ids()).join(",");
            await opcao(id, "(Selecionar tudo)").click();
        }
    }
    confere("cada opção: de quem é o frete, o card (a cancelada e a do cliente não precisam) e o canhoto (a coleta, a cancelada e a de depois não precisam)", JSON.stringify(sozinha) === JSON.stringify({
        "conta: W Rental": "1,4,5", "conta: Dividido": "3", "conta: Cliente": "2",
        "card: Sem card": "3,5", "card: Com card": "1", "card: Não precisa": "4,2",
        "canhoto: Sem canhoto": "1", "canhoto: Com canhoto": "2", "canhoto: Não precisa": "4,3,5"
    }), sozinha);

    await opcao("card", "(Selecionar tudo)").click();
    await opcao("card", "Sem card").click();
    confere("as quantas de cada motorista seguem os outros grupos", JSON.stringify(await linhas("motorista")) === JSON.stringify([
        "(Selecionar tudo)", "João Silva (1)", "Pedro Souza (0)", "(Sem motorista) (1)"
    ]), await linhas("motorista"));
    await opcao("canhoto", "(Selecionar tudo)").click();
    await opcao("canhoto", "Não precisa").click();
    confere("dois grupos juntos: o botão conta e a linha diz os dois", JSON.stringify(await ids()) === '["3","5"]' && (await botaoFiltros()) === "⚙️ Filtros (2) ▾" &&
        (await filtrando()) === "Filtrando: card: Sem card · canhoto: Não precisa", [await ids(), await filtrando()]);
    confere("o resumo segue os filtros", (await resumo())[0][1] === "2" && (await resumo())[5][1] === "2", await resumo());
    await pagina.screenshot({ path: captura("viagens-filtros.png") });
    await pagina.click("h2");
    confere("clicar fora fecha o painel e o filtro fica", !(await pagina.isVisible(painel)) && JSON.stringify(await ids()) === '["3","5"]');
    await pagina.click(".btn-limpar-filtros-viagens");
    confere("× Limpar filtros: todas de novo", (await ids()).length === 5 && (await botaoFiltros()) === "⚙️ Filtros ▾" && !(await pagina.isVisible("#viagensFiltrando")));

    const regras = await pagina.evaluate(() => {
        const todos = ["a", "b", "c"];
        const semA = marcarOpcaoFiltroViagens(null, "a", false, todos);
        return {
            semA: [...semA],
            deVolta: marcarOpcaoFiltroViagens(semA, "a", true, todos),
            marcado: motoristasDasViagens([], [], new Set(["Zeca"])),
            antesDoSql: viagensFiltradas([{ id: 9, tipo: "Entrega", frete: 100, frete_conta: "nossa" }], { marcados: { card: new Set(["com"]) }, fotos: new Map(), hoje: "2026-01-01" }).length,
            grupos: gruposFiltroVisiveis([{ id: 9 }]).map(g => g.id)
        };
    });
    confere("desmarcar guarda os marcados, tudo marcado volta a não filtrar, o motorista marcado fica na lista, e antes do SQL do card o grupo do card some e não esconde nada",
        JSON.stringify(regras) === JSON.stringify({ semA: ["b", "c"], deVolta: null, marcado: ["Zeca"], antesDoSql: 1, grupos: ["tipo", "motorista", "conta", "canhoto"] }), regras);

    // ---------- passar o serviço: a lista do 👷 Motorista (viagens-passar.js e passar-servico.js) ----------
    const passados = () => pagina.evaluate(() => window.__rpcs.filter(([nome]) => nome === "passar_servico_motorista").map(([, args]) => args));
    const listaMotorista = (id) => cartao(id).locator(".select-motorista-viagem");
    const comLista = await pagina.$$eval(".viagem", l => l.filter(c => c.querySelector(".select-motorista-viagem")).map(c => c.dataset.id));
    confere("de hoje em diante (sem a cancelada e a de ontem), o motorista é uma lista", JSON.stringify(comLista) === '["2","3","5"]', comLista);
    const lista3 = await listaMotorista(3).evaluate(s => ({ valor: s.value, opcoes: [...s.options].map(o => o.textContent), destaque: s.closest(".linha-viagem").classList.contains("sem-motorista-viagem") }));
    confere("a lista: (sem motorista) e os motoristas dela; a sem motorista fica em destaque", JSON.stringify(lista3) === JSON.stringify({
        valor: "", opcoes: ["(sem motorista)", "João Silva", "Pedro Souza"], destaque: true
    }), lista3);
    confere("a com motorista mostra o dela", (await listaMotorista(5).inputValue()) === "7", await listaMotorista(5).inputValue());
    let cargasAntes = (await pedidos()).length;
    await listaMotorista(3).selectOption("8");
    await esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length > n, cargasAntes);
    confere("escolher o motorista: pergunta, passa o serviço e recarrega", dialogos.includes("Passar este serviço para Pedro Souza?") &&
        JSON.stringify(await passados()) === JSON.stringify([{ p_agendamento_id: 3, p_motorista_id: 8 }]) && (await pagina.innerText("#toast")).includes("Serviço passado para Pedro Souza"), await passados());
    cargasAntes = (await pedidos()).length;
    await listaMotorista(5).selectOption("");
    await esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length > n, cargasAntes);
    confere("(sem motorista): deixa só com a transportadora", dialogos.includes("Deixar este serviço sem motorista?") &&
        JSON.stringify((await passados())[1]) === JSON.stringify({ p_agendamento_id: 5, p_motorista_id: null }), await passados());
    await pagina.evaluate(() => {
        window.__rpcAntesDoSql = supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => nome === "passar_servico_motorista"
            ? { data: null, error: { code: "PGRST202", message: "Could not find the function public.passar_servico_motorista" } }
            : window.__rpcAntesDoSql(nome, args);
    });
    await listaMotorista(2).selectOption("7");
    await esperar(pagina, () => document.getElementById("toast").innerText.includes("Falta rodar"));
    confere("sem o SQL: avisa o que falta e a lista volta ao de antes", (await pagina.innerText("#toast")).includes("Falta rodar no Supabase o SQL de passar o serviço") &&
        (await listaMotorista(2).inputValue()) === "8" && !(await listaMotorista(2).isDisabled()), await pagina.innerText("#toast"));
    await pagina.evaluate(() => { supabaseClient.rpc = window.__rpcAntesDoSql; });
    // (a falha vai para o console de propósito: não conta como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[serviço]")));
    const fora = await pagina.evaluate(() => {
        const lista = linhaMotoristaViagem({ id: 9, data: dataISO(0), status: "Confirmado", motorista: "Zé de Fora" }, dataISO(0)).querySelector("select");
        return { valor: lista.value, desligada: lista.selectedOptions[0].disabled, texto: lista.selectedOptions[0].textContent };
    });
    confere("motorista fora do cadastro dela: aparece, sem dar para escolher de novo", fora.valor === "fora" && fora.desligada && fora.texto === "Zé de Fora", fora);
    const antesDoSql = await pagina.evaluate(() => {
        const viagem = { id: 9, tipo: "Entrega", frete: 100, frete_conta: "nossa" };
        return { semCard: semCardViagem(viagem), resumo: resumoViagens([viagem], new Map(), "2026-01-01").comCardNoBanco };
    });
    confere("antes do SQL do card (a viagem vem sem a chave card): não conta como sem card e o resumo não mostra", !antesDoSql.semCard && !antesDoSql.resumo, antesDoSql);
    const frustrado = await pagina.evaluate(() => {
        const base = { id: 9, data: dataISO(0), horario: "08:00", tipo: "Entrega", status: "Confirmado", motorista: "João Silva" };
        const com = cartaoViagem({ ...base, frustrado_motivo: "<b>Obra</b> fechada", frustrado_em: "2026-01-05T13:05:00Z" }, dataISO(0)).querySelector(".linha-frustrado-viagem");
        return { texto: com?.innerText, html: com?.innerHTML.includes("<b>"), sem: !!cartaoViagem({ ...base, frustrado_motivo: null }, dataISO(0)).querySelector(".linha-frustrado-viagem") };
    });
    confere("🚫 o frete frustrado que o motorista registrou: o motivo e quando (texto, nunca HTML); sem registro, nada", !!frustrado.texto &&
        frustrado.texto.startsWith("🚫 Frete frustrado: <b>Obra</b> fechada (registrado em 05/01/2026 ") && !frustrado.html && !frustrado.sem, frustrado);

    // ---------- 📥 Excel (a planilha simulada guarda as linhas e o nome do arquivo) ----------
    await pagina.evaluate(() => {
        window.XLSX = {
            utils: { json_to_sheet: (linhas) => { window.__linhasExcel = linhas; return {}; }, encode_col: (i) => String.fromCharCode(65 + i), book_new: () => ({}), book_append_sheet: () => {} },
            writeFile: (livro, nome) => { window.__arquivoExcel = nome; }
        };
    });
    await pagina.click("#btnExcelViagens");
    await esperar(pagina, () => !!window.__arquivoExcel);
    const excel = await pagina.evaluate(() => ({ nome: window.__arquivoExcel, linhas: window.__linhasExcel }));
    const linhaExcel = (maquina) => excel.linhas.find(linha => linha["Equipamento"] === maquina) || {};
    confere("📥 Excel: o nome do arquivo com a transportadora e o mês", excel.nome === `Viagens Trans A ${mes}.xlsx`, excel.nome);
    confere("📥 Excel: uma linha por viagem e a do total", excel.linhas?.length === 6 && excel.linhas[5]["Dia"] === "Total", excel.linhas?.length);
    confere("📥 Excel: o frete e quem paga", linhaExcel("WTE8C15")["Frete (R$)"] === 900 && linhaExcel("WTE8C15")["Por conta de"] === "Dividido" &&
        linhaExcel("WTE8C15")["W Rental (R$)"] === 600 && linhaExcel("WTE8C15")["Cliente (R$)"] === 300, linhaExcel("WTE8C15"));
    confere("📥 Excel: o card das viagens da W Rental", linhaExcel("WAE18R001")["Card"] === "C-1001" && linhaExcel("WTE14L039")["Card"] === "" && linhaExcel("WTE8C15")["Card"] === "",
        [linhaExcel("WAE18R001")["Card"], linhaExcel("WTE14L039")["Card"]]);
    confere("📥 Excel: o canhoto que falta", linhaExcel("WAE18R001")["Canhoto"] === "Falta" && linhaExcel("WTE14L039")["Canhoto"] === "Ok" && linhaExcel("WTE8C15")["Canhoto"] === "");
    confere("📥 Excel: a cancelada fica, sem frete", linhaExcel("WAD16011")["Status"] === "Cancelado" && linhaExcel("WAD16011")["Frete (R$)"] === null, linhaExcel("WAD16011"));
    const total = excel.linhas[5];
    confere("📥 Excel: o total sem a cancelada", total["Frete (R$)"] === 1950 && total["W Rental (R$)"] === 1250 && total["Cliente (R$)"] === 700, total);

    // ---------- as fotos ----------
    await cartao(2).locator(".btn-ver-fotos-viagem").click();
    await esperar(pagina, () => document.querySelectorAll('.fotos-viagem[data-agendamento="2"] .foto-entrega').length === 2);
    const botoes = (await cartao(2).locator(".btn-foto-viagem").allTextContents()).map(texto => texto.trim());
    confere("aberta: um 📷 por momento da máquina e o 📝 (a NF é o escritório que põe)",
        JSON.stringify(botoes) === JSON.stringify(["📷 Carregando na W Rental", "📷 Descarregando no cliente", "📝 Canhoto assinado"]), botoes);
    confere("🗑️ só na foto que o login mandou", (await cartao(2).locator('.grupo-fotos[data-tipo="maquina"] .btn-apagar-foto').count()) === 1 &&
        (await cartao(2).locator('.grupo-fotos[data-tipo="canhoto"] .btn-apagar-foto').count()) === 0);
    confere("as outras viagens continuam fechadas", (await pagina.locator(".foto-entrega").count()) === 2);

    await cartao(1).locator(".btn-ver-fotos-viagem").click();
    await pagina.setInputFiles('.fotos-viagem[data-agendamento="1"] .foto-canhoto input', arquivo("canhoto.png"));
    await esperar(pagina, () => window.__enviados.length === 1 && !document.querySelector(".viagem.sem-canhoto"));
    const enviado = await pagina.evaluate(() => ({ arquivo: window.__enviados[0], linha: window.__gravados.filter(g => g.tabela === "fotos_entregas").pop() }));
    confere("📝 o canhoto sobe na pasta da viagem", /^1\/canhoto-/.test(enviado.arquivo?.caminho) && enviado.arquivo.tipo === "image/jpeg" &&
        enviado.linha?.dados.agendamento_id === 1 && enviado.linha.dados.tipo === "canhoto", enviado);
    confere("o ⚠️ Sem canhoto sai e o resumo conta de novo", (await pagina.locator(".viagem.sem-canhoto").count()) === 0 && (await resumo())[4][1] === "0", await resumo());
    confere("a foto aparece aberta, com o 🗑️", (await cartao(1).locator(".foto-entrega").count()) === 1 && (await cartao(1).locator(".btn-apagar-foto").count()) === 1);

    // a da máquina: com o momento no nome do arquivo e no bloco dele
    await pagina.setInputFiles('.fotos-viagem[data-agendamento="1"] .foto-maquina[data-marca="descarga"] input', arquivo("maquina.png"));
    await esperar(pagina, () => window.__enviados.length === 2 && !document.querySelector(".envio-fotos"));
    const maquina = await pagina.evaluate(() => ({ caminho: window.__enviados[1].caminho,
        grupos: [...document.querySelectorAll('.fotos-viagem[data-agendamento="1"] .titulo-grupo-fotos')].map(t => t.textContent) }));
    confere("📷 a da máquina sobe com o momento no nome e fica no bloco dele",
        /^1\/maquina-descarga-\d+-[a-z0-9]+\.jpg$/.test(maquina.caminho) && JSON.stringify(maquina.grupos) === JSON.stringify(["📷 Descarregando no cliente (1)", "📝 Canhoto assinado (1)"]), maquina);

    await cartao(2).locator('.grupo-fotos[data-tipo="maquina"] .btn-apagar-foto').click();
    await esperar(pagina, () => window.__removidos.length === 1);
    confere("apagar pergunta antes e tira o arquivo", dialogos.some(d => d.startsWith("Apagar esta foto?")) &&
        JSON.stringify(await pagina.evaluate(() => window.__removidos)) === '["2/maquina-1.jpg"]');
    confere("a contagem muda", (await cartao(2).locator(".contagem-fotos-viagem").textContent()) === "📝 1");

    // a de carregar, no dia da viagem: fica Em rota (a de descarregar da 1, concluída, não chamou)
    await pagina.setInputFiles('.fotos-viagem[data-agendamento="2"] .foto-maquina[data-marca="carga"] input', arquivo("carga.png"));
    await esperar(pagina, () => window.__enviados.length === 3 && !document.querySelector(".envio-fotos"));
    const emRota = await pagina.evaluate(() => ({ chamadas: window.__rpcs.filter(([nome]) => nome === "servico_em_rota").map(([, args]) => args),
        status: document.querySelector('.viagem[data-id="2"] .status-viagem')?.textContent, toast: document.getElementById("toast").innerText }));
    confere("📷 a de carregar no dia da viagem: chama a servico_em_rota e a viagem fica Em rota",
        JSON.stringify(emRota.chamadas) === '[{"p_agendamento_id":2}]' && emRota.status === "Em rota" && emRota.toast.includes("Foto enviada · 🚚 viagem Em rota"), emRota);

    await cartao(3).locator(".btn-ver-fotos-viagem").click();
    const botoesColeta = (await cartao(3).locator(".btn-foto-viagem").allTextContents()).map(texto => texto.trim());
    confere("a coleta não tem canhoto assinado: aberta, só os 📷 (carregando no cliente e descarregando na W Rental)",
        JSON.stringify(botoesColeta) === JSON.stringify(["📷 Carregando no cliente", "📷 Descarregando na W Rental"]), botoesColeta);

    // ---------- o mês e a recarga ----------
    let antes = (await pedidos()).length;
    await pagina.click('[data-clique="mudarMesViagens"][data-arg="-1"]');
    await esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length > n, antes);
    confere("◀ pede o mês anterior", JSON.stringify((await pedidos()).pop()) === JSON.stringify(periodo(mesAnterior(mes))) && (await pagina.inputValue("#viagensMes")) === mesAnterior(mes), (await pedidos()).pop());
    await pagina.click('[data-clique="mudarMesViagens"][data-arg="1"]');
    await esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length > n + 1, antes);
    confere("▶ volta para este mês", JSON.stringify((await pedidos()).pop()) === JSON.stringify(periodo(mes)) && (await pagina.inputValue("#viagensMes")) === mes);

    antes = (await pedidos()).length;
    await pagina.evaluate(() => window.__ouvintes.filter(o => o.canal === "agenda-mudancas").forEach(o => { o.aviso(); o.aviso(); }));
    await esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "viagens_transportadora").length > n, antes);
    await pagina.waitForTimeout(900);
    confere("a agenda avisou que mudou (2 avisos seguidos): recarrega uma vez", (await pedidos()).length === antes + 1, (await pedidos()).length - antes);

    // ---------- os avisos ----------
    const vezesSemRede = await pagina.evaluate(async () => {
        window.__rpcDeVerdade = supabaseClient.rpc;
        let vezes = 0;
        // (as OCs vão junto e têm as tentativas delas)
        supabaseClient.rpc = async (nome) => { if(nome === "viagens_transportadora") vezes++; return { data: null, error: { message: "Failed to fetch" } }; };
        await carregarViagens();
        return vezes;
    });
    confere("sem internet: a lista fica e aparece o aviso", (await pagina.locator(".viagem").count()) === 5 &&
        (await pagina.innerText("#toast")).includes("Não deu para atualizar as viagens"), await pagina.innerText("#toast"));
    confere("sem internet: tenta mais duas vezes antes de avisar (banco.js)", vezesSemRede === 3, vezesSemRede);
    // (a falha vai para o console de propósito: não conta como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !/\[viagens\] Falha ao carregar as (viagens|OCs)/.test(texto)));

    await pagina.evaluate(async () => {
        supabaseClient.rpc = async () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function public.viagens_transportadora" } });
        await carregarViagens();
    });
    confere("sem o SQL no banco: diz o que falta", (await pagina.innerText("#listaViagens")).includes("Falta rodar no Supabase o SQL dos terceiros"), await pagina.innerText("#listaViagens"));

    await pagina.evaluate(async () => {
        supabaseClient.rpc = async () => ({ data: { transportadora: null, motoristas: [], viagens: [] }, error: null });
        await carregarViagens();
    });
    confere("login sem transportadora ligada: avisa para falar com a W Rental", (await pagina.innerText("#listaViagens")).includes("ainda não está ligado a uma transportadora"), await pagina.innerText("#listaViagens"));

    // o botão não fica desligado: desligado, ele engole o toque e tocar nele não fecharia o ☰ Menu
    await pagina.click("#btnExcelViagens");
    confere("📥 Excel sem viagem na tela: avisa em vez de ficar desligado", (await pagina.innerText("#toast")).includes("Nenhuma viagem na tela para o Excel"), await pagina.innerText("#toast"));

    // ---------- admin: ver como a transportadora ----------
    await pagina.evaluate(async () => {
        supabaseClient.rpc = window.__rpcDeVerdade;
        adminNaPaginaViagens = true;
        await prepararVerComoViagens();
        await carregarViagens();
    });
    antes = (await pedidos()).length;
    const transportadoras = await pagina.$$eval("#viagensVerComoSelect option", l => l.map(o => o.textContent));
    confere("admin: o Ver como aparece com as transportadoras", (await pagina.isVisible("#viagensVerComo")) && JSON.stringify(transportadoras) === '["Escolha a transportadora","Trans A"]', transportadoras);
    confere("admin: sem escolher, pede para escolher (e não consulta)", (await pagina.innerText("#listaViagens")).includes("Escolha uma transportadora acima"), await pagina.innerText("#listaViagens"));
    await pagina.selectOption("#viagensVerComoSelect", "1");
    await esperar(pagina, () => document.querySelectorAll(".viagem").length === 5);
    confere("admin: escolher pede as viagens daquela transportadora", JSON.stringify((await pedidos()).slice(antes)) === JSON.stringify([{ ...periodo(mes), p_transportadora_id: 1 }]), (await pedidos()).slice(antes));
    confere("admin: a escolha fica guardada no aparelho", (await pagina.evaluate(() => localStorage.getItem("viagensVerComo"))) === "1");

    // ---------- celular ----------
    await pagina.setViewportSize({ width: 390, height: 900 });
    await pagina.waitForTimeout(100);
    const celular = await pagina.evaluate(() => ({
        rola: document.documentElement.scrollWidth > window.innerWidth,
        locais: getComputedStyle(document.querySelector(".locais-viagem")).gridTemplateColumns.split(" ").length
    }));
    confere("celular: nada rola para o lado, um local embaixo do outro", !celular.rola && celular.locais === 1, celular);
    await pagina.screenshot({ path: captura("viagens-celular.png"), fullPage: true });

    // no celular, a 1ª carga do mês de agora abre no dia de hoje, logo abaixo do menu (no fim do mês,
    // era rolar o mês inteiro); a recarga e os filtros não mexem mais onde a pessoa está
    const hojeNaTela = () => pagina.evaluate(() => ({
        rolou: Math.round(scrollY),
        topo: Math.round(document.querySelector(".dia-viagens.dia-hoje").getBoundingClientRect().top),
        menu: Math.round(document.querySelector(".topbar").getBoundingClientRect().bottom)
    }));
    await pagina.evaluate(() => { rolouParaHojeViagens = false; scrollTo(0, 0); desenharViagens(); });
    const abriu = await hojeNaTela();
    confere("celular: a 1ª carga abre no dia de hoje, logo abaixo do menu", abriu.rolou > 0 && Math.abs(abriu.topo - (abriu.menu + 8)) <= 2, abriu);
    await pagina.screenshot({ path: captura("viagens-celular-hoje.png") });
    await pagina.evaluate(() => { scrollTo(0, 0); desenharViagens(); });
    confere("celular: a recarga não rola de novo", (await hojeNaTela()).rolou === 0, await hojeNaTela());
    await pagina.evaluate(() => { rolouParaHojeViagens = false; mesViagens = "2001-01"; dadosViagens.mes = "2001-01"; desenharViagens(); });
    confere("celular: outro mês abre no começo dele", (await hojeNaTela()).rolou === 0, await hojeNaTela());

}, { esperar: ".viagem" });
