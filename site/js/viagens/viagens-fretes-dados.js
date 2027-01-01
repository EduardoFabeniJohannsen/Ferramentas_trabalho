// ======================================
// VIAGENS DA TRANSPORTADORA - TABELA DE FRETES (DADOS)
// ======================================
// A tabela de fretes da transportadora do login pela função fretes_da_transportadora (a
// transportadora não lê a tabela_fretes: a função devolve só as linhas dela, mais os modelos e as
// cidades das tabelas de todas, sem valor; e, para o 🚚 Equipamentos, as medidas dos veículos dela,
// sem as placas, e as do folder) e o 💾 Salvar pela salvar_fretes_transportadora (só o que
// mudou, tudo ou nada: o banco confere cada valor e avisa o admin no 🔔). As Propostas usam a tabela
// nova na hora. Lê ao abrir a aba 💲 Tabela de fretes pela 1ª vez e no ↻ Recarregar; o admin vê e
// muda a da transportadora do "Ver como" (trocar descarta o que não foi salvo). O digitado e ainda
// não salvo fica só na memória (o rascunho): trocar de aba não perde, e sair da página pergunta antes.
// Leitura e gravação com tempo limite e nova tentativa na falha passageira (consultarBanco, banco.js:
// gravar de novo o mesmo valor não muda nada).


const FUNCAO_FRETES_TRANSPORTADORA = "fretes_da_transportadora";

const FUNCAO_SALVAR_FRETES = "salvar_fretes_transportadora";


// { transportadora: { id, nome } | null, tabela (montarTabelaFretes), carga (montarCargaFretes) } da
// última carga boa
let fretesViagens = null;

// "" | "carregando" | "erro" | "sem-sql"
let situacaoFretes = "";

// chave (modelo|cidade) -> o texto digitado, ainda não salvo
let rascunhoFretes = new Map();

// as cidades e os modelos postos pelo ＋ (somem se ficarem sem nenhum valor salvo)
let extrasFretes = { modelos: [], cidades: [] };

// o 🚚 Equipamentos: modelo -> ligado (true/false), o que foi escolhido nesta visita (sem escolha,
// o padrão: padraoModeloFretes)
let escolhasFretes = new Map();

let salvandoFretes = false;

let cargaFretesAndando = null;

// a leitura que vale: a que estava no meio quando o "Ver como" trocou ou a tabela foi salva não vale
let leituraFretes = 0;


// as funções ainda não existem no banco (o SQL da tabela de fretes não rodou)
function faltaFuncaoFretes(erro){

    return ["PGRST202", "42883"].includes(erro?.code) || /could not find the function/i.test(String(erro?.message || ""));
}


// o admin manda a transportadora do "Ver como"; a transportadora, nada (o banco usa a do login)
function argumentosFretes(){

    return adminNaPaginaViagens ? { p_transportadora_id: verComoViagens() } : {};
}


function carregarFretesViagens(){

    if(cargaFretesAndando) return cargaFretesAndando;

    const esta = leituraFretes;

    situacaoFretes = "carregando";

    desenharFretesViagens();

    // (o finally roda depois, mesmo quando não há o que esperar: a carga já está guardada)
    cargaFretesAndando = lerFretesViagens(esta).finally(() => {

        if(esta !== leituraFretes) return;

        cargaFretesAndando = null;

        desenharFretesViagens();
    });

    return cargaFretesAndando;
}


// a leitura no meio deixa de valer e começa outra
function lerFretesDeNovo(){

    leituraFretes++;

    cargaFretesAndando = null;

    return carregarFretesViagens();
}


async function lerFretesViagens(esta){

    try{

        // admin sem transportadora escolhida: nada para pedir ao banco
        if(adminNaPaginaViagens && !verComoViagens()){

            fretesViagens = { transportadora: null, tabela: montarTabelaFretes(null), carga: null };

        }else{

            const { data, error } =
                await consultarBanco(() => supabaseClient.rpc(FUNCAO_FRETES_TRANSPORTADORA, argumentosFretes()));

            if(esta !== leituraFretes) return;

            if(error) throw error;

            fretesViagens = { transportadora: data?.transportadora || null, tabela: montarTabelaFretes(data), carga: montarCargaFretes(data) };
        }

        situacaoFretes = "";

    }catch(erro){

        if(esta !== leituraFretes) return;

        situacaoFretes = faltaFuncaoFretes(erro) ? "sem-sql" : "erro";

        if(situacaoFretes === "erro") console.error("[fretes] Falha ao carregar a tabela de fretes:", erro);

        // com a tabela na tela, ela fica (o aviso vai no toast)
        if(fretesViagens && situacaoFretes === "erro") mostrarToast("Não deu para recarregar a tabela de fretes: confira a internet", true);
    }
}


// o que foi digitado e ainda não salvo (o inválido também conta: não pode sumir sem aviso)
function temMudancasFretes(){

    if(!fretesViagens || !rascunhoFretes.size) return false;

    const { mudancas, invalidas } = mudancasFretes(fretesViagens.tabela, rascunhoFretes);

    return mudancas.length + invalidas.length > 0;
}


function textoQuantosValoresFretes(quantos){

    return quantos === 1 ? "1 valor" : `${quantos} valores`;
}


// o aviso do erro ao salvar: o do banco diz qual valor está errado
function mensagemErroFretes(erro){

    if(faltaFuncaoFretes(erro)) return "Falta rodar no Supabase o SQL da tabela de fretes da transportadora.";

    if(erroDeRede(erro)) return "Sem internet: os valores continuam aqui. Toque em 💾 Salvar de novo quando voltar.";

    if(erro?.code === "22023") return `Não salvou: ${erro.message}`;

    if(erro?.code === "P0002") return "Este login não está ligado a uma transportadora: fale com a W Rental.";

    if(erro?.code === "42501") return "Este login não pode mudar a tabela de fretes: fale com a W Rental.";

    return "Não deu para salvar a tabela de fretes. Tente de novo.";
}


// 💾 Salvar: só o que mudou. Com valor errado, nem manda: mostra o primeiro
async function salvarFretesViagens(){

    if(salvandoFretes || !fretesViagens?.transportadora) return;

    const { mudancas, invalidas } = mudancasFretes(fretesViagens.tabela, rascunhoFretes);

    if(invalidas.length){

        mostrarToast(`Arrume ${invalidas.length === 1 ? "o valor em vermelho" : `os ${invalidas.length} valores em vermelho`} antes de salvar`, true);

        focarCelulaFretes(invalidas[0]);

        return;
    }

    if(!mudancas.length){

        mostrarToast("Nenhum valor mudou");

        return;
    }

    salvandoFretes = true;

    desenharBarraSalvarFretes();

    const tabela = fretesViagens.tabela;

    try{

        const { data, error } =
            await consultarBanco(() => supabaseClient.rpc(FUNCAO_SALVAR_FRETES, { p_mudancas: mudancas, ...argumentosFretes() }));

        if(error) throw error;

        const mudou = Number(data?.mudou ?? mudancas.length);

        tirarSalvosFretes(mudancas, tabela);

        mostrarToast(mudou ? `✅ Tabela de fretes salva (${textoQuantosValoresFretes(mudou)})` : "A tabela já estava assim: nada mudou");

        // o 🔔 do escritório (notificacoes.js) lê de novo
        if(mudou) avisarAgendaMudou();

        salvandoFretes = false;

        // (uma leitura que saiu antes de gravar traria os valores de antes)
        await lerFretesDeNovo();

    }catch(erro){

        // o valor que o banco recusou e o login sem a transportadora já dizem o que fazer no aviso
        const esperado = faltaFuncaoFretes(erro) || erroDeRede(erro) || ["22023", "P0002", "42501"].includes(erro?.code);

        if(!esperado) console.error("[fretes] Falha ao salvar a tabela de fretes:", erro);

        mostrarToast(mensagemErroFretes(erro), true);

    }finally{

        salvandoFretes = false;

        desenharBarraSalvarFretes();
    }
}


// salvou: o gravado vai para a tabela da tela (até a leitura nova chegar, ela não volta aos valores de
// antes) e sai do rascunho; o que foi digitado enquanto gravava fica (e a cidade e o modelo do ＋ só
// ficam com valor ainda por salvar). tabela: a da gravação (o "Ver como" trocou no meio: nada a fazer)
function tirarSalvosFretes(mudancas, tabela){

    if(fretesViagens?.tabela !== tabela) return;

    mudancas.forEach(({ modelo, cidade, valor }) => {

        const chave = chaveFrete(modelo, cidade);

        if(valor) tabela.valores.set(chave, valor);

        else tabela.valores.delete(chave);

        if(rascunhoFretes.has(chave) && lerValorFrete(rascunhoFretes.get(chave)).valor === valor) rascunhoFretes.delete(chave);
    });

    const comValor = mudancas.filter(mudanca => mudanca.valor);

    tabela.modelos = ordenarModelosFrete([...tabela.modelos, ...comValor.map(mudanca => mudanca.modelo)]);

    tabela.cidades = ordenarCidadesFrete([...tabela.cidades, ...comValor.map(mudanca => mudanca.cidade)]);

    tabela.vazia = !tabela.valores.size;

    const ficam = [...rascunhoFretes.keys()].map(chave => chave.split("|"));

    extrasFretes = {
        modelos: extrasFretes.modelos.filter(modelo => ficam.some(([outro]) => outro === modelo)),
        cidades: extrasFretes.cidades.filter(cidade => ficam.some(([, outra]) => outra === cidade))
    };
}


// o admin trocou a transportadora do "Ver como": o que não foi salvo era da outra
function reiniciarFretesViagens(){

    leituraFretes++;

    cargaFretesAndando = null;

    fretesViagens = null;

    rascunhoFretes = new Map();

    extrasFretes = { modelos: [], cidades: [] };

    escolhasFretes = new Map();

    situacaoFretes = "";

    if(abaViagens === "fretes") carregarFretesViagens();
}
