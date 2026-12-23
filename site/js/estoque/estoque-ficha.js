// ======================================
// ESTOQUE - FICHA DO PATRIMÔNIO
// ======================================
// Digitou um patrimônio na busca: o cartão com o que o estoque sabe dele (modelo, marca e modelo de
// fábrica, ano, situação, filial, cliente e, se está locado, a obra e o endereço dela, com o Abrir
// no Maps) e as medidas do folder (altura de trabalho, alcance, carga, pessoas, comprimento ×
// largura, altura retraída e peso), com o 📋 Copiar (sem o cliente e sem a obra), e embaixo o 🚚
// Quem carrega (estoque-carga.js): os veículos das transportadoras que levam a máquina.
// Procura nas filiais que a pessoa vê. A versão da máquina no folder sai do modelo de fábrica do
// relatório do estoque; sem ele, da marca (se o modelo só tem uma dela); sem nenhum dos dois, as
// medidas de todas as versões do modelo W Rental (de ... a ...).
//
// O modelo do folder e a versão da máquina saem de `folder-plataformas.js` (o mesmo da agenda).
// Patrimônio fora do estoque publicado mostra só o folder, com o aviso.

const TIPOS_FICHA = {
    TE: "Tesoura elétrica", TD: "Tesoura diesel", AE: "Articulada elétrica", AD: "Articulada diesel",
    TLE: "Telescópica elétrica", TLD: "Telescópica diesel", Q: "Plataforma individual",
    QE: "Plataforma individual", ME: "Mastro vertical", MD: "Mastro vertical", MS: "Mastro selecionador"
};

// o estoque publicado das outras filiais que a pessoa vê (o da filial na tela é o dadosExibidos)
const estoqueDasFiliais = {};

// a ficha na tela, para o 📋 Copiar
let fichaNaTela = null;


const tipoDoCodigo = (codigo) => TIPOS_FICHA[(String(codigo).match(/^W([A-Z]+?)\d/) || [])[1]] || "";


async function carregarEstoqueDasFiliais(){

    // "Todas as filiais" já leu todas (carregarTodasFiliais, estoque-dados.js)
    if(filialAtual === FILIAL_TODAS) return;

    const outras =
        Object.keys(FILIAIS).filter(chave => chave !== filialAtual && temFilial(chave));

    if(!outras.length) return;

    const { data, error } =
        await supabaseClient
            .from("resumo_estoque")
            .select("id, dados")
            .in("id", outras.map(chave => FILIAIS[chave].id));

    if(error) return console.warn("[estoque] A ficha fica só com a filial da tela:", error.message || error);

    (data || []).forEach(linha => {

        const chave = Object.keys(FILIAIS).find(filial => FILIAIS[filial].id === linha.id);

        // a da tela chega por carregarResumoPublicado (pode ter trocado de filial enquanto vinha)
        if(chave && chave !== filialAtual) estoqueDasFiliais[chave] = linha.dados;
    });

    if(textoBusca() && dadosExibidos) desenharResumo(dadosExibidos);
}


// [[filial, dados]]: a da tela primeiro (com a prévia, se tiver), depois as outras
function estoquesDaFicha(){

    const outras =
        Object.entries(estoqueDasFiliais).filter(([chave, dados]) => chave !== filialAtual && dados);

    return [[filialAtual, dadosExibidos], ...outras].filter(([, dados]) => dados);
}


function acharPatrimonio(patrimonio){

    for(const [filial, dados] of estoquesDaFicha()){

        for(const status of STATUS_ESTOQUE){

            for(const [modelo, lista] of Object.entries(dados.status?.[status.chave] || {})){

                const item = lista.find(maquina => maquina.p === patrimonio);

                // em "Todas as filiais" (e na prévia com todas), a filial é a da máquina
                if(item) return { item, status, filial: item.fi || filial, modelo };
            }
        }
    }

    return null;
}


function maquinasDoFolder(){

    return folderPublicado?.dados?.maquinas || [];
}


function faixaFicha(versoes, campo, formatar){

    const valores = versoes.map(maquina => maquina[campo]).filter(valor => valor != null);

    if(!valores.length) return "";

    const menor = Math.min(...valores);

    const maior = Math.max(...valores);

    return menor === maior ? formatar(menor) : `${formatar(menor)} a ${formatar(maior)}`;
}


// [[rótulo, valor]] da máquina, ou das versões do modelo (de ... a ...)
function medidasFicha(versoes){

    const faixa = (campo, formatar) => faixaFicha(versoes, campo, formatar);

    const comUnidade = (texto, unidade) => texto && `${texto} ${unidade}`;

    const carga = faixa("carga", textoQuilos);

    const pessoas = faixa("pessoas", String);

    const comprimento = faixa("comprimento", textoMetros);

    const largura = faixa("largura", textoMetros);

    return [
        ["Altura de trabalho", comUnidade(faixa("altura", textoMetros), "m")],
        ["Alcance horizontal", comUnidade(faixa("alcance", textoMetros), "m")],
        ["Capacidade", carga && `${carga} kg` + (pessoas ? `, ${pessoas} ${pessoas === "1" ? "pessoa" : "pessoas"}` : "")],
        ["Comprimento x largura", comprimento && largura && `${comprimento} x ${largura} m`],
        ["Altura retraída", comUnidade(faixa("alturaRetraida", textoMetros), "m")],
        ["Peso", comUnidade(faixa("peso", textoQuilos), "kg")]
    ].filter(([, valor]) => valor);
}


// de onde vieram as medidas (ou por que não tem). fabrica = a marca e o modelo do estoque
function origemFicha(versao, fabrica){

    if(folderSemTabela) return "As medidas vêm do folder: falta rodar o SQL do folder no Supabase.";

    if(!folderPublicado) return "As medidas vêm do folder: suba o PDF dele em 📄 Atualizar folder.";

    const data = ` (folder publicado em ${formatarDataHora(folderPublicado.atualizado_em).split(" - ")[0]})`;

    const { maquina, codigo, versoes } = versao;

    if(!versoes.length && !maquina) return `O modelo deste patrimônio não está no folder${data}.`;

    if(versao.como === "modelo") return `Medidas da ${maquina.fabricante} ${maquina.modeloFabrica} no folder${data}.`;

    if(versao.como === "marca") return `Medidas da ${maquina.fabricante} do ${codigo} no folder (pela marca)${data}.`;

    const doModelo =
        versoes.length === 1 ? `medidas do ${codigo}` : `medidas das ${versoes.length} versões do ${codigo}`;

    return fabrica
        ? `A versão ${fabrica} não está no folder: ${doModelo}${data}.`
        : `${doModelo[0].toUpperCase()}${doModelo.slice(1)} no folder${data}.`;
}


function montarFicha(patrimonio, achado){

    const item = achado?.item || { p: patrimonio };

    const versao = versaoNoFolder(item, maquinasDoFolder());

    // fora do folder: o modelo que o estoque calculou (WTE8 em vez de WTE8O)
    const modelo = versao.codigo || achado?.modelo || "";

    const versoes = versao.maquina ? [versao.maquina] : versao.versoes;

    const medidas = medidasFicha(versoes);

    const doEstoque = [item.m, item.f].filter(Boolean).join(" ");

    const fabrica = doEstoque ||
        (versao.maquina ? [versao.maquina.fabricante, versao.maquina.modeloFabrica].filter(Boolean).join(" ") : "");

    return {
        patrimonio,
        achado,
        titulo: [tipoDoCodigo(modelo), modelo].filter(Boolean).join(" "),
        fabrica: fabrica + (item.a ? ` (${item.a})` : ""),
        medidas,
        origem: origemFicha(versao, doEstoque),
        // o 🚚 Quem carrega (estoque-carga.js): a versão da máquina, ou a maior das versões
        carga: versoes.length ? medidasParaCarga(patrimonio, versoes) : null
    };
}


function htmlFicha(ficha){

    const { achado } = ficha;

    const local = achado
        ? [
            FILIAIS[achado.filial].nome,
            achado.item.c,
            achado.item.r && STATUS_COM_PREVISAO.includes(achado.status.chave) ? `Retorno: ${achado.item.r}` : ""
        ].filter(Boolean).join(" · ")
        : "Não está no último estoque publicado.";

    const medidas = ficha.medidas
        .map(([rotulo, valor]) => `<dt>${escaparHtml(rotulo)}</dt><dd>${escaparHtml(valor)}</dd>`)
        .join("");

    // locado: a obra e o endereço dela (o mesmo do 📍 Nos clientes)
    const naObra =
        achado?.item.en && STATUS_COM_PREVISAO.includes(achado.status.chave)
            ? { endereco: partesEnderecoObra(achado.item.en) }
            : null;

    const obra = naObra
        ? `<p class="ficha-obra">📍 ${escaparHtml([achado.item.o, naObra.endereco.texto].filter(Boolean).join(" — "))}${
            achado.item.d ? ` · desde ${escaparHtml(achado.item.d)}` : ""}
            <a href="${escaparHtml(linkMapsObra(naObra))}" target="_blank" rel="noopener">Abrir no Maps ↗</a></p>`
        : "";

    return `
        <div class="card-status busca ficha">
            <div class="card-status-topo">
                <h3>${escaparHtml(ficha.patrimonio)}</h3>
                ${achado ? `<span class="tag-status ${achado.status.chave}">${achado.status.nome}</span>` : ""}
            </div>
            <p class="ficha-maquina">${escaparHtml([ficha.titulo, ficha.fabrica].filter(Boolean).join(" · "))}</p>
            <p class="ficha-local">${escaparHtml(local)}</p>
            ${obra}
            ${medidas ? `<dl class="ficha-medidas">${medidas}</dl>` : ""}
            <p class="ficha-origem">${escaparHtml(ficha.origem)}</p>
            ${medidas ? `<button type="button" class="btn-copiar-ficha" data-clique="copiarFicha">📋 Copiar</button>` : ""}
            ${htmlQuemCarrega(ficha.carga, "ficha")}
        </div>
    `;
}


// texto do 📋 Copiar (para o Zap): sem cliente e sem situação
function textoFicha(ficha){

    return [
        `*${ficha.patrimonio}*` + (ficha.titulo ? ` - ${ficha.titulo}` : ""),
        ficha.fabrica,
        ...ficha.medidas.map(([rotulo, valor]) => `${rotulo}: ${valor}`)
    ].filter(Boolean).join("\n");
}


function copiarFicha(){

    if(fichaNaTela) copiar(textoFicha(fichaNaTela), "Ficha copiada");
}


// a busca é um patrimônio (do estoque, ou de um modelo do folder com o número dele): a ficha
function htmlFichaDaBusca(busca){

    const achado = acharPatrimonio(busca);

    const codigo = achado ? "" : codigoFolderDoPatrimonio(busca, maquinasDoFolder());

    const resto = busca.replace(/^(SUB|INUTI)/, "").slice(codigo.length);

    if(!achado && !(codigo && /^[A-Z]?\d{2,}$/.test(resto))){

        fichaNaTela = null;

        return "";
    }

    fichaNaTela = montarFicha(busca, achado);

    return htmlFicha(fichaNaTela);
}


// digitando na busca (data-entrada): redesenha com o que já está carregado
function buscarNoEstoque(){

    if(dadosExibidos) desenharResumo(dadosExibidos);
}
