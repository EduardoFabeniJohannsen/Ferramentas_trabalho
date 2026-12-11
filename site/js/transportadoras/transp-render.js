// ======================================
// TRANSPORTADORAS - DESENHO DA LISTA
// ======================================
// Seleção da transportadora (inclui "Todas as transportadoras": lista tudo com o nome da
// transportadora no cartão; cadastrar novo e excluir transportadora ficam desativados), abas,
// cartões de veículos (com 👤 quem dirige) e motoristas (com 🚚 o veículo dele) (admin:
// editar/excluir; só leitura: 👁 ver) e recarga.

function criarBotao(texto, titulo, classe, aoClicar){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    if(titulo) botao.title = titulo;

    botao.addEventListener("click", aoClicar);

    return botao;
}


// 2.6 -> "2,6" / 30000 -> "30.000"
function numeroBR(valor){

    if(valor === null || valor === undefined || valor === "") return "";

    return Number(valor).toLocaleString(
        "pt-BR",
        { maximumFractionDigits: 2 }
    );
}


function placasDoVeiculo(veiculo){

    return veiculo.placa2
        ? `${veiculo.placa} + ${veiculo.placa2}`
        : veiculo.placa;
}


// em "Todas": de qual transportadora é o item
function adicionarNomeTransp(titulo, item){

    if(!emTodasTransp()) return;

    titulo.appendChild(
        criar("span", "tag-transp empresa", item.transportadora)
    );
}


function desenharSelectTransportadora(){

    const select = $("selectTransportadora");

    select.innerHTML = "";

    if(!transpLista.length){

        const vazio =
            criar("option", "", "Nenhuma transportadora cadastrada");

        vazio.value = "";

        select.appendChild(vazio);

        return;
    }

    const todas = criar("option", "", "Todas as transportadoras");

    todas.value = TRANSP_TODAS;

    select.appendChild(todas);

    transpLista.forEach(nome => {

        const opcao = criar("option", "", nome);

        opcao.value = nome;

        select.appendChild(opcao);
    });

    select.value = transpAtual;
}


function definirAbaTransp(aba){

    abaTransp =
        aba === "motoristas"
            ? "motoristas"
            : "veiculos";

    desenharListaTransp();
}


function abrirNovoItemTransp(){

    if(!transpAtual || emTodasTransp() || transpSoLeitura) return;

    if(abaTransp === "veiculos"){

        abrirModalVeiculo(null);

    }else{

        abrirModalMotorista(null);
    }
}


function desenharListaTransp(){

    const emVeiculos = abaTransp === "veiculos";

    $("abaVeiculos").classList.toggle("ativo", emVeiculos);

    $("abaMotoristas").classList.toggle("ativo", !emVeiculos);

    $("btnNovoItem").innerText =
        emVeiculos ? "+ Novo veículo" : "+ Novo motorista";

    // cadastrar e excluir pedem uma transportadora (não vale em "Todas")
    const semUma = !transpAtual || emTodasTransp();

    $("btnNovoItem").disabled = semUma;

    $("btnNovoItem").title =
        emTodasTransp() ? "Escolha uma transportadora para cadastrar" : "";

    $("btnExcluirTransportadora").disabled = semUma;

    const lista = $("listaTransp");

    lista.innerHTML = "";

    const itens =
        emVeiculos ? veiculosTransp : motoristasTransp;

    $("contagemTransp").innerText =
        (transpAtual && !carregandoTransp)
            ? `${itens.length} ${emVeiculos ? "veículo(s)" : "motorista(s)"}`
            : "";

    if(!itens.length){

        lista.appendChild(
            criar(
                "div",
                "vazio-transp",
                carregandoTransp
                    ? "Carregando..."
                    : (
                        erroTransp ||
                        (
                            transpAtual
                                ? `Nenhum ${emVeiculos ? "veículo" : "motorista"} cadastrado`
                                : (
                                    transpSoLeitura
                                        ? "Nenhuma transportadora cadastrada"
                                        : "Cadastre uma transportadora em \"+ Nova transportadora\""
                                )
                        )
                    )
            )
        );

        return;
    }

    itens.forEach(item => {

        lista.appendChild(
            emVeiculos
                ? criarItemVeiculo(item)
                : criarItemMotorista(item)
        );
    });
}


function textoQuantidadeDocs(dono){

    const quantidade = docsDoDono(dono).length;

    return quantidade
        ? `📎 ${quantidade} documento(s)`
        : "📎 Sem documentos";
}


function criarItemVeiculo(veiculo){

    const item = criar("div", "item-transp");

    const info = criar("div", "item-transp-info");

    const titulo =
        criar("div", "item-transp-titulo", placasDoVeiculo(veiculo));

    titulo.appendChild(
        criar(
            "span",
            "tag-transp" + (veiculo.tipo === "Carreta" ? " carreta" : ""),
            veiculo.tipo
        )
    );

    adicionarNomeTransp(titulo, veiculo);

    info.appendChild(titulo);

    const medidas =
        MEDIDAS_VEICULO
            .filter(medida =>
                veiculo[medida.campo] !== null &&
                veiculo[medida.campo] !== undefined
            )
            .map(medida =>
                `${medida.rotulo}: ${numeroBR(veiculo[medida.campo])}`
            );

    info.appendChild(
        criar(
            "div",
            "item-transp-detalhe",
            medidas.length
                ? medidas.join(" · ")
                : "Sem medidas cadastradas"
        )
    );

    // quem dirige este veículo (o campo Veículo do motorista)
    const motoristas =
        motoristasTransp
            .filter(motorista => motorista.veiculo_id === veiculo.id)
            .map(motorista => motorista.nome);

    if(motoristas.length){

        info.appendChild(criar("div", "item-transp-detalhe", `👤 ${motoristas.join(", ")}`));
    }

    info.appendChild(
        criar(
            "div",
            "item-transp-docs",
            textoQuantidadeDocs({ tipo: "veiculo", id: veiculo.id })
        )
    );

    item.appendChild(info);

    item.appendChild(
        criarAcoesItemTransp(
            () => abrirModalVeiculo(veiculo.id),
            () => excluirVeiculoTransp(veiculo.id)
        )
    );

    return item;
}


// admin: editar e excluir; quem só vê: abrir (dados e PDFs)
function criarAcoesItemTransp(abrir, excluir){

    const acoes = criar("div", "item-transp-acoes");

    if(transpSoLeitura){

        acoes.appendChild(criarBotao("👁", "Ver dados e documentos", "", abrir));

        return acoes;
    }

    acoes.appendChild(criarBotao("✏️", "Editar", "", abrir));

    acoes.appendChild(criarBotao("🗑️", "Excluir", "btn-secundario", excluir));

    return acoes;
}


function criarItemMotorista(motorista){

    const item = criar("div", "item-transp");

    const info = criar("div", "item-transp-info");

    const titulo =
        criar("div", "item-transp-titulo", motorista.nome);

    adicionarNomeTransp(titulo, motorista);

    info.appendChild(titulo);

    const partes = [];

    if(motorista.cpf) partes.push(`CPF: ${motorista.cpf}`);

    if(motorista.data_nascimento){

        partes.push(`Nascimento: ${dataBR(motorista.data_nascimento)}`);
    }

    if(motorista.cnh) partes.push(`CNH: ${motorista.cnh}`);

    info.appendChild(
        criar(
            "div",
            "item-transp-detalhe",
            partes.length
                ? partes.join(" · ")
                : "Sem dados cadastrados"
        )
    );

    const veiculo = veiculosTransp.find(item => item.id === motorista.veiculo_id);

    if(veiculo){

        info.appendChild(criar("div", "item-transp-detalhe", `🚚 ${veiculo.tipo} ${placasDoVeiculo(veiculo)}`));
    }

    info.appendChild(
        criar(
            "div",
            "item-transp-docs",
            textoQuantidadeDocs({ tipo: "motorista", id: motorista.id })
        )
    );

    item.appendChild(info);

    item.appendChild(
        criarAcoesItemTransp(
            () => abrirModalMotorista(motorista.id),
            () => excluirMotoristaTransp(motorista.id)
        )
    );

    return item;
}


// busca de novo os dados da transportadora escolhida e redesenha
async function recarregarTransp(){

    const token = ++cargaTransp;

    carregandoTransp = true;

    erroTransp = "";

    veiculosTransp = [];

    motoristasTransp = [];

    docsTransp = [];

    desenharListaTransp();

    let dados = null;

    try{

        dados = await carregarDadosTransportadora(transpAtual);

    }catch(erro){

        console.error("[transportadoras] Falha ao carregar:", detalhesErroTransp(erro));

        if(token === cargaTransp){

            erroTransp = "Não foi possível carregar (verifique conexão/login)";

            mostrarToast("Falha ao carregar os dados", true);
        }
    }

    // trocou de transportadora enquanto carregava: descarta esta resposta
    if(token !== cargaTransp) return;

    carregandoTransp = false;

    if(dados){

        veiculosTransp = dados.veiculos;

        motoristasTransp = dados.motoristas;

        docsTransp = dados.docs;
    }

    desenharListaTransp();
}
