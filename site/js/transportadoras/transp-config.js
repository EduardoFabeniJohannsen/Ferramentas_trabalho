// ======================================
// TRANSPORTADORAS - CONFIGURAÇÃO E ESTADO
// ======================================
// Tabelas (TRANSP_TABELAS, inclui agendamentos para checar vínculos), bucket, limite do PDF (5 MB),
// tipos e medidas do veículo, rótulos de documento, TRANSP_TODAS (opção "Todas as transportadoras",
// conferida por emTodasTransp()) e variáveis de estado (inclui `transpSoLeitura`: quem não é admin
// só vê). As policies de RLS no Supabase é que protegem os dados.

// ======================================
// CONFIGURAÇÃO
// ======================================

const TRANSP_TABELAS = {
    transportadoras: "transportadoras",
    veiculos: "veiculos",
    motoristas: "motoristas",
    motoristasDados: "motoristas_dados",
    docs: "transportadora_docs",
    agendamentos: "agendamentos"
};

// bucket privado: os PDFs só abrem por link temporário
const BUCKET_DOCS = "docs-transportadoras";

const LIMITE_PDF_BYTES = configuracao("LIMITE_PDF_BYTES");

// carreta tem 2 placas (cavalo + carreta); prancha tem 1
const TIPOS_VEICULO = ["Prancha", "Carreta"];

// medidas em metros; capacidade de carga em kg
const MEDIDAS_VEICULO = [
    { campo: "largura", rotulo: "Largura (m)" },
    { campo: "comprimento", rotulo: "Comprimento (m)" },
    { campo: "altura_com_patola", rotulo: "Altura com patola (m)" },
    { campo: "altura_sem_patola", rotulo: "Altura sem patola (m)" },
    { campo: "capacidade_carga", rotulo: "Capacidade de carga (kg)" }
];

// sugestões de rótulo ao anexar PDF (o campo aceita qualquer texto)
const ROTULOS_DOC = {
    veiculo: ["CRLV", "ANTT", "Seguro", "Outro"],
    motorista: ["CNH", "ASO", "Comprovante de residência", "Outro"]
};

// o navegador lembra a última transportadora escolhida
const CHAVE_TRANSP_ULTIMA = "transportadorasUltima";

// opção "Todas as transportadoras" do select (lista tudo; cadastrar novo
// e excluir transportadora pedem uma transportadora escolhida)
const TRANSP_TODAS = "__todas__";


// ======================================
// ESTADO
// ======================================

// nomes das transportadoras (tabela "transportadoras")
let transpLista = [];

let transpAtual = "";

// "veiculos" ou "motoristas"
let abaTransp = "veiculos";

// da transportadora escolhida
let veiculosTransp = [];

// { id, transportadora, nome, cpf, data_nascimento, cnh, veiculo_id }
let motoristasTransp = [];

// sem o SQL do veículo do motorista (coluna motoristas.veiculo_id): o campo Veículo fica travado
let veiculoMotoristaSemSql = false;

// documentos dos veículos e motoristas da transportadora escolhida
let docsTransp = [];

let carregandoTransp = true;

let erroTransp = "";

// descarta resposta antiga se trocou de transportadora enquanto carregava
let cargaTransp = 0;

// formulário aberto: { tipo: "veiculo" | "motorista", id: null (novo) | número }
let modalTransp = { tipo: "", id: null };

// quem não é admin só vê (lista, dados e PDFs): some tudo que edita.
// Começa travado; o transp-init.js libera para o admin.
let transpSoLeitura = true;

// evita salvar duas vezes com clique duplo
let salvandoTransp = false;


function emTodasTransp(){

    return transpAtual === TRANSP_TODAS;
}
