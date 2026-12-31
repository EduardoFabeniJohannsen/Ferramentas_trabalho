// ======================================
// ADMIN - HISTÓRICO DE USO (DADOS E CONTAS)
// ======================================
// Busca o histórico de uso (tabela uso_site, gravada por uso-registro.js em toda página; só o admin lê) e faz as contas, sem tela: por usuário (dias com uso, tempo usando, páginas abertas, cliques, a página mais usada, o último uso e os aparelhos usados), por página, os botões mais usados, o dia a dia e o tempo para abrir de cada página (a mediana e o tempo em que 9 de 10 abrem). Todos os usuários: só as colunas leves (sem os botões); um usuário escolhido: tudo dele. Nos dois, o código do aparelho de cada página aberta (o filtro de aparelho, admin-uso-aparelhos.js).
//
// Sem a tabela (SQL não rodado), a seção avisa e não registra erro: é o
// esperado até o SQL rodar. Sem as colunas do tempo para abrir (SQL
// tempo-abertura) ou sem a do código do aparelho (SQL uso-aparelho), busca
// sem elas e a tabela do tempo ou a caixa do aparelho avisa.

const TABELA_USO_SITE = "uso_site";

const COLUNAS_USO_LEVES = "id, usuario, email, pagina, aberta_em, atualizado_em, segundos_ativo, total_cliques";

const COLUNAS_USO_TUDO = `${COLUNAS_USO_LEVES}, cliques, aparelho`;

// o tempo para abrir (ms desde o clique no link): até aparecer e até os dados na tela
const COLUNAS_USO_TEMPOS = "ms_mostrou, ms_pronta";

// o código do aparelho ("A3F9C2", o mesmo do 📱 Aparelhos): o banco grava em cada página aberta
const COLUNA_USO_APARELHO = "codigo_aparelho";

const LIMITE_USO_SITE = configuracao("LIMITE_USO_SITE");

const LIMITE_BOTOES_USO_TELA = 30;

let usoSite = [];

let carregandoUso = true;

let falhaUso = "";

let usoCortado = false;

let buscaUsoAtual = 0;

// o banco ainda não tem as colunas do tempo para abrir (SQL tempo-abertura não rodado)
let temposUsoFaltando = false;

// o banco ainda não tem a coluna do código do aparelho (SQL uso-aparelho não rodado)
let aparelhoUsoFaltando = false;

// "hoje" ou o número de dias ("7", "30", "90"), contando hoje
let periodoUso = "hoje";


function inicioPeriodoUso(periodo, agora = new Date()){

    const dias = periodo === "hoje" ? 0 : Number(periodo) - 1;

    return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - dias).toISOString();
}


function tabelaUsoFaltando(erro){

    return erro?.code === "42P01" || erro?.code === "PGRST205";
}


function mensagemFalhaUso(erro){

    if(tabelaUsoFaltando(erro)) return "O histórico de uso ainda não existe: rode o SQL no Supabase.";

    if(erro?.code === "42501") return "Sem permissão para ver o histórico de uso. Confira o SQL no Supabase.";

    return "Não foi possível carregar o histórico de uso (verifique a conexão).";
}


function visitaDaLinha(linha){

    return {
        usuario: linha.usuario,
        email: linha.email || "",
        pagina: linha.pagina || "",
        abertaEm: linha.aberta_em,
        ateEm: linha.atualizado_em || linha.aberta_em,
        segundos: Number(linha.segundos_ativo) || 0,
        cliques: Number(linha.total_cliques) || 0,
        botoes: Array.isArray(linha.cliques) ? linha.cliques : [],
        aparelho: linha.aparelho || "",
        // sem a coluna no banco, nenhuma página tem o código
        codigoAparelho: aparelhoUsoFaltando ? "" : String(linha.codigo_aparelho || ""),
        msMostrou: Number(linha.ms_mostrou) || 0,
        msPronta: Number(linha.ms_pronta) || 0
    };
}


// o erro é de uma coluna que depende de SQL novo e ainda não estava marcada: marca (a próxima
// busca vai sem ela) e diz true
function marcarColunaUsoFaltando(erro){

    if(erro?.code !== "42703") return false;

    const mensagem = String(erro?.message || "");

    if(!temposUsoFaltando && /ms_(mostrou|pronta)/.test(mensagem)) return (temposUsoFaltando = true);

    if(!aparelhoUsoFaltando && mensagem.includes(COLUNA_USO_APARELHO)) return (aparelhoUsoFaltando = true);

    return false;
}


// o período (e o usuário escolhido), do mais recente para o mais antigo
function consultaUso(usuario){

    const colunas = [
        usuario ? COLUNAS_USO_TUDO : COLUNAS_USO_LEVES,
        temposUsoFaltando ? "" : COLUNAS_USO_TEMPOS,
        aparelhoUsoFaltando ? "" : COLUNA_USO_APARELHO
    ];

    let consulta =
        supabaseClient
            .from(TABELA_USO_SITE)
            .select(colunas.filter(Boolean).join(", "))
            .gte("aberta_em", inicioPeriodoUso(periodoUso));

    if(usuario) consulta = consulta.eq("usuario", usuario);

    return consulta
        .order("aberta_em", { ascending: false })
        .order("id");
}


// de 1000 em 1000 (lerTodasAsLinhas, banco.js), até LIMITE_USO_SITE; sem as colunas do tempo para
// abrir ou sem a do aparelho no banco, de novo sem elas (cada volta marca uma: no máximo 3 buscas)
async function lerUsoSite(usuario){

    for(;;){

        try{

            return await lerTodasAsLinhas(() => consultaUso(usuario), { limite: LIMITE_USO_SITE });

        }catch(erro){

            if(!marcarColunaUsoFaltando(erro)) throw erro;
        }
    }
}


async function carregarUsoSite(){

    const busca = ++buscaUsoAtual;

    const usuario = $("filtroUsoUsuario").value;

    carregandoUso = true;

    falhaUso = "";

    desenharUsoSite();

    try{

        const linhas = await lerUsoSite(usuario);

        if(busca !== buscaUsoAtual) return;

        usoSite = linhas.map(visitaDaLinha);

        usoCortado = linhas.length >= LIMITE_USO_SITE;

    }catch(erro){

        if(busca !== buscaUsoAtual) return;

        if(!tabelaUsoFaltando(erro)) console.error("[admin] Falha ao carregar o histórico de uso:", erro);

        usoSite = [];

        falhaUso = mensagemFalhaUso(erro);
    }

    carregandoUso = false;

    desenharUsoSite();
}


// ======================================
// CONTAS
// ======================================

// Map na ordem em que cada chave apareceu
function agruparUso(lista, chaveDe){

    const grupos = new Map();

    lista.forEach(item => {

        const chave = chaveDe(item);

        if(!grupos.has(chave)) grupos.set(chave, []);

        grupos.get(chave).push(item);
    });

    return grupos;
}


// o dia no horário do computador: "2026-12-14"
function diaDaVisita(visita){

    const data = new Date(visita.abertaEm);

    return [
        data.getFullYear(),
        String(data.getMonth() + 1).padStart(2, "0"),
        String(data.getDate()).padStart(2, "0")
    ].join("-");
}


function somarUso(visitas){

    return {
        visitas: visitas.length,
        segundos: visitas.reduce((total, visita) => total + visita.segundos, 0),
        cliques: visitas.reduce((total, visita) => total + visita.cliques, 0),
        dias: new Set(visitas.map(diaDaVisita)).size,
        ultimo: visitas.reduce((maior, visita) => visita.ateEm > maior ? visita.ateEm : maior, "")
    };
}


// a página com mais tempo usando
function paginaMaisUsada(visitas){

    const [maior] =
        [...agruparUso(visitas, visita => visita.pagina)]
            .map(([pagina, delas]) => ({ pagina, segundos: somarUso(delas).segundos }))
            .sort((a, b) => b.segundos - a.segundos);

    return maior?.pagina || "";
}


function nomeUsuarioUso(id, email){

    return usuarioDoLogin(perfisAdmin.find(perfil => perfil.id === id)?.email || email) || id;
}


// todo usuário ativo (quem não usou também, no fim) e quem usou sem perfil
function usoPorUsuario(visitas){

    const grupos = agruparUso(visitas, visita => visita.usuario);

    const ids = new Set([
        ...perfisAdmin.filter(perfil => perfil.ativo !== false).map(perfil => perfil.id),
        ...grupos.keys()
    ]);

    return [...ids]
        .map(id => {

            const deles = grupos.get(id) || [];

            return {
                id,
                nome: nomeUsuarioUso(id, deles[0]?.email),
                ...somarUso(deles),
                maisUsada: paginaMaisUsada(deles),
                // admin-uso-aparelhos.js: os aparelhos que a pessoa usou no período
                codigos: codigosAparelhosUso(deles)
            };
        })
        .sort((a, b) =>
            b.segundos - a.segundos ||
            b.visitas - a.visitas ||
            a.nome.localeCompare(b.nome, "pt-BR")
        );
}


// mais tempo primeiro; parte = do tempo todo
function usoPorPagina(visitas){

    const total = somarUso(visitas).segundos;

    return [...agruparUso(visitas, visita => visita.pagina)]
        .map(([pagina, delas]) => {

            const soma = somarUso(delas);

            return { pagina, ...soma, parte: total ? soma.segundos / total : 0 };
        })
        .sort((a, b) => b.segundos - a.segundos || b.visitas - a.visitas);
}


// o mesmo botão (página, função e texto) somado em todas as visitas
function botoesMaisUsados(visitas){

    const botoes = new Map();

    visitas.forEach(visita => {

        visita.botoes.forEach(botao => {

            const funcao = String(botao?.funcao || "");

            const rotulo = String(botao?.rotulo || "");

            const chave = `${visita.pagina}|${funcao}|${rotulo}`;

            const item = botoes.get(chave) || { pagina: visita.pagina, funcao, rotulo, vezes: 0 };

            item.vezes += Number(botao?.vezes) || 0;

            botoes.set(chave, item);
        });
    });

    return [...botoes.values()]
        .sort((a, b) => b.vezes - a.vezes || a.rotulo.localeCompare(b.rotulo, "pt-BR"))
        .slice(0, LIMITE_BOTOES_USO_TELA);
}


// o dia mais recente primeiro; dentro do dia, como veio (a mais recente primeiro)
function usoDiaADia(visitas){

    return [...agruparUso(visitas, diaDaVisita)]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([dia, doDia]) => ({ dia, ...somarUso(doDia), lista: doDia }));
}


// ======================================
// TEMPO PARA ABRIR
// ======================================

// o valor de uma medida de verdade ("9 de 10 abrem em até"): a posição arredondada para cima
function percentilUso(ordenados, fracao){

    return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.ceil(fracao * ordenados.length) - 1))];
}


// a mediana e o tempo em que 9 de 10 abrem (null sem nenhuma medida)
function resumoTemposUso(valores){

    const ordenados = valores.filter(valor => valor > 0).sort((a, b) => a - b);

    if(!ordenados.length) return null;

    return { mediana: percentilUso(ordenados, 0.5), noventa: percentilUso(ordenados, 0.9) };
}


// por página, só as visitas medidas; a mais aberta primeiro
function temposAberturaPorPagina(visitas){

    const medidas = visitas.filter(visita => visita.msMostrou || visita.msPronta);

    return [...agruparUso(medidas, visita => visita.pagina)]
        .map(([pagina, delas]) => ({
            pagina,
            medidas: delas.length,
            mostrou: resumoTemposUso(delas.map(visita => visita.msMostrou)),
            pronta: resumoTemposUso(delas.map(visita => visita.msPronta))
        }))
        .sort((a, b) => b.medidas - a.medidas || a.pagina.localeCompare(b.pagina));
}
