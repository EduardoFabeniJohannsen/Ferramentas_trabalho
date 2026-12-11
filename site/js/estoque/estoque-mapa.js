// ======================================
// ESTOQUE - NOS CLIENTES: O MAPA (🗺️ Mapa)
// ======================================
// As obras da lista do 📍 Nos clientes (a pesquisa e o filtro valem) no Google Maps, em tela cheia: um pino por obra, numerado e na cor da cidade, com a lista ao lado (no celular, embaixo) separada por cidade e o "Rota ↗" de cada cidade, que sai de onde a pessoa está. A janela do pino mostra o cliente, a obra, o endereço e as máquinas, com "Abrir no Google Maps" e o ☐ Visitar (o mesmo da lista). O mapa em si é o mesmo da agenda e da Minhas entregas (js/mapa-*.js): o local de cada obra é procurado pelo endereço e fica guardado neste navegador. × ou Esc fecha. Carregar depois de js/mapa-paradas.js e de estoque-obras.js.

// as cores das cidades, na ordem da lista (texto escuro por cima)
const CORES_CIDADES_MAPA = ["#60a5fa", "#f472b6", "#34d399", "#fbbf24", "#a78bfa", "#fb923c", "#22d3ee", "#a3e635", "#f87171", "#e879f9"];

// as cidades no mapa, na ordem da lista (a cor de cada uma)
let cidadesNoMapa = [];


function abrirMapaObras(){

    const obras = obrasNaTela.filter(obra => obra.endereco.texto);

    cidadesNoMapa = [...new Set(obras.map(obra => obra.cidade))];

    $("painelMapaObras").hidden = false;

    // a página de trás não rola junto
    document.body.classList.add("mapa-aberto");

    return mostrarParadasNoMapa(
        montarParadasMapa(obras, obra => [{ nome: obra.nomes[0] || obra.cliente, endereco: obra.endereco.texto, link: "" }], obra => obra.cidade),
        {
            idMapa: "mapaObras",
            textoVazio: "Nenhuma obra com endereço na lista para mostrar no mapa."
        }
    );
}


function fecharMapaObras(){

    $("painelMapaObras").hidden = true;

    document.body.classList.remove("mapa-aberto");

    janelaMapa?.close();
}


document.addEventListener("keydown", (evento) => {

    if(evento.key === "Escape" && !$("painelMapaObras").hidden) fecharMapaObras();
});


// ---------- o que o mapa da página mostra (js/mapa-google.js e js/mapa-paradas.js) ----------

function corGrupoMapa(cidade){

    const indice = cidadesNoMapa.indexOf(cidade);

    return indice < 0 ? "#94a3b8" : CORES_CIDADES_MAPA[indice % CORES_CIDADES_MAPA.length];
}


// a rota sai de onde a pessoa está (o Google Maps usa o GPS ou pergunta)
function saidaRotaMapa(){

    return "";
}


function textoRotaMapa(cidade){

    return `Abre no Google Maps a rota pelas obras de ${cidade}, saindo de onde você está (na ordem da lista, até ${MAX_PARADAS_ROTA})`;
}


function tituloParadaMapa(parada){

    const { item } = parada;

    const maquinas = item.maquinas.length;

    return `${item.cliente || "Sem cliente"} · ${maquinas} ${maquinas === 1 ? "máquina" : "máquinas"}`;
}


function tituloDiaMapa(cidade){

    return `📍 ${cidade}`;
}


function conteudoJanelaMapa(parada){

    const { item, lado, ponto } = parada;

    const caixa = criar("div", "mapa-info");

    caixa.appendChild(criar("strong", "", `${parada.numero} · ${item.cidade}`));

    caixa.appendChild(criar("div", "mapa-info-cliente", item.cliente || "Sem cliente"));

    [
        ...item.nomes.map(nome => ["Obra", nome]),
        ["Endereço", item.endereco.texto],
        ...item.maquinas.map(maquina => ["Máquina", textoMaquinaObra(maquina)])
    ].forEach(([rotulo, valor]) => {

        const linha = criar("div", "mapa-info-linha");

        linha.append(criar("span", "mapa-info-rotulo", rotulo + ": "), document.createTextNode(valor));

        caixa.appendChild(linha);
    });

    caixa.appendChild(criar("small", "mapa-info-precisao", textoPrecisaoMapa(ponto)));

    const botoes = criar("div", "mapa-info-botoes");

    const abrir = criar("a", "", "Abrir no Google Maps");

    abrir.href = linkAbrirNoMaps(lado, ponto);

    abrir.target = "_blank";

    abrir.rel = "noopener";

    // o mesmo ☐ Visitar da lista (a barra das marcadas aparece ao fechar o mapa)
    const visitar = criar("button", "btn-secundario", "");

    visitar.type = "button";

    visitar.dataset.obra = item.chave;

    const mostrar = () => { visitar.textContent = obrasMarcadas.has(item.chave) ? "✅ Marcada para visitar" : "☐ Visitar"; };

    mostrar();

    visitar.addEventListener("click", () => {

        marcarObra(visitar);

        mostrar();
    });

    botoes.append(abrir, visitar);

    caixa.appendChild(botoes);

    return caixa;
}
