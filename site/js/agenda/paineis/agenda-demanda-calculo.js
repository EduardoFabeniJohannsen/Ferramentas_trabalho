// ======================================
// AGENDA - DEMANDA: AS CONTAS
// ======================================
// Só contas, sem tela, para o 📦 Demanda (agenda-demanda.js): por modelo, num período (pela data da
// entrega), quantas máquinas saem para os clientes (entrega, troca técnica e a máquina nova da
// entrega/coleta, somando as quantidades: "2x WTE12" conta 2), quantas delas ainda estão sem
// patrimônio, quantas voltam nas coletas (e a máquina que volta na entrega/coleta; a recolha da
// troca técnica não, volta com defeito) e quantas estão disponíveis no último estoque publicado.
// Cancelado não conta; concluído conta. Também as que saem com uma máquina que o último estoque tem
// como locada e que só volta depois da saída (pela coleta na agenda ou, sem ela, pela previsão de
// retorno), os atalhos de período e o texto do 📋 Copiar (com ou sem o "sem patrimônio"). Carregar
// depois de agenda-patrimonio.js e js/mapa-paradas.js (chaveHorarioMapa).
//
// A locação que o estoque mostra pode ser a da própria saída (o estoque publicado depois que a
// máquina foi): por isso a saída concluída e a do dia da publicação ou de antes não são conferidas.
// A coleta conta se for do dia da publicação em diante (a de antes já estava no estoque).

// os tipos que saem e voltam (TIPOS_SAEM_DEMANDA e TIPOS_VOLTAM_DEMANDA) vêm
// do cadastro dos tipos (agendamento-comum.js)

// entrega sem nada na coluna plataforma
const SEM_MODELO_DEMANDA = "Sem máquina informada";


// Date -> "2026-12-01" (no dia do computador, sem fuso)
function isoDoDia(data){

    return [
        data.getFullYear(),
        String(data.getMonth() + 1).padStart(2, "0"),
        String(data.getDate()).padStart(2, "0")
    ].join("-");
}


// atalhos: "semana" e "proxima-semana" (segunda a domingo), "mes" e "proximo-mes"
function periodoDemanda(atalho, hoje = new Date()){

    if(atalho === "semana" || atalho === "proxima-semana"){

        const segunda =
            new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - (hoje.getDay() + 6) % 7);

        if(atalho === "proxima-semana") segunda.setDate(segunda.getDate() + 7);

        const domingo =
            new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + 6);

        return { de: isoDoDia(segunda), ate: isoDoDia(domingo) };
    }

    const mes = hoje.getMonth() + (atalho === "proximo-mes" ? 1 : 0);

    return {
        de: isoDoDia(new Date(hoje.getFullYear(), mes, 1)),
        ate: isoDoDia(new Date(hoje.getFullYear(), mes + 1, 0))
    };
}


// "WTE12", "WTE12 - definir" ou vazio: ainda sem a máquina escolhida
function semPatrimonioDemanda(patrimonio){

    return !patrimonio || patrimonioIncompleto(patrimonio);
}


function ordemDemanda(a, b){

    if((a.modelo === SEM_MODELO_DEMANDA) !== (b.modelo === SEM_MODELO_DEMANDA)){

        return a.modelo === SEM_MODELO_DEMANDA ? 1 : -1;
    }

    return (b.saem - a.saem) ||
        (b.voltam - a.voltam) ||
        a.modelo.localeCompare(b.modelo, "pt-BR", { numeric: true });
}


// as máquinas de um agendamento na demanda: [{ texto, volta }]. Na entrega/coleta
// uma sai e a outra volta (a coleta) no mesmo agendamento
function maquinasDaDemanda(item){

    if(item.tipo === TIPO_ENTREGA_COLETA){

        return [{ texto: item.plataforma, volta: false }, { texto: item.plataformaRecolha, volta: true }];
    }

    return [{ texto: item.plataforma, volta: TIPOS_VOLTAM_DEMANDA.includes(item.tipo) }];
}


// { "WTE12046": { previsao: "2027-01-10" ou "" (sem previsão), publicado: "2026-12-28" } }: as
// locadas do último estoque, de todas as filiais (a função estoque_previsao_retorno), com o dia
// em que a filial dela foi publicada
function locadasDoEstoque(filiais){

    const locadas = {};

    (filiais || []).forEach(filial => {

        const publicado = filial.atualizado_em ? isoDoDia(new Date(filial.atualizado_em)) : "";

        maquinasDoGrupo(filial.locados, "previsao").forEach(maquina => {

            const previsao = DATA_PREVISAO_ESTOQUE.test(maquina.r || "")
                ? maquina.r.split("/").reverse().join("-")
                : "";

            locadas[maquina.p.toUpperCase()] = { previsao, publicado };
        });
    });

    return locadas;
}


// { "WTE12051": ["2027-01-04", ...] }: os dias em que cada máquina volta numa coleta (ou na
// entrega/coleta) da agenda, menos as canceladas e as sem data
function voltasDaAgenda(itens){

    const voltas = {};

    itens
        .filter(item => !item.antigo && item.status !== "Cancelado" && item.data)
        .forEach(item => maquinasDaDemanda(item)
            .filter(maquina => maquina.volta)
            .flatMap(maquina => separarPlataformas(maquina.texto))
            .forEach(({ patrimonio }) => (voltas[patrimonio.toUpperCase()] ??= []).push(item.data))
        );

    return voltas;
}


// a máquina que sai está locada no último estoque e só volta depois da saída?
// { data, coleta }: a coleta da agenda (coleta: true) ou a previsão de retorno
// (data "" = sem previsão); null = volta a tempo, não está locada ou não dá para saber
function locadaNaSaida(item, patrimonio, locadas, voltas){

    if(item.status === STATUS_CONCLUIDO || semPatrimonioDemanda(patrimonio)) return null;

    const chave = patrimonio.toUpperCase();

    const locada = locadas[chave];

    if(!locada || item.data <= locada.publicado) return null;

    const coletas = (voltas[chave] || []).filter(data => data >= locada.publicado).sort();

    // volta numa coleta até o dia da saída: dá tempo
    if(coletas.some(data => data <= item.data)) return null;

    if(coletas.length) return { data: coletas[0], coleta: true };

    if(locada.previsao && locada.previsao <= item.data) return null;

    return { data: locada.previsao, coleta: false };
}


// { modelos: [{ modelo, saem, semPatrimonio, voltam, agendamentos }], total, semData, locadas }
// agendamentos de cada modelo: [{ item, quantidade, patrimonio, volta, locada }] por dia e horário;
// locadas (locadasDoEstoque): as máquinas que saem locadas e só voltam depois, em
// demanda.locadas: [{ item, patrimonio, data, coleta }]
function demandaPorModelo(itens, de, ate, locadas = {}){

    const modelos = new Map();

    const doModelo = (modelo) => {

        if(!modelos.has(modelo)){

            modelos.set(modelo, { modelo, saem: 0, semPatrimonio: 0, voltam: 0, agendamentos: [] });
        }

        return modelos.get(modelo);
    };

    const total = { saem: 0, semPatrimonio: 0, voltam: 0, entregas: 0 };

    // entregas sem data: não dá pra saber se caem no período
    let semData = 0;

    const locadasQueSaem = [];

    const voltas = Object.keys(locadas).length ? voltasDaAgenda(itens) : {};

    const doPeriodo = itens
        .filter(item => !item.antigo && item.status !== "Cancelado")
        .filter(item => TIPOS_SAEM_DEMANDA.includes(item.tipo) || TIPOS_VOLTAM_DEMANDA.includes(item.tipo))
        .filter(item => {

            if(item.data) return item.data >= de && item.data <= ate;

            if(TIPOS_SAEM_DEMANDA.includes(item.tipo)) semData++;

            return false;
        })
        .sort((a, b) =>
            a.data.localeCompare(b.data) ||
            chaveHorarioMapa(a.horario).localeCompare(chaveHorarioMapa(b.horario)) ||
            (Number(a.id) || 0) - (Number(b.id) || 0)
        );

    doPeriodo.forEach(item => maquinasDaDemanda(item).forEach(({ texto, volta }) => {

        let partes = separarPlataformas(texto);

        // coleta sem máquina não acrescenta nada; entrega sem máquina ainda precisa de uma
        if(!partes.length && volta) return;

        if(!partes.length) partes = [{ quantidade: 1, patrimonio: "" }];

        if(!volta) total.entregas++;

        partes.forEach(({ quantidade, patrimonio }) => {

            const conta =
                doModelo(patrimonio ? modeloDaPlataforma(patrimonio) : SEM_MODELO_DEMANDA);

            const locada = volta ? null : locadaNaSaida(item, patrimonio, locadas, voltas);

            conta.agendamentos.push({ item, quantidade, patrimonio, volta, locada });

            if(locada) locadasQueSaem.push({ item, patrimonio, ...locada });

            if(volta){

                conta.voltam += quantidade;

                total.voltam += quantidade;

                return;
            }

            conta.saem += quantidade;

            total.saem += quantidade;

            if(semPatrimonioDemanda(patrimonio)){

                conta.semPatrimonio += quantidade;

                total.semPatrimonio += quantidade;
            }
        });
    }));

    return { modelos: [...modelos.values()].sort(ordemDemanda), total, semData, locadas: locadasQueSaem };
}


// o fim da frase da locada: "volta em 10/01/2027 (previsão de retorno)", "volta em 12/01/2027
// (coleta agendada)" ou "sem previsão de retorno"
function retornoLocadaDemanda({ data, coleta }){

    if(!data) return "sem previsão de retorno";

    return `volta em ${dataBR(data)} (${coleta ? "coleta agendada" : "previsão de retorno"})`;
}


// o aviso em cima da tabela: "Locada: WTE12046 sai em 05/01/2027 (Entrega · Beta), mas só
// volta em 10/01/2027 (previsão de retorno)."
function textoLocadaDemanda(locada){

    const onde = `${rotuloTipo(locada.item.tipo)} · ${textoClientesAgendamento(locada.item) || "Sem cliente"}`;

    const retorno = retornoLocadaDemanda(locada);

    return `Locada: ${locada.patrimonio} sai em ${dataBR(locada.item.data)} (${onde}), ` +
        (locada.data ? `mas só ${retorno}.` : `mas está ${retorno}.`);
}


// { "WTE12": { total: 4, filiais: [{ nome: "Itajaí", quantidade: 3 }, ...] } }
// com as máquinas "Disponível" de cada filial (as em manutenção não entram)
function estoquePorModelo(filiais){

    const porModelo = {};

    filiais.forEach(filial => {

        const nome = NOMES_FILIAIS_ESTOQUE[filial.filial_id] || `Filial ${filial.filial_id}`;

        Object.entries(filial.disponiveis || {}).forEach(([modelo, maquinas]) => {

            const quantidade = (maquinas || []).length;

            if(!quantidade) return;

            porModelo[modelo] ??= { total: 0, filiais: [] };

            porModelo[modelo].total += quantidade;

            porModelo[modelo].filiais.push({ nome, quantidade });
        });
    });

    return porModelo;
}


// "1 entrega", "3 entregas"
function pluralDemanda(numero, um, varios){

    return `${numero} ${numero === 1 ? um : varios}`;
}


// texto do 📋 Copiar (para mandar no Zap); semPatrimonio: false tira o
// "(1 sem patrimônio)" de cada modelo
function textoDemanda(demanda, de, ate, { semPatrimonio = true } = {}){

    const plural = pluralDemanda;

    const linhas = [`📦 Demanda de máquinas — ${dataBR(de)} a ${dataBR(ate)}`, ""];

    const saem = demanda.modelos.filter(conta => conta.saem);

    if(!saem.length) linhas.push("Nenhuma máquina sai para cliente no período.");

    saem.forEach(conta => {

        const extras = [
            semPatrimonio && conta.semPatrimonio ? `${conta.semPatrimonio} sem patrimônio` : "",
            conta.voltam ? `${plural(conta.voltam, "volta", "voltam")} em coleta` : ""
        ].filter(Boolean);

        linhas.push(`• ${conta.modelo}: ${conta.saem}` + (extras.length ? ` (${extras.join("; ")})` : ""));
    });

    if(saem.length){

        linhas.push(
            "",
            `Total: ${plural(demanda.total.saem, "máquina", "máquinas")} em ${plural(demanda.total.entregas, "entrega", "entregas")}`
        );
    }

    return linhas.join("\n");
}
