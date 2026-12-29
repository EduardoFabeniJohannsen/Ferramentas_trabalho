// ======================================
// ESTOQUE - QUEM CARREGA: O FILTRO
// ======================================
// O 🔎 Filtrar caminhões do 🚚 Quem carrega (estoque-carga.js), em cima da tabela dos caminhões:
// abre a lista deles por transportadora, com as caixinhas. Marcar mostra só os marcados (um
// caminhão, ou a transportadora inteira: a caixinha dela marca os caminhões dela); nenhum marcado,
// todos. Com o filtro, o resumo do 🚚 conta só os que aparecem (um caminhão pelo nome, os de uma
// transportadora com o nome dela), também no 🚚 fechado do cartão do modelo; a nota dos sem medidas
// fica só com os das transportadoras do filtro, e o ✕ Mostrar todos tira o filtro. Vale para a
// ficha e para o modelo e fica enquanto a página está aberta (ao trocar de patrimônio ou de modelo).
//
// Marcar redesenha a busca (como ao digitar) e devolve o foco à mesma caixinha. O caminhão marcado
// que saiu da tabela (excluído em Transportadoras, ou sem as medidas) não conta: sem nenhum marcado
// na tabela, aparecem todos.

// os caminhões marcados (o id do veículo, em texto): nenhum = todos
const caminhoesFiltroCarga = new Set();

// a lista das caixinhas aberta
let filtroCargaAberto = false;


// as linhas da tabela (ordenarVeiculosCarga) com o filtro: { linhas, mostradas (as marcadas; sem
// nenhuma marcada, ou com todas, todas), filtrou, transportadoras (as das mostradas, só com o
// filtro), veiculos (como o resumo chama as mostradas: resumoQuemCarrega) }
function filtroDaCarga(linhas){

    const marcadas = linhas.filter(linha => caminhoesFiltroCarga.has(linha.id));

    const filtrou = marcadas.length > 0 && marcadas.length < linhas.length;

    if(!filtrou) return { linhas, mostradas: linhas, filtrou, transportadoras: null, veiculos: VEICULOS_CADASTRADOS };

    const transportadoras = new Set(marcadas.map(linha => linha.transportadora));

    return {
        linhas,
        mostradas: marcadas,
        filtrou,
        transportadoras,
        // um caminhão pelo nome; os de uma transportadora, "da RR"; os de várias, "filtrados"
        veiculos: {
            um: `${marcadas[0].nome} (${marcadas[0].transportadora})`,
            varios: transportadoras.size === 1 ? `da ${marcadas[0].transportadora}` : "filtrados"
        }
    };
}


// o 🔎 (filtrando, com o ✕ Mostrar todos) e, aberta, a lista embaixo dele. Com um caminhão só, nada
function htmlFiltroCarga(filtro){

    if(filtro.linhas.length < 2) return "";

    const texto = filtro.filtrou
        ? `🔎 Filtrando: ${filtro.mostradas.length} de ${filtro.linhas.length} caminhões`
        : "🔎 Filtrar caminhões";

    const limpar = filtro.filtrou
        ? `<button type="button" class="limpar-filtro-carga" data-clique="limparFiltroCarga">✕ Mostrar todos</button>`
        : "";

    return `
        <div class="filtro-carga">
            <button type="button" class="btn-filtro-carga${filtro.filtrou ? " com-filtro" : ""}" data-clique="alternarFiltroCarga" aria-expanded="${filtroCargaAberto}">${texto}</button>${limpar}
            ${filtroCargaAberto ? htmlListaFiltroCarga(filtro.linhas) : ""}
        </div>`;
}


// um grupo por transportadora (na ordem do nome): a caixinha dela e as dos caminhões dela
function htmlListaFiltroCarga(linhas){

    const grupos = new Map();

    [...linhas]
        .sort((a, b) => a.transportadora.localeCompare(b.transportadora, "pt-BR") || a.nome.localeCompare(b.nome, "pt-BR"))
        .forEach(linha => grupos.set(linha.transportadora, [...(grupos.get(linha.transportadora) || []), linha]));

    const grupo = ([transportadora, dela]) => {

        const ids = dela.map(linha => linha.id);

        const caminhoes = dela.map(linha => htmlCaixaFiltroCarga("caminhao-filtro-carga", caminhoesFiltroCarga.has(linha.id),
            `data-mudanca="marcarCaminhaoCarga" data-veiculo="${escaparHtml(linha.id)}"`, linha.nome, linha.quem));

        return `
            <div class="grupo-filtro-carga">
                ${htmlCaixaFiltroCarga("transportadora-filtro-carga", ids.every(id => caminhoesFiltroCarga.has(id)),
                    `data-mudanca="marcarTransportadoraCarga" data-veiculos="${escaparHtml(ids.join(","))}"`, transportadora, String(ids.length))}
                ${caminhoes.join("")}
            </div>`;
    };

    return `<div class="lista-filtro-carga">${[...grupos].map(grupo).join("")}</div>`;
}


// uma linha da lista: [caixinha] o nome e, menor, quantos caminhões (a transportadora) ou quem dirige
function htmlCaixaFiltroCarga(classe, marcada, acao, nome, detalhe){

    return `
        <label class="opcao-filtro ${classe}${marcada ? " marcada" : ""}">
            <input type="checkbox" ${acao} data-elemento${marcada ? " checked" : ""}>
            <span>${escaparHtml(nome)}</span>${detalhe ? `<small>${escaparHtml(detalhe)}</small>` : ""}
        </label>`;
}


// a caixinha de um caminhão (data-mudanca)
function marcarCaminhaoCarga(caixa){

    mudarFiltroCarga([caixa.dataset.veiculo], caixa.checked, `input[data-veiculo="${CSS.escape(caixa.dataset.veiculo)}"]`);
}


// a caixinha da transportadora: marca ou desmarca os caminhões dela
function marcarTransportadoraCarga(caixa){

    mudarFiltroCarga(caixa.dataset.veiculos.split(","), caixa.checked, `input[data-veiculos="${CSS.escape(caixa.dataset.veiculos)}"]`);
}


function mudarFiltroCarga(ids, marcar, foco){

    ids.forEach(id => {

        if(marcar) caminhoesFiltroCarga.add(id);

        else caminhoesFiltroCarga.delete(id);
    });

    redesenharFiltroCarga(foco);
}


// ✕ Mostrar todos
function limparFiltroCarga(){

    caminhoesFiltroCarga.clear();

    redesenharFiltroCarga(".btn-filtro-carga");
}


// o 🔎: abre e fecha a lista
function alternarFiltroCarga(){

    filtroCargaAberto = !filtroCargaAberto;

    redesenharFiltroCarga(".btn-filtro-carga");
}


// redesenha a busca (como ao digitar: o 🚚 sai com o filtro) e devolve o foco a quem foi tocado
function redesenharFiltroCarga(foco){

    if(dadosExibidos) desenharResumo(dadosExibidos);

    document.querySelector(`.quem-carrega ${foco}`)?.focus({ preventScroll: true });
}
