// ======================================
// ESTOQUE - CONFIGURAÇÃO
// ======================================
// Status, tipos, listas fixas, filiais e estado.

// ======================================
// ESTOQUE - RESUMO DIÁRIO
// ======================================
// Qualquer usuário logado sobe o Excel bruto do estoque; o
// resumo (por status e modelo) é salvo na tabela resumo_estoque
// (uma linha por filial; cada envio sobrescreve a da filial) e todos veem o mesmo.
// Depende de helpers.js e auth-guard.js (precisam vir antes)
// e da biblioteca XLSX (SheetJS) carregada no estoque.html.


// ======================================
// CONFIGURAÇÃO
// ======================================

// ordem dos blocos na tela
// "excel" = texto do Status no relatório bruto
const STATUS_ESTOQUE = [

    { chave: "disponivel", nome: "Disponível", excel: "Disponível" },

    { chave: "locado", nome: "Locado", excel: "Locado - Locação" },

    { chave: "locado_manutencao", nome: "Locado em manutenção", excel: "Locado - Manutenção" },

    { chave: "manutencao", nome: "Manutenção", excel: "Manutenção" },

    { chave: "inspecao", nome: "Inspeção", excel: "Inspeção" },

    { chave: "fora_uso", nome: "Fora de uso", excel: "Fora de Uso" },

    { chave: "devolvido", nome: "Devolvido sublocadora", excel: "Devolvido Subl." },

    { chave: "a_vender", nome: "A vender", excel: "A Vender" },

    { chave: "vendido", nome: "Vendido", excel: "Vendido" }
];

// tipo do equipamento = letras do patrimônio depois do W:
// 1ª letra: W (logo da empresa, não significa nada)
// 2ª letra: A articulada, T tesoura, TL telescópica, Q quick up, M mastro
// 3ª letra: motor, E elétrico ou D diesel (quick up pode vir sem motor)
// Depois vêm os números (altura). Ex: WAE18 -> AE, WTLD25 -> TLD.
// "codigo" = essas letras. A ordem aqui é a ordem dos grupos na tela.
const TIPOS_ESTOQUE = [

    { codigo: "TE", titulo: "TESOURAS ELÉTRICAS" },

    { codigo: "AE", titulo: "ARTICULADAS ELÉTRICAS" },

    { codigo: "ME", titulo: "MASTRO ELÉTRICO" },

    { codigo: "AD", titulo: "ARTICULADAS A DIESEL" },

    { codigo: "TD", titulo: "TESOURAS A DIESEL" },

    { codigo: "TLE", titulo: "TELESCÓPICAS ELÉTRICAS" },

    { codigo: "TLD", titulo: "TELESCÓPICAS A DIESEL" },

    { codigo: "MD", titulo: "MASTRO A DIESEL" },

    { codigo: "QE", titulo: "QUICK UP ELÉTRICO" },

    { codigo: "Q", titulo: "QUICK UP" },

    // prefixos que NÃO são o mesmo modelo do normal (SUBWAD20 != WAD20)
    { codigo: "SUB", titulo: "SUB" },

    { codigo: "INUTI", titulo: "INUTI" }
];

const TITULO_OUTROS = "OUTROS";

// o relatório geral traz também o que não é máquina. Pela coluna Grupo: o grupo com uma destas
// palavras (sem acento, maiúsculo) fica sempre de fora, sem aviso ("CARROS", "04 - MOBILIARIO",
// "03 - FERRAMENTARIA", "MATERIAL DE EQUIPAMENTO"...). Os grupos das máquinas (Tesouras, Articuladas,
// Mastros, Telescópica, Individual, Manipulador) não têm nenhuma delas: um grupo novo aparece no
// estoque até entrar aqui
const GRUPOS_FORA_DO_ESTOQUE = [
    "CARRO", "VEICULO", "MOBILIARIO", "MOVEIS", "FERRAMENTA", "DIVERSOS", "MATERIAL", "CONSUMO",
    "SERVICO", "INFORMATICA", "ESCRITORIO"
];

// nome mostrado na tela quando difere do modelo calculado
// (vazio: mostra o modelo como foi calculado)
const ROTULO_MODELO = {};

// cada filial tem a sua linha na tabela resumo_estoque (coluna id): as unidades da W Rental e as
// filiais só do estoque (FILIAIS_WRENTAL, unidades-wrental.js), na ordem de lá.
// { ITAJAI: { id: 1, nome: "Itajaí", apelidos } }
const FILIAIS = Object.fromEntries(
    FILIAIS_WRENTAL.map(unidade => [
        unidade.filial,
        { id: unidade.idEstoque, nome: unidade.cidade, apelidos: unidade.apelidos }
    ])
);

// a escolha "Todas as filiais": as que a pessoa vê, juntas (estoque-filiais.js)
const FILIAL_TODAS = "TODAS";

// o navegador lembra a última filial escolhida (ou TODAS)
const CHAVE_FILIAL_ESTOQUE = "estoqueFilial";

let filialAtual = "ITAJAI";

let resumoPublicado = null;

let previaAtual = null;
