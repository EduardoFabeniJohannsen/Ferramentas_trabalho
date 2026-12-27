// ======================================
// ADMIN - CONFIGURAÇÃO
// ======================================
// Páginas (ACESSOS_ADMIN, chave = nome do arquivo sem .html; "fretes" libera os dados de frete;
// "transportadoras" é só ver; as de terceiro, motorista e viagens, com a coluna de quem é o login),
// os grupos (colaborador W Rental e terceiro), filiais e estado da tela de usuários e acessos. Toda página menos o
// Admin tem a caixinha aqui (o Admin vem do papel no login, app_metadata.role) e está no
// PAGINAS_DESTINO do auth-guard.js, senão quem só tem ela sai do sistema: o teste-paginas confere
// as duas listas.

// ======================================
// ACESSOS QUE O ADMIN PODE LIBERAR
// ======================================
// chave = nome do arquivo da página sem .html, em minúsculas
// (mesma regra de recursoDaPagina em auth-guard.js).
// "fretes" não é página: libera os dados das tabelas de frete.
// Página nova no menu? Some uma linha aqui (e no PAGINAS_DESTINO do
// auth-guard.js); o teste-paginas confere. Só o Admin fica de fora: quem é
// admin vem do papel no login (app_metadata.role), não desta lista.

const ACESSOS_ADMIN = [

    { chave: "index", rotulo: "Início" },

    { chave: "propostas", rotulo: "Propostas" },

    // a fila do 📤 Mandar para gerar (gerar-propostas.html): ver e marcar como
    // gerada, pelas policies com tem_acesso('gerar-propostas'). Mandar é de quem
    // tem Propostas
    { chave: "gerar-propostas", rotulo: "Gerar no Zoho" },

    { chave: "agenda", rotulo: "Agenda" },

    { chave: "estoque", rotulo: "Estoque" },

    { chave: "tabelas", rotulo: "Tabelas" },

    { chave: "weg", rotulo: "WEG" },

    // só ver: cadastrar, editar e excluir continua só com o admin
    { chave: "transportadoras", rotulo: "Transportadoras (ver)" },

    { chave: "leads", rotulo: "Leads" },

    // ver as Propostas Zap copiadas de todo mundo (propostas-copiadas.html);
    // os dados vêm pela policy com tem_acesso('propostas-copiadas')
    { chave: "propostas-copiadas", rotulo: "Propostas Zap" },

    // as análises leem os agendamentos (só ler): no banco, pela policy
    // "agendamentos: leitura" (a parte das análises), com tem_acesso de cada uma
    { chave: "analise-fretes", rotulo: "Análise de fretes" },

    { chave: "analise-movimentacoes", rotulo: "Análise de movimentações" },

    { chave: "fretes", rotulo: "Dados de frete" },

    // as páginas de terceiro (RECURSOS_TERCEIRO, auth-guard.js: as únicas que um login
    // do grupo terceiro tem). Cada uma tem ao lado a coluna de quem é o login (coluna)

    // login de motorista (motorista.html): só as entregas do motorista escolhido
    // na coluna Motorista (perfis.motorista_id), pela função entregas_motorista
    { chave: "motorista", rotulo: "Minhas entregas (motorista)", coluna: "motorista" },

    // login da transportadora (viagens.html): as viagens da transportadora escolhida
    // na coluna Transportadora (perfis.transportadora_id), pela função
    // viagens_transportadora, com o frete e as fotos
    { chave: "viagens", rotulo: "Viagens (transportadora)", coluna: "transportadora" }
];

// o grupo de cada login (perfis.grupo): o terceiro só tem as páginas de terceiro
const GRUPOS_ADMIN = [
    { chave: "colaborador", rotulo: "🏢 Colaborador W Rental" },
    { chave: "terceiro", rotulo: "🤝 Terceiro" }
];

// filiais do estoque: as unidades da W Rental e as filiais só do estoque (unidades-wrental.js, as
// mesmas do estoque)
const FILIAIS_ADMIN =
    FILIAIS_WRENTAL.map(unidade => ({ chave: unidade.filial, rotulo: unidade.cidade }));

const TABELA_PERFIS = "perfis";

// [{ id, email, acessos, filiais, ativo, motorista_id, grupo, transportadora_id }]
let perfisAdmin = [];

// motoristas cadastrados (página Transportadoras): [{ id, transportadora, nome }]
// para a coluna Motorista (admin-motoristas.js)
let motoristasAdmin = [];

// transportadoras cadastradas: [{ id, nome }] para a coluna Transportadora
// (admin-transportadora.js)
let transportadorasAdmin = [];

// o banco ainda não tem a coluna (o SQL dela não rodou): a tela desliga o que
// depende dela. perfis.motorista_id: SQL do login de motorista; perfis.grupo e
// perfis.transportadora_id: SQL dos terceiros
let semColunaMotoristaAdmin = false;

let semColunaGrupoAdmin = false;

let semColunaTransportadoraAdmin = false;
