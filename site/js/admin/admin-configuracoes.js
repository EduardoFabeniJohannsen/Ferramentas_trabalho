// ======================================
// ADMIN - CONFIGURAÇÕES
// ======================================
// A aba ⚙️ Configurações: as decisões do sistema (o cadastro do configuracoes.js), por área, cada uma
// com o nome, o valor, o porquê e o nome da constante, em cinza (é por ele que se pede a mudança). As
// que também valem no banco levam 🗄️ e onde ficam (mudar uma delas precisa de SQL). As marcadas com
// `editavel` (a guarda das 📷 fotos da máquina e a recarga sozinha da Minhas entregas e da Agenda) o admin muda ali mesmo, no ✏️ Mudar: o número entre o
// mínimo e o máximo, com Enter ou Salvar (Esc cancela); diminuir pergunta antes, dizendo o que se
// perde. O valor novo vai para a tabela configuracoes_mudadas, que o banco lê
// (configuracoes-mudadas.js), e a linha diz quem mudou, quando e o valor de quando ninguém mudou;
// sem o SQL dela, a linha avisa e não tem o ✏️. As outras mudam no configuracoes.js. A pesquisa acha
// pela área, nome, valor, explicação ou constante, todas as palavras, sem acento e sem diferença de
// maiúscula.


// a decisão com o ✏️ aberto (o número sendo escrito) ou null
let configuracaoEditando = null;


// o que a pesquisa olha em cada decisão, sem acento e em minúsculas
function textoPesquisaConfiguracao(item){

    return semAcento(
        [item.area, item.nome, textoAtualConfiguracao(item.constante), item.explica, item.constante, item.banco || ""].join(" ")
    ).toLowerCase();
}


// ao abrir o Admin: o valor das que o admin muda vem do banco
async function carregarConfiguracoesAdmin(){

    await lerConfiguracoesMudadas();

    desenharConfiguracoes();
}


// quem mudou, quando e o valor de quando ninguém mudou; sem o SQL, o aviso
function notaConfiguracao(item){

    const mudanca = mudancaConfiguracao(item.constante);

    if(mudanca){

        const quem = mudanca.mudado_por ? ` por ${usuarioDoLogin(mudanca.mudado_por)}` : "";

        const quando = mudanca.mudado_em ? ` em ${dataHoraBR(mudanca.mudado_em)}` : "";

        return `✏️ Mudado no Admin${quem}${quando}; sem mudar, ${textoConfiguracao(item.constante)}.`;
    }

    if(erroConfiguracoesMudadas === "sql"){

        return "✏️ O admin muda aqui depois do SQL da tabela configuracoes_mudadas (fica fora do repositório); até lá, vale este.";
    }

    return "";
}


function botaoConfiguracao(texto, classe, acao, constante){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    botao.dataset.clique = acao;

    if(constante) botao.dataset.arg = constante;

    return botao;
}


// o número sendo escrito, com a unidade, o Salvar, o Cancelar e de quanto a quanto pode
function editorConfiguracao(item){

    const { minimo, maximo } = item.editavel;

    const campo = criar("input", "numero-configuracao");

    Object.assign(campo, { type: "number", min: String(minimo), max: String(maximo), step: "1", inputMode: "numeric" });

    campo.value = String(valorAtualConfiguracao(item.constante));

    campo.setAttribute("aria-label", item.nome);

    const numero = criar("label", "campo-configuracao");

    numero.append(campo, criar("span", "unidade-configuracao", item.unidade));

    const caixa = criar("div", "editor-configuracao");

    caixa.append(
        numero,
        botaoConfiguracao("Salvar", "btn-salvar-configuracao", "salvarConfiguracao", item.constante),
        botaoConfiguracao("Cancelar", "btn-cancelar-configuracao", "cancelarConfiguracao"),
        criar("span", "limites-configuracao",
            `De ${textoValorConfiguracao(minimo, item.unidade)} a ${textoValorConfiguracao(maximo, item.unidade)}.`)
    );

    return caixa;
}


// o valor de agora e, na que o admin muda, o ✏️ Mudar (ou o número sendo escrito)
function celulaValorConfiguracao(item){

    const celula = criar("td", "col-valor");

    if(item.editavel && configuracaoEditando === item.constante){

        celula.appendChild(editorConfiguracao(item));

        return celula;
    }

    celula.appendChild(criar("span", "valor-configuracao", textoAtualConfiguracao(item.constante)));

    if(item.editavel && erroConfiguracoesMudadas !== "sql"){

        celula.appendChild(botaoConfiguracao("✏️ Mudar", "btn-mudar-configuracao", "editarConfiguracao", item.constante));
    }

    return celula;
}


function linhaConfiguracao(item){

    const linha = criar("tr");

    linha.dataset.constante = item.constante;

    const decisao = criar("td", "col-decisao");

    decisao.appendChild(criar("strong", "", item.nome));

    decisao.appendChild(criar("code", "constante-configuracao", item.constante));

    const porque = criar("td", "col-porque", item.explica);

    if(item.banco) porque.appendChild(criar("span", "banco-configuracao", `🗄️ No banco: ${item.banco}.`));

    const nota = item.editavel ? notaConfiguracao(item) : "";

    if(nota) porque.appendChild(criar("span", "nota-configuracao", nota));

    linha.append(decisao, celulaValorConfiguracao(item), porque);

    return linha;
}


// ======================================
// O ✏️ MUDAR
// ======================================

function campoConfiguracao(constante){

    return document.querySelector(`#listaConfiguracoes tr[data-constante="${constante}"] .numero-configuracao`);
}


function editarConfiguracao(constante){

    configuracaoEditando = constante;

    desenharConfiguracoes();

    const campo = campoConfiguracao(constante);

    campo?.focus();

    campo?.select();
}


function cancelarConfiguracao(){

    configuracaoEditando = null;

    desenharConfiguracoes();
}


// confere o número, pergunta antes de diminuir e grava; o mesmo valor só fecha
async function salvarConfiguracao(constante){

    const item = itemConfiguracao(constante);

    const campo = campoConfiguracao(constante);

    if(!campo) return;

    const valor = campo.value.trim() === "" ? NaN : Number(campo.value);

    const antes = valorAtualConfiguracao(constante);

    if(valor === antes) return cancelarConfiguracao();

    const invalido = erroValorConfiguracao(constante, valor);

    if(invalido){

        mostrarToast(invalido, true);

        campo.focus();

        return;
    }

    const de = `${item.nome}: de ${textoValorConfiguracao(antes, item.unidade)} para ${textoValorConfiguracao(valor, item.unidade)}?`;

    if(valor < antes && item.editavel.aoDiminuir && !confirm(`${de}\n\n${item.editavel.aoDiminuir}`)) return;

    const botao = campo.closest("tr").querySelector(".btn-salvar-configuracao");

    botao.disabled = true;

    botao.innerText = "Salvando...";

    const erro = await salvarConfiguracaoMudada(constante, valor);

    if(erro){

        mostrarToast(erro, true);

        // sem o SQL não adianta tentar de novo: fecha (a linha avisa)
        if(erroConfiguracoesMudadas === "sql") return cancelarConfiguracao();

        botao.disabled = false;

        botao.innerText = "Salvar";

        return;
    }

    configuracaoEditando = null;

    desenharConfiguracoes();

    mostrarToast(`${item.nome}: ${textoAtualConfiguracao(constante)}.`);
}


// no número: Enter salva e Esc cancela
function teclaConfiguracao(evento){

    const campo = evento.target.closest?.(".numero-configuracao");

    if(!campo) return;

    if(evento.key === "Enter"){

        evento.preventDefault();

        salvarConfiguracao(campo.closest("tr").dataset.constante);
    }

    if(evento.key === "Escape") cancelarConfiguracao();
}


// ======================================
// A LISTA
// ======================================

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
