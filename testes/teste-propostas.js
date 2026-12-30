// Propostas (propostas.html): a abertura (a forma de pagamento fica no ⚙️ Configurações e o
// aparelho novo começa no Cliente novo), o layout (em colunas no PC, um embaixo do outro na tela
// estreita), o 📅 Contar os dias (do dia 14 até o dia 22, os dois contam), o registro de cada
// Proposta Zap copiada para o Admin (uma vez por texto e cliente; a falha não impede a cópia) e o
// Limpar tudo (não mexe na configuração). A forma de pagamento, o total com seguro, o frete
// bonificado e o resumo ficam nos teste-propostas-*.js (o mesmo apoio-propostas.js). Banco
// simulado: nada aqui toca o Supabase de produção.
const { abrirPropostas } = require("./apoio-propostas.js");

abrirPropostas(async ({ pagina, confere, erros, captura, abrirConfig, fecharConfig, escolher, preencher, mensagem }) => {

    confere("fora do formulário: escondido até abrir Configurações", !(await pagina.isVisible("#formaPagamento")));
    confere("nada de pagamento dentro do card", await pagina.locator(".card #formaPagamento").count() === 0);
    await abrirConfig();
    confere("está nas Configurações", await pagina.locator("#modalConfig #formaPagamento").isVisible());
    confere("prazo escondido de início", !(await pagina.isVisible("#prazoPagamento")));
    confere("aparelho novo começa no Cliente novo, com a dica da regra", (await pagina.inputValue("#formaPagamento")) === "Cliente novo" && await pagina.isVisible("#dicaClienteNovo"), await pagina.inputValue("#formaPagamento"));
    await pagina.screenshot({ path: captura("21-config-padrao.png") });
    await fecharConfig();
    await preencher();

    // ---------- layout: PC em colunas, tela estreita um embaixo do outro ----------
    const caixas = () => pagina.evaluate(() => {
        const caixa = (seletor) => document.querySelector(seletor).getBoundingClientRect();
        const [t, d, r, f] = [caixa(".card-com-engrenagem"), caixa(".desconto-card"), caixa("#resumoProposta"), caixa("#painelFretes")];
        const fretesEmbaixoDoDesconto = Math.abs(f.left - d.left) < 2 && f.top >= d.bottom && f.top - d.bottom < 30;
        return {
            pc: r.left >= t.right && Math.abs(r.top - t.top) < 2 && d.left >= r.right && Math.abs(d.top - t.top) < 2 && fretesEmbaixoDoDesconto,
            meio: d.left >= t.right && Math.abs(d.top - t.top) < 2 && r.top >= t.bottom && Math.abs(r.left - t.left) < 2 && fretesEmbaixoDoDesconto,
            celular: d.top >= t.bottom && r.top >= d.bottom && f.top >= r.bottom && Math.abs(d.left - t.left) < 2 && Math.abs(r.left - t.left) < 2
        };
    });
    let layout = await caixas();
    confere("PC (1400px): textos | resumo | desconto, fretes embaixo do desconto", layout.pc, layout);
    await pagina.screenshot({ path: captura("26-propostas-pc-colunas.png") });
    await pagina.setViewportSize({ width: 1000, height: 900 });
    layout = await caixas();
    confere("1000px: textos e resumo à esquerda, desconto e fretes à direita", layout.meio, layout);
    // a barra lateral (style.css) tira espaço; escondida (« Esconder, menu.js), devolve
    await pagina.setViewportSize({ width: 1250, height: 900 });
    const comBarra = await caixas();
    await pagina.click(".btn-esconder-barra");
    const semBarra = await caixas();
    await pagina.click(".btn-esconder-barra");
    confere("1250px: com a barra lateral aberta, 2 colunas; escondida, as 3 (e sem rolar para o lado)",
        comBarra.meio && semBarra.pc && (await pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)), { comBarra, semBarra });
    await pagina.setViewportSize({ width: 390, height: 900 });
    layout = await caixas();
    confere("390px: textos, desconto, resumo e fretes um embaixo do outro", layout.celular, layout);
    await pagina.setViewportSize({ width: 1400, height: 900 });

    // ---------- 📅 Contar os dias: "do dia 14 até o dia 22" (os dois contam) ----------
    const contas = await pagina.evaluate(() => {
        const hoje = new Date(2026, 11, 2); // quarta, 02/12/2026
        const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const resumir = (de, ate) => {
            const conta = contarDias(de, ate, hoje);
            if(!conta || conta.erro) return conta ? conta.erro : null;
            return [iso(conta.de), iso(conta.ate), conta.dias, conta.periodo].join(" ");
        };
        return {
            simples: resumir("14", "22"), mesmoDia: resumir("14", "14"), viraMes: resumir("28", "5"),
            diaQueJaPassou: resumir("1", "10"), hoje: resumir("2", "15"), diaMes: resumir("14/12", "05/01"),
            completa: resumir("14/12/2026", "20/01/2027"), anoCurto: resumir("14.12.26", "22-12-26"), dia31: resumir("31", "2"),
            fevereiro: resumir("1/2", "28/2"), exato: resumir("1", "7"), invertida: resumir("22/12/2026", "14/12/2026"),
            invalida: resumir("32", "5"), naoExiste: resumir("30/02", "5"), semFinal: resumir("14", ""), vazio: resumir("", "")
        };
    });
    confere("contar: 14 a 22 = 9 dias (os dois contam); não tem na tabela, o próximo é 10", contas.simples === "2026-12-14 2026-12-22 9 10", contas.simples);
    confere("contar: o mesmo dia = 1 dia; 1 a 7 = 7 (da tabela)", contas.mesmoDia === "2026-12-14 2026-12-14 1 1" && contas.exato === "2027-01-01 2027-01-07 7 7", [contas.mesmoDia, contas.exato]);
    confere("contar: só o dia é o próximo com esse número (hoje conta; o 1 já passou: janeiro)", contas.hoje === "2026-12-02 2026-12-15 14 14" && contas.diaQueJaPassou === "2027-01-01 2027-01-10 10 10", [contas.hoje, contas.diaQueJaPassou]);
    confere("contar: o dia final menor que o inicial vira o mês seguinte (28 a 5 = 9; 31 a 2 = 3)", contas.viraMes === "2026-12-28 2027-01-05 9 10" && contas.dia31 === "2026-12-31 2027-01-02 3 3", [contas.viraMes, contas.dia31]);
    confere("contar: dia/mês e a data inteira (acima de 30, de 30 em 30)", contas.diaMes === "2026-12-14 2027-01-05 23 28" && contas.completa === "2026-12-14 2027-01-20 38 60" && contas.anoCurto === "2026-12-14 2026-12-22 9 10" && contas.fevereiro === "2027-02-01 2027-02-28 28 28", [contas.diaMes, contas.completa, contas.anoCurto, contas.fevereiro]);
    confere("contar: avisa data inválida, invertida e sem o dia final",
        contas.invertida === "O dia final é antes do inicial" && contas.invalida.startsWith("Dia inicial inválido") && contas.naoExiste.startsWith("Dia inicial inválido") && contas.semFinal === "Falta o dia final" && contas.vazio === null, contas);

    await pagina.fill("#periodos", "3");
    confere("📅 ao lado do Período; a caixa começa fechada", await pagina.isVisible(".periodo-linha #btnContarDias") && !(await pagina.isVisible("#contarDias")));
    await pagina.click("#btnContarDias");
    confere("📅 abre a caixa com o cursor no 'Do dia'", await pagina.isVisible("#contarDias") && (await pagina.evaluate(() => document.activeElement.id)) === "contarDiasDe");
    await pagina.fill("#contarDiasDe", "14/12/2026");
    confere("só o dia inicial: pede o final, sem o Usar", (await pagina.innerText("#contarDiasResultado")) === "Falta o dia final" && !(await pagina.isVisible("#btnUsarDias")));
    await pagina.fill("#contarDiasAte", "22/12/2026");
    const contado = await pagina.innerText("#contarDiasResultado");
    confere("14 a 22: as datas com o dia da semana, 9 dias e o próximo da tabela no botão",
        contado === "seg 14/12/2026 a ter 22/12/2026 = 9 dias · não tem na tabela: o próximo é 10 dias" && (await pagina.innerText("#btnUsarDias")) === "Usar 10 dias", contado);
    await pagina.locator(".card-com-engrenagem").screenshot({ path: captura("27-propostas-contar-dias.png") });
    await pagina.press("#contarDiasAte", "Enter");
    await pagina.waitForTimeout(100);
    const usado = await pagina.evaluate(() => ({ periodo: $("periodo").value, periodos: $("periodos").value, info: obterPeriodoProposta(), salvo: JSON.parse(localStorage.getItem("propostaCache") || "{}").periodo }));
    confere("Enter usa: Período 10 e Períodos vazio (vale para as contas e fica salvo), a caixa fecha e avisa",
        usado.periodo === "10" && usado.periodos === "" && usado.info.valido && usado.info.diasTotal === 10 && usado.salvo === "10" && !(await pagina.isVisible("#contarDias")) && (await pagina.innerText("#toast")).includes("Período: 10 dias"), usado);
    await pagina.click("#btnContarDias");
    confere("reabrir: as datas continuam lá", (await pagina.inputValue("#contarDiasDe")) === "14/12/2026" && (await pagina.inputValue("#contarDiasAte")) === "22/12/2026");
    await pagina.fill("#contarDiasAte", "27");
    confere("só o dia final: a partir do inicial (14 a 27 = 14 dias, da tabela)", (await pagina.innerText("#contarDiasResultado")) === "seg 14/12/2026 a dom 27/12/2026 = 14 dias", await pagina.innerText("#contarDiasResultado"));
    await pagina.click("#btnUsarDias");
    confere("botão Usar 14 dias", (await pagina.inputValue("#periodo")) === "14" && !(await pagina.isVisible("#contarDias")));
    await pagina.click("#btnContarDias");
    await pagina.press("#contarDiasDe", "Escape");
    confere("Esc fecha a caixa", !(await pagina.isVisible("#contarDias")));
    await pagina.fill("#periodo", "28");

    // ---------- registro para o admin ----------
    await pagina.evaluate(() => {
        window.__registros = [];
        supabaseClient.from = (tabela) => ({ insert: async (linha) => { window.__registros.push({ tabela, linha }); return { error: null }; } });
    });
    await pagina.fill("#nomeCliente", "Cliente Teste");
    const oportunidade = await pagina.evaluate(() => [document.getElementById("textoOportunidade").innerText, formatarData(new Date())]);
    confere("Oportunidade ZOHO: só o cliente e a data", oportunidade[0] === `CLIENTE TESTE_${oportunidade[1]}`, oportunidade[0]);
    const copiado = await mensagem();
    let registros = await pagina.evaluate(() => window.__registros);
    const r = registros[0]?.linha || {};
    const equip = r.dados?.equipamentos?.[0] || {};
    confere("copiar registra uma vez", registros.length === 1 && registros[0].tabela === "propostas_copiadas", registros.length);
    confere("registro tem cliente, cidade e o texto copiado", r.cliente === "Cliente Teste" && r.cidade === "Brusque" && r.texto === copiado, { cliente: r.cliente, cidade: r.cidade });
    // o seguro de mentira é de 10% (dados-regras-comerciais.js)
    confere("registro tem o equipamento e os valores", equip.modelo === "WAE18" && equip.quantidade === 1 && equip.valorFinal === 1000 && equip.seguro === 100 && r.valor_total === 1100, equip);
    confere("registro tem período, frete e configurações", r.dados.diasTotal === 28 && r.dados.frete === 500 && r.dados.configuracoes.emojis === true && r.dados.configuracoes.locacaoComplementar === false && r.dados.configuracoes.aprovacaoCadastral === true && r.dados.cidadeSaida === "Itajaí", r.dados);
    confere("registro tem o aparelho", r.aparelho?.tipo === "computador" && !!r.aparelho.navegador, r.aparelho);
    confere("quem fez o banco preenche (não vai do navegador)", !("usuario_email" in r) && !("usuario_id" in r), Object.keys(r));
    await mensagem();
    registros = await pagina.evaluate(() => window.__registros);
    confere("copiar a mesma proposta de novo não repete o registro", registros.length === 1, registros.length);
    await pagina.fill("#nomeCliente", "Outro Cliente");
    await mensagem();
    registros = await pagina.evaluate(() => window.__registros);
    confere("outro cliente com o mesmo texto registra", registros.length === 2, registros.length);
    await pagina.evaluate(() => { supabaseClient.from = () => ({ insert: async () => { throw new Error("sem rede"); } }); });
    await pagina.fill("#nomeCliente", "Terceiro");
    const mesmoAssim = await mensagem();
    confere("falha ao registrar não impede a cópia", mesmoAssim.length > 0);
    erros.splice(0, erros.length, ...erros.filter(e => !e.includes("Falha ao registrar a Proposta Zap")));

    // textContent: com o modal fechado o innerText não é confiável
    const botaoAprovacao = () => pagina.$eval("#btnAprovacaoCadastral", b => [b.textContent.trim(), b.classList.contains("ativo")]);

    // ---------- limpar tudo ----------
    await escolher("Boleto");
    await pagina.click("#btnAprovacaoCadastral");
    await fecharConfig();
    await pagina.selectOption("#freteBonificado", "entrega");
    await pagina.click(".btn-limpar-tudo");
    await pagina.waitForTimeout(100);
    confere("limpar tudo não mexe na configuração", (await pagina.inputValue("#formaPagamento")) === "Boleto");
    confere("limpar tudo ativa de novo a aprovação cadastral (o próximo cliente pode ser novo)", (await pagina.evaluate(() => aprovacaoCadastralAtiva)) === true && JSON.stringify(await botaoAprovacao()) === JSON.stringify(["Mediante aprovação cadastral: Ativado", true]), await botaoAprovacao());
    confere("limpar tudo limpa o formulário", (await pagina.inputValue("#cidade")) === "" && (await pagina.inputValue("#freteBonificado")) === "");

});
