// ======================================
// AGENDA - ALERTA DE CONFLITO AO SALVAR
// ======================================
// Ao salvar (e no Usar da 🔍), avisa se o patrimônio já está em outra demanda ou se a máquina que sai
// para o cliente está locada no último estoque e só volta depois da saída (só aviso, a pessoa
// decide). Ao editar, só olha os patrimônios novos no agendamento (na locada, também a mesma máquina
// com outra data). Carregar depois de agenda-estoque.js.
//
// É só um aviso: a pessoa decide se salva mesmo assim. Ao editar, só olha os patrimônios novos no
// agendamento, pra não repetir o aviso a cada mudança.
//
// A locada usa as contas do 📦 Demanda (locadaNaSaida, agenda-demanda-calculo.js, que carrega
// depois: só são chamadas ao salvar). As locadas vêm do banco (estoque_previsao_retorno): o salvar
// espera a resposta no máximo TEMPO_LIMITE_LOCADAS_MS e, sem ela (ou sem internet), salva sem essa
// conferência. O Usar da 🔍 já tem as locadas da janela e não pergunta de novo.

const TEMPO_LIMITE_LOCADAS_MS = configuracao("TEMPO_LIMITE_LOCADAS_MS");


// patrimônios completos, em maiúsculo e sem repetir (só o modelo não conta:
// ainda não é uma máquina definida)
function patrimoniosDoAgendamento(item){

    return [
        ...new Set(
            separarPlataformas(item.plataforma)
                .map(parte => parte.patrimonio)
                .filter(patrimonio => !patrimonioIncompleto(patrimonio))
                .map(patrimonio => patrimonio.toUpperCase())
        )
    ];
}


// uma frase por conflito. id = agendamento em edição (null = novo).
function conflitosDoAgendamento(dados, id){

    if(!agendamentoReservaMaquina(dados)) return [];

    const original =
        id ? agendamentos.find(item => item.id === id) : null;

    // ele já reservava estas máquinas antes da edição (já foi avisado)
    const jaReservadas =
        original && agendamentoReservaMaquina(original)
            ? patrimoniosDoAgendamento(original)
            : [];

    const reservas = reservasDaAgenda(id);

    return patrimoniosDoAgendamento(dados)
        .filter(patrimonio =>
            !jaReservadas.includes(patrimonio) && reservas[patrimonio]
        )
        .map(patrimonio =>
            `${patrimonio} já está em demanda: ${descricaoDemanda(reservas[patrimonio])}`
        );
}


// a máquina sai do pátio para o cliente (entrega, troca técnica e entrega/coleta) e ainda vai sair
function saiParaCliente(item){

    return TIPOS_SAEM_DEMANDA.includes(item?.tipo) && item.status !== "Cancelado" && item.status !== STATUS_CONCLUIDO;
}


// os patrimônios que saem e ainda não foram conferidos como locadas: ao editar, só o novo ou o de
// outra data. A saída de antes de hoje ou sem data não confere
function saidasParaConferir(dados, id){

    if(!saiParaCliente(dados) || !dados.data || dados.data < dataISO(0)) return [];

    const original = id ? agendamentos.find(item => item.id === id) : null;

    const conferidos =
        saiParaCliente(original) && original.data === dados.data ? patrimoniosDoAgendamento(original) : [];

    return patrimoniosDoAgendamento(dados).filter(patrimonio => !conferidos.includes(patrimonio));
}


// "WTE12046 está locada e só volta em 10/01/2027 (previsão de retorno), depois da saída em 05/01/2027"
// ou "WTE12046 está locada, sem previsão de retorno"
function fraseLocadaSalvar(patrimonio, locada, data){

    if(!locada.data) return `${patrimonio} está locada, ${retornoLocadaDemanda(locada)}`;

    return `${patrimonio} está locada e só ${retornoLocadaDemanda(locada)}, depois da saída em ${dataBR(data)}`;
}


// uma frase por máquina que sai mas está locada e só volta depois da saída. previsao: as locadas já
// lidas ({ filiais }, as da 🔍); sem elas, pergunta ao banco com o tempo limite curto. Nunca dá erro
async function locadasDoAgendamento(dados, id, previsao){

    const patrimonios = saidasParaConferir(dados, id);

    if(!patrimonios.length) return [];

    try{

        const { filiais } =
            previsao || await carregarPrevisaoRetorno({ tentar: false, tempoLimite: TEMPO_LIMITE_LOCADAS_MS });

        const locadas = locadasDoEstoque(filiais);

        const voltas = voltasDaAgenda(agendamentos);

        return patrimonios.flatMap(patrimonio => {

            const locada = locadaNaSaida(dados, patrimonio, locadas, voltas);

            return locada ? [fraseLocadaSalvar(patrimonio, locada, dados.data)] : [];
        });

    }catch(erro){

        console.warn("[agenda] Falha ao conferir as locadas:", detalhesErro(erro));

        return [];
    }
}


// true = pode salvar. previsao: as locadas já lidas (o Usar da 🔍)
async function confirmarConflitos(dados, id, previsao){

    const conflitos = [
        ...conflitosDoAgendamento(dados, id),
        ...await locadasDoAgendamento(dados, id, previsao)
    ];

    if(!conflitos.length) return true;

    return confirm(
        `Atenção, conflito de patrimônio:\n\n${
            conflitos.map(frase => `• ${frase}`).join("\n")
        }\n\nSalvar mesmo assim?`
    );
}
