// ======================================
// AGENDA - O JEITO DOS BOTÕES DA LINHA
// ======================================
// Arruma os botões de cada agendamento como o usuário escolheu no 🔘 Botões (JEITOS_BOTOES_LINHA,
// agenda-config.js): empilhados em duas fileiras (o padrão; até 4 ficam numa só), numa fileira só
// ou num botão só ☰, que abre uma telinha com eles e o nome de cada um. A telinha fecha ao usar um
// botão (menos o ✉️, que abre o menu dos emails ao lado), com Esc, clicando fora ou quando o ☰ sai
// da tela. Carregar antes de agenda-init.js.
//
// Aberta, a telinha vai para o fim da página (e volta para a linha ao fechar): dentro da linha, a
// transparência do agendamento concluído ou cancelado apagaria ela também.

// empilhados: em quantas fileiras, e até quantos botões ainda ficam numa só
const FILEIRAS_BOTOES_LINHA = 2;

const BOTOES_NUMA_FILEIRA = 4;


// a telinha aberta: { abrir: o ☰, botoes: a telinha, lugar: a célula de onde ela saiu }
let acoesLinhaAberta = null;


// o botão só entra se o usuário deixou ele ligado; o nome (o da telinha do
// ☰) vem do cadastro, se a linha não deu um próprio (a volta da oficina)
function porBotaoLinha(botoes, id, botao){

    if(!botaoLigado(id)) return;

    botao.dataset.nome ||= BOTOES_LINHA.find(cadastro => cadastro.id === id)?.nome || "";

    botoes.appendChild(botao);
}


// o que vai na célula: os botões, ou o ☰ e a telinha (fechada) com eles
function arrumarBotoesLinha(botoes){

    botoes.dataset.jeito = jeitoBotoesLinha;

    if(jeitoBotoesLinha === "empilhados"){

        const quantos = botoes.children.length;

        const colunas = Math.max(
            Math.ceil(quantos / FILEIRAS_BOTOES_LINHA),
            Math.min(quantos, BOTOES_NUMA_FILEIRA)
        );

        botoes.style.setProperty("--colunas-botoes", String(colunas));
    }

    if(jeitoBotoesLinha !== "menu") return [botoes];

    [...botoes.children].forEach(botao => {

        botao.appendChild(criar("span", "nome-botao-linha", botao.dataset.nome));
    });

    botoes.setAttribute("role", "menu");

    const abrir = criar("button", "btn-acoes-linha", "☰");

    abrir.type = "button";

    abrir.title = "Botões do agendamento";

    abrir.setAttribute("aria-haspopup", "menu");

    abrir.setAttribute("aria-expanded", "false");

    abrir.addEventListener("click", () => alternarAcoesLinha(abrir, botoes));

    // usou um botão: a telinha fecha (o ✉️ abre o menu dos emails ao lado dela)
    botoes.addEventListener("click", (evento) => {

        const botao = evento.target.closest("button");

        if(botao && !botao.classList.contains("btn-email")) fecharAcoesLinha();
    });

    return [abrir, botoes];
}


function alternarAcoesLinha(abrir, botoes){

    const mesma = acoesLinhaAberta?.abrir === abrir;

    fecharAcoesLinha();

    if(mesma) return;

    acoesLinhaAberta = { abrir, botoes, lugar: botoes.parentElement };

    document.body.appendChild(botoes);

    botoes.classList.add("aberto");

    abrir.setAttribute("aria-expanded", "true");

    posicionarJuntoAoBotao(botoes, abrir);

    botoes.querySelector("button:not([style*='hidden'])")?.focus();
}


function fecharAcoesLinha(){

    if(!acoesLinhaAberta) return;

    const { abrir, botoes, lugar } = acoesLinhaAberta;

    acoesLinhaAberta = null;

    // o foco estava nela (Esc, ou um botão que não abre janela): volta para o ☰
    const comFoco = botoes.contains(document.activeElement);

    botoes.classList.remove("aberto");

    abrir.setAttribute("aria-expanded", "false");

    // a linha foi redesenhada enquanto estava aberta: a telinha é de uma linha que não existe mais
    if(lugar?.isConnected) lugar.appendChild(botoes);
    else botoes.remove();

    if(comFoco && abrir.isConnected) abrir.focus();
}


// clique fora da telinha (e fora de um ☰) fecha; escolher um email também
document.addEventListener("click", (evento) => {

    if(!acoesLinhaAberta) return;

    if(acoesLinhaAberta.botoes.contains(evento.target)) return;

    if(evento.target.closest?.(".btn-acoes-linha")) return;

    fecharAcoesLinha();
});


// a lista rolou ou a janela mudou: a telinha acompanha o ☰; se ele saiu da
// tela (ou a linha foi redesenhada), fecha
function acompanharAcoesLinha(){

    if(!acoesLinhaAberta) return;

    const { abrir, botoes } = acoesLinhaAberta;

    const caixa = abrir.getBoundingClientRect();

    if(!abrir.isConnected || caixa.bottom < 0 || caixa.top > window.innerHeight){

        return fecharAcoesLinha();
    }

    posicionarJuntoAoBotao(botoes, abrir);
}


window.addEventListener("scroll", (evento) => {

    // o alvo pode ser a própria janela (não é um nó da página)
    const dentro = evento.target instanceof Node && acoesLinhaAberta?.botoes.contains(evento.target);

    if(!dentro) acompanharAcoesLinha();

}, true);

window.addEventListener("resize", () => acompanharAcoesLinha());
