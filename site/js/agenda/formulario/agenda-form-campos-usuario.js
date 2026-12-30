// ======================================
// AGENDA - OS CAMPOS DO FORMULÁRIO DE CADA USUÁRIO
// ======================================
// Cada usuário escolhe quais campos do formulário do agendamento aparecem para ele e em que
// ordem, dentro de cada etapa (o ⚙️ Campos, agenda-form-campos-painel.js). Aqui ficam os itens
// que dá para esconder e mover (cada um leva junto as dicas e os avisos dele), a escolha guardada
// e o desenho do formulário. A ordem muda o formulário de verdade (o Tab segue a ordem); o campo
// escondido só some da tela: o que ele tem continua sendo salvo. Se o 💾 Salvar reclama de um
// campo escondido, ele aparece até fechar o formulário.
//
// Sem escolha: todos os campos, na ordem do agenda.html. Fica salvo neste navegador e no perfil
// (agenda-preferencias.js), por usuário,
// só o que difere do padrão: { ordem: { demanda: [chaves] }, ocultos: [chaves] }. Campo novo do
// formulário entra num item daqui: todo filho da grade de uma etapa precisa estar em um item
// (filhosForaDosItens; o teste-agenda-campos-usuario.js confere), senão ele vai para o alto da
// etapa. Item novo entra no lugar dele também para quem já mudou a ordem.

const ETAPAS_FORMULARIO = ["demanda", "local", "faturamento"];

const NOMES_ETAPAS_FORMULARIO = { demanda: "1 Demanda", local: "2 Local e entrega", faturamento: "3 Faturamento" };

const itemFormulario = (etapa, chave, rotulo, ...partes) => ({ etapa, chave, rotulo, partes });

// na ordem do agenda.html; as partes são ids de elementos de dentro de cada pedaço da grade
const ITENS_FORMULARIO = [
    itemFormulario("demanda", "data", "Data", "agData"),
    itemFormulario("demanda", "horario", "Horário", "agHorario"),
    itemFormulario("demanda", "tipo", "Tipo", "agTipo"),
    itemFormulario("demanda", "status", "Status", "agStatus"),
    itemFormulario("demanda", "dicasTipo", "Explicação do tipo (troca de contrato e manutenção)", "dicaTrocaContrato", "dicaManutencao"),
    itemFormulario("demanda", "carregamento", "📦 Carregar em outro dia", "agCarregarAntes", "agDataCarregamento", "agHorarioCarregamento"),
    itemFormulario("demanda", "cobranca", "Início da cobrança", "agDataCobranca"),
    itemFormulario("demanda", "plataforma", "Plataforma", "listaPlataformas"),
    itemFormulario("demanda", "recolha", "Máquina de recolha ou de coleta (troca e entrega/coleta)", "agPlataformaRecolha"),
    itemFormulario("demanda", "transportadora", "Transportadora", "agTransportadora"),
    itemFormulario("demanda", "cliente", "Cliente", "agCliente"),
    itemFormulario("demanda", "motorista", "Motorista", "agMotorista"),
    itemFormulario("demanda", "proposta", "Nº da proposta", "agProposta"),
    itemFormulario("demanda", "carga", "🚚 Aviso de carga (o veículo do motorista leva?)", "avisoCargaVeiculo"),
    itemFormulario("demanda", "periodo", "Período", "agPeriodo"),
    itemFormulario("demanda", "vendedor", "Vendedor", "agVendedor"),
    itemFormulario("demanda", "ficha", "Ficha de locação e 📑 Contrato BID", "agFichaLocacao", "agContratoBid", "dicaFichaLocacao", "dicaMesmoContrato"),
    itemFormulario("demanda", "outrosContratos", "Mais de um contrato (coleta)", "blocoOutrosContratos"),
    itemFormulario("demanda", "referenciaColeta", "Referência da coleta (entrega/coleta e troca de contrato)", "agReferenciaRecolha"),
    itemFormulario("demanda", "referencia", "Referência da mensagem do Zap", "agReferencia"),
    itemFormulario("local", "unidades", "Unidades de saída e de destino (entre unidades)", "agUnidadeSaida", "agUnidadeDestino", "enderecosUnidades"),
    itemFormulario("local", "locaisCliente", "Locais que o cliente já usou (clique preenche)", "blocoLocaisCliente"),
    itemFormulario("local", "retirada", "📍 Retirada (ou local de coleta)", "tituloRetirada", "agOrigemNome", "agOrigemEndereco", "agLinkOrigem"),
    itemFormulario("local", "entrega", "📍 Entrega (ou local de entrega)", "blocoLocaisEntrega", "tituloEntregaLocal", "agDestinoNome", "agDestinoEndereco", "agLinkDestino"),
    itemFormulario("local", "frete", "Frete (valor, por conta de quem e a parte nossa)", "agFreteColeta", "agFreteColetaConta", "agFrete", "agFreteConta", "sugestaoFreteLocal", "textoFreteTroca", "blocoFreteNossa"),
    itemFormulario("local", "card", "Card", "agCard"),
    itemFormulario("local", "nfRemessa", "Nº NF de remessa", "agNfRemessa"),
    itemFormulario("local", "nfRetorno", "Nº NF de retorno", "agNfRetorno"),
    itemFormulario("local", "emails", "CNPJ e e-mails do cliente (faturamento)", "agEmailsColeta", "agCnpj", "agEmails"),
    itemFormulario("local", "contato", "Contato (de quem recebe e no local de coleta)", "agContatoOrigem", "agContato"),
    itemFormulario("local", "obsExpedicao", "Obs. para a expedição", "agObsExpedicao"),
    itemFormulario("local", "obsEntrega", "Obs. para a entrega (transportador)", "agObsEntrega"),
    itemFormulario("faturamento", "faturamento", "💳 Pagamento e pedido de compra", "blocoFaturamento")
];

// a escolha do usuário (lida do navegador quando o usuário muda)
let camposFormChave = null;

let camposForm = { ordem: {}, ocultos: [] };

// os escondidos que o salvar pediu: aparecem até fechar o formulário
const camposRevelados = new Set();

// os pedaços da grade de cada item: { chave: [elementos] }
const partesDosItens = {};


function chaveCamposForm(){

    return `${CHAVE_AGENDA_CAMPOS_FORM}:${usuarioAgenda || "local"}`;
}


function lerCamposForm(){

    const chave = chaveCamposForm();

    if(chave === camposFormChave) return;

    camposFormChave = chave;

    camposForm = { ordem: {}, ocultos: [] };

    const dados = lerLocalJSON(chave, {});

    if(!dados || typeof dados !== "object") return;

    const chaves = ITENS_FORMULARIO.map(item => item.chave);

    if(Array.isArray(dados.ocultos)) camposForm.ocultos = dados.ocultos.filter(campo => chaves.includes(campo));

    ETAPAS_FORMULARIO.forEach(etapa => {

        const ordem = dados.ordem?.[etapa];

        if(Array.isArray(ordem)) camposForm.ordem[etapa] = ordem.filter(campo => typeof campo === "string");
    });
}


function salvarCamposForm(){

    gravarLocalJSON(chaveCamposForm(), camposForm);
}


function itensDaEtapa(etapa){

    return ITENS_FORMULARIO.filter(item => item.etapa === etapa);
}


function itemDoFormulario(chave){

    return ITENS_FORMULARIO.find(item => item.chave === chave);
}


// a ordem do usuário; o item que ele ainda não tinha (campo novo) vai depois do que vem antes
// dele no padrão
function ordemDaEtapa(etapa){

    lerCamposForm();

    const padrao = itensDaEtapa(etapa).map(item => item.chave);

    const ordem = (camposForm.ordem[etapa] || []).filter((chave, posicao, lista) => padrao.includes(chave) && lista.indexOf(chave) === posicao);

    padrao.forEach((chave, posicao) => {

        if(ordem.includes(chave)) return;

        const anterior = padrao.slice(0, posicao).reverse().find(outra => ordem.includes(outra));

        ordem.splice(anterior ? ordem.indexOf(anterior) + 1 : 0, 0, chave);
    });

    return ordem;
}


function campoFormOculto(chave){

    lerCamposForm();

    return camposForm.ocultos.includes(chave);
}


function quantosCamposFormOcultos(){

    return ITENS_FORMULARIO.filter(item => campoFormOculto(item.chave)).length;
}


function partesDoItem(item){

    if(!partesDosItens[item.chave]){

        const partes = item.partes.map(id => $(id)?.closest(".etapa-grade > *")).filter(Boolean);

        partesDosItens[item.chave] = [...new Set(partes)];
    }

    return partesDosItens[item.chave];
}


// o formulário como o usuário escolheu (abrindo = sem os que o salvar revelou). Só mexe na
// ordem quando ela mudou: mover um campo tira o foco dele
function aplicarCamposFormulario(abrindo){

    if(abrindo) camposRevelados.clear();

    ETAPAS_FORMULARIO.forEach(etapa => {

        const secao = document.querySelector(`.etapa[data-etapa="${etapa}"]`);

        const grade = secao?.querySelector(".etapa-grade");

        if(!grade) return;

        const ordem = ordemDaEtapa(etapa).map(itemDoFormulario);

        const partes = ordem.flatMap(partesDoItem);

        if(partes.some((parte, posicao) => grade.children[posicao] !== parte)) partes.forEach(parte => grade.appendChild(parte));

        let algumAparece = false;

        ordem.forEach(item => {

            const oculto = campoFormOculto(item.chave) && !camposRevelados.has(item.chave);

            if(!oculto) algumAparece = true;

            partesDoItem(item).forEach(parte => parte.classList.toggle("oculto-usuario", oculto));
        });

        // todos os campos da etapa escondidos: some a etapa
        secao.classList.toggle("etapa-sem-campos", !algumAparece);
    });
}


// o salvar reclamou (avisoFormulario): o campo escondido aparece até fechar o formulário; sem
// saber qual é o campo, todos os escondidos
function revelarCamposDoAviso(campo){

    lerCamposForm();

    const revelar = campo ? camposForm.ocultos.filter(chave => chave === campo) : camposForm.ocultos;

    if(!revelar.length) return;

    revelar.forEach(chave => camposRevelados.add(chave));

    aplicarCamposFormulario(false);
}


function mostrarCampoForm(chave, mostrar){

    lerCamposForm();

    camposForm.ocultos = camposForm.ocultos.filter(campo => campo !== chave);

    if(!mostrar) camposForm.ocultos.push(chave);

    camposRevelados.delete(chave);

    salvarCamposForm();
}


// a ordem igual à padrão não fica guardada
function ordenarCamposForm(etapa, ordem){

    lerCamposForm();

    const padrao = itensDaEtapa(etapa).map(item => item.chave);

    if(ordem.join() === padrao.join()) delete camposForm.ordem[etapa];

    else camposForm.ordem[etapa] = ordem;

    salvarCamposForm();
}


function restaurarCamposForm(){

    lerCamposForm();

    camposForm = { ordem: {}, ocultos: [] };

    camposRevelados.clear();

    salvarCamposForm();
}


// os pedaços da grade das etapas que não estão em nenhum item (para o teste: precisa ser vazio)
function filhosForaDosItens(){

    const dosItens = new Set(ITENS_FORMULARIO.flatMap(partesDoItem));

    return [...document.querySelectorAll(".etapa .etapa-grade > *")]
        .filter(filho => !dosItens.has(filho))
        .map(filho => filho.id || filho.className || filho.tagName);
}
