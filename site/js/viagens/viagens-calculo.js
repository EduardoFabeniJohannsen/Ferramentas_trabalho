// ======================================
// VIAGENS DA TRANSPORTADORA - CONTAS
// ======================================
// Só contas, sem tela, para a página da transportadora (viagens.html): o frete de cada viagem e
// quem paga (a parte da W Rental e a do cliente, a mesma conta da Análise de fretes:
// nossoCustoDoFrete, agendamento-comum.js), as viagens que precisam do canhoto assinado (as que
// levam máquina para o cliente, já feitas, e ainda sem o 📝), as que precisam do 💳 card (frete por
// conta da W Rental ou dividido, a mesma regra do Só sem card da agenda) e ainda estão sem, os grupos
// do ⚙️ Filtros (o tipo de viagem, o motorista, de quem é o frete, o card, a cobrança e o canhoto: cada viagem cai
// numa opção de cada um; o que passa, quantas tem cada opção e o texto do que está filtrando), o resumo
// do período e o mês (o primeiro e o último dia, o anterior e o próximo).
//
// O card só vem do banco nas viagens em que a W Rental paga o frete; antes do SQL do card
// (v16.179.0), a viagem vem sem a chave card e nada de card aparece (nem conta como sem card).


function numeroViagem(valor){

    if(valor === null || valor === undefined || valor === "") return null;

    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : null;
}


function viagemCancelada(viagem){

    return String(viagem?.status || "").trim() === "Cancelado";
}


// { valor, conta, nossa, cliente }: valor null = frete não informado
function freteDaViagem(viagem){

    const valor = numeroViagem(viagem.frete);

    const conta = viagem.frete_conta || "nossa";

    const nossa = nossoCustoDoFrete(valor, conta, numeroViagem(viagem.frete_nossa));

    return {
        valor,
        conta,
        nossa,
        cliente: valor === null ? null : Math.max(0, valor - (nossa ?? 0))
    };
}


function reaisViagem(valor){

    return `R$ ${formatarMoedaBR(valor || 0)}`;
}


// "R$ 650,00 · por conta da W Rental" / "R$ 900,00 · W Rental R$ 600,00 + cliente R$ 300,00"
function textoFreteViagem(viagem){

    const frete = freteDaViagem(viagem);

    if(frete.valor === null) return "Frete não informado";

    const total = reaisViagem(frete.valor);

    if(frete.conta === "cliente") return `${total} · por conta do cliente`;

    if(frete.conta === "dividido") return `${total} · W Rental ${reaisViagem(frete.nossa)} + cliente ${reaisViagem(frete.cliente)}`;

    return `${total} · por conta da W Rental`;
}


function textoContaViagem(viagem){

    const conta = freteDaViagem(viagem).conta;

    return conta === "cliente" ? "Cliente" : conta === "dividido" ? "Dividido" : "W Rental";
}


// o canhoto assinado só existe onde vai a NF de remessa (a máquina vai para o cliente): a coleta
// não tem, e o 📝 Canhoto assinado nem aparece nela (viagens-fotos.js)
function temCanhotoViagem(viagem){

    return !!viagem && TIPOS_NF_REMESSA.includes(viagem.tipo);
}


// tem canhoto e já aconteceu: o canhoto assinado volta
function precisaCanhotoViagem(viagem, hoje){

    return temCanhotoViagem(viagem) && !viagemCancelada(viagem) && String(viagem.data || "") <= hoje;
}


function semCanhotoViagem(viagem, fotos, hoje){

    return precisaCanhotoViagem(viagem, hoje) && !(fotos || []).some(foto => foto.tipo === "canhoto");
}


// o banco já manda o card (o SQL do card rodou)
function cardNaViagem(viagem){

    return !!viagem && "card" in viagem;
}


function cardDaViagem(viagem){

    return String(viagem?.card || "").trim();
}


// a W Rental paga o frete (ou parte dele): a transportadora cobra com o card
function precisaCardViagem(viagem){

    return !viagemCancelada(viagem) && freteDaViagem(viagem).conta !== "cliente";
}


function semCardViagem(viagem){

    return cardNaViagem(viagem) && precisaCardViagem(viagem) && !cardDaViagem(viagem);
}


function motoristaDaViagem(viagem){

    return String(viagem.motorista || "").trim();
}


// ======================================
// OS FILTROS (o ⚙️ Filtros, viagens-filtros.js)
// ======================================
// Cada grupo põe a viagem numa opção só (valor); null = o grupo não vale para ela (o card antes do
// SQL do card). O filtro de cada grupo: null = todas, Set = só as opções marcadas.

const GRUPOS_FILTRO_VIAGENS = [
    {
        id: "tipo", nome: "tipo", titulo: "📦 Tipo de viagem",
        // todos os tipos do cadastro (agendamento-comum.js), na ordem do formulário, como na agenda
        opcoes: TIPOS.map(tipo => [tipo, rotuloTipo(tipo)]),
        valor: (viagem) => String(viagem.tipo || "")
    },
    {
        id: "motorista", nome: "motorista", titulo: "👷 Motorista",
        // as opções saem das viagens e do cadastro (opcoesFiltroViagens); "" = sem motorista
        valor: (viagem) => motoristaDaViagem(viagem)
    },
    {
        id: "conta", nome: "frete", titulo: "💰 Frete por conta de",
        opcoes: [["nossa", "W Rental"], ["dividido", "Dividido"], ["cliente", "Cliente"]],
        valor: (viagem) => freteDaViagem(viagem).conta
    },
    {
        id: "card", nome: "card", titulo: "💳 Card",
        opcoes: [["sem", "Sem card"], ["com", "Com card"], ["nao-precisa", "Não precisa (frete do cliente ou cancelada)"]],
        valor: (viagem) => !cardNaViagem(viagem) ? null : !precisaCardViagem(viagem) ? "nao-precisa" : cardDaViagem(viagem) ? "com" : "sem"
    },
    {
        id: "cobranca", nome: "cobrança", titulo: "🧾 Cobrança",
        // o ✅ Já cobrei e as ordens de compra (viagens-cobranca.js)
        opcoes: [["cobrar", "A cobrar do cliente"], ["cobrado", "Já cobrado do cliente"], ["sem-oc", "W Rental sem OC"], ["com-oc", "W Rental com OC"], ["nao-precisa", "Não precisa (cancelada ou ainda não feita)"]],
        valor: (viagem, { cobranca, hoje }) => situacaoCobrancaViagem(viagem, cobranca, hoje)
    },
    {
        id: "canhoto", nome: "canhoto", titulo: "📝 Canhoto assinado",
        opcoes: [["sem", "⚠️ Sem canhoto"], ["com", "Com canhoto"], ["nao-precisa", "Não precisa (coleta, cancelada ou ainda não feita)"]],
        valor: (viagem, { fotos, hoje }) => !precisaCanhotoViagem(viagem, hoje) ? "nao-precisa"
            : semCanhotoViagem(viagem, fotos.get(Number(viagem.id)), hoje) ? "sem" : "com"
    }
];


// as viagens que passam nos filtros: { marcados: { grupo: null | Set }, fotos (Map), hoje,
// cobranca (viagens-oc-dados.js) }.
// exceto: o grupo que não entra (a contagem das opções dele segue só os outros)
function viagensFiltradas(viagens, { marcados = {}, fotos, hoje, cobranca = null }, exceto = ""){

    const contexto = { fotos, hoje, cobranca };

    return viagens.filter(viagem => GRUPOS_FILTRO_VIAGENS.every(grupo => {

        const escolhidos = marcados[grupo.id];

        if(!escolhidos || grupo.id === exceto) return true;

        const valor = grupo.valor(viagem, contexto);

        return valor === null || escolhidos.has(valor);
    }));
}


// quantas viagens cada opção do grupo tem, com os filtros dos outros grupos
function contagemFiltroViagens(viagens, grupoId, contexto){

    const grupo = GRUPOS_FILTRO_VIAGENS.find(item => item.id === grupoId);

    const contagem = {};

    viagensFiltradas(viagens, contexto, grupoId).forEach(viagem => {

        const valor = grupo.valor(viagem, contexto);

        if(valor !== null) contagem[valor] = (contagem[valor] || 0) + 1;
    });

    return contagem;
}


// os motoristas do filtro: os do cadastro dela, os que aparecem nas viagens e os marcados, em ordem
function motoristasDasViagens(viagens, cadastrados, marcados){

    const nomes = new Set((cadastrados || []).map(motorista => String(motorista.nome || "").trim()).filter(Boolean));

    viagens.forEach(viagem => { if(motoristaDaViagem(viagem)) nomes.add(motoristaDaViagem(viagem)); });

    (marcados || []).forEach(nome => { if(nome) nomes.add(nome); });

    return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
}


// [[valor, rótulo]] do grupo; o motorista: os nomes e "(Sem motorista)" no fim
function opcoesFiltroViagens(grupo, viagens, cadastrados, marcados){

    if(grupo.opcoes) return grupo.opcoes;

    return [...motoristasDasViagens(viagens, cadastrados, marcados).map(nome => [nome, nome]), ["", "(Sem motorista)"]];
}


// marcou ou desmarcou uma opção: tudo marcado = o grupo não filtra (null). Guarda os MARCADOS: um
// motorista que aparece depois não entra num filtro já feito
function marcarOpcaoFiltroViagens(atual, valor, marcado, todos){

    const marcados = new Set(atual || todos);

    if(marcado) marcados.add(valor);

    else marcados.delete(valor);

    return todos.every(item => marcados.has(item)) ? null : marcados;
}


// "card: Sem card", "motorista: João + Pedro", "frete: 2 de 3" (o rótulo sem o parêntese)
function textoFiltroViagens(grupo, marcados, opcoes){

    const rotulos = opcoes.filter(([valor]) => marcados.has(valor)).map(([, rotulo]) => rotulo.split(" (")[0] || rotulo);

    const quais = !rotulos.length ? "nenhum" : rotulos.length > 2 ? `${rotulos.length} de ${opcoes.length}` : rotulos.join(" + ");

    return `${grupo.nome}: ${quais}`;
}


// as canceladas não contam no frete nem nas viagens
function resumoViagens(viagens, fotos, hoje){

    const valendo = viagens.filter(viagem => !viagemCancelada(viagem));

    const resumo = {
        viagens: valendo.length,
        canceladas: viagens.length - valendo.length,
        wrental: 0,
        cliente: 0,
        semValor: 0,
        semCanhoto: 0,
        semCard: 0,
        // o banco já manda o card: o resumo mostra as sem card
        comCardNoBanco: viagens.some(cardNaViagem)
    };

    valendo.forEach(viagem => {

        const frete = freteDaViagem(viagem);

        if(frete.valor === null) resumo.semValor++;

        else{

            resumo.wrental += frete.nossa;

            resumo.cliente += frete.cliente;
        }

        if(semCanhotoViagem(viagem, fotos.get(Number(viagem.id)), hoje)) resumo.semCanhoto++;

        if(semCardViagem(viagem)) resumo.semCard++;
    });

    resumo.total = resumo.wrental + resumo.cliente;

    return resumo;
}


// ======================================
// O MÊS
// ======================================

function mesAtualViagens(){

    return dataISO(0).slice(0, 7);
}


// "2026-12" -> { de: "2026-12-01", ate: "2026-12-31" }
function periodoDoMesViagens(mes){

    const [ano, numero] = mes.split("-").map(Number);

    const ultimo = new Date(ano, numero, 0).getDate();

    return { de: `${mes}-01`, ate: `${mes}-${String(ultimo).padStart(2, "0")}` };
}


function somarMesesViagens(mes, quantos){

    const [ano, numero] = mes.split("-").map(Number);

    const data = new Date(ano, numero - 1 + quantos, 1);

    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}


// "2026-12" -> "Dezembro de 2026"
function nomeDoMesViagens(mes){

    const [ano, numero] = mes.split("-").map(Number);

    const nome = new Date(ano, numero - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

    return nome.charAt(0).toUpperCase() + nome.slice(1);
}


function mesValidoViagens(mes){

    return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(mes || ""));
}
