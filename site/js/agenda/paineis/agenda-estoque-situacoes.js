// ======================================
// AGENDA - CONSULTA AO ESTOQUE: SITUAÇÕES
// ======================================
// Consulta ao estoque: as situações da janela (Disponível, Manutenção, 📅 Coleta agendada e ⏳
// Previsão de retorno), que ligam e desligam nas caixas do topo (fica guardado neste navegador). A
// coleta agendada vem da agenda: a máquina que volta numa coleta ou na entrega/coleta, de hoje em
// diante. A previsão de retorno vem das locadas do último estoque publicado, pela função
// `estoque_previsao_retorno` (sem o cliente); sem ela no banco, a janela avisa e o resto funciona.
//
// A troca técnica não entra: a máquina recolhida volta com defeito (a mesma regra
// do 📦 Demanda). Locada com coleta agendada aparece só como coleta agendada; a
// coleta de uma máquina que o estoque não tem como locada (estoque antigo ou sem
// a função) entra na unidade para onde ela volta, sem marca e sem ano.
//
// O 📦 Demanda (agenda-demanda.js) e o aviso da locada ao salvar (agenda-conflitos.js)
// leem as locadas pela mesma carregarPrevisaoRetorno.

// chave = a situação de cada máquina (maquina.situacao); filtro = o nome na caixa
// do topo; contagem = o texto do total de cada filial; classe = a cor da situação
const SITUACOES_ESTOQUE = [
    { chave: "disponivel", nome: "Disponível", filtro: "Disponível", contagem: "disponível(is)", classe: "estoque-disponivel" },
    { chave: "manutencao", nome: "Manutenção", filtro: "Manutenção", contagem: "em manutenção", classe: "estoque-em-manutencao" },
    { chave: "coleta", nome: "Coleta agendada", filtro: "📅 Coleta agendada", contagem: "com coleta agendada", classe: "estoque-coleta-agendada" },
    { chave: "previsao", nome: "Previsão de retorno", filtro: "⏳ Previsão de retorno", contagem: "com previsão de retorno", classe: "estoque-previsao-retorno" }
];

// a previsão de retorno vem como 31/12/2026; texto ("Sem previsão") não entra
const DATA_PREVISAO_ESTOQUE = /^\d{2}\/\d{2}\/\d{4}$/;

// as locadas de cada filial: { filiais: [{ filial_id, locados }], erro: "" | "falta" | "falhou" }
let estoquePrevisao = { filiais: [], erro: "" };


// nunca dá erro: sem a função no banco (ou com falha, ou sem resposta) a janela só avisa. opcoes
// vão para o consultarBanco (banco.js): o salvar pergunta com um tempo limite curto, uma vez só
async function carregarPrevisaoRetorno(opcoes = {}){

    try{

        const { data, error } =
            await consultarBanco(() => supabaseClient.rpc("estoque_previsao_retorno"), opcoes);

        if(error) throw error;

        return { filiais: data || [], erro: "" };

    }catch(erro){

        // antes do SQL rodar é o esperado: nada de erro no console
        if(erro?.code === "PGRST202") return { filiais: [], erro: "falta" };

        console.warn("[agenda] Falha ao ler as previsões de retorno:", detalhesErro(erro));

        return { filiais: [], erro: "falhou" };
    }
}


// ["previsao", ...]: as situações desmarcadas (uma nova nasce marcada)
function situacoesOcultasEstoque(){

    const salvas = lerLocalJSON(CHAVE_AGENDA_ESTOQUE_OCULTAS, []);

    return Array.isArray(salvas) ? salvas : [];
}


// as caixas "Mostrar:" do topo da janela
function criarFiltroSituacoes(){

    const ocultas = situacoesOcultasEstoque();

    const caixa = criar("div", "estoque-situacoes");

    caixa.appendChild(criar("span", "", "Mostrar:"));

    SITUACOES_ESTOQUE.forEach(situacao => {

        const rotulo = criar("label");

        const marca = criar("input");

        marca.type = "checkbox";

        marca.checked = !ocultas.includes(situacao.chave);

        marca.dataset.situacao = situacao.chave;

        marca.addEventListener("change", () => {

            const outras =
                situacoesOcultasEstoque().filter(chave => chave !== situacao.chave);

            gravarLocalJSON(
                CHAVE_AGENDA_ESTOQUE_OCULTAS,
                marca.checked ? outras : [...outras, situacao.chave]
            );

            desenharEstoqueAgenda();
        });

        rotulo.append(marca, ` ${situacao.filtro}`);

        caixa.appendChild(rotulo);
    });

    return caixa;
}


// a cidade da unidade para onde a máquina volta: o lado do pátio do tipo
// (vazio ou só "W Rental" é a de sempre, Itajaí)
function cidadeDaColeta(item){

    const nome = String(item[`${ladoDoPatio(item.tipo)}Nome`] || "").trim();

    const texto = semAcentoMinusculo(nome);

    const unidade =
        unidadePorNome(nome) ||
        UNIDADES_WRENTAL.find(outra =>
            texto.includes(semAcentoMinusculo(outra.cidade).replace(/\s*\(.*\)/, ""))
        );

    return unidade ? unidade.cidade : UNIDADE_SAIDA_PADRAO;
}


// { "WTE14R005": { item, cidade } }: a próxima coleta de cada máquina (de hoje em
// diante ou sem data). Só o patrimônio inteiro: "2x WTE14" não diz qual máquina
function coletasDaAgenda(){

    const hoje = dataISO(0);

    const coletas = {};

    agendamentos.forEach(item => {

        if(item.antigo || item.status === "Concluído" || item.status === "Cancelado") return;

        if(item.data && item.data < hoje) return;

        maquinasDaDemanda(item)
            .filter(maquina => maquina.volta)
            .flatMap(maquina => separarPlataformas(maquina.texto))
            .filter(parte => parte.patrimonio && !patrimonioIncompleto(parte.patrimonio))
            .forEach(parte => {

                const patrimonio = parte.patrimonio.toUpperCase();

                const atual = coletas[patrimonio];

                // sem data fica por último: as com data saem antes
                if(!atual || (item.data && (!atual.item.data || item.data < atual.item.data))){

                    coletas[patrimonio] = { item, cidade: cidadeDaColeta(item) };
                }
            });
    });

    return coletas;
}


// as locadas da filial: com coleta agendada viram "coleta"; as outras só entram
// com a data da previsão de retorno
function locadasDaFilial(filialId, coletas){

    const linha =
        estoquePrevisao.filiais.find(outra => outra.filial_id === filialId);

    return maquinasDoGrupo(linha?.locados, "previsao")
        .map(maquina => {

            const coleta = coletas[maquina.p.toUpperCase()];

            return coleta ? { ...maquina, situacao: "coleta", coleta } : maquina;
        })
        .filter(maquina =>
            maquina.situacao === "coleta" || DATA_PREVISAO_ESTOQUE.test(maquina.r || "")
        );
}


// a coluna Retorno: a data da coleta agendada ou a da previsão de retorno
// ({ texto: "10/01/2027", iso: "2027-01-10" }); disponível e manutenção ficam vazias
function retornoDaMaquina(maquina){

    if(maquina.situacao === "coleta"){

        const data = maquina.coleta.item.data || "";

        return { texto: dataLixeira(data), iso: data };
    }

    if(maquina.situacao === "previsao"){

        return { texto: maquina.r, iso: maquina.r.split("/").reverse().join("-") };
    }

    return { texto: "", iso: "" };
}


// o começo da coluna Agenda: o cliente da coleta agendada
function detalheSituacao(maquina){

    const cliente = maquina.situacao === "coleta" ? maquina.coleta.item.cliente : "";

    return cliente ? `coleta: ${cliente}` : "";
}


// o aviso embaixo da janela quando a previsão de retorno não veio
function avisoPrevisaoEstoque(){

    if(estoquePrevisao.erro === "falta"){

        return "As locadas com previsão de retorno aparecem depois de criar a função estoque_previsao_retorno no Supabase.";
    }

    if(estoquePrevisao.erro === "falhou"){

        return "Não foi possível ler as previsões de retorno. Feche e abra a janela para tentar de novo.";
    }

    return "";
}
