// ======================================
// MINHAS ENTREGAS - PASSAR O SERVIÇO
// ======================================
// O chefe recebe os serviços no nome dele e escolhe quais passa para os outros motoristas da
// transportadora; o serviço que a W Rental agendou só com a transportadora fica no 📥 Sem motorista,
// para alguém pegar. Nos serviços dele de hoje em diante (📋 Hoje e 📅 Próximos), o 🔁 Passar para
// outro motorista, no ⋯ do serviço aberto (motorista-servico.js), abre os botões com os colegas (os
// motoristas da mesma transportadora), embaixo do Passo a passo. O 📥 Sem
// motorista (só aparece com algum, e diz quantos) lista os da transportadora por dia, cada um com o ✋
// Pegar para mim e o 🔁 Passar para. Pergunta antes, passa pelo passar-servico.js (o banco confere) e
// recarrega a lista; o colega recebe o 🔔 aviso.
//
// Os colegas e os sem motorista vêm da entregas_motorista (colegas e sem_motorista): antes do SQL de
// passar o serviço, nada disso aparece. O cartão do sem motorista é mais curto (sem contato, observação
// nem fotos: o serviço ainda não é dele).


// os outros motoristas da transportadora (ele não entra)
function colegasMotorista(){

    const eu = dadosMotorista?.motorista?.id;

    return (Array.isArray(dadosMotorista?.colegas) ? dadosMotorista.colegas : []).filter(colega => colega.id !== eu);
}


function semMotoristaDaTransportadora(){

    return Array.isArray(dadosMotorista?.sem_motorista) ? dadosMotorista.sem_motorista : [];
}


// o botão do 📥 Sem motorista: escondido sem nenhum (e a lista volta ao 📋 Hoje)
function atualizarBotaoSemMotorista(){

    const quantos = semMotoristaDaTransportadora().length;

    const botao = $("vistaSemMotorista");

    botao.hidden = !quantos;

    botao.innerText = `📥 ${quantos === 1 ? "1 serviço" : `${quantos} serviços`} sem motorista`;

    if(!quantos && vistaMotorista === "sem-motorista") vistaMotorista = "hoje";
}


function botaoPassarMotorista(texto, classe, aoTocar){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    botao.addEventListener("click", aoTocar);

    return botao;
}


// os botões dos colegas dentro do cartão (no serviço aberto, embaixo do Passo a passo; tocar de novo
// no 🔁 fecha)
function alternarColegasMotorista(entrega, cartao){

    const aberta = cartao.querySelector(".escolha-colega");

    if(aberta){

        aberta.remove();

        return;
    }

    const caixa = criar("div", "escolha-colega");

    caixa.appendChild(criar("p", "titulo-escolha-colega", "Passar para:"));

    colegasMotorista().forEach(colega =>
        caixa.appendChild(botaoPassarMotorista(`👷 ${colega.nome}`, "btn-colega", () => passarEntregaMotorista(entrega, colega)))
    );

    caixa.appendChild(botaoPassarMotorista("Cancelar", "btn-cancelar-colega", () => caixa.remove()));

    cartao.appendChild(caixa);
}


// para o colega ou, com ele mesmo, pegar o sem motorista
async function passarEntregaMotorista(entrega, colega){

    const pegar = colega.id === dadosMotorista?.motorista?.id;

    const pergunta = pegar
        ? "Pegar este serviço para você?"
        : `Passar este serviço para ${colega.nome}?${semMotoristaDaTransportadora().includes(entrega) ? "" : " Ele sai da sua lista."}`;

    if(!confirm(pergunta)) return;

    if(!(await passarServicoMotorista(entrega.id, colega.id))) return;

    mostrarToast(pegar ? "Pronto: o serviço é seu" : `Serviço passado para ${colega.nome}`);

    // o serviço aberto que ele passou sai da lista dele: volta para ela
    if(servicoAbertoMotorista === Number(entrega.id)) fecharServicoMotorista();

    await carregarEntregasMotorista();
}


// o do sem motorista: ✋ Pegar para mim e 🔁 Passar para; null = nenhum (sem colegas nem SQL)
function botoesPassarMotorista(entrega, cartao){

    const botoes = criar("div", "botoes-passar-motorista");

    if(dadosMotorista?.motorista){

        botoes.appendChild(botaoPassarMotorista("✋ Pegar para mim", "btn-pegar-motorista", () => passarEntregaMotorista(entrega, dadosMotorista.motorista)));
    }

    if(colegasMotorista().length){

        botoes.appendChild(botaoPassarMotorista("🔁 Passar para", "btn-passar-motorista", () => alternarColegasMotorista(entrega, cartao)));
    }

    return botoes.children.length ? botoes : null;
}


// o serviço ainda sem motorista: o que é, quando e onde, e os botões
function cartaoSemMotorista(servico, hoje){

    const cartao = criar("article", "entrega-motorista servico-sem-motorista");

    cartao.dataset.id = servico.id;

    const topo = criar("div", "topo-entrega-motorista");

    topo.appendChild(criar("span", "horario-motorista", horarioMotorista(servico.horario)));

    topo.appendChild(criar("span", "tipo-motorista", rotuloTipo(servico.tipo)));

    cartao.appendChild(topo);

    if(servico.plataforma) cartao.appendChild(linhaMotorista("🚜 Equipamento", servico.plataforma, "linha-equipamento"));

    const carregamento = textoCarregamentoMotorista(servico);

    if(carregamento) cartao.appendChild(linhaMotorista("📦 Carrega na W Rental", carregamento, "linha-carregamento"));

    if(servico.cliente) cartao.appendChild(linhaMotorista("🏢 Cliente", servico.cliente));

    const locais = locaisDoCartaoMotorista(servico);

    const blocoLocais = criar("div", `locais-motorista${locais.length === 1 ? " um-local" : ""}`);

    locais.forEach(([rotulo, local]) => blocoLocais.appendChild(blocoLocalMotorista(rotulo, local)));

    cartao.appendChild(blocoLocais);

    const botoes = botoesPassarMotorista(servico, cartao);

    if(botoes) cartao.appendChild(botoes);

    return cartao;
}


// o 📥 Sem motorista: por dia, o mais perto primeiro (o "entregas" da lista é ignorado: são os da
// transportadora, não os dele)
function listaSemMotoristaMotorista(entregas, hoje){

    return listaPorDiaMotorista(semMotoristaDaTransportadora(), hoje, {
        vazio: "Nenhum serviço sem motorista.",
        desenharCartao: cartaoSemMotorista
    });
}
