// ======================================
// AGENDA - CONSULTA AO ESTOQUE: TABELA
// ======================================
// Consulta ao estoque: data da publicação (destaque se antiga), as seções da janela (cada filial com
// as máquinas nas quatro situações) e a tabela, na ordem escolhida (agenda-estoque-ordem.js).

// "há 40 minutos", "há 15 horas", "há 1 dia e 3 horas"
function tempoDesde(milissegundos){

    const plural = (quantidade, nome) =>
        `${quantidade} ${nome}${quantidade === 1 ? "" : "s"}`;

    const minutos = Math.floor(milissegundos / 60000);

    if(minutos < 1) return "agora há pouco";

    if(minutos < 60) return `há ${plural(minutos, "minuto")}`;

    const horas = Math.floor(minutos / 60);

    if(horas < 24) return `há ${plural(horas, "hora")}`;

    const dias = Math.floor(horas / 24);

    return horas % 24
        ? `há ${plural(dias, "dia")} e ${plural(horas % 24, "hora")}`
        : `há ${plural(dias, "dia")}`;
}


// data da publicação e o tempo que passou; estoque antigo fica em destaque
function criarDataEstoque(atualizadoEm){

    const decorrido = Date.now() - new Date(atualizadoEm).getTime();

    // data vazia viraria 1969
    if(!atualizadoEm || !Number.isFinite(decorrido)){

        return criar("small", "", "Estoque sem data de publicação");
    }

    const antigo = decorrido > LIMITE_ESTOQUE_ANTIGO_MS;

    return criar(
        "small",
        antigo ? "estoque-desatualizado" : "",
        `${antigo ? "⚠️ " : ""}Estoque publicado em ${dataHoraBR(atualizadoEm)} — ${tempoDesde(decorrido)}`
    );
}


// { modelo: [máquinas] } -> [{ ...máquina, modelo, situacao }]
function maquinasDoGrupo(grupos, situacao){

    return Object.entries(grupos || {})
        .flatMap(([modelo, lista]) =>
            (Array.isArray(lista) ? lista : [])
                .filter(maquina => maquina && maquina.p)
                .map(maquina => ({ ...maquina, modelo, situacao }))
        );
}


// As seções da janela: [{ nome, atualizadoEm, estoque, maquinas }], uma por
// filial do estoque, com as máquinas nas quatro situações (agenda-estoque-situacoes.js).
// A coleta de uma máquina que o estoque não tem (nem disponível, nem em
// manutenção, nem locada) entra na unidade para onde ela volta (a seção é criada
// se a unidade não é filial do estoque). modelos = null mostra todas.
function secoesEstoque(modelos){

    const coletas = coletasDaAgenda();

    const doEstoque = new Set();

    const secoes = estoqueFiliais.map(filial => {

        const maquinas = [
            ...maquinasDoGrupo(filial.disponiveis, "disponivel"),
            ...maquinasDoGrupo(filial.manutencao, "manutencao"),
            ...locadasDaFilial(filial.filial_id, coletas)
        ];

        maquinas.forEach(maquina => doEstoque.add(maquina.p.toUpperCase()));

        return {
            nome: NOMES_FILIAIS_ESTOQUE[filial.filial_id] || `Filial ${filial.filial_id}`,
            atualizadoEm: filial.atualizado_em,
            estoque: true,
            maquinas
        };
    });

    Object.entries(coletas)
        .filter(([patrimonio]) => !doEstoque.has(patrimonio))
        .forEach(([patrimonio, coleta]) => {

            let secao = secoes.find(outra => outra.nome === coleta.cidade);

            if(!secao){

                secao = { nome: coleta.cidade, estoque: false, maquinas: [] };

                secoes.push(secao);
            }

            secao.maquinas.push({
                p: patrimonio,
                modelo: modeloDaPlataforma(patrimonio),
                situacao: "coleta",
                coleta,
                soAgenda: true
            });
        });

    secoes.forEach(secao => {

        secao.maquinas = secao.maquinas
            .filter(maquina => !modelos || modelos.includes(maquina.modelo))
            .sort((a, b) => a.p.localeCompare(b.p, "pt-BR", { numeric: true }));
    });

    return secoes;
}


function criarTabelaEstoque(maquinas, reservas){

    const tabela = criar("table", "estoque-tabela");

    const cabecalho = criar("tr");

    // botão "Usar" (agenda-usar-patrimonio.js): coleta, cancelado e concluído
    // não escolhem máquina
    const podeUsar = agendamentoReservaMaquina(estoqueItemAberto);

    // cada título ordena pela sua coluna; o do Usar fica vazio
    COLUNAS_ESTOQUE.forEach(coluna => cabecalho.appendChild(criarTituloEstoque(coluna)));

    if(podeUsar) cabecalho.appendChild(criar("th"));

    const topo = criar("thead");

    topo.appendChild(cabecalho);

    tabela.appendChild(topo);

    const corpo = criar("tbody");

    ordenarMaquinasEstoque(maquinas, reservas).forEach(maquina => {

        const linha = criar("tr");

        linha.appendChild(criar("td", "estoque-patrimonio", maquina.p));

        // relatório sem a coluna Marca: o nome do equipamento ajuda no lugar.
        // Texto comprido corta com "..." e aparece inteiro ao parar o mouse
        [maquina.m || maquina.e || "—", maquina.f || maquina.modelo].forEach(texto => {

            const celula = criar("td", "estoque-cortar", texto);

            celula.title = texto;

            linha.appendChild(celula);
        });

        linha.appendChild(criar("td", "", maquina.a || "—"));

        const situacao =
            SITUACOES_ESTOQUE.find(outra => outra.chave === maquina.situacao);

        const celulaSituacao = criar("td");

        celulaSituacao.appendChild(
            criar("span", `estoque-situacao ${situacao.classe}`, situacao.nome)
        );

        linha.appendChild(celulaSituacao);

        linha.appendChild(criar("td", "estoque-retorno", retornoDaMaquina(maquina).texto));

        const reserva = reservas[maquina.p.toUpperCase()];

        // já está em demanda: a linha inteira fica em destaque
        if(reserva){

            linha.classList.add(
                reserva.id === estoqueItemAberto.id
                    ? "estoque-neste-agendamento"
                    : "estoque-em-demanda"
            );
        }

        // o cliente da coleta e, se tiver, a demanda em que ela já está
        const celulaReserva = criar("td", "estoque-reserva");

        const detalhe = detalheSituacao(maquina);

        if(detalhe) celulaReserva.appendChild(criar("span", "estoque-detalhe", detalhe));

        if(detalhe && reserva) celulaReserva.append(" · ");

        if(reserva) celulaReserva.append(textoReserva(reserva));

        linha.appendChild(celulaReserva);

        if(podeUsar){

            const celulaUsar = criar("td", "estoque-usar");

            // a que já está neste agendamento não tem o que usar
            if(!reserva || reserva.id !== estoqueItemAberto.id){

                const usar = criar("button", "", "Usar");

                usar.type = "button";

                usar.title = `Usar ${maquina.p} neste agendamento`;

                usar.addEventListener("click", () => usarPatrimonio(maquina));

                celulaUsar.appendChild(usar);
            }

            linha.appendChild(celulaUsar);
        }

        corpo.appendChild(linha);
    });

    tabela.appendChild(corpo);

    return tabela;
}
