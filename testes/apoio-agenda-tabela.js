// Apoio dos testes da tabela e do formulário da agenda que eram um arquivo só, o teste-agenda.js (as
// colunas; e os teste-agenda-botoes, -filtros, -estoque, -unidades, -campos e -carregamento): as
// cinco linhas de hoje, o estoque publicado que a função estoque_disponiveis devolve e os atalhos
// das seções. A página abre pelo apoio-agenda.js (o banco simulado, o login falso e o "sem erros
// na página" no fim), na janela de 1500 × 700. Uso:
//
//   const { abrirPagina, captura } = require("./apoio-agenda.js");
//   const { TABELAS, JANELA, atalhos } = require("./apoio-agenda-tabela.js");
//   abrirPagina("agenda.html", TABELAS, async ({ pagina, confere, erros }) => {
//       const { abrir, titulos, modo, abreOpcao } = atalhos(pagina);
//       ...
//   }, JANELA);

// o dia de hoje como o teste-agenda.js sempre contou (pelo relógio UTC)
const hoje = new Date().toISOString().slice(0, 10);

const base = {
    data: hoje, horario: "08:00", tipo: "Entrega", status: "Confirmado",
    transportadora: "Trans A", motorista: "Motorista A", periodo: "3 dias",
    frete: 1150, frete_conta: "nossa", prazos_pagamento: []
};

const linhas = [
    { ...base, id: 1, plataforma: "WAE18R001", cliente: "Cliente Um", proposta: "712804",
      destino_nome: "Obra Um", destino_endereco: "Rua B, 200, Centro, Brusque/SC",
      contato: "João 47 9999", obs_expedicao: "levar chave", obs_entrega: "ligar antes",
      forma_pagamento: "Boleto", prazos_pagamento: ["28", "56"], pedido_compra: true, pedido_numero: "PC-9",
      emails: "a@cliente.com", referencia: "FICHA 1", card: "CARD-1", vendedor: "Maria Luiza" },
    { ...base, id: 2, horario: "10:00", plataforma: "WTE14", cliente: "Cliente Dois", proposta: "712900",
      destino_endereco: "Rua sem cidade, 10", status: "A confirmar", vendedor: "Carlos" },
    { ...base, id: 3, horario: "11:00", plataforma: "WAE18R002", cliente: "Cliente Três", proposta: "1" },
    { ...base, id: 4, horario: "12:00", plataforma: "WAE18R003", cliente: "Cliente Quatro", proposta: "2", status: "Cancelado" },
    { ...base, id: 5, horario: "13:00", plataforma: "WAE18R004", cliente: "Cliente Cinco", proposta: "3" }
];

// o que a função estoque_disponiveis devolve: Joinville (filial 2) e Itajaí (filial 1, com as
// máquinas em manutenção)
const ESTOQUE = [
    { filial_id: 2, atualizado_em: "2026-10-30T14:05:00Z", disponiveis: { WAE18: [{ p: "WAE18R003", m: "GENIE", f: "Z45" }] }, manutencao: null },
    { filial_id: 1, atualizado_em: "2026-10-31T09:30:00Z", disponiveis: {
        WAE18: [{ p: "WAE18R002", m: "JLG", f: "E450" }, { p: "WAE18R001", m: "GENIE", f: "Z45", a: "2019" }],
        WTE14: [{ p: "WTE14046", e: "TESOURA 14M" }]
    }, manutencao: { WAE18: [{ p: "WAE18R004", m: "JLG", f: "E450" }, { p: "WAE18R005", m: "GENIE", f: "Z45" }] } }
];

// a função antiga, ainda sem a coluna manutencao
const ESTOQUE_ANTIGO = [{ filial_id: 1, atualizado_em: "2026-10-31T09:30:00Z", disponiveis: { WAE18: [{ p: "WAE18R001", m: "GENIE", f: "Z45" }] } }];

const TABELAS = { agendamentos: linhas, "rpc:estoque_disponiveis": ESTOQUE };

// a janela baixa: o painel de filtros passa da altura dela e rola por dentro
const JANELA = { altura: 700 };


// os atalhos das seções
const atalhos = (pagina) => ({
    // abre a página de novo (o que foi salvo no navegador continua)
    abrir: async () => {
        await pagina.goto("http://agenda.test/agenda.html");
        await pagina.waitForSelector(".ag-tabela thead th");
    },
    // os títulos das colunas, na ordem da tela
    titulos: () => pagina.$$eval(".ag-tabela thead th", l => l.map(t => t.textContent.trim())),
    // a borda da esquerda (o traço de corte entre a proposta e os botões)
    borda: (seletor) => pagina.$eval(seletor, e => getComputedStyle(e).borderLeftWidth),
    modo: async (qual) => {
        await pagina.click(qual === "expedicao" ? "#btnModoExpedicao" : "#btnModoTransportador");
        await pagina.waitForTimeout(50);
    },
    // uma opção de dentro do ⚙️ Filtros (abre o painel se estiver fechado)
    abreOpcao: async (seletor) => {
        if(!(await pagina.isVisible("#painelFiltros"))) await pagina.click("#btnFiltros");
        await pagina.click(seletor);
    },
    // a linha da agenda com esse texto (o nome do cliente)
    linhaDe: (texto) => pagina.locator("tr.ag-item", { hasText: texto })
});


module.exports = { hoje, linhas, TABELAS, ESTOQUE_ANTIGO, JANELA, atalhos };
