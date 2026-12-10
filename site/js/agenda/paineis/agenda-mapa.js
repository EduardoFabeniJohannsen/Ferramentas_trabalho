// ======================================
// AGENDA - MAPA (botão 🗺️ Mapa)
// ======================================
// Mostra no Google Maps os agendamentos que estão na lista (os filtros valem), em ordem de dia e
// horário: um pino por local do cliente, na cor do dia, com o número da lista ao lado do mapa. Pino
// apagado = local aproximado (achado pelo endereço). As unidades da W Rental aparecem como
// quadrados "W". O mapa em si (Google Maps, pinos, lista, rota do dia) é o mesmo da Minhas
// entregas, em `js/mapa-*.js`: aqui ficam quais agendamentos entram, o título de cada parada e a
// janela do pino (tipo, horário, cliente, máquina, transportadora, status e o local, com "Abrir no
// Google Maps" e "✏️ Editar"). Carregar depois de js/mapa-paradas.js e de agenda-carregamento.js.


// os agendamentos da lista (os filtros valem), por dia e horário; sem data no fim
function agendamentosDoMapa(){

    return [...filtrarAgendamentos()].sort((a, b) => {

        const diaA = dataDaTela(a) || "9999-99-99";

        const diaB = dataDaTela(b) || "9999-99-99";

        if(diaA !== diaB) return diaA < diaB ? -1 : 1;

        const horaA = chaveHorarioMapa(horarioDaTela(a));

        const horaB = chaveHorarioMapa(horarioDaTela(b));

        if(horaA !== horaB) return horaA < horaB ? -1 : 1;

        return (Number(a.id) || 0) - (Number(b.id) || 0);
    });
}


// os lados do agendamento da agenda (campos já convertidos pelo agenda-banco.js)
function ladosAgendaNoMapa(item){

    return ladosNoMapa(
        item.tipo,
        { nome: item.origemNome, endereco: item.origemEndereco, link: item.linkOrigem },
        { nome: item.destinoNome, endereco: item.destinoEndereco, link: item.linkDestino }
    );
}


function abrirMapaAgenda(){

    $("modalMapa").classList.add("aberto");

    return mostrarParadasNoMapa(
        montarParadasMapa(agendamentosDoMapa(), ladosAgendaNoMapa, dataDaTela),
        {
            idMapa: "mapaAgenda",
            textoVazio: "Nenhum local para mostrar: a lista da agenda está vazia ou sem endereço do cliente (confira os filtros)."
        }
    );
}


function fecharMapaAgenda(){

    $("modalMapa").classList.remove("aberto");

    janelaMapa?.close();
}


// ---------- o que a lista e o pino mostram (js/mapa-paradas.js) ----------

function tituloParadaMapa(parada){

    const { item, lado } = parada;

    return [
        horarioDaTela(item) || "sem horário",
        rotuloTipo(item.tipo) + (parada.papel ? ` (${parada.papel.toLowerCase()})` : ""),
        item.cliente || lado.nome || "sem cliente"
    ].join(" · ");
}


function tituloDiaMapa(dia){

    return tituloDoDia(dia);
}


function conteudoJanelaMapa(parada){

    const { item, lado, ponto } = parada;

    const caixa = criar("div", "mapa-info");

    caixa.appendChild(
        criar(
            "strong",
            "",
            `${parada.numero} · ${rotuloTipo(item.tipo)} · ${horarioDaTela(item) || "sem horário"}` +
            (parada.dia ? ` · ${dataBR(parada.dia).slice(0, 5)}` : "")
        )
    );

    caixa.appendChild(criar("div", "mapa-info-cliente", item.cliente || lado.nome || "Sem cliente"));

    [
        ["Máquina", item.plataforma],
        ["Transportadora", item.transportadora || "A definir"],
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

    const editar = criar("button", "btn-secundario", "✏️ Editar");

    editar.type = "button";

    editar.addEventListener("click", () => {

        fecharMapaAgenda();

        abrirModalAgenda(item.id);
    });

    botoes.append(abrir, editar);

    caixa.appendChild(botoes);

    return caixa;
}
