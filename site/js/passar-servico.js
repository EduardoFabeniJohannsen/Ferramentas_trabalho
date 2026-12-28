// ======================================
// PASSAR O SERVIÇO PARA OUTRO MOTORISTA
// ======================================
// O que a Viagens e a Minhas entregas usam para trocar o motorista de um serviço: quais ainda dá para
// passar (de hoje em diante, sem os cancelados e os concluídos), a função passar_servico_motorista do
// banco (ela confere quem pode: a transportadora do login em todos os serviços dela; o motorista só no
// dele ou no sem motorista da transportadora dele) e o aviso à agenda (avisarAgendaMudou), para as
// outras telas recarregarem. Sem o SQL, avisa o que falta. O motorista novo recebe o 🔔 aviso pelo
// gatilho do banco.


const FUNCAO_PASSAR_SERVICO = "passar_servico_motorista";

// os erros que a função manda em português, para mostrar como vieram
const ERROS_DITOS_PASSAR_SERVICO = ["42501", "22023", "P0002"];


// de hoje em diante, sem os cancelados e os concluídos (a mesma regra da função do banco)
function podePassarServico(servico, hoje){

    const status = String(servico?.status || "").trim();

    return !!servico && status !== "Cancelado" && status !== STATUS_CONCLUIDO && String(servico.data || "").slice(0, 10) >= hoje;
}


function mensagemErroPassarServico(erro){

    const texto = String(erro?.message || "");

    if(["PGRST202", "42883"].includes(erro?.code) || /could not find the function/i.test(texto)){

        return "Falta rodar no Supabase o SQL de passar o serviço";
    }

    if(ERROS_DITOS_PASSAR_SERVICO.includes(erro?.code) && texto) return texto;

    return "Não deu para passar o serviço: confira a internet";
}


// motoristaId null = sem motorista (só a transportadora). true = passou; senão, o aviso já saiu
async function passarServicoMotorista(agendamentoId, motoristaId){

    try{

        const { error } =
            await consultarBanco(() =>
                supabaseClient.rpc(FUNCAO_PASSAR_SERVICO, {
                    p_agendamento_id: Number(agendamentoId),
                    p_motorista_id: motoristaId === null || motoristaId === undefined ? null : Number(motoristaId)
                }));

        if(error) throw error;

        avisarAgendaMudou();

        return true;

    }catch(erro){

        console.error("[passar serviço] Falha ao passar o serviço:", erro);

        mostrarToast(mensagemErroPassarServico(erro), true);

        return false;
    }
}
