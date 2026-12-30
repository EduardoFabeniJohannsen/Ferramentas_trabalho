// ======================================
// PROPOSTAS - RESUMO DA PROPOSTA
// ======================================
// Card "Resumo da proposta" (no PC na coluna do meio; no celular logo depois do Calcular Desconto):
// todas as contas num lugar só, iguais às da Proposta Zap. Por equipamento: tabela, desconto (de 1
// período, como vai no Zoho: com 12 períodos, o de um; em vermelho acima do limite, que cai com o
// total de máquinas da proposta), locação, seguro, máquina + seguro e diária. Depois o frete
// (locação complementar ou terceirizado), o valor final e a diária da proposta. Os outros cards
// ficam só com os campos. Os limites de desconto, o seguro, a bitributação e o boleto do frete são
// regras comerciais do banco (regras-comerciais.js): sem elas, o card avisa.


// desconto acima do limite (em %) fica em vermelho, com destaque. O limite cai
// conforme o total de máquinas da proposta (somando as quantidades de todas as
// linhas): a regra LIMITES_DESCONTO_RESUMO, [[a partir de quantas máquinas, limite]];
// abaixo da primeira faixa, vale a primeira
function limiteDescontoResumo(maquinas){

    const limites = regraComercial("LIMITES_DESCONTO_RESUMO");

    const faixa =
        [...limites]
            .reverse()
            .find(([aPartirDe]) => maquinas >= aPartirDe);

    return (faixa || limites[0])[1];
}


// "1 máquina", "3 máquinas"
function textoMaquinasResumo(maquinas){

    return maquinas === 1 ? "1 máquina" : `${maquinas} máquinas`;
}

// "R$\u00a0" usa espaço que não quebra: o "R$" nunca fica sozinho no fim
// da linha, separado do valor.
function moedaResumo(valor){

    return `R$\u00a0${formatarMoedaBR(valor)}`;
}


// 📋 depois do valor: copia no formato do Zoho ("2160.00": sem o ponto do
// milhar e com ponto nos centavos; acréscimo com menos), pra colar direto lá
function botaoZohoResumo(valor){

    const texto = formatarNumeroPonto(valor);

    const botao = criar("button", "resumo-zoho", "📋");

    botao.type = "button";

    botao.title = `Copiar ${texto} (formato do Zoho)`;

    botao.addEventListener("click", () => copiar(texto, `${texto} copiado (formato do Zoho)`));

    return botao;
}


// rótulo à esquerda, valor à direita. zoho = número que o 📋 copia
function linhaResumo(rotulo, valor, classe, zoho){

    const linha =
        criar("div", "resumo-linha" + (classe ? " " + classe : ""));

    linha.append(
        criar("span", "resumo-rotulo", rotulo),
        criar("span", "resumo-valor", valor)
    );

    if(zoho !== undefined) linha.append(botaoZohoResumo(zoho));

    return linha;
}


function notaResumo(texto, classe){

    return criar("p", "resumo-nota" + (classe ? " " + classe : ""), texto);
}


// "15 dias", "60 dias (2 períodos de 30)"
function textoPeriodoResumo(infoPeriodo){

    return infoPeriodo.multiplicador > 1
        ? `${infoPeriodo.diasTotal} dias (${infoPeriodo.multiplicador} períodos de ${infoPeriodo.diasBusca})`
        : `${infoPeriodo.diasTotal} dias`;
}


// Valores de cada bloco do Calcular Desconto. O bloco guarda o valor de um
// período (de todas as máquinas da linha); aqui vira o período inteiro, como
// na Proposta Zap: locação = valor final x períodos, seguro = a taxa do seguro sobre a locação.
function itensDoResumo(infoPeriodo){

    return Array.from(document.querySelectorAll(".desconto-item")).map(bloco => {

        const titulo =
            bloco.querySelector(".desconto-item-titulo")?.innerText || "";

        const valorFinal = Number(bloco.dataset.valorFinal);

        const quantidade = Math.max(1, Number(bloco.dataset.quantidade) || 1);

        if(!Number.isFinite(valorFinal) || valorFinal <= 0){

            return { bloco, titulo, quantidade, valido: false };
        }

        const valorTabela = Number(bloco.dataset.valorTabela);

        const locacao = valorFinal * infoPeriodo.multiplicador;

        const seguro = locacao * regraComercial("TAXA_SEGURO");

        return {
            bloco,
            titulo,
            valido: true,
            quantidade,
            tabela:
                Number.isFinite(valorTabela) && valorTabela > 0
                    ? valorTabela * infoPeriodo.multiplicador
                    : null,
            locacao,
            seguro,
            total: locacao + seguro,
            diaria: locacao / infoPeriodo.diasTotal
        };
    });
}


// maquinas = total de máquinas da proposta (o limite do desconto depende dele)
function secaoEquipamentoResumo(item, infoPeriodo, maquinas){

    const secao = criar("div", "resumo-secao resumo-equipamento");

    secao.append(criar("p", "resumo-titulo", item.titulo));

    if(!item.valido){

        secao.append(notaResumo("⚠️ Confira o valor no Calcular Desconto.", "resumo-alerta"));

        return secao;
    }

    // tabela e desconto só quando o valor mudou
    const temDesconto =
        item.tabela !== null &&
        Math.abs(item.tabela - item.locacao) >= 0.005;

    if(temDesconto){

        const diferenca = item.tabela - item.locacao;

        const percentual = Math.abs(diferenca / item.tabela * 100);

        // o desconto vai no Zoho por período: com 12 períodos, o de 1 (o % é o mesmo)
        const periodos = infoPeriodo.multiplicador;

        const descontoPeriodo = diferenca / periodos;

        const limite = limiteDescontoResumo(maquinas);

        // compara o % como aparece (2 casas): o desconto igual ao limite não fica vermelho
        const descontoAlto =
            diferenca > 0 &&
            Math.round(percentual * 100) / 100 > limite;

        secao.append(
            linhaResumo("Tabela", moedaResumo(item.tabela)),
            linhaResumo(
                diferenca > 0 ? "Desconto" : "Acréscimo",
                `${moedaResumo(Math.abs(descontoPeriodo))} (${formatarMoedaBR(percentual)}%)`,
                descontoAlto ? "resumo-desconto-alto" : "",
                // no Zoho o acréscimo entra como desconto negativo
                descontoPeriodo
            )
        );

        // nota em vez de "Desconto por período" no rótulo: não cabe numa linha
        if(periodos > 1){

            secao.append(notaResumo(`de 1 período (${infoPeriodo.diasBusca} dias)`, "resumo-desconto-periodo"));
        }

        if(descontoAlto){

            secao.append(notaResumo(
                `⚠️ Desconto acima de ${limite}% (limite com ${textoMaquinasResumo(maquinas)} na proposta)`,
                "resumo-alerta-desconto"
            ));
        }

        // o desconto é lançado por máquina (e por período) no Zoho: já no formato
        // de lá ("408.40"; acréscimo com menos: "-408.40"), com o 📋 ao lado
        if(item.quantidade > 1){

            const porMaquina = descontoPeriodo / item.quantidade;

            const nota = notaResumo(`${formatarNumeroPonto(porMaquina)} por máquina `, "resumo-por-maquina");

            nota.append(botaoZohoResumo(porMaquina));

            secao.append(nota);
        }
    }

    secao.append(
        linhaResumo("Locação", moedaResumo(item.locacao)),
        linhaResumo(`Seguro (${textoRegraComercial("TAXA_SEGURO")})`, moedaResumo(item.seguro)),
        linhaResumo("Máquina + seguro", moedaResumo(item.total), "resumo-forte"),
        linhaResumo("📅 Diária", moedaResumo(item.diaria), "resumo-diaria")
    );

    const detalhesDiaria = [
        `com seguro ${moedaResumo(item.diaria * (1 + regraComercial("TAXA_SEGURO")))}`
    ];

    if(item.quantidade > 1){

        detalhesDiaria.push(`${moedaResumo(item.diaria / item.quantidade)} por máquina`);
    }

    if(temDesconto){

        detalhesDiaria.push(`tabela ${moedaResumo(item.tabela / infoPeriodo.diasTotal)}`);
    }

    secao.append(notaResumo(detalhesDiaria.join(" · ")));

    return secao;
}


// Chamada depois de toda conta do Calcular Desconto, do período e do frete.
function atualizarResumoProposta(){

    const conteudo = $("conteudoResumo");

    if(!conteudo) return;

    conteudo.replaceChildren();

    // sem as regras comerciais, as contas sairiam erradas
    if(!regrasComerciaisCarregadas()){

        conteudo.append(notaResumo(avisoSemRegrasComerciais(), "resumo-alerta"));

        return;
    }

    const infoPeriodo = obterPeriodoProposta();

    const itens =
        infoPeriodo.valido && infoPeriodo.diasTotal > 0
            ? itensDoResumo(infoPeriodo)
            : [];

    if(!itens.length){

        conteudo.append(notaResumo(
            "Preencha equipamento, período e valores para ver o resumo.",
            "resumo-vazio"
        ));

        return;
    }

    const frete = secaoFreteResumo();

    const maquinas = itens.reduce((total, item) => total + item.quantidade, 0);

    conteudo.append(
        criar("p", "resumo-periodo", textoPeriodoResumo(infoPeriodo)),
        ...itens.map(item => secaoEquipamentoResumo(item, infoPeriodo, maquinas)),
        frete.secao,
        secaoTotalResumo(itens, frete)
    );
}
