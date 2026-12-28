// ======================================
// AGENDA - LOCAIS DO CLIENTE
// ======================================
// Os locais do cliente (entrega, troca e troca de contrato = local de entrega, com os botões logo
// acima dele na troca de contrato; coleta = local de retirada; transferência entre obras = os dois,
// cada um com o seu contato): os do 📇 cadastro primeiro, depois os que ele já usou, um por
// endereço, o mais recente primeiro (clientes-cadastro.js); botões com o nome do local e a cidade e
// a lista do campo de endereço. Na transferência há uma fileira de
// botões para cada lado (coleta em cima, entrega embaixo). Escolher um local troca endereço, nome,
// link e o contato daquele lado. Quem escolhe o cliente e preenche sozinho é o agenda-clientes.js.
// Carregar depois dele e antes de agenda-init.js.

const MAX_LOCAIS_CLIENTE = configuracao("MAX_LOCAIS_CLIENTE");


// os do cadastro (na ordem dele) e depois os do histórico, um por endereço, o
// mais recente primeiro (com o nome, link e contato da última vez que foi
// usado). Os lados de cada agendamento saem de locaisDoItem (clientes-cadastro.js)
function locaisDoCliente(cliente){

    return locaisComCadastro(cliente.itens, cliente.cadastro).slice(0, MAX_LOCAIS_CLIENTE);
}


// onde fica o local do cliente no formulário, pelo tipo escolhido: os campos
// e a fileira de botões de cada lado. Transferência entre obras: dois lados
// (coleta, com os botões de cima, e entrega, com os de baixo). Troca de
// contrato: só a entrega (o cliente é o novo), com os botões de baixo
function ladosLocalCliente(){

    const tipo = $("agTipo").value;

    const retirada = { nome: "agOrigemNome", endereco: "agOrigemEndereco", link: "agLinkOrigem" };

    const entrega = { nome: "agDestinoNome", endereco: "agDestinoEndereco", link: "agLinkDestino" };

    const botoesCima = { bloco: "blocoLocaisCliente", titulo: "tituloLocaisCliente", chips: "chipsLocaisCliente" };

    const botoesEntrega = { bloco: "blocoLocaisEntrega", titulo: "tituloLocaisEntrega", chips: "chipsLocaisEntrega" };

    if(ladoDoPatio(tipo) === "destino") return [{ ...botoesCima, ...retirada, contato: "agContato" }];

    if(ladoDoPatio(tipo) === "origem"){

        return [{ ...botoesCima, ...entrega, contato: "agContato" }];
    }

    if(tipo === TIPO_TROCA_CONTRATO) return [{ ...botoesEntrega, ...entrega, contato: "agContato", escolha: "o de entrega" }];

    if(tipo === TIPO_TRANSFERENCIA_OBRAS){

        return [
            { ...botoesCima, ...retirada, contato: "agContatoOrigem", escolha: "o de coleta" },
            { ...botoesEntrega, ...entrega, contato: "agContato", escolha: "o de entrega" }
        ];
    }

    return [];
}


// "Obra Centro · Brusque/SC" (o que tiver dos dois; sem nenhum, o endereço)
function rotuloLocal(local){

    return [local.nome, cidadeDoEndereco(local.endereco)].filter(Boolean).join(" · ") ||
        local.endereco;
}


// botões com os locais do cliente, uma fileira por lado (e a lista do campo de
// endereço)
function desenharLocaisCliente(){

    // o frete sugerido pelo local também muda com o cliente e o tipo (agenda-frete-local.js)
    atualizarSugestaoFrete();

    const cliente = clienteDoFormulario();

    const lados = ladosLocalCliente();

    const locais = cliente && lados.length ? locaisDoCliente(cliente) : [];

    ["agOrigemEndereco", "agDestinoEndereco"].forEach(id => $(id).removeAttribute("list"));

    preencherOpcoes(
        "listaLocaisCliente",
        locais.map(local => [local.endereco, rotuloLocal(local)])
    );

    ["blocoLocaisCliente", "blocoLocaisEntrega"].forEach(id => { $(id).style.display = "none"; });

    ["chipsLocaisCliente", "chipsLocaisEntrega"].forEach(id => { $(id).innerHTML = ""; });

    if(!locais.length) return;

    lados.forEach(lado => {

        $(lado.endereco).setAttribute("list", "listaLocaisCliente");

        $(lado.bloco).style.display = "";

        // com cadastro, os locais são dele (não só os que já usou)
        $(lado.titulo).innerText =
            locais.length > 1
                ? `📍 ${cliente.nome} ${cliente.cadastro ? "tem" : "já usou"} ${locais.length} locais: escolha ${lado.escolha || "um"}`
                : cliente.cadastro ? `📍 Local de ${cliente.nome}` : `📍 Local já usado por ${cliente.nome}`;

        locais.forEach(local => {

            const botao = criar("button", "chip chip-local");

            botao.type = "button";

            botao.title = local.endereco;

            botao.dataset.endereco = chaveCliente(local.endereco);

            botao.append(
                criar("strong", "", local.nome || "(sem nome do local)"),
                criar("small", "", cidadeDoEndereco(local.endereco) || local.endereco)
            );

            botao.addEventListener("click", () => usarLocalCliente(local, lado));

            $(lado.chips).appendChild(botao);
        });
    });

    marcarLocalAtivo();
}


// destaca, em cada fileira, o botão do endereço que está no formulário
function marcarLocalAtivo(){

    ladosLocalCliente().forEach(lado => {

        const atual = chaveCliente($(lado.endereco).value);

        $(lado.chips).querySelectorAll(".chip-local").forEach(botao => {

            botao.classList.toggle("ativo", !!atual && botao.dataset.endereco === atual);
        });
    });
}


// escolheu um local para um lado: endereço, nome, link e o contato daquele
// lado passam a ser os dele, mesmo que já tivesse outro
function usarLocalCliente(local, lado){

    if(!lado) return;

    [
        [lado.endereco, local.endereco],
        [lado.nome, local.nome],
        [lado.link, local.link],
        [lado.contato, local.contato]
    ].forEach(([id, valor]) => {

        $(id).value = valor || "";

        preenchidosAuto[id] = $(id).value;
    });

    marcarLocalAtivo();

    atualizarRetirada();

    atualizarSugestaoFrete();

    agendarRascunho();
}


// escolheu um endereço na lista do campo (vale para o lado daquele campo)
function aplicarLocalDaLista(evento){

    const lado = ladosLocalCliente().find(item => item.endereco === evento.target.id);

    const cliente = clienteDoFormulario();

    if(!lado || !cliente) return;

    const local =
        locaisDoCliente(cliente)
            .find(item => chaveCliente(item.endereco) === chaveCliente(evento.target.value));

    if(local) usarLocalCliente(local, lado);
}
