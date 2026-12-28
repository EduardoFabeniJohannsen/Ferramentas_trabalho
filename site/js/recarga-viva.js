// ======================================
// RECARGA AO VIVO
// ======================================
// Quando as páginas que mostram os agendamentos se atualizam sozinhas (Agenda, Minhas entregas e
// Viagens), numa peça só: no aviso do canal da agenda (alguém gravou; os seguidos viram uma recarga
// só), quando o canal volta depois de cair (pode ter perdido avisos), ao voltar para a aba (se chegou
// aviso com ela escondida ou, na página que pede, se a última carga ficou para trás) e a cada 5 min
// com a aba à vista (aviso perdido). Uma recarga de cada vez: o aviso que chega no meio faz outra no
// fim. Com a tela ocupada (na agenda, um formulário aberto), tenta de novo daqui a pouco. O que
// trazer é de cada página. Carregar depois de helpers.js.
//
// Uso: const recarga = criarRecargaViva({ recarregar, ocupada, ultimaCarga }); com a página
// pronta, recarga.iniciar(). recarga.agendar() pede uma recarga (ex: a internet voltou) e
// recarga.pendente = true faz outra depois da que está andando (ex: gravou no meio dela).
//
// O aviso não leva dado nenhum: cada página lê do banco o que pode ver. (O aviso direto do banco
// não serviria: quem não é admin não vê mais o agendamento que foi para a lixeira, então não seria
// avisado da exclusão.)

// junta vários avisos seguidos numa recarga só
const ATRASO_RECARGA_VIVA_MS = 800;

// tela ocupada: tenta de novo depois disso
const RETENTAR_RECARGA_VIVA_MS = 2000;

const RECARGA_SEGURANCA_MS = configuracao("RECARGA_SEGURANCA_MS");

const INTERVALO_VOLTA_ABA_MS = configuracao("INTERVALO_VOLTA_ABA_MS");


// recarregar: async () => a recarga da página
// ocupada: () => true quando recarregar agora atrapalharia (espera e tenta de novo)
// ultimaCarga: () => quando foi a última carga boa da página (em ms; a do ↻ Atualizar também conta):
//   ao voltar para a aba, recarrega também se ela foi há mais de INTERVALO_VOLTA_ABA_MS; sem ela,
//   só se chegou aviso com a aba escondida
function criarRecargaViva({ recarregar, ocupada = () => false, ultimaCarga = null }){

    // timer: o aviso esperando; andando: recarregando; pendente: falta outra recarga
    const recarga = { timer: null, andando: false, pendente: false };

    recarga.agendar = (atraso = ATRASO_RECARGA_VIVA_MS) => {

        if(recarga.timer) return;

        recarga.timer = setTimeout(recarga.executar, atraso);
    };

    recarga.executar = async () => {

        recarga.timer = null;

        // no meio de outra ou com a aba escondida: fica para o fim dela ou para a volta
        if(recarga.andando || document.hidden){

            recarga.pendente = true;

            return;
        }

        if(ocupada()){

            recarga.agendar(RETENTAR_RECARGA_VIVA_MS);

            return;
        }

        recarga.andando = true;

        recarga.pendente = false;

        try{

            await recarregar();

        }finally{

            recarga.andando = false;
        }

        if(recarga.pendente){

            recarga.pendente = false;

            recarga.agendar();
        }
    };

    recarga.iniciar = () => {

        let jaConectou = false;

        canalAgenda()
            .on("broadcast", { event: EVENTO_AGENDA_MUDOU }, () => recarga.agendar())
            .subscribe(estado => {

                if(estado !== "SUBSCRIBED") return;

                // reconectou: pode ter perdido avisos enquanto estava fora
                if(jaConectou) recarga.agendar();

                jaConectou = true;
            });

        document.addEventListener("visibilitychange", () => {

            if(document.hidden) return;

            const ficouParaTras = !!ultimaCarga && Date.now() - ultimaCarga() > INTERVALO_VOLTA_ABA_MS;

            // a recarga, ao começar, já zera o pendente
            if(recarga.pendente || ficouParaTras) recarga.agendar(0);
        });

        setInterval(() => {

            if(!document.hidden) recarga.agendar();

        }, RECARGA_SEGURANCA_MS);
    };

    return recarga;
}
