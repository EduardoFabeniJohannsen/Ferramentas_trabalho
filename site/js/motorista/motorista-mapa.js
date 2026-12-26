// ======================================
// MINHAS ENTREGAS - MAPA (botão 🗺️ Mapa)
// ======================================
// As entregas do motorista de hoje em diante (as canceladas não) no Google Maps, para ver o caminho antes de sair: um pino por local do cliente, na cor do dia e numerado na ordem do horário, com a lista ao lado (no celular, embaixo) e o "Rota ↗" de cada dia, que abre a rota no Google Maps (sai da W Rental Itajaí). A janela do pino mostra tipo, horário, cliente, máquina (e a que volta) e o local, com "Abrir no Google Maps". O mapa em si é o mesmo da agenda (js/mapa-*.js). Abre em tela cheia; × ou Esc fecha. Carregar depois de js/mapa-paradas.js e de js/entregas-texto.js.


function diaDaEntregaMotorista(entrega){

    return String(entrega.data || "").slice(0, 10);
}


// de hoje em diante, sem as canceladas, por dia e horário
function entregasDoMapaMotorista(){

    const hoje = dataISO(0);

    return (dadosMotorista?.entregas || [])
        .filter(entrega => diaDaEntregaMotorista(entrega) >= hoje && String(entrega.status || "").trim() !== "Cancelado")
        .sort((a, b) =>
            diaDaEntregaMotorista(a).localeCompare(diaDaEntregaMotorista(b)) ||
            chaveHorarioMapa(a.horario).localeCompare(chaveHorarioMapa(b.horario)) ||
            (Number(a.id) || 0) - (Number(b.id) || 0)
        );
}


// os lados da entrega (os campos como a função entregas_motorista devolve)
function ladosMotoristaNoMapa(entrega){

    const lado = (qual) => ({
        nome: String(entrega[`${qual}_nome`] || "").trim(),
        endereco: String(entrega[`${qual}_endereco`] || "").trim(),
        link: String(entrega[`link_${qual}`] || "").trim()
    });

    return ladosNoMapa(entrega.tipo, lado("origem"), lado("destino"));
}


function abrirMapaMotorista(){

    $("painelMapaMotorista").hidden = false;

    // a página de trás não rola junto
    document.body.classList.add("mapa-aberto");

    $("btnMapaMotorista").setAttribute("aria-expanded", "true");

    return mostrarParadasNoMapa(
        montarParadasMapa(entregasDoMapaMotorista(), ladosMotoristaNoMapa, diaDaEntregaMotorista),
        {
            idMapa: "mapaMotorista",
            textoVazio: "Nenhuma entrega sua de hoje em diante para mostrar no mapa."
        }
    );
}


function fecharMapaMotorista(){

    $("painelMapaMotorista").hidden = true;

    document.body.classList.remove("mapa-aberto");

    $("btnMapaMotorista").setAttribute("aria-expanded", "false");

    janelaMapa?.close();
}


document.addEventListener("keydown", (evento) => {

    if(evento.key === "Escape" && !$("painelMapaMotorista").hidden) fecharMapaMotorista();
});


// ---------- o que a lista e o pino mostram (js/mapa-paradas.js) ----------

function tituloParadaMapa(parada){

    const { item, lado } = parada;

    return [
        horarioMotorista(item.horario),
        rotuloTipo(item.tipo) + (parada.papel ? ` (${parada.papel.toLowerCase()})` : ""),
        item.cliente || lado.nome || "sem cliente"
    ].join(" · ");
}


// "Hoje · 02/12 · Quarta-feira"
function tituloDiaMapa(dia){

    return tituloDiaMotorista(dia, dataISO(0));
}


function conteudoJanelaMapa(parada){

    const { item, lado, ponto } = parada;

    const caixa = criar("div", "mapa-info");

    caixa.appendChild(
        criar(
            "strong",
            "",
            `${parada.numero} · ${rotuloTipo(item.tipo)} · ${horarioMotorista(item.horario)}` +
            (parada.dia ? ` · ${dataBR(parada.dia).slice(0, 5)}` : "")
        )
    );

    caixa.appendChild(criar("div", "mapa-info-cliente", item.cliente || lado.nome || "Sem cliente"));

    [
        ["Máquina", item.plataforma],
        ["Traz de volta", TIPOS_COM_RECOLHA.includes(item.tipo) ? item.plataforma_recolha : ""],
        ["Status", item.status],
        [parada.papel || "Local", [lado.nome, lado.endereco].filter(Boolean).join(" — ")]
    ]
        .filter(([, valor]) => valor)
        .forEach(([rotulo, valor]) => {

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

    botoes.appendChild(abrir);

    caixa.appendChild(botoes);

    return caixa;
}
