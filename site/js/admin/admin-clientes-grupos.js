// ======================================
// ADMIN - NOMES DOS CLIENTES: OS GRUPOS
// ======================================
// Só contas, sem tela, para a seção 🏷️ Nomes dos clientes (admin-clientes.js): conta os nomes de cliente da agenda (o Cliente e o cliente dos outros contratos da coleta; quantos agendamentos e o último dia) e junta em grupos os que parecem o mesmo cliente. 🟢 Mesmo nome: muda só LTDA, ME, S/A, acento, pontuação, espaço ou maiúscula (chaveEmpresa, agendamento-comum.js). 🟡 Parecido: abreviação (CONSTR. e CONSTRUTORA), erro de digitação (1 letra até 8 letras, 2 nos maiores; número diferente não é erro: OBRA 1 e OBRA 2 ficam separados) ou um nome que começa com o outro inteiro, de 2 palavras ou mais (GAMA ENGENHARIA e GAMA ENGENHARIA MONTAGENS; quando o curto começa mais de um, não junta: CONDOMINIO RESIDENCIAL não junta o ALFA e o BETA). O nome sugerido é o mais usado. Também o grupo juntado à mão (dois nomes que a conta não achou).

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
    ED: "EDIFICIO", EDIF: "EDIFICIO", RES: "RESIDENCIAL", RESID: "RESIDENCIAL"
};

// não contam na comparação ("COMERCIO E INDUSTRIA" = "COMERCIO INDUSTRIA")
const LIGACOES_CLIENTE = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);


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


// a forma de comparar: as abreviações por extenso, sem as ligações e com as
// letras soltas juntas (N S C -> NSC). { palavras, junto (sem espaço) }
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

    return { palavras, junto: palavras.join("") };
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


// nomes ([{ nome, quantos, ultimo }]) -> grupos com mais de um jeito de
// escrever: [{ id, nomes (o mais usado primeiro), sugerido, mesmoNome }]
function gruposNomesClientes(nomes){

    const porChave = new Map();

    nomes.forEach(info => {

        const chave = chaveEmpresa(info.nome);

        if(chave) porChave.set(chave, [...(porChave.get(chave) || []), info]);
    });

    const chaves = [...porChave.keys()];

    const formas = new Map(chaves.map(chave => [chave, formaDoCliente(chave)]));

    const pai = new Map(chaves.map(chave => [chave, chave]));

    const raiz = (chave) => pai.get(chave) === chave ? chave : raiz(pai.get(chave));

    const juntar = (a, b) => pai.set(raiz(a), raiz(b));

    // só compara os que começam igual (a 1ª palavra ou as 3 primeiras letras)
    const baldes = new Map();

    chaves.forEach(chave => {

        const forma = formas.get(chave);

        new Set([`p:${forma.palavras[0] || ""}`, `l:${forma.junto.slice(0, 3)}`]).forEach(balde => {

            baldes.set(balde, [...(baldes.get(balde) || []), chave]);
        });
    });

    baldes.forEach(doBalde => {

        doBalde.forEach((a, i) => doBalde.slice(i + 1).forEach(b => {

            if(escritaParecida(formas.get(a), formas.get(b))) juntar(a, b);
        }));
    });

    // começa com o outro: só quando o curto começa um cliente só (os longos já
    // juntos por escrita contam como um)
    chaves.forEach(curto => {

        const comecados = (baldes.get(`p:${formas.get(curto).palavras[0] || ""}`) || [])
            .filter(longo => comecaCom(formas.get(longo), formas.get(curto)));

        if(comecados.length && new Set(comecados.map(raiz)).size === 1) juntar(curto, comecados[0]);
    });

    const grupos = new Map();

    chaves.forEach(chave => grupos.set(raiz(chave), [...(grupos.get(raiz(chave)) || []), ...porChave.get(chave)]));

    return [...grupos.values()]
        .filter(lista => lista.length > 1)
        .map(lista => montarGrupoClientes(lista));
}


// o grupo: o mais usado primeiro (empate: o mais recente)
function montarGrupoClientes(lista, manual = false){

    const nomes = [...lista].sort((a, b) => b.quantos - a.quantos || b.ultimo.localeCompare(a.ultimo) || a.nome.localeCompare(b.nome));

    const semEspaco = new Set(nomes.map(info => chaveEmpresa(info.nome).replace(/ /g, "")));

    return {
        id: nomes.map(info => info.nome).sort().join("\n"),
        nomes,
        sugerido: nomeLimpoCliente(nomes[0].nome),
        mesmoNome: semEspaco.size === 1,
        manual
    };
}


// ✋ juntar à mão: os dois nomes e os que só mudam LTDA, acento ou espaço
// deles (null = algum não está na agenda)
function grupoManualClientes(nomes, nomeA, nomeB){

    const chaves = [nomeA, nomeB].map(nome => chaveEmpresa(nome));

    if(chaves.some(chave => !chave || !nomes.some(info => chaveEmpresa(info.nome) === chave))) return null;

    const lista = nomes.filter(info => chaves.includes(chaveEmpresa(info.nome)));

    return lista.length > 1 ? montarGrupoClientes(lista, true) : null;
}


// os nomes que mudam: os marcados que não estão escritos como o correto
function nomesQueMudam(grupo, marcados, correto){

    return grupo.nomes.filter(info => marcados.includes(info.nome) && info.nome !== correto);
}
