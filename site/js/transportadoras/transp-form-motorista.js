// ======================================
// TRANSPORTADORAS - FORMULÁRIO DO MOTORISTA
// ======================================
// Modal do motorista (nome, CPF, nascimento, CNH e o veículo dele), salvar e excluir. O admin pode
// trocar o nome; os agendamentos com o nome antigo são atualizados junto. O veículo (um da mesma
// transportadora) é o que a agenda confere se carrega as máquinas; sem o SQL dele, o campo fica
// travado e avisa.

function abrirModalMotorista(id){

    const motorista =
        id
            ? motoristasTransp.find(item => item.id === id)
            : null;

    // pediu um motorista que não existe mais: não abre
    if(id && !motorista) return;

    modalTransp = { tipo: "motorista", id: motorista ? motorista.id : null };

    const corpo = $("corpoModalTransp");

    corpo.innerHTML = "";

    const grade = criar("div", "grade-transp");

    grade.appendChild(
        criarCampoForm(
            "Nome",
            "mtNome",
            motorista ? motorista.nome : "",
            { placeholder: "Nome completo" },
            true
        )
    );

    // os agendamentos guardam o nome como texto: trocar aqui atualiza eles também
    if(motorista && !transpSoLeitura){

        grade.appendChild(
            criar(
                "p",
                "nota-form",
                "Ao trocar o nome, os agendamentos com o nome antigo são atualizados junto."
            )
        );
    }

    const campoCpf =
        criarCampoForm(
            "CPF",
            "mtCpf",
            motorista ? motorista.cpf : "",
            { inputMode: "numeric", placeholder: "000.000.000-00", maxLength: 14 }
        );

    campoCpf.querySelector("input").addEventListener(
        "input",
        (evento) => {

            evento.target.value = formatarCPF(evento.target.value);
        }
    );

    grade.appendChild(campoCpf);

    grade.appendChild(
        criarCampoForm(
            "Data de nascimento",
            "mtNascimento",
            motorista ? motorista.data_nascimento : "",
            { type: "date" }
        )
    );

    grade.appendChild(
        criarCampoForm(
            "Número da CNH",
            "mtCnh",
            motorista ? motorista.cnh : "",
            { inputMode: "numeric", placeholder: "11 números", maxLength: 11 },
            true
        )
    );

    grade.appendChild(criarCampoVeiculoMotorista(motorista));

    corpo.appendChild(grade);

    if(motorista){

        corpo.appendChild(
            criarBlocoDocumentos({ tipo: "motorista", id: motorista.id })
        );

    }else{

        corpo.appendChild(
            criar(
                "div",
                "vazio-transp",
                "Salve o motorista primeiro para poder anexar os PDFs."
            )
        );
    }

    abrirModalTransp(motorista ? "Editar motorista" : "Novo motorista");

    $("mtNome").focus();
}


// o veículo do motorista: os da transportadora dele ("Prancha AAA1A11 · 30.000 kg")
function criarCampoVeiculoMotorista(motorista){

    const bloco = criar("div", "campo-form largo");

    const rotulo = criar("label", "", "Veículo");

    rotulo.htmlFor = "mtVeiculo";

    const select = criar("select");

    select.id = "mtVeiculo";

    const transportadora = motorista ? motorista.transportadora : transpAtual;

    const veiculos = veiculosTransp.filter(veiculo => veiculo.transportadora === transportadora);

    const opcoes = [
        ["", "Sem veículo"],
        ...veiculos.map(veiculo => [
            String(veiculo.id),
            `${veiculo.tipo} ${placasDoVeiculo(veiculo)}` +
                (veiculo.capacidade_carga ? ` · ${numeroBR(veiculo.capacidade_carga)} kg` : "")
        ])
    ];

    opcoes.forEach(([valor, texto]) => {

        const opcao = criar("option", "", texto);

        opcao.value = valor;

        select.appendChild(opcao);
    });

    select.value = motorista?.veiculo_id ? String(motorista.veiculo_id) : "";

    bloco.append(rotulo, select);

    let nota = "A agenda avisa quando o veículo não carrega as máquinas do agendamento.";

    if(veiculoMotoristaSemSql){

        select.disabled = true;

        nota = "Para escolher o veículo, falta rodar o SQL do veículo do motorista no Supabase.";

    }else if(!veiculos.length){

        nota = "Esta transportadora ainda não tem veículo cadastrado (aba Veículos).";
    }

    bloco.appendChild(criar("p", "nota-form", nota));

    return bloco;
}


async function salvarMotoristaTransp(){

    if(salvandoTransp) return;

    const nome =
        $("mtNome").value.trim().replace(/\s+/g, " ");

    const cpf = formatarCPF($("mtCpf").value);

    const cnh = $("mtCnh").value.replace(/\D/g, "");

    const nascimento = $("mtNascimento").value;

    if(!nome) return mostrarToast("Informe o nome do motorista", true);

    const atual =
        motoristasTransp.find(item => item.id === modalTransp.id) || null;

    const trocouNome = !!atual && atual.nome !== nome;

    if(!atual || trocouNome){

        const jaExiste =
            motoristasTransp.some(
                item =>
                    item.id !== modalTransp.id &&
                    item.transportadora === (atual ? atual.transportadora : transpAtual) &&
                    item.nome.toLowerCase() === nome.toLowerCase()
            );

        if(jaExiste){

            return mostrarToast("Esse motorista já está cadastrado", true);
        }
    }

    if(cpf && !cpfValido(cpf)){

        return mostrarToast("CPF inválido", true);
    }

    if(cnh && cnh.length !== 11){

        return mostrarToast("A CNH deve ter 11 números", true);
    }

    const dados = {
        cpf: cpf || null,
        data_nascimento: nascimento || null,
        cnh: cnh || null
    };

    // o veículo só vai se mudou; travado (sem o SQL) não vai
    const campoVeiculo = $("mtVeiculo");

    const veiculoId = campoVeiculo.value ? Number(campoVeiculo.value) : null;

    const trocouVeiculo =
        !campoVeiculo.disabled && veiculoId !== (atual ? atual.veiculo_id ?? null : null);

    const eraNovo = !modalTransp.id;

    salvandoTransp = true;

    $("btnSalvarTransp").disabled = true;

    let motoristaId = modalTransp.id;

    let salvo = false;

    try{

        if(!motoristaId){

            const novo = await adicionarMotoristaBanco(transpAtual, nome);

            motoristaId = novo.id;

            // se a gravação dos dados falhar, tentar de novo não duplica o motorista
            modalTransp.id = motoristaId;

        }else if(trocouNome){

            await renomearMotoristaBanco(atual, nome);

            // se os dados falharem depois, tentar de novo não renomeia outra vez
            atual.nome = nome;
        }

        await salvarDadosMotoristaBanco(motoristaId, dados);

        if(trocouVeiculo){

            await salvarVeiculoDoMotoristaBanco(motoristaId, veiculoId);

            // se algo falhar depois, tentar de novo não grava outra vez
            if(atual) atual.veiculo_id = veiculoId;
        }

        salvo = true;

    }catch(erro){

        console.error("[transportadoras] Falha ao salvar motorista:", detalhesErroTransp(erro));

        // 23505 = já existe (alguém cadastrou ao mesmo tempo)
        mostrarToast(
            erro.code === "23505"
                ? "Esse motorista já está cadastrado"
                : "Erro ao salvar o motorista",
            true
        );

    }finally{

        salvandoTransp = false;

        $("btnSalvarTransp").disabled = false;
    }

    if(!salvo) return;

    await recarregarTransp();

    mostrarToast("Motorista salvo");

    // motorista novo: reabre já como edição, pra anexar os PDFs
    if(eraNovo){

        abrirModalMotorista(motoristaId);

    }else{

        fecharModalTransp();
    }
}


async function excluirMotoristaTransp(id){

    const motorista = motoristasTransp.find(item => item.id === id);

    if(!motorista) return;

    if(
        !confirm(
            `Excluir ${motorista.nome} (${motorista.transportadora})?\n\n` +
            "Os dados e os PDFs dele também serão apagados. " +
            "Os agendamentos antigos continuam com o nome."
        )
    ){
        return;
    }

    try{

        await excluirMotoristaBanco(id);

    }catch(erro){

        console.error("[transportadoras] Falha ao excluir motorista:", detalhesErroTransp(erro));

        // pode ter apagado só uma parte: mostra o que sobrou
        await recarregarTransp();

        return mostrarToast("Erro ao excluir o motorista", true);
    }

    await recarregarTransp();

    mostrarToast("Motorista excluído");
}
