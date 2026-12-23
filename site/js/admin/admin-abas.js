// ======================================
// ADMIN - ABAS
// ======================================
// O Admin mostra uma seção por vez, pelos botões do alto: 👥 Usuários (com o Online agora), 📱
// Aparelhos, 📊 Histórico de uso, 🏷️ Nomes dos clientes, 📇 Cadastro dos clientes e ⚠️ Erros. A
// última aba aberta volta aberta (neste navegador). O botão dos 📱 Aparelhos mostra quantos estão
// aguardando liberação e o dos ⚠️ Erros, quantos erros há na lista. Abrir o 📇 Cadastro já carrega
// os clientes.
//
// Cada seção do admin.html tem `data-aba` com o nome da aba, o mesmo do `data-arg` do botão dela.
// Os dados de todas carregam ao abrir a página, como antes; esconder só tira da frente.

const CHAVE_ADMIN_ABA = "adminAba";

const ABA_ADMIN_PADRAO = "usuarios";


const secoesAbasAdmin = () => [...document.querySelectorAll(".card-admin [data-aba]")];


function abrirAbaAdmin(aba){

    if(!secoesAbasAdmin().some(secao => secao.dataset.aba === aba)) aba = ABA_ADMIN_PADRAO;

    secoesAbasAdmin().forEach(secao => {

        secao.hidden = secao.dataset.aba !== aba;
    });

    document.querySelectorAll("#abasAdmin [data-arg]").forEach(botao => {

        const ativa = botao.dataset.arg === aba;

        botao.classList.toggle("ativo", ativa);

        botao.setAttribute("aria-pressed", String(ativa));
    });

    gravarLocal(CHAVE_ADMIN_ABA, aba);

    // o 📇 Cadastro só lia ao clicar no 🔍; abrir a aba já é pedir para ver
    if(aba === "cadastro" && agendaCadastroAdmin === null) carregarCadastroAdmin();
}


// a aba guardada (ou a dos usuários)
function abrirAbaAdminGuardada(){

    abrirAbaAdmin(lerLocal(CHAVE_ADMIN_ABA) || ABA_ADMIN_PADRAO);
}


// o número no botão da aba; 0 some
function contarAbaAdmin(id, quantos){

    const conta = $(id);

    if(!conta) return;

    conta.innerText = quantos ? String(quantos) : "";

    conta.hidden = !quantos;
}
