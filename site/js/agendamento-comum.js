// ======================================
// AGENDAMENTO - O QUE É COMUM
// ======================================
// O que a Agenda, a Minhas entregas, as Viagens da transportadora, as Análises (fretes e
// movimentações) e os Nomes dos clientes do Admin usam do agendamento: o cadastro dos tipos
// (TIPOS_INFO: o que vale para cada tipo, e as listas TIPOS_* de cada assunto saem dele), o status
// Concluído, o local "W Rental" (ehLocalWR: o pátio), o que sai do nosso bolso no frete
// (nossoCustoDoFrete: a Análise de fretes e as Viagens), a cor de cada dia da semana (CORES_DIAS,
// corDoDia: a agenda pinta os dias e o mapa, os pinos), o mesmo cliente escrito de outro jeito
// (chaveEmpresa: com ou sem LTDA, ME, S/A, acento e espaço), a cidade do endereço (e a do cliente
// no agendamento: cidadeDoCliente, nas duas Análises) e as máquinas da plataforma (vários
// equipamentos, o modelo de cada um e, pelo modelo, a família e o motor: familiaDoModelo). Tipo
// novo começa pelo cadastro daqui. Carregar antes de agenda-config.js.
//
// Fica direto em js/ porque mais de uma página usa (cidadeDoEndereco:
// cidade/UF tirada do texto do endereço; modeloDaPlataforma: WAE18R001 -> WAE18). Tipo "Frete
// frustrado" (TIPO_FRETE_FRUSTRADO): a entrega que carregou e voltou; não reserva a máquina nem vai
// para a expedição. Tipo "Entrega/Coleta" (TIPO_ENTREGA_COLETA): o cliente troca de máquina; como a
// troca técnica (TIPOS_COM_RECOLHA: leva uma e traz a outra, plataformaRecolha), mas com dois
// contratos e faturamento. Tipo "Troca de contrato" (TIPO_TROCA_CONTRATO): a máquina sai do cliente
// de antes direto para o cliente novo (agenda-troca-contrato.js). TIPOS_DOIS_LOCAIS_CLIENTE e
// temDoisLocaisCliente: a transferência entre obras e a troca de contrato têm local de coleta e de
// entrega, cada um com o seu contato (agenda, mapa e Minhas entregas). Tipo "Manutenção
// terceirizada" (TIPO_MANUTENCAO_TERCEIRIZADA): a máquina vai para uma oficina de fora ou volta
// dela, sem proposta e com o frete sempre nosso (agenda-manutencao.js).

// ======================================
// TIPOS E STATUS
// ======================================

// de uma unidade da W Rental para outra (agenda-unidades.js): vai pra
// expedição como uma entrega, mas sem faturamento
const TIPO_TRANSFERENCIA_UNIDADES = "Transferência entre unidades";

// a máquina carregou, chegou no local e precisou voltar: a própria entrega vira
// este tipo (o frete digitado é o da ida + volta) e a entrega nova é criada à
// parte. Não reserva a máquina (voltou para o pátio) e não vai para a
// expedição; o faturamento da entrega fica guardado (agenda-pagamento.js)
const TIPO_FRETE_FRUSTRADO = "Frete frustrado";

// o cliente troca de máquina (ex: devolve a WTE12 e passa para uma WTE16): numa
// viagem só, leva uma e traz a outra, como a troca técnica, mas são dois
// contratos: o da entrega (a máquina nova, com faturamento) e o da coleta (a que
// volta: proposta e período da coleta, em agenda-contratos.js)
const TIPO_ENTREGA_COLETA = "Entrega/Coleta";

// a máquina sai do cliente A direto para o cliente B, sem passar pela W Rental
// (agenda-troca-contrato.js): dois contratos, como a entrega/coleta (a
// referência da coleta é a do contrato que termina; a de sempre, a do contrato
// novo, com faturamento), e dois locais do cliente, como a transferência entre
// obras (local de coleta e local de entrega, cada um com o seu contato)
const TIPO_TROCA_CONTRATO = "Troca de contrato";

const TIPO_ENTREGA = "Entrega";

const TIPO_COLETA = "Coleta";

// transferência entre obras do mesmo cliente: o valor salvo é o de sempre
// ("Transferência"); na tela aparece "Transferência entre obras" (rotulo)
const TIPO_TRANSFERENCIA_OBRAS = "Transferência";

// leva uma máquina e traz a outra, com defeito, no mesmo contrato
const TIPO_TROCA_TECNICA = "Troca técnica";

// a máquina vai para uma oficina de fora (o "cliente" é a oficina) ou volta
// dela (agenda-manutencao.js): o frete é sempre nosso e não tem proposta
const TIPO_MANUTENCAO_TERCEIRIZADA = "Manutenção terceirizada";


// ======================================
// CADASTRO DOS TIPOS
// ======================================
// Um item por tipo, na ordem do formulário. Tipo novo entra aqui (o resto do
// que mexer está no CLAUDE.md, "Tipo de agendamento novo"). O que cada marca quer dizer:
//   rotulo: o nome na tela, quando não é o valor salvo
//   comRecolha: leva uma máquina e traz outra na mesma viagem (plataformaRecolha)
//   doisLocaisCliente: os dois lados são locais do cliente, cada um com o seu
//     contato; nada sai nem volta para a W Rental (agenda, mapa e Minhas entregas)
//   expedicao: sai da W Rental e aparece na expedição (saindo de Itajaí:
//     saiDeItajai, em agenda-unidades.js). Também é o que carrega num dia e
//     entrega em outro (agenda-carregamento.js e Minhas entregas)
//   contratoNovo: leva uma máquina num contrato novo: etapa Faturamento e o 🧾
//   duasReferencias: dois contratos, cada um com a sua referência do Zap; a da
//     coleta sai primeiro (agenda-entrega-coleta.js)
//   geraColeta: deixa uma máquina no cliente: o ↩️ cria a coleta dela (agenda-coleta.js)
//     e o 🔁, a troca técnica dela (agenda-troca-tecnica.js)
//   confirmaEntrega: a máquina chega a um cliente (na transferência entre obras ela
//     já estava com ele): o ✉️ tem o 📦 Confirmação de entrega (agenda-emails.js) e o
//     🗂️ Administrativo cobra a NF de remessa, o checklist e a confirmação
//     (agenda-administrativo-dados.js)
//   confirmaColeta: a máquina sai de um cliente (na troca de contrato, o de antes,
//     que encerrou o contrato): o ✉️ tem o 📸 Confirmação de coleta (agenda-emails.js)
//   confirmaTroca: leva uma máquina e traz a outra do mesmo cliente, no mesmo
//     contrato: no ✉️, um email só, o 🔄 Confirmação de troca, com a entrega e a
//     coleta, no lugar do 📦 e do 📸 (agenda-emails.js); o 🗂️ Administrativo cobra
//     a confirmação dela como a da entrega (confirmaEntrega)
//   admColeta: a máquina volta do cliente: o 🗂️ Administrativo cobra só a 📸
//     confirmação de coleta (agenda-administrativo-dados.js)
//   nfRemessa / nfRetorno: a máquina vai para o cliente com NF de remessa / volta
//     dele com NF de retorno: o formulário tem o número de cada uma (agenda-nf-cobranca.js)
//   geraTransferencia: a máquina está numa obra: o 🏗️ cria a transferência entre
//     obras (agenda-transferencia-obras.js)
//   mesmoContrato: a máquina continua no contrato de antes (o da entrega): a
//     proposta, a ficha de locação e o Contrato BID seguem os do agendamento
//     anterior dela no cliente, mesmo preenchidos depois (agenda-transferencia-contrato.js)
//   semProposta: não tem proposta nem contrato: o formulário esconde proposta,
//     período, vendedor, ficha, BID e os e-mails do faturamento, o salvar limpa
//     esses campos e a referência do Zap é só o nome (agenda-manutencao.js)
//   freteNosso: o frete é sempre por nossa conta (a W Rental paga): o "por conta
//     de" some, aparece o Card e o salvar grava Nossa conta (agenda-manutencao.js)
//   reservaMaquina: a máquina sai do pátio ou vai para outro lugar: o estoque
//     a mostra numa demanda (agenda-estoque-dados.js; a viagem que termina na W
//     Rental, como a volta da manutenção, não)
//   saiDemanda / voltaDemanda: a máquina sai do pátio para o cliente / volta para
//     o pátio, no 📦 Demanda (agenda-demanda-calculo.js). A recolha da troca
//     técnica volta com defeito e não conta; a da entrega/coleta conta
//   patio: o lado ("origem" ou "destino") que é o pátio da W Rental quando o
//     local fica vazio: a entrega sai dele, a coleta volta para ele. O local do
//     cliente é o outro lado (tabela, Zap, mapa, Minhas entregas, locais do
//     cliente e a cidade na Análise de fretes)
//   tituloZap: o nome no título do Zap, quando não é o tipo ("AGENDAMENTO DE TROCA")
//   ordem: a posição na ordem "Entregas primeiro" (agenda-ordem.js; "Coletas
//     primeiro" põe a coleta na frente). Sem ordem: antes de todos
//   movimentos: o que movimenta na Análise de movimentações, [coluna da máquina,
//     sentido]: "saida" (do pátio para o cliente), "retorno" (do cliente para o
//     pátio), "transferencia", "frustrado" e "manutencao" (para a oficina ou de
//     volta dela): esses três não mudam o que está nos clientes
const TIPOS_INFO = [
    { tipo: TIPO_ENTREGA, patio: "origem", expedicao: true, contratoNovo: true, geraColeta: true, geraTransferencia: true,
        confirmaEntrega: true, nfRemessa: true, reservaMaquina: true, saiDemanda: true, ordem: 1,
        movimentos: [["plataforma", "saida"]] },

    { tipo: TIPO_COLETA, patio: "destino", voltaDemanda: true, confirmaColeta: true, admColeta: true, nfRetorno: true, ordem: 5,
        movimentos: [["plataforma", "retorno"]] },

    { tipo: TIPO_TRANSFERENCIA_OBRAS, rotulo: "Transferência entre obras", doisLocaisCliente: true,
        geraColeta: true, geraTransferencia: true, mesmoContrato: true, reservaMaquina: true, ordem: 6,
        movimentos: [["plataforma", "transferencia"]] },

    { tipo: TIPO_TRANSFERENCIA_UNIDADES, expedicao: true, reservaMaquina: true, ordem: 4,
        movimentos: [["plataforma", "transferencia"]] },

    { tipo: TIPO_TROCA_TECNICA, tituloZap: "Troca", patio: "origem", comRecolha: true, expedicao: true, geraColeta: true,
        confirmaEntrega: true, confirmaTroca: true, nfRemessa: true, nfRetorno: true, reservaMaquina: true, saiDemanda: true, ordem: 2,
        movimentos: [["plataforma", "saida"], ["plataforma_recolha", "retorno"]] },

    { tipo: TIPO_ENTREGA_COLETA, patio: "origem", comRecolha: true, expedicao: true, contratoNovo: true, duasReferencias: true,
        geraColeta: true, confirmaEntrega: true, confirmaColeta: true, nfRemessa: true, nfRetorno: true, reservaMaquina: true, saiDemanda: true, ordem: 3,
        movimentos: [["plataforma", "saida"], ["plataforma_recolha", "retorno"]] },

    { tipo: TIPO_TROCA_CONTRATO, doisLocaisCliente: true, contratoNovo: true, duasReferencias: true,
        geraColeta: true, confirmaEntrega: true, confirmaColeta: true, nfRemessa: true, nfRetorno: true, reservaMaquina: true, ordem: 7,
        movimentos: [["plataforma", "transferencia"]] },

    // ida: sai do pátio (retirada vazia) para a oficina, como uma entrega. Volta:
    // a oficina na retirada e a entrega vazia, que vira W Rental ao salvar
    { tipo: TIPO_MANUTENCAO_TERCEIRIZADA, patio: "origem", expedicao: true, semProposta: true, freteNosso: true,
        reservaMaquina: true, ordem: 8,
        movimentos: [["plataforma", "manutencao"]] },

    { tipo: TIPO_FRETE_FRUSTRADO,
        movimentos: [["plataforma", "frustrado"]] }
];


// os tipos com a marca, na ordem do formulário: tiposCom("geraColeta")
function tiposCom(marca){

    return TIPOS_INFO.filter(info => info[marca]).map(info => info.tipo);
}


// o item do cadastro do tipo ({} se o tipo não existe)
function infoDoTipo(tipo){

    return TIPOS_INFO.find(info => info.tipo === tipo) || {};
}


// "origem", "destino" ou "": o lado que é o pátio da W Rental (marca patio)
function ladoDoPatio(tipo){

    return infoDoTipo(tipo).patio || "";
}


// ======================================
// AS LISTAS DE CADA ASSUNTO (saem do cadastro)
// ======================================

const TIPOS = TIPOS_INFO.map(info => info.tipo);

const TIPOS_COM_RECOLHA = tiposCom("comRecolha");

const TIPOS_DOIS_LOCAIS_CLIENTE = tiposCom("doisLocaisCliente");

const TIPOS_EXPEDICAO = tiposCom("expedicao");

const TIPOS_CARREGAMENTO_MOTORISTA = TIPOS_EXPEDICAO;

const TIPOS_CONTRATO_NOVO = tiposCom("contratoNovo");

const TIPOS_DUAS_REFERENCIAS = tiposCom("duasReferencias");

const TIPOS_GERAM_COLETA = tiposCom("geraColeta");

// a máquina que ficou no cliente também pode ser trocada (o 🔁 da linha)
const TIPOS_GERAM_TROCA_TECNICA = TIPOS_GERAM_COLETA;

const TIPOS_CONFIRMAM_ENTREGA = tiposCom("confirmaEntrega");

const TIPOS_CONFIRMAM_COLETA = tiposCom("confirmaColeta");

const TIPOS_CONFIRMAM_TROCA = tiposCom("confirmaTroca");

const TIPOS_ADM_COLETA = tiposCom("admColeta");

const TIPOS_GERAM_TRANSFERENCIA = tiposCom("geraTransferencia");

const TIPOS_MESMO_CONTRATO = tiposCom("mesmoContrato");

const TIPOS_SEM_PROPOSTA = tiposCom("semProposta");

const TIPOS_NF_REMESSA = tiposCom("nfRemessa");

const TIPOS_NF_RETORNO = tiposCom("nfRetorno");

const TIPOS_FRETE_NOSSO = tiposCom("freteNosso");

const TIPOS_RESERVAM_MAQUINA = tiposCom("reservaMaquina");

const TIPOS_SAEM_DEMANDA = tiposCom("saiDemanda");

const TIPOS_VOLTAM_DEMANDA = tiposCom("voltaDemanda");

// "Entregas primeiro" e "Coletas primeiro" (agenda-ordem.js)
const ORDEM_TIPOS_ENTREGAS = TIPOS_INFO.filter(info => info.ordem).sort((a, b) => a.ordem - b.ordem).map(info => info.tipo);

const ORDEM_TIPOS_COLETAS = [TIPO_COLETA, ...ORDEM_TIPOS_ENTREGAS.filter(tipo => tipo !== TIPO_COLETA)];

const ROTULOS_TIPO = Object.fromEntries(TIPOS_INFO.filter(info => info.rotulo).map(info => [info.tipo, info.rotulo]));

const MOVIMENTOS_DO_TIPO = Object.fromEntries(TIPOS_INFO.map(info => [info.tipo, info.movimentos]));

// o botão ✅ da linha marca este (agenda-salvar.js)
const STATUS_CONCLUIDO = "Concluído";


// "Transferência" aparece como "Transferência entre obras" (ROTULOS_TIPO)
function rotuloTipo(tipo){

    return ROTULOS_TIPO[tipo] || tipo;
}


// local de coleta e local de entrega, cada um com o seu contato (TIPOS_DOIS_LOCAIS_CLIENTE)
function temDoisLocaisCliente(item){

    return TIPOS_DOIS_LOCAIS_CLIENTE.includes(item?.tipo);
}


// o local é o pátio da W Rental ("WR" ou "W Rental", sem cidade)
function ehLocalWR(nome){

    const texto =
        String(nome || "").trim().toUpperCase();

    return texto === "WR" || texto === "W RENTAL";
}


// o que sai do nosso bolso: "Nossa conta" = o frete todo; "Conta do cliente" =
// nada; dividido = a parte por nossa conta. Sem valor informado: null. A Análise
// de fretes e as Viagens da transportadora usam a mesma conta
function nossoCustoDoFrete(valor, conta, parteNossa){

    if(valor === null) return null;

    if(conta === "cliente") return 0;

    if(conta === "dividido") return parteNossa ?? valor;

    return valor;
}


// ======================================
// COR DE CADA DIA
// ======================================

// domingo a sábado: os dias na agenda e os pinos do mapa
const CORES_DIAS = [
    "#fb7185",
    "#60a5fa",
    "#4ade80",
    "#fbbf24",
    "#c084fc",
    "#22d3ee",
    "#f472b6"
];

const COR_SEM_DATA = "#94a3b8";


function corDoDia(iso){

    if(!iso) return COR_SEM_DATA;

    return CORES_DIAS[
        new Date(iso + "T00:00:00").getDay()
    ];
}


// ======================================
// O MESMO CLIENTE ESCRITO DE OUTRO JEITO
// ======================================

// o tipo de empresa no fim do nome não muda quem é o cliente ("S/A" e "S.A."
// viram "S A": chaveEmpresa trata as duas letras juntas)
const SUFIXOS_EMPRESA = ["LTDA", "LTD", "ME", "MEI", "EPP", "EIRELI", "SA", "SLU"];


// "ELETRICA NSC LTDA", " Elétrica NSC " e "ELETRICA NSC - ME" -> "ELETRICA NSC": sem
// acento, em maiúsculas, sem pontuação, sem espaço sobrando e sem o tipo de empresa
// no fim. Os locais, os e-mails e o pagamento do cliente na agenda e a Análise de
// movimentações juntam por ela
function chaveEmpresa(nome){

    const palavras =
        semAcento(nome).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim().split(" ").filter(Boolean);

    // sobra pelo menos uma palavra ("LTDA" sozinho continua "LTDA")
    while(palavras.length > 1){

        const [penultima, ultima] = palavras.slice(-2);

        if(SUFIXOS_EMPRESA.includes(ultima)) palavras.pop();

        else if(penultima === "S" && ultima === "A" && palavras.length > 2) palavras.splice(-2);

        else break;
    }

    return palavras.join(" ");
}


// ======================================
// CIDADE DO ENDEREÇO
// ======================================

// O endereço é texto livre: a cidade é o trecho antes da UF, no último par
// que aparecer ("Rua B, 200, Centro, Brusque/SC" -> "Brusque/SC";
// "Rua C, 10 - Centro, São Paulo - SP, 01234-567" -> "São Paulo/SP").
// Sem UF no texto não dá pra saber a cidade: volta vazio.
function cidadeDoEndereco(endereco){

    const pares =
        String(endereco || "").matchAll(
            /([^,;\/]+?)\s*[\/,;–-]\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)(?![\p{L}\d-])/giu
        );

    const ultimo = [...pares].pop();

    if(!ultimo) return "";

    // "123 - Centro - Brusque": a cidade é só o último pedaço
    const cidade =
        ultimo[1].split(/\s[–-]\s/).pop().trim();

    // "Rua A, 100, SC": antes da UF veio o número, não a cidade
    if(!/^\p{L}/u.test(cidade)) return "";

    return `${cidade}/${ultimo[2].toUpperCase()}`;
}


// a cidade do local do cliente (a linha do banco, com o tipo, os dois endereços e o destino_nome):
// o lado que não é o pátio (ladoDoPatio). A coleta volta para o pátio, então o cliente é a
// origem; a entrega na W Rental (a volta da manutenção terceirizada), a retirada, que é a oficina
function cidadeDoCliente(linha){

    const naOrigem = ladoDoPatio(linha.tipo) === "destino" || ehLocalWR(linha.destino_nome);

    return cidadeDoEndereco(naOrigem ? linha.origem_endereco : linha.destino_endereco);
}


// ======================================
// MÁQUINAS DA PLATAFORMA
// ======================================

// "2x WAD16 + WTE12" -> [{ quantidade: 2, patrimonio: "WAD16" }, { quantidade: 1, patrimonio: "WTE12" }]
function separarPlataformas(texto){

    return String(texto || "")
        .split(/\s*[+,;\/]\s*|\s+e\s+/i)
        .map(parte => parte.trim())
        .filter(Boolean)
        .map(parte => {

            const partes =
                parte.match(/^(\d+)\s*x\s+(.+)$/i);

            if(!partes) return { quantidade: 1, patrimonio: parte };

            return {
                quantidade: Math.max(1, Number(partes[1])),
                patrimonio: partes[2].trim()
            };
        });
}


// Modelo a partir do patrimônio: 3 letras + altura (WAE18R001 -> WAE18,
// WTE14L076 -> WTE14, WAD16060 -> WAD16). Mesma regra do estoque.
function modeloDaPlataforma(plataforma){

    const texto =
        String(plataforma || "").trim().toUpperCase();

    const partes =
        texto.match(/^([A-Z]+?)(\d+)/);

    if(!partes) return texto;

    const digitos = partes[2];

    return partes[1] + (
        digitos.length > 2
            ? digitos.slice(0, 2)
            : digitos
    );
}


// a família e o motor pelo modelo, no padrão do estoque (estoque-config.js): W + família (A
// articulada, T tesoura, TL telescópica, M mastro, Q quick up) + motor (E elétrico, D diesel; a
// quick up pode vir sem) + altura. "WTE14" -> { familia: "T", motor: "E" }, "WTLD25" -> { familia:
// "TL", motor: "D" }; fora do padrão (SUBWAD20, texto digitado, sem máquina): os dois vazios
function familiaDoModelo(modelo){

    const partes = String(modelo || "").trim().toUpperCase().match(/^W(TL|A|T|M|Q)([ED]?)\d/);

    if(!partes || (!partes[2] && partes[1] !== "Q")) return { familia: "", motor: "" };

    return { familia: partes[1], motor: partes[2] };
}
