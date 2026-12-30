// ======================================
// PROPOSTAS - AVISOS E LISTAS DE SUGESTÃO
// ======================================
// Avisos de falha/offline (das tabelas e das regras comerciais) e datalists de equipamentos e
// cidades.

// ======================================
// AVISOS DO CARREGAMENTO
// ======================================
// Chamado pelo init depois de carregar as duas tabelas.
// Deixa o motivo visível na tela (faixa + toast + painéis)
// em vez de só no console.

function mostrarAvisoDadosSalvos(){

    const formatar = (iso) =>
        new Date(iso).toLocaleString(
            "pt-BR",
            { dateStyle: "short", timeStyle: "short" }
        );

    const partes = [];

    if(tabelaPrecosSalvaEm){
        partes.push(`preços (${formatar(tabelaPrecosSalvaEm)})`);
    }

    if(tabelaFretesSalvaEm){
        partes.push(`fretes (${formatar(tabelaFretesSalvaEm)})`);
    }

    if(regrasComerciaisSalvasEm){
        partes.push(`regras comerciais (${formatar(regrasComerciaisSalvasEm)})`);
    }

    let aviso =
        $("avisoDadosSalvos");

    if(!partes.length){

        if(aviso) aviso.remove();

        return;
    }

    if(!aviso){

        const container =
            document.querySelector(".container");

        if(!container) return;

        aviso =
            document.createElement("div");

        aviso.id = "avisoDadosSalvos";

        aviso.style.cssText =
            "width:100%;max-width:1100px;box-sizing:border-box;" +
            "text-align:center;padding:10px 14px;border-radius:8px;" +
            "background:#78350f;color:#fde68a;font-size:14px;";

        container.prepend(aviso);
    }

    aviso.innerText =
        `⚠️ Sem conexão com o servidor. Usando tabelas salvas no navegador: ${partes.join(" e ")}. Os valores podem estar desatualizados.`;
}


// sem as regras comerciais (nem a cópia do aparelho): a faixa vermelha em cima, com o motivo. A
// Proposta Zap, o Copiar frete e o Copiar faturamento não copiam e o Resumo avisa
function mostrarAvisoSemRegras(){

    let aviso = $("avisoSemRegras");

    if(regrasComerciaisCarregadas()){

        if(aviso) aviso.remove();

        return;
    }

    if(!aviso){

        const container = document.querySelector(".container");

        if(!container) return;

        aviso = criar("div");

        aviso.id = "avisoSemRegras";

        aviso.style.cssText =
            "width:100%;max-width:1100px;box-sizing:border-box;" +
            "text-align:center;padding:10px 14px;border-radius:8px;" +
            "background:#7f1d1d;color:#fecaca;font-size:14px;";

        container.prepend(aviso);
    }

    aviso.innerText = avisoSemRegrasComerciais();
}


function avisarFalhaCarregamento(){

    mostrarAvisoDadosSalvos();

    mostrarAvisoSemRegras();

    const falhouTabela =
        Boolean(erroTabelaPrecos || erroTabelaFretes);

    if(!falhouTabela && regrasComerciaisCarregadas()) return;

    mostrarToast(
        "Falha ao carregar dados — veja o aviso na tela",
        true
    );

    // sem as tabelas, os painéis mostram o motivo (sem as regras, quem
    // depende delas avisa sozinho)
    if(!falhouTabela) return;

    mostrarFretes();

    renderizarDescontosPorEquipamento([]);
}


// ======================================
// LISTAS DE SUGESTÃO (datalists)
// ======================================
// Geradas automaticamente a partir dos dados carregados,
// em vez de ficarem digitadas fixas no HTML.

function preencherListaEquipamentos(){

    const lista =
        $("listaEquipamentos");

    if(!lista) return;

    const modelos =
        Object.keys(tabelaPrecos).sort();

    lista.innerHTML =
        modelos
            .map(modelo => `<option value="${modelo}">`)
            .join("");
}


function preencherListaCidades(){

    const lista =
        $("listaCidades");

    if(!lista) return;

    // cidades de TODAS as transportadoras (nomesCidades é montado
    // em carregarFretes), com o nome original (com acento)
    const cidadesOrdenadas =
        Object.values(nomesCidades)
            .sort((a, b) => a.localeCompare(b, "pt-BR"));

    lista.innerHTML =
        cidadesOrdenadas
            .map(cidade => `<option value="${cidade}">`)
            .join("");
}
