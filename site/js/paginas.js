// ======================================
// PÁGINAS DO SITE
// ======================================
// O cadastro das páginas, numa lista só (PAGINAS_INFO, na ordem do menu): o link do menu (menu.js),
// a caixinha de acesso e o nome nas listas da página Admin (admin-config.js e admin-online.js), para
// onde vai quem abriu uma página sem acesso e quais são as de terceiro (auth-guard.js), e as páginas
// que os testes abrem. O acesso de cada página é o nome do arquivo sem .html, em minúsculas
// (recursoDaPagina). Página nova: uma linha aqui. Carregar antes do auth-guard.js.
//
// Marcas de cada página (o acesso, `acesso`, entra sozinho: o nome do arquivo sem .html):
//   menu: o texto do link no menu
//   nome: a caixinha da página Admin e o nome nas listas do Admin (quem está online, histórico de
//     uso, tempos e erros; nelas, sem o " (ver)")
//   destino: a vez dela na lista de para onde mandar quem abriu uma página sem acesso (vai para a
//     primeira que tiver; o login manda para as Propostas). Toda página que o Admin libera tem a
//     sua, senão quem só tem ela sai do sistema (o teste-paginas confere)
//   pendentes: o link do menu mostra quantas propostas faltam gerar
//   soAdmin: só o admin, sem caixinha (quem é admin vem do papel no login, app_metadata.role)
//   terceiro: página de terceiro, as únicas que um login do grupo terceiro abre (o banco também
//     confere, em tem_acesso), com a coluna de quem é o login ao lado da caixinha (coluna)

const PAGINAS_INFO = [

    { arquivo: "index.html", menu: "🏠 Página inicial", nome: "Início", destino: 2 },

    { arquivo: "propostas.html", menu: "📄 Propostas", nome: "Propostas", destino: 1 },

    // a fila do 📤 Mandar para gerar: ver e marcar como gerada, pelas policies com
    // tem_acesso('gerar-propostas'). Mandar é de quem tem Propostas
    { arquivo: "gerar-propostas.html", menu: "📝 Gerar no Zoho", nome: "Gerar no Zoho", destino: 10, pendentes: true },

    { arquivo: "agenda.html", menu: "📅 Agenda", nome: "Agenda", destino: 3 },

    { arquivo: "estoque.html", menu: "📦 Estoque", nome: "Estoque", destino: 4 },

    { arquivo: "tabelas.html", menu: "🛠️ Tabelas", nome: "Tabelas", destino: 5 },

    { arquivo: "WEG.html", menu: "🏢 WEG", nome: "WEG", destino: 6 },

    // só ver: cadastrar, editar e excluir continua só com o admin
    { arquivo: "transportadoras.html", menu: "🚚 Transportadoras", nome: "Transportadoras (ver)", destino: 8 },

    { arquivo: "leads.html", menu: "🎯 Leads", nome: "Leads", destino: 7 },

    // as Propostas Zap copiadas de todo mundo, pela policy com tem_acesso('propostas-copiadas')
    { arquivo: "propostas-copiadas.html", menu: "📊 Propostas Zap", nome: "Propostas Zap", destino: 9 },

    // as análises leem os agendamentos (só ler): no banco, pela policy "agendamentos: leitura"
    // (a parte das análises), com o tem_acesso de cada uma
    { arquivo: "analise-fretes.html", menu: "📈 Análise de fretes", nome: "Análise de fretes", destino: 11 },

    { arquivo: "analise-movimentacoes.html", menu: "🔄 Análise de movimentações", nome: "Análise de movimentações", destino: 12 },

    // o login da transportadora: as viagens da escolhida na coluna Transportadora
    // (perfis.transportadora_id), pela função viagens_transportadora, com o frete e as fotos
    { arquivo: "viagens.html", menu: "🛣️ Viagens", nome: "Viagens (transportadora)", destino: 13, terceiro: true, coluna: "transportadora" },

    // o login de motorista: só as entregas do escolhido na coluna Motorista
    // (perfis.motorista_id), pela função entregas_motorista
    { arquivo: "motorista.html", menu: "🚛 Minhas entregas", nome: "Minhas entregas (motorista)", destino: 14, terceiro: true, coluna: "motorista" },

    { arquivo: "admin.html", menu: "👤 Admin", nome: "Admin", soAdmin: true }
]
    // o acesso de cada uma, calculado já ao carregar: quem usa o cadastro não depende do
    // recursoDaPagina na hora (o auth-guard falso dos testes troca ele por um que não olha o arquivo)
    .map(pagina => ({ ...pagina, acesso: recursoDaPagina(pagina.arquivo) }));


// WEG.html -> "weg", propostas.html -> "propostas"
function recursoDaPagina(arquivo){

    return String(arquivo || "")
        .replace(/\.html$/i, "")
        .toLowerCase();
}


// as páginas de terceiro (acessos): Viagens (transportadora) e Minhas entregas (motorista)
const RECURSOS_TERCEIRO =
    PAGINAS_INFO
        .filter(pagina => pagina.terceiro)
        .map(pagina => pagina.acesso);

// para onde mandar quem abriu uma página sem acesso: a primeira que ele tiver
const PAGINAS_DESTINO =
    PAGINAS_INFO
        .filter(pagina => pagina.destino)
        .sort((a, b) => a.destino - b.destino)
        .map(pagina => pagina.arquivo);
