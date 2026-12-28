// ======================================
// VIAGENS DA TRANSPORTADORA - CONTAS
// ======================================
// Só contas, sem tela, para a página da transportadora (viagens.html): o frete de cada viagem e
// quem paga (a parte da W Rental e a do cliente, a mesma conta da Análise de fretes:
// nossoCustoDoFrete, agendamento-comum.js), as viagens que precisam do canhoto assinado (as que
// levam máquina para o cliente, já feitas, e ainda sem o 📝), os filtros de motorista e de só sem
// canhoto, o resumo do período e o mês (o primeiro e o último dia, o anterior e o próximo).


// o filtro "(Sem motorista)" da lista de motoristas
const SEM_MOTORISTA_VIAGENS = "__sem__";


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


function motoristaDaViagem(viagem){

    return String(viagem.motorista || "").trim();
}


// os filtros do alto: { motorista ("" = todos; SEM_MOTORISTA_VIAGENS), soSemCanhoto, fotos (Map), hoje }
function viagensFiltradas(viagens, { motorista, soSemCanhoto, fotos, hoje }){

    return viagens.filter(viagem =>
        (!motorista || (motorista === SEM_MOTORISTA_VIAGENS ? !motoristaDaViagem(viagem) : motoristaDaViagem(viagem) === motorista)) &&
        (!soSemCanhoto || semCanhotoViagem(viagem, fotos.get(Number(viagem.id)), hoje))
    );
}


// os motoristas do filtro: os do cadastro dela e os que aparecem nas viagens, em ordem
function motoristasDasViagens(viagens, cadastrados){

    const nomes = new Set((cadastrados || []).map(motorista => String(motorista.nome || "").trim()).filter(Boolean));

    viagens.forEach(viagem => { if(motoristaDaViagem(viagem)) nomes.add(motoristaDaViagem(viagem)); });

    return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR"));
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
        semCanhoto: 0
    };

    valendo.forEach(viagem => {

        const frete = freteDaViagem(viagem);

        if(frete.valor === null) resumo.semValor++;

        else{

            resumo.wrental += frete.nossa;

            resumo.cliente += frete.cliente;
        }

        if(semCanhotoViagem(viagem, fotos.get(Number(viagem.id)), hoje)) resumo.semCanhoto++;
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
