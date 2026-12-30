// Propostas (propostas.html): o resumo da proposta. A diária (de tabela, com desconto, por
// máquina, a da proposta e pelo total de dias), o limite do desconto pelo total de máquinas (em
// vermelho acima dele), o acréscimo e o desconto de 1 período no formato do Zoho, o período
// inválido e o Limpar tudo; e o que foi digitado enquanto as tabelas carregam, que não grava
// por cima da proposta salva. Banco simulado: nada aqui toca o Supabase de produção. O seguro e
// os limites são as regras de mentira do dados-regras-comerciais.js (seguro de 10%; limite de
// 25% com 1 máquina, 20% com 2 ou 3, 12% com 4 ou 5 e 4% com 6 ou mais).
const { abrirPropostas } = require("./apoio-propostas.js");

abrirPropostas(async ({ pagina, confere, captura, fecharConfig, escolher, preencher, usarTabela, zapAtual, linhaZap, resumo }) => {

    // como o teste-propostas-bonificado.js deixa a tela: o Boleto, dois equipamentos (o WAE18 e o
    // WTE12) com o total com seguro e o frete dentro do total
    await escolher("Boleto");
    await fecharConfig();
    await usarTabela();
    await preencher();
    await pagina.click("#btnFreteNoTotal");
    await pagina.click(".equipamento-linha .btn-add-equipamento");
    await pagina.locator(".equipamento-linha .equipamento").nth(1).fill("WTE12");
    await pagina.locator(".descTotalSeguro").nth(1).fill("3.000,00");
    await pagina.locator(".descTotalSeguro").nth(0).fill("800");
    let rs, zap;

    // ---------- diária (no resumo) ----------
    await pagina.click("#btnFreteNoTotal");
    await pagina.locator(".descTotalSeguro").nth(0).fill("");
    await pagina.locator(".descTotalSeguro").nth(1).fill("");
    rs = await resumo();
    // 5.500,00 / 28 dias = 196,43; com o seguro de 10% = 216,07
    confere("diária sem desconto, com o seguro ao lado", rs.eq[0].linhas["📅 Diária"] === "R$ 196,43" && rs.eq[0].notas.includes("com seguro R$ 216,07") && !rs.eq[0].notas.includes("tabela") && !("Tabela" in rs.eq[0].linhas), rs.eq[0]);
    await pagina.locator(".descPercentual").nth(0).fill("10");
    rs = await resumo();
    confere("com desconto mostra a diária de tabela (1 período: sem a nota do período)", rs.eq[0].linhas["📅 Diária"] === "R$ 176,79" && rs.eq[0].notas.includes("tabela R$ 196,43") && !rs.eq[0].notas.includes("de 1 período") && rs.eq[0].linhas["Desconto"] === "R$ 550,00 (10,00%)", rs.eq[0]);
    confere("10% de desconto não fica vermelho", !rs.eq[0].descontoAlto && !rs.eq[0].notas.includes("Desconto acima"), rs.eq[0]);
    // o limite cai com o total de máquinas da proposta (aqui: WAE18 + WTE12 = 2 máquinas); entre
    // duas faixas da regra, vale a de baixo (3 = a do 2, 5 = a do 4)
    const limites = await pagina.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 12].map(limiteDescontoResumo));
    confere("limite do desconto pelo total de máquinas: 1 = 25%, 2 e 3 = 20%, 4 e 5 = 12%, 6 ou mais = 4%", limites.join() === "25,20,20,12,12,4,4,4", limites);
    await pagina.locator(".descPercentual").nth(0).fill("20");
    rs = await resumo();
    confere("2 máquinas: 20% certinho não fica vermelho", !rs.eq[0].descontoAlto, rs.eq[0]);
    await pagina.locator(".descPercentual").nth(0).fill("20,5");
    rs = await resumo();
    const corDesconto = await pagina.evaluate(() => getComputedStyle(document.querySelector(".resumo-desconto-alto .resumo-valor")).color);
    // 20,5% de 5.500,00 = 1.127,50
    confere("2 máquinas: acima de 20% em vermelho com destaque e aviso", rs.eq[0].descontoAlto && rs.eq[0].linhas["Desconto"] === "R$ 1.127,50 (20,50%)" && rs.eq[0].notas.includes("⚠️ Desconto acima de 20% (limite com 2 máquinas na proposta)") && corDesconto === "rgb(248, 113, 113)", [rs.eq[0], corDesconto]);
    await pagina.locator(".desconto-card").scrollIntoViewIfNeeded();
    await pagina.screenshot({ path: captura("27-propostas-desconto-alto.png") });
    // a quantidade das outras linhas também conta: 1 + 5 = 6 máquinas, limite 4%
    await pagina.locator(".descPercentual").nth(0).fill("10");
    await pagina.locator(".quantidadeEquipamento").nth(1).fill("5");
    rs = await resumo();
    confere("6 máquinas (1 + 5x): 10% já passa do limite de 4%", rs.eq[0].descontoAlto && rs.eq[0].notas.includes("⚠️ Desconto acima de 4% (limite com 6 máquinas na proposta)"), rs.eq[0]);
    await pagina.locator(".quantidadeEquipamento").nth(1).fill("3");
    rs = await resumo();
    confere("4 máquinas (1 + 3x): 10% fica dentro dos 12%", !rs.eq[0].descontoAlto, rs.eq[0]);
    await pagina.locator(".quantidadeEquipamento").nth(1).fill("2");
    rs = await resumo();
    confere("quantidade: diária da linha e por máquina", rs.eq[1]?.titulo === "2x WTE12" && rs.eq[1].linhas["📅 Diária"] === "R$ 214,29" && rs.eq[1].notas.includes("R$ 107,14 por máquina"), rs.eq[1]);
    // 176,79 + 214,29 (as diárias sem arredondar: 391,0714...), com o seguro de 10% = 430,18
    confere("com 2 equipamentos mostra a diária da proposta", rs.total.linhas["📅 Diária da proposta"] === "R$ 391,07" && rs.total.notas.includes("com seguro R$ 430,18"), rs.total);
    await pagina.screenshot({ path: captura("25-propostas-resumo.png"), fullPage: true });
    // acréscimo: no Zoho entra como desconto negativo; o por máquina já sai no formato de lá
    const numeroTela = (texto) => Number(String(texto).replace(/^R\$ /, "").replace(/ \(.*$/, "").replace(/\./g, "").replace(",", "."));
    await pagina.locator(".quantidadeEquipamento").nth(0).fill("2");
    rs = await resumo();
    await pagina.locator(".descValorDesejado").nth(0).fill(String(Math.round(numeroTela(rs.eq[0].linhas["Tabela"]) * 1.3)));
    rs = await resumo();
    const acrescimo = numeroTela(rs.eq[0].linhas["Acréscimo"] || "0");
    const porMaquina = "-" + (acrescimo / 2).toFixed(2);
    const zohoAcrescimo = await pagina.evaluate(async () => {
        const secao = document.querySelectorAll("#conteudoResumo .resumo-secao")[0];
        const copiados = [];
        for(const botao of secao.querySelectorAll(".resumo-zoho")){
            window.__copiado = null;
            botao.click();
            await new Promise(r => setTimeout(r, 30));
            copiados.push(window.__copiado);
        }
        return copiados;
    });
    confere("acréscimo por máquina no formato do Zoho, com menos", acrescimo > 0 && rs.eq[0].notas.includes(`${porMaquina} por máquina`), [porMaquina, rs.eq[0]]);
    confere("📋 do acréscimo copia negativo (total e por máquina)", zohoAcrescimo.join() === [(-acrescimo).toFixed(2), porMaquina].join(), zohoAcrescimo);
    await pagina.locator("#conteudoResumo .resumo-secao").nth(0).screenshot({ path: captura("25b-propostas-acrescimo-por-maquina.png") });
    // volta como estava: os testes seguintes usam o primeiro com 1 máquina e 10%
    await pagina.locator(".quantidadeEquipamento").nth(0).fill("1");
    await pagina.locator(".descPercentual").nth(0).fill("10");

    await pagina.fill("#periodo", "60");
    rs = await resumo();
    confere("60 dias: diária pelo total de dias", rs.eq[0].linhas["📅 Diária"] === "R$ 180,00" && rs.periodo === "60 dias (2 períodos de 30)" && rs.eq[0].notas.includes("tabela R$ 200,00"), [rs.periodo, rs.eq[0]]);
    // o desconto vai no Zoho por período (e por máquina): o 📋 copia o de 1 período
    const zohoDaSecao = () => pagina.evaluate(async () => {
        const copiados = [];
        for(const botao of document.querySelectorAll("#conteudoResumo .resumo-secao")[0].querySelectorAll(".resumo-zoho")){
            window.__copiado = null;
            botao.click();
            await new Promise(r => setTimeout(r, 30));
            copiados.push(window.__copiado);
        }
        return copiados;
    });
    confere("60 dias: desconto de 1 período, 📋 copia ele", rs.eq[0].linhas["Desconto"] === "R$ 600,00 (10,00%)" && rs.eq[0].notas.startsWith("de 1 período (30 dias)") && (await zohoDaSecao()).join() === "600.00", [rs.eq[0], await zohoDaSecao()]);
    await pagina.locator(".quantidadeEquipamento").nth(0).fill("2");
    rs = await resumo();
    confere("60 dias e 2 máquinas: por máquina também é de 1 período", rs.eq[0].linhas["Desconto"] === "R$ 1.200,00 (10,00%)" && rs.eq[0].notas.includes("600.00 por máquina") && (await zohoDaSecao()).join() === "1200.00,600.00", [rs.eq[0], await zohoDaSecao()]);
    await pagina.locator(".resumo-card").screenshot({ path: captura("25c-propostas-desconto-por-periodo.png") });
    await pagina.locator(".quantidadeEquipamento").nth(0).fill("1");
    await pagina.evaluate(() => { valorDiariaAtivo = true; });
    zap = await zapAtual();
    confere("a Proposta Zap mostra a mesma diária", linhaZap(zap, "Valor da locação").includes("( Diária = R$ 180,00 )"), linhaZap(zap, "Valor da locação"));
    await pagina.evaluate(() => { valorDiariaAtivo = false; });

    await pagina.fill("#periodo", "45");
    confere("período inválido: resumo pede para preencher", (await resumo()).vazio);
    await pagina.fill("#periodo", "28");
    await pagina.locator(".equipamento-linha .btn-remover-equipamento").nth(1).click();
    rs = await resumo();
    confere("um equipamento: sem a diária da proposta", rs.eq.length === 1 && !("📅 Diária da proposta" in rs.total.linhas), rs.total);
    await pagina.locator(".descPercentual").nth(0).fill("25");
    rs = await resumo();
    confere("1 máquina: 25% certinho não fica vermelho", !rs.eq[0].descontoAlto, rs.eq[0]);
    await pagina.locator(".descPercentual").nth(0).fill("25,5");
    rs = await resumo();
    confere("1 máquina: acima de 25% avisa", rs.eq[0].descontoAlto && rs.eq[0].notas.includes("⚠️ Desconto acima de 25% (limite com 1 máquina na proposta)"), rs.eq[0]);
    await pagina.click(".btn-limpar-tudo");
    await pagina.waitForTimeout(100);
    confere("limpar tudo esvazia o resumo", (await resumo()).vazio);

    // ---------- digitar enquanto as tabelas carregam não apaga a proposta salva ----------
    // o init só repõe o que estava salvo depois de carregar as tabelas (internet lenta)
    await pagina.fill("#nomeCliente", "Cliente Guardado");
    await pagina.waitForTimeout(100);
    const nomeSalvo = () => pagina.evaluate(() => JSON.parse(localStorage.getItem("propostaCache") || "{}").nomeCliente);
    await pagina.addInitScript(() => { window.__segurarBanco = new Promise(pronto => { window.__liberarBanco = pronto; }); });
    await pagina.goto("http://agenda.test/propostas.html");
    await pagina.fill("#nomeCliente", "Digitado antes de carregar");
    await pagina.waitForTimeout(100);
    confere("digitar antes de repor o que estava salvo não grava por cima", (await nomeSalvo()) === "Cliente Guardado", await nomeSalvo());
    await pagina.evaluate(() => window.__liberarBanco());
    await pagina.waitForTimeout(150);
    confere("carregou: repõe a proposta salva", (await pagina.inputValue("#nomeCliente")) === "Cliente Guardado", await pagina.inputValue("#nomeCliente"));
    await pagina.fill("#nomeCliente", "Cliente Depois");
    await pagina.waitForTimeout(100);
    confere("depois de repor, volta a salvar", (await nomeSalvo()) === "Cliente Depois", await nomeSalvo());

});
