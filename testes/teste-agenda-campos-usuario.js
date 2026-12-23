// Agenda: o ⚙️ Campos do formulário (agenda.html). Cada usuário escolhe os campos que aparecem e
// a ordem deles em cada etapa: todo pedaço das etapas está em algum item; sem escolha, o
// formulário fica como sempre; esconder some o campo (e a etapa inteira, se todos), mas o que ele
// tem continua sendo salvo; mudar a ordem (↑ ↓ e arrastando) muda o formulário de verdade; a
// escolha fica guardada por usuário (abrir de novo, recarregar); o salvar que pede um campo
// escondido mostra o campo até fechar; o ↺ volta ao padrão; no celular, cabe na tela.
// Banco simulado: nada aqui toca o Supabase de produção.
const { abrirPagina, dia, captura } = require("./apoio-agenda.js");

const linhas = [
    { id: 1, tipo: "Entrega", status: "Confirmado", data: dia(1), horario: "08:00", plataforma: "WTE14001", cliente: "Construtora Alfa", proposta: "712804",
        periodo: "28 dias", transportadora: "Trans A", destino_endereco: "Rua X, 10, Brusque/SC", frete: 350, frete_conta: "nossa", card: "CARD-55" }
];

// os pedaços de cada etapa, na ordem da tela (o id do pedaço, ou o do campo de dentro)
const ordemNaTela = (pagina, etapa) => pagina.evaluate((etapa) => [...document.querySelectorAll(`.etapa[data-etapa="${etapa}"] .etapa-grade > *`)]
    .map(filho => filho.id || filho.querySelector("input[id], select[id], textarea[id]")?.id || filho.querySelector("[id]")?.id || filho.className), etapa);

// as linhas do painel de uma etapa: ["cliente", "-card", ...] (com - = escondido)
const linhasPainel = (pagina, etapa) => pagina.evaluate((etapa) => [...document.querySelectorAll(`.campos-etapa-${etapa} .campo-linha`)]
    .map(linha => (linha.querySelector("input").checked ? "" : "-") + linha.dataset.chave), etapa);

const escondido = (pagina, id) => pagina.evaluate((id) => { const campo = document.getElementById(id); return !campo || campo.getClientRects().length === 0; }, id);

abrirPagina("agenda.html", { agendamentos: linhas }, async ({ pagina, confere, ultimoGravado, salvar }) => {

    // ---------- todo pedaço está num item; sem escolha, nada muda ----------
    confere("todo pedaço das etapas do formulário está num item do ⚙️ Campos", (await pagina.evaluate(() => filhosForaDosItens())).length === 0, await pagina.evaluate(() => filhosForaDosItens()));
    const antes = { demanda: await ordemNaTela(pagina, "demanda"), local: await ordemNaTela(pagina, "local") };
    await pagina.evaluate(() => abrirModalAgenda(1));
    confere("sem escolha, o formulário fica na ordem de sempre",
        JSON.stringify(await ordemNaTela(pagina, "demanda")) === JSON.stringify(antes.demanda) && JSON.stringify(await ordemNaTela(pagina, "local")) === JSON.stringify(antes.local));
    confere("o botão ⚙️ Campos no alto do formulário, com o painel fechado", (await pagina.textContent("#btnCamposForm")).trim() === "⚙️ Campos" && await pagina.isHidden("#painelCamposForm"));

    // ---------- o painel ----------
    await pagina.click("#btnCamposForm");
    const demanda = await linhasPainel(pagina, "demanda");
    confere("o painel: as três etapas, cada campo marcado, na ordem do formulário",
        demanda[0] === "data" && demanda.includes("cliente") && !demanda.some(chave => chave.startsWith("-")) &&
        (await linhasPainel(pagina, "local")).includes("card") && JSON.stringify(await linhasPainel(pagina, "faturamento")) === '["faturamento"]', demanda);
    confere("o primeiro não sobe e o último não desce",
        await pagina.evaluate(() => document.querySelector('.campos-etapa-demanda .campo-linha [data-acao="subir"]').disabled && [...document.querySelectorAll('.campos-etapa-demanda .campo-linha [data-acao="descer"]')].pop().disabled));

    // esconder o Card (o frete é nosso: ele aparecia)
    confere("antes: o Card aparece (frete por nossa conta)", !(await escondido(pagina, "agCard")));
    await pagina.click('.campo-linha[data-chave="card"] input');
    confere("desmarcar esconde o campo na hora e o botão conta", await escondido(pagina, "agCard") && (await pagina.textContent("#btnCamposForm")).trim() === "⚙️ Campos (1 escondido)");
    const guardado = await pagina.evaluate(() => JSON.parse(localStorage.getItem(`${CHAVE_AGENDA_CAMPOS_FORM}:${usuarioAgenda}`)));
    confere("fica guardado por usuário, só o que mudou", JSON.stringify(guardado) === '{"ordem":{},"ocultos":["card"]}', guardado);

    // subir o Cliente até o topo pelas setas
    for(let vez = 0; vez < 15 && (await linhasPainel(pagina, "demanda"))[0] !== "cliente"; vez++) await pagina.click('.campo-linha[data-chave="cliente"] [data-acao="subir"]');
    confere("↑ sobe no painel e no formulário: o Cliente vira o primeiro campo", (await linhasPainel(pagina, "demanda"))[0] === "cliente" && (await ordemNaTela(pagina, "demanda"))[0] === "agCliente", await ordemNaTela(pagina, "demanda"));
    confere("no topo o ↑ desliga e o foco passa para o ↓ do Cliente", await pagina.evaluate(() => document.activeElement?.dataset.chave === "cliente" && document.activeElement.dataset.acao === "descer"));
    confere("o Tab segue a nova ordem (do Cliente vai para a Data)", await pagina.evaluate(() => {
        const campos = [...document.querySelectorAll('.etapa[data-etapa="demanda"] input:not([type=hidden]), .etapa[data-etapa="demanda"] select')];
        return campos.indexOf(document.getElementById("agCliente")) < campos.indexOf(document.getElementById("agData"));
    }));

    // arrastar a Obs. para a expedição para antes do Frete
    await pagina.locator('.campo-linha[data-chave="obsExpedicao"]').dragTo(pagina.locator('.campo-linha[data-chave="frete"]'), { targetPosition: { x: 40, y: 2 } });
    const local = await linhasPainel(pagina, "local");
    confere("arrastar a linha muda a ordem (antes do Frete)", local.indexOf("obsExpedicao") === local.indexOf("frete") - 1, local);
    const telaLocal = await ordemNaTela(pagina, "local");
    confere("e o formulário segue", telaLocal.indexOf("agObsExpedicao") < telaLocal.indexOf("agFreteColeta"), telaLocal);
    await pagina.screenshot({ path: captura("agenda-campos-painel.png") });
    await pagina.click(".campos-rodape button:not(.btn-secundario)");
    confere("Pronto fecha o painel", await pagina.isHidden("#painelCamposForm"));

    // ---------- salvar com o campo escondido ----------
    await pagina.fill("#agObsExpedicao", "Levar cinta");
    await salvar();
    let gravado = await ultimoGravado();
    confere("salvar: o Card escondido continua com o que tinha", gravado?.modo === "update" && gravado.dados.obs_expedicao === "Levar cinta" && (!("card" in gravado.dados) || gravado.dados.card === "CARD-55"), gravado?.dados);
    confere("na agenda, o card continua", await pagina.evaluate(() => agendamentos.find(ag => ag.id === 1).card === "CARD-55"));

    // ---------- abrir de novo e recarregar ----------
    await pagina.evaluate(() => abrirModalAgenda(1));
    confere("abrir de novo: como o usuário deixou", await escondido(pagina, "agCard") && (await ordemNaTela(pagina, "demanda"))[0] === "agCliente");
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.reload();
    await pagina.waitForSelector("tr.ag-item");
    await pagina.waitForTimeout(100);
    await pagina.evaluate(() => abrirModalAgenda(1));
    confere("recarregar a página: continua", await escondido(pagina, "agCard") && (await ordemNaTela(pagina, "demanda"))[0] === "agCliente" && (await pagina.textContent("#btnCamposForm")).includes("1 escondido"));
    await pagina.evaluate(() => fecharModalAgenda());

    // ---------- o salvar pede um campo escondido ----------
    await pagina.evaluate(() => { mostrarCampoForm("cliente", false); });
    await pagina.evaluate(() => abrirModalAgenda(null));
    confere("agendamento novo: o Cliente escondido", await escondido(pagina, "agCliente"));
    await pagina.locator("#listaPlataformas .ag-plataforma-item").first().fill("WTE14002");
    await salvar();
    confere("o salvar pede o cliente: o campo aparece", (await pagina.textContent("#toast")).includes("Informe o cliente") && !(await escondido(pagina, "agCliente")));
    confere("só ele: o Card continua escondido", await escondido(pagina, "agCard"));
    await pagina.evaluate(() => { encerrarModalAgenda(); abrirModalAgenda(1); });
    confere("fechou e abriu: o Cliente volta a ficar escondido", await escondido(pagina, "agCliente"));
    await pagina.evaluate(() => fecharModalAgenda());

    // ---------- a etapa inteira ----------
    await pagina.evaluate(() => { mostrarCampoForm("faturamento", false); abrirModalAgenda(1); });
    confere("escondendo o único campo do Faturamento, a etapa some (mesmo na entrega)", !(await pagina.isVisible(".etapa-faturamento")));

    // ---------- ↺ padrão ----------
    await pagina.click("#btnCamposForm");
    await pagina.click(".campos-rodape .btn-secundario");
    confere("↺ volta a todos, na ordem de sempre",
        JSON.stringify(await ordemNaTela(pagina, "demanda")) === JSON.stringify(antes.demanda) && JSON.stringify(await ordemNaTela(pagina, "local")) === JSON.stringify(antes.local) &&
        !(await escondido(pagina, "agCard")) && !(await escondido(pagina, "agCliente")) && await pagina.isVisible(".etapa-faturamento") &&
        (await pagina.textContent("#btnCamposForm")).trim() === "⚙️ Campos");
    confere("e não guarda nada", await pagina.evaluate(() => localStorage.getItem(`${CHAVE_AGENDA_CAMPOS_FORM}:${usuarioAgenda}`)) === '{"ordem":{},"ocultos":[]}');

    // escolha guardada antes de um campo novo (o aviso de carga) e com um que não existe mais
    const ordemMeia = await pagina.evaluate(() => {
        const antiga = ["cliente", ...itensDaEtapa("demanda").map(item => item.chave).filter(chave => chave !== "cliente" && chave !== "carga")];
        antiga.splice(3, 0, "naoExiste");
        localStorage.setItem(`${CHAVE_AGENDA_CAMPOS_FORM}:${usuarioAgenda}`, JSON.stringify({ ordem: { demanda: antiga }, ocultos: ["naoExiste", "card"] }));
        camposFormChave = null;
        return ordemDaEtapa("demanda");
    });
    confere("escolha antiga: some o que não existe mais e o campo novo entra depois do que vem antes dele no padrão",
        ordemMeia[0] === "cliente" && ordemMeia.indexOf("carga") === ordemMeia.indexOf("proposta") + 1 && ordemMeia.length === 20 && !ordemMeia.includes("naoExiste") &&
        JSON.stringify(await pagina.evaluate(() => camposForm.ocultos)) === '["card"]', ordemMeia);
    await pagina.evaluate(() => restaurarCamposForm());
    await pagina.evaluate(() => fecharModalAgenda());

    // ---------- celular ----------
    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.evaluate(() => abrirModalAgenda(1));
    await pagina.click("#btnCamposForm");
    const celular = await pagina.evaluate(() => {
        const caixa = document.querySelector("#modalAgenda .modal-agenda");
        const painel = document.getElementById("painelCamposForm").getBoundingClientRect();
        return { rola: caixa.scrollWidth > caixa.clientWidth + 1, dentro: painel.right <= caixa.getBoundingClientRect().right + 1, alca: getComputedStyle(document.querySelector(".campo-alca")).display };
    });
    confere("celular: o painel cabe no formulário, sem rolar para o lado, e só com ↑ ↓", !celular.rola && celular.dentro && celular.alca === "none", celular);
    await pagina.screenshot({ path: captura("agenda-campos-celular.png") });

});
