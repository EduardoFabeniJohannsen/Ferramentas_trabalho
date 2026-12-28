// ======================================
// AGENDA - PESQUISA
// ======================================
// Pesquisa 🔍 da barra por endereço, cliente (ou nome do local), patrimônio, nº da proposta, card e
// ficha de locação (o número, "aguardando csc" e "bid"); todas as palavras precisam aparecer. Também
// busca no banco os agendamentos de antes dos DIAS_PASSADOS_AGENDA (até 200, marcados com `antigo`,
// somem ao limpar). Esc ou × limpa. Carregar antes de agenda-init.js.
//
// Na coleta com mais de um contrato, acha a proposta e a ficha de cada um nos já carregados; nos
// antigos, o banco procura só nas colunas (a proposta e a ficha de cima). Se o banco recusar a
// pesquisa com a proposta, o card e a ficha (coluna de outro tipo), pesquisa sem eles.
//
// Pesquisando, os filtros de data e de status e o modo não escondem nada (tipo e transportadora
// continuam valendo).

const LIMITE_BUSCA_ANTIGOS = configuracao("LIMITE_BUSCA_ANTIGOS");

// onde o banco procura os antigos
const COLUNAS_BUSCA_ANTIGOS = [
    "cliente", "origem_nome", "origem_endereco", "destino_nome", "destino_endereco", "plataforma", "plataforma_recolha"
];

// o nº da proposta, o card e a ficha
const COLUNAS_BUSCA_NUMEROS = ["proposta", "card", "ficha_locacao"];

// true = o banco recusou a pesquisa com eles: as próximas vão sem
let buscaSemNumeros = false;

let timerBuscaAgenda = null;

// descarta resposta antiga se digitou de novo enquanto buscava
let cargaBuscaAgenda = 0;


// palavras digitadas, sem acento e em minúsculo
function palavrasBuscaAgenda(){

    return semAcentoMinusculo($("buscaAgenda")?.value)
        .split(/\s+/)
        .filter(Boolean);
}


function buscandoAgenda(){

    return palavrasBuscaAgenda().length > 0;
}


// todas as palavras precisam aparecer em algum dos campos
function itemCombinaBusca(item){

    const texto =
        semAcentoMinusculo(
            [
                // com os clientes dos outros contratos da coleta (agenda-contratos.js)
                textoClientesAgendamento(item),
                item.origemNome,
                item.origemEndereco,
                item.destinoNome,
                item.destinoEndereco,
                item.plataforma,
                item.plataformaRecolha,
                // as propostas de todos os contratos da coleta
                textoPropostasAgendamento(item),
                item.card,
                // a ficha de locação de cada contrato (ou "aguardando csc") e "bid" (agenda-ficha-locacao.js)
                textoBuscaFicha(item)
            ].join(" ")
        );

    return palavrasBuscaAgenda().every(palavra => texto.includes(palavra));
}


// tira da lista o que veio de pesquisas anteriores
function removerAntigosBusca(){

    agendamentos = agendamentos.filter(item => !item.antigo);
}


// os antigos (de antes do limite) com o termo em alguma dessas colunas
function consultarAntigosAgenda(colunas, padrao){

    return supabaseClient
        .from(TABELA_AGENDAMENTOS)
        .select("*")
        .lt("data", dataISO(-DIAS_PASSADOS_AGENDA))
        .is("excluido_em", null)
        .or(colunas.map(coluna => `${coluna}.ilike.${padrao}`).join(","))
        .order("data", { ascending: false })
        .limit(LIMITE_BUSCA_ANTIGOS);
}


// a pesquisa com a proposta, o card e a ficha; se o banco recusar e sem eles
// der certo, as próximas já vão sem eles
async function pesquisarAntigosAgenda(padrao){

    if(buscaSemNumeros) return consultarAntigosAgenda(COLUNAS_BUSCA_ANTIGOS, padrao);

    const resposta =
        await consultarAntigosAgenda([...COLUNAS_BUSCA_ANTIGOS, ...COLUNAS_BUSCA_NUMEROS], padrao);

    if(!resposta.error) return resposta;

    const semNumeros = await consultarAntigosAgenda(COLUNAS_BUSCA_ANTIGOS, padrao);

    if(!semNumeros.error){

        buscaSemNumeros = true;

        console.warn("[agenda] A pesquisa dos antigos segue sem a proposta, o card e a ficha:", detalhesErro(resposta.error));
    }

    return semNumeros;
}


// agendamentos de antes do limite que combinam com a maior palavra
// (o resto das palavras o itemCombinaBusca confere na tela)
async function buscarAntigosAgenda(){

    const token = ++cargaBuscaAgenda;

    const palavras = palavrasBuscaAgenda();

    // vírgula e parênteses quebram o filtro .or() do Supabase
    const termo =
        palavras
            .map(palavra => palavra.replace(/[,()*%\\]/g, ""))
            .sort((a, b) => b.length - a.length)[0] || "";

    if(termo.length < 3){

        removerAntigosBusca();

        renderizarAgenda();

        return;
    }

    let linhas = [];

    try{

        const { data, error } = await pesquisarAntigosAgenda(`%${termo}%`);

        if(error) throw error;

        linhas = data;

    }catch(erro){

        console.error("[agenda] Falha na pesquisa:", detalhesErro(erro));

        if(token === cargaBuscaAgenda){

            mostrarToast("Falha ao pesquisar os agendamentos antigos", true);
        }
    }

    if(token !== cargaBuscaAgenda) return;

    removerAntigosBusca();

    const carregados = new Set(agendamentos.map(item => item.id));

    linhas
        .map(doBanco)
        .filter(item => !carregados.has(item.id))
        .forEach(item => {

            item.antigo = true;

            agendamentos.push(item);
        });

    if(linhas.length >= LIMITE_BUSCA_ANTIGOS){

        mostrarToast(
            `Mostrando os ${LIMITE_BUSCA_ANTIGOS} antigos mais recentes. Digite mais para refinar.`
        );
    }

    renderizarAgenda();
}


// digitando: filtra na hora o que já está na tela e, um pouco depois,
// busca os antigos no banco
function digitarBuscaAgenda(){

    $("btnLimparBusca").style.display = buscandoAgenda() ? "" : "none";

    renderizarAgenda();

    clearTimeout(timerBuscaAgenda);

    timerBuscaAgenda = setTimeout(buscarAntigosAgenda, 400);
}


function limparBuscaAgenda(){

    $("buscaAgenda").value = "";

    clearTimeout(timerBuscaAgenda);

    // invalida uma pesquisa que ainda esteja em andamento
    cargaBuscaAgenda++;

    $("btnLimparBusca").style.display = "none";

    removerAntigosBusca();

    renderizarAgenda();

    $("buscaAgenda").focus();
}
