// ======================================
// ADMIN - NOMES DOS CLIENTES: OS GRUPOS
// ======================================
// Só contas, sem tela, para a seção 🏷️ Nomes dos clientes (admin-clientes.js): conta os nomes de cliente da agenda (o Cliente e o cliente dos outros contratos da coleta; quantos agendamentos e o último dia) e junta em grupos os que podem ser o mesmo cliente. 🟢 Mesmo nome: muda só LTDA, ME, S/A, acento, pontuação, espaço ou maiúscula (chaveEmpresa, agendamento-comum.js). 🟡 Parecido: abreviação (WEG EQUIP. e WEG EQUIPAMENTOS), o código do cliente na frente (1888 - WEG DRIVES e WEG DRIVES), erro de digitação (1 letra até 8 letras, 2 nos maiores; número diferente não é erro: OBRA 1 e OBRA 2) ou um nome que começa com o outro inteiro, de 2 palavras ou mais (GAMA ENGENHARIA e GAMA ENGENHARIA MONTAGENS). 🔵 Mesma marca: a mesma 1ª palavra (WEG TINTAS, WEG JARAGUA e WEG EQUIPAMENTOS), menos as que não dizem o cliente (CONSTRUTORA, CONDOMINIO, OBRA, nome de pessoa comum...); cada nome guarda a sua família (os parecidos entre si), e só vem marcado para mudar quem é da família do nome correto. O nome sugerido é o mais usado. Também o grupo juntado à mão (dois nomes que a conta não achou).

// as abreviações comuns nos nomes de empresa (sem acento, em maiúsculas)
const ABREVIACOES_CLIENTE = {
    CONST: "CONSTRUTORA", CONSTR: "CONSTRUTORA", CONSTRUT: "CONSTRUTORA",
    CONSTRS: "CONSTRUCOES", CONSTRUC: "CONSTRUCOES",
    ENG: "ENGENHARIA", ENGENH: "ENGENHARIA",
    IND: "INDUSTRIA", INDL: "INDUSTRIAL",
    COM: "COMERCIO", COML: "COMERCIAL",
    EMP: "EMPREENDIMENTOS", EMPREEND: "EMPREENDIMENTOS", EMPREENDS: "EMPREENDIMENTOS",
    INC: "INCORPORADORA", INCORP: "INCORPORADORA",
    SERV: "SERVICOS", SERVS: "SERVICOS",
    TRANSP: "TRANSPORTES", INST: "INSTALACOES",
    ADM: "ADMINISTRACAO", ADMIN: "ADMINISTRACAO",
    ASSOC: "ASSOCIACAO", COND: "CONDOMINIO", CIA: "COMPANHIA",
    PART: "PARTICIPACOES", PARTIC: "PARTICIPACOES",
    MAT: "MATERIAIS", METALURG: "METALURGICA", ELET: "ELETRICA",
    ED: "EDIFICIO", EDIF: "EDIFICIO", RES: "RESIDENCIAL", RESID: "RESIDENCIAL",
    EQUIP: "EQUIPAMENTOS", EQUIPS: "EQUIPAMENTOS", AUTOM: "AUTOMACAO",
    MAQ: "MAQUINAS", MAQS: "MAQUINAS", DISTRIB: "DISTRIBUIDORA",
    IMP: "IMPORTACAO", EXP: "EXPORTACAO", LOG: "LOGISTICA",
    MONT: "MONTAGENS", PROJ: "PROJETOS", SOLUC: "SOLUCOES"
};

// não contam na comparação ("COMERCIO E INDUSTRIA" = "COMERCIO INDUSTRIA")
const LIGACOES_CLIENTE = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);

// a 1ª palavra que não diz qual é o cliente (o tipo de empresa ou de lugar, um
// nome de pessoa comum): não serve de marca
const PALAVRAS_GENERICAS_CLIENTE = new Set([
    "CONSTRUTORA", "CONSTRUCOES", "CONSTRUCAO", "ENGENHARIA", "INCORPORADORA", "EMPREENDIMENTOS",
    "CONDOMINIO", "EDIFICIO", "RESIDENCIAL", "COMERCIAL", "COMERCIO", "INDUSTRIA", "INDUSTRIAS",
    "INDUSTRIAL", "SERVICOS", "TRANSPORTES", "TRANSPORTADORA", "LOGISTICA", "LOCADORA", "LOCACOES",
    "ADMINISTRACAO", "ASSOCIACAO", "COMPANHIA", "GRUPO", "OBRA", "OBRAS", "HOSPITAL", "CLINICA",
    "SUPERMERCADO", "SUPERMERCADOS", "MERCADO", "SHOPPING", "PREFEITURA", "MUNICIPIO", "IGREJA",
    "ESCOLA", "COLEGIO", "INSTITUTO", "FUNDACAO", "CENTRO", "CLUBE", "HOTEL", "POSTO", "FAZENDA",
    "CONSORCIO", "COOPERATIVA", "BANCO", "CASA", "LOJA", "LOJAS", "MATERIAIS", "METALURGICA",
    "ELETRICA", "MADEIREIRA", "IMOBILIARIA", "ESTALEIRO", "PORTO", "TERMINAL", "PARQUE", "GALPAO",
    "AUTO", "AGRO", "NOVA", "NOVO", "SAO", "SANTA", "SANTO", "BRASIL",
    "JOAO", "JOSE", "MARIA", "ANA", "ANTONIO", "CARLOS", "PAULO", "PEDRO", "LUIZ", "LUIS",
    "MARCOS", "FRANCISCO", "MARCELO", "RICARDO", "ANDRE", "JORGE", "ROBERTO", "DANIEL", "RAFAEL"
]);


// os outros contratos da coleta (jsonb: [{ cliente, proposta, periodo }])
function contratosDaLinhaCliente(valor){

    let lista = valor;

    if(typeof valor === "string"){

        try{ lista = JSON.parse(valor || "[]"); }catch(erro){ lista = []; }
    }

    return Array.isArray(lista) ? lista.filter(contrato => contrato && typeof contrato === "object") : [];
}


// linhas da agenda ({ id, cliente, outros_contratos, data }) -> um por nome
// escrito, do jeito que está no banco: [{ nome, quantos, ultimo }]
function contarNomesClientes(linhas){

    const nomes = new Map();

    const contar = (nome, linha) => {

        if(typeof nome !== "string" || !nome.trim()) return;

        const info = nomes.get(nome) || { nome, ids: new Set(), ultimo: "" };

        info.ids.add(linha.id);

        if(linha.data && linha.data > info.ultimo) info.ultimo = linha.data;

        nomes.set(nome, info);
    };

    linhas.forEach(linha => {

        contar(linha.cliente, linha);

        contratosDaLinhaCliente(linha.outros_contratos).forEach(contrato => contar(contrato.cliente, linha));
    });

    return [...nomes.values()].map(info => ({ nome: info.nome, quantos: info.ids.size, ultimo: info.ultimo }));
}


// o nome como deve ficar: sem espaço sobrando
function nomeLimpoCliente(nome){

    return String(nome || "").trim().replace(/\s+/g, " ");
}


// a forma de comparar: as abreviações por extenso, sem as ligações, com as
// letras soltas juntas (N S C -> NSC) e sem o código do cliente na frente
// (1888 WEG -> WEG). { palavras, junto (sem espaço) }
function formaDoCliente(chave){

    const palavras = [];

    let sigla = "";

    const fecharSigla = () => {

        if(sigla) palavras.push(sigla);

        sigla = "";
    };

    chave.split(" ").filter(Boolean).forEach(palavra => {

        if(palavra.length === 1 && !LIGACOES_CLIENTE.has(palavra)){

            sigla += palavra;

            return;
        }

        fecharSigla();

        if(!LIGACOES_CLIENTE.has(palavra)) palavras.push(ABREVIACOES_CLIENTE[palavra] || palavra);
    });

    fecharSigla();

    if(palavras.length > 1 && /^\d{3,}$/.test(palavras[0])) palavras.shift();

    return { palavras, junto: palavras.join("") };
}


// a marca: a 1ª palavra, com 3 letras ou mais e que diga o cliente ("" = sem)
function marcaDoCliente(forma){

    const palavra = forma.palavras[0] || "";

    return palavra.length >= 3 && !/^\d+$/.test(palavra) && !PALAVRAS_GENERICAS_CLIENTE.has(palavra) ? palavra : "";
}


// quantas letras mudam de um para o outro (para no limite + 1)
function distanciaNomes(a, b, limite){

    let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);

    for(let i = 1; i <= a.length; i++){

        const atual = [i];

        let menor = i;

        for(let j = 1; j <= b.length; j++){

            atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));

            menor = Math.min(menor, atual[j]);
        }

        if(menor > limite) return limite + 1;

        anterior = atual;
    }

    return anterior[b.length];
}


// a mesma escrita (abreviação, sigla, ligação, espaço) ou erro de digitação
function escritaParecida(a, b){

    if(a.junto === b.junto) return true;

    const maior = Math.max(a.junto.length, b.junto.length);

    if(maior < 5 || Math.abs(a.junto.length - b.junto.length) > 2) return false;

    // número diferente não é erro de digitação (OBRA 1 e OBRA 2)
    if(a.junto.replace(/\D/g, "") !== b.junto.replace(/\D/g, "")) return false;

    const limite = maior <= 8 ? 1 : 2;

    return distanciaNomes(a.junto, b.junto, limite) <= limite;
}


// o curto (2 palavras ou mais) é o começo do longo, palavra por palavra
function comecaCom(longo, curto){

    return curto.palavras.length >= 2 &&
        longo.palavras.length > curto.palavras.length &&
        curto.palavras.every((palavra, indice) => longo.palavras[indice] === palavra);
}


// junta conjuntos: raiz(a) === raiz(b) quando estão juntos
function uniaoClientes(chaves){

    const pai = new Map(chaves.map(chave => [chave, chave]));

    const raiz = (chave) => {

        while(pai.get(chave) !== chave) chave = pai.get(chave);

        return chave;
    };

    const juntar = (a, b) => {

        const [ra, rb] = [raiz(a), raiz(b)];

        if(ra !== rb) pai.set(ra, rb);
    };

    return { raiz, juntar };
}


// as famílias: os nomes parecidos entre si (🟢 e 🟡). Só compara os que
// começam igual (a 1ª palavra ou as 3 primeiras letras)
function familiasClientes(chaves, formas){

    const familia = uniaoClientes(chaves);

    const baldes = new Map();

    chaves.forEach(chave => {

        const forma = formas.get(chave);

        new Set([`p:${forma.palavras[0] || ""}`, `l:${forma.junto.slice(0, 3)}`]).forEach(balde => {

            baldes.set(balde, [...(baldes.get(balde) || []), chave]);
        });
    });

    baldes.forEach(doBalde => {

        doBalde.forEach((a, i) => doBalde.slice(i + 1).forEach(b => {

            if(escritaParecida(formas.get(a), formas.get(b))) familia.juntar(a, b);
        }));
    });

    // começa com o outro: só quando o curto começa um cliente só (os longos já
    // juntos por escrita contam como um)
    chaves.forEach(curto => {

        const comecados = (baldes.get(`p:${formas.get(curto).palavras[0] || ""}`) || [])
            .filter(longo => comecaCom(formas.get(longo), formas.get(curto)));

        if(comecados.length && new Set(comecados.map(familia.raiz)).size === 1) familia.juntar(curto, comecados[0]);
    });

    return familia;
}


// nomes ([{ nome, quantos, ultimo }]) -> grupos com mais de um jeito de
// escrever: [{ id, nomes (o mais usado primeiro, cada um com a família),
// sugerido, mesmoNome, marca }]
function gruposNomesClientes(nomes){

    const porChave = new Map();

    nomes.forEach(info => {

        const chave = chaveEmpresa(info.nome);

        if(chave) porChave.set(chave, [...(porChave.get(chave) || []), info]);
    });

    const chaves = [...porChave.keys()];

    const formas = new Map(chaves.map(chave => [chave, formaDoCliente(chave)]));

    const familia = familiasClientes(chaves, formas);

    // o grupo: as famílias da mesma marca juntas
    const grupo = uniaoClientes(chaves);

    const porMarca = new Map();

    chaves.forEach(chave => {

        grupo.juntar(chave, familia.raiz(chave));

        const marca = marcaDoCliente(formas.get(chave));

        if(!marca) return;

        if(porMarca.has(marca)) grupo.juntar(chave, porMarca.get(marca));

        else porMarca.set(marca, chave);
    });

    const grupos = new Map();

    chaves.forEach(chave => {

        const daChave = porChave.get(chave).map(info => ({ ...info, familia: familia.raiz(chave) }));

        grupos.set(grupo.raiz(chave), [...(grupos.get(grupo.raiz(chave)) || []), ...daChave]);
    });

    return [...grupos.values()]
        .filter(lista => lista.length > 1)
        .map(lista => montarGrupoClientes(lista));
}


// o grupo: o mais usado primeiro (empate: o mais recente). Com mais de uma
// família, a marca (a 1ª palavra) diz o que eles têm em comum
function montarGrupoClientes(lista, manual = false){

    const nomes = [...lista].sort((a, b) => b.quantos - a.quantos || b.ultimo.localeCompare(a.ultimo) || a.nome.localeCompare(b.nome));

    const semEspaco = new Set(nomes.map(info => chaveEmpresa(info.nome).replace(/ /g, "")));

    const familias = new Set(nomes.map(info => info.familia));

    const marcas = [...new Set(nomes.map(info => marcaDoCliente(formaDoCliente(chaveEmpresa(info.nome)))))].filter(Boolean);

    return {
        id: nomes.map(info => info.nome).sort().join("\n"),
        nomes,
        sugerido: nomeLimpoCliente(nomes[0].nome),
        mesmoNome: semEspaco.size === 1,
        marca: !manual && familias.size > 1 ? marcas.join(" / ") : "",
        manual
    };
}


// ✋ juntar à mão: os dois nomes e os que só mudam LTDA, acento ou espaço
// deles, todos da mesma família (null = algum não está na agenda)
function grupoManualClientes(nomes, nomeA, nomeB){

    const chaves = [nomeA, nomeB].map(nome => chaveEmpresa(nome));

    if(chaves.some(chave => !chave || !nomes.some(info => chaveEmpresa(info.nome) === chave))) return null;

    const lista = nomes
        .filter(info => chaves.includes(chaveEmpresa(info.nome)))
        .map(info => ({ ...info, familia: "manual" }));

    return lista.length > 1 ? montarGrupoClientes(lista, true) : null;
}


// os nomes que mudam: os marcados que não estão escritos como o correto
function nomesQueMudam(grupo, marcados, correto){

    return grupo.nomes.filter(info => marcados.includes(info.nome) && info.nome !== correto);
}
