// ======================================
// ADMIN - CADASTRO DOS CLIENTES: A LISTA
// ======================================
// Seção 📇 Cadastro dos clientes do Admin: o 🔍 lê a agenda (fora da lixeira) e o cadastro
// (admin-cadastro-dados.js) e lista os clientes, o mesmo cliente com ou sem LTDA, acento ou espaço
// num só (chaveEmpresa, com o nome do jeito mais usado), mais os que só estão no cadastro. Cada um
// com quantos agendamentos, o último dia, quantos locais e se já tem cadastro; a pesquisa filtra
// enquanto digita. Clicar abre o cadastro dele para editar (admin-cadastro-editor.js); ➕ Novo
// cliente cadastra um que ainda não tem agendamento. Sem a tabela no banco, avisa: dá para ver, mas
// não para salvar.

// a lista mostra no máximo isso (a pesquisa acha os outros)
const LIMITE_LISTA_CADASTRO = 80;

// os agendamentos com cliente (com os nomes da agenda), null = ainda não leu
let agendaCadastroAdmin = null;

// { chaveEmpresa do nome: linha do cadastro }
let cadastroAdmin = new Map();

// "" | "falta" (sem a tabela no banco) | "falhou"
let erroCadastroAdmin = "";

// [{ chave, nome, itens (mais recente primeiro), cadastro }]
let clientesCadastroAdmin = [];

let carregandoCadastroAdmin = false;


// "1 local", "3 locais"
const pluralCadastro = (quantos, um, varios) => `${quantos} ${quantos === 1 ? um : varios}`;


// mais recente primeiro (sem data por último)
const recentesCadastro = (a, b) => String(b.data || "").localeCompare(String(a.data || "")) || b.id - a.id;


// os clientes da agenda e do cadastro, cada um com os agendamentos e o cadastro dele
function montarClientesCadastro(){

    const clientes = new Map();

    [...agendaCadastroAdmin].sort(recentesCadastro).forEach(item => {

        const chave = chaveEmpresa(item.cliente);

        if(!chave) return;

        if(!clientes.has(chave)) clientes.set(chave, { chave, nome: "", itens: [], jeitos: new Map(), cadastro: null });

        const cliente = clientes.get(chave);

        const jeito = item.cliente.trim().replace(/\s+/g, " ");

        cliente.itens.push(item);

        cliente.jeitos.set(jeito, (cliente.jeitos.get(jeito) || 0) + 1);
    });

    clientes.forEach(cliente => {

        cliente.nome = [...cliente.jeitos].reduce((melhor, jeito) => jeito[1] > melhor[1] ? jeito : melhor)[0];
    });

    cadastroAdmin.forEach((linha, chave) => {

        if(!clientes.has(chave)) clientes.set(chave, { chave, nome: linha.nome, itens: [], jeitos: new Map(), cadastro: null });

        clientes.get(chave).cadastro = linha;
    });

    clientesCadastroAdmin =
        [...clientes.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}


function mostrarAvisoCadastro(texto){

    $("avisoCadastro").innerText = texto;

    $("avisoCadastro").hidden = !texto;
}


// o aviso de quando o cadastro não veio
function textoErroCadastro(){

    if(erroCadastroAdmin === "falta"){

        return "Falta criar a tabela clientes_cadastro no Supabase (o SQL que o Claude passou): dá para ver os clientes, mas não para salvar.";
    }

    return erroCadastroAdmin === "falhou"
        ? "Não foi possível ler o cadastro dos clientes. Confira a conexão e carregue de novo."
        : "";
}


async function carregarCadastroAdmin(){

    if(carregandoCadastroAdmin) return;

    carregandoCadastroAdmin = true;

    const botao = $("btnCarregarCadastro");

    botao.disabled = true;

    botao.innerText = "Carregando...";

    try{

        const [agenda, cadastro] = await Promise.all([buscarAgendaCadastro(), lerCadastroClientes()]);

        agendaCadastroAdmin = agenda;

        erroCadastroAdmin = cadastro.erro;

        cadastroAdmin = new Map(cadastro.linhas.map(linha => [chaveEmpresa(linha.nome), linha]));

        montarClientesCadastro();

        mostrarAvisoCadastro(textoErroCadastro());

        $("listaCadastroTudo").hidden = !$("editorCadastro").hidden;

        desenharListaCadastro();

    }catch(erro){

        console.error("Erro ao carregar os clientes:", erro);

        mostrarAvisoCadastro(`Erro ao carregar os clientes: ${erro?.message || erro}.`);

    }finally{

        carregandoCadastroAdmin = false;

        botao.disabled = false;

        botao.innerText = "🔍 Carregar de novo";
    }
}


// "12 agendamentos · último em 18/12/2026 · 3 locais"
function resumoClienteCadastro(cliente){

    const locais = locaisComCadastro(cliente.itens, cliente.cadastro).length;

    const ultimo = cliente.itens.find(item => item.data);

    return [
        cliente.itens.length
            ? pluralCadastro(cliente.itens.length, "agendamento", "agendamentos")
            : "sem agendamento",
        ultimo ? `último em ${dataBR(ultimo.data)}` : "",
        pluralCadastro(locais, "local", "locais")
    ].filter(Boolean).join(" · ");
}


function desenharListaCadastro(){

    const lista = $("listaCadastro");

    lista.innerHTML = "";

    const palavras = semAcento($("filtroCadastro").value).toUpperCase().split(/\s+/).filter(Boolean);

    const achados = clientesCadastroAdmin.filter(cliente => {

        const texto = semAcento(cliente.nome).toUpperCase();

        return palavras.every(palavra => texto.includes(palavra));
    });

    const comCadastro = clientesCadastroAdmin.filter(cliente => cliente.cadastro).length;

    $("contagemCadastro").innerText =
        `${pluralCadastro(clientesCadastroAdmin.length, "cliente", "clientes")}, ${comCadastro} com cadastro`;

    achados.slice(0, LIMITE_LISTA_CADASTRO).forEach(cliente => {

        const botao = criar("button", cliente.cadastro ? "cliente-cadastro com-cadastro" : "cliente-cadastro");

        botao.type = "button";

        botao.dataset.chave = cliente.chave;

        botao.append(
            criar("strong", "", cliente.nome),
            criar("small", "", resumoClienteCadastro(cliente)),
            criar("span", "selo-cadastro", cliente.cadastro ? "📇 Com cadastro" : "Só o histórico")
        );

        botao.addEventListener("click", () => abrirEditorCadastro(cliente));

        lista.appendChild(botao);
    });

    if(!achados.length){

        lista.appendChild(criar("p", "dica-admin", "Nenhum cliente com esse nome."));

    }else if(achados.length > LIMITE_LISTA_CADASTRO){

        lista.appendChild(
            criar("p", "dica-admin", `Mostrando ${LIMITE_LISTA_CADASTRO} de ${achados.length}: pesquise para achar os outros.`)
        );
    }
}


// cadastrar um cliente que ainda não tem agendamento
function novoClienteCadastro(){

    abrirEditorCadastro({ chave: "", nome: "", itens: [], jeitos: new Map(), cadastro: null, novo: true });
}


// o cadastro salvo ou apagado entra na lista (cadastro null = apagado)
function trocarCadastroNaLista(cliente, cadastro){

    if(cliente.chave) cadastroAdmin.delete(cliente.chave);

    if(cadastro) cadastroAdmin.set(chaveEmpresa(cadastro.nome), cadastro);

    montarClientesCadastro();

    desenharListaCadastro();

    return clientesCadastroAdmin.find(outro => outro.chave === chaveEmpresa(cadastro?.nome || cliente.nome)) || null;
}
