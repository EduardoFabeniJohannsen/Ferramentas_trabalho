// ======================================
// ESTOQUE - BUSCA POR MODELO
// ======================================
// Barra de pesquisa: mostra só o modelo digitado, num card; um patrimônio mostra a ficha dele
// (estoque-ficha.js). Um modelo só (ou um modelo do folder que não está no estoque) traz também o
// 🚚 Quem carrega dele (estoque-carga.js). Redesenha enquanto digita (buscarNoEstoque).
// (Usa compararMaquinas, escaparHtml e STATUS_COM_PREVISAO do estoque-render.js.)

// ======================================
// BUSCA POR MODELO
// ======================================
// Digitou um modelo (ex: WAD26): mostra só ele, num card, com todos
// os patrimônios na ordem dos status. WTE16L é o mesmo que WTE16.

function textoBusca(){

    const campo = $("buscaModelo");

    return campo
        ? campo.value.toUpperCase().replace(/\s+/g, "")
        : "";
}


function modelosDaBusca(dados, busca){

    const base =
        busca.replace(/^([A-Z]+\d+)[A-Z]+$/, "$1");

    const todos = new Set();

    STATUS_ESTOQUE.forEach(status => {

        Object.keys(dados.status?.[status.chave] || {})
            .forEach(modelo => todos.add(modelo));
    });

    const lista = [...todos];

    // modelo exato primeiro; senão os que começam com o que foi digitado
    const exatos = lista.filter(modelo => modelo === base);

    return (
        exatos.length
            ? exatos
            : lista.filter(modelo => modelo.startsWith(base))
    ).sort(ordenarModelos);
}


// carga = o 🚚 Quem carrega do modelo (só quando a busca achou um modelo só)
function htmlCardBusca(modelo, dados, carga = ""){

    const linhas = [];

    const chips = [];

    STATUS_ESTOQUE.forEach(status => {

        const lista =
            (dados.status?.[status.chave]?.[modelo] || [])
                .slice()
                .sort((a, b) => compararMaquinas(a, b, status.chave));

        if(!lista.length) return;

        chips.push(
            `<span class="tag-status ${status.chave}">${status.nome}: ${lista.length}</span>`
        );

        lista.forEach(maquina => {

            linhas.push(`
                <li>
                    ${htmlPatrimonioMaquina(maquina)}
                    <span class="tag-status ${status.chave}">${status.nome}</span>${htmlInfoMaquina(maquina)}${
                    maquina.c
                        ? `<span class="cli">${escaparHtml(maquina.c)}</span>`
                        : ""
                }${
                    maquina.r && STATUS_COM_PREVISAO.includes(status.chave)
                        ? `<span class="ret">Retorno: ${escaparHtml(maquina.r)}</span>`
                        : ""
                }
                </li>
            `);
        });
    });

    return `
        <div class="card-status busca">
            <div class="card-status-topo">
                <h3>${escaparHtml(ROTULO_MODELO[modelo] || modelo)}</h3>
                <span class="total">${linhas.length}</span>
            </div>
            <div class="busca-chips">${chips.join("")}</div>
            ${carga}
            <ul class="lista-maquinas lista-busca">${linhas.join("")}</ul>
        </div>
    `;
}


function htmlBusca(dados, busca){

    const ficha = htmlFichaDaBusca(busca);

    if(ficha) return ficha;

    const modelos = modelosDaBusca(dados, busca);

    // um modelo do folder que não está neste estoque: mesmo assim, quem carrega
    if(!modelos.length){

        return `
            <div class="card-status busca">
                <p class="vazio-estoque">Nenhum modelo encontrado para "${escaparHtml(busca)}"</p>
                ${htmlQuemCarregaModelo(busca)}
            </div>
        `;
    }

    if(modelos.length === 1) return htmlCardBusca(modelos[0], dados, htmlQuemCarregaModelo(modelos[0]));

    return modelos.map(modelo => htmlCardBusca(modelo, dados)).join("");
}
