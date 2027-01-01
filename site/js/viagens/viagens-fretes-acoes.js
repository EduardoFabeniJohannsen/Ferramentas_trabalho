// ======================================
// VIAGENS DA TRANSPORTADORA - TABELA DE FRETES (BOTÕES)
// ======================================
// Os botões da barra da 💲 Tabela de fretes: a Cidade (uma só ou todas), ＋ Cidade e ＋ Modelo (com as
// sugestões das tabelas das outras transportadoras que faltam nesta; o nome fica como o banco guarda,
// e a coluna ou a linha nova só fica se ganhar valor e for salva; o ＋ Modelo também liga a máquina
// desligada no 🚚 Equipamentos), 📈 Reajustar (um percentual em todos os valores da tabela, de todas
// as cidades, arredondando para o real; NÃO CARREGA e vazio ficam), ↻ Recarregar (pede para salvar ou
// descartar antes) e o Descartar da barra do 💾 Salvar (que pergunta antes e volta o 🚚 Equipamentos
// ao padrão). Um formulário só, embaixo da barra, para o botão tocado; Enter confirma e Esc fecha.


// o que o formulário faz: "" (fechado) | "cidade" | "modelo" | "reajuste"
let formFretes = "";

const FORMULARIOS_FRETES = {
    cidade: {
        rotulo: "Cidade nova",
        exemplo: "Ex.: BALNEARIO PICARRAS",
        nota: "A coluna nova fica na tabela quando ganhar valor e você salvar.",
        botao: "＋ Pôr a cidade"
    },
    modelo: {
        rotulo: "Modelo novo",
        exemplo: "Ex.: WAE14",
        nota: "A linha nova fica na tabela quando ganhar valor e você salvar. As máquinas desligadas no 🚚 Equipamentos também estão na lista: escolher liga de novo.",
        botao: "＋ Pôr o modelo"
    },
    reajuste: {
        rotulo: "Reajuste (%)",
        exemplo: "Ex.: 5 ou -3",
        nota: "Muda todos os valores da tabela, de todas as cidades, e arredonda para o real. NÃO CARREGA e vazio ficam como estão. Só vale depois do 💾 Salvar.",
        botao: "📈 Aplicar"
    }
};


function escolherCidadeFretes(){

    cidadeFretes = $("cidadeFretes").value;

    desenharTabelaFretes();
}


function abrirFormFretes(qual){

    const info = FORMULARIOS_FRETES[qual];

    if(!info || !fretesViagens?.transportadora) return;

    formFretes = qual;

    // as sugestões: as das tabelas das outras que ainda não estão nesta
    const sugestoes =
        qual === "cidade" ? fretesViagens.tabela.sugestoesCidades.filter(cidade => !cidadesFretes().includes(cidade))
            : qual === "modelo" ? fretesViagens.tabela.sugestoesModelos.filter(modelo => !modelosFretes().includes(modelo))
                : [];

    $("sugestoesFretes").replaceChildren(...sugestoes.map(texto => {

        const opcao = criar("option");

        opcao.value = texto;

        return opcao;
    }));

    const campo = $("campoFormFretes");

    campo.value = "";

    campo.placeholder = info.exemplo;

    campo.inputMode = qual === "reajuste" ? "decimal" : "text";

    if(qual === "reajuste") campo.removeAttribute("list");

    else campo.setAttribute("list", "sugestoesFretes");

    $("rotuloFormFretes").textContent = info.rotulo;

    $("notaFormFretes").textContent = info.nota;

    $("btnConfirmarFormFretes").textContent = info.botao;

    $("formFretes").hidden = false;

    campo.focus();
}


function fecharFormFretes(){

    formFretes = "";

    $("formFretes").hidden = true;
}


function confirmarFormFretes(){

    const texto = $("campoFormFretes").value;

    if(formFretes === "reajuste") aplicarReajusteFretes(texto);

    else if(formFretes === "cidade") porCidadeFretes(texto);

    else if(formFretes === "modelo") porModeloFretes(texto);
}


function porCidadeFretes(texto){

    const cidade = normalizarCidadeFrete(texto);

    if(!CIDADE_FRETE_VALIDA.test(cidade)){

        mostrarToast("Cidade inválida: só letras, como BALNEARIO PICARRAS", true);

        return;
    }

    const nova = !cidadesFretes().includes(cidade);

    if(nova) extrasFretes.cidades.push(cidade);

    fecharFormFretes();

    // mostrando uma cidade só, passa para a nova
    if(cidadeFretes) cidadeFretes = cidade;

    desenharCidadesFretes();

    desenharTabelaFretes();

    const primeiro = modelosFretes()[0];

    if(primeiro) focarCelulaFretes(chaveFrete(primeiro, cidade));

    mostrarToast(nova ? `${cidade} na tabela: preencha os valores e toque em 💾 Salvar` : `${cidade} já está na tabela`);
}


function porModeloFretes(texto){

    const modelo = normalizarModeloFrete(texto);

    if(!MODELO_FRETE_VALIDO.test(modelo)){

        mostrarToast("Modelo inválido: como WAE14 ou WTE8", true);

        return;
    }

    const novo = !modelosFretes().includes(modelo);

    if(!candidatosFretes().includes(modelo)) extrasFretes.modelos.push(modelo);

    // a desligada no 🚚 Equipamentos liga de novo
    if(novo) ligarModeloFretes(modelo, true);

    fecharFormFretes();

    desenharFretesViagens();

    const primeira = cidadesNaTelaFretes()[0];

    if(primeira) focarCelulaFretes(chaveFrete(modelo, primeira));

    mostrarToast(novo ? `${modelo} na tabela: preencha os valores e toque em 💾 Salvar` : `${modelo} já está na tabela`);
}


// 📈 em todos os valores da tabela (o que já foi digitado também), de todas as cidades
function aplicarReajusteFretes(texto){

    const percentual = lerPercentualFrete(texto);

    if(percentual === null){

        mostrarToast("Percentual inválido: 5 para +5% ou -3 para -3%", true);

        return;
    }

    let quantos = 0;

    modelosFretes().forEach(modelo => cidadesFretes().forEach(cidade => {

        const chave = chaveFrete(modelo, cidade);

        const novo = reajustarValorFrete(valorAtualFrete(fretesViagens.tabela, rascunhoFretes, chave), percentual);

        if(novo === null) return;

        quantos++;

        if(novo === (fretesViagens.tabela.valores.get(chave) || "")) rascunhoFretes.delete(chave);

        else rascunhoFretes.set(chave, novo);
    }));

    fecharFormFretes();

    desenharTabelaFretes();

    desenharBarraSalvarFretes();

    const sinal = percentual > 0 ? "+" : "";

    mostrarToast(quantos
        ? `📈 ${sinal}${String(percentual).replace(".", ",")}% em ${textoQuantosValoresFretes(quantos)}: confira e toque em 💾 Salvar`
        : "Nenhum valor para reajustar", !quantos);
}


function recarregarFretesViagens(){

    if(temMudancasFretes()){

        mostrarToast("Salve ou descarte as alterações antes de recarregar", true);

        return;
    }

    carregarFretesViagens();
}


function descartarFretes(){

    if(temMudancasFretes() && !confirm("Descartar os valores da tabela de fretes que ainda não foram salvos?")) return;

    rascunhoFretes = new Map();

    extrasFretes = { modelos: [], cidades: [] };

    escolhasFretes = new Map();

    fecharFormFretes();

    desenharFretesViagens();

    mostrarToast("Alterações descartadas");
}


// o campo da célula na tela (mostrando outra cidade, passa para a dela), rolado até o meio
function focarCelulaFretes(chave){

    const cidade = chave.split("|")[1];

    if(cidadeFretes && cidadeFretes !== cidade){

        cidadeFretes = cidade;

        desenharCidadesFretes();

        desenharTabelaFretes();
    }

    const campo = campoFretes(chave);

    if(!campo) return;

    campo.focus({ preventScroll: true });

    campo.scrollIntoView({ block: "center", inline: "center" });

    campo.select();
}
