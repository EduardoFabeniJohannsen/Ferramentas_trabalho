// ======================================
// AGENDA - O ✉️ DA LINHA: O MENU DOS EMAILS
// ======================================
// Um botão só para os emails do agendamento: ao clicar, mostra os que valem para o tipo e abre a
// janela do escolhido. Entrega: renovação e confirmação de entrega. Entrega/coleta: as duas da
// entrega e a confirmação da coleta. Troca técnica: confirmação de entrega e de coleta. Troca de
// contrato: as duas da entrega (do cliente novo) e a confirmação da coleta (do cliente de antes).
// Coleta: agendamento e confirmação da coleta. Fecha com Esc, clique fora, rolando a página ou
// mudando o tamanho da janela.


// cada email: os tipos em que vale e a janela que abre (agenda-renovacao.js,
// agenda-email-confirmacao.js e agenda-email-coleta.js)
const EMAILS_AGENDA = [
    { id: "renovacao", rotulo: "🔁 Renovação da locação", nome: "renovação",
        tipos: TIPOS_CONTRATO_NOVO, abrir: (item) => abrirRenovacaoAgenda(item) },
    { id: "confirmacao-entrega", rotulo: "📦 Confirmação de entrega", nome: "confirmação de entrega",
        tipos: TIPOS_CONFIRMAM_ENTREGA, abrir: (item) => abrirConfirmacaoAgenda(item, "entrega") },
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


// embaixo do botão, alinhado pela direita; sem espaço embaixo, em cima
function posicionarMenuEmails(botao){

    const menu = $("menuEmails");

    const caixa = botao.getBoundingClientRect();

    const margem = 8;

    const largura = menu.offsetWidth;

    const altura = menu.offsetHeight;

    const esquerda = Math.min(
        Math.max(margem, caixa.right - largura),
        window.innerWidth - largura - margem
    );

    const embaixo = caixa.bottom + 4 + altura <= window.innerHeight - margem;

    menu.style.left = `${Math.max(margem, esquerda)}px`;

    menu.style.top = `${embaixo ? caixa.bottom + 4 : Math.max(margem, caixa.top - 4 - altura)}px`;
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
