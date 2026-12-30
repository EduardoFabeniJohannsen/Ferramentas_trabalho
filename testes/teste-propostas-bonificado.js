// Propostas (propostas.html): o frete bonificado (a entrega, a retirada ou as duas de graça):
// o resumo, o Zap e o Copiar frete (normal e da locação complementar) de cada um, o terceirizado
// com um boleto só, o que fica salvo, a bitributação tirada no card e o frete dentro do total
// com dois equipamentos (sai do primeiro que usa o total; o total que não cobre o frete avisa).
// Banco simulado: nada aqui toca o Supabase de produção. As regras são as de mentira do
// dados-regras-comerciais.js: seguro de 10% (locação = o que sobra do total / 1,1), bitributação
// de 50% e o boleto do frete de 10 dias.
const { abrirPropostas } = require("./apoio-propostas.js");

abrirPropostas(async ({ pagina, confere, captura, abrir, fecharConfig, escolher, preencher, usarTabela, zapAtual, linhaZap, resumo, desejado, resultadoBloco, copiarFreteCom, freteLocComp, OBS }) => {

    // como o teste-propostas-total-seguro.js deixa a tela: o Boleto, o total com seguro de 5.000,00,
    // o frete dentro do total e a locação complementar ligada
    await escolher("Boleto");
    await fecharConfig();
    await usarTabela();
    await preencher();
    await pagina.fill(".descTotalSeguro", "5.000,00");
    await pagina.click("#btnFreteNoTotal");
    await pagina.evaluate(() => alternarLocacaoComplementar());
    let rs, zap, locComp;

    // ---------- frete bonificado (a entrega ou a retirada de graça) ----------
    const freteZoho = async () => (await copiarFreteCom(false)) || "";
    const bordaBonificado = () => pagina.evaluate(() => getComputedStyle(document.getElementById("freteBonificado")).borderColor);
    const VERDE = "rgb(22, 163, 74)";
    confere("frete bonificado: nenhum por padrão, sem destaque", (await pagina.inputValue("#freteBonificado")) === "" && (await bordaBonificado()) !== VERDE, await bordaBonificado());
    await pagina.selectOption("#freteBonificado", "entrega");
    rs = await resumo();
    // um frete de 500,00 + 50% = 750,00; (5.000,00 - 750,00) / 1,1 = 3.863,64
    confere("entrega bonificada: locação complementar de um frete só", (await desejado()) === "3.863,64" && rs.frete.linhas["Locação complementar"] === "R$ 750,00" && rs.frete.notas.includes("R$ 500,00 x 1 (entrega bonificada) + 50% bitributação") && rs.total.linhas["Valor final com frete"] === "R$ 5.000,00", [await desejado(), rs.frete, rs.total]);
    confere("frete bonificado fica em verde", (await bordaBonificado()) === VERDE, await bordaBonificado());
    await pagina.screenshot({ path: captura("28-propostas-frete-bonificado.png") });
    zap = await zapAtual();
    confere("Zap: entrega bonificada e a retirada com o valor", linhaZap(zap, "Frete entrega") === "🚚 Frete entrega: Bonificado de Itajai x Brusque" && linhaZap(zap, "Frete retirada") === "🚚 Frete retirada: R$ 500,00 de Brusque x Itajai" && linhaZap(zap, "Total máquina + seguro").endsWith("R$ 5.000,00*"), [linhaZap(zap, "Frete entrega"), linhaZap(zap, "Frete retirada"), linhaZap(zap, "Total máquina + seguro")]);
    locComp = await freteLocComp();
    confere("Copiar frete (locação complementar): entrega bonificada", locComp === "- FRETE INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR\n  - ENTREGA BONIFICADA ( ITAJAÍ x BRUSQUE )\n  - RETIRADA ( BRUSQUE x ITAJAÍ )\n- CNPJ da NF de remessa - Filial de Itajaí\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS, locComp);
    let zohoFrete = await freteZoho();
    confere("Copiar frete (normal): BONIFICADO no lugar do valor da entrega", zohoFrete.includes("- Frete entrega: BONIFICADO - ITAJAÍ x BRUSQUE\n- Frete retirada: R$ 500,00 - BRUSQUE x ITAJAÍ"), zohoFrete);
    confere("Copiar frete (normal): as observações (o CNPJ de cada nota, o valor sujeito a alterações e a validade da regra), num bloco antes dos transportadores", zohoFrete.includes("o valor do frete.\n\n- CNPJ da NF de remessa - Filial de Itajaí\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS + "\n\nTransportadores Indicados:"), zohoFrete);
    confere("Copiar frete (normal): o boleto com os dias da regra", zohoFrete.startsWith("- FRETE POR CONTA DO CLIENTE / FATURADOS DO TRANSPORTADOR DIRETO PARA O CLIENTE ( Boleto - 10 DD )\n"), zohoFrete.split("\n")[0]);

    await pagina.selectOption("#freteBonificado", "retirada");
    zap = await zapAtual();
    confere("Zap: retirada bonificada", linhaZap(zap, "Frete entrega") === "🚚 Frete entrega: R$ 500,00 de Itajai x Brusque" && linhaZap(zap, "Frete retirada") === "🚚 Frete retirada: Bonificado de Brusque x Itajai", [linhaZap(zap, "Frete entrega"), linhaZap(zap, "Frete retirada")]);
    locComp = await freteLocComp();
    confere("Copiar frete (locação complementar): retirada bonificada", locComp === "- FRETE INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR\n  - ENTREGA ( ITAJAÍ x BRUSQUE )\n  - RETIRADA BONIFICADA ( BRUSQUE x ITAJAÍ )\n- CNPJ da NF de remessa - Filial de Itajaí\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS, locComp);
    zohoFrete = await freteZoho();
    confere("Copiar frete (normal): retirada bonificada", zohoFrete.includes("- Frete entrega: R$ 500,00 - ITAJAÍ x BRUSQUE\n- Frete retirada: BONIFICADO - BRUSQUE x ITAJAÍ"), zohoFrete);

    // terceirizado: um boleto só
    await pagina.evaluate(() => alternarLocacaoComplementar());
    rs = await resumo();
    // (5.000,00 - 500,00) / 1,1 = 4.090,91
    confere("terceirizado com a retirada bonificada: um frete no total e no resumo", (await desejado()) === "4.090,91" && rs.frete.linhas["Só a entrega"] === "R$ 500,00" && rs.frete.notas.includes("Retirada bonificada. Terceirizado: um boleto na entrega (boleto com vencimento em 10 dias)") && rs.total.linhas["Valor final"] === "R$ 4.500,00" && rs.total.linhas["Com o frete terceirizado"] === "R$ 5.000,00", [await desejado(), rs.frete, rs.total]);
    zap = await zapAtual();
    confere("Zap: terceirizado com um boleto só", zap.includes("(Nosso frete é terceirizado, sendo um boleto na entrega, boleto com vencimento em 10 dias)"), linhaZap(zap, "terceirizado"));

    // fica salvo (até trocar ou Limpar tudo)
    await pagina.waitForTimeout(100);
    confere("frete bonificado vai para o cache", (await pagina.evaluate(() => JSON.parse(localStorage.getItem("propostaCache")).freteBonificado)) === "retirada");
    await abrir();
    confere("recarregar mantém o frete bonificado", (await pagina.inputValue("#freteBonificado")) === "retirada" && (await bordaBonificado()) === VERDE, await bordaBonificado());
    await usarTabela();
    confere("recarregado recalcula com um frete só", (await desejado()) === "4.090,91", await desejado());
    await pagina.evaluate(() => alternarLocacaoComplementar());

    // as duas bonificadas: sem frete nenhum (nem precisa do valor)
    await pagina.selectOption("#freteBonificado", "ambas");
    rs = await resumo();
    confere("entrega e retirada bonificadas: nada de frete nas contas", (await desejado()) === "4.545,45" && rs.frete.linhas["Entrega e retirada"] === "Bonificadas" && !("Locação complementar" in rs.frete.linhas) && !rs.frete.notas.includes("Dentro do Total") && rs.total.linhas["Valor final"] === "R$ 5.000,00" && !("Com o frete terceirizado" in rs.total.linhas), [await desejado(), rs.frete, rs.total]);
    await pagina.fill("#valorFrete", "");
    zap = await zapAtual();
    confere("Zap: as duas bonificadas, sem o valor do frete e sem a observação", linhaZap(zap, "Frete entrega") === "🚚 Frete entrega: Bonificado de Itajai x Brusque" && linhaZap(zap, "Frete retirada") === "🚚 Frete retirada: Bonificado de Brusque x Itajai" && zap.includes("de Brusque x Itajai\n\n🎁 Cortesia") && !zap.includes("terceirizado") && !zap.includes("Locação Complementar") && linhaZap(zap, "Total máquina + seguro") === "💵 *Total máquina + seguro: R$ 5.000,00*", zap);
    const soBonificados = "- Frete entrega: BONIFICADO - ITAJAÍ x BRUSQUE\n- Frete retirada: BONIFICADO - BRUSQUE x ITAJAÍ\n- CNPJ da NF de remessa - Filial de Itajaí\n- CNPJ da cobrança da locação - Matriz Eldorado" + OBS;
    zohoFrete = await freteZoho();
    locComp = await freteLocComp();
    confere("Copiar frete, com ou sem locação complementar: as duas bonificadas copiam só as duas linhas e o CNPJ de cada nota", zohoFrete === soBonificados && locComp === soBonificados, [zohoFrete, locComp]);
    await pagina.fill("#cidade", "");
    zohoFrete = await freteZoho();
    confere("Copiar frete com as duas bonificadas ainda pede a cidade", zohoFrete === "" && (await pagina.innerText("#toast")).includes("Informe a cidade"), [zohoFrete, await pagina.innerText("#toast")]);
    await pagina.fill("#cidade", "Brusque");
    await pagina.fill("#valorFrete", "500,00");

    await pagina.selectOption("#freteBonificado", "");
    rs = await resumo();
    confere("nenhum bonificado: volta ao frete x 2", (await desejado()) === "3.181,82" && rs.frete.notas.includes("R$ 500,00 x 2 (ida e volta) + 50% bitributação") && (await bordaBonificado()) !== VERDE, [await desejado(), rs.frete]);

    await pagina.click("#btnBitributacaoDesconto");
    rs = await resumo();
    confere("tirar a bitributação no card: frete x 2", (await desejado()) === "3.636,36" && (await pagina.innerText("#btnBitributacao")).includes("Desativada") && rs.frete.linhas["Locação complementar"] === "R$ 1.000,00" && !rs.frete.notas.includes("50%"), [await desejado(), rs.frete]);
    zap = await zapAtual();
    confere("Zap: total com frete sem bitributação bate", linhaZap(zap, "Total máquina + seguro").endsWith("R$ 5.000,00*") && !linhaZap(zap, "Total máquina + seguro").includes("(+50%)"), linhaZap(zap, "Total máquina + seguro"));
    await pagina.screenshot({ path: captura("24-propostas-frete-no-total.png") });

    // dois equipamentos: o frete sai só do primeiro que usa o total
    await pagina.click(".equipamento-linha .btn-add-equipamento");
    await pagina.locator(".equipamento-linha .equipamento").nth(1).fill("WTE12");
    await pagina.locator(".descTotalSeguro").nth(1).fill("3.000,00");
    rs = await resumo();
    // 3.000,00 / 1,1 = 2.727,27
    confere("segundo equipamento sem o frete", (await desejado(0)) === "3.636,36" && (await desejado(1)) === "2.727,27" && rs.frete.notas.includes("Dentro do Total com seguro do WAE18") && rs.total.linhas["Valor final com frete"] === "R$ 8.000,00", [await desejado(0), await desejado(1), rs.total]);
    zap = await zapAtual();
    confere("Zap: valor final = soma dos totais digitados", linhaZap(zap, "Valor final da proposta").endsWith("R$ 8.000,00"), linhaZap(zap, "Valor final da proposta"));
    await pagina.locator(".descPercentual").nth(0).fill("10");
    rs = await resumo();
    // (3.000,00 - 1.000,00) / 1,1 = 1.818,18
    confere("o primeiro sai do total: o frete passa para o segundo", (await desejado(1)) === "1.818,18" && rs.frete.notas.includes("Dentro do Total com seguro do WTE12"), [await desejado(1), rs.frete]);
    await pagina.locator(".descTotalSeguro").nth(0).fill("800");
    rs = await resumo();
    confere("total que não cobre o frete avisa no bloco e no resumo", (await desejado(0)) === "" && (await resultadoBloco(0)).includes("não cobre o frete") && (await desejado(1)) === "2.727,27" && rs.eq[0].notas.includes("Confira o valor") && rs.total.notas.includes("Falta o valor"), [await desejado(0), await resultadoBloco(0), rs.total]);

    await pagina.click("#btnFreteNoTotal");
    // 800,00 / 1,1 = 727,27
    confere("desligar volta ao total sem frete", (await desejado(0)) === "727,27" && !(await pagina.isVisible("#btnBitributacaoDesconto")), await desejado(0));
    await pagina.click("#btnFreteNoTotal");
    await pagina.waitForTimeout(100);
    await abrir();
    confere("recarregar mantém o frete no total", (await pagina.innerText("#btnFreteNoTotal")).includes("Sim"));
    await usarTabela();
    confere("recarregado recalcula com o frete", (await desejado(0)) === "" && (await desejado(1)) === "2.727,27", [await desejado(0), await desejado(1)]);
    await pagina.evaluate(() => { alternarLocacaoComplementar(); alternarBitributacao(); });

});
