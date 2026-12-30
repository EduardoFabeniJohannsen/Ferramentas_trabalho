// ======================================
// AGENDA - SUGESTÕES DE CLIENTE
// ======================================
// Ao digitar o cliente, sugere o nome completo dos clientes de agendamentos anteriores (inclusive
// os de antes dos 30 dias, buscados uma vez; sem internet, os da cópia do aparelho:
// agenda-offline-dados.js). O mesmo cliente escrito com ou sem LTDA, ME, S/A, acento ou espaço é um
// só (chaveEmpresa), com o nome do jeito mais usado. Escolhido um cliente, puxa os e-mails, o CNPJ
// do faturamento, o pagamento (em entrega) e, com um local só, o local (na transferência entre
// obras, no local de coleta); com 📇 cadastro, os dele passam na frente (agenda-clientes-cadastro.js).
// Busca as colunas contato_origem e cnpj_faturamento junto; sem uma delas no banco (SQL não
// aplicado), busca sem. Os locais e os botões ficam
// em agenda-clientes-locais.js; o frete sugerido pelo local, em agenda-frete-local.js (por isso o
// histórico traz também o status, o frete e a transportadora).
//
// Ao digitar o cliente, sugere o nome completo dos clientes de agendamentos
// anteriores (inclusive os de antes dos 30 dias da agenda, buscados uma vez).
// Escolhido um cliente, puxa do último agendamento dele os e-mails e o CNPJ do
// faturamento e, em entrega, a forma de pagamento e os prazos. Com um local só,
// ele já vem preenchido (na transferência entre obras, no local de coleta: a
// máquina está lá); com mais de um, a pessoa escolhe nos botões (os locais do
// cliente ficam em agenda-clientes-locais.js). Trocar de cliente só troca o que
// foi preenchido sozinho; o que a pessoa digitou fica.
// Carregar depois de agenda-pagamento.js e antes de agenda-init.js.

const LIMITE_HISTORICO_CLIENTES = configuracao("LIMITE_HISTORICO_CLIENTES");

const VALIDADE_HISTORICO_CLIENTES_MS = configuracao("VALIDADE_HISTORICO_CLIENTES_MS");

// status, frete e transportadora: o frete sugerido pelo local (agenda-frete-local.js)
const COLUNAS_HISTORICO_CLIENTES = [
    "id", "data", "tipo", "status", "cliente",
    "origem_nome", "origem_endereco", "link_origem",
    "destino_nome", "destino_endereco", "link_destino",
    "contato", "emails", "forma_pagamento", "prazos_pagamento",
    "frete", "transportadora"
].join(", ");

// as colunas que o banco pode ainda não ter (o SQL não aplicado; sem uma, busca de novo sem ela):
// o contato do local de coleta (transferência entre obras) e o CNPJ do faturamento (agenda-cnpj.js)
const COLUNAS_NOVAS_HISTORICO = ["contato_origem", "cnpj_faturamento"];

// as que faltaram no banco
const colunasFaltandoHistorico = new Set();

let historicoClientes = [];

let historicoClientesEm = 0;

let cargaHistoricoClientes = null;

// clientes montados ao abrir o formulário e ao chegar o histórico
let clientesAgenda = new Map();

// cliente cujos dados já foram puxados neste formulário (não puxa duas vezes)
let clientePreenchido = "";

// o que foi preenchido sozinho neste formulário (id do campo -> valor). Se
// continua igual, outro cliente pode trocar; se a pessoa mudou, fica.
let preenchidosAuto = {};

// forma e prazos que foram preenchidos sozinhos (mesma ideia)
let pagamentoAuto = null;


function chaveCliente(nome){

    return semAcento(nome).toUpperCase().replace(/\s+/g, " ").trim();
}


function carregarHistoricoClientes(){

    if(cargaHistoricoClientes) return cargaHistoricoClientes;

    if(Date.now() - historicoClientesEm < VALIDADE_HISTORICO_CLIENTES_MS){

        return Promise.resolve();
    }

    cargaHistoricoClientes = (async () => {

        try{

            // de 1000 em 1000 (banco.js): numa consulta só, o Supabase entrega só as primeiras
            // 1000; sem tentar de novo, como a agenda: sem resposta, vale logo a cópia do aparelho
            const buscar = () =>
                lerTodasAsLinhas(() =>
                    supabaseClient
                        .from(TABELA_AGENDAMENTOS)
                        .select(
                            [COLUNAS_HISTORICO_CLIENTES, ...COLUNAS_NOVAS_HISTORICO.filter(coluna => !colunasFaltandoHistorico.has(coluna))].join(", ")
                        )
                        .neq("cliente", "")
                        .is("excluido_em", null)
                        .order("data", { ascending: false, nullsFirst: true })
                        .order("id", { ascending: false }),
                    { limite: LIMITE_HISTORICO_CLIENTES, tentar: false }
                );

            // a coluna nova que falta no banco: busca de novo sem ela
            const semColunaNova = (erro) => {

                const falta = COLUNAS_NOVAS_HISTORICO.find(coluna => !colunasFaltandoHistorico.has(coluna) && String(erro?.message || "").includes(coluna));

                if(!falta) throw erro;

                colunasFaltandoHistorico.add(falta);

                return buscar().catch(semColunaNova);
            };

            // sem internet: os clientes da cópia do aparelho (lerComCopia, agenda-offline-dados.js)
            const { linhas, copiaEm } = await lerComCopia("clientes", () => buscar().catch(semColunaNova));

            historicoClientes = linhas.map(doBanco);

            // da cópia: a próxima abertura do formulário tenta o banco de novo
            if(!copiaEm) historicoClientesEm = Date.now();

        }catch(erro){

            // sem a cópia: sugere só o que a agenda já carregou
            console.warn("[agenda] Falha ao carregar os clientes antigos:", detalhesErro(erro));
        }

        cargaHistoricoClientes = null;

        desenharSugestoesClientes();
    })();

    return cargaHistoricoClientes;
}


// mais recente primeiro: sem data (ainda vai acontecer), depois a data maior
function compararRecentes(a, b){

    if(!a.data !== !b.data) return a.data ? 1 : -1;

    if(a.data !== b.data) return a.data < b.data ? 1 : -1;

    return (Number(b.id) || 0) - (Number(a.id) || 0);
}


// a agenda carregada vale sobre o histórico (pode ter sido editada agora);
// o agendamento aberto no formulário não entra
function agendamentosComCliente(){

    const porId = new Map();

    historicoClientes.forEach(item => porId.set(item.id, item));

    agendamentos.forEach(item => porId.set(item.id, item));

    return [...porId.values()]
        .filter(item => item.id !== idEmEdicao && chaveCliente(item.cliente))
        .sort(compararRecentes);
}


// { chave: { nome, itens (mais recente primeiro) } }. O mesmo cliente escrito
// com ou sem LTDA, ME, S/A, acento ou espaço fica junto (chaveEmpresa, em
// agendamento-comum.js), com o nome do jeito mais usado (empate: o mais recente)
function clientesConhecidos(){

    const clientes = new Map();

    agendamentosComCliente().forEach(item => {

        const chave = chaveEmpresa(item.cliente);

        if(!clientes.has(chave)) clientes.set(chave, { nome: "", itens: [], jeitos: new Map() });

        const cliente = clientes.get(chave);

        const jeito = item.cliente.trim().replace(/\s+/g, " ");

        cliente.itens.push(item);

        cliente.jeitos.set(jeito, (cliente.jeitos.get(jeito) || 0) + 1);
    });

    clientes.forEach(cliente => {

        cliente.nome = [...cliente.jeitos].reduce((melhor, jeito) => jeito[1] > melhor[1] ? jeito : melhor)[0];
    });

    // o 📇 cadastro: cliente.cadastro, e os clientes só do cadastro
    return juntarCadastroNosClientes(clientes);
}


function clienteDoFormulario(){

    return clientesAgenda.get(chaveEmpresa($("agCliente").value)) || null;
}


function preencherOpcoes(idLista, opcoes){

    const lista = $(idLista);

    lista.innerHTML = "";

    opcoes.forEach(([valor, rotulo]) => {

        const opcao = criar("option");

        opcao.value = valor;

        if(rotulo) opcao.label = rotulo;

        lista.appendChild(opcao);
    });
}


// nome completo de cada cliente, com o último local (ou quantos locais tem)
function desenharSugestoesClientes(){

    clientesAgenda = clientesConhecidos();

    const opcoes =
        [...clientesAgenda.values()].map(cliente => {

            const locais = locaisDoCliente(cliente);

            // com 📇 cadastro, o 1º é o primeiro do cadastro (não o último usado)
            const rotulo =
                locais.length > 1
                    ? `${locais.length} locais · ${cliente.cadastro ? "" : "último: "}${rotuloLocal(locais[0])}`
                    : locais.length ? rotuloLocal(locais[0]) : "";

            return [cliente.nome, rotulo];
        })
        .sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));

    preencherOpcoes("listaClientesAgenda", opcoes);

    desenharLocaisCliente();
}


// preenche se o campo está vazio ou ainda com o que foi preenchido sozinho
function preencherAuto(id, valor){

    const atual = $(id).value;

    if(atual.trim() && atual !== preenchidosAuto[id]) return false;

    $(id).value = valor || "";

    preenchidosAuto[id] = $(id).value;

    return !!valor;
}


function textoPagamentoFormulario(){

    return JSON.stringify([$("agFormaPagamento").value, prazosDigitados()]);
}


// em entrega (e entrega/coleta): forma e prazos do cadastro ou da última entrega dele, se o
// faturamento está vazio ou ainda com o que foi preenchido sozinho. Devolve o pagamento puxado
// ({ forma, prazos, doCadastro }) ou null
function preencherPagamentoCliente(cliente){

    if(!TIPOS_CONTRATO_NOVO.includes($("agTipo").value)) return null;

    const livre =
        !faturamentoPreenchido() ||
        (pagamentoAuto !== null && pagamentoAuto === textoPagamentoFormulario());

    if(!livre) return null;

    const pagamento = pagamentoComCadastro(cliente.itens, cliente.cadastro);

    $("agFormaPagamento").value = pagamento ? pagamento.forma : "";

    const prazos = pagamento ? pagamento.prazos : [];

    prazosFormulario = prazos.length ? prazos : [""];

    desenharPrazos();

    pagamentoAuto = textoPagamentoFormulario();

    return pagamento;
}


// escolheu (ou terminou de digitar) um cliente conhecido
function aplicarCliente(){

    const cliente = clienteDoFormulario();

    if(!cliente || chaveEmpresa(cliente.nome) === clientePreenchido) return;

    clientePreenchido = chaveEmpresa(cliente.nome);

    $("agCliente").value = cliente.nome;

    // o que veio sozinho: [nome, veio do cadastro?]
    const puxados = [];

    const lados = ladosLocalCliente();

    const locais = lados.length ? locaisDoCliente(cliente) : [];

    // um local só já vai no 1º lado (na transferência, a coleta: a máquina está
    // lá); com mais de um a pessoa escolhe nos botões. O que veio sozinho de
    // outro cliente sai (no outro lado da transferência também)
    lados.forEach((lado, indice) => {

        const local = (indice === 0 && locais.length === 1) ? locais[0] : {};

        if(preencherAuto(lado.endereco, local.endereco)) puxados.push(["endereço", local.doCadastro]);

        preencherAuto(lado.nome, local.nome);

        preencherAuto(lado.link, local.link);

        if(preencherAuto(lado.contato, local.contato)) puxados.push(["contato", local.doCadastro]);
    });

    const transferencia = $("agTipo").value === TIPO_TRANSFERENCIA_OBRAS;

    const emails = emailsComCadastro(cliente.itens, cliente.cadastro);

    if(preencherAuto("agEmails", emails.emails)) puxados.push(["e-mails", emails.doCadastro]);

    // o CNPJ do faturamento: o do último agendamento dele que tem (agenda-cnpj.js)
    if(preencherAuto("agCnpj", cnpjDoCliente(cliente.itens))) puxados.push(["CNPJ", false]);

    const pagamento = preencherPagamentoCliente(cliente);

    if(pagamento) puxados.push(["pagamento", pagamento.doCadastro]);

    desenharLocaisCliente();

    atualizarRetirada();

    agendarRascunho();

    const aviso = [];

    const doCadastro = puxados.filter(([, cadastro]) => cadastro).map(([nome]) => nome);

    const doHistorico = puxados.filter(([, cadastro]) => !cadastro).map(([nome]) => nome);

    if(doCadastro.length) aviso.push(`Do cadastro de ${cliente.nome}: ${doCadastro.join(", ")}.`);

    if(doHistorico.length){

        aviso.push(`Do último agendamento${doCadastro.length ? "" : ` de ${cliente.nome}`}: ${doHistorico.join(", ")}.`);
    }

    if(locais.length > 1 || (transferencia && locais.length)){

        aviso.push(
            transferencia
                ? `Escolha ${locais.length > 1 ? "os locais de coleta e de entrega" : "o local de entrega"} em "Local e entrega".`
                : `Escolha um dos ${locais.length} locais em "Local e entrega".`
        );

        mostrarEtapa("local", true);
    }

    if(puxados.length) aviso.push("Confira antes de salvar.");

    if(aviso.length) mostrarToast(aviso.join(" "));
}


// escolha na lista do navegador chega como input sem digitação
function escolheuDaLista(evento){

    return !evento.inputType || evento.inputType === "insertReplacementText";
}


// abrindo o formulário: o cliente que já veio preenchido não puxa nada
function prepararSugestoesClientes(){

    clientePreenchido = chaveEmpresa($("agCliente").value);

    preenchidosAuto = {};

    pagamentoAuto = null;

    desenharSugestoesClientes();

    carregarHistoricoClientes();

    // o cadastro é pequeno: lê toda vez (o admin pode ter mudado)
    carregarCadastroClientesAgenda();
}


function ligarSugestoesClientes(){

    $("agCliente").addEventListener("input", evento => {

        if(escolheuDaLista(evento)) aplicarCliente();

        else desenharLocaisCliente();
    });

    $("agCliente").addEventListener("change", aplicarCliente);

    $("agTipo").addEventListener("change", desenharLocaisCliente);

    ["agOrigemEndereco", "agDestinoEndereco"].forEach(id => {

        $(id).addEventListener("input", evento => {

            if(escolheuDaLista(evento)) aplicarLocalDaLista(evento);

            marcarLocalAtivo();
        });
    });
}
