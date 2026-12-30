// ======================================
// AGENDA - CAMPOS DO FORMULÁRIO
// ======================================
// CAMPOS_AGENDA, máscaras de horário/período e regras dos campos. Contato, contato no local de
// coleta, obs. para a entrega e e-mails do cliente (faturamento) são caixas de várias linhas
// (CAMPOS_VARIAS_LINHAS: Enter pula linha; salvar tira só os espaços sobrando e as linhas vazias,
// com textoVariasLinhas) e vão assim no Zap, na tabela e na página do motorista (os e-mails não vão
// para o motorista; o 🧾 faturamento pega só os endereços de e-mail); os outros campos ficam numa
// linha só. Em entrega, a retirada vem recolhida ("— W Rental"); abre sozinha se tiver algo
// preenchido ou em outro tipo. Transferência entre obras: os títulos viram "Local de coleta" e
// "Local de entrega", aparece o "Contato no local de coleta" (agContatoOrigem, classe
// .so-transferencia) e o de sempre vira "Contato no local de entrega".
//
// Caixa de marcar em CAMPOS_AGENDA (o Contrato BID) vale true ou false: valorCampoAgenda (salvar e
// rascunho) e preencherCampoAgenda (abrir o formulário).

// ======================================
// MODAL (novo / editar)
// ======================================

const CAMPOS_AGENDA = [
    ["data", "agData"],
    ["horario", "agHorario"],
    // carrega em outro dia (agenda-carregamento.js)
    ["dataCarregamento", "agDataCarregamento"],
    ["horarioCarregamento", "agHorarioCarregamento"],
    ["tipo", "agTipo"],
    ["status", "agStatus"],
    ["plataforma", "agPlataforma"],
    ["plataformaRecolha", "agPlataformaRecolha"],
    ["transportadora", "agTransportadora"],
    ["motorista", "agMotorista"],
    ["cliente", "agCliente"],
    ["proposta", "agProposta"],
    ["periodo", "agPeriodo"],
    // coleta com mais de um contrato (agenda-contratos.js): JSON no campo escondido
    ["outrosContratos", "agOutrosContratos"],
    ["vendedor", "agVendedor"],
    // contrato BID (caixa de marcar: true/false) e a ficha de locação, de todo agendamento
    // (agenda-ficha-locacao.js)
    ["contratoBid", "agContratoBid"],
    ["fichaLocacao", "agFichaLocacao"],
    ["origemNome", "agOrigemNome"],
    ["origemEndereco", "agOrigemEndereco"],
    ["linkOrigem", "agLinkOrigem"],
    ["destinoNome", "agDestinoNome"],
    ["destinoEndereco", "agDestinoEndereco"],
    ["linkDestino", "agLinkDestino"],
    ["frete", "agFrete"],
    ["freteConta", "agFreteConta"],
    ["freteNossa", "agFreteNossa"],
    ["obsExpedicao", "agObsExpedicao"],
    ["obsEntrega", "agObsEntrega"],
    ["referencia", "agReferencia"],
    // entrega/coleta: a referência da coleta (agenda-entrega-coleta.js)
    ["referenciaRecolha", "agReferenciaRecolha"],
    ["contato", "agContato"],
    // transferência entre obras: o contato no local de coleta (o "contato" é o da entrega)
    ["contatoOrigem", "agContatoOrigem"],
    ["card", "agCard"],
    // NF de remessa, NF de retorno e início da cobrança (agenda-nf-cobranca.js)
    ["nfRemessa", "agNfRemessa"],
    ["nfRetorno", "agNfRetorno"],
    ["dataCobranca", "agDataCobranca"],
    ["emails", "agEmails"],
    // o CNPJ (ou CPF) do cliente para faturar (agenda-cnpj.js)
    ["cnpjFaturamento", "agCnpj"],
    // troca de contrato: o frete da coleta, quem paga ele e os e-mails do cliente
    // de antes (agenda-troca-contrato-frete.js; frete continua sendo o total)
    ["freteColeta", "agFreteColeta"],
    ["freteColetaConta", "agFreteColetaConta"],
    ["emailsColeta", "agEmailsColeta"]
];


// campos de várias linhas (caixa de texto: Enter pula linha). Vão na mensagem
// do Zap com as quebras de linha; os outros campos ficam numa linha só.
// E-mails do cliente: nome, telefone e e-mails do financeiro, uma coisa por linha
const CAMPOS_VARIAS_LINHAS = ["contato", "contatoOrigem", "obsEntrega", "emails", "emailsColeta"];


// cada linha sem espaço sobrando; linha vazia sai
// (" Nome: Fulana " / "" / " Telefone: 47 91234-5678" -> "Nome: Fulana" / "Telefone: 47 91234-5678")
function textoVariasLinhas(valor){

    return String(valor || "")
        .split(/\r?\n/)
        .map(linha => linha.trim().replace(/\s+/g, " "))
        .filter(Boolean)
        .join("\n");
}


// o valor de um campo de CAMPOS_AGENDA: caixa de marcar (o Contrato BID) vale
// true ou false; os outros, o texto (salvar, rascunho)
function valorCampoAgenda(idCampo){

    const campo = $(idCampo);

    return campo.type === "checkbox" ? campo.checked : campo.value;
}


// preenche um campo de CAMPOS_AGENDA ao abrir o formulário. Lista (outros
// contratos) vai para o campo escondido em JSON
function preencherCampoAgenda(idCampo, valor){

    const campo = $(idCampo);

    if(campo.type === "checkbox"){

        campo.checked = valor === true || valor === "true";

        return;
    }

    campo.value = Array.isArray(valor) ? (valor.length ? JSON.stringify(valor) : "") : (valor || "");
}


// rotulo(valor): o texto da opção, quando é diferente do valor salvo
function preencherSelect(id, valores, textoVazio, rotulo){

    const select = $(id);

    select.innerHTML = "";

    if(textoVazio !== undefined){

        const vazio = criar("option", "", textoVazio);

        vazio.value = "";

        select.appendChild(vazio);
    }

    valores.forEach(valor => {

        const opcao = criar("option", "", rotulo ? rotulo(valor) : valor);

        opcao.value = valor;

        select.appendChild(opcao);
    });
}


// ======================================
// CAMPOS DO FORMULÁRIO (máscaras e regras)
// ======================================

// maiúsculo enquanto digita, sem pular o cursor. Nos campos de patrimônio
// a letra O depois dos números fica minúscula (ver agenda-patrimonio.js).
function forcarMaiusculo(evento){

    const campo = evento.target;

    const ehPatrimonio =
        campo.classList.contains("ag-plataforma-item") ||
        campo.id === "agPlataformaRecolha";

    const maiusculo =
        ehPatrimonio
            ? patrimonioFormatado(campo.value)
            : campo.value.toUpperCase();

    if(campo.value !== maiusculo){

        const inicio = campo.selectionStart;

        const fim = campo.selectionEnd;

        campo.value = maiusculo;

        try{

            campo.setSelectionRange(inicio, fim);

        }catch(erro){

            // alguns tipos de campo não aceitam seleção
        }
    }

    if(ehPatrimonio) atualizarAvisoPatrimonio();
}


// Horário: número vira HH:MM sozinho (0800 -> 08:00, 830 -> 08:30).
// Começando com letra vale texto livre (CONFIRMAR / IMEDIATO).
function mascararHorario(texto){

    const bruto = String(texto || "").toUpperCase();

    if(/^\s*[^\d\s]/.test(bruto)){

        return bruto.replace(/[^A-Z]/g, "").slice(0, 9);
    }

    let digitos = bruto.replace(/\D/g, "").slice(0, 4);

    // primeiro dígito maior que 2 (ex: 8) é hora de um dígito: vira 08
    if(digitos.length && Number(digitos[0]) > 2){

        digitos = ("0" + digitos).slice(0, 4);
    }

    if(digitos.length <= 2) return digitos;

    return digitos.slice(0, 2) + ":" + digitos.slice(2);
}


function mascararCampoHorario(evento){

    const campo = evento.target;

    const mascarado = mascararHorario(campo.value);

    if(campo.value !== mascarado) campo.value = mascarado;
}


function horarioValido(valor){

    return (
        valor === "" ||
        valor === "CONFIRMAR" ||
        valor === "IMEDIATO" ||
        /^([01]\d|2[0-3]):[0-5]\d$/.test(valor)
    );
}


// Período: só 3 formatos. "16 dias", "3 períodos" ou "Anual".
// Só o número vale como dias.
function textoDias(numero){

    return numero === 1 ? "1 dia" : `${numero} dias`;
}


function textoPeriodos(numero){

    return numero === 1 ? "1 período" : `${numero} períodos`;
}


// devolve { valor } já no formato certo, ou { erro }
function normalizarPeriodo(texto){

    const valor =
        String(texto || "").trim().replace(/\s+/g, " ");

    if(!valor) return { valor: "" };

    if(/^anual$/i.test(valor)) return { valor: "Anual" };

    let partes =
        valor.match(/^(\d+)(?:\s*(?:d|dias?))?$/i);

    if(partes && Number(partes[1]) >= 1){

        return { valor: textoDias(Number(partes[1])) };
    }

    partes =
        valor.match(/^(\d+)\s*(?:p|per[ií]odos?)$/i);

    if(partes && Number(partes[1]) >= 1){

        return { valor: textoPeriodos(Number(partes[1])) };
    }

    return {
        erro: "Período inválido (use: 16 dias, 3 períodos ou Anual)"
    };
}


// sugestões enquanto digita: começou um número, oferece "N dias",
// "N períodos" e os dias de 1 a 30 que começam com o que foi digitado
function atualizarSugestoesPeriodo(){

    const lista = $("listaPeriodos");

    if(!lista) return;

    const texto =
        $("agPeriodo").value.trim();

    const opcoes = [];

    const partes = texto.match(/^(\d+)/);

    if(partes){

        const digitos = partes[1];

        const numero = Number(digitos);

        if(numero >= 1){

            opcoes.push(textoDias(numero));

            opcoes.push(textoPeriodos(numero));
        }

        for(let dia = 1; dia <= 30; dia++){

            if(String(dia).startsWith(digitos) && dia !== numero){

                opcoes.push(textoDias(dia));
            }
        }

    }else{

        opcoes.push("Anual");

        for(let dia = 1; dia <= 30; dia++){

            opcoes.push(textoDias(dia));
        }
    }

    lista.innerHTML = "";

    opcoes.forEach(opcao => {

        const item = criar("option");

        item.value = opcao;

        lista.appendChild(item);
    });
}


// troca técnica e entrega/coleta: aparece a máquina que volta; na entrega/coleta
// (e na troca de contrato) também a referência da coleta (e a de sempre vira a da
// entrega). Transferência entre obras (e troca de contrato): "Local de coleta" e
// "Local de entrega", com um contato em cada. Manutenção terceirizada: sem os
// campos do contrato e sem o "por conta de"
function atualizarCamposTipo(){

    const tipo = $("agTipo").value;

    const troca = TIPOS_COM_RECOLHA.includes(tipo);

    const entregaColeta = tipo === TIPO_ENTREGA_COLETA;

    const duasReferencias = TIPOS_DUAS_REFERENCIAS.includes(tipo);

    $("blocoRecolha").style.display =
        troca ? "" : "none";

    $("rotuloRecolha").innerText =
        entregaColeta ? "Máquina de coleta (volta na mesma viagem)" : "Máquina de recolha (volta com a troca)";

    $("rotuloPlataforma").innerText =
        troca ? "Máquina de entrega" : "Plataforma";

    $("rotuloReferencia").innerText =
        duasReferencias
            ? "Referência da entrega — mensagem do Zap (digitada à mão)"
            : "Referência da mensagem do Zap (ficha / proposta — digitada à mão)";

    document.querySelectorAll(".so-entrega-coleta").forEach(campo => {

        campo.style.display = duasReferencias ? "" : "none";
    });

    // transferência entre obras e troca de contrato: local de coleta e local de
    // entrega, cada um com o seu contato
    const transferencia = TIPOS_DOIS_LOCAIS_CLIENTE.includes(tipo);

    document.querySelectorAll(".so-transferencia").forEach(campo => {

        campo.style.display = transferencia ? "" : "none";
    });

    $("textoTituloRetirada").innerText =
        transferencia ? "📍 Local de coleta" : "📍 Retirada (vazio em entrega e troca = W Rental)";

    $("tituloEntregaLocal").innerText =
        transferencia ? "📍 Local de entrega" : "📍 Entrega (vazio em coleta = W Rental)";

    $("rotuloContato").innerText =
        transferencia ? "Contato no local de entrega" : "Contato de quem vai receber";

    // troca de contrato: o cliente novo e os locais de cada cliente (agenda-troca-contrato.js)
    atualizarCamposTrocaContrato(tipo);

    atualizarRetirada();

    // outros contratos: só na coleta (agenda-contratos.js)
    atualizarBlocoOutrosContratos();

    // entre unidades: saída e destino viram as caixas das unidades
    atualizarBlocoUnidades();

    // manutenção terceirizada: sem proposta, frete nosso e a oficina (agenda-manutencao.js)
    atualizarCamposManutencao(tipo);

    // as NFs e o início da cobrança, nos tipos que têm (agenda-nf-cobranca.js)
    atualizarCamposNfCobranca(tipo);
}


// ======================================
// RETIRADA (recolhida em entrega)
// ======================================
// Na entrega (e na entrega/coleta) a retirada é quase sempre a W Rental: vem
// recolhida. Se tiver algo preenchido, ou em outro tipo (na troca de contrato a
// retirada é o cliente de antes), aparece aberta (não esconde dado).

function retiradaPreenchida(){

    return ["agOrigemNome", "agOrigemEndereco", "agLinkOrigem"]
        .some(id => $(id).value.trim() !== "");
}


function mostrarRetirada(aberta){

    $("tituloRetirada").classList.toggle("recolhida", !aberta);

    $("tituloRetirada").setAttribute("aria-expanded", aberta ? "true" : "false");

    document.querySelectorAll(".campo-retirada").forEach(campo => {

        campo.style.display = aberta ? "" : "none";
    });

    $("resumoRetirada").innerText =
        aberta ? "" : `— ${LOCAL_PADRAO}`;
}


function atualizarRetirada(){

    const tipo = $("agTipo").value;

    mostrarRetirada(
        !TIPOS_CONTRATO_NOVO.includes(tipo) || TIPOS_DOIS_LOCAIS_CLIENTE.includes(tipo) || retiradaPreenchida()
    );
}


function alternarRetirada(){

    const aberta =
        $("tituloRetirada").classList.contains("recolhida");

    mostrarRetirada(aberta);

    if(aberta) $("agOrigemNome").focus();
}


// mantém no select o valor do agendamento mesmo que ele não esteja mais
// na lista, pra não perder o dado ao salvar
function preencherSelectComAtual(id, valores, textoVazio, atual, aviso){

    preencherSelect(id, valores, textoVazio);

    if(atual && !valores.includes(atual)){

        const extra = criar("option", "", `${atual} (${aviso})`);

        extra.value = atual;

        $(id).appendChild(extra);
    }
}


function garantirOpcaoTransportadora(nome){

    preencherSelectComAtual("agTransportadora", TRANSPORTADORAS, "Sem transportadora", nome, "fora do cadastro");
}


function garantirOpcaoVendedor(nome){

    preencherSelectComAtual("agVendedor", VENDEDORES, "Escolha o vendedor", nome, "fora da lista");
}
