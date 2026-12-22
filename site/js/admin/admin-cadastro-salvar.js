// ======================================
// ADMIN - CADASTRO DOS CLIENTES: SALVAR E APAGAR
// ======================================
// O 💾 Salvar e o 🗑️ Apagar do editor do 📇 Cadastro dos clientes (admin-cadastro-editor.js).
// Salvar confere (o nome do cliente novo, que não pode repetir outro; todo local com endereço e sem
// dois com o mesmo endereço) e grava os locais na ordem da tela, os tirados (com o endereço de antes
// dos que mudaram de endereço, para não voltarem pelo histórico), os e-mails e o pagamento. Apagar
// pergunta antes e volta o cliente para o histórico. Depois, a lista e o editor mostram o que ficou
// no banco.

// as linhas do cadastro, conferidas: { linha } ou { erro }
function cadastroDaTela(){

    const { cliente } = editandoCadastro;

    const nome = limparCadastro(editandoCadastro.nome);

    const chave = cliente.cadastro?.chave || chaveEmpresa(nome);

    if(!chaveEmpresa(nome)) return { erro: "Escreva o nome do cliente." };

    if(cliente.novo && clientesCadastroAdmin.some(outro => outro.chave === chaveEmpresa(nome))){

        return { erro: `Já existe o cliente ${nome}: abra ele na lista.` };
    }

    const chaves = editandoCadastro.locais.map(local => chaveEnderecoCliente(local.endereco));

    const semEndereco = chaves.findIndex(chaveLocal => !chaveLocal);

    if(semEndereco >= 0) return { erro: `O local ${semEndereco + 1} está sem endereço.` };

    const repetido = chaves.findIndex((chaveLocal, indice) => chaves.indexOf(chaveLocal) !== indice);

    if(repetido >= 0){

        return { erro: `Os locais ${chaves.indexOf(chaves[repetido]) + 1} e ${repetido + 1} têm o mesmo endereço.` };
    }

    // o endereço de antes de um local que mudou de endereço também não volta pelo histórico
    const tirados = [
        ...editandoCadastro.ocultos,
        ...editandoCadastro.locais
            .filter(local => local.original && chaveEnderecoCliente(local.original) !== chaveEnderecoCliente(local.endereco))
            .map(local => local.original)
    ];

    const vistos = new Set(chaves);

    const ocultos = tirados.map(limparCadastro).filter(endereco => {

        const chaveLocal = chaveEnderecoCliente(endereco);

        if(!chaveLocal || vistos.has(chaveLocal)) return false;

        vistos.add(chaveLocal);

        return true;
    });

    return {
        linha: {
            chave,
            nome,
            locais: editandoCadastro.locais.map(local => ({
                nome: limparCadastro(local.nome),
                endereco: limparCadastro(local.endereco),
                link: limparCadastro(local.link),
                contato: linhasCadastro(local.contato)
            })),
            ocultos,
            emails: linhasCadastro(editandoCadastro.emails),
            forma_pagamento: editandoCadastro.forma || "",
            prazos_pagamento: prazosDoTexto(editandoCadastro.prazos)
        }
    };
}


async function salvarCadastroCliente(){

    if(salvandoCadastro || !editandoCadastro) return;

    const { linha, erro } = cadastroDaTela();

    if(erro){

        mostrarToast(erro, true);

        return;
    }

    salvandoCadastro = true;

    const botao = $("btnSalvarCadastro");

    botao.disabled = true;

    botao.innerText = "Salvando...";

    try{

        const salvo = await salvarCadastroBanco(linha);

        const atualizado = trocarCadastroNaLista(editandoCadastro.cliente, salvo);

        mostrarToast(`✅ Cadastro de ${linha.nome} salvo. O formulário da agenda usa da próxima vez que abrir.`);

        if(atualizado) abrirEditorCadastro(atualizado);

    }catch(falha){

        console.error("Erro ao salvar o cadastro:", falha);

        if(faltaTabelaCadastro(falha)){

            erroCadastroAdmin = "falta";

            mostrarAvisoCadastro(textoErroCadastro());
        }

        mostrarToast(`Erro ao salvar o cadastro: ${falha?.message || falha}.`, true);

        if(botao.isConnected){

            botao.disabled = erroCadastroAdmin === "falta";

            botao.innerText = "💾 Salvar cadastro";
        }

    }finally{

        salvandoCadastro = false;
    }
}


async function apagarCadastroCliente(){

    const cliente = editandoCadastro?.cliente;

    if(salvandoCadastro || !cliente?.cadastro) return;

    if(!confirm(`Apagar o cadastro de ${cliente.nome}?\n\nO formulário da agenda volta a usar só os agendamentos anteriores dele (os locais tirados voltam a aparecer).`)) return;

    salvandoCadastro = true;

    try{

        await apagarCadastroBanco(cliente.cadastro.chave);

        const atualizado = trocarCadastroNaLista(cliente, null);

        mostrarToast(`Cadastro de ${cliente.nome} apagado: volta a valer o histórico.`);

        if(atualizado) abrirEditorCadastro(atualizado);

        else fecharEditorCadastro();

    }catch(falha){

        console.error("Erro ao apagar o cadastro:", falha);

        mostrarToast(`Erro ao apagar o cadastro: ${falha?.message || falha}.`, true);

    }finally{

        salvandoCadastro = false;
    }
}
