// ======================================
// AGENDA - DIAS ANTERIORES
// ======================================
// No transportador, os concluídos e cancelados de até anteontem ficam numa barra só, no lugar
// deles na tabela, com a contagem: o ⏪ Mostrar desenha as linhas e o ⏪ Esconder junta de novo, e a
// escolha fica neste navegador, por usuário (agendaDiasAnteriores). Pesquisando ou com o filtro de
// datas, nada se junta; a expedição já não mostra os concluídos e cancelados. Os de antes que ainda
// estão abertos (a confirmar, confirmado ou em rota) continuam aparecendo. Carregar antes de
// agenda-init.js.
//
// Por que: num mês a agenda tem umas 250 linhas e mais de 200 já terminaram; desenhar todas a cada
// abertura e a cada atualização ao vivo custava quase 1 s, e quem abre quer ver de ontem para a
// frente. O texto do botão não muda com a contagem (fica ao lado), para o Histórico de uso do Admin
// juntar os cliques num item só.

// "1" = mostrando os dias anteriores
const CHAVE_AGENDA_DIAS_ANTERIORES = "agendaDiasAnteriores";

const STATUS_DIAS_ANTERIORES = [STATUS_CONCLUIDO, "Cancelado"];


function chaveDiasAnteriores(){

    return `${CHAVE_AGENDA_DIAS_ANTERIORES}:${usuarioAgenda || "local"}`;
}


function mostrandoDiasAnteriores(){

    return lerLocal(chaveDiasAnteriores()) === "1";
}


function alternarDiasAnteriores(){

    if(mostrandoDiasAnteriores()){

        removerLocal(chaveDiasAnteriores());

    }else{

        gravarLocal(chaveDiasAnteriores(), "1");
    }

    renderizarAgenda();
}


// sem pesquisa (acha qualquer um) e sem filtro de datas (a escolha é dele)
function juntaDiasAnteriores(){

    return !buscandoAgenda() && datasOcultas.size === 0;
}


// os da lista que a barra junta: { itens, mostrando, colocada (a barra já entrou na tabela) }
function juntarDiasAnteriores(lista){

    const ontem = dataISO(-1);

    const itens =
        juntaDiasAnteriores()
            ? new Set(lista.filter(item => dataDaTela(item) < ontem && STATUS_DIAS_ANTERIORES.includes(item.status)))
            : new Set();

    return { itens, mostrando: mostrandoDiasAnteriores(), colocada: false };
}


// "219 concluídos e 3 cancelados"
function textoContagemDiasAnteriores(itens){

    const concluidos = [...itens].filter(item => item.status === STATUS_CONCLUIDO).length;

    const cancelados = itens.size - concluidos;

    const partes = [];

    if(concluidos) partes.push(`${concluidos} ${concluidos === 1 ? "concluído" : "concluídos"}`);

    if(cancelados) partes.push(`${cancelados} ${cancelados === 1 ? "cancelado" : "cancelados"}`);

    return partes.join(" e ");
}


// a barra entra uma vez só, no lugar do primeiro dos juntados (ou no alto, sem os dias separados).
// true = entrou agora
function colocarBarraDiasAnteriores(anteriores, corpo, totalColunas){

    if(anteriores.colocada || !anteriores.itens.size) return false;

    anteriores.colocada = true;

    const linha = criar("tr", "ag-dias-anteriores");

    const celula = criar("th");

    celula.colSpan = totalColunas;

    const botao =
        criar(
            "button",
            "btn-dias-anteriores",
            anteriores.mostrando ? "⏪ Esconder os dias anteriores ▴" : "⏪ Mostrar os dias anteriores ▾"
        );

    botao.type = "button";

    botao.dataset.clique = "alternarDiasAnteriores";

    botao.setAttribute("aria-expanded", String(anteriores.mostrando));

    const anteontem = formatarData(new Date(dataISO(-2) + "T00:00:00")).slice(0, 5);

    const caixa = criar("div", "ag-dias-anteriores-caixa");

    caixa.appendChild(botao);

    caixa.appendChild(
        criar(
            "span",
            "ag-dias-anteriores-conta",
            `Até anteontem (${anteontem}): ${textoContagemDiasAnteriores(anteriores.itens)}`
        )
    );

    celula.appendChild(caixa);

    linha.appendChild(celula);

    corpo.appendChild(linha);

    return true;
}
