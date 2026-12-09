// ======================================
// PROPOSTAS - MANDAR PARA GERAR NO ZOHO
// ======================================
// O botão 📤 Mandar para gerar: põe a proposta na fila (tabela propostas_gerar) de quem gera no Zoho
// (gerar-propostas.html), com os textos prontos (Oportunidade, Proposta ZOHO, frete, faturamento e a
// Proposta Zap) e os dados da proposta (os mesmos do registro do admin: equipamentos com tabela e
// desconto, período, frete e configurações), mais o nome da pessoa (contato no cliente) e a
// observação, os dois opcionais, dos campos em cima do botão, e a tela inteira (dadosDaTelaProposta,
// para o 📄 Abrir na tela de propostas). Pede o que falta como o Copiar Proposta Zap, mais o
// nome do cliente; mandar de novo a mesma proposta pergunta antes. Sem a tabela (SQL não rodado),
// avisa.
//
// Quem mandou e quando o banco preenche. Depois de gravar, avisa a fila e o
// contador do menu (helpers.js) pelo canal de avisos.

let ultimaPropostaMandada = "";

let mandandoProposta = false;


// os textos como estão na tela: o mesmo que cada botão de copiar copia
function textosParaGerar(proposta){

    const frete =
        textoStatus(locacaoComplementarAtiva ? "FreteZOHOLocComp" : "FreteZOHO");

    return {
        oportunidade: $("textoOportunidade").innerText.trim(),
        propostaZoho: $("textoOrcamento").innerText.trim(),
        frete: frete?.texto || "",
        faturamento: textoFormaPagamento(),
        zap: proposta.texto
    };
}


// tabela ainda não criada (SQL não rodado)
function semTabelaParaGerar(erro){

    return erro?.code === "42P01" || erro?.code === "PGRST205";
}


async function mandarParaGerar(){

    if(mandandoProposta) return;

    if(!$("nomeCliente").value.trim()) return mostrarToast("Informe o nome do cliente", true);

    const proposta = montarPropostaZap();

    if(proposta.erro) return mostrarToast(proposta.erro, true);

    const registro = montarRegistroProposta(proposta);

    const linha = {
        cliente: registro.cliente,
        cidade: registro.cidade,
        valor_total: registro.valor_total,
        textos: textosParaGerar(proposta),
        // o contato, a observação e a tela inteira (para o 📄 Abrir) vão nos
        // dados: sem coluna nova no banco
        dados: {
            ...registro.dados,
            contato: $("contatoGerar")?.value.trim() || "",
            observacao: $("observacaoGerar")?.value.trim() || "",
            tela: dadosDaTelaProposta()
        }
    };

    const chave = JSON.stringify([linha.cliente, linha.textos, linha.dados.contato, linha.dados.observacao]);

    if(
        chave === ultimaPropostaMandada &&
        !confirm("Essa proposta já foi mandada para gerar. Mandar de novo?")
    ){
        return;
    }

    mandandoProposta = true;

    $("btnMandarGerar").disabled = true;

    try{

        const { error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .insert(linha);

        if(error) throw error;

        ultimaPropostaMandada = chave;

        mostrarToast("Proposta mandada para gerar no Zoho");

        avisarPropostasGerarMudou();

        // sem o canal conectado o aviso não volta para esta tela
        agendarMinhasMandadas();

    }catch(erro){

        // sem a tabela (SQL não rodado) é esperado: não vai para os erros do Admin
        (semTabelaParaGerar(erro) ? console.warn : console.error)("[propostas] Falha ao mandar para gerar:", erro?.message || erro);

        mostrarToast(
            semTabelaParaGerar(erro)
                ? "A fila de propostas ainda não existe: rode o SQL no Supabase"
                : "Não foi possível mandar a proposta (verifique a conexão)",
            true
        );

    }finally{

        mandandoProposta = false;

        $("btnMandarGerar").disabled = false;
    }
}
