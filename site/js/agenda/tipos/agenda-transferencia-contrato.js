// ======================================
// AGENDA - TRANSFERÊNCIA ENTRE OBRAS: O MESMO CONTRATO
// ======================================
// A transferência entre obras (TIPOS_MESMO_CONTRATO) leva a máquina que já está no cliente, no mesmo
// contrato: a proposta, a ficha de locação e o Contrato BID são os do agendamento anterior da
// máquina naquele cliente (a entrega, ou a transferência de antes). Preencheu ou mudou um deles
// depois de criar a transferência (na entrega, quando a proposta sai ou a ficha migra): ao salvar,
// as transferências seguintes mudam junto (as que estavam vazias ou com o número de antes; as com
// outro número ficam como estão) e o aviso diz quais. A transferência sem a proposta ou a ficha já
// abre com as do agendamento anterior, com a dica embaixo da ficha, e a criada à mão ganha as que
// faltam ao salvar.
//
// O agendamento anterior: o mais recente antes dela (pela data; sem data fica depois de todos; no
// mesmo dia, o criado antes), do mesmo cliente e com uma máquina em comum (o patrimônio completo),
// entre as entregas (TIPOS_CONTRATO_NOVO: começam o contrato) e as transferências, menos os
// cancelados. Faltou no anterior, procura no de antes dele, até a entrega. Só entre os que a agenda
// carregou (os últimos 30 dias, os futuros e os sem data). O que deixou a máquina num cliente, de
// qualquer cliente (deixouAsMaquinas), é o contrato que termina nos emails de coleta do ✉️.

// [campo, o nome no aviso]
const CAMPOS_DO_CONTRATO = [
    ["proposta", "a proposta"],
    ["fichaLocacao", "a ficha de locação"],
    ["contratoBid", "o Contrato BID"]
];

// onde a máquina está num contrato: as entregas começam um; as transferências seguem o de antes
const TIPOS_COM_CONTRATO = [...TIPOS_CONTRATO_NOVO, ...TIPOS_MESMO_CONTRATO];


// o contrato de um agendamento, para comparar
function contratoDoAgendamento(item){

    return {
        proposta: String(item?.proposta || "").trim(),
        fichaLocacao: fichaLocacaoNormalizada(item?.fichaLocacao),
        contratoBid: item?.contratoBid === true
    };
}


// sem a proposta, sem a ficha ou com o BID desmarcado
const vazioNoContrato = (valor) => valor === "" || valor === false;


// a vem antes de b: pela data (sem data, depois de todos) e, no mesmo dia, pelo id (o novo, ainda
// sem id, e o feito sem internet ficam por último)
function vemAntesNoContrato(a, b){

    const data = (item) => item.data || "9999-12-31";

    const ordem = (item) => {

        const numero = Number(item.id);

        return item.id == null || item.id === "" || !Number.isFinite(numero) ? Infinity : numero;
    };

    return data(a) !== data(b) ? data(a) < data(b) : ordem(a) < ordem(b);
}


// o agendamento anterior da máquina no cliente (o contrato que a transferência segue), ou null
function anteriorNoContrato(item){

    const maquinas = patrimoniosDoAgendamento(item);

    // o mesmo cliente com ou sem LTDA (chaveEmpresa, em agendamento-comum.js)
    const cliente = chaveEmpresa(item.cliente);

    if(!maquinas.length || !cliente) return null;

    return agendamentos
        .filter(outro =>
            outro.id !== item.id &&
            outro.status !== "Cancelado" &&
            TIPOS_COM_CONTRATO.includes(outro.tipo) &&
            chaveEmpresa(outro.cliente) === cliente &&
            vemAntesNoContrato(outro, item) &&
            patrimoniosDoAgendamento(outro).some(maquina => maquinas.includes(maquina)))
        .reduce((ultimo, outro) => !ultimo || vemAntesNoContrato(ultimo, outro) ? outro : ultimo, null);
}


// o agendamento que deixou num cliente uma das máquinas da plataforma (a
// entrega, a transferência ou a troca), o último antes deste, de qualquer
// cliente, ou null. É o contrato que termina na coleta: o cliente de antes da
// troca de contrato (agenda-troca-contrato.js) e a ficha dos emails de coleta
// (agenda-email-confirmacao-texto.js)
function deixouAsMaquinas(item, plataforma){

    const maquinas = patrimoniosDoAgendamento({ plataforma });

    if(!maquinas.length) return null;

    return agendamentos
        .filter(outro =>
            outro.id !== item.id &&
            outro.status !== "Cancelado" &&
            TIPOS_GERAM_COLETA.includes(outro.tipo) &&
            vemAntesNoContrato(outro, item) &&
            patrimoniosDoAgendamento(outro).some(maquina => maquinas.includes(maquina)))
        .reduce((ultimo, outro) => !ultimo || vemAntesNoContrato(ultimo, outro) ? outro : ultimo, null);
}


// o que falta do contrato numa transferência: { valores, origem } (origem = o agendamento de onde
// veio), ou null. Faltou no anterior, procura no de antes dele, até a entrega
function contratoQueFalta(item){

    if(!TIPOS_MESMO_CONTRATO.includes(item.tipo)) return null;

    const atual = contratoDoAgendamento(item);

    const valores = {};

    let origem = null;

    const vistos = new Set();

    for(let anterior = anteriorNoContrato(item); anterior && !vistos.has(anterior.id); anterior = anteriorNoContrato(anterior)){

        vistos.add(anterior.id);

        const dele = contratoDoAgendamento(anterior);

        if(!atual.proposta && !valores.proposta && dele.proposta){

            valores.proposta = dele.proposta;

            origem = origem || anterior;
        }

        // o BID vai junto com a ficha
        if(!atual.fichaLocacao && !valores.fichaLocacao && dele.fichaLocacao){

            valores.fichaLocacao = dele.fichaLocacao;

            if(dele.contratoBid && !atual.contratoBid) valores.contratoBid = true;

            origem = origem || anterior;
        }

        // a entrega começa o contrato: antes dela é outro
        if(!TIPOS_MESMO_CONTRATO.includes(anterior.tipo)) break;
    }

    return origem ? { valores, origem } : null;
}


// "05/12", ou "sem data"
const diaNoContrato = (item) => item.data ? `${item.data.slice(8, 10)}/${item.data.slice(5, 7)}` : "sem data";


// "da entrega de 05/12", "da transferência entre obras sem data"
function textoOrigemContrato(item){

    return `da ${rotuloTipo(item.tipo).toLowerCase()} ${item.data ? "de " : ""}${diaNoContrato(item)}`;
}


// "a transferência entre obras de 12/12", "as 2 transferências entre obras (12/12 e sem data)"
function textoTransferencias(lista){

    if(lista.length === 1) return `a transferência entre obras ${lista[0].data ? "de " : ""}${diaNoContrato(lista[0])}`;

    return `as ${lista.length} transferências entre obras (${juntarComE(lista.map(diaNoContrato))})`;
}


// "a proposta e a ficha de locação vieram" (campos = os do contrato que mudaram)
function textoCamposContrato(campos, singular, plural){

    const nomes = CAMPOS_DO_CONTRATO.filter(([campo]) => campos.includes(campo)).map(([, nome]) => nome);

    return `${juntarComE(nomes)} ${nomes.length > 1 ? plural : singular}`;
}


// ======================================
// AO ABRIR E AO SALVAR A TRANSFERÊNCIA
// ======================================

// ao abrir o formulário (agenda-modal.js): sem a proposta ou a ficha, já vem com as do agendamento
// anterior, com a dica embaixo da ficha (salvando, ficam gravadas)
function completarContratoNoFormulario(){

    const dica = $("dicaMesmoContrato");

    dica.hidden = true;

    const falta = contratoQueFalta({
        id: idEmEdicao,
        tipo: $("agTipo").value,
        data: $("agData").value,
        plataforma: $("agPlataforma").value,
        cliente: $("agCliente").value,
        proposta: $("agProposta").value,
        fichaLocacao: $("agFichaLocacao").value,
        contratoBid: $("agContratoBid").checked
    });

    if(!falta) return;

    if(falta.valores.proposta) $("agProposta").value = falta.valores.proposta;

    if(falta.valores.fichaLocacao) $("agFichaLocacao").value = falta.valores.fichaLocacao;

    if(falta.valores.contratoBid) $("agContratoBid").checked = true;

    // no contrato BID, a dica do que vai no Zap (agenda-ficha-locacao.js)
    atualizarCamposFicha();

    dica.innerText =
        `📑 ${primeiraMaiuscula(textoCamposContrato(Object.keys(falta.valores), "veio", "vieram"))} ` +
        `${textoOrigemContrato(falta.origem)}, o mesmo contrato. Salve para gravar.`;

    dica.hidden = false;
}


// ao salvar (agenda-salvar.js): o que ainda falta (a transferência criada à mão) vem do agendamento
// anterior. Devolve o texto para o aviso ("" = nada)
function completarContratoAoSalvar(dados, id){

    const falta = contratoQueFalta({ ...dados, id });

    if(!falta) return "";

    Object.assign(dados, falta.valores);

    return `; ${textoCamposContrato(Object.keys(falta.valores), "veio", "vieram")} ${textoOrigemContrato(falta.origem)}, o mesmo contrato`;
}


// ======================================
// MUDOU NA ENTREGA: AS TRANSFERÊNCIAS SEGUINTES MUDAM JUNTO
// ======================================

// depois de salvar (agenda-salvar.js; antes = contratoDoAgendamento de antes de salvar): as
// transferências seguintes ficam com a proposta, a ficha e o BID dele. Devolve o texto para o
// aviso ("" = nenhuma mudou)
async function levarContratoAdiante(salvo, antes){

    if(!salvo || !TIPOS_COM_CONTRATO.includes(salvo.tipo)) return "";

    const levadas = [];

    const falhas = [];

    await levarContrato(salvo, antes, levadas, falhas);

    const campos = [...new Set(levadas.flatMap(levada => levada.campos))];

    return [
        levadas.length
            ? `; ${textoCamposContrato(campos, "também foi", "também foram")} para ${textoTransferencias(levadas.map(levada => levada.item))}, o mesmo contrato`
            : "",
        falhas.length ? `; não deu para mudar ${textoTransferencias(falhas)}: mude ${falhas.length > 1 ? "nelas" : "nela"}` : ""
    ].join("");
}


// as transferências cujo anterior é a origem: o que estava vazio ou igual ao de antes muda. Depois,
// a transferência feita de cada uma também
async function levarContrato(origem, antes, levadas, falhas){

    const depois = contratoDoAgendamento(origem);

    const seguintes = agendamentos.filter(item =>
        TIPOS_MESMO_CONTRATO.includes(item.tipo) &&
        item.status !== "Cancelado" &&
        anteriorNoContrato(item)?.id === origem.id);

    for(const item of seguintes){

        const atual = contratoDoAgendamento(item);

        const mudancas = {};

        CAMPOS_DO_CONTRATO.forEach(([campo]) => {

            const segue = vazioNoContrato(atual[campo]) || atual[campo] === antes[campo];

            if(segue && atual[campo] !== depois[campo]) mudancas[campo] = depois[campo];
        });

        if(Object.keys(mudancas).length){

            try{

                Object.assign(item, await atualizarAgendamento(item.id, mudancas));

                levadas.push({ item, campos: Object.keys(mudancas) });

            }catch(erro){

                console.error("[agenda] Falha ao levar o contrato para a transferência:", detalhesErro(erro));

                falhas.push(item);

                continue;
            }
        }

        await levarContrato(item, atual, levadas, falhas);
    }
}
