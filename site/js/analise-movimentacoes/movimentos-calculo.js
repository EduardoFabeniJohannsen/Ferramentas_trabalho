// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - CONTAS
// ======================================
// Só contas, sem tela: os filtros (período, "Só concluídos", a busca do cliente e os grupos do
// ⚙️ Filtros: tipo de máquina, motor, modelo, tipo de agendamento, vendedor e cidade do cliente,
// com quantas máquinas cada opção tem), as máquinas que saíram e que voltaram (e o saldo), quantos
// agendamentos de cada tipo, por modelo, por cliente, por dia (ou semana) e somadas desde o começo
// do período (a curva), mais a média nos dias com movimento e o dia mais cheio. Tudo em máquinas:
// "2x WTE12" conta 2.


// ======================================
// OS FILTROS (o ⚙️ Filtros: movimentos-painel.js)
// ======================================
// Cada grupo põe a máquina numa opção só (valor). O filtro de cada grupo: null = todas, Set = só as
// opções marcadas. Os grupos sem lista fixa tiram as opções das máquinas do período e deixam a
// vazia (fim) por último.

const GRUPOS_FILTRO_MOVIMENTOS = [
    {
        id: "familia", nome: "tipo de máquina", titulo: "🏗️ Tipo de máquina",
        // a letra da família no modelo (familiaDoModelo, em agendamento-comum.js)
        opcoes: [["T", "Tesouras"], ["A", "Articuladas"], ["TL", "Telescópicas"], ["M", "Mastros"], ["Q", "Quick Up"], ["", "(Não identificado)"]],
        valor: (movimento) => movimento.familia
    },
    {
        id: "motor", nome: "motor", titulo: "⚡ Motor",
        opcoes: [["E", "Elétricas"], ["D", "Diesel"], ["", "(Não identificado)"]],
        valor: (movimento) => movimento.motor
    },
    {
        id: "modelo", nome: "modelo", titulo: "📏 Modelo",
        fim: [SEM_MAQUINA_MOVIMENTOS, `(${SEM_MAQUINA_MOVIMENTOS})`],
        valor: (movimento) => movimento.modelo
    },
    {
        id: "tipo", nome: "agendamento", titulo: "📦 Tipo de agendamento",
        // os tipos do cadastro que movimentam máquina, na ordem do formulário
        opcoes: TIPOS.filter(tipo => MOVIMENTOS_DO_TIPO[tipo]?.length).map(tipo => [tipo, rotuloTipo(tipo)]),
        valor: (movimento) => movimento.tipo
    },
    {
        id: "vendedor", nome: "vendedor", titulo: "💼 Vendedor",
        fim: ["", "(Sem vendedor)"],
        valor: (movimento) => movimento.vendedor
    },
    {
        id: "cidade", nome: "cidade", titulo: "📍 Cidade do cliente",
        fim: ["", "(Sem cidade no endereço)"],
        valor: (movimento) => movimento.cidade
    }
];


// a busca do cliente: sem ligar para acento, maiúscula, pontuação nem LTDA/ME/S/A no fim (acha
// também o mesmo cliente escrito de outro jeito, que fica junto na tabela por cliente: chaveEmpresa)
function buscaDoCliente(texto){

    const simples = (nome) => semAcento(nome).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

    const busca = simples(texto);

    if(!busca) return () => true;

    const chave = chaveEmpresa(texto);

    return (cliente) => simples(cliente).includes(busca) || chaveEmpresa(cliente).includes(chave);
}


// filtro: { de, ate, soConcluidos, cliente (pedaço do nome; "" = todos), marcados: { grupo: null | Set } }.
// exceto: o grupo que não entra (a contagem das opções dele segue só os outros filtros)
function movimentosDoFiltro(lista, filtro, exceto = ""){

    const doCliente = buscaDoCliente(filtro.cliente);

    const marcados = filtro.marcados || {};

    const grupos = GRUPOS_FILTRO_MOVIMENTOS.filter(grupo => grupo.id !== exceto && marcados[grupo.id]);

    return lista.filter(movimento =>
        movimento.data >= filtro.de &&
        movimento.data <= filtro.ate &&
        (!filtro.soConcluidos || movimento.status === STATUS_CONCLUIDO) &&
        doCliente(movimento.cliente) &&
        grupos.every(grupo => marcados[grupo.id].has(grupo.valor(movimento)))
    );
}


// quantas máquinas cada opção do grupo tem, com os outros filtros: { valor: máquinas }
function contagemFiltroMovimentos(lista, filtro, grupoId){

    const grupo = GRUPOS_FILTRO_MOVIMENTOS.find(item => item.id === grupoId);

    const contagem = {};

    movimentosDoFiltro(lista, filtro, grupoId).forEach(movimento => {

        const valor = grupo.valor(movimento);

        contagem[valor] = (contagem[valor] || 0) + movimento.quantidade;
    });

    return contagem;
}


// [[valor, rótulo]] do grupo: a lista fixa; ou as opções das máquinas do período e as marcadas (o
// filtro feito continua na lista no período novo), em ordem, com a vazia no fim
function opcoesFiltroMovimentos(grupo, lista, marcados){

    if(grupo.opcoes) return grupo.opcoes;

    const [vazia, rotuloVazia] = grupo.fim;

    const valores = new Set([...lista.map(movimento => grupo.valor(movimento)), ...(marcados || [])]);

    valores.delete(vazia);

    return [
        ...[...valores].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })).map(valor => [valor, valor]),
        [vazia, rotuloVazia]
    ];
}


// marcou ou desmarcou uma opção: tudo marcado = o grupo não filtra (null). Guarda as MARCADAS: uma
// opção que aparece depois (outro período) não entra num filtro já feito
function marcarOpcaoFiltroMovimentos(atual, valor, marcado, todos){

    const marcados = new Set(atual || todos);

    if(marcado) marcados.add(valor);

    else marcados.delete(valor);

    return todos.every(item => marcados.has(item)) ? null : marcados;
}


// "tipo de máquina: Tesouras", "modelo: WTE12 + WTE14", "vendedor: 3 de 5" (o rótulo sem o parêntese)
function textoFiltroMovimentos(grupo, marcados, opcoes){

    const rotulos = opcoes.filter(([valor]) => marcados.has(valor)).map(([, rotulo]) => rotulo.split(" (")[0] || rotulo);

    const quais = !rotulos.length ? "nenhum" : rotulos.length > 2 ? `${rotulos.length} de ${opcoes.length}` : rotulos.join(" + ");

    return `${grupo.nome}: ${quais}`;
}


// ======================================
// AS CONTAS
// ======================================

function maquinasNoSentido(lista, sentido){

    return somar(lista.filter(movimento => movimento.sentido === sentido), movimento => movimento.quantidade);
}


// agendamentos (não máquinas) de um ou mais tipos
function agendamentosDoTipo(lista, ...tipos){

    return new Set(
        lista.filter(movimento => tipos.includes(movimento.tipo)).map(movimento => movimento.id)
    ).size;
}


function somarMovimentos(lista){

    const saidas = maquinasNoSentido(lista, "saida");

    const retornos = maquinasNoSentido(lista, "retorno");

    return {
        saidas,
        retornos,
        saldo: saidas - retornos,
        transferidas: maquinasNoSentido(lista, "transferencia"),
        agendamentos: new Set(lista.map(movimento => movimento.id)).size,
        entregas: agendamentosDoTipo(lista, TIPO_ENTREGA),
        coletas: agendamentosDoTipo(lista, TIPO_COLETA),
        trocas: agendamentosDoTipo(lista, TIPO_TROCA_TECNICA),
        entregasColetas: agendamentosDoTipo(lista, TIPO_ENTREGA_COLETA),
        transferencias: agendamentosDoTipo(lista, TIPO_TRANSFERENCIA_OBRAS, TIPO_TRANSFERENCIA_UNIDADES, TIPO_TROCA_CONTRATO),
        // para a oficina de fora ou de volta dela: as máquinas e os agendamentos
        maquinasManutencao: maquinasNoSentido(lista, "manutencao"),
        manutencoes: agendamentosDoTipo(lista, TIPO_MANUTENCAO_TERCEIRIZADA),
        frustrados: agendamentosDoTipo(lista, TIPO_FRETE_FRUSTRADO)
    };
}


// só o que saiu ou voltou (transferência, manutenção e frete frustrado não entram)
function saidasERetornos(lista){

    return lista.filter(movimento => movimento.sentido === "saida" || movimento.sentido === "retorno");
}


// [{ nome, saidas, retornos, saldo, total }]: mais movimento primeiro; o "sem"
// (sem máquina, sem cliente) sempre por último
function porGrupoMovimentos(lista, chaveDe, nomeSem){

    return [...agrupar(saidasERetornos(lista), chaveDe)]
        .map(([nome, deles]) => {

            const saidas = maquinasNoSentido(deles, "saida");

            const retornos = maquinasNoSentido(deles, "retorno");

            return { nome, saidas, retornos, saldo: saidas - retornos, total: saidas + retornos };
        })
        .sort((a, b) =>
            (a.nome === nomeSem) - (b.nome === nomeSem) ||
            b.total - a.total ||
            b.saidas - a.saidas ||
            a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })
        );
}


function porModeloMovimentos(lista){

    return porGrupoMovimentos(lista, movimento => movimento.modelo, SEM_MAQUINA_MOVIMENTOS);
}


// o mesmo cliente escrito com maiúsculas, acento, espaço ou LTDA/ME/S/A diferente
// fica junto (chaveEmpresa, em agendamento-comum.js), com o nome do primeiro que apareceu
function porClienteMovimentos(lista){

    const nomes = new Map();

    const chave = (movimento) => {

        const simples = chaveEmpresa(movimento.cliente);

        if(!nomes.has(simples)) nomes.set(simples, movimento.cliente);

        return nomes.get(simples);
    };

    return porGrupoMovimentos(lista, chave, SEM_CLIENTE_MOVIMENTOS);
}


// uma barra por dia do período (os dias sem movimento também); período longo,
// uma por semana. Cada barra: { inicio, fim, saidas, retornos }
function barrasDeMovimentos(lista, de, ate){

    const porDia = agrupar(saidasERetornos(lista), movimento => movimento.data);

    const { porSemana, faixas } = faixasDoPeriodo(de, ate);

    const barras = faixas.map(faixa => {

        const daBarra = faixa.dias.flatMap(dia => porDia.get(dia) || []);

        return {
            inicio: faixa.inicio,
            fim: faixa.fim,
            saidas: maquinasNoSentido(daBarra, "saida"),
            retornos: maquinasNoSentido(daBarra, "retorno")
        };
    });

    return { porSemana, barras };
}


// a curva: as saídas e os retornos somados do começo do período até o fim de cada barra. mudou: a
// barra teve movimento (a tabela da curva mostra só essas)
function curvaDeMovimentos(barras){

    let saidas = 0;

    let retornos = 0;

    return barras.map(barra => {

        saidas += barra.saidas;

        retornos += barra.retornos;

        return { inicio: barra.inicio, fim: barra.fim, saidas, retornos, mudou: barra.saidas + barra.retornos > 0 };
    });
}


// máquinas movimentadas (saídas + retornos) por dia com movimento, e o dia mais cheio
function resumoDiasMovimentos(lista){

    const dias = [...agrupar(saidasERetornos(lista), movimento => movimento.data)]
        .map(([data, deles]) => ({ data, maquinas: somar(deles, movimento => movimento.quantidade) }));

    if(!dias.length) return { mediaPorDia: null, diaMaisCheio: null };

    const maisCheio = dias.reduce((maior, dia) =>
        dia.maquinas > maior.maquinas || (dia.maquinas === maior.maquinas && dia.data < maior.data)
            ? dia
            : maior
    );

    return {
        mediaPorDia: somar(dias, dia => dia.maquinas) / dias.length,
        diaMaisCheio: maisCheio
    };
}


// +3, −2 ou 0 (o sinal faz parte do número)
function textoSaldo(saldo){

    if(saldo > 0) return `+${numeroBR(saldo)}`;

    if(saldo < 0) return `−${numeroBR(-saldo)}`;

    return "0";
}
