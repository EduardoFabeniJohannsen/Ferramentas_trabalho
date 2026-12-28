// ======================================
// AGENDA - CÉLULAS DA LINHA
// ======================================
// Conteúdo de cada coluna de um agendamento. Coleta com mais de um contrato: os clientes juntos com
// quantos contratos ("Alfa + Beta (2 contratos)") e as propostas "712804 / 713000"
// (agenda-contratos.js). Coluna Contato da transferência entre obras e da troca de contrato:
// "Coleta: … · Entrega: …" (textoContatoCelula, agenda-transferencia-obras.js). Coluna Ficha: a
// ficha de locação (⏳ Aguardando CSC em amarelo) e a etiqueta BID (agenda-ficha-locacao.js).

// no lado do pátio (ladoDoPatio, agendamento-comum.js: a entrega sai dele, a
// coleta volta para ele), o local vazio é a W Rental (também usado para
// ordenar pela coluna, agenda-ordem-colunas.js)
function origemNomeDaTela(item){

    if(
        !item.origemNome &&
        !item.origemEndereco &&
        ladoDoPatio(item.tipo) === "origem"
    ){
        return LOCAL_PADRAO;
    }

    return item.origemNome;
}


function destinoNomeDaTela(item){

    if(
        !item.destinoNome &&
        !item.destinoEndereco &&
        ladoDoPatio(item.tipo) === "destino"
    ){
        return LOCAL_PADRAO;
    }

    return item.destinoNome;
}


function criarCelulasAgenda(item){

    const expedicao =
        modoVisualizacao === "expedicao";

    const colunas = colunasAtuais();

    const celula = (id, ...filhos) =>
        criarCelula(
            colunas.find(coluna => coluna.id === id) || {},
            ...filhos
        );

    const celulas = {};

    // ---------- horário ----------

    // expedição: o horário do carregamento, se carrega antes (agenda-carregamento.js)
    const textoHorario = horarioDaTela(item) || "—";

    // horário em texto (ex: CONFIRMAR) usa letra menor pra caber
    celulas.horario =
        criar(
            "td",
            "ag-celula ag-hora" + (
                /^\d/.test(textoHorario) || textoHorario === "—"
                    ? ""
                    : " ag-hora-texto"
            ),
            textoHorario
        );

    // carrega num dia e entrega em outro: o outro dia embaixo do horário
    const outroDia = textoOutroDiaDaLinha(item);

    if(outroDia){

        celulas.horario.appendChild(criar("span", "ag-outro-dia", outroDia));
    }

    // ordenado por outra coluna (sem a separação por dia): a data em cima do horário
    if(!agrupaPorDia() && dataDaTela(item)){

        celulas.horario.prepend(criar("span", "ag-data-linha", textoDataNaLinha(dataDaTela(item))));
    }

    // ---------- tipo ----------

    const tagTipo = criar("span", "tag", rotuloTipo(item.tipo));

    tagTipo.dataset.tipo = item.tipo;

    // e, embaixo, o 🚫 se o motorista registrou frete frustrado e falta converter (agenda-frustrado-motorista.js)
    celulas.tipo = celula("tipo", tagTipo, etiquetaFrustradoMotorista(item));

    // ---------- plataforma / cliente ----------
    // troca técnica e entrega/coleta mostram as duas máquinas: a que vai e a que volta

    const titulo = criar("p", "ag-titulo");

    titulo.appendChild(criarMaquina(item.plataforma));

    if(TIPOS_COM_RECOLHA.includes(item.tipo) && item.plataformaRecolha){

        titulo.appendChild(criar("span", "", " ⇄ "));

        titulo.appendChild(criarMaquina(item.plataformaRecolha));
    }

    // coleta com mais de um contrato: "Alfa + Beta (2 contratos)" (agenda-contratos.js)
    const clientes = textoClientesAgendamento(item);

    const contratos = contratosDoAgendamento(item).length;

    if(clientes){

        titulo.appendChild(
            criar("span", "", ` — ${clientes}${contratos > 1 ? ` (${contratos} contratos)` : ""}`)
        );
    }

    celulas.titulo = celula("titulo", titulo);

    // ---------- transportadora, motorista, período, status ----------

    celulas.transportadora =
        celula(
            "transportadora",
            item.transportadora
                ? criar("span", "tag", item.transportadora)
                : criar("span", "tag sem-transp", "A definir")
        );

    celulas.motorista =
        celula(
            "motorista",
            item.motorista
                ? criar("span", "", item.motorista)
                : null
        );

    celulas.periodo =
        celula(
            "periodo",
            item.periodo
                ? criar("span", "", item.periodo)
                : null
        );

    celulas.status = celula("status", criarSeletorStatus(item));

    // ---------- observação (cada modo tem a sua) ----------

    const textoObs =
        expedicao
            ? item.obsExpedicao
            : item.obsEntrega;

    celulas.obs =
        celula(
            "obs",
            textoObs
                ? criar("p", "ag-extra ag-quebra-linhas", textoObs)
                : null
        );

    // ---------- local e frete ----------
    // (na expedição só aparecem se o usuário ligar a coluna)

    const origemNome = origemNomeDaTela(item);

    const destinoNome = destinoNomeDaTela(item);

    celulas.retirada =
        celula(
            "retirada",
            (origemNome || item.origemEndereco || item.linkOrigem)
                ? criarBlocoLocal(
                    origemNome,
                    item.origemEndereco,
                    item.linkOrigem
                )
                : null
        );

    celulas.entrega =
        celula(
            "entrega",
            (destinoNome || item.destinoEndereco || item.linkDestino)
                ? criarBlocoLocal(
                    destinoNome,
                    item.destinoEndereco,
                    item.linkDestino
                )
                : null
        );

    const frete = brToNumber(item.frete);

    celulas.frete =
        celula(
            "frete",
            (Number.isFinite(frete) && frete > 0)
                ? criar("p", "ag-extra", `R$ ${formatarMoedaBR(frete)}`)
                : null
        );

    // ---------- informações que só aparecem se o usuário ligar a coluna ----------

    // classe "ag-quebra-linhas": contato, obs. para a entrega e e-mails mostram as linhas
    const celulaTexto = (id, texto, classe = "") =>
        celula(id, texto ? criar("span", classe, texto) : null);

    celulas.cidade =
        celulaTexto("cidade", cidadeDoEndereco(item.destinoEndereco));

    // transferência entre obras: os dois, com o local (agenda-transferencia-obras.js)
    celulas.contato = celulaTexto("contato", textoContatoCelula(item), "ag-quebra-linhas");

    celulas.obsEntrega = celulaTexto("obsEntrega", item.obsEntrega, "ag-quebra-linhas");

    celulas.referencia = celulaTexto("referencia", item.referencia);

    // dividido: "Cliente R$ 300,00 + nossa R$ 200,00" (agenda-utils.js); troca de
    // contrato: a parte de cada cliente (agenda-troca-contrato.js)
    const partes = partesFrete(item);

    celulas.freteConta =
        celulaTexto(
            "freteConta",
            textoContaFreteTroca(item) || (
                partes
                    ? `Cliente R$ ${formatarMoedaBR(partes.cliente)} + nossa R$ ${formatarMoedaBR(partes.nossa)}`
                    : item.freteConta === "cliente" ? "Conta do cliente" : "Nossa conta"
            )
        );

    celulas.card = celulaTexto("card", item.card);

    // "Remessa 88123 · Retorno 99001" e o início da cobrança, quando não é o dia
    // da entrega (agenda-nf-cobranca.js)
    celulas.nf = celulaTexto("nf", textoNfsAgendamento(item));

    celulas.cobranca = celulaTexto("cobranca", cobrancaDiferente(item) ? dataBR(item.dataCobranca) : "");

    celulas.emails = celulaTexto("emails", item.emails, "ag-quebra-linhas");

    // só entrega tem faturamento
    celulas.pagamento =
        celulaTexto(
            "pagamento",
            item.formaPagamento
                ? [
                    item.formaPagamento,
                    item.prazosPagamento.length
                        ? `${item.prazosPagamento.join("/")} DD`
                        : ""
                ].filter(Boolean).join(" – ")
                : ""
        );

    celulas.pedido =
        celulaTexto(
            "pedido",
            item.pedidoCompra
                ? (item.pedidoNumero || "Sim")
                : ""
        );

    celulas.vendedor = celulaTexto("vendedor", item.vendedor);

    // a ficha de locação ou ⏳ Aguardando CSC, e a etiqueta BID no contrato BID
    // (agenda-ficha-locacao.js); vazia sem ficha e sem BID
    celulas.ficha = celula("ficha", conteudoCelulaFicha(item));

    // ---------- proposta ----------

    celulas.proposta = celulaTexto("proposta", textoPropostasAgendamento(item));

    celulas.proposta.classList.add("ag-proposta");

    // no celular a linha vira um cartão e cada informação ganha o nome da
    // coluna na frente (agenda-celular.css)
    return colunas.map(coluna => {

        const celulaDaColuna = celulas[coluna.id];

        celulaDaColuna.dataset.coluna = coluna.id;

        celulaDaColuna.dataset.rotulo = coluna.titulo;

        return celulaDaColuna;
    });
}
