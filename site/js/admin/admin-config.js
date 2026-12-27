// ======================================
// ADMIN - CONFIGURAÇÃO
// ======================================
// As caixinhas de acesso (ACESSOS_ADMIN: as páginas do cadastro, PAGINAS_INFO em paginas.js, mais
// "fretes", que libera os dados de frete; as de terceiro no fim, com a coluna de quem é o login), os
// grupos (colaborador W Rental e terceiro), filiais e estado da tela de usuários e acessos.

// ======================================
// ACESSOS QUE O ADMIN PODE LIBERAR
// ======================================
// chave = o acesso da página (`acesso` no cadastro, paginas.js: o nome do arquivo sem .html, em
// minúsculas). Saem do cadastro das páginas: página nova entra lá, não aqui. Só o Admin fica de
// fora (soAdmin): quem é admin vem do papel no login (app_metadata.role), não desta lista.
// "fretes" não é página: libera os dados das tabelas de frete.

function acessoDaPagina(pagina){

    return { chave: pagina.acesso, rotulo: pagina.nome, coluna: pagina.coluna };
}

const ACESSOS_ADMIN = [

    ...PAGINAS_INFO
        .filter(pagina => !pagina.soAdmin && !pagina.terceiro)
        .map(acessoDaPagina),

    { chave: "fretes", rotulo: "Dados de frete" },

    // as páginas de terceiro (as únicas que um login do grupo terceiro tem), cada uma com a
    // coluna de quem é o login ao lado
    ...PAGINAS_INFO
        .filter(pagina => pagina.terceiro)
        .map(acessoDaPagina)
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
