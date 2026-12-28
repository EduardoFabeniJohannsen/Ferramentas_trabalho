// ======================================
// ADMIN - CONFIGURAÇÕES
// ======================================
// A aba ⚙️ Configurações: as decisões do sistema (o cadastro do configuracoes.js), por área, cada uma
// com o nome, o valor, o porquê e o nome da constante, em cinza (é por ele que se pede a mudança). As
// que também valem no banco levam 🗄️ e onde ficam (mudar uma delas precisa de SQL). Só mostra: o
// valor muda no configuracoes.js. A pesquisa acha pela área, nome, valor, explicação ou constante,
// todas as palavras, sem acento e sem diferença de maiúscula.


// o que a pesquisa olha em cada decisão, sem acento e em minúsculas
function textoPesquisaConfiguracao(item){

    return semAcento(
        [item.area, item.nome, textoConfiguracao(item.constante), item.explica, item.constante, item.banco || ""].join(" ")
    ).toLowerCase();
}


function linhaConfiguracao(item){

    const linha = criar("tr");

    linha.dataset.constante = item.constante;

    const decisao = criar("td", "col-decisao");

    decisao.appendChild(criar("strong", "", item.nome));

    decisao.appendChild(criar("code", "constante-configuracao", item.constante));

    const porque = criar("td", "col-porque", item.explica);

    if(item.banco) porque.appendChild(criar("span", "banco-configuracao", `🗄️ No banco: ${item.banco}.`));

    linha.append(decisao, criar("td", "col-valor", textoConfiguracao(item.constante)), porque);

    return linha;
}


function tabelaConfiguracoes(itens){

    const tabela = criar("table", "tabela-admin tabela-configuracoes");

    const titulos = criar("tr");

    ["Decisão", "Valor", "Por quê"].forEach(titulo => titulos.appendChild(criar("th", "", titulo)));

    const cabeca = criar("thead");

    cabeca.appendChild(titulos);

    const corpo = criar("tbody");

    itens.forEach(item => corpo.appendChild(linhaConfiguracao(item)));

    tabela.append(cabeca, corpo);

    const caixa = criar("div", "area-admin");

    caixa.appendChild(tabela);

    return caixa;
}


// a lista inteira, na ordem das áreas; com a pesquisa, só as que têm todas as palavras
function desenharConfiguracoes(){

    const lista = $("listaConfiguracoes");

    if(!lista) return;

    const palavras = semAcento($("pesquisaConfiguracoes").value).toLowerCase().split(/\s+/).filter(Boolean);

    const achadas = CONFIGURACOES_INFO.filter(item => {

        const texto = textoPesquisaConfiguracao(item);

        return palavras.every(palavra => texto.includes(palavra));
    });

    lista.replaceChildren();

    AREAS_CONFIGURACOES.forEach(({ area }) => {

        const itens = achadas.filter(item => item.area === area);

        if(!itens.length) return;

        const bloco = criar("section", "area-configuracoes");

        bloco.dataset.area = area;

        bloco.appendChild(criar("h3", "", area));

        bloco.appendChild(tabelaConfiguracoes(itens));

        lista.appendChild(bloco);
    });

    if(!achadas.length) lista.appendChild(criar("p", "dica-admin", "Nenhuma decisão com essas palavras."));

    const total = CONFIGURACOES_INFO.length;

    const noBanco = CONFIGURACOES_INFO.filter(item => item.banco).length;

    $("contagemConfiguracoes").innerText =
        palavras.length
            ? `${achadas.length} de ${total} decisões`
            : `${total} decisões, ${noBanco} delas também no banco (🗄️)`;
}
