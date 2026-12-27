// ======================================
// AGENDA - SÓ O QUE MUDOU
// ======================================
// A recarga ao vivo (agenda-tempo-real.js) e a volta para a aba trazem só os agendamentos que mudaram
// desde a última carga: pergunta ao banco o id e o updated_at de cada um (o gatilho
// agendamentos_atualizado muda o updated_at a cada gravação), baixa inteiros só os diferentes e tira
// da lista os que sumiram (lixeira, fora dos dias carregados ou sem acesso). Muitas mudanças
// (LIMITE_LINHAS_SINCRONIZAR) ou falha: carrega tudo (carregarAgenda). A abertura da página e o
// ↻ Atualizar sempre carregam tudo. Carregar depois de agenda-banco.js.
//
// Por que não o aviso levar os ids: assim vale para qualquer gravação (outras páginas, o Admin, a
// fila do aparelho, o próprio banco) e para o aviso perdido, sem mexer em quem avisa. A lista de ids
// e updated_at pesa umas 30 vezes menos que a agenda inteira (247 agendamentos: 14 KB contra 413 KB).

// mais que isso mudou: carregar tudo custa quase o mesmo e é uma consulta só
const LIMITE_LINHAS_SINCRONIZAR = 150;

// ids por consulta na leitura dos que mudaram (o endereço da consulta fica curto)
const IDS_POR_LEITURA_AGENDA = 100;

// as linhas como vieram do banco, por id: a base da comparação (última carga inteira e as
// sincronizações depois dela)
let linhasAgendaBanco = new Map();

// cargas inteiras terminadas: a sincronização que começou antes de uma delas é descartada
let cargasInteirasAgenda = 0;

let leituraSincronizarAgenda = 0;


// carregarAgenda (agenda-banco.js): a carga inteira, do banco ou da cópia do aparelho, vira a base
function guardarLinhasAgenda(linhas){

    linhasAgendaBanco = new Map(linhas.map(linha => [linha.id, linha]));

    cargasInteirasAgenda++;
}


// [{ id, updated_at }] de todos os agendamentos da janela, de 1000 em 1000
async function lerIndiceAgenda(){

    const tamanhoPagina = 1000;

    let indice = [];

    for(let inicio = 0; ; inicio += tamanhoPagina){

        const { data, error } =
            await comTempoLimite(
                naJanelaDaAgenda(supabaseClient.from(TABELA_AGENDAMENTOS).select("id, updated_at"))
                    .order("id")
                    .range(inicio, inicio + tamanhoPagina - 1),
                TEMPO_LIMITE_CARGA_MS
            );

        if(error) throw error;

        indice = indice.concat(data);

        if(data.length < tamanhoPagina) return indice;
    }
}


// os agendamentos inteiros desses ids (só os que continuam na janela)
async function lerLinhasAgenda(ids){

    let linhas = [];

    for(let inicio = 0; inicio < ids.length; inicio += IDS_POR_LEITURA_AGENDA){

        const { data, error } =
            await comTempoLimite(
                naJanelaDaAgenda(supabaseClient.from(TABELA_AGENDAMENTOS).select("*"))
                    .in("id", ids.slice(inicio, inicio + IDS_POR_LEITURA_AGENDA)),
                TEMPO_LIMITE_CARGA_MS
            );

        if(error) throw error;

        linhas = linhas.concat(data);
    }

    return linhas;
}


// no lugar do carregarAgenda na recarga ao vivo e na volta para a aba (recarregarAgenda(false, true))
async function sincronizarAgenda(){

    // sem base para comparar (a carga inteira não deu certo): carrega tudo
    if(!linhasAgendaBanco.size) return carregarAgenda();

    const esta = ++leituraSincronizarAgenda;

    const cargasAntes = cargasInteirasAgenda;

    let base;

    try{

        const indice = await lerIndiceAgenda();

        // sem updated_at não dá para comparar: baixa (no banco não acontece, a coluna é obrigatória)
        const mudaram =
            indice
                .filter(item => !item.updated_at || linhasAgendaBanco.get(item.id)?.updated_at !== item.updated_at)
                .map(item => item.id);

        if(mudaram.length > LIMITE_LINHAS_SINCRONIZAR) return carregarAgenda();

        const novas = await lerLinhasAgenda(mudaram);

        // outra sincronização ou uma carga inteira terminou no meio do caminho: vale a dela
        if(esta !== leituraSincronizarAgenda || cargasAntes !== cargasInteirasAgenda) return;

        // só os ids do índice ficam: os que sumiram dele saem da lista
        base = new Map(indice.map(item => [item.id, linhasAgendaBanco.get(item.id)]));

        // o que mudou e saiu da janela entre as duas leituras não vem: sai também
        mudaram.forEach(id => base.delete(id));

        novas.forEach(linha => base.set(linha.id, linha));

    }catch(erro){

        // a carga inteira tem o caminho de sempre para a falha (a cópia do aparelho, o aviso)
        console.warn("[agenda] Falha ao trazer só o que mudou; carregando tudo:", detalhesErro(erro));

        return carregarAgenda();
    }

    const mudou =
        base.size !== linhasAgendaBanco.size ||
        [...base].some(([id, linha]) => linhasAgendaBanco.get(id) !== linha);

    linhasAgendaBanco = base;

    erroAgenda = "";

    agendaDaCopiaEm = 0;

    // na ordem da carga inteira (por id)
    const linhas = [...base.values()].sort((a, b) => a.id - b.id);

    agendamentos = linhas.map(doBanco);

    if(mudou) guardarCopiaOffline("agenda", linhas);

    // o que está na fila do aparelho volta por cima, como depois da carga inteira
    await aplicarFilaNaLista();
}
