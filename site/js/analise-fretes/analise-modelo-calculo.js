// ======================================
// ANÁLISE DE FRETES - PREÇO POR MODELO E CIDADE (CONTAS)
// ======================================
// Só contas, sem tela: quanto custa o frete de cada modelo para cada cidade (média, menor, maior, o último e a tendência), por transportadora e mês a mês, e os alertas por modelo da comparação por cidade (analise-calculo.js). Só entram entregas e coletas de 1 máquina, com valor e cidade: frete de mais de uma máquina é negociado à parte e as outras viagens (troca, transferência...) têm outro preço.
//
// Tendência: a média da 2ª metade do período contra a da 1ª (o dia do meio
// fica na 2ª). Sem frete numa das metades, não tem tendência.

const TIPOS_PRECO_MODELO = [TIPO_ENTREGA, TIPO_COLETA];

// variação menor que isso (para cima ou para baixo) é "estável"
const VARIACAO_ESTAVEL = 0.01;

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];


function mediaDoValor(fretes){

    return somar(fretes, frete => frete.valor) / fretes.length;
}


// por que a entrega ou coleta fica fora da comparação ("" = entra)
function motivoForaDoPreco(frete){

    if(frete.maquinas > 1) return "varias";

    if(frete.maquinas < 1 || !frete.modelos[0]?.modelo) return "semMaquina";

    if(frete.valor === null) return "semValor";

    if(!frete.cidade) return "semCidade";

    return "";
}


// lista já filtrada na tela -> { fretes (com modelo e transportadora), fora
// (quantos de cada motivo), entregasColetas }
function fretesDoPreco(lista){

    const daConta = lista.filter(frete => TIPOS_PRECO_MODELO.includes(frete.tipo));

    const fora = { varias: 0, semMaquina: 0, semValor: 0, semCidade: 0 };

    const fretes = [];

    daConta.forEach(frete => {

        const motivo = motivoForaDoPreco(frete);

        if(motivo){

            fora[motivo]++;

            return;
        }

        fretes.push({
            ...frete,
            modelo: frete.modelos[0].modelo,
            transportadora: frete.transportadora || ROTULO_SEM_TRANSPORTADORA
        });
    });

    return { fretes, fora, entregasColetas: daConta.length };
}


// ======================================
// MÉDIA, MENOR, MAIOR, ÚLTIMO E TENDÊNCIA
// ======================================

function meioDoPeriodo({ de, ate }){

    const dias = Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);

    return diaSeguinte(de, Math.ceil(dias / 2));
}


function tendenciaDoPeriodo(fretes, periodo){

    const meio = meioDoPeriodo(periodo);

    const antes = fretes.filter(frete => frete.data < meio);

    const depois = fretes.filter(frete => frete.data >= meio);

    if(!antes.length || !depois.length) return null;

    const mediaAntes = mediaDoValor(antes);

    const mediaDepois = mediaDoValor(depois);

    if(!(mediaAntes > 0)) return null;

    return {
        antes: mediaAntes,
        depois: mediaDepois,
        fretesAntes: antes.length,
        fretesDepois: depois.length,
        variacao: mediaDepois / mediaAntes - 1
    };
}


// para achar o mais novo: a data e, no mesmo dia, o horário
function dataHoraDoFrete(frete){

    return `${frete.data} ${frete.detalhe?.horario || ""}`;
}


function freteMaisNovo(fretes){

    return fretes.reduce((maisNovo, frete) =>
        dataHoraDoFrete(frete) > dataHoraDoFrete(maisNovo) ? frete : maisNovo
    );
}


function precoDoGrupo(fretes, periodo){

    const valores = fretes.map(frete => frete.valor);

    const ultimo = freteMaisNovo(fretes);

    return {
        fretes: fretes.length,
        medio: mediaDoValor(fretes),
        menor: Math.min(...valores),
        maior: Math.max(...valores),
        ultimo: { data: ultimo.data, valor: ultimo.valor },
        tendencia: tendenciaDoPeriodo(fretes, periodo)
    };
}


function porFretesENome(a, b){

    return (a.nome === ROTULO_SEM_TRANSPORTADORA) - (b.nome === ROTULO_SEM_TRANSPORTADORA) ||
        b.fretes - a.fretes ||
        a.nome.localeCompare(b.nome, "pt-BR");
}


// escolha: { modelo, cidade } ("" = todos). Sem modelo: uma linha por modelo
// (a cidade escolhida filtra); com modelo: uma por cidade. Mais fretes primeiro
function linhasDoPreco(fretes, escolha, periodo){

    const doFiltro = fretes.filter(frete =>
        (!escolha.modelo || frete.modelo === escolha.modelo) &&
        (!escolha.cidade || frete.cidade === escolha.cidade)
    );

    const chave = escolha.modelo ? (frete => frete.cidade) : (frete => frete.modelo);

    return [...agrupar(doFiltro, chave)]
        .map(([nome, deles]) => ({ nome, ...precoDoGrupo(deles, periodo) }))
        .sort(porFretesENome);
}


// ======================================
// UM MODELO PARA UMA CIDADE
// ======================================

// "2026-10" -> "out/2026"
function nomeDoMes(mes){

    return `${MESES_CURTOS[Number(mes.slice(5, 7)) - 1]}/${mes.slice(0, 4)}`;
}


// os meses com frete, do mais antigo ao mais novo: a média de todas (com a
// variação para o mês de cima) e a de cada transportadora (null = não fez)
function mesAMes(fretes, nomes){

    let anterior = null;

    return [...agrupar(fretes, frete => frete.data.slice(0, 7))]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([mes, doMes]) => {

            const medio = mediaDoValor(doMes);

            const variacao = anterior ? medio / anterior - 1 : null;

            anterior = medio;

            const deCada = agrupar(doMes, frete => frete.transportadora);

            return {
                mes,
                fretes: doMes.length,
                medio,
                variacao,
                transportadoras: nomes.map(nome =>
                    deCada.has(nome)
                        ? { fretes: deCada.get(nome).length, medio: mediaDoValor(deCada.get(nome)) }
                        : null
                )
            };
        });
}


function detalheDoPreco(fretes, escolha, periodo){

    const daRota = fretes.filter(frete => frete.modelo === escolha.modelo && frete.cidade === escolha.cidade);

    if(!daRota.length) return null;

    const transportadoras =
        [...agrupar(daRota, frete => frete.transportadora)]
            .map(([nome, deles]) => ({ nome, ...precoDoGrupo(deles, periodo) }))
            .sort(porFretesENome);

    return {
        geral: precoDoGrupo(daRota, periodo),
        transportadoras,
        alerta: alertaMaisUsada(transportadoras.filter(item => item.nome !== ROTULO_SEM_TRANSPORTADORA)),
        meses: mesAMes(daRota, transportadoras.map(item => item.nome)),
        // o mais novo primeiro
        fretes: [...daRota].sort((a, b) => dataHoraDoFrete(b).localeCompare(dataHoraDoFrete(a)))
    };
}


// ======================================
// ALERTAS DA COMPARAÇÃO POR CIDADE
// ======================================

// fretes do preço de uma cidade -> um alerta por modelo em que a mais usada
// cobra mais que outra (ordem do modelo)
function alertasDaCidade(fretesDaCidade){

    const comTransportadora =
        fretesDaCidade.filter(frete => frete.transportadora !== ROTULO_SEM_TRANSPORTADORA);

    return [...agrupar(comTransportadora, frete => frete.modelo)]
        .map(([modelo, doModelo]) => {

            const transportadoras =
                [...agrupar(doModelo, frete => frete.transportadora)]
                    .map(([nome, deles]) => ({ nome, fretes: deles.length, medio: mediaDoValor(deles) }))
                    .sort(porFretesENome);

            const alerta = alertaMaisUsada(transportadoras);

            return alerta && { modelo, ...alerta };
        })
        .filter(Boolean)
        .sort((a, b) => a.modelo.localeCompare(b.modelo, "pt-BR"));
}
