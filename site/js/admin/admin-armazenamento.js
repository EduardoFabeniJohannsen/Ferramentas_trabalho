// ======================================
// ADMIN - ARMAZENAMENTO
// ======================================
// Aba 💾 Armazenamento: quanto o sistema ocupa no Supabase. Em cima, um medidor por limite do plano (banco, arquivos, disco e tráfego de saída do ciclo), cada um com a barra, o número, a situação (✅ ⚠️ 🔴, nunca só a cor) e o que conta nele; embaixo, a previsão de quando enche, o gráfico do crescimento (admin-armazenamento-grafico.js) e as tabelas (admin-armazenamento-tabelas.js). O botão da aba mostra quantos medidores passaram de 80%. Abrir o Admin já lê tudo; o ↻ Atualizar lê de novo.
//
// As contas ficam em admin-armazenamento-dados.js e o tráfego de saída em
// admin-armazenamento-egress.js. Nada entra como HTML.


// o banco e o tráfego vêm de lugares diferentes: um não espera o outro
function carregarArmazenamento(){

    return Promise.all([carregarNumerosArmazenamento(), carregarEgress()]);
}


// "Do ciclo de 12/12/2026 a 12/01/2027. No ritmo do ciclo, fecha em ≈ 1,2 GB (24%). Com cache..."
function detalheEgressArmazenamento(egress){

    const partes = [
        egress.ciclo
            ? `O que o site baixou do Supabase no ciclo de ${dataBR(egress.ciclo.inicio)} a ${dataBR(egress.ciclo.fim)} (zera no próximo).`
            : "O que o site baixou do Supabase nos últimos 30 dias."
    ];

    const previsao = previsaoEgress(egress);

    if(previsao !== null){

        partes.push(`No ritmo do ciclo, fecha em ≈ ${formatarBytes(previsao)} (${textoPercentualArmazenamento(percentualArmazenamento(previsao, limiteEgress()))}).`);
    }

    if(egress.comCache > 0){

        partes.push(`Com cache: ${formatarBytes(egress.comCache)} de ${formatarBytes(limiteEgressCache())}.`);
    }

    return partes.join(" ");
}


// um por limite do plano; o do tráfego sem os números mostra o que falta
function medidoresArmazenamento(){

    const limites = limitesDoPlano();

    const medidores = [];

    if(armazenamento){

        medidores.push({
            id: "banco", icone: "🗄️", nome: "Banco de dados", usado: armazenamento.banco, limite: limites.banco,
            detalhe: "Agendamentos, propostas, históricos e cadastros. O Supabase olha a média dos dias do ciclo."
        });

        medidores.push({
            id: "arquivos", icone: "📁", nome: "Arquivos", usado: armazenamento.arquivos, limite: limites.arquivos,
            detalhe: "Fotos das entregas, PDFs dos pedidos e documentos das transportadoras."
        });

        if(limites.disco && armazenamento.disco !== null){

            medidores.push({
                id: "disco", icone: "💽", nome: "Disco", usado: armazenamento.disco, limite: limites.disco,
                detalhe: `O banco mais o WAL (${formatarBytes(armazenamento.wal)}), o registro das mudanças que o banco guarda por um tempo. A 95%, o banco fica só leitura.`
            });
        }
    }

    const egress = { id: "egress", icone: "📤", nome: "Tráfego de saída" };

    if(egressProjeto){

        medidores.push({ ...egress, usado: egressProjeto.semCache, limite: limiteEgress(), detalhe: detalheEgressArmazenamento(egressProjeto) });

    }else{

        medidores.push({ ...egress, aviso: carregandoEgress ? "Lendo o tráfego no Supabase..." : (avisoEgress || "Sem números do tráfego.") });
    }

    return medidores;
}


function criarMedidorArmazenamento(medidor){

    const item = criar("div", "medidor-armazenamento");

    item.dataset.medidor = medidor.id;

    item.appendChild(criar("div", "nome-medidor", `${medidor.icone} ${medidor.nome}`));

    if(medidor.aviso !== undefined){

        item.classList.add("medidor-sem-numero");

        item.appendChild(criar("p", "aviso-medidor", medidor.aviso));

        return item;
    }

    const percentual = percentualArmazenamento(medidor.usado, medidor.limite);

    const situacao = situacaoArmazenamento(percentual);

    const numero = `${formatarBytes(medidor.usado)} de ${formatarBytes(medidor.limite)} · ${textoPercentualArmazenamento(percentual)}`;

    item.classList.add(`medidor-${situacao}`);

    const trilho = criar("div", "trilho-medidor");

    trilho.setAttribute("role", "meter");

    trilho.setAttribute("aria-valuemin", "0");

    trilho.setAttribute("aria-valuemax", "100");

    trilho.setAttribute("aria-valuenow", String(Math.min(100, Math.round(percentual * 10) / 10)));

    trilho.setAttribute("aria-label", `${medidor.nome}: ${numero}. ${SITUACOES_ARMAZENAMENTO[situacao]}`);

    if(medidor.usado > 0){

        const preenchido = criar("span", "preenchido-medidor");

        preenchido.style.width = `${Math.min(100, percentual)}%`;

        trilho.appendChild(preenchido);
    }

    item.append(
        trilho,
        criar("div", "numero-medidor", numero),
        criar("div", "situacao-medidor", SITUACOES_ARMAZENAMENTO[situacao]),
        criar("p", "detalhe-medidor", medidor.detalhe)
    );

    return item;
}


// "🗄️ Banco: cresce ≈ 85 KB por dia; no ritmo dos últimos 30 dias, chega ao limite (500 MB) em mais de 10 anos."
function textoPrevisaoArmazenamento(icone, nome, campo, usado, limite){

    const previsao = previsaoArmazenamento(armazenamento.dias, campo, usado, limite);

    if(!previsao) return null;

    if(previsao.porDia <= 0) return `${icone} ${nome}: não cresceu nos últimos ${DIAS_PREVISAO_ARMAZENAMENTO} dias.`;

    return `${icone} ${nome}: cresce ≈ ${formatarBytes(previsao.porDia)} por dia; no ritmo dos últimos ${DIAS_PREVISAO_ARMAZENAMENTO} dias, ` +
        `chega ao limite (${formatarBytes(limite)}) ${textoPrazoArmazenamento(previsao.diasAteEncher)}.`;
}


function desenharPrevisaoArmazenamento(){

    const lista = $("previsaoArmazenamento");

    if(!armazenamento){

        lista.replaceChildren();

        return;
    }

    const limites = limitesDoPlano();

    const textos = [
        textoPrevisaoArmazenamento("🗄️", "Banco", "banco", armazenamento.banco, limites.banco),
        textoPrevisaoArmazenamento("📁", "Arquivos", "arquivos", armazenamento.arquivos, limites.arquivos)
    ].filter(Boolean);

    const registrados = diasRecentesArmazenamento(armazenamento.dias).length;

    lista.replaceChildren(
        ...(textos.length
            ? textos
            : [`A previsão de quando enche aparece com ${MINIMO_DIAS_PREVISAO} dias registrados (até agora: ${registrados}).`]
        ).map(texto => criar("li", "", texto))
    );
}


// o número no botão da aba: quantos medidores passaram de 80%
function contarAlertasArmazenamento(medidores){

    const alertas = medidores.filter(medidor =>
        medidor.aviso === undefined && percentualArmazenamento(medidor.usado, medidor.limite) >= LIMIAR_ABA_ARMAZENAMENTO
    ).length;

    contarAbaAdmin("contaAbaArmazenamento", alertas);
}


function desenharArmazenamento(){

    if(!$("secaoArmazenamento")) return;

    const medidores = medidoresArmazenamento();

    // lendo de novo: os números de antes ficam, mais apagados (a tela não pula)
    $("secaoArmazenamento").classList.toggle("lendo-armazenamento", carregandoArmazenamento || carregandoEgress);

    const aviso = $("avisoArmazenamento");

    aviso.textContent = carregandoArmazenamento && !armazenamento ? "Lendo os números do Supabase..." : falhaArmazenamento;

    aviso.hidden = !aviso.textContent;

    $("medidoresArmazenamento").replaceChildren(...medidores.map(criarMedidorArmazenamento));

    $("contagemArmazenamento").textContent =
        armazenamento?.medidoEm ? `Medido em ${dataHoraBR(armazenamento.medidoEm)} · plano ${limitesDoPlano().nome} do Supabase` : "";

    desenharPrevisaoArmazenamento();

    desenharGraficoArmazenamento(armazenamento ? armazenamento.dias : null);

    desenharTabelasArmazenamento();

    contarAlertasArmazenamento(medidores);
}
