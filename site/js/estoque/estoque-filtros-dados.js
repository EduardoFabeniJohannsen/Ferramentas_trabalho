// ======================================
// ESTOQUE - FILTROS: AS CONTAS
// ======================================
// Os filtros do estoque (🔎 Filtros, estoque-filtros.js), sem tela: filial (em "Todas as
// filiais"), situação, tipo, modelo, marca, ano de fabricação, cidade da obra e cliente. Em cada
// filtro dá para marcar vários (vale qualquer um deles); entre os filtros, valem todos juntos. As
// opções de cada filtro saem das máquinas do estoque na tela, cada uma com quantas passam nos
// outros filtros. O estoque filtrado tem o mesmo formato do publicado (status, modelos e totais):
// os cards, a busca por modelo e o 📍 Nos clientes usam igual. A ficha do patrimônio não filtra.
//
// Os filtros não ficam guardados: abrir a página mostra o estoque inteiro (filtro esquecido
// esconderia máquina). A cidade sai do endereço da obra (estoque-cidades.js), guardada numa conta
// só por endereço.

// { marca: Set(["JLG"]) }: o que está marcado em cada filtro
const filtrosEstoque = {};

// endereço -> "Itajaí/SC" ("" = não achou)
const cidadesDosEnderecos = new Map();


function cidadeDaMaquina(maquina){

    if(!maquina.en) return "";

    if(!cidadesDosEnderecos.has(maquina.en)){

        const partes = partesEnderecoObra(maquina.en);

        cidadesDosEnderecos.set(maquina.en, partes.cidade ? `${partes.cidade}/${partes.uf}` : "");
    }

    return cidadesDosEnderecos.get(maquina.en);
}


// { chave, rotulo }: texto livre (marca, cliente), o mesmo com ou sem acento e maiúscula;
// vazio = "Sem ..."
function valorDeTexto(texto, semValor){

    const limpo = String(texto || "").replace(/\s+/g, " ").trim();

    return limpo
        ? { chave: semAcento(limpo).toUpperCase(), rotulo: limpo }
        : { chave: "", rotulo: semValor };
}


// "TESOURAS ELÉTRICAS" -> "Tesouras elétricas"
const tituloDoTipo = (titulo) => titulo.charAt(0) + titulo.slice(1).toLowerCase();

const ordemNaLista = (lista) => (a, b) => lista.indexOf(a.chave) - lista.indexOf(b.chave);


// cada filtro: o valor da máquina ({ chave, rotulo }; chave "" = "Sem ...") e a ordem das
// opções (sem ordem: alfabética). registro = { maquina, status, modelo }
const FILTROS_ESTOQUE = [
    {
        chave: "filial", rotulo: "Filial",
        valor: ({ maquina }) => maquina.fi ? { chave: maquina.fi, rotulo: nomeFilial(maquina.fi) } : null,
        ordem: ordemNaLista(Object.keys(FILIAIS))
    },
    {
        chave: "status", rotulo: "Situação",
        valor: ({ status }) => ({ chave: status.chave, rotulo: status.nome }),
        ordem: ordemNaLista(STATUS_ESTOQUE.map(status => status.chave))
    },
    {
        chave: "tipo", rotulo: "Tipo",
        valor: ({ modelo }) => {
            const tipo = TIPOS_ESTOQUE.find(item => item.codigo === tipoDoModelo(modelo));
            return tipo ? { chave: tipo.codigo, rotulo: tituloDoTipo(tipo.titulo) } : { chave: "", rotulo: "Outros" };
        },
        ordem: ordemNaLista([...TIPOS_ESTOQUE.map(tipo => tipo.codigo), ""])
    },
    {
        chave: "modelo", rotulo: "Modelo",
        valor: ({ modelo }) => ({ chave: modelo, rotulo: ROTULO_MODELO[modelo] || modelo }),
        ordem: (a, b) => ordenarModelos(a.chave, b.chave)
    },
    { chave: "marca", rotulo: "Marca", valor: ({ maquina }) => valorDeTexto(maquina.m, "Sem marca") },
    {
        chave: "ano", rotulo: "Ano de fabricação",
        valor: ({ maquina }) => maquina.a ? { chave: maquina.a, rotulo: maquina.a } : { chave: "", rotulo: "Sem ano" },
        // o mais novo primeiro
        ordem: (a, b) => (!a.chave) - (!b.chave) || b.chave.localeCompare(a.chave)
    },
    {
        chave: "cidade", rotulo: "Cidade da obra",
        valor: ({ maquina }) => {
            const cidade = cidadeDaMaquina(maquina);
            return { chave: semAcento(cidade).toUpperCase(), rotulo: cidade || "Sem obra (ou sem cidade)" };
        }
    },
    { chave: "cliente", rotulo: "Cliente", valor: ({ maquina }) => valorDeTexto(maquina.c, "Sem cliente") }
];


// as máquinas do estoque: [{ maquina, status, modelo }]
function maquinasDoEstoque(dados){

    return STATUS_ESTOQUE.flatMap(status =>
        Object.entries(dados?.status?.[status.chave] || {}).flatMap(([modelo, lista]) =>
            lista.map(maquina => ({ maquina, status, modelo }))
        )
    );
}


const filtroMarcado = (chave) => (filtrosEstoque[chave]?.size || 0) > 0;

const temFiltroEstoque = () => FILTROS_ESTOQUE.some(filtro => filtroMarcado(filtro.chave));

// quantos valores marcados, somando os filtros (o número do botão 🔎 Filtros)
const quantosFiltrosMarcados = () => FILTROS_ESTOQUE.reduce((soma, filtro) => soma + (filtrosEstoque[filtro.chave]?.size || 0), 0);


function limparFiltroEstoque(chave){

    if(chave) delete filtrosEstoque[chave];

    else Object.keys(filtrosEstoque).forEach(filtro => delete filtrosEstoque[filtro]);
}


function marcarFiltroEstoque(chave, valor, marcado){

    if(!filtrosEstoque[chave]) filtrosEstoque[chave] = new Set();

    if(marcado) filtrosEstoque[chave].add(valor);

    else filtrosEstoque[chave].delete(valor);

    if(!filtrosEstoque[chave].size) delete filtrosEstoque[chave];
}


// passa nos filtros marcados (menos o "exceto": as contas das opções dele)
function passaNosFiltros(registro, exceto){

    return FILTROS_ESTOQUE.every(filtro => {

        if(filtro.chave === exceto || !filtroMarcado(filtro.chave)) return true;

        const valor = filtro.valor(registro);

        return !!valor && filtrosEstoque[filtro.chave].has(valor.chave);
    });
}


// tira o que está marcado e não existe neste estoque (trocou de filial, publicou outro)
function ajustarFiltrosAoEstoque(registros){

    FILTROS_ESTOQUE.forEach(filtro => {

        if(!filtroMarcado(filtro.chave)) return;

        const existem = new Set(registros.map(registro => filtro.valor(registro)?.chave).filter(chave => chave !== undefined));

        [...filtrosEstoque[filtro.chave]].forEach(valor => {

            if(!existem.has(valor)) marcarFiltroEstoque(filtro.chave, valor, false);
        });
    });
}


// o estoque só com as máquinas que passam nos filtros (o mesmo formato do publicado)
function aplicarFiltrosEstoque(dados){

    if(!dados || !temFiltroEstoque()) return dados;

    const filtrado = { ...dados, status: {}, totais: {} };

    STATUS_ESTOQUE.forEach(status => {

        filtrado.status[status.chave] = {};

        filtrado.totais[status.chave] = 0;
    });

    maquinasDoEstoque(dados).filter(registro => passaNosFiltros(registro)).forEach(({ maquina, status, modelo }) => {

        if(!filtrado.status[status.chave][modelo]) filtrado.status[status.chave][modelo] = [];

        filtrado.status[status.chave][modelo].push(maquina);

        filtrado.totais[status.chave]++;
    });

    return filtrado;
}


// as opções de um filtro: [{ chave, rotulo, quantas, marcada }]. quantas = as que passam nos
// outros filtros; sem nenhuma, a opção só aparece se está marcada
function opcoesDoFiltro(filtro, registros){

    const opcoes = new Map();

    registros.forEach(registro => {

        const valor = filtro.valor(registro);

        if(!valor) return;

        if(!opcoes.has(valor.chave)) opcoes.set(valor.chave, { ...valor, quantas: 0 });

        if(passaNosFiltros(registro, filtro.chave)) opcoes.get(valor.chave).quantas++;
    });

    const marcadas = filtrosEstoque[filtro.chave] || new Set();

    const alfabetica = (a, b) => (!a.chave) - (!b.chave) || a.rotulo.localeCompare(b.rotulo, "pt-BR", { numeric: true });

    return [...opcoes.values()]
        .filter(opcao => opcao.quantas || marcadas.has(opcao.chave))
        .map(opcao => ({ ...opcao, marcada: marcadas.has(opcao.chave) }))
        .sort(filtro.ordem || alfabetica);
}
