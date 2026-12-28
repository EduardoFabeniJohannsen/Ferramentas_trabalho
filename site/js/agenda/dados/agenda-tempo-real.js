// ======================================
// AGENDA - ATUALIZAÇÃO EM TEMPO REAL
// ======================================
// A recarga ao vivo da agenda (recargaAgenda: a peça da recarga-viva.js, com o aviso de quem
// gravou, a volta do canal, a volta para a aba e de tempo em tempo com a pessoa mexendo) traz só os agendamentos que mudaram
// (agenda-sincronizar.js) sem mexer na rolagem, e espera a pessoa terminar se tiver formulário,
// janela, o menu dos emails ou a telinha do ☰ abertos, coluna sendo arrastada ou status sendo trocado. Quem grava aqui avisa os outros
// navegadores (avisarMudancaNaAgenda). Carregar antes de agenda-init.js.


// formulário, janela, o menu dos emails ou a telinha do ☰ da linha abertos,
// coluna sendo arrastada ou status sendo trocado: redesenhar agora atrapalharia
function agendaOcupada(){

    const emFoco = document.activeElement;

    return (
        !!document.querySelector(".modal-overlay.aberto, #menuEmails.aberto, .ag-botoes.aberto") ||
        !!colunaArrastada ||
        !!document.querySelector(".ag-redimensiona.ativo") ||
        (
            !!emFoco &&
            emFoco.tagName === "SELECT" &&
            $("listaAgenda").contains(emFoco)
        )
    );
}


// só o que mudou desde a última carga (agenda-sincronizar.js), sem mexer na rolagem
async function recarregarAgendaViva(){

    const lista = $("listaAgenda");

    const rolagemLista = lista.scrollLeft;

    const rolagemPagina = window.scrollY;

    await recarregarAgenda(false, true);

    lista.scrollLeft = rolagemLista;

    window.scrollTo(window.scrollX, rolagemPagina);
}


// começa no agenda-init.js (recargaAgenda.iniciar()); a internet que volta e a fila do aparelho
// que sobe pedem uma recarga (recargaAgenda.agendar(), agenda-offline-tela.js)
const recargaAgenda =
    criarRecargaViva({
        recarregar: () => recarregarAgendaViva(),
        ocupada: () => agendaOcupada()
    });


// chamada depois de gravar. A lista desta tela já foi atualizada na hora; se tinha
// uma recarga no meio do caminho, ela pode trazer dados de antes desta gravação.
function avisarMudancaNaAgenda(){

    if(recargaAgenda.andando) recargaAgenda.pendente = true;

    avisarAgendaMudou();
}
