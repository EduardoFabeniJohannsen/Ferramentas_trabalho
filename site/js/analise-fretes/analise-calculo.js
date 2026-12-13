// ======================================
// ANÁLISE DE FRETES - CONTAS
// ======================================
// Só contas, sem tela: totais e médias (por frete e por máquina), por transportadora e a mesma cidade feita por transportadoras diferentes (a mais usada cobra mais? compara o mesmo modelo). Cancelado não entra. O preço por modelo e cidade fica em analise-modelo-calculo.js; as viagens por dia, em analise-viagens.js; somar e agrupar, em analise-comum.js.

const ROTULO_SEM_TRANSPORTADORA = "(Sem transportadora)";

// a mais usada numa cidade só vira alerta cobrando pelo menos isso a mais
const DIFERENCA_ALERTA_CIDADE = 0.05;


// filtro: { de, ate, tipo ("" = todos), transportadora ("" = todas), soConcluidos }
function fretesDaAnalise(fretes, filtro){

    return fretes.filter(frete =>
        frete.status !== "Cancelado" &&
        frete.data >= filtro.de &&
        frete.data <= filtro.ate &&
        (!filtro.tipo || frete.tipo === filtro.tipo) &&
        (!filtro.transportadora || (frete.transportadora || ROTULO_SEM_TRANSPORTADORA) === filtro.transportadora) &&
        (!filtro.soConcluidos || frete.status === STATUS_CONCLUIDO)
    );
}


// médias só com o que tem valor; por máquina, só com o que tem valor e máquina
function somarFretes(lista){

    const comValor = lista.filter(frete => frete.valor !== null);

    const comMaquina = comValor.filter(frete => frete.maquinas > 0);

    const valor = somar(comValor, frete => frete.valor);

    const maquinasComValor = somar(comMaquina, frete => frete.maquinas);

    return {
        fretes: lista.length,
        comValor: comValor.length,
        semValor: lista.length - comValor.length,
        valor,
        nossoCusto: somar(comValor, frete => frete.nossoCusto),
        maquinas: somar(lista, frete => frete.maquinas),
        medio: comValor.length ? valor / comValor.length : null,
        medioPorMaquina:
            maquinasComValor
                ? somar(comMaquina, frete => frete.valor) / maquinasComValor
                : null
    };
}


// mais fretes primeiro; sem transportadora sempre por último
function porTransportadora(lista){

    const total = somarFretes(lista);

    return [...agrupar(lista, frete => frete.transportadora || ROTULO_SEM_TRANSPORTADORA)]
        .map(([nome, deles]) => {

            const soma = somarFretes(deles);

            return {
                nome,
                ...soma,
                parteFretes: total.fretes ? soma.fretes / total.fretes : 0,
                parteValor: total.valor ? soma.valor / total.valor : 0
            };
        })
        .sort((a, b) =>
            (a.nome === ROTULO_SEM_TRANSPORTADORA) - (b.nome === ROTULO_SEM_TRANSPORTADORA) ||
            b.fretes - a.fretes ||
            a.nome.localeCompare(b.nome)
        );
}


// ======================================
// MESMA CIDADE, TRANSPORTADORAS DIFERENTES
// ======================================

// A mais usada cobra mais que outra que também fez o trajeto? transportadoras:
// { nome, fretes, medio } de um modelo só (frete de 1 máquina), mais fretes
// primeiro. Empate no uso ou diferença pequena: sem alerta.
function alertaMaisUsada(transportadoras){

    const [maisUsada, segunda] = transportadoras;

    if(!segunda || segunda.fretes === maisUsada.fretes) return null;

    const maisBarata =
        transportadoras.reduce((menor, item) => item.medio < menor.medio ? item : menor);

    if(maisBarata === maisUsada || !(maisBarata.medio > 0)) return null;

    const diferenca = maisUsada.medio / maisBarata.medio - 1;

    if(diferenca < DIFERENCA_ALERTA_CIDADE) return null;

    return {
        maisUsada: maisUsada.nome,
        maisBarata: maisBarata.nome,
        diferenca
    };
}


// cidades feitas por 2 ou mais transportadoras (só fretes com valor e com
// cidade no endereço): mais fretes primeiro. Os números misturam os modelos; o
// alerta, não: um por modelo (alertasDaCidade, em analise-modelo-calculo.js)
function comparacaoPorCidade(lista){

    const comparaveis =
        lista.filter(frete => frete.cidade && frete.transportadora && frete.valor !== null);

    const fretesDoModelo = agrupar(fretesDoPreco(lista).fretes, frete => frete.cidade);

    return [...agrupar(comparaveis, frete => frete.cidade)]
        .map(([cidade, daCidade]) => {

            const transportadoras =
                [...agrupar(daCidade, frete => frete.transportadora)]
                    .map(([nome, deles]) => ({ nome, ...somarFretes(deles) }))
                    .sort((a, b) => b.fretes - a.fretes || a.nome.localeCompare(b.nome));

            return {
                cidade,
                fretes: daCidade.length,
                transportadoras,
                alertas: alertasDaCidade(fretesDoModelo.get(cidade) || [])
            };
        })
        .filter(item => item.transportadoras.length >= 2)
        .sort((a, b) => b.fretes - a.fretes || a.cidade.localeCompare(b.cidade));
}
