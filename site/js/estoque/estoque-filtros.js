// ======================================
// ESTOQUE - FILTROS: A TELA
// ======================================
// O 🔎 Filtros do estoque: o botão (com quantos estão marcados) abre o painel com um grupo por
// filtro (filial, situação, tipo, modelo, marca, ano, cidade da obra e cliente; as contas ficam em
// estoque-filtros-dados.js), cada opção com quantas máquinas tem; marcar redesenha na hora. No
// computador o painel abre embaixo da pesquisa; no celular, por cima, de baixo para cima, com o
// "Ver N máquinas" para fechar. Os marcados aparecem em etiquetas embaixo da pesquisa (✕ tira o
// filtro), com quantas máquinas sobraram e o Limpar. Grupo com muitas opções tem a pesquisa dele.
//
// Os grupos abertos e a pesquisa de cada grupo ficam enquanto a página está aberta (o painel é
// redesenhado a cada marcação). Esc fecha o painel.

// a partir disso, o grupo ganha a pesquisa
const OPCOES_COM_PESQUISA = 10;

const celularEstoque = () => window.matchMedia("(max-width: 700px)").matches;

// os grupos abertos (começa: todos no computador, nenhum no celular)
let gruposFiltroAbertos = null;

// o que foi digitado na pesquisa de cada grupo
const pesquisasFiltro = {};

let painelFiltrosAberto = false;


// os filtros do estoque na tela: ajusta o que está marcado, desenha o botão, as etiquetas e o
// painel e devolve o estoque filtrado (desenharResumo, estoque-render.js)
function filtrarEstoqueParaTela(dados){

    const registros = maquinasDoEstoque(dados);

    ajustarFiltrosAoEstoque(registros);

    const filtrado = aplicarFiltrosEstoque(dados);

    desenharFiltrosEstoque(registros, totalDoResumo(dados), totalDoResumo(filtrado));

    return filtrado;
}


function desenharFiltrosEstoque(registros, total, sobraram){

    const quantos = quantosFiltrosMarcados();

    $("numeroFiltros").textContent = quantos || "";

    $("btnFiltros").classList.toggle("com-filtro", quantos > 0);

    desenharEtiquetasFiltros(total, sobraram);

    $("btnVerFiltrados").textContent = `Ver ${sobraram} ${sobraram === 1 ? "máquina" : "máquinas"}`;

    if(painelFiltrosAberto) desenharGruposFiltros(registros);
}


// "Marca: JLG, Genie ✕" de cada filtro marcado, quantas sobraram e o Limpar
function desenharEtiquetasFiltros(total, sobraram){

    const area = $("etiquetasFiltros");

    area.innerHTML = "";

    area.classList.toggle("oculto", !temFiltroEstoque());

    if(!temFiltroEstoque()) return;

    area.appendChild(criar("span", "sobraram-filtros", `${sobraram} de ${total} ${total === 1 ? "máquina" : "máquinas"}`));

    FILTROS_ESTOQUE.filter(filtro => filtroMarcado(filtro.chave)).forEach(filtro => {

        const rotulos = opcoesMarcadasDoFiltro(filtro).join(", ");

        const etiqueta = criar("button", "etiqueta-filtro", `${filtro.rotulo}: ${rotulos} ✕`);

        etiqueta.type = "button";

        etiqueta.title = `Tirar o filtro ${filtro.rotulo}`;

        etiqueta.addEventListener("click", () => mudarFiltrosEstoque(() => limparFiltroEstoque(filtro.chave)));

        area.appendChild(etiqueta);
    });

    const limpar = criar("button", "limpar-filtros", "Limpar");

    limpar.type = "button";

    limpar.addEventListener("click", limparFiltrosEstoque);

    area.appendChild(limpar);
}


// os rótulos do que está marcado num filtro (pelas máquinas na tela)
function opcoesMarcadasDoFiltro(filtro){

    const rotulos = new Map();

    maquinasDoEstoque(dadosExibidos).forEach(registro => {

        const valor = filtro.valor(registro);

        if(valor && filtrosEstoque[filtro.chave]?.has(valor.chave)) rotulos.set(valor.chave, valor.rotulo);
    });

    return [...filtrosEstoque[filtro.chave]].map(chave => rotulos.get(chave) || chave);
}


function desenharGruposFiltros(registros){

    const area = $("gruposFiltros");

    const rolagem = area.scrollTop;

    const focado = document.activeElement?.closest?.("#gruposFiltros") ? document.activeElement : null;

    const foco = focado ? { filtro: focado.dataset.filtro, valor: focado.dataset.valor, pesquisa: focado.classList.contains("pesquisa-filtro") } : null;

    if(!gruposFiltroAbertos) gruposFiltroAbertos = new Set(celularEstoque() ? [] : FILTROS_ESTOQUE.map(filtro => filtro.chave));

    area.innerHTML = "";

    FILTROS_ESTOQUE.forEach(filtro => {

        const opcoes = opcoesDoFiltro(filtro, registros);

        // um filtro com uma opção só não escolhe nada (a não ser que já esteja marcado)
        if(opcoes.length < 2 && !filtroMarcado(filtro.chave)) return;

        area.appendChild(grupoDoFiltro(filtro, opcoes));
    });

    if(!area.children.length) area.appendChild(criar("p", "vazio-estoque", "Nenhum filtro para este estoque."));

    area.scrollTop = rolagem;

    if(foco){

        const seletor = foco.pesquisa
            ? `.pesquisa-filtro[data-filtro="${foco.filtro}"]`
            : `input[data-filtro="${foco.filtro}"][data-valor="${CSS.escape(foco.valor || "")}"]`;

        area.querySelector(seletor)?.focus({ preventScroll: true });
    }
}


function grupoDoFiltro(filtro, opcoes){

    const grupo = criar("details", "grupo-filtro");

    grupo.dataset.filtro = filtro.chave;

    grupo.open = gruposFiltroAbertos.has(filtro.chave);

    const marcados = filtrosEstoque[filtro.chave]?.size || 0;

    const titulo = criar("summary", "", filtro.rotulo);

    if(marcados) titulo.appendChild(criar("span", "marcados-filtro", String(marcados)));

    grupo.appendChild(titulo);

    if(opcoes.length > OPCOES_COM_PESQUISA){

        const pesquisa = criar("input", "pesquisa-filtro");

        pesquisa.type = "search";

        pesquisa.placeholder = `Procurar ${filtro.rotulo.toLowerCase()}`;

        pesquisa.dataset.filtro = filtro.chave;

        pesquisa.value = pesquisasFiltro[filtro.chave] || "";

        grupo.appendChild(pesquisa);
    }

    const lista = criar("div", "opcoes-filtro");

    opcoes.forEach(opcao => {

        const linha = criar("label", opcao.marcada ? "opcao-filtro marcada" : "opcao-filtro");

        const caixa = criar("input");

        caixa.type = "checkbox";

        caixa.checked = opcao.marcada;

        caixa.dataset.filtro = filtro.chave;

        caixa.dataset.valor = opcao.chave;

        linha.append(caixa, criar("span", "", opcao.rotulo), criar("small", "", String(opcao.quantas)));

        lista.appendChild(linha);
    });

    grupo.appendChild(lista);

    esconderOpcoesPesquisadas(grupo);

    return grupo;
}


// a pesquisa do grupo esconde as opções que não têm o que foi digitado
function esconderOpcoesPesquisadas(grupo){

    const palavras = semAcento(pesquisasFiltro[grupo.dataset.filtro] || "").toUpperCase().split(/\s+/).filter(Boolean);

    grupo.querySelectorAll(".opcao-filtro").forEach(linha => {

        const texto = semAcento(linha.textContent).toUpperCase();

        linha.hidden = !palavras.every(palavra => texto.includes(palavra));
    });
}


// muda os filtros e redesenha o estoque (e o painel)
function mudarFiltrosEstoque(mudar){

    mudar();

    if(dadosExibidos) desenharResumo(dadosExibidos);
}


function limparFiltrosEstoque(){

    mudarFiltrosEstoque(() => limparFiltroEstoque());
}


function alternarFiltrosEstoque(){

    if(painelFiltrosAberto) return fecharFiltrosEstoque();

    painelFiltrosAberto = true;

    $("painelFiltros").hidden = false;

    $("fundoFiltros").hidden = false;

    $("btnFiltros").setAttribute("aria-expanded", "true");

    document.body.classList.add("filtros-abertos");

    if(dadosExibidos) desenharGruposFiltros(maquinasDoEstoque(dadosExibidos));

    else $("gruposFiltros").innerHTML = `<p class="vazio-estoque">O estoque ainda está carregando.</p>`;
}


function fecharFiltrosEstoque(){

    painelFiltrosAberto = false;

    $("painelFiltros").hidden = true;

    $("fundoFiltros").hidden = true;

    $("btnFiltros").setAttribute("aria-expanded", "false");

    document.body.classList.remove("filtros-abertos");
}


// as ligações do painel (estoque-init.js chama)
function ligarFiltrosEstoque(){

    const area = $("gruposFiltros");

    area.addEventListener("change", (evento) => {

        const caixa = evento.target;

        if(caixa.type !== "checkbox") return;

        mudarFiltrosEstoque(() => marcarFiltroEstoque(caixa.dataset.filtro, caixa.dataset.valor, caixa.checked));
    });

    area.addEventListener("input", (evento) => {

        if(!evento.target.classList.contains("pesquisa-filtro")) return;

        pesquisasFiltro[evento.target.dataset.filtro] = evento.target.value;

        esconderOpcoesPesquisadas(evento.target.closest(".grupo-filtro"));
    });

    // o toggle não sobe: escuta na descida
    area.addEventListener("toggle", (evento) => {

        const grupo = evento.target;

        if(!grupo.classList?.contains("grupo-filtro")) return;

        if(grupo.open) gruposFiltroAbertos.add(grupo.dataset.filtro);

        else gruposFiltroAbertos.delete(grupo.dataset.filtro);

    }, true);

    document.addEventListener("keydown", (evento) => {

        if(evento.key === "Escape" && painelFiltrosAberto) fecharFiltrosEstoque();
    });
}
