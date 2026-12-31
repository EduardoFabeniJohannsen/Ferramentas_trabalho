// ======================================
// AGENDA - HISTÓRICO: OS DADOS
// ======================================
// Busca o 📜 Histórico no banco (tabela agendamentos_log, que o próprio banco grava por um gatilho na tabela agendamentos; só o admin lê) com os filtros da janela: ação, quem (e-mail do login; "-" = sem login), período, busca (nº do agendamento, ou cliente e máquina) e só um agendamento. De 100 em 100 ("Carregar mais"); a resposta de uma busca antiga é ignorada. Também a lista do "Quem" (os logins do Admin) e os nomes dos aparelhos (tabela dispositivos, a do 📱 Aparelhos do Admin), para dizer em qual aparelho do login foi feita cada mudança. Sem a tabela (SQL não rodado), avisa o que falta. A tela fica em agenda-historico.js. Carregar depois de agenda-historico-texto.js.
//
// O código do aparelho de cada registro (codigo_aparelho) o banco grava desde 31/12/2026; antes
// disso, e antes do SQL, o registro não tem e mostra só o login.

const TABELA_HISTORICO = "agendamentos_log";

const PAGINA_HISTORICO = configuracao("PAGINA_HISTORICO");

// os registros na tela e o que falta saber
const historico = {
    registros: [],
    temMais: false,
    // só o histórico deste agendamento (aberto pelo 📜 do formulário)
    agendamentoId: "",
    // o período de antes do "Só este" (o "Ver todos" volta para ele)
    periodoAntes: "",
    // conta as buscas: a resposta de uma busca antiga é ignorada
    busca: 0,
    quemCarregado: false,
    // "usuário|código" -> o nome do aparelho no 📱 Aparelhos (sem nome, o tipo); busca de novo a
    // cada vez que o 📜 abre (o admin pode ter dado um nome)
    aparelhos: new Map()
};

let timerBuscaHistorico = null;


// a tabela ainda não existe no banco (SQL não rodado)
function faltaTabelaHistorico(erro){

    return ["42P01", "PGRST205"].includes(erro?.code) || /agendamentos_log/.test(String(erro?.message || ""));
}


// ---------- buscar no banco ----------

function consultaHistorico(inicio){

    let consulta =
        supabaseClient
            .from(TABELA_HISTORICO)
            .select("*")
            .order("quando", { ascending: false })
            .order("id", { ascending: false })
            .range(inicio, inicio + PAGINA_HISTORICO - 1);

    const acao = $("historicoAcao").value;

    const quem = $("historicoQuem").value;

    const dias = Number($("historicoPeriodo").value) || 0;

    // "#123" ou "123": o número do agendamento; senão cliente ou máquina
    const texto = $("historicoBusca").value.trim().replace(/^#/, "");

    if(historico.agendamentoId) consulta = consulta.eq("agendamento_id", historico.agendamentoId);

    if(acao) consulta = consulta.eq("acao", acao);

    if(quem) consulta = consulta.eq("email", quem === "-" ? "" : quem);

    if(dias) consulta = consulta.gte("quando", new Date(Date.now() - dias * 86400000).toISOString());

    if(/^\d+$/.test(texto)){

        consulta = consulta.eq("agendamento_id", texto);

    }else if(texto){

        // vírgula, parênteses e aspas quebram o filtro "ou" do Supabase
        const limpo = texto.replace(/[,()"*\\:]/g, " ").trim();

        if(limpo) consulta = consulta.or(`cliente.ilike.*${limpo}*,plataforma.ilike.*${limpo}*`);
    }

    return consulta;
}


// mais = continua de onde parou ("Carregar mais")
async function carregarHistorico(mais = false){

    const busca = ++historico.busca;

    const inicio = mais ? historico.registros.length : 0;

    if(!mais){

        historico.registros = [];

        mostrarAvisoHistorico("Carregando...");
    }

    $("btnMaisHistorico").disabled = true;

    let data, error;

    try{

        ({ data, error } = await consultaHistorico(inicio));

    }catch(erro){

        error = erro;
    }

    if(busca !== historico.busca) return;

    $("btnMaisHistorico").disabled = false;

    if(error){

        console.error("[agenda] Falha ao carregar o histórico:", detalhesErro(error));

        mostrarAvisoHistorico(
            faltaTabelaHistorico(error)
                ? "O histórico ainda não existe no banco: falta rodar o SQL do histórico no Supabase. Depois disso, tudo o que mudar na agenda passa a ficar registrado aqui."
                : "Falha ao carregar o histórico. Tente de novo."
        );

        historico.temMais = false;

        atualizarRodapeHistorico();

        return;
    }

    const linhas = Array.isArray(data) ? data : [];

    historico.registros = mais ? [...historico.registros, ...linhas] : linhas;

    historico.temMais = linhas.length === PAGINA_HISTORICO;

    desenharHistorico();
}


// a lista do "Quem": os logins do Admin (e quem já aparece no histórico)
async function carregarQuemHistorico(){

    if(historico.quemCarregado) return;

    let emails = [];

    try{

        const { data, error } = await supabaseClient.from("perfis").select("email");

        if(error) throw error;

        emails = (data || []).map(perfil => perfil.email).filter(Boolean);

        historico.quemCarregado = true;

    }catch(erro){

        console.error("[agenda] Falha ao carregar os logins do histórico:", detalhesErro(erro));
    }

    preencherQuemHistorico(emails);
}


// os nomes dos aparelhos de cada login; na falha, o histórico mostra só o código
async function carregarAparelhosHistorico(){

    try{

        const { data, error } = await consultarBanco(() => supabaseClient.from("dispositivos").select("usuario, chave_hash, nome, aparelho"));

        if(error) throw error;

        historico.aparelhos = new Map((data || []).map(item => [
            `${item.usuario}|${String(item.chave_hash || "").slice(0, 6).toUpperCase()}`,
            item.nome || item.aparelho || ""
        ]));

    }catch(erro){

        console.error("[agenda] Falha ao carregar os aparelhos do histórico:", detalhesErro(erro));
    }

    if(historico.registros.length) desenharHistorico();
}


function preencherQuemHistorico(emails){

    const select = $("historicoQuem");

    const escolhido = select.value;

    const todos =
        [...new Set([...emails, ...historico.registros.map(registro => registro.email).filter(Boolean), escolhido].filter(item => item && item !== "-"))]
            .sort((a, b) => a.localeCompare(b, "pt-BR"));

    select.innerHTML = "";

    select.appendChild(new Option("Todos", ""));

    todos.forEach(email => select.appendChild(new Option(email, email)));

    select.appendChild(new Option("Sem login (SQL ou servidor)", "-"));

    select.value = escolhido;
}
