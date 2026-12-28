// Agenda: os botões da linha. O 🔘 Botões (ligar e desligar cada um, salvo por usuário e valendo
// nos dois modos, a coluna que cresce com eles, o último que não desliga, a escolha antiga e o
// salvo quebrado), o jeito deles na linha (empilhados em duas fileiras, o padrão, alinhados de uma
// linha para a outra; numa fileira só; ou num botão só ☰, com a telinha que abre com os nomes, fecha
// ao usar um botão, com Esc e clicando fora, fica aberta com o ✉️ e segura a recarga ao vivo), o ✅
// Marcar como concluído da expedição (pergunta antes; sai da expedição sem ser excluído e continua
// no transportador; a falha ao salvar avisa) e o 📆 Duplicar (abre um agendamento novo com a data em
// branco; card e pedido de compra não vão). Banco simulado: nada aqui toca o Supabase de produção.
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
    // empilhados, o mais à direita pode não ser o último
    const cabe = () => pagina.$eval("tr.ag-item td.ag-lado", td => {
        const direita = Math.max(...[...td.querySelectorAll("button")].map(b => b.getBoundingClientRect().right));
        return direita <= td.getBoundingClientRect().right + 1;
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

    // ---------- o jeito dos botões na linha (🔘 Botões) ----------
    await abrir();
    await pagina.waitForTimeout(100);
    await modo("expedicao");
    // as fileiras (pelo topo de cada botão) e se o 1º de cada coluna está em cima do da fileira de baixo
    const arrumacao = () => pagina.$eval("tr.ag-item .ag-botoes", b => {
        const caixas = [...b.children].map(c => c.getBoundingClientRect());
        const topos = [...new Set(caixas.map(c => Math.round(c.top)))];
        const colunas = caixas.filter(c => Math.round(c.top) === topos[0]).length;
        const alinhados = caixas.slice(colunas).every((c, i) => Math.abs(c.left - caixas[i].left) < 1 && Math.abs(c.width - caixas[i].width) < 1);
        return { jeito: b.dataset.jeito, quantos: caixas.length, fileiras: topos.length, colunas, alinhados };
    });
    let arr = await arrumacao();
    confere("de início, empilhados: 12 botões em duas fileiras de 6, alinhados", arr.jeito === "empilhados" && arr.quantos === 12 && arr.fileiras === 2 && arr.colunas === 6 && arr.alinhados, arr);
    await abreOpcao("#btnBotoes");
    const jeitoMarcado = () => pagina.$eval("#jeitoBotoesLinha input:checked", e => e.value);
    confere("o 🔘 Botões mostra os 3 jeitos, com o empilhados marcado", (await pagina.$$eval("#jeitoBotoesLinha input[type=radio]", l => l.length)) === 3 && (await jeitoMarcado()) === "empilhados");
    await pagina.screenshot({ path: captura("10-empilhados.png") });
    for(const nome of ["Copiar faturamento", "Copiar pedido de card", "Criar coleta", "Criar transferência", "Criar troca técnica", "Emails (", "Fotos da entrega", "Duplicar"]){
        await caixaBotao(nome).uncheck();
    }
    arr = await arrumacao();
    confere("empilhados com até 4 botões: numa fileira só", arr.quantos === 4 && arr.fileiras === 1, arr);
    await caixaBotao("Copiar faturamento").check();
    arr = await arrumacao();
    confere("empilhados com 5: 4 em cima e 1 embaixo, alinhado", arr.quantos === 5 && arr.fileiras === 2 && arr.colunas === 4 && arr.alinhados, arr);
    await pagina.evaluate(() => { localStorage.clear(); carregarBotoesLinha(); renderizarAgenda(); desenharPainelBotoes(); });

    await pagina.check("#jeitoBotoesLinha input[value=fileira]");
    arr = await arrumacao();
    confere("numa fileira só: os 12 lado a lado", arr.jeito === "fileira" && arr.quantos === 12 && arr.fileiras === 1, arr);

    await pagina.check("#jeitoBotoesLinha input[value=menu]");
    await pagina.mouse.click(5, 5);
    const telinha = ".ag-botoes.aberto";
    const um = linhaDe("Cliente Um");
    confere("num botão só: a linha mostra só o ☰", (await um.locator(".btn-acoes-linha").isVisible()) && !(await um.locator(".ag-botoes").isVisible()) && (await pagina.locator(".btn-acoes-linha").count()) === (await pagina.locator("tr.ag-item").count()));
    await um.locator(".btn-acoes-linha").click();
    const aberta = await pagina.evaluate(() => {
        const t = document.querySelector(".ag-botoes.aberto");
        const abrir = acoesLinhaAberta?.abrir;
        const ct = t.getBoundingClientRect(), ca = abrir.getBoundingClientRect();
        return {
            texto: t.innerText, naPagina: t.parentElement === document.body, expandido: abrir.getAttribute("aria-expanded"),
            // embaixo, em cima ou ao lado do ☰, sem cobrir ele
            junto: ct.top >= ca.bottom - 1 || ct.bottom <= ca.top + 1 || ct.right <= ca.left + 1 || ct.left >= ca.right - 1,
            naTela: ct.left >= 0 && ct.right <= innerWidth && ct.top >= 0 && ct.bottom <= innerHeight,
            foco: t.contains(document.activeElement), ocupada: agendaOcupada()
        };
    });
    confere("☰ abre a telinha com o nome de cada botão", ["Marcar como concluído", "Copiar agendamento", "Copiar faturamento", "Emails", "Fotos da entrega", "Editar"].every(nome => aberta.texto.includes(nome)) && !aberta.texto.includes("Excluir"), aberta.texto);
    confere("a telinha abre junto do ☰, na tela, com o foco nela", aberta.naPagina && aberta.expandido === "true" && aberta.junto && aberta.naTela && aberta.foco, aberta);
    confere("com a telinha aberta, a recarga ao vivo espera", aberta.ocupada);
    await pagina.screenshot({ path: captura("11-menu-aberto.png") });
    await pagina.keyboard.press("Escape");
    const fechou = () => pagina.evaluate(() => ({
        aberta: !!document.querySelector(".ag-botoes.aberto"),
        nasLinhas: document.querySelectorAll("tr.ag-item td.ag-lado .ag-botoes").length === document.querySelectorAll("tr.ag-item").length
    }));
    let estado = await fechou();
    confere("Esc fecha a telinha, que volta para a linha (e o foco para o ☰)", !estado.aberta && estado.nasLinhas && (await pagina.evaluate(() => document.activeElement?.classList.contains("btn-acoes-linha"))), estado);
    await um.locator(".btn-acoes-linha").click();
    await um.locator(".btn-acoes-linha").click();
    confere("o mesmo ☰ de novo fecha", !(await fechou()).aberta);
    await um.locator(".btn-acoes-linha").click();
    await pagina.mouse.click(5, 5);
    confere("clicar fora fecha", !(await fechou()).aberta);
    await um.locator(".btn-acoes-linha").click();
    await pagina.locator(telinha).locator(".btn-email").click();
    confere("o ✉️ da telinha abre o menu dos emails e ela fica aberta", (await pagina.isVisible("#menuEmails.aberto")) && (await pagina.isVisible(telinha)));
    await pagina.screenshot({ path: captura("12-menu-emails.png") });
    await pagina.keyboard.press("Escape");
    confere("Esc fecha os dois", !(await pagina.isVisible("#menuEmails.aberto")) && !(await fechou()).aberta);
    await um.locator(".btn-acoes-linha").click();
    await pagina.locator(telinha).locator("button[title='Editar']").click();
    await pagina.waitForSelector(".modal-overlay.aberto");
    estado = await fechou();
    confere("usar um botão da telinha faz o que ele faz e fecha ela", !estado.aberta && estado.nasLinhas && (await pagina.inputValue("#agCliente")) === "Cliente Um", estado);
    await pagina.evaluate(() => fecharModalAgenda());
    await pagina.waitForTimeout(100);

    await abrir();
    await pagina.waitForTimeout(100);
    await modo("expedicao");
    const salvoJeito = await pagina.evaluate(() => JSON.parse(localStorage.getItem("agendaBotoes:u1")).jeito);
    confere("o jeito continua ao recarregar", salvoJeito === "menu" && (await linhaDe("Cliente Um").locator(".btn-acoes-linha").isVisible()), salvoJeito);
    await pagina.evaluate(() => localStorage.setItem("agendaBotoes:u1", JSON.stringify({ ocultos: [], mostrados: [], jeito: "outro" })));
    await abrir();
    await pagina.waitForTimeout(100);
    confere("jeito que não existe: volta ao empilhados", (await arrumacao()).jeito === "empilhados");
    await pagina.evaluate(() => { localStorage.clear(); });

}, JANELA);
