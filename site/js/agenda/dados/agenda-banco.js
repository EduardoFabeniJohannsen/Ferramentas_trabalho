// ======================================
// AGENDA - SUPABASE (agendamentos)
// ======================================
// Leitura dos agendamentos (só os fora da lixeira; inclui as colunas de faturamento e a do
// 🗂️ Administrativo em CAMPOS_BANCO; sem internet, a cópia do aparelho e, por cima, o que está na fila:
// agenda-offline-*.js), mensagem de erro ao salvar, apagar de vez e recarga geral (agendamentos,
// motoristas, transportadoras). A recarga ao vivo e a volta para a aba trazem só os agendamentos que
// mudaram (agenda-sincronizar.js). Gravar (inserir e atualizar) fica em agenda-banco-gravar.js.

// ======================================
// SUPABASE - AGENDAMENTOS
// ======================================
// O código usa camelCase (origemNome) e o banco snake_case
// (origem_nome): CAMPOS_BANCO faz a tradução nos dois sentidos.

const TABELA_AGENDAMENTOS = "agendamentos";

const TABELA_MOTORISTAS = "motoristas";

const TABELA_TRANSPORTADORAS = "transportadoras";

// quantos dias pra trás a agenda carrega (os sem data vêm sempre)
const DIAS_PASSADOS_AGENDA = 30;

// ao voltar pra aba, recarrega se passou mais que isso (ms)
const INTERVALO_RECARGA_MS = 30000;

const CAMPOS_BANCO = {
    data: "data",
    horario: "horario",
    // carrega em outro dia (agenda-carregamento.js)
    dataCarregamento: "data_carregamento",
    horarioCarregamento: "horario_carregamento",
    tipo: "tipo",
    status: "status",
    plataforma: "plataforma",
    plataformaRecolha: "plataforma_recolha",
    // entrega/coleta: a referência da coleta na mensagem do Zap (agenda-entrega-coleta.js)
    referenciaRecolha: "referencia_recolha",
    cliente: "cliente",
    proposta: "proposta",
    transportadora: "transportadora",
    motorista: "motorista",
    periodo: "periodo",
    // coleta com mais de um contrato: [{ cliente, proposta, periodo }] (agenda-contratos.js)
    outrosContratos: "outros_contratos",
    // contrato BID (sim/não) e a ficha de locação: o número, ou "AGUARDANDO CSC"
    // enquanto o contrato não migrou (agenda-ficha-locacao.js)
    contratoBid: "contrato_bid",
    fichaLocacao: "ficha_locacao",
    vendedor: "vendedor",
    origemNome: "origem_nome",
    origemEndereco: "origem_endereco",
    linkOrigem: "link_origem",
    destinoNome: "destino_nome",
    destinoEndereco: "destino_endereco",
    linkDestino: "link_destino",
    frete: "frete",
    freteConta: "frete_conta",
    // frete dividido (frete_conta "dividido"): a parte por nossa conta
    freteNossa: "frete_nossa",
    referencia: "referencia",
    contato: "contato",
    // transferência entre obras: o contato no local de coleta (agenda-transferencia-obras.js)
    contatoOrigem: "contato_origem",
    card: "card",
    // NF de remessa, NF de retorno e início da cobrança (agenda-nf-cobranca.js)
    nfRemessa: "nf_remessa",
    nfRetorno: "nf_retorno",
    dataCobranca: "data_cobranca",
    emails: "emails",
    // troca de contrato: o frete da coleta (frete é o total), quem paga ele
    // ("cliente" ou "nossa") e os e-mails do financeiro do cliente de antes
    // (agenda-troca-contrato-frete.js)
    freteColeta: "frete_coleta",
    freteColetaConta: "frete_coleta_conta",
    emailsColeta: "emails_coleta",
    obsExpedicao: "obs_expedicao",
    obsEntrega: "obs_entrega",
    // faturamento (só entregas): ver agenda-pagamento.js e agenda-pedido.js
    formaPagamento: "forma_pagamento",
    prazosPagamento: "prazos_pagamento",
    pedidoCompra: "pedido_compra",
    pedidoNumero: "pedido_numero",
    pedidoPdfCaminho: "pedido_pdf_caminho",
    pedidoPdfNome: "pedido_pdf_nome",
    // o que o administrativo já fez na entrega (🗂️ Administrativo: agenda-administrativo*.js).
    // Só o painel grava (o formulário não manda)
    tarefasAdm: "tarefas_adm"
};


// linha do banco -> agendamento do código
function doBanco(linha){

    const item = { id: linha.id };

    Object.entries(CAMPOS_BANCO).forEach(([campo, coluna]) => {

        const valor = linha[coluna];

        item[campo] =
            (valor === null || valor === undefined)
                ? ""
                : valor;
    });

    // o frete (e a parte por nossa conta) é numérico no banco; no código segue
    // como texto "1.150,00"
    item.frete =
        (linha.frete === null || linha.frete === undefined)
            ? ""
            : formatarMoedaBR(linha.frete);

    item.freteConta = linha.frete_conta || "nossa";

    item.freteNossa =
        (linha.frete_nossa === null || linha.frete_nossa === undefined)
            ? ""
            : formatarMoedaBR(linha.frete_nossa);

    item.freteColeta =
        (linha.frete_coleta === null || linha.frete_coleta === undefined)
            ? ""
            : formatarMoedaBR(linha.frete_coleta);

    // patrimônio sempre no formato certo (O minúsculo depois dos números)
    item.plataforma = plataformasFormatadas(item.plataforma);

    item.plataformaRecolha = patrimonioFormatado(item.plataformaRecolha);

    // faturamento: prazos sempre lista e pedido sempre sim/não
    item.prazosPagamento =
        Array.isArray(linha.prazos_pagamento)
            ? linha.prazos_pagamento
            : [];

    item.pedidoCompra = linha.pedido_compra === true;

    // sem a coluna (SQL ainda não aplicado): não é BID
    item.contratoBid = linha.contrato_bid === true;

    // sem a coluna (SQL ainda não aplicado) ou vazia: nenhum
    item.outrosContratos = listaOutrosContratos(linha.outros_contratos);

    // { nf, checklist, confirmacao }: só as feitas. Sem a coluna (SQL ainda não
    // aplicado) o agendamento fica sem ela, e o 🗂️ Administrativo avisa
    const tarefas = linha.tarefas_adm;

    if(!("tarefas_adm" in linha)) delete item.tarefasAdm;

    else item.tarefasAdm = tarefas && typeof tarefas === "object" && !Array.isArray(tarefas) ? tarefas : {};

    return item;
}


// campos do código (pode ser só alguns) -> colunas do banco
function paraBanco(dados){

    const linha = {};

    Object.entries(dados).forEach(([campo, valor]) => {

        const coluna = CAMPOS_BANCO[campo];

        if(!coluna) return;

        if(campo === "data" || campo === "dataCarregamento" || campo === "dataCobranca"){

            // data vazia vira null (agendamento ainda sem data)
            linha[coluna] = valor || null;

        }else if(campo === "frete" || campo === "freteNossa" || campo === "freteColeta"){

            const numero = brToNumber(valor);

            linha[coluna] =
                (valor === "" || valor === null || valor === undefined || !Number.isFinite(numero))
                    ? null
                    : numero;

        }else if(campo === "prazosPagamento"){

            linha[coluna] = Array.isArray(valor) ? valor : [];

        }else if(campo === "outrosContratos"){

            linha[coluna] = listaOutrosContratos(valor);

        }else if(campo === "pedidoCompra" || campo === "contratoBid"){

            linha[coluna] = valor === true;

        }else if(campo === "tarefasAdm"){

            // o agendamento sem a coluna (SQL não aplicado) não inventa uma vazia
            if(valor && typeof valor === "object") linha[coluna] = valor;

        }else{

            linha[coluna] = valor ?? "";
        }
    });

    return linha;
}


function detalhesErro(erro){

    return {
        mensagem: erro?.message,
        codigo: erro?.code,
        detalhes: erro?.details,
        dica: erro?.hint
    };
}


// Texto claro para o toast quando salvar falha: diz o motivo em vez de só
// "erro". O detalhe técnico continua indo para o console.
function mensagemErroSalvar(erro){

    const codigo = erro?.code || "";

    const texto = String(erro?.message || "");

    // coluna que o código usa e o banco ainda não tem
    if(
        codigo === "PGRST204" ||
        codigo === "42703" ||
        (/column/i.test(texto) && /schema cache|does not exist/i.test(texto))
    ){
        const achou =
            texto.match(/'([a-z_]+)' column/i) ||
            texto.match(/column "?([a-z_.]+)"?/i);

        return (
            "Banco desatualizado: falta a coluna" +
            (achou ? ` "${achou[1]}"` : "") +
            " na tabela agendamentos. Aplique o SQL mais recente da agenda no Supabase."
        );
    }

    if(codigo === "42501" || /row-level security/i.test(texto)){

        return "Sem permissão para salvar na agenda. Confira seu acesso à agenda ou entre de novo no sistema.";
    }

    // tipo novo que o banco ainda não aceita (regra da coluna tipo ou enum)
    if(
        (codigo === "23514" && /tipo/i.test(texto)) ||
        (codigo === "22P02" && /enum/i.test(texto))
    ){
        return "O banco ainda não aceita este tipo de agendamento (falta liberar o tipo novo na coluna tipo). Aplique no Supabase o SQL mais recente dos tipos da agenda.";
    }

    if(codigo === "23514"){

        return "O banco recusou os dados: confira forma de pagamento e pedido de compra.";
    }

    if(/failed to fetch|networkerror|network request|load failed|sem resposta do servidor|sem internet/i.test(texto)){

        return "Sem conexão com o servidor. Confira a internet e tente de novo.";
    }

    if(/não encontrado|foi excluído/i.test(texto)){

        return "Este agendamento não existe mais (outra pessoa excluiu). Atualize a agenda.";
    }

    return `Erro ao salvar o agendamento: ${texto || "motivo desconhecido"}`;
}


// o Supabase devolve no máximo 1000 linhas por consulta,
// então busca em páginas até acabar. Sem internet: a cópia guardada no
// aparelho (agenda-offline-dados.js). Nos dois casos, por cima, o que está na
// fila sem subir (agenda-offline-fila.js).
async function carregarAgenda(){

    erroAgenda = "";

    agendaDaCopiaEm = 0;

    try{

        const tamanhoPagina = 1000;

        let inicio = 0;

        let linhas = [];

        while(true){

            const { data, error } =
                await comTempoLimite(
                    naJanelaDaAgenda(supabaseClient.from(TABELA_AGENDAMENTOS).select("*"))
                        .order("id")
                        .range(inicio, inicio + tamanhoPagina - 1),
                    TEMPO_LIMITE_CARGA_MS
                );

            if(error) throw error;

            linhas = linhas.concat(data);

            if(data.length < tamanhoPagina) break;

            inicio += tamanhoPagina;
        }

        agendamentos = linhas.map(doBanco);

        // a base do "só o que mudou" (agenda-sincronizar.js)
        guardarLinhasAgenda(linhas);

        guardarCopiaOffline("agenda", linhas);

    }catch(erro){

        const copia = erroDeRede(erro) ? await lerCopiaOffline("agenda") : null;

        if(copia){

            console.warn("[agenda] Sem conexão: usando a cópia deste aparelho");

            agendamentos = copia.valor.map(doBanco);

            guardarLinhasAgenda(copia.valor);

            agendaDaCopiaEm = copia.em;

        }else{

            console.error("[agenda] Falha ao carregar:", detalhesErro(erro));

            erroAgenda =
                "Não foi possível carregar a agenda (verifique conexão/login)";

            mostrarToast("Falha ao carregar a agenda", true);
        }
    }

    await aplicarFilaNaLista();
}


// apaga de vez do banco: só o admin (RLS), pela lixeira (agenda-lixeira.js)
async function excluirAgendamentoBanco(id){

    const { data, error } =
        await supabaseClient
            .from(TABELA_AGENDAMENTOS)
            .delete()
            .eq("id", id)
            .select();

    if(error) throw error;

    avisarMudancaNaAgenda();

    return data.length > 0;
}


// a janela que a agenda carrega: fora da lixeira, dos últimos DIAS_PASSADOS_AGENDA dias ou sem
// data (a carga inteira e o "só o que mudou" usam a mesma)
function naJanelaDaAgenda(consulta){

    return consulta
        .or(`data.gte.${dataISO(-DIAS_PASSADOS_AGENDA)},data.is.null`)
        .is("excluido_em", null);
}


// recarrega agendamentos e motoristas (botão ↻ Atualizar, abertura
// da página e volta pra aba). manual = mostra aviso de atualizado.
// soMudancas = só os agendamentos que mudaram (agenda-sincronizar.js): a recarga ao vivo e a
// volta para a aba; a abertura e o ↻ Atualizar trazem tudo. antesDeMostrar = o que a tela
// espera, além da busca (na abertura, as preferências do perfil, que vêm junto: agenda-init.js)
async function recarregarAgenda(manual, soMudancas = false, antesDeMostrar = null){

    // veículos e folder do aviso de carga (agenda-veiculos.js): sem esperar, não atrasa a lista
    carregarVeiculosAgenda(manual);

    // quantas fotos cada agendamento tem, para o 📷 da linha (agenda-fotos.js): sem esperar
    // (sem internet a leitura demora); o número muda no lugar quando chegam
    carregarFotosAgenda();

    await Promise.all([
        soMudancas ? sincronizarAgenda() : carregarAgenda(),
        carregarMotoristas(),
        carregarTransportadoras(),
        antesDeMostrar
    ]);

    atualizarSelectsTransportadora();

    carregandoAgenda = false;

    ultimoCarregamento = Date.now();

    renderizarAgenda();

    // a recarga troca a lista toda: pesquisando, busca os antigos de novo
    if(buscandoAgenda()) buscarAntigosAgenda();

    if(manual && !erroAgenda){

        mostrarToast("Agenda atualizada");
    }
}
