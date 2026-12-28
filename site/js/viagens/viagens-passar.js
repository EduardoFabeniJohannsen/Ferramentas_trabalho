// ======================================
// VIAGENS DA TRANSPORTADORA - PASSAR O SERVIÇO
// ======================================
// O 👷 Motorista de cada viagem de hoje em diante (sem as canceladas e as concluídas) vira uma lista
// com os motoristas da transportadora e o "(sem motorista)": a W Rental pode pôr só a transportadora,
// ou o chefe, e a transportadora escolhe quem vai. Escolher pergunta antes e passa o serviço
// (passar-servico.js); o motorista novo recebe o 🔔 aviso e a lista recarrega. As outras viagens
// mostram só o nome (ou "ainda sem motorista").
//
// Motorista que não está no cadastro dela (a agenda escreveu outro nome) aparece na lista, sem dar
// para escolher de novo.


function opcaoMotoristaViagem(texto, valor){

    const opcao = criar("option", "", texto);

    opcao.value = valor;

    return opcao;
}


function linhaMotoristaViagem(viagem, hoje){

    const nome = motoristaDaViagem(viagem);

    const motoristas = dadosViagens?.motoristas || [];

    if(!podePassarServico(viagem, hoje) || !motoristas.length){

        return nome
            ? linhaViagem("👷 Motorista", nome)
            : linhaViagem("👷 Motorista", "ainda sem motorista", "sem-motorista-viagem");
    }

    const linha = criar("label", `linha-viagem linha-passar-viagem${nome ? "" : " sem-motorista-viagem"}`);

    linha.appendChild(criar("span", "rotulo-viagem", "👷 Motorista: "));

    const lista = criar("select", "select-motorista-viagem");

    lista.setAttribute("aria-label", "Motorista da viagem");

    lista.appendChild(opcaoMotoristaViagem("(sem motorista)", ""));

    motoristas.forEach(motorista => lista.appendChild(opcaoMotoristaViagem(motorista.nome, String(motorista.id))));

    const atual = motoristas.find(motorista => String(motorista.nome || "").trim() === nome);

    if(nome && !atual){

        const fora = opcaoMotoristaViagem(nome, "fora");

        fora.disabled = true;

        lista.appendChild(fora);
    }

    lista.value = atual ? String(atual.id) : nome ? "fora" : "";

    const antes = lista.value;

    lista.addEventListener("change", () => trocarMotoristaViagem(viagem, lista, antes));

    linha.appendChild(lista);

    return linha;
}


async function trocarMotoristaViagem(viagem, lista, antes){

    const escolhido = lista.value;

    const nome = escolhido ? lista.selectedOptions[0].textContent : "";

    if(!confirm(nome ? `Passar este serviço para ${nome}?` : "Deixar este serviço sem motorista?")){

        lista.value = antes;

        return;
    }

    lista.disabled = true;

    if(!(await passarServicoMotorista(viagem.id, escolhido ? Number(escolhido) : null))){

        lista.value = antes;

        lista.disabled = false;

        return;
    }

    mostrarToast(nome ? `Serviço passado para ${nome}` : "O serviço ficou sem motorista");

    await carregarViagens();
}
