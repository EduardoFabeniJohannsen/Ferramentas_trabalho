// ======================================
// ESTOQUE - NOS CLIENTES (📍): A TELA
// ======================================
// O 📍 Nos clientes do estoque, para o consultor saber onde estão as máquinas e visitar: no lugar dos cards de status, as obras (estoque-obras-dados.js) por cidade. Cada obra mostra o cliente, o nome da obra, o endereço com o 📍 Maps e as máquinas (modelo, desde quando, o retorno, 🔧 em manutenção, a referência); o ☐ Visitar marca. Com obras marcadas, a barra de baixo abre a 🚗 Rota no Google Maps (sai de onde a pessoa está e segue a ordem em que foram marcadas, até 10) e o 📋 Copiar, para mandar no Zap. Valem a pesquisa do topo e o filtro de prazo; o 🗺️ Mapa (estoque-mapa.js) mostra as mesmas obras. A vista escolhida (📦 Resumo ou 📍 Nos clientes) fica guardada no navegador. Estoque publicado antes dos endereços: avisa para subir a planilha de novo.

const CHAVE_VISTA_ESTOQUE = "estoqueVista";

const DICA_BUSCA_RESUMO = "🔍 Buscar modelo ou patrimônio (ex: WAD26 ou WTE14046)";

const DICA_BUSCA_OBRAS = "🔍 Cidade, cliente, obra ou patrimônio (ex: Brusque)";

// até quantas obras na lista as cidades já vêm abertas
const OBRAS_CIDADES_ABERTAS = 12;

// "resumo" (os cards de status) ou "obras" (📍 Nos clientes)
let vistaEstoque = "resumo";

// as obras do estoque na tela e as da lista (com a pesquisa e o filtro, na ordem das cidades)
let obrasDoEstoque = [];

let obrasNaTela = [];

// as marcadas para a visita (as chaves, na ordem em que foram marcadas)
const obrasMarcadas = new Set();

// as cidades que a pessoa abriu (a lista é redesenhada a cada letra da pesquisa)
const cidadesAbertas = new Set();


function mudarVistaEstoque(vista){

    vistaEstoque = vista === "obras" ? "obras" : "resumo";

    gravarLocal(CHAVE_VISTA_ESTOQUE, vistaEstoque);

    document.querySelectorAll(".btn-vista").forEach(botao => {

        botao.classList.toggle("ativo", botao.dataset.vista === vistaEstoque);

        botao.setAttribute("aria-pressed", String(botao.dataset.vista === vistaEstoque));
    });

    const obras = vistaEstoque === "obras";

    $("barraObras").classList.toggle("oculto", !obras);

    $("resumoEstoque").classList.toggle("vista-obras", obras);

    $("buscaModelo").placeholder = obras ? DICA_BUSCA_OBRAS : DICA_BUSCA_RESUMO;

    if(dadosExibidos) desenharResumo(dadosExibidos);

    atualizarBarraMarcadas();
}


// o filtro de prazo (data-mudanca)
function filtrarObras(){

    if(dadosExibidos) desenharResumo(dadosExibidos);
}


// no lugar dos cards de status (desenharResumo, estoque-render.js)
function desenharObras(dados){

    const area = $("resumoEstoque");

    if(obrasSemEndereco(dados)){

        obrasDoEstoque = [];

        obrasNaTela = [];

        $("resumoObras").textContent = "";

        area.innerHTML = `<p class="aviso-obras">⚠️ Este estoque foi publicado antes de o site guardar os endereços das obras. Suba a planilha de novo (📤 Enviar planilha do estoque) para ver onde estão as máquinas.</p>`;

        atualizarBarraMarcadas();

        return;
    }

    const busca = $("buscaModelo").value;

    const prazo = $("filtroPrazoObras").value;

    obrasDoEstoque = montarObras(dados);

    const cidades = cidadesDasObras(obrasDoEstoque.filter(obra => obraCombina(obra, busca, prazo)));

    obrasNaTela = cidades.flatMap(cidade => cidade.obras);

    const maquinas = obrasNaTela.reduce((soma, obra) => soma + obra.maquinas.length, 0);

    // (sem nenhuma máquina locada, o aviso da lista já diz)
    $("resumoObras").textContent = !obrasDoEstoque.length ? "" :
        `${obrasNaTela.length} de ${obrasDoEstoque.length} obras · ${maquinas} ${maquinas === 1 ? "máquina" : "máquinas"} · ` +
        `${cidades.length} ${cidades.length === 1 ? "cidade" : "cidades"}`;

    // com pesquisa, filtro ou poucas obras, as cidades vêm abertas
    const todasAbertas = !!busca.trim() || !!prazo || obrasNaTela.length <= OBRAS_CIDADES_ABERTAS;

    area.innerHTML =
        cidades.length
            ? cidades.map(cidade => htmlCidadeObras(cidade, todasAbertas || cidadesAbertas.has(cidade.chave))).join("")
            : `<p class="vazio-estoque">${obrasDoEstoque.length ? "Nenhuma obra com esta pesquisa." : "Nenhuma máquina locada neste estoque."}</p>`;

    atualizarBarraMarcadas();
}


function htmlCidadeObras(cidade, aberta){

    const obras = cidade.obras.length;

    return `
        <details class="cidade-obras" data-cidade="${escaparHtml(cidade.chave)}"${aberta ? " open" : ""}>
            <summary>
                <span class="cidade-nome">📍 ${escaparHtml(cidade.chave)}</span>
                <span class="cidade-total">${obras} ${obras === 1 ? "obra" : "obras"} · ${cidade.maquinas} ${cidade.maquinas === 1 ? "máquina" : "máquinas"}</span>
            </summary>
            <div class="grade-obras">${cidade.obras.map(htmlObra).join("")}</div>
        </details>
    `;
}


function htmlObra(obra){

    const marcada = obrasMarcadas.has(obra.chave);

    const maquinas = obra.maquinas.map(maquina => {

        const prazo = prazoRetornoObra(maquina.retorno);

        return `<li>
            <span class="pat">${escaparHtml(maquina.patrimonio)}</span>
            <span class="mod">${escaparHtml(maquina.modelo)}</span>${
            maquina.desde ? `<span>desde ${escaparHtml(dataCurtaObra(maquina.desde))}</span>` : ""}${
            maquina.retorno ? `<span class="ret${prazo ? ` prazo-${prazo}` : ""}">${escaparHtml(textoRetornoObra(maquina.retorno))}</span>` : ""}${
            maquina.manutencao ? `<span class="manut">🔧 em manutenção</span>` : ""}${
            maquina.referencia ? `<span class="ref">Ref. ${escaparHtml(maquina.referencia)}</span>` : ""}
        </li>`;
    }).join("");

    const endereco = obra.endereco.texto
        ? `${escaparHtml(obra.endereco.texto)} <a href="${escaparHtml(linkMapsObra(obra))}" target="_blank" rel="noopener">📍 Maps</a>`
        : "Sem endereço no estoque";

    return `
        <article class="obra-card${marcada ? " marcada" : ""}">
            <label class="obra-marcar" title="Marca para a visita: a 🚗 Rota e o 📋 Copiar levam as marcadas">
                <input type="checkbox" data-mudanca="marcarObra" data-elemento data-obra="${escaparHtml(obra.chave)}"${marcada ? " checked" : ""}>
                Visitar
            </label>
            <h4 class="obra-cliente">${escaparHtml(obra.cliente || "Sem cliente")}${obra.fantasia ? ` <small>(${escaparHtml(obra.fantasia)})</small>` : ""}</h4>
            ${obra.nomes.map(nome => `<p class="obra-nome">🏗️ ${escaparHtml(nome)}</p>`).join("")}
            <p class="obra-endereco">${endereco}</p>
            <ul class="obra-maquinas">${maquinas}</ul>
        </article>
    `;
}


// ---------- marcadas para a visita ----------

// as marcadas que existem no estoque na tela, na ordem em que foram marcadas
function obrasMarcadasNaOrdem(){

    const porChave = new Map(obrasDoEstoque.map(obra => [obra.chave, obra]));

    return [...obrasMarcadas].map(chave => porChave.get(chave)).filter(Boolean);
}


// o ☐ Visitar da obra (data-mudanca) e o botão da janela do pino no 🗺️ Mapa
function marcarObra(elemento){

    const chave = elemento.dataset.obra;

    const marcar = elemento.type === "checkbox" ? elemento.checked : !obrasMarcadas.has(chave);

    if(marcar) obrasMarcadas.add(chave);

    else obrasMarcadas.delete(chave);

    document.querySelectorAll(".obra-card input[data-obra]").forEach(caixa => {

        if(caixa.dataset.obra !== chave) return;

        caixa.checked = marcar;

        caixa.closest(".obra-card").classList.toggle("marcada", marcar);
    });

    atualizarBarraMarcadas();

    return marcar;
}


function atualizarBarraMarcadas(){

    const quantas = vistaEstoque === "obras" ? obrasMarcadasNaOrdem().length : 0;

    $("barraMarcadas").classList.toggle("oculto", !quantas);

    document.querySelector(".estoque-pagina").classList.toggle("com-marcadas", quantas > 0);

    $("textoMarcadas").textContent =
        `${quantas} ${quantas === 1 ? "obra marcada" : "obras marcadas"}` +
        (quantas > MAX_OBRAS_ROTA ? ` (a rota leva as ${MAX_OBRAS_ROTA} primeiras)` : "");
}


function abrirRotaObras(){

    const marcadas = obrasMarcadasNaOrdem().filter(obra => obra.endereco.texto);

    const link = linkRotaObras(marcadas);

    if(!link) return mostrarToast("As obras marcadas não têm endereço no estoque", true);

    if(marcadas.length > MAX_OBRAS_ROTA){

        mostrarToast(`O Google Maps abre até ${MAX_OBRAS_ROTA} paradas: foram as ${MAX_OBRAS_ROTA} primeiras marcadas`);
    }

    window.open(link, "_blank", "noopener");
}


function copiarObrasMarcadas(){

    const marcadas = obrasMarcadasNaOrdem();

    if(marcadas.length) copiar(textoCopiarObras(marcadas), "Obras copiadas");
}


function limparObrasMarcadas(){

    obrasMarcadas.clear();

    if(dadosExibidos) desenharResumo(dadosExibidos);

    atualizarBarraMarcadas();
}


// lembra as cidades que a pessoa abriu ou fechou (pelo clique no título: as que a lista já
// desenha abertas não contam)
document.addEventListener("click", (evento) => {

    const titulo = evento.target instanceof Element ? evento.target.closest(".cidade-obras > summary") : null;

    if(!titulo) return;

    const cidade = titulo.parentElement;

    // o clique ainda vai abrir ou fechar: vale o contrário de agora
    if(cidade.open) cidadesAbertas.delete(cidade.dataset.cidade);

    else cidadesAbertas.add(cidade.dataset.cidade);
});
