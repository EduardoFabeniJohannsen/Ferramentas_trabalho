// ======================================
// ANÁLISE DE FRETES - PREÇO POR MODELO E CIDADE (TELA)
// ======================================
// A seção "Frete por modelo e cidade": as caixas de modelo e cidade (ou clicar no nome na tabela), uma linha por modelo ou por cidade (fretes, média, menor, maior, o último e a tendência) e, com os dois escolhidos, por transportadora (com o ⚠️ da mais usada cobrando mais), mês a mês e a lista dos fretes. As contas ficam em analise-modelo-calculo.js.
//
// Só refaz as contas com o que já foi buscado: trocar o modelo ou a cidade não
// busca de novo no banco.

const COLUNAS_PRECO_MODELO = 7;

const TEXTOS_FORA_DO_PRECO = [
    ["varias", "com mais de uma máquina"],
    ["semValor", "sem valor"],
    ["semCidade", "sem cidade no endereço"],
    ["semMaquina", "sem máquina informada"]
];


function escolhaPrecoModelo(){

    return { modelo: $("analiseModelo").value, cidade: $("analiseCidade").value };
}


// as opções em ordem alfabética. A escolhida continua na lista mesmo sem frete
// (senão a caixa trocaria para "todos" sem a pessoa ver)
function preencherOpcoesPreco(id, primeira, nomes){

    const caixa = $(id);

    const escolhida = caixa.value;

    const todas = new Set(nomes);

    if(escolhida) todas.add(escolhida);

    const ordenadas = [...todas].sort((a, b) => a.localeCompare(b, "pt-BR"));

    caixa.replaceChildren(new Option(primeira, ""), ...ordenadas.map(nome => new Option(nome, nome)));

    caixa.value = escolhida;
}


// data-clique do nome na tabela (o data-arg pode virar número: "123")
function escolherModeloAnalise(modelo){

    $("analiseModelo").value = String(modelo);

    desenharPrecoModelo();
}


function escolherCidadeAnalise(cidade){

    $("analiseCidade").value = String(cidade);

    desenharPrecoModelo();
}


function limparPrecoModelo(){

    $("analiseModelo").value = "";

    $("analiseCidade").value = "";

    desenharPrecoModelo();
}


// ======================================
// CÉLULAS
// ======================================

// ▲ (mais caro) em vermelho, ▼ (mais barato) em verde; a seta e o número já
// dizem tudo sem a cor
function textoVariacao(variacao){

    if(Math.abs(variacao) < VARIACAO_ESTAVEL) return { texto: "= estável", classe: "variacao-estavel" };

    return variacao > 0
        ? { texto: `▲ ${porcento(variacao)}`, classe: "variacao-sobe" }
        : { texto: `▼ ${porcento(-variacao)}`, classe: "variacao-desce" };
}


function celulaVariacao(variacao, dica){

    if(variacao === null) return celula("—", "variacao-vazia");

    const { texto, classe } = textoVariacao(variacao);

    const td = celula(texto, classe);

    if(dica) td.title = dica;

    return td;
}


function celulaTendencia(tendencia){

    if(!tendencia){

        const td = celula("—", "variacao-vazia");

        td.title = "Precisa de frete nas duas metades do período";

        return td;
    }

    return celulaVariacao(
        tendencia.variacao,
        `2ª metade do período: ${dinheiro(tendencia.depois)} (${plural(tendencia.fretesDepois, "frete", "fretes")}) · ` +
        `1ª metade: ${dinheiro(tendencia.antes)} (${plural(tendencia.fretesAntes, "frete", "fretes")})`
    );
}


// o nome que abre o modelo (ou a cidade)
function celulaEscolher(nome, acao){

    const td = celula("", "col-nome");

    const botao = criar("button", "link-analise", nome);

    botao.type = "button";

    botao.dataset.clique = acao;

    botao.dataset.arg = nome;

    td.appendChild(botao);

    return td;
}


// acao: a função do nome ("" = só o texto)
function linhaDoPreco(item, acao){

    const linha = criar("tr", item.nome === ROTULO_SEM_TRANSPORTADORA ? "sem-transportadora" : "");

    linha.append(
        acao ? celulaEscolher(item.nome, acao) : celula(item.nome, "col-nome"),
        celula(numeroBR(item.fretes)),
        celula(dinheiro(item.medio)),
        celula(dinheiro(item.menor)),
        celula(dinheiro(item.maior)),
        celula(`${dinheiro(item.ultimo.valor)} em ${dataBR(item.ultimo.data)}`),
        celulaTendencia(item.tendencia)
    );

    return linha;
}


function textoAlertaMaisUsada(alerta){

    return `${alerta.maisUsada} é a mais usada e cobra ${porcento(alerta.diferenca)} a mais que ${alerta.maisBarata}`;
}


// "9 entregas e coletas entram na conta; ficam de fora 2 com mais de uma máquina, 1 sem valor."
function textoForaDoPreco({ fretes, fora, entregasColetas }){

    if(!entregasColetas) return "";

    const entram =
        fretes.length === 1 ? "1 entrega ou coleta entra na conta" : `${numeroBR(fretes.length)} entregas e coletas entram na conta`;

    const partes =
        TEXTOS_FORA_DO_PRECO
            .filter(([motivo]) => fora[motivo])
            .map(([motivo, texto]) => `${numeroBR(fora[motivo])} ${texto}`);

    return partes.length ? `${entram}; ficam de fora ${partes.join(", ")}.` : `${entram}.`;
}


// ======================================
// UMA LINHA POR MODELO OU POR CIDADE
// ======================================

function textoVazioPreco(escolha){

    const tipo = $("analiseTipo").value;

    if(tipo && !TIPOS_PRECO_MODELO.includes(tipo)){

        return "Esta comparação usa só entregas e coletas: escolha Todos os tipos, Entrega ou Coleta.";
    }

    const doQue = [escolha.modelo && `de ${escolha.modelo}`, escolha.cidade && `em ${escolha.cidade}`].filter(Boolean).join(" ");

    return textoVazioAnalise(
        `Nenhuma entrega ou coleta de 1 máquina ${doQue ? doQue + " " : ""}com valor e cidade no período`
    );
}


function desenharLinhasPreco(fretes, escolha, periodo){

    $("tituloNomePreco").innerText = escolha.modelo ? "Cidade" : "Modelo";

    const corpo = $("corpoPrecoModelo");

    const linhas = linhasDoPreco(fretes, escolha, periodo);

    if(!linhas.length){

        linhaVaziaAnalise(corpo, COLUNAS_PRECO_MODELO, textoVazioPreco(escolha));

        return;
    }

    const acao = escolha.modelo ? "escolherCidadeAnalise" : "escolherModeloAnalise";

    corpo.replaceChildren(...linhas.map(item => linhaDoPreco(item, acao)));
}


// ======================================
// UM MODELO EM UMA CIDADE
// ======================================

// colunas por transportadora só quando foi mais de uma
function desenharMesesPreco({ meses, transportadoras }){

    const nomes = transportadoras.length > 1 ? transportadoras.map(item => item.nome) : [];

    const variacao = criar("th", "", "Variação");

    variacao.title = "Frete médio em relação ao mês de cima (o anterior com frete)";

    const cabeca = criar("tr");

    cabeca.append(
        criar("th", "col-nome", "Mês"),
        criar("th", "", "Fretes"),
        criar("th", "", "Frete médio"),
        variacao,
        ...nomes.map(nome => criar("th", "", nome))
    );

    $("cabecaMesesPreco").replaceChildren(cabeca);

    $("corpoMesesPreco").replaceChildren(...meses.map(mes => {

        const linha = criar("tr");

        linha.append(
            celula(nomeDoMes(mes.mes), "col-nome"),
            celula(numeroBR(mes.fretes)),
            celula(dinheiro(mes.medio)),
            celulaVariacao(mes.variacao),
            ...(nomes.length
                ? mes.transportadoras.map(deles => celula(deles ? `${dinheiro(deles.medio)} (${deles.fretes})` : "—"))
                : [])
        );

        return linha;
    }));
}


function desenharFretesPreco(fretes){

    $("tituloFretesPreco").innerText = `Ver os fretes (${numeroBR(fretes.length)})`;

    $("corpoFretesPreco").replaceChildren(...fretes.map(frete => {

        const linha = criar("tr");

        linha.append(
            celula(dataBR(frete.data)),
            celula(rotuloTipo(frete.tipo)),
            celula(frete.transportadora, "col-nome"),
            celula(frete.detalhe?.cliente || "", "col-nome"),
            celula(dinheiro(frete.valor))
        );

        return linha;
    }));
}


function desenharDetalhePreco(detalhe, escolha){

    const { geral } = detalhe;

    const resumo = $("resumoRotaPreco");

    resumo.replaceChildren(
        criar("strong", "", `${escolha.modelo} · ${escolha.cidade}`),
        `: ${plural(geral.fretes, "frete", "fretes")}, média de ${dinheiro(geral.medio)} ` +
        `(de ${dinheiro(geral.menor)} a ${dinheiro(geral.maior)})`
    );

    if(detalhe.alerta) resumo.appendChild(criar("span", "alerta-cidade", `⚠️ ${textoAlertaMaisUsada(detalhe.alerta)}`));

    $("corpoPrecoTransportadoras").replaceChildren(...detalhe.transportadoras.map(item => linhaDoPreco(item, "")));

    desenharMesesPreco(detalhe);

    desenharFretesPreco(detalhe.fretes);
}


// ======================================
// A SEÇÃO
// ======================================

// data-mudanca das caixas de modelo e cidade; também quando a página redesenha
function desenharPrecoModelo(){

    const dados = fretesDoPreco(fretesFiltradosAnalise());

    const periodo = periodoAnalise();

    preencherOpcoesPreco("analiseModelo", "Todos os modelos", dados.fretes.map(frete => frete.modelo));

    const { modelo } = escolhaPrecoModelo();

    preencherOpcoesPreco(
        "analiseCidade",
        "Todas as cidades",
        dados.fretes.filter(frete => !modelo || frete.modelo === modelo).map(frete => frete.cidade)
    );

    const escolha = escolhaPrecoModelo();

    $("foraPrecoModelo").innerText = carregandoAnalise || falhaAnalise ? "" : textoForaDoPreco(dados);

    $("btnLimparPreco").hidden = !escolha.modelo && !escolha.cidade;

    // com os dois escolhidos (e frete), o detalhe; senão, a tabela com o motivo
    const detalhe =
        escolha.modelo && escolha.cidade ? detalheDoPreco(dados.fretes, escolha, periodo) : null;

    $("resumoPrecoModelo").hidden = !!detalhe;

    $("detalhePrecoModelo").hidden = !detalhe;

    if(detalhe) desenharDetalhePreco(detalhe, escolha);

    else desenharLinhasPreco(dados.fretes, escolha, periodo);
}
