// ======================================
// AGENDA - CONFIGURAÇÃO E ESTADO
// ======================================
// Constantes (status, colunas, cores), chaves do localStorage e variáveis de estado da agenda. Os
// tipos e o que vale para cada um (TIPOS_INFO e as listas TIPOS_EXPEDICAO, TIPOS_CONTRATO_NOVO,
// TIPOS_GERAM_COLETA...) e o STATUS_CONCLUIDO ficam em `agendamento-comum.js`.

// ======================================
// AGENDA
// ======================================
// Os dados ficam no Supabase (tabelas "agendamentos" e "motoristas").
// Qualquer usuário logado lê e altera (policies de RLS no Supabase).
// Modo e ordem ficam só neste navegador; as escolhas de cada usuário (colunas, botões, filtros,
// etapas e o ⚙️ Campos) ficam também no perfil, no banco (agenda-preferencias.js), menos a largura.
// Depende de supabase-config.js, auth-guard.js e helpers.js
// (precisam vir carregados antes).


// ======================================
// CONFIGURAÇÃO
// ======================================

// nomes das transportadoras (vêm da tabela "transportadoras" do Supabase)
let TRANSPORTADORAS = [];

// quem vendeu (campo Vendedor do formulário)
const VENDEDORES = ["Eduardo", "Maria Luiza", "Fernanda", "Abdan", "Julie", "Vinicius"];

// horário e status que já vêm preenchidos num agendamento novo
const HORARIO_PADRAO = "08:00";

const STATUS_PADRAO = "Confirmado";

const STATUS_AGENDA = [
    "A confirmar",
    "Confirmado",
    "Em rota",
    STATUS_CONCLUIDO,
    "Cancelado"
];

// local padrão quando origem (entrega) ou destino (coleta) fica vazio
const LOCAL_PADRAO = "W Rental";

// no modo expedição, o que já saiu (ou foi encerrado) não aparece
const STATUS_OCULTOS_EXPEDICAO = ["Em rota", "Concluído", "Cancelado"];

// (a cor de cada dia da semana, CORES_DIAS e corDoDia, fica em
// js/agendamento-comum.js: o mapa da Minhas entregas também usa)

// colunas de cada modo, na ordem em que aparecem (id = nome da célula
// montada em criarCelulasAgenda).
// semQuebra = o texto nunca quebra de linha (colunas curtas).
// maxLargura = largura máxima das colunas de texto comprido: o texto só
// quebra de linha se passar dela (ou se a tela não couber a tabela).
// oculta = só aparece se o usuário ligar no botão 👁️ Colunas.
const COLUNAS_EXPEDICAO = [
    { id: "horario", titulo: "Horário" },
    { id: "titulo", titulo: "Plataforma / Cliente", maxLargura: "480px" },
    { id: "transportadora", titulo: "Transportadora", semQuebra: true },
    { id: "motorista", titulo: "Motorista", semQuebra: true },
    { id: "periodo", titulo: "Período", semQuebra: true },
    { id: "status", titulo: "Status", semQuebra: true },
    { id: "obs", titulo: "Observação", maxLargura: "480px" },
    { id: "tipo", titulo: "Tipo", semQuebra: true, oculta: true },
    { id: "cidade", titulo: "Cidade de entrega", semQuebra: true, oculta: true },
    { id: "entrega", titulo: "Entrega", maxLargura: "560px", oculta: true },
    { id: "retirada", titulo: "Retirada", maxLargura: "520px", oculta: true },
    { id: "contato", titulo: "Contato", maxLargura: "320px", oculta: true },
    { id: "obsEntrega", titulo: "Obs. de entrega", maxLargura: "420px", oculta: true },
    { id: "referencia", titulo: "Referência", maxLargura: "420px", oculta: true },
    { id: "frete", titulo: "Frete", semQuebra: true, oculta: true },
    { id: "freteConta", titulo: "Frete por conta de", semQuebra: true, oculta: true },
    { id: "card", titulo: "Card", maxLargura: "320px", oculta: true },
    // as NFs e o início da cobrança (agenda-nf-cobranca.js)
    { id: "nf", titulo: "NF", maxLargura: "320px", oculta: true },
    { id: "cobranca", titulo: "Início da cobrança", semQuebra: true, oculta: true },
    { id: "emails", titulo: "E-mails do cliente", maxLargura: "420px", oculta: true },
    { id: "pagamento", titulo: "Pagamento", semQuebra: true, oculta: true },
    { id: "pedido", titulo: "Pedido de compra", semQuebra: true, oculta: true },
    { id: "vendedor", titulo: "Vendedor", semQuebra: true, oculta: true },
    // a ficha de locação (ou ⏳ Aguardando CSC) e o BID (agenda-ficha-locacao.js)
    { id: "ficha", titulo: "Ficha", semQuebra: true },
    { id: "proposta", titulo: "Proposta", semQuebra: true }
];

// as mesmas colunas da expedição (o teste-agenda confere), com outras à mostra:
// tipo, retirada, entrega e frete aparecem; período, a ficha e o resto começam ocultos
const COLUNAS_TRANSPORTADOR = [
    { id: "horario", titulo: "Horário" },
    { id: "tipo", titulo: "Tipo", semQuebra: true },
    { id: "titulo", titulo: "Plataforma / Cliente", maxLargura: "480px" },
    { id: "transportadora", titulo: "Transportadora", semQuebra: true },
    { id: "motorista", titulo: "Motorista", semQuebra: true },
    { id: "status", titulo: "Status", semQuebra: true },
    { id: "periodo", titulo: "Período", semQuebra: true, oculta: true },
    { id: "retirada", titulo: "Retirada", maxLargura: "520px" },
    { id: "entrega", titulo: "Entrega", maxLargura: "560px" },
    { id: "cidade", titulo: "Cidade de entrega", semQuebra: true, oculta: true },
    { id: "obs", titulo: "Observação", maxLargura: "420px" },
    { id: "contato", titulo: "Contato", maxLargura: "320px", oculta: true },
    { id: "obsEntrega", titulo: "Obs. de entrega", maxLargura: "420px", oculta: true },
    { id: "referencia", titulo: "Referência", maxLargura: "420px", oculta: true },
    { id: "frete", titulo: "Frete", semQuebra: true },
    { id: "freteConta", titulo: "Frete por conta de", semQuebra: true, oculta: true },
    { id: "card", titulo: "Card", maxLargura: "320px", oculta: true },
    { id: "nf", titulo: "NF", maxLargura: "320px", oculta: true },
    { id: "cobranca", titulo: "Início da cobrança", semQuebra: true, oculta: true },
    { id: "emails", titulo: "E-mails do cliente", maxLargura: "420px", oculta: true },
    { id: "pagamento", titulo: "Pagamento", semQuebra: true, oculta: true },
    { id: "pedido", titulo: "Pedido de compra", semQuebra: true, oculta: true },
    { id: "vendedor", titulo: "Vendedor", semQuebra: true, oculta: true },
    { id: "ficha", titulo: "Ficha", semQuebra: true, oculta: true },
    { id: "proposta", titulo: "Proposta", semQuebra: true }
];

// botões de cada agendamento (a ordem na linha fica em criarItemAgenda).
// soExpedicao: só aparece no modo expedição.
// ocultoPadrao: começa desligado para todo mundo; quem quiser liga no 🔘 Botões.
// (O excluir começa oculto: o pessoal excluía depois de carregar, em vez de
// marcar como concluído com o ✅.)
// rotulo: o do 🔘 Botões; nome: o que aparece ao lado do ícone na telinha do ☰ (num botão só)
const BOTOES_LINHA = [
    { id: "concluir", rotulo: "✅ Marcar como concluído (só na expedição)", nome: "Marcar como concluído", soExpedicao: true },
    { id: "zap", rotulo: "📋 Copiar agendamento", nome: "Copiar agendamento" },
    { id: "faturamento", rotulo: "🧾 Copiar faturamento", nome: "Copiar faturamento" },
    { id: "card", rotulo: "💳 Copiar pedido de card (frete por nossa conta)", nome: "Copiar pedido de card" },
    { id: "coleta", rotulo: "↩️ Criar coleta (da entrega ou da troca) ou a volta da oficina", nome: "Criar coleta" },
    { id: "transferencia", rotulo: "🏗️ Criar transferência entre obras (da entrega ou da transferência)", nome: "Criar transferência entre obras" },
    { id: "troca", rotulo: "🔁 Criar troca técnica (da máquina que está no cliente)", nome: "Criar troca técnica" },
    // o id continua "renovacao" (era só o da renovação) para valer a escolha já salva
    { id: "renovacao", rotulo: "✉️ Emails (renovação, agendamento da coleta e da troca, confirmação de entrega, de coleta e de troca)", nome: "Emails" },
    { id: "fotos", rotulo: "📷 Fotos da entrega (máquina, canhoto e NF de remessa)", nome: "Fotos da entrega" },
    { id: "duplicar", rotulo: "📆 Duplicar (outro dia)", nome: "Duplicar" },
    { id: "estoque", rotulo: "🔍 Consultar estoque", nome: "Consultar estoque" },
    { id: "editar", rotulo: "✏️ Editar", nome: "Editar" },
    { id: "excluir", rotulo: "🗑️ Excluir", nome: "Excluir", ocultoPadrao: true }
];

// como os botões ficam na linha (🔘 Botões, valendo nos dois modos); o 1º é o de quem nunca escolheu
const JEITOS_BOTOES_LINHA = [
    { id: "empilhados", rotulo: "▦ Empilhados (em duas fileiras)" },
    { id: "fileira", rotulo: "➖ Numa fileira só" },
    { id: "menu", rotulo: "☰ Num botão só (abre uma telinha com os botões)" }
];

const CHAVE_AGENDA_MODO = "agendaModo";

const CHAVE_AGENDA_ORDEM = "agendaOrdem";

const CHAVE_AGENDA_TEMA = "agendaTema";

// ordem das colunas de cada usuário (uma por modo), neste navegador e no perfil (agenda-preferencias.js)
const CHAVE_AGENDA_COLUNAS = "agendaColunas";

// colunas que cada usuário ligou ou desligou (uma lista por modo), neste navegador e no perfil (agenda-preferencias.js)
const CHAVE_AGENDA_COLUNAS_VISIVEIS = "agendaColunasVisiveis";

// botões da linha que cada usuário ocultou e os ocultos por padrão que ele
// ligou (valem nos dois modos), e o jeito deles na linha, neste navegador e no perfil (agenda-preferencias.js):
// { ocultos: [], mostrados: [], jeito: "empilhados" }. Salvo antes é só a lista dos ocultos.
const CHAVE_AGENDA_BOTOES = "agendaBotoes";

// largura das colunas de cada usuário (uma por modo), só neste navegador (depende da tela)
const CHAVE_AGENDA_LARGURAS = "agendaLarguras";

// status desmarcados no filtro por cada usuário (uma lista por modo), neste navegador e no perfil (agenda-preferencias.js):
// { expedicao: [], transportador: [] } (agenda-filtro-status.js)
const CHAVE_AGENDA_STATUS = "agendaStatus";

// tipos desmarcados no filtro por cada usuário (só valem no transportador),
// neste navegador e no perfil (agenda-preferencias.js): ["Coleta", ...] (agenda-filtro-tipos.js)
const CHAVE_AGENDA_TIPOS = "agendaTipos";

// motoristas MARCADOS no filtro por cada usuário (uma lista por modo; null =
// todos), neste navegador e no perfil (agenda-preferencias.js): { expedicao: null, transportador: ["João"] }
// (agenda-filtro-motoristas.js)
const CHAVE_AGENDA_MOTORISTAS = "agendaMotoristas";

// etapas do formulário que cada usuário deixou recolhidas, neste navegador e no perfil (agenda-preferencias.js)
const CHAVE_AGENDA_ETAPAS = "agendaEtapas";

// os campos do formulário que cada usuário escondeu e a ordem deles em cada etapa (o ⚙️ Campos),
// neste navegador e no perfil (agenda-preferencias.js): { ordem: { demanda: ["cliente", ...] }, ocultos: ["card", ...] }
// (agenda-form-campos-usuario.js)
const CHAVE_AGENDA_CAMPOS_FORM = "agendaCamposForm";

// rascunhos do formulário (o que foi digitado e não foi salvo)
const CHAVE_AGENDA_RASCUNHOS = "agendaRascunhos";

// situações que cada usuário desmarcou na 🔍 consulta ao estoque, neste
// navegador: ["previsao", ...] (agenda-estoque-situacoes.js)
const CHAVE_AGENDA_ESTOQUE_OCULTAS = "agendaEstoqueOcultas";

// a coluna que ordena as máquinas na 🔍 consulta ao estoque, neste navegador:
// { coluna: "ano", desc: true } (agenda-estoque-ordem.js)
const CHAVE_AGENDA_ESTOQUE_ORDEM = "agendaEstoqueOrdem";

// (onde fica cada local do 🗺️ Mapa: CHAVE_MAPA_LOCAIS, em js/mapa-locais.js)

// A agenda sempre fica separada por data. Isso é a ordem DENTRO de
// cada data (em todas, o desempate final é o horário).
const ORDENS = [
    { valor: "horario", rotulo: "Ordenar: horário (padrão)" },
    { valor: "motorista", rotulo: "Ordenar: motorista → horário" },
    { valor: "entregas", rotulo: "Ordenar: entregas primeiro", soTransportador: true },
    { valor: "coletas", rotulo: "Ordenar: coletas primeiro", soTransportador: true }
];

// valor especial do filtro: agendamentos sem transportadora
const SEM_TRANSPORTADORA = "__sem__";

let agendamentos = [];

let filtroTransportadora = "";

// "expedicao" ou "transportador"
let modoVisualizacao = "transportador";

// valor de ORDENS
let ordemAgenda = "horario";

// cadastro de motoristas: [{ id, transportadora, nome }]
// (vem da tabela "motoristas" do Supabase)
let motoristasCadastrados = [];

// null = novo agendamento; id = editando
let idEmEdicao = null;

// estado do carregamento (a lista mostra "Carregando..." ou o erro)
let carregandoAgenda = true;

let erroAgenda = "";

// hora (ms) da última carga, pra recarregar ao voltar pra aba
let ultimoCarregamento = 0;

// evita salvar duas vezes com clique duplo
let salvandoAgendamento = false;

// cadastro de transportadoras: [{ id, nome }]
// (vem da tabela "transportadoras" do Supabase)
let transportadorasCadastradas = [];

// o formulário foi mexido desde que abriu (só então vira rascunho)
let formularioAlterado = false;

let timerRascunho = null;

// quem está logado (a ordem das colunas é de cada usuário)
let usuarioAgenda = "";

// ordem das colunas escolhida: { expedicao: [ids], transportador: [ids] }
// (vazio = ordem padrão)
let ordemColunas = { expedicao: [], transportador: [] };

// colunas ligadas/desligadas: { expedicao: { id: true/false }, transportador: {...} }
// (só o que difere do padrão de COLUNAS_*)
let colunasVisiveis = { expedicao: {}, transportador: {} };

// ids de BOTOES_LINHA que não aparecem (escolha do usuário + os ocultos por padrão)
let botoesOcultos = [];

// o id de JEITOS_BOTOES_LINHA que o usuário escolheu
let jeitoBotoesLinha = JEITOS_BOTOES_LINHA[0].id;

// coluna que está sendo arrastada pelo título
let colunaArrastada = null;

// largura das colunas em pixels: { expedicao: { id: px }, transportador: { id: px } }
// (vazio = largura automática). larguraColunasChave diz de quem são os
// valores carregados (só relê quando o usuário muda).
let larguraColunas = { expedicao: {}, transportador: {} };

let larguraColunasChave = "";

// etapas do formulário recolhidas: { demanda: true, local: true, ... }
// etapasChave diz de quem são os valores carregados.
let etapasRecolhidas = {};

let etapasChave = "";

// filtro de datas (estilo Excel): as datas DESMARCADAS ficam aqui
// ("" = agendamentos sem data). Vazio = todas as datas aparecem.
let datasOcultas = new Set();

// filtro de status (igual ao de datas): os status DESMARCADOS do modo atual
// ficam aqui. Vazio = todos os status aparecem. Fica salvo por usuário e por
// modo (carregarStatusFiltro); as datas não ficam salvas.
let statusOcultos = new Set();

// filtro de tipo (igual ao de status, só no transportador): os tipos
// DESMARCADOS ficam aqui. Vazio = todos os tipos aparecem. Fica salvo por
// usuário (carregarTiposFiltro).
let tiposOcultos = new Set();

// filtro de motorista: null = todos aparecem; senão os nomes MARCADOS do modo
// atual ("" = sem motorista). Salvo por usuário e por modo (carregarMotoristasFiltro).
let motoristasMarcados = null;

// valores que o agendamento tinha ao abrir (valores antigos fora do
// padrão continuam podendo ser salvos sem mexer neles)
let valoresOriginais = { horario: "", periodo: "" };
