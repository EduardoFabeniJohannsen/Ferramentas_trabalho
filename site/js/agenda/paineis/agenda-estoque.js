// ======================================
// AGENDA - CONSULTA AO ESTOQUE (botão 🔍 da linha)
// ======================================
// Botão 🔍 da linha (🔍 Consultar estoque): os patrimônios do último estoque publicado (patrimônio,
// marca, modelo, ano, situação, data do retorno e a demanda na agenda, ordenados pela coluna em que
// a pessoa clicou), por filial, começando pelo modelo do agendamento, nas situações
// marcadas no topo: Disponível, Manutenção, 📅 Coleta agendada (da agenda) e ⏳ Previsão de retorno
// (as locadas). Destaca a máquina que já está em alguma demanda e, com mais de 12 horas sem
// publicar, o tempo desde a publicação do estoque. Lê pelas funções `estoque_disponiveis` e
// `estoque_previsao_retorno` do banco (sem cliente, com `tem_acesso('agenda')`). Só consulta.
//
// Só consulta, não muda nada (o Usar de cada máquina fica em agenda-usar-patrimonio.js).
// As situações e a coleta agendada ficam em agenda-estoque-situacoes.js.
// Carregar depois de agenda-zap.js e agenda-lixeira.js.

function desenharEstoqueAgenda(){

    const corpo = $("listaEstoqueAgenda");

    corpo.innerHTML = "";

    const item = estoqueItemAberto;

    const modelos = modelosDoAgendamento(item);

    const mostrarTodos = estoqueVerTodos || !modelos.length;

    const topo = criar("div", "estoque-topo");

    topo.appendChild(
        criar(
            "strong",
            "",
            (item.plataforma || "Sem equipamento") +
            (item.cliente ? ` — ${item.cliente}` : "")
        )
    );

    if(modelos.length){

        const alternar =
            criar(
                "button",
                "btn-secundario",
                estoqueVerTodos
                    ? `Só ${modelos.join(", ")}`
                    : "Ver todos os modelos"
            );

        alternar.type = "button";

        alternar.addEventListener(
            "click",
            () => {

                estoqueVerTodos = !estoqueVerTodos;

                desenharEstoqueAgenda();
            }
        );

        topo.appendChild(alternar);
    }

    corpo.appendChild(topo);

    corpo.appendChild(criarFiltroSituacoes());

    if(!estoqueFiliais.length){

        corpo.appendChild(
            criar("p", "agenda-vazia", "Nenhum estoque publicado ainda.")
        );

        return;
    }

    const reservas = reservasDaAgenda();

    const ocultas = situacoesOcultasEstoque();

    const ativas =
        SITUACOES_ESTOQUE.filter(situacao => !ocultas.includes(situacao.chave));

    let semMarca = true;

    let semAno = true;

    secoesEstoque(mostrarTodos ? null : modelos).forEach(dados => {

        const maquinas =
            dados.maquinas.filter(maquina => ativas.some(situacao => situacao.chave === maquina.situacao));

        // unidade que não é filial do estoque só aparece com alguma coleta à vista
        if(!dados.estoque && !maquinas.length) return;

        // a coleta que veio só da agenda não tem marca nem ano
        const doEstoque = maquinas.filter(maquina => !maquina.soAgenda);

        if(doEstoque.some(maquina => maquina.m || maquina.e)) semMarca = false;

        if(doEstoque.some(maquina => maquina.a)) semAno = false;

        const secao = criar("div", "estoque-filial");

        const totais =
            ativas.map(situacao =>
                `${maquinas.filter(maquina => maquina.situacao === situacao.chave).length} ${situacao.contagem}`
            );

        secao.appendChild(
            criar("h4", "", totais.length ? `${dados.nome}: ${totais.join(", ")}` : dados.nome)
        );

        secao.appendChild(
            dados.estoque
                ? criarDataEstoque(dados.atualizadoEm)
                : criar("small", "", "Só as coletas da agenda (sem estoque publicado desta unidade)")
        );

        secao.appendChild(
            maquinas.length
                ? criarTabelaEstoque(maquinas, reservas)
                : criar(
                    "p",
                    "estoque-nada",
                    mostrarTodos
                        ? "Nenhuma máquina nas situações marcadas."
                        : "Nenhuma máquina nas situações marcadas deste modelo."
                )
        );

        corpo.appendChild(secao);
    });

    const avisoPrevisao = avisoPrevisaoEstoque();

    if(avisoPrevisao && !ocultas.includes("previsao")){

        corpo.appendChild(criar("p", "estoque-nada", avisoPrevisao));
    }

    // função antiga no banco: só devolve as disponíveis
    if(estoqueFiliais.some(filial => !("manutencao" in filial))){

        corpo.appendChild(
            criar(
                "p",
                "estoque-nada",
                "As máquinas em manutenção não aparecem: falta atualizar a função estoque_disponiveis no Supabase."
            )
        );
    }

    if(semMarca){

        corpo.appendChild(
            criar(
                "p",
                "estoque-nada",
                "A marca aparece depois que o estoque for publicado de novo."
            )
        );
    }

    if(semAno){

        corpo.appendChild(
            criar(
                "p",
                "estoque-nada",
                "O ano aparece depois que o estoque for publicado de novo, com a coluna de ano de fabricação no relatório."
            )
        );
    }
}


async function abrirEstoqueAgenda(item){

    estoqueItemAberto = item;

    estoqueVerTodos = false;

    $("modalEstoque").classList.add("aberto");

    $("listaEstoqueAgenda").innerHTML = "";

    $("listaEstoqueAgenda").appendChild(
        criar("p", "agenda-vazia", "Carregando...")
    );

    let filiais;

    let previsao;

    try{

        // a previsão de retorno nunca dá erro (agenda-estoque-situacoes.js)
        [filiais, previsao] =
            await Promise.all([carregarEstoqueDisponivel(), carregarPrevisaoRetorno()]);

    }catch(erro){

        console.error("[agenda] Falha ao consultar o estoque:", detalhesErro(erro));

        if(estoqueItemAberto !== item) return;

        $("listaEstoqueAgenda").innerHTML = "";

        $("listaEstoqueAgenda").appendChild(
            criar(
                "p",
                "agenda-vazia",
                erro?.code === "PGRST202"
                    ? "A consulta ainda não foi ativada no banco: falta criar a função estoque_disponiveis no Supabase."
                    : "Não foi possível consultar o estoque. Confira a conexão e tente de novo."
            )
        );

        return;
    }

    // fechou ou abriu outro agendamento enquanto carregava
    if(estoqueItemAberto !== item) return;

    estoqueFiliais = filiais;

    estoquePrevisao = previsao;

    desenharEstoqueAgenda();
}


function fecharEstoqueAgenda(){

    estoqueItemAberto = null;

    $("modalEstoque").classList.remove("aberto");
}
