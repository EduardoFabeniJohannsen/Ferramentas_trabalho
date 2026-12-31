// Minhas entregas: o fim do serviço pelo motorista (motorista-concluir.js). O ✅ Concluir serviço (o
// último passo do Passo a passo e, com tudo feito, o botão da barra; no de amanhã também, que ele
// pode entregar antes) e o 🚫 Frete frustrado (no ⋯ do serviço aberto, só do dia em diante) nos dele
// sem concluir nem cancelar; faltando foto de algum momento da máquina
// ou o canhoto, o Concluir diz o que falta e não chama o banco; com tudo, pergunta, chama a
// concluir_servico_motorista, volta para a lista e recarrega. O 🚫: a foto no local (sobe como
// frustrado, sem momento) e o motivo, os dois obrigatórios; o Cancelar fecha e esquece o motivo, que
// fica quando a lista recarrega (digitando, a lista nova espera ele sair do campo); pergunta e chama a
// registrar_frete_frustrado. Já registrado: o aviso com o motivo e o ↩️ Desfazer (p_motivo null), sem
// os botões. Os avisos (sem o SQL, o banco que recusa) e, antes do SQL (a entrega vem sem a chave
// frustrado_motivo), nada disso aparece. Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

// uma foto qualquer (PNG 4 x 3)
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAGElEQVR4nGM4YSN3IkXuRI/ciS1yDDg5AEESEGkPOdNJAAAAAElFTkSuQmCC", "base64");

const entrega = (id, horario, extra = {}) => ({ id, data: dia(0), horario, tipo: "Entrega", status: "Confirmado", plataforma: `WAE18R00${id}`, cliente: `Cliente ${id}`,
    destino_nome: `Obra ${id}`, frustrado_motivo: null, frustrado_em: null, ...extra });

const RESPOSTA = {
    motorista: { id: 7, nome: "João Silva", transportadora: "Trans A" },
    entregas: [
        entrega(1, "07:00"),
        entrega(2, "08:00"),
        entrega(3, "09:00"),
        entrega(4, "10:00", { frustrado_motivo: "Cliente fechado", frustrado_em: `${dia(0)}T13:05:00Z` }),
        entrega(5, "11:00", { status: "Concluído" })
    ]
};

const foto = (id, agendamento, tipo, nome) => ({ id, agendamento_id: agendamento, tipo, caminho: `${agendamento}/${nome}`, usuario: "u1", email: "joao@exemplo.com.br", criado_em: `${dia(0)}T10:00:00Z` });

// a 1 só tem a carregando; a 2, os dois momentos e o canhoto
const FOTOS = [
    foto(31, 1, "maquina", "maquina-carga-1735000000000-a1.jpg"),
    foto(32, 2, "maquina", "maquina-carga-1735000000000-b1.jpg"),
    foto(33, 2, "maquina", "maquina-descarga-1735000000001-b2.jpg"),
    foto(34, 2, "canhoto", "canhoto-1735000000002-b3.jpg")
];

// o GPS e a permissão de mentira (a foto sobe com o local na hora)
const gpsFalso = () => {
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        watchPosition(ok){ setTimeout(() => ok({ coords: { latitude: -26.91234, longitude: -48.66123, accuracy: 12.4 } }), 10); return 1; },
        clearWatch(){},
        getCurrentPosition(){}
    } });
    Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => Object.assign(new EventTarget(), { state: "granted" }) } });
};

// (a CSP barra o waitForFunction: confere de tempo em tempo)
const esperar = async (pagina, teste, arg, tempo = 6000) => {
    const fim = Date.now() + tempo;
    while(Date.now() < fim){
        if(await pagina.evaluate(teste, arg).catch(() => false)) return true;
        await pagina.waitForTimeout(50);
    }
    return false;
};

abrirPagina("motorista.html", { fotos_entregas: FOTOS, "rpc:entregas_motorista": RESPOSTA }, async ({ pagina, confere, erros, dialogos }) => {

    const bloco = (id) => pagina.locator(`.fechar-servico[data-agendamento="${id}"]`);
    const cartao = (id) => pagina.locator(`#listaMotorista .entrega-motorista[data-id="${id}"]`);
    const chamadas = (nome) => pagina.evaluate((nome) => window.__rpcs.filter(([n]) => n === nome).map(([, args]) => args), nome);
    const cargas = async () => (await chamadas("entregas_motorista")).length;
    const toast = () => pagina.innerText("#toast");
    // o serviço aberto na tela toda (motorista-servico.js): os botões são dele
    const aberto = () => pagina.evaluate(() => document.querySelector(".cartao-servico.aberto")?.dataset.id || null);
    const abrir = async (id) => {
        if(await aberto()) await pagina.evaluate(() => fecharServicoMotorista());
        await cartao(id).locator(".abrir-servico-motorista").click();
    };
    const esperarToast = (texto) => esperar(pagina, (texto) => document.getElementById("toast").innerText.includes(texto), texto);
    // toca e espera a lista recarregar
    const recarregando = async (tocar) => {
        const antes = await cargas();
        await tocar();
        return esperar(pagina, (n) => window.__rpcs.filter(([nome]) => nome === "entregas_motorista").length > n, antes);
    };

    // ---------- onde aparece (depois de as fotos chegarem) ----------
    await esperar(pagina, () => (fotosMotorista.get(2) || []).length === 3);
    const cartoesNoComeco = await pagina.locator("#listaMotorista .entrega-motorista").count();
    const comBloco = await pagina.$$eval(".fechar-servico", l => l.map(b => b.dataset.agendamento));
    const comMenu = await pagina.$$eval(".cartao-servico", l => l.filter(c => c.querySelector(".menu-mais-servico .btn-frustrado-motorista")).map(c => c.dataset.id));
    confere("o ✅ Concluir e o 🚫 Frete frustrado nos do dia sem concluir (não no concluído nem no que já tem frete frustrado)",
        JSON.stringify(comBloco) === '["1","2","3"]' && JSON.stringify(comMenu) === '["1","2","3"]', [comBloco, comMenu]);
    // o de amanhã (fica no 📅 Próximos): entregar antes do dia pode; o frete frustrado, só do dia em diante
    const antesDoDia = await pagina.evaluate(([hoje, amanha]) => {
        const servico = { id: 98, data: amanha, horario: "08:00", tipo: "Entrega", status: "Confirmado", plataforma: "WAE18R009", cliente: "Cliente 9",
            destino_nome: "Obra 9", frustrado_motivo: null, frustrado_em: null };
        const cartao = cartaoEntregaMotorista(servico, hoje);
        const frustrado = (dia) => !!menuMaisServico({ ...servico, data: dia }, hoje, cartao)?.querySelector(".btn-frustrado-motorista");
        return { concluir: cartao.querySelector(".btn-concluir-motorista")?.textContent || "", frustradoAmanha: frustrado(amanha), frustradoHoje: frustrado(hoje) };
    }, [dia(0), dia(1)]);
    confere("o de amanhã: tem o ✅ Concluir (entregar antes do dia pode), e o 🚫 Frete frustrado só do dia em diante",
        antesDoDia.concluir === "✅ Concluir serviço" && !antesDoDia.frustradoAmanha && antesDoDia.frustradoHoje, antesDoDia);
    const botoes1 = await bloco(1).locator(".botoes-fechar-servico button").allTextContents();
    const passo1 = await bloco(1).locator(".passo-concluir .nome-passo").textContent();
    confere("o ✅ é o último passo do Passo a passo (o 🚫 fica no ⋯)", JSON.stringify(botoes1) === JSON.stringify(["✅ Concluir serviço"]) && passo1 === "Concluir o serviço", [botoes1, passo1]);
    const barra4 = await pagina.innerText('.cartao-servico[data-id="4"] .rodape-servico');
    confere("o do frete frustrado já registrado: a barra diz, sem próximo passo nem ⋯", barra4 === "🚫 Frete frustrado registrado", barra4);
    confere("faltando foto, o Concluir fica com a cara de que falta algo (o com tudo, não)",
        await bloco(1).locator(".btn-concluir-motorista.falta").count() === 1 && await bloco(2).locator(".btn-concluir-motorista.falta").count() === 0);

    // ---------- ✅ Concluir ----------
    await abrir(1);
    await bloco(1).locator(".btn-concluir-motorista").click();
    const falta = await bloco(1).locator(".falta-concluir").innerText().catch(() => "");
    confere("faltando: diz o quê (o momento sem foto e o canhoto) e não chama o banco",
        falta === "Para concluir, falta: 📷 Descarregando no cliente · 📝 o canhoto assinado" && (await chamadas("concluir_servico_motorista")).length === 0 && dialogos.length === 0, falta);
    await pagina.screenshot({ path: captura("motorista-concluir-falta.png"), fullPage: true });

    await abrir(2);
    const barra2 = await pagina.innerText('.cartao-servico[data-id="2"] .rodape-servico .btn-proximo-passo');
    confere("com as fotos e o canhoto, o próximo passo na barra é o ✅ Concluir", barra2 === "✅ Concluir serviço", barra2);
    const concluiu = await recarregando(() => pagina.click('.cartao-servico[data-id="2"] .rodape-servico .btn-proximo-passo'));
    confere("com as fotos e o canhoto: pergunta, chama a função com o serviço, volta para a lista e recarrega", concluiu && dialogos.includes("Concluir este serviço?") &&
        JSON.stringify(await chamadas("concluir_servico_motorista")) === JSON.stringify([{ p_agendamento_id: 2 }]) && (await toast()).includes("✅ Serviço concluído") &&
        !(await aberto()), [await chamadas("concluir_servico_motorista"), await toast(), await aberto()]);

    // ---------- 🚫 Frete frustrado (no ⋯ do serviço aberto) ----------
    await abrir(3);
    const menu = () => pagina.evaluate(() => {
        const caixa = document.querySelector('.cartao-servico[data-id="3"] .menu-mais-servico');
        return { aberto: !caixa.hidden, itens: [...caixa.querySelectorAll("button")].map(b => b.textContent), expandido: caixa.nextElementSibling.getAttribute("aria-expanded") };
    });
    await pagina.click('.cartao-servico[data-id="3"] .btn-mais-servico');
    const noMenu = await menu();
    confere("o ⋯ abre o menu com o 🚫 Frete frustrado", noMenu.aberto && noMenu.expandido === "true" && JSON.stringify(noMenu.itens) === '["🚫 Frete frustrado"]', noMenu);
    await pagina.click('.cartao-servico[data-id="3"] .titulo-servico');
    confere("tocar fora fecha o menu", !(await menu()).aberto && (await menu()).expandido === "false", await menu());
    const pelaMenu = async () => {
        await pagina.click('.cartao-servico[data-id="3"] .btn-mais-servico');
        await pagina.click('.cartao-servico[data-id="3"] .menu-mais-servico .btn-frustrado-motorista');
    };
    await pelaMenu();
    const form = await bloco(3).locator(".form-frustrado").innerText().catch(() => "");
    confere("🚫 abre o formulário: a foto no local e o motivo", ["1. Tire a foto no local", "📷 Foto no local", "Ainda sem a foto no local", "2. Escreva o motivo", "🚫 Registrar frete frustrado", "Cancelar"]
        .every(parte => form.includes(parte)), form);
    await bloco(3).locator(".motivo-frustrado").fill("rascunho");
    await bloco(3).locator(".btn-cancelar-frustrado").click();
    const fechou = await bloco(3).locator(".form-frustrado").count() === 0;
    await pelaMenu();
    confere("Cancelar fecha o formulário e esquece o que foi digitado", fechou && (await bloco(3).locator(".motivo-frustrado").inputValue()) === "");
    await bloco(3).locator(".btn-enviar-frustrado").click();
    confere("sem a foto: não registra e diz que falta a foto", await esperarToast("Falta a foto no local") && (await chamadas("registrar_frete_frustrado")).length === 0, await toast());
    await bloco(3).locator(".motivo-frustrado").fill("Obra fechada, sem ninguém");
    await pagina.evaluate(() => { window.__campo = document.querySelector('.fechar-servico[data-agendamento="3"] .motivo-frustrado'); return carregarEntregasMotorista(); });
    const digitando = await pagina.evaluate(() => ({ mesmo: document.querySelector('.fechar-servico[data-agendamento="3"] .motivo-frustrado') === window.__campo, foco: document.activeElement === window.__campo }));
    confere("digitando o motivo, a recarga não tira o campo do lugar (nem o teclado do celular)", digitando.mesmo && digitando.foco, digitando);
    await pagina.evaluate(() => document.activeElement.blur());
    confere("saiu do campo: a lista nova entra, com o motivo digitado e o serviço aberto", await esperar(pagina, () => {
        const campo = document.querySelector('.fechar-servico[data-agendamento="3"] .motivo-frustrado');
        return !!campo && campo !== window.__campo && campo.value === "Obra fechada, sem ninguém" && !!document.querySelector('.cartao-servico[data-id="3"].aberto');
    }));

    const [escolha] = await Promise.all([pagina.waitForEvent("filechooser"), bloco(3).locator(".foto-frustrado").click()]);
    await escolha.setFiles({ name: "local.png", mimeType: "image/png", buffer: PNG });
    confere("a foto no local sobe como frustrado (sem momento) e o formulário diz que foi", await esperar(pagina, () =>
        document.querySelector('.fechar-servico[data-agendamento="3"] .estado-foto-frustrado')?.innerText === "✅ Foto no local enviada") &&
        await pagina.evaluate(() => window.__enviados.some(e => /^3\/frustrado-\d+-/.test(e.caminho))), await pagina.evaluate(() => window.__enviados.map(e => e.caminho)));
    await bloco(3).locator(".motivo-frustrado").fill("   ");
    await bloco(3).locator(".btn-enviar-frustrado").click();
    confere("sem o motivo: não registra e pede", await esperarToast("Escreva o motivo") && (await chamadas("registrar_frete_frustrado")).length === 0, await toast());

    await bloco(3).locator(".motivo-frustrado").fill("Obra fechada, sem ninguém");
    await pagina.screenshot({ path: captura("motorista-frete-frustrado.png"), fullPage: true });
    const registrou = await recarregando(() => bloco(3).locator(".btn-enviar-frustrado").click());
    confere("com a foto e o motivo: pergunta, chama a função com o serviço e o motivo, volta para a lista e recarrega", registrou &&
        dialogos.includes("Registrar frete frustrado? O escritório da W Rental vai ver a foto e o motivo.") &&
        JSON.stringify(await chamadas("registrar_frete_frustrado")) === JSON.stringify([{ p_agendamento_id: 3, p_motivo: "Obra fechada, sem ninguém" }]) &&
        (await toast()).includes("🚫 Frete frustrado registrado") && !(await aberto()), await chamadas("registrar_frete_frustrado"));

    // ---------- já registrado ----------
    await abrir(4);
    const aviso = await cartao(4).locator(".aviso-frustrado-motorista").innerText().catch(() => "");
    confere("já registrado: o aviso com quando e o motivo, e o ↩️ Desfazer", /🚫 Frete frustrado registrado \(\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}\)/.test(aviso) &&
        aviso.includes("Cliente fechado") && aviso.includes("↩️ Desfazer"), aviso);
    await recarregando(() => cartao(4).locator(".btn-desfazer-frustrado").click());
    confere("↩️ Desfazer: pergunta e chama a função sem o motivo", dialogos.some(texto => texto.startsWith("Desfazer o frete frustrado?")) &&
        JSON.stringify((await chamadas("registrar_frete_frustrado"))[1]) === JSON.stringify({ p_agendamento_id: 4, p_motivo: null }) && (await toast()).includes("Frete frustrado desfeito"),
        await chamadas("registrar_frete_frustrado"));
    const convertido = await pagina.evaluate(() => avisoFrustradoMotorista({ id: 9, tipo: TIPO_FRETE_FRUSTRADO, status: "Confirmado", frustrado_motivo: "Cliente fechado" }).innerText);
    confere("o escritório já converteu (tipo Frete frustrado): sem o Desfazer", !convertido.includes("Desfazer"), convertido);

    // ---------- os avisos ----------
    const falhar = (erro) => pagina.evaluate((erro) => {
        window.__rpcDeVerdade = window.__rpcDeVerdade || supabaseClient.rpc;
        supabaseClient.rpc = async (nome, args) => nome === "concluir_servico_motorista" ? { data: null, error: erro } : window.__rpcDeVerdade(nome, args);
    }, erro);
    await falhar({ code: "PGRST202", message: "Could not find the function public.concluir_servico_motorista" });
    if((await aberto()) !== "2") await abrir(2);
    await bloco(2).locator(".btn-concluir-motorista").click();
    confere("sem o SQL: avisa o que falta", await esperarToast("Falta rodar no Supabase o SQL de concluir o serviço"), await toast());
    await falhar({ code: "22023", message: "Falta a foto da máquina para concluir" });
    await bloco(2).locator(".btn-concluir-motorista").click();
    confere("o banco recusou: mostra o porquê", await esperarToast("Falta a foto da máquina para concluir"), await toast());
    // (as falhas vão para o console de propósito: não contam como erro da página)
    erros.splice(0, erros.length, ...erros.filter(texto => !texto.includes("[serviço]")));

    // ---------- antes do SQL: a entrega vem sem a chave frustrado_motivo ----------
    await pagina.evaluate(async (resposta) => {
        supabaseClient.rpc = async (nome, args) => nome === "entregas_motorista"
            ? { data: { motorista: resposta.motorista, entregas: resposta.entregas.map(({ frustrado_motivo, frustrado_em, ...resto }) => resto) }, error: null }
            : window.__rpcDeVerdade(nome, args);
        await carregarEntregasMotorista();
    }, RESPOSTA);
    const antesDoSql = { blocos: await pagina.locator(".fechar-servico, .aviso-frustrado-motorista").count(), cartoes: await pagina.locator("#listaMotorista .entrega-motorista").count() };
    confere("antes do SQL: sem o ✅ Concluir, o 🚫 Frete frustrado e o aviso", antesDoSql.blocos === 0 && antesDoSql.cartoes === cartoesNoComeco, [antesDoSql, cartoesNoComeco]);

}, { esperar: ".entrega-motorista", largura: 420, altura: 900, antesDeAbrir: ({ pagina }) => pagina.addInitScript(gpsFalso) });
