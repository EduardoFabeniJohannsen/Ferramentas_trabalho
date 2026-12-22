// ======================================
// AGENDA - CONSULTA AO ESTOQUE: ORDEM DAS MÁQUINAS
// ======================================
// Consulta ao estoque: as colunas da tabela (Patrimônio, Marca, Modelo, Ano, Situação, Retorno e
// Agenda) e a ordem das máquinas. Clicar no título de uma coluna ordena por ela e clicar de novo
// inverte; vale para todas as filiais e fica guardado neste navegador.
//
// O que não tem valor (sem marca, sem ano, sem data de retorno) fica sempre no
// fim, nos dois sentidos; no empate, vale a ordem do patrimônio.

// a ordem de quem nunca clicou: o patrimônio, crescente
const ORDEM_ESTOQUE_PADRAO = { coluna: "patrimonio", desc: false };

// id = o que fica guardado; chave = por onde ordena (texto ou número; "" vai para o fim)
const COLUNAS_ESTOQUE = [
    { id: "patrimonio", titulo: "Patrimônio", chave: maquina => maquina.p },
    { id: "marca", titulo: "Marca", chave: maquina => maquina.m || maquina.e || "" },
    { id: "modelo", titulo: "Modelo", chave: maquina => maquina.f || maquina.modelo || "" },
    { id: "ano", titulo: "Ano", chave: maquina => Number(maquina.a) || "" },
    {
        id: "situacao",
        titulo: "Situação",
        chave: maquina => SITUACOES_ESTOQUE.findIndex(situacao => situacao.chave === maquina.situacao)
    },
    { id: "retorno", titulo: "Retorno", chave: maquina => retornoDaMaquina(maquina).iso },
    {
        id: "agenda",
        titulo: "Agenda",
        chave: (maquina, reservas) => textoAgendaEstoque(maquina, reservas[maquina.p.toUpperCase()])
    }
];


// { coluna: "ano", desc: true }: a ordem guardada neste navegador
function ordemEstoque(){

    const salva = lerLocalJSON(CHAVE_AGENDA_ESTOQUE_ORDEM, null);

    return COLUNAS_ESTOQUE.some(coluna => coluna.id === salva?.coluna)
        ? { coluna: salva.coluna, desc: salva.desc === true }
        : ORDEM_ESTOQUE_PADRAO;
}


// clicar no título: a mesma coluna inverte, outra começa do menor
function mudarOrdemEstoque(id){

    const atual = ordemEstoque();

    gravarLocalJSON(
        CHAVE_AGENDA_ESTOQUE_ORDEM,
        { coluna: id, desc: atual.coluna === id ? !atual.desc : false }
    );

    desenharEstoqueAgenda();
}


// o texto da coluna Agenda: o cliente da coleta e a demanda em que a máquina já está
function textoAgendaEstoque(maquina, reserva){

    return [detalheSituacao(maquina), reserva ? textoReserva(reserva) : ""]
        .filter(Boolean)
        .join(" · ");
}


function ordenarMaquinasEstoque(maquinas, reservas){

    const ordem = ordemEstoque();

    const coluna = COLUNAS_ESTOQUE.find(outra => outra.id === ordem.coluna);

    const vazio = valor => valor === "" || valor === null || valor === undefined;

    const comparar = (a, b) =>
        typeof a === "number" && typeof b === "number"
            ? a - b
            : String(a).localeCompare(String(b), "pt-BR", { numeric: true, sensitivity: "base" });

    return maquinas
        .map(maquina => ({ maquina, chave: coluna.chave(maquina, reservas) }))
        .sort((a, b) => {

            if(vazio(a.chave) !== vazio(b.chave)) return vazio(a.chave) ? 1 : -1;

            const diferenca = vazio(a.chave) ? 0 : comparar(a.chave, b.chave);

            if(diferenca) return ordem.desc ? -diferenca : diferenca;

            return a.maquina.p.localeCompare(b.maquina.p, "pt-BR", { numeric: true });
        })
        .map(par => par.maquina);
}


// o título da coluna: um botão que ordena, com ▲ ou ▼ na coluna da ordem
function criarTituloEstoque(coluna){

    const ordem = ordemEstoque();

    const ativa = ordem.coluna === coluna.id;

    const titulo = criar("th");

    titulo.setAttribute("aria-sort", ativa ? (ordem.desc ? "descending" : "ascending") : "none");

    const botao = criar("button", ativa ? "estoque-ordenar ativa" : "estoque-ordenar");

    botao.type = "button";

    botao.dataset.coluna = coluna.id;

    botao.title =
        ativa
            ? "Clique para inverter a ordem"
            : `Ordenar por ${coluna.titulo.toLowerCase()}`;

    botao.append(
        coluna.titulo,
        criar("span", "estoque-seta", ativa ? (ordem.desc ? "▼" : "▲") : "↕")
    );

    botao.addEventListener("click", () => mudarOrdemEstoque(coluna.id));

    titulo.appendChild(botao);

    return titulo;
}
