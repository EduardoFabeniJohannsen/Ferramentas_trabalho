// Agenda: os botões da linha. O 🔘 Botões (ligar e desligar cada um, salvo por usuário e valendo
// nos dois modos, a coluna que cresce com eles, o último que não desliga, a escolha antiga e o
// salvo quebrado), o ✅ Marcar como concluído da expedição (pergunta antes; sai da expedição sem
// ser excluído e continua no transportador; a falha ao salvar avisa) e o 📆 Duplicar (abre um
// agendamento novo com a data em branco; card e pedido de compra não vão). Banco simulado: nada
// aqui toca o Supabase de produção.
const { abrirPagina, captura } = require("./apoio-agenda.js");
const { TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");

abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {

    const { abrir, modo, abreOpcao, linhaDe } = atalhos(pagina);

    // ---------- botões da linha ----------
    await pagina.evaluate(() => { localStorage.clear(); });
    await abrir();
    await pagina.waitForTimeout(100);
    await modo("expedicao");
    const qtdBotoes = () => pagina.$eval("tr.ag-item .ag-botoes", b => b.children.length);
    const caixaBotao = (nome) => pagina.locator("#listaBotoesLinha label", { hasText: nome }).locator("input");
    const classesBotoes = () => pagina.$eval("tr.ag-item .ag-botoes", b => [...b.children].map(c => c.className).join("|"));
    confere("de início: todos menos o excluir, com o ✅ primeiro", (await qtdBotoes()) === 12 && !(await classesBotoes()).includes("btn-excluir-ag") && (await classesBotoes()).startsWith("btn-concluir"), await classesBotoes());
    confere("texto do botão", (await pagina.innerText("#btnBotoes")).includes("12 de 13"), await pagina.innerText("#btnBotoes"));
    await abreOpcao("#btnBotoes");
    await pagina.screenshot({ path: captura("6-painel-botoes.png") });
    await caixaBotao("Copiar faturamento").uncheck();
    await caixaBotao("Criar coleta").uncheck();
    confere("oculta dois botões", (await qtdBotoes()) === 10);
    const classes = await pagina.$eval("tr.ag-item .ag-botoes", b => [...b.children].map(c => c.className).join("|"));
    confere("sumiram os botões certos", !classes.includes("btn-faturamento") && !classes.includes("btn-coleta"), classes);
    confere("painel segue aberto", await pagina.isVisible("#painelBotoes"));
    await pagina.mouse.click(5, 5);
    await pagina.screenshot({ path: captura("7-tres-botoes.png") });

    await abrir();
    await pagina.waitForTimeout(100);
    confere("escolha continua ao recarregar", (await qtdBotoes()) === 10);
    await modo("transportador");
    confere("vale também no transportador (sem o ✅, que é só da expedição)", (await qtdBotoes()) === 9 && !(await classesBotoes()).includes("btn-concluir"), await classesBotoes());
    await pagina.click("#btnFiltros"); confere("botão aparece no transportador", await pagina.isVisible("#btnBotoes")); await pagina.mouse.click(5, 5);

    // clique dos que ficaram continua certo
    await pagina.click("tr.ag-item .ag-botoes button[title='Editar']");
    await pagina.waitForSelector(".modal-overlay.aberto");
    confere("Editar abre o agendamento", true);
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.waitForTimeout(100);
    await modo("expedicao");

    // outro usuário não herda
    const outro = await pagina.evaluate(() => {
        const antes = usuarioAgenda;
        usuarioAgenda = "u2";
        carregarBotoesLinha();
        const ocultos = botoesOcultos.join();
        usuarioAgenda = antes;
        carregarBotoesLinha();
        return ocultos;
    });
    confere("outro usuário tem a própria escolha (só o excluir oculto, o padrão)", outro === "excluir", outro);

    // larguras fixas: congela com 3 botões e liga os 5, tudo tem que caber
    const alcaMot = pagina.locator("th.ag-cab-motorista .ag-redimensiona");
    const cx = await alcaMot.boundingBox();
    await pagina.mouse.move(cx.x + 3, cx.y + 5);
    await pagina.mouse.down();
    await pagina.mouse.move(cx.x + 40, cx.y + 5, { steps: 4 });
    await pagina.mouse.up();
    const cabe = () => pagina.$eval("tr.ag-item td.ag-lado", td => {
        const b = [...td.querySelectorAll("button")];
        return b[b.length - 1].getBoundingClientRect().right <= td.getBoundingClientRect().right + 1;
    });
    confere("largura fixa: 3 botões cabem", await cabe());
    const lado3 = await pagina.$eval("tr.ag-item td.ag-lado", e => e.getBoundingClientRect().width);
    await abreOpcao("#btnBotoes");
    await caixaBotao("Copiar faturamento").check();
    await caixaBotao("Criar coleta").check();
    confere("largura fixa: 5 botões cabem", await cabe());
    const lado5 = await pagina.$eval("tr.ag-item td.ag-lado", e => e.getBoundingClientRect().width);
    confere("coluna cresceu com os botões", lado5 > lado3, [lado3, lado5]);
    await pagina.screenshot({ path: captura("8-fixa-cinco.png") });

    // só o excluir (ligado à mão): sem margem sobrando, e o último não desliga
    // (o ✅ não conta: no transportador a linha ficaria sem botão)
    await caixaBotao("Excluir").check();
    for(const nome of ["Marcar como concluído", "Copiar agendamento", "Copiar faturamento", "Copiar pedido de card", "Criar coleta", "Criar transferência", "Criar troca técnica", "Emails (", "Fotos da entrega", "Duplicar", "Consultar estoque", "Editar"]){
        await caixaBotao(nome).uncheck();
    }
    confere("largura fixa: só excluir cabe", await cabe());
    confere("último botão não pode ser desligado", await caixaBotao("Excluir").isDisabled());
    await caixaBotao("Marcar como concluído").check();
    confere("com só o excluir, o ✅ liga e desliga", !(await caixaBotao("Marcar como concluído").isDisabled()) && (await caixaBotao("Excluir").isDisabled()));
    await pagina.mouse.click(5, 5);
    await pagina.screenshot({ path: captura("9-so-excluir.png") });
    await abrir();
    await pagina.waitForTimeout(100);
    confere("excluir ligado à mão continua ao recarregar", (await classesBotoes()) === "btn-concluir|btn-secundario btn-excluir-ag", await classesBotoes());

    // escolha salva antes desta versão (só a lista dos ocultos): o excluir passa a ficar oculto
    await pagina.evaluate(() => localStorage.setItem("agendaBotoes:u1", JSON.stringify(["coleta"])));
    await abrir();
    await pagina.waitForTimeout(100);
    let cls = await classesBotoes();
    confere("escolha antiga: mantém o que estava oculto e esconde o excluir", (await qtdBotoes()) === 11 && !cls.includes("btn-coleta") && !cls.includes("btn-excluir-ag") && cls.includes("btn-concluir"), cls);

    // lixo salvo não quebra
    await pagina.evaluate(() => localStorage.setItem("agendaBotoes:u1", "{quebrado"));
    await abrir();
    await pagina.waitForTimeout(100);
    confere("dado inválido é ignorado", (await qtdBotoes()) === 12);

    // ---------- ✅ marcar como concluído (expedição) ----------
    await pagina.evaluate(() => {
        window.__atualizados = [];
        atualizarAgendamento = async (id, dados) => {
            window.__atualizados.push({ id, dados });
            return { ...agendamentos.find(ag => ag.id === id), ...dados };
        };
    });
    confere("Cliente Três aparece na expedição", (await linhaDe("Cliente Três").count()) === 1);
    // responde Cancelar à pergunta (o apoio aceita os diálogos sozinho)
    await pagina.evaluate(() => { window.__confirm = window.confirm; window.confirm = (texto) => { window.__pergunta = texto; return false; }; });
    await linhaDe("Cliente Três").locator("button.btn-concluir").click();
    await pagina.waitForTimeout(100);
    const aviso = await pagina.evaluate(() => { window.confirm = window.__confirm; return window.__pergunta || ""; });
    confere("pergunta antes e, cancelando, não muda nada", aviso.includes("WAE18R002 — Cliente Três") && aviso.includes("não é excluído") && (await pagina.evaluate(() => window.__atualizados.length)) === 0 && (await linhaDe("Cliente Três").count()) === 1, aviso);
    await linhaDe("Cliente Três").locator("button.btn-concluir").click();
    await pagina.waitForTimeout(150);
    const salvo = await pagina.evaluate(() => window.__atualizados);
    confere("✅ salva o status Concluído", salvo.length === 1 && salvo[0].id === 3 && salvo[0].dados.status === "Concluído", salvo);
    confere("concluído sai da expedição (sem excluir)", (await linhaDe("Cliente Três").count()) === 0 && (await pagina.evaluate(() => agendamentos.some(ag => ag.id === 3 && ag.status === "Concluído"))));
    confere("avisa que concluiu", (await pagina.innerText("#toast")).includes("concluído"), await pagina.innerText("#toast"));
    await modo("transportador");
    confere("no transportador continua, como Concluído", (await linhaDe("Cliente Três").count()) === 1 && (await linhaDe("Cliente Três").locator("button.btn-concluir").count()) === 0);
    await modo("expedicao");
    await pagina.evaluate(() => { atualizarAgendamento = async () => { throw new Error("sem rede"); }; });
    await linhaDe("Cliente Cinco").locator("button.btn-concluir").click();
    await pagina.waitForTimeout(150);
    confere("falha ao salvar: avisa e a linha fica", (await pagina.innerText("#toast")).includes("Erro ao marcar como concluído") && (await linhaDe("Cliente Cinco").count()) === 1, await pagina.innerText("#toast"));
    erros.splice(0, erros.length, ...erros.filter(e => !/Falha ao marcar como concluído/.test(e)));
    await abrir();
    await pagina.waitForTimeout(100);
    erros.length = erros.filter(e => !/inválidos/.test(e)).length;

    await pagina.evaluate(() => { localStorage.clear(); });

    // ---------- duplicar (mesma demanda em outro dia) ----------
    await abrir();
    await pagina.waitForTimeout(100);
    await pagina.locator("tr.ag-item", { hasText: "WAE18R001" }).locator(".btn-duplicar").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    const copia = await pagina.evaluate(() => ({
        novo: idEmEdicao === null,
        titulo: $("tituloModalAgenda").innerText,
        data: $("agData").value,
        focoNaData: document.activeElement === $("agData"),
        status: $("agStatus").value,
        plataforma: $("agPlataforma").value,
        cliente: $("agCliente").value,
        destino: $("agDestinoEndereco").value,
        contato: $("agContato").value,
        emails: $("agEmails").value,
        obs: $("agObsExpedicao").value,
        horario: $("agHorario").value,
        card: $("agCard").value,
        forma: $("agFormaPagamento").value,
        prazos: prazosDigitados(),
        pedido: $("agPedidoCompra").value,
        pedidoNumero: $("agPedidoNumero").value,
        aviso: $("avisoRascunho").innerText
    }));
    confere("duplicar abre um agendamento novo", copia.novo && copia.titulo === "Novo agendamento", copia);
    confere("duplicar: data em branco e com o cursor nela", copia.data === "" && copia.focoNaData, copia);
    confere("duplicar: copia equipamento, cliente, local, contato, e-mails, obs e horário",
        copia.plataforma === "WAE18R001" && copia.cliente === "Cliente Um" && copia.destino === "Rua B, 200, Centro, Brusque/SC" &&
        copia.contato === "João 47 9999" && copia.emails === "a@cliente.com" && copia.obs === "levar chave" && copia.horario === "08:00", copia);
    confere("duplicar: copia forma de pagamento e prazos", copia.forma === "Boleto" && copia.prazos.join("/") === "28/56", copia);
    confere("duplicar: card e pedido de compra não vão", copia.card === "" && copia.pedido === "nao" && copia.pedidoNumero === "", copia);
    confere("duplicar: status volta ao padrão e avisa", copia.status === "Confirmado" && copia.aviso.includes("Escolha a nova data"), copia);
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); });
    await pagina.locator("tr.ag-item", { hasText: "WTE14" }).locator(".btn-duplicar").click();
    confere("duplicar funciona em qualquer agendamento", (await pagina.inputValue("#agCliente")) === "Cliente Dois");
    await pagina.evaluate(() => { encerrarModalAgenda(); removerRascunho("novo"); localStorage.clear(); });

}, JANELA);
