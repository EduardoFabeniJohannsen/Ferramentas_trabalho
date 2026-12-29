// ======================================
// AGENDA - O ✉️ DA LINHA: O MENU DOS EMAILS
// ======================================
// Um botão só para os emails do agendamento: ao clicar, mostra os que valem para o tipo e abre a
// janela do escolhido. Entrega: renovação e confirmação de entrega. Entrega/coleta: as duas da
// entrega e a confirmação da coleta. Troca técnica: o agendamento da troca (a máquina que vai e
// a que volta) e a confirmação de troca (a entrega e a coleta num email só). Troca de
// contrato: as duas da entrega (do cliente novo) e a confirmação da coleta (do cliente de antes).
// Coleta: agendamento e confirmação da coleta. Fecha com Esc, clique fora, rolando a página ou
// mudando o tamanho da janela.


// cada email: os tipos em que vale e a janela que abre (agenda-renovacao.js,
// agenda-email-confirmacao.js e agenda-email-coleta.js, que também faz o da troca)
const EMAILS_AGENDA = [
    { id: "renovacao", rotulo: "🔁 Renovação da locação", nome: "renovação",
        tipos: TIPOS_CONTRATO_NOVO, abrir: (item) => abrirRenovacaoAgenda(item) },
    { id: "confirmacao-entrega", rotulo: "📦 Confirmação de entrega", nome: "confirmação de entrega",
        tipos: TIPOS_CONFIRMAM_ENTREGA.filter(tipo => !TIPOS_CONFIRMAM_TROCA.includes(tipo)), abrir: (item) => abrirConfirmacaoAgenda(item, "entrega") },
    { id: "agendamento-troca", rotulo: "📅 Agendamento da troca", nome: "agendamento da troca",
        tipos: [TIPO_TROCA_TECNICA], abrir: (item) => abrirEmailColetaAgenda(item) },
    { id: "confirmacao-troca", rotulo: "🔄 Confirmação de troca", nome: "confirmação de troca",
        tipos: TIPOS_CONFIRMAM_TROCA, abrir: (item) => abrirConfirmacaoAgenda(item, "troca") },
    { id: "agendamento-coleta", rotulo: "📅 Agendamento da coleta", nome: "agendamento da coleta",
        tipos: [TIPO_COLETA], abrir: (item) => abrirEmailColetaAgenda(item) },
    { id: "confirmacao-coleta", rotulo: "📸 Confirmação de coleta", nome: "confirmação de coleta",
        tipos: TIPOS_CONFIRMAM_COLETA, abrir: (item) => abrirConfirmacaoAgenda(item, "coleta") }
];


let itemMenuEmails = null;

// o ✉️ que abriu o menu (o menu acompanha ele quando a página rola)
let botaoMenuEmails = null;


function emailsDoAgendamento(item){

    return EMAILS_AGENDA.filter(email => email.tipos.includes(item.tipo));
}


function abrirMenuEmails(item, botao){

    const menu = $("menuEmails");

    // clicar de novo no mesmo ✉️ fecha
    if(menu.classList.contains("aberto") && itemMenuEmails?.id === item.id) return fecharMenuEmails();

    itemMenuEmails = item;

    botaoMenuEmails = botao;

    menu.replaceChildren(...emailsDoAgendamento(item).map(email => {

        const opcao = criar("button", "", email.rotulo);

        opcao.type = "button";

        opcao.setAttribute("role", "menuitem");

        opcao.dataset.email = email.id;

        opcao.addEventListener("click", () => {

            fecharMenuEmails();

            email.abrir(item);
        });

        return opcao;
    }));

    menu.classList.add("aberto");

    posicionarMenuEmails(botao);

    menu.querySelector("button")?.focus();
}


// embaixo do botão, alinhado pela direita; sem espaço embaixo, em cima (agenda-utils.js)
function posicionarMenuEmails(botao){

    posicionarJuntoAoBotao($("menuEmails"), botao);
}


function fecharMenuEmails(){

    $("menuEmails")?.classList.remove("aberto");

    itemMenuEmails = null;

    botaoMenuEmails = null;
}


// clique fora do menu (e fora de um ✉️) fecha
document.addEventListener("click", (evento) => {

    if(!itemMenuEmails) return;

    if(evento.target.closest("#menuEmails, .btn-email")) return;

    fecharMenuEmails();
});


// a lista rolou ou a janela mudou: o menu acompanha o botão; se o botão saiu
// da tela (ou a linha foi redesenhada), fecha
function acompanharMenuEmails(){

    if(!itemMenuEmails) return;

    const caixa = botaoMenuEmails?.getBoundingClientRect();

    if(!botaoMenuEmails?.isConnected || caixa.bottom < 0 || caixa.top > window.innerHeight){

        return fecharMenuEmails();
    }

    posicionarMenuEmails(botaoMenuEmails);
}


window.addEventListener("scroll", (evento) => {

    // o alvo pode ser a própria janela (não é um nó da página)
    const dentroDoMenu = evento.target instanceof Node && $("menuEmails")?.contains(evento.target);

    if(!dentroDoMenu) acompanharMenuEmails();

}, true);

window.addEventListener("resize", acompanharMenuEmails);
