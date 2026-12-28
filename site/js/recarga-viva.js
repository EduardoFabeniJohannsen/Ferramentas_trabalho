// ======================================
// RECARGA AO VIVO
// ======================================
// Quando as páginas que mostram os agendamentos se atualizam sozinhas (Agenda, Minhas entregas e
// Viagens), numa peça só: no aviso do canal da agenda (alguém gravou; os seguidos viram uma recarga
// só), quando o canal volta depois de cair (pode ter perdido avisos), ao voltar para a aba (se chegou
// aviso com ela escondida ou, na página que pede, se a última carga ficou para trás) e de tempo em
// tempo com a aba à vista (aviso perdido), no intervalo que o admin escolhe na aba ⚙️ Configurações
// (lido da tabela ao abrir: configuracoes-mudadas.js): na Agenda e na Viagens, o
// RECARGA_AGENDA_MINUTOS e só com a pessoa mexendo (parada, a recarga espera ela voltar a mexer),
// para a aba esquecida aberta não gastar leituras do banco; na Minhas entregas, o mais curto
// RECARGA_MOTORISTA_MINUTOS, mesmo parado (o celular no painel do caminhão). Uma recarga de cada vez: o aviso que chega no meio faz outra no fim. Com a tela
// ocupada (na agenda, um formulário aberto), tenta de novo daqui a pouco. O que trazer é de cada
// página. Carregar depois de helpers.js.
//
// Uso: const recarga = criarRecargaViva({ recarregar, ocupada, ultimaCarga, minutos, soMexendo });
// com a página pronta, recarga.iniciar(). recarga.agendar() pede uma recarga (ex: a internet voltou) e
// recarga.pendente = true faz outra depois da que está andando (ex: gravou no meio dela).
//
// O aviso não leva dado nenhum: cada página lê do banco o que pode ver. (O aviso direto do banco
// não serviria: quem não é admin não vê mais o agendamento que foi para a lixeira, então não seria
// avisado da exclusão.)

// junta vários avisos seguidos numa recarga só
const ATRASO_RECARGA_VIVA_MS = 800;

// tela ocupada: tenta de novo depois disso
const RETENTAR_RECARGA_VIVA_MS = 2000;

const INTERVALO_VOLTA_ABA_MS = configuracao("INTERVALO_VOLTA_ABA_MS");

// o que conta como mexer na página (o mesmo do Online agora, presenca.js)
const EVENTOS_MEXER_RECARGA = ["keydown", "pointerdown", "pointermove", "input", "wheel"];


// recarregar: async () => a recarga da página
// ocupada: () => true quando recarregar agora atrapalharia (espera e tenta de novo)
// ultimaCarga: () => quando foi a última carga boa da página (em ms; a do ↻ Atualizar também conta):
//   ao voltar para a aba, recarrega também se ela foi há mais de INTERVALO_VOLTA_ABA_MS; sem ela,
//   só se chegou aviso com a aba escondida
// minutos: () => os minutos entre as recargas sozinhas: o valor de agora da decisão
//   (valorAtualConfiguracao), que o admin pode ter mudado, lido a cada vez
// soMexendo: a recarga sozinha só com a pessoa mexendo na página; parada, fica para quando ela voltar
function criarRecargaViva({ recarregar, ocupada = () => false, ultimaCarga = null, minutos = () => valorAtualConfiguracao("RECARGA_AGENDA_MINUTOS"), soMexendo = true }){

    // timer: o aviso esperando; andando: recarregando; pendente: falta outra recarga;
    // esperandoMexer: a recarga sozinha que pulou com a pessoa parada; ultimoMexer: quando mexeu;
    // proximaEm: quando vem a próxima recarga sozinha
    const recarga = { timer: null, andando: false, pendente: false, soMexendo, esperandoMexer: false, ultimoMexer: Date.now(), proximaEm: 0 };

    // parada como no Online agora: sem mexer há LIMITE_PARADO_MS
    recarga.parada = () => Date.now() - recarga.ultimoMexer >= configuracao("LIMITE_PARADO_MS");

    // o que o admin pôs ou, sem mudança (ou sem ler), o do cadastro
    recarga.intervaloMs = () => minutos() * 60 * 1000;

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

        // a que pulou com a pessoa parada vem nesta
        recarga.esperandoMexer = false;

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

            // voltou para a aba: está aqui (como no Online agora)
            recarga.ultimoMexer = Date.now();

            const ficouParaTras = !!ultimaCarga && Date.now() - ultimaCarga() > INTERVALO_VOLTA_ABA_MS;

            // a recarga, ao começar, já zera o pendente
            if(recarga.pendente || ficouParaTras) recarga.agendar(0);
        });

        // de tempo em tempo, com a aba à vista (escondida, a volta para ela recarrega se ficou para
        // trás); parada (na página que pede), espera ela mexer
        const proxima = () => {

            const espera = recarga.intervaloMs();

            recarga.proximaEm = Date.now() + espera;

            setTimeout(() => {

                if(!document.hidden){

                    if(recarga.soMexendo && recarga.parada()) recarga.esperandoMexer = true;

                    else recarga.agendar();
                }

                proxima();

            }, espera);
        };

        // o intervalo que o admin mudou vem do banco: o 1º já espera por ele (falhou, vale o do cadastro)
        (configuracoesMudadas === null ? lerConfiguracoesMudadas() : Promise.resolve()).then(proxima);

        EVENTOS_MEXER_RECARGA.forEach(evento => document.addEventListener(evento, () => {

            recarga.ultimoMexer = Date.now();

            if(!recarga.esperandoMexer) return;

            recarga.esperandoMexer = false;

            recarga.agendar(0);

        }, { capture: true, passive: true }));
    };

    return recarga;
}
