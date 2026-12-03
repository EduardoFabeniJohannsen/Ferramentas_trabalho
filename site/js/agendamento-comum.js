// ======================================
// AGENDAMENTO - O QUE É COMUM
// ======================================
// O que a Agenda, a Minhas entregas e as Análises (fretes e movimentações) usam do agendamento: os
// tipos (e o nome na tela), o status Concluído, o local "W Rental" (ehLocalWR: o pátio), a cor de
// cada dia da semana (CORES_DIAS, corDoDia: a agenda pinta os dias e o mapa, os pinos), a cidade do
// endereço e as máquinas da plataforma (vários equipamentos e o modelo de cada um). Carregar antes
// de agenda-config.js. Fica direto em js/ porque mais de uma página usa (cidadeDoEndereco:
// cidade/UF tirada do texto do endereço; modeloDaPlataforma: WAE18R001 -> WAE18). Tipo "Frete
// frustrado" (TIPO_FRETE_FRUSTRADO): a entrega que carregou e voltou; não reserva a máquina nem vai
// para a expedição. Tipo "Entrega/Coleta" (TIPO_ENTREGA_COLETA): o cliente troca de máquina; como a
// troca técnica (TIPOS_COM_RECOLHA: leva uma e traz a outra, plataformaRecolha), mas com dois
// contratos e faturamento. Tipo "Troca de contrato" (TIPO_TROCA_CONTRATO): a máquina sai do cliente
// de antes direto para o cliente novo (agenda-troca-contrato.js). TIPOS_DOIS_LOCAIS_CLIENTE e
// temDoisLocaisCliente: a transferência entre obras e a troca de contrato têm local de coleta e de
// entrega, cada um com o seu contato (agenda, mapa e Minhas entregas).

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

const TIPOS = ["Entrega", "Coleta", "Transferência", TIPO_TRANSFERENCIA_UNIDADES, "Troca técnica", TIPO_ENTREGA_COLETA, TIPO_TROCA_CONTRATO, TIPO_FRETE_FRUSTRADO];

// leva uma máquina e traz outra na mesma viagem (a que volta: plataformaRecolha)
const TIPOS_COM_RECOLHA = ["Troca técnica", TIPO_ENTREGA_COLETA];

// os dois lados são locais de cliente, cada um com o seu contato: a
// transferência entre obras ("Transferência") e a troca de contrato. Nada sai
// nem volta para a W Rental (na agenda, o mapa e a Minhas entregas)
const TIPOS_DOIS_LOCAIS_CLIENTE = ["Transferência", TIPO_TROCA_CONTRATO];

// como o tipo aparece na tela ("Transferência" é a entre obras: o valor salvo
// continua o de sempre, então os agendamentos antigos não mudam)
const ROTULOS_TIPO = { "Transferência": "Transferência entre obras" };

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
