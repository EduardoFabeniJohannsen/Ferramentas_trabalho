// ======================================
// ADMIN - ABAS
// ======================================
// O Admin mostra uma seção por vez, pelos botões do alto: 👥 Usuários (com o Online agora), 📱
// Aparelhos, 📊 Histórico de uso, 🏷️ Nomes dos clientes, 📇 Cadastro dos clientes, ⚠️ Erros, 💾
// Armazenamento e ⚙️ Configurações. A última aba aberta volta aberta (neste navegador); o endereço
// com a aba (admin.html#aparelhos, o toque no 🔔 aviso de aparelho novo) abre nela. O botão dos 📱 Aparelhos mostra
// quantos estão aguardando liberação, o dos ⚠️ Erros, quantos erros há na lista, e o do 💾
// Armazenamento, quantos medidores passaram do limiar da aba (LIMIAR_ABA_ARMAZENAMENTO). Abrir o 📇 Cadastro já carrega os clientes e
// abrir o 💾 Armazenamento desenha o gráfico (escondido, ele não tem largura).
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

    // o gráfico não desenha com a aba escondida (a largura é zero)
    if(aba === "armazenamento") redesenharGraficoArmazenamento();
}


// a aba que o endereço pede (admin.html#aparelhos: o toque no aviso de aparelho novo, sw-admin.js);
// "" = nenhuma (sem #, ou um # que não é aba)
function abaAdminDoEndereco(endereco){

    try{

        const aba = new URL(endereco, location.href).hash.slice(1);

        return secoesAbasAdmin().some(secao => secao.dataset.aba === aba) ? aba : "";

    }catch(erro){

        return "";
    }
}


// a aba do endereço, ou a guardada (ou a dos usuários). O # sai do endereço: recarregar volta à
// aba guardada
function abrirAbaAdminGuardada(){

    const pedida = abaAdminDoEndereco(location.href);

    if(pedida) history.replaceState(null, "", location.pathname + location.search);

    abrirAbaAdmin(pedida || lerLocal(CHAVE_ADMIN_ABA) || ABA_ADMIN_PADRAO);
}


// o número no botão da aba; 0 some
function contarAbaAdmin(id, quantos){

    const conta = $(id);

    if(!conta) return;

    conta.innerText = quantos ? String(quantos) : "";

    conta.hidden = !quantos;
}
