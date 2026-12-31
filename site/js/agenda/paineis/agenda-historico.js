// ======================================
// AGENDA - HISTÓRICO (botão 📜 Histórico, só admin)
// ======================================
// Quem criou, editou, mandou para a lixeira, restaurou e apagou de vez cada agendamento, com o que mudou ("Status: Confirmado → Concluído"), e em qual aparelho do login (o nome do 📱 Aparelhos com o código, para quando mais de uma pessoa usa o mesmo login; desde 31/12/2026). Quem grava é o próprio banco (gatilho na tabela agendamentos -> agendamentos_log): pega qualquer mudança, da tela, da fila sem internet ou da lixeira, e o site não consegue apagar nem mudar o histórico. Só o admin lê (RLS). Lista por dia, a mais nova primeiro, de 100 em 100, com filtros de ação, quem, período e busca (cliente, máquina ou nº do agendamento). No formulário do agendamento, o 📜 mostra só o histórico dele. Antes do SQL, avisa que falta criar no banco. A busca no banco fica em agenda-historico-dados.js. Carregar depois dele e de agenda-lixeira.js.

// ---------- desenhar ----------

function mostrarAvisoHistorico(texto){

    const lista = $("listaHistorico");

    lista.innerHTML = "";

    lista.appendChild(criar("p", "agenda-vazia", texto));

    $("resumoHistorico").textContent = "";
}


function atualizarRodapeHistorico(){

    $("btnMaisHistorico").hidden = !historico.temMais;

    const total = historico.registros.length;

    $("resumoHistorico").textContent =
        total ? `${total}${historico.temMais ? "+" : ""} registro${total === 1 ? "" : "s"}` : "";
}


function desenharHistorico(){

    const lista = $("listaHistorico");

    lista.innerHTML = "";

    atualizarRodapeHistorico();

    // sem a lista de logins (falhou): ao menos quem aparece no histórico
    if(!historico.quemCarregado) preencherQuemHistorico([]);

    if(!historico.registros.length){

        lista.appendChild(criar("p", "agenda-vazia", "Nada no histórico com esses filtros."));

        return;
    }

    const hoje = dataISO(0);

    const dias = new Map();

    historico.registros.forEach(registro => {

        const dia = diaDoHistorico(registro);

        if(!dias.has(dia)) dias.set(dia, []);

        dias.get(dia).push(registro);
    });

    dias.forEach((registros, dia) => {

        const bloco = criar("section", "historico-dia");

        bloco.appendChild(criar("h4", "historico-dia-titulo", dia ? tituloDiaHistorico(dia, hoje) : "Sem data"));

        registros.forEach(registro => bloco.appendChild(itemHistorico(registro)));

        lista.appendChild(bloco);
    });
}


function itemHistorico(registro){

    const item = criar("article", `historico-item historico-${registro.acao || "editou"}`);

    const topo = criar("div", "historico-topo");

    topo.append(
        criar("span", "historico-hora", horaHistorico(registro)),
        criar("strong", "historico-acao", ACOES_HISTORICO[registro.acao] || registro.acao || ""),
        criar("span", "historico-quem", quemHistorico(registro))
    );

    const agendamento = criar("div", "historico-agendamento");

    agendamento.appendChild(criar("span", "", resumoAgendamentoHistorico(registro)));

    agendamento.appendChild(botoesAgendamentoHistorico(registro));

    item.append(topo, agendamento);

    if(registro.acao === "criou" || registro.acao === "apagou"){

        item.appendChild(detalhesCamposHistorico(registro.acao === "criou" ? registro.depois : registro.antes));

    }else{

        item.appendChild(listaMudancasHistorico(registro));
    }

    return item;
}


// "Abrir" (se está na agenda) e "Só este" (o histórico só dele)
function botoesAgendamentoHistorico(registro){

    const botoes = criar("span", "historico-botoes");

    const id = registro.agendamento_id;

    if(!id) return botoes;

    const naAgenda = agendamentos.find(ag => String(ag.id) === String(id));

    if(naAgenda){

        const abrir = criar("button", "btn-secundario", "Abrir");

        abrir.type = "button";

        abrir.title = "Abrir o agendamento";

        abrir.addEventListener("click", () => {

            fecharHistorico();

            abrirModalAgenda(naAgenda.id);
        });

        botoes.appendChild(abrir);
    }

    if(String(historico.agendamentoId) !== String(id)){

        const soEste = criar("button", "btn-secundario", "📜 Só este");

        soEste.type = "button";

        soEste.title = "Mostrar só o histórico deste agendamento";

        soEste.addEventListener("click", () => abrirHistorico(id));

        botoes.appendChild(soEste);
    }

    return botoes;
}


function listaMudancasHistorico(registro){

    const mudancas = mudancasHistorico(registro);

    const lista = criar("ul", "historico-mudancas");

    if(!mudancas.length){

        lista.appendChild(criar("li", "historico-sem-mudanca", "Sem mudança visível (só campos internos)."));

        return lista;
    }

    mudancas.forEach(({ campo, de, para }) => {

        const linha = criar("li", "");

        linha.append(
            criar("span", "historico-campo", campo + ": "),
            criar("span", "historico-de", de),
            document.createTextNode(" → "),
            criar("span", "historico-para", para)
        );

        lista.appendChild(linha);
    });

    return lista;
}


// criou / apagou: os campos principais à vista, o resto em "Ver todos os campos"
function detalhesCamposHistorico(linha){

    const campos = camposHistorico(linha);

    const caixa = criar("details", "historico-campos");

    caixa.appendChild(criar("summary", "", `Ver os ${campos.length} campos preenchidos`));

    const lista = criar("ul", "historico-mudancas");

    campos.forEach(({ campo, valor }) => {

        const item = criar("li", "");

        item.append(criar("span", "historico-campo", campo + ": "), document.createTextNode(valor));

        lista.appendChild(item);
    });

    caixa.appendChild(lista);

    return caixa;
}


// ---------- abrir, filtrar e fechar ----------

// id = só o histórico desse agendamento
function abrirHistorico(id){

    const antes = historico.agendamentoId;

    historico.agendamentoId = id ? String(id) : "";

    // só um agendamento: o histórico inteiro dele, de qualquer época
    if(historico.agendamentoId){

        if(!antes) historico.periodoAntes = $("historicoPeriodo").value;

        $("historicoPeriodo").value = "0";

        $("historicoBusca").value = "";

    }else if(antes && historico.periodoAntes){

        $("historicoPeriodo").value = historico.periodoAntes;
    }

    $("historicoSoUm").hidden = !historico.agendamentoId;

    $("historicoSoUmTexto").textContent = historico.agendamentoId ? `Só o agendamento #${historico.agendamentoId}` : "";

    $("modalHistorico").classList.add("aberto");

    carregarQuemHistorico();

    // os nomes do 📱 Aparelhos (agenda-historico-dados.js): chegam depois e redesenham
    carregarAparelhosHistorico();

    return carregarHistorico();
}


// o 📜 do formulário: o histórico do agendamento aberto
function abrirHistoricoDoAgendamentoAberto(){

    if(!idEmEdicao) return;

    return abrirHistorico(filaOffline.ids[idEmEdicao] ?? idEmEdicao);
}


// o × do "Só o agendamento #123": volta para o histórico de todos
function verHistoricoTodos(){

    return abrirHistorico("");
}


function filtrarHistorico(){

    return carregarHistorico();
}


// a busca espera parar de digitar
function buscarHistorico(){

    clearTimeout(timerBuscaHistorico);

    timerBuscaHistorico = setTimeout(carregarHistorico, 400);
}


function carregarMaisHistorico(){

    return carregarHistorico(true);
}


function historicoAberto(){

    return $("modalHistorico").classList.contains("aberto");
}


function fecharHistorico(){

    $("modalHistorico").classList.remove("aberto");

    clearTimeout(timerBuscaHistorico);
}
