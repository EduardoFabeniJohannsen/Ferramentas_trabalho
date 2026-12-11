// ======================================
// AGENDA - RASCUNHO DO FORMULÁRIO
// ======================================
// Guarda no navegador o que foi digitado e não salvo.

// ======================================
// RASCUNHO DO FORMULÁRIO
// ======================================
// O que foi digitado e não foi salvo fica guardado neste navegador
// (um rascunho pro "novo" e um por agendamento em edição). Ao clicar
// fora, apertar Esc ou fechar sem querer, nada se perde: ao abrir de
// novo, o formulário volta de onde parou.

function chaveRascunho(){

    return idEmEdicao ? `edit:${idEmEdicao}` : "novo";
}


function lerRascunhos(){

    const dados = lerLocalJSON(CHAVE_AGENDA_RASCUNHOS, {});

    return (dados && typeof dados === "object") ? dados : {};
}


function gravarRascunhos(dados){

    gravarLocalJSON(CHAVE_AGENDA_RASCUNHOS, dados);
}


function removerRascunho(chave){

    const todos = lerRascunhos();

    if(!(chave in todos)) return;

    delete todos[chave];

    gravarRascunhos(todos);
}


function salvarRascunho(){

    const campos = {};

    // caixa de marcar (o Contrato BID) fica true/false (agenda-form-campos.js)
    CAMPOS_AGENDA.forEach(([campo, idCampo]) => {

        campos[campo] = valorCampoAgenda(idCampo);
    });

    const todos = lerRascunhos();

    // faturamento (pagamento e pedido de compra) vem de agenda-pagamento.js
    todos[chaveRascunho()] = {
        campos: campos,
        faturamento: faturamentoParaRascunho(),
        salvoEm: Date.now()
    };

    gravarRascunhos(todos);
}


// chamado a cada digitação: guarda o rascunho (sem travar a digitação)
function agendarRascunho(){

    if(!$("modalAgenda").classList.contains("aberto")) return;

    formularioAlterado = true;

    clearTimeout(timerRascunho);

    timerRascunho = setTimeout(salvarRascunho, 400);
}


// botões do topo do formulário: novo = descartar rascunho;
// editando = descartar alterações + excluir o agendamento (+ 📜 Histórico)
function atualizarBotoesModal(editando, temRascunho){

    $("btnDescartarAgenda").innerText =
        editando ? "↩ Descartar alterações" : "🗑️ Descartar rascunho";

    $("btnExcluirAgenda").style.display =
        editando ? "" : "none";

    // 📜 Histórico (só admin: o so-admin mostra): só de quem já existe
    $("btnHistoricoAgenda").hidden = !editando;

    $("avisoRascunho").innerText =
        editando
            ? "📝 Alterações não salvas restauradas"
            : "📝 Rascunho restaurado";

    $("avisoRascunho").style.display =
        temRascunho ? "" : "none";
}
