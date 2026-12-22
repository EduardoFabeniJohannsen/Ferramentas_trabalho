// ======================================
// ADMIN - NOMES DOS CLIENTES
// ======================================
// Seção 🏷️ Nomes dos clientes do Admin: o 🔍 lê a agenda inteira (admin-clientes-dados.js) e mostra um cartão para cada grupo de nomes que podem ser o mesmo cliente (admin-clientes-grupos.js: 🟢 mesmo nome, 🟡 parecido, 🔵 mesma marca), com quantos agendamentos e o último dia de cada jeito de escrever. O nome correto já vem com o mais usado: escolha outro ou digite. Vêm marcados para mudar só os da família do correto (na 🔵, os outros ficam para você marcar); o nome desmarcado fica como está. ✅ Padronizar pede confirmação, troca o nome em todos os agendamentos daquele jeito, avisa quem está com a agenda aberta e mostra o ↩️ Desfazer. 🚫 Não são o mesmo cliente esconde o grupo (guardado só neste navegador; "Mostrar os ignorados" traz de volta). ✋ Juntar à mão monta o grupo de dois nomes que a conta não juntou. A pesquisa filtra pelos nomes.

// os grupos escondidos pelo 🚫 (o id de cada um: os nomes dele)
const CHAVE_IGNORADOS_CLIENTES = "adminClientesIgnorados";

// os agendamentos do último 🔍 (null = ainda não procurou)
let linhasClientesAdmin = null;

let nomesClientesAdmin = [];

let gruposClientesAdmin = [];

// o ✋ juntado à mão: fica em cima até padronizar ou fechar
let grupoManualClientesAdmin = null;

// o último ✅ Padronizar, para o ↩️ Desfazer
let desfazerClientesAdmin = null;

// gravando: os outros botões esperam
let gravandoClientesAdmin = false;

// cada cartão tem os seus botões de escolher o correto
let cartoesClientesAdmin = 0;


const pluralClientes = (quantos, palavra) => `${quantos} ${palavra}${quantos === 1 ? "" : "s"}`;


function ignoradosClientes(){

    const lista = lerLocalJSON(CHAVE_IGNORADOS_CLIENTES, []);

    return Array.isArray(lista) ? lista : [];
}


// o nome como aparece no cartão: o espaço sobrando não se vê, então é escrito
function rotuloNomeCliente(nome){

    return nome === nomeLimpoCliente(nome) ? nome : `${nomeLimpoCliente(nome)} (com espaço sobrando)`;
}


// ======================================
// PROCURAR E DESENHAR
// ======================================

async function procurarNomesClientes(){

    const botao = $("btnProcurarClientes");

    botao.disabled = true;

    $("contagemClientes").innerText = "Lendo a agenda...";

    try{

        linhasClientesAdmin = await buscarClientesAgenda();

    }catch(erro){

        console.error("Erro ao ler os clientes da agenda:", erro);

        $("contagemClientes").innerText = "Não foi possível ler a agenda.";

        return;

    }finally{

        botao.disabled = false;
    }

    nomesClientesAdmin = contarNomesClientes(linhasClientesAdmin);

    gruposClientesAdmin = gruposNomesClientes(nomesClientesAdmin);

    botao.innerText = "↻ Procurar de novo";

    $("ferramentasClientes").hidden = false;

    // as sugestões do ✋ Juntar à mão
    $("listaNomesClientesAdmin").replaceChildren(
        ...[...new Set(nomesClientesAdmin.map(info => nomeLimpoCliente(info.nome)))]
            .sort((a, b) => a.localeCompare(b))
            .map(nome => {

                const opcao = criar("option");

                opcao.value = nome;

                return opcao;
            })
    );

    desenharNomesClientes();
}


// 🟢 primeiro (é certo que são o mesmo), depois 🟡 e 🔵; cada um pelo nome
const ordemGrupoClientes = (grupo) => grupo.mesmoNome ? 0 : grupo.marca ? 2 : 1;
function desenharNomesClientes(){

    if(!linhasClientesAdmin) return;

    const busca = semAcento($("filtroClientes").value).toLowerCase().trim();

    const ignorados = new Set(ignoradosClientes());

    const comIgnorados = $("mostrarIgnoradosClientes").checked;

    const visiveis = gruposClientesAdmin
        .filter(grupo => comIgnorados || !ignorados.has(grupo.id))
        .filter(grupo => !busca || grupo.nomes.some(info => semAcento(info.nome).toLowerCase().includes(busca)))
        .sort((a, b) => ordemGrupoClientes(a) - ordemGrupoClientes(b) || a.sugerido.localeCompare(b.sugerido));

    const quantosIgnorados = gruposClientesAdmin.filter(grupo => ignorados.has(grupo.id)).length;

    $("contagemClientes").innerText = [
        `${pluralClientes(nomesClientesAdmin.length, "nome")} na agenda`,
        `${pluralClientes(gruposClientesAdmin.length - quantosIgnorados, "grupo")} para conferir`,
        quantosIgnorados ? `${quantosIgnorados} ignorado${quantosIgnorados === 1 ? "" : "s"}` : ""
    ].filter(Boolean).join(" · ");

    const cartoes = [
        ...(grupoManualClientesAdmin ? [criarCartaoClientes(grupoManualClientesAdmin, false)] : []),
        ...visiveis.map(grupo => criarCartaoClientes(grupo, ignorados.has(grupo.id)))
    ];

    const vazio = busca ? "Nenhum grupo com esse nome." : "Nenhum nome parecido: os clientes da agenda estão padronizados.";

    $("gruposClientes").replaceChildren(...(cartoes.length ? cartoes : [criar("p", "dica-admin", vazio)]));
}


// um cartão: os nomes (escolher o correto, marcar os que mudam), o nome
// correto para editar e os botões
function criarCartaoClientes(grupo, ignorado){

    const numero = ++cartoesClientesAdmin;

    const cartao = criar("div", `grupo-clientes${ignorado ? " grupo-clientes-ignorado" : ""}`);

    const [rotuloTag, classeTag] =
        grupo.manual ? ["✋ Juntado à mão", "tag-manual"]
            : grupo.mesmoNome ? ["🟢 Mesmo nome", "tag-mesmo"]
                : grupo.marca ? [`🔵 Mesma marca: ${grupo.marca}`, "tag-marca"]
                    : ["🟡 Parecido", "tag-parecido"];

    const topo = criar("div", "grupo-clientes-topo");

    topo.append(criar("strong", "", grupo.sugerido), criar("span", `tag-clientes ${classeTag}`, rotuloTag));

    const correto = criar("input", "correto-clientes");

    correto.type = "text";

    correto.autocomplete = "off";

    correto.value = grupo.sugerido;

    correto.setAttribute("aria-label", "Nome correto");

    const linhas = grupo.nomes.map(info => {

        const linha = criar("tr");

        const escolher = criar("input");

        escolher.type = "radio";

        escolher.name = `correto-clientes-${numero}`;

        escolher.title = "Este é o nome correto";

        const mudar = criar("input");

        mudar.type = "checkbox";

        // vem marcado quem é da família do correto sugerido (o mais usado)
        mudar.checked = info.familia === grupo.nomes[0].familia;

        mudar.title = "Mudar este nome para o correto (desmarcado: fica como está)";

        const celula = (filho) => {

            const td = criar("td");

            td.append(filho);

            return td;
        };

        linha.append(
            celula(escolher),
            criar("td", "nome-clientes", rotuloNomeCliente(info.nome)),
            criar("td", "", pluralClientes(info.quantos, "agendamento")),
            criar("td", "", info.ultimo ? `último ${dataBR(info.ultimo)}` : "sem data"),
            celula(mudar)
        );

        // escolher o correto marca a família dele e desmarca as outras
        escolher.addEventListener("change", () => {

            correto.value = nomeLimpoCliente(info.nome);

            linhas.forEach(item => { item.mudar.checked = item.info.familia === info.familia; });

            atualizar();
        });

        mudar.addEventListener("change", () => atualizar());

        return { info, linha, escolher, mudar };
    });

    const tabela = criar("table", "tabela-admin tabela-grupo-clientes");

    tabela.append(...linhas.map(item => item.linha));

    const padronizar = criar("button", "btn-padronizar-clientes");

    padronizar.type = "button";

    const ignorar = criar("button", "", grupo.manual ? "✖ Fechar" : ignorado ? "👁️ Voltar a mostrar" : "🚫 Não são o mesmo cliente");

    ignorar.type = "button";

    const rotuloCorreto = criar("label", "rotulo-correto-clientes", "Nome correto: ");

    rotuloCorreto.append(correto);

    const acoes = criar("div", "grupo-clientes-acoes");

    acoes.append(rotuloCorreto, padronizar, ignorar);

    cartao.append(topo, tabela, acoes);

    // o que muda com o correto e as marcações de agora
    const mudancas = () => {

        const nome = nomeLimpoCliente(correto.value);

        const marcados = linhas.filter(item => item.mudar.checked).map(item => item.info.nome);

        return { nome, mudam: nome ? nomesQueMudam(grupo, marcados, nome) : [] };
    };

    function atualizar(){

        const { nome, mudam } = mudancas();

        linhas.forEach(item => {

            const certo = item.info.nome === nome;

            item.escolher.checked = nomeLimpoCliente(item.info.nome) === nome;

            item.mudar.disabled = certo;

            item.linha.classList.toggle("nome-clientes-certo", certo);

            item.linha.classList.toggle("nome-clientes-fica", !certo && !item.mudar.checked);
        });

        const total = mudam.reduce((soma, info) => soma + info.quantos, 0);

        padronizar.innerText = `✅ Padronizar ${pluralClientes(total, "agendamento")}`;

        padronizar.disabled = !mudam.length;
    }

    correto.addEventListener("input", atualizar);

    padronizar.addEventListener("click", () => {

        const { nome, mudam } = mudancas();

        if(mudam.length) padronizarGrupoClientes(grupo, nome, mudam);
    });

    ignorar.addEventListener("click", () => {

        if(grupo.manual) fecharGrupoManualClientes();

        else marcarIgnoradoClientes(grupo, !ignorado);
    });

    atualizar();

    return cartao;
}


// ======================================
// PADRONIZAR, DESFAZER, IGNORAR E JUNTAR
// ======================================

function mostrarAvisoClientes(texto){

    $("textoAvisoClientes").innerText = texto;

    $("btnDesfazerClientes").hidden = !desfazerClientesAdmin;

    $("avisoClientes").hidden = false;
}


async function padronizarGrupoClientes(grupo, correto, mudam){

    if(gravandoClientesAdmin) return;

    const total = mudam.reduce((soma, info) => soma + info.quantos, 0);

    const lista = mudam.map(info => `• ${rotuloNomeCliente(info.nome)} (${info.quantos}) → ${correto}`).join("\n");

    if(!confirm(`Padronizar ${pluralClientes(total, "agendamento")} para "${correto}"?\n\n${lista}\n\nO 📜 Histórico da agenda guarda cada mudança.`)) return;

    gravandoClientesAdmin = true;

    const desfazer = { correto, clientes: [], contratos: [] };

    let texto = "";

    try{

        const mudou = await padronizarNomesBanco(mudam.map(info => info.nome), correto, linhasClientesAdmin, desfazer);

        texto = mudou
            ? `✅ ${pluralClientes(mudou, "agendamento")} agora com "${correto}".`
            : "Nenhum agendamento mudou: confira se este login pode editar a agenda.";

    }catch(erro){

        console.error("Erro ao padronizar os nomes:", erro);

        texto = `Erro ao padronizar: ${erro?.message || erro}.`;

    }finally{

        gravandoClientesAdmin = false;
    }

    desfazerClientesAdmin = desfazer.clientes.length || desfazer.contratos.length ? desfazer : null;

    if(desfazerClientesAdmin) avisarAgendaMudou();

    if(grupo.manual) grupoManualClientesAdmin = null;

    mostrarAvisoClientes(texto);

    await procurarNomesClientes();
}


async function desfazerNomesClientes(){

    if(!desfazerClientesAdmin || gravandoClientesAdmin) return;

    gravandoClientesAdmin = true;

    let texto = "";

    try{

        await desfazerPadronizacaoBanco(desfazerClientesAdmin);

        desfazerClientesAdmin = null;

        texto = "↩️ Desfeito: os nomes voltaram a ser como eram.";

        avisarAgendaMudou();

    }catch(erro){

        console.error("Erro ao desfazer:", erro);

        texto = `Erro ao desfazer: ${erro?.message || erro}.`;

    }finally{

        gravandoClientesAdmin = false;
    }

    mostrarAvisoClientes(texto);

    await procurarNomesClientes();
}


// 🚫 esconde (ignorar = true) ou 👁️ volta a mostrar
function marcarIgnoradoClientes(grupo, ignorar){

    const outros = ignoradosClientes().filter(id => id !== grupo.id);

    gravarLocalJSON(CHAVE_IGNORADOS_CLIENTES, ignorar ? [...outros, grupo.id] : outros);

    desenharNomesClientes();
}


function juntarNomesClientes(){

    if(!linhasClientesAdmin) return;

    const [nomeA, nomeB] = ["juntarClienteA", "juntarClienteB"].map(id => $(id).value.trim());

    if(!nomeA || !nomeB) return mostrarToast("Escolha os dois nomes para juntar.", true);

    const grupo = grupoManualClientes(nomesClientesAdmin, nomeA, nomeB);

    if(!grupo) return mostrarToast("Esses nomes não estão na agenda, ou são o mesmo jeito de escrever.", true);

    grupoManualClientesAdmin = grupo;

    $("juntarClienteA").value = "";

    $("juntarClienteB").value = "";

    desenharNomesClientes();
}


function fecharGrupoManualClientes(){

    grupoManualClientesAdmin = null;

    desenharNomesClientes();
}
