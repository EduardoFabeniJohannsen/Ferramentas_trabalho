// ======================================
// ESTOQUE - LEITURA DAS TABELAS DO FOLDER
// ======================================
// Só contas, sem tela: dos pedaços de texto de cada página do PDF do folder (com a posição de cada
// um) monta as máquinas das tabelas: modelo W Rental, fabricante e modelo dele, altura de trabalho,
// comprimento, largura, altura retraída, carga, pessoas, alcance horizontal e peso. As colunas saem
// do cabeçalho de cada tabela; o modelo W Rental é uma célula mesclada, com o nome no meio do grupo
// de linhas. Também os avisos: número escrito diferente, linha sem o nome do modelo do fabricante,
// linha fora dos grupos.
//
// Cada pedaço de texto: { s: texto, x, y (de baixo para cima, como no PDF), w: largura, h: altura
// da letra }. As linhas de um grupo são as que deixam o nome do modelo no centro delas (ou no topo,
// se o folder mudar o alinhamento: fica o que encaixar melhor). Linha que não cabe em grupo nenhum
// (o folder esqueceu de juntar a célula) fica com o grupo de cima e entra nos avisos. No empate,
// fica a divisão com a altura de trabalho mais perto do número do modelo (WTE14: 14 m).

// palavra do cabeçalho -> campo da coluna (a 1ª que achar)
const COLUNAS_FOLDER = [
    ["rental", "modelo"],
    ["trabalho", "altura"],
    ["comprimento", "comprimento"],
    ["largura", "largura"],
    ["retraida", "alturaRetraida"],
    ["carga", "carga"],
    ["pessoas", "pessoas"],
    ["horizontal", "alcance"],
    ["equipamento", "peso"]
];

// medidas em metros e em kg (as outras colunas são texto)
const METROS_FOLDER = ["altura", "comprimento", "largura", "alturaRetraida", "alcance"];

const QUILOS_FOLDER = ["carga", "peso"];

// sem elas a tabela não serve
const COLUNAS_OBRIGATORIAS_FOLDER = ["modelo", "altura", "peso", "modeloFabrica", "fabricante"];

const NOMES_COLUNAS_FOLDER = {
    modelo: "modelo W Rental", altura: "altura de trabalho", comprimento: "comprimento", largura: "largura",
    alturaRetraida: "altura retraída", carga: "carga", pessoas: "pessoas", alcance: "alcance horizontal",
    peso: "peso", modeloFabrica: "modelo do fabricante", fabricante: "fabricante"
};

// WTE6M, WAE16R, WTLD41, WQ8 (o folder às vezes separa as letras: "W TE6M")
const CODIGO_FOLDER = /^W[A-Z]{1,4}\d{1,2}[A-Z]?$/;


const centroFolder = (item) => item.x + item.w / 2;

const textoFolder = (texto) => semAcento(String(texto || "")).toLowerCase().trim();

// nomes de fabricante e de modelo para comparar: só letras e números ("Z-45/25J" = "Z45/25J")
const chaveNomeFolder = (texto) => semAcento(String(texto || "")).toUpperCase().replace(/[^A-Z0-9]/g, "");


const limparFolder = (texto) => String(texto || "").replace(/\s/g, "");

// célula vazia ou só com traço (não se aplica: tesoura não tem alcance)
const vazioFolder = (limpo) => !limpo || /^[-–—]+$/.test(limpo);


// "7,79" -> 7.79. Ponto no lugar da vírgula ("17.70") também vale, com aviso
function metrosFolder(texto){

    const limpo = limparFolder(texto);

    if(vazioFolder(limpo)) return { valor: null };

    if(!/^\d{1,2}([.,]\d{1,2})?$/.test(limpo)) return { valor: null, erro: true };

    return { valor: Number(limpo.replace(",", ".")), diferente: limpo.includes(".") };
}


// "1.226" -> 1226. Vírgula no lugar do ponto ("7,300") também vale, com aviso
function quilosFolder(texto){

    const limpo = limparFolder(texto);

    if(vazioFolder(limpo)) return { valor: null };

    if(!/^(\d{1,3}[.,]\d{3}|\d{1,5})$/.test(limpo)) return { valor: null, erro: true };

    return { valor: Number(limpo.replace(/[.,]/g, "")), diferente: limpo.includes(",") };
}


function pessoasFolder(texto){

    const limpo = limparFolder(texto);

    if(vazioFolder(limpo)) return { valor: null };

    return /^\d{1,2}$/.test(limpo) ? { valor: Number(limpo) } : { valor: null, erro: true };
}


const palavrasFolder = (texto) => textoFolder(texto).split(/[^a-z0-9]+/).filter(Boolean);


// as colunas de uma tabela pelo cabeçalho (palavras perto do "Comprimento"): { colunas: [{ campo,
// x }], topo e fundo (y) das palavras do cabeçalho }
function colunasDoFolder(itens, ancora){

    const perto = itens.filter(item => Math.abs(item.y - ancora.y) <= 15);

    const colunas = [];

    const usados = [ancora];

    COLUNAS_FOLDER.forEach(([palavra, campo]) => {

        const achou = perto.find(item => palavrasFolder(item.s).some(outra => outra.startsWith(palavra)));

        if(!achou) return;

        colunas.push({ campo, x: centroFolder(achou) });

        usados.push(achou);
    });

    // "Modelo / Fabricante" e "Fabricante": o da esquerda é o modelo do fabricante
    const fabricantes =
        perto.filter(item => palavrasFolder(item.s).includes("fabricante")).sort((a, b) => a.x - b.x);

    if(fabricantes.length >= 2){

        colunas.push({ campo: "modeloFabrica", x: centroFolder(fabricantes[0]) });

        colunas.push({ campo: "fabricante", x: centroFolder(fabricantes[fabricantes.length - 1]) });

        usados.push(...fabricantes);
    }

    return {
        colunas,
        topo: Math.max(...usados.map(item => item.y)),
        fundo: Math.min(...usados.map(item => item.y))
    };
}


function colunaMaisPerto(colunas, item){

    const centro = centroFolder(item);

    return colunas.reduce((melhor, coluna) =>
        Math.abs(coluna.x - centro) < Math.abs(melhor.x - centro) ? coluna : melhor
    ).campo;
}


// pedaços da tabela (entre o cabeçalho e o fim) -> linhas de máquina e nomes dos modelos W Rental
function linhasDoFolder(itens, colunas){

    const rotulos = [];

    const porAltura = [];

    itens.forEach(item => {

        const campo = colunaMaisPerto(colunas, item);

        const codigo = item.s.replace(/\s/g, "").toUpperCase();

        if(campo === "modelo"){

            if(CODIGO_FOLDER.test(codigo)) rotulos.push({ codigo, y: item.y });

            return;
        }

        let linha = porAltura.find(outra => Math.abs(outra.y - item.y) < 1.5);

        if(!linha){

            linha = { y: item.y, pedacos: {} };

            porAltura.push(linha);
        }

        (linha.pedacos[campo] = linha.pedacos[campo] || []).push(item);
    });

    // linha de máquina tem número na altura de trabalho e no peso
    const linhas = porAltura
        .filter(linha => linha.pedacos.altura && linha.pedacos.peso)
        .map(linha => {

            const texto = {};

            Object.entries(linha.pedacos).forEach(([campo, pedacos]) => {

                texto[campo] = pedacos.sort((a, b) => a.x - b.x).map(item => item.s.trim()).join(" ").trim();
            });

            return { y: linha.y, texto };
        })
        .sort((a, b) => b.y - a.y);

    return { linhas, rotulos: rotulos.sort((a, b) => b.y - a.y) };
}


// onde o nome fica nas linhas do grupo (y das linhas de cima para baixo)
const ALINHAMENTOS_FOLDER = {
    centro: (ys) => (ys[0] + ys[ys.length - 1]) / 2,
    topo: (ys) => ys[0]
};


// desempate entre divisões de custo (quase) igual: a altura de trabalho perto do número do modelo
// W Rental (WTE14: 14 m). Com o nome no meio do grupo, dá para empurrar os grupos uma linha e
// levar a linha fora dos grupos para outro lugar sem mudar o custo. Por metro de diferença, uma
// fração da distância entre as linhas: pequena, só desempata
const DESEMPATE_FOLDER = 0.01;


// grupo de cada linha: a divisão das linhas (na ordem) que deixa cada nome no lugar certo. Linha
// que sobra no fim de um grupo custa 0,4 linha (vai para o grupo e para os avisos). ys e alturas
// das linhas de cima para baixo; passo = distância entre as linhas. Devolve, por linha,
// { grupo, sobrou } e o custo
function dividirGrupos(ys, alturas, rotulos, alinhar, passo){

    const n = ys.length;

    const K = rotulos.length;

    const sobra = passo * 0.4;

    // custo[k][i] = menor custo cobrindo as i primeiras linhas com os k primeiros nomes
    const custo = Array.from({ length: K + 1 }, () => new Array(n + 1).fill(Infinity));

    const volta = Array.from({ length: K + 1 }, () => new Array(n + 1).fill(null));

    custo[0][0] = 0;

    for(let k = 0; k < K; k++){

        const metros = Number((rotulos[k].codigo.match(/\d+/) || [])[0]);

        // o desempate de cada linha neste grupo
        const longe = alturas.map(altura =>
            altura == null || !metros ? 0 : DESEMPATE_FOLDER * passo * Math.abs(altura - metros)
        );

        // as de antes do 1º grupo também são sobras (dele)
        let antes = 0;

        for(let inicio = 0; inicio < n; inicio++){

            const base = k === 0 ? antes : custo[k][inicio];

            if(k === 0) antes += sobra + longe[inicio];

            if(base === Infinity) continue;

            let nucleo = 0;

            for(let fimNucleo = inicio; fimNucleo < n; fimNucleo++){

                nucleo += longe[fimNucleo];

                let total = base + nucleo + Math.abs(alinhar(ys.slice(inicio, fimNucleo + 1)) - rotulos[k].y);

                for(let fim = fimNucleo; fim < n; fim++){

                    if(fim > fimNucleo) total += sobra + longe[fim];

                    if(total < custo[k + 1][fim + 1]){

                        custo[k + 1][fim + 1] = total;

                        volta[k + 1][fim + 1] = { inicio, fimNucleo };
                    }
                }
            }
        }
    }

    const grupos = new Array(n);

    let fim = n;

    for(let k = K; k > 0; k--){

        const passo = volta[k][fim];

        if(!passo) return { grupos: null, total: Infinity };

        const comeco = k === 1 ? 0 : passo.inicio;

        for(let i = comeco; i < fim; i++){

            grupos[i] = { grupo: k - 1, sobrou: i < passo.inicio || i > passo.fimNucleo };
        }

        fim = passo.inicio;
    }

    return { grupos, total: custo[K][n] };
}


// as máquinas de uma tabela, com o modelo W Rental de cada linha
function maquinasDaTabela(linhas, rotulos, avisos, pagina){

    if(!linhas.length) return [];

    const ys = linhas.map(linha => linha.y);

    const passos = ys.slice(1).map((y, i) => ys[i] - y).sort((a, b) => a - b);

    const passo = passos.length ? passos[Math.floor(passos.length / 2)] : 10;

    const alturas = linhas.map(linha => metrosFolder(linha.texto.altura).valor);

    const melhor = rotulos.length
        ? Object.values(ALINHAMENTOS_FOLDER)
            .map(alinhar => dividirGrupos(ys, alturas, rotulos, alinhar, passo))
            .sort((a, b) => a.total - b.total)[0]
        : {};

    // sem nome de modelo, ou mais nomes que linhas
    if(!melhor.grupos){

        avisos.tabelas.push(`Página ${pagina}: ${linhas.length} linha(s) sem o modelo W Rental (ficaram de fora)`);

        return [];
    }

    return linhas.map((linha, i) => {

        const maquina = { modelo: rotulos[melhor.grupos[i].grupo].codigo };

        maquina.fabricante = chaveNomeFolder(linha.texto.fabricante);

        maquina.modeloFabrica = (linha.texto.modeloFabrica || "").replace(/\s+/g, " ");

        lerMedidasFolder(maquina, linha.texto, avisos);

        if(melhor.grupos[i].sobrou){

            avisos.sobras.push(maquina);
        }

        if(!maquina.modeloFabrica) avisos.semNome.push(maquina);

        return maquina;
    });
}


function lerMedidasFolder(maquina, texto, avisos){

    [...METROS_FOLDER, ...QUILOS_FOLDER, "pessoas"].forEach(campo => {

        const bruto = texto[campo] || "";

        const ler = campo === "pessoas" ? pessoasFolder : METROS_FOLDER.includes(campo) ? metrosFolder : quilosFolder;

        const lido = ler(bruto);

        maquina[campo] = lido.valor;

        if(lido.erro) avisos.ilegiveis.push({ maquina, campo, bruto });

        if(lido.diferente) avisos.diferentes.push({ maquina, campo, bruto });
    });
}


// paginas = [[pedaços de texto]] -> { maquinas, avisos: [textos] }
function lerFolder(paginas){

    const avisos = { sobras: [], semNome: [], diferentes: [], ilegiveis: [], tabelas: [] };

    const maquinas = [];

    paginas.forEach((itensPagina, indice) => {

        const itens = itensPagina.filter(item => String(item.s || "").trim());

        const ancoras = itens
            .filter(item => palavrasFolder(item.s)[0] === "comprimento")
            .sort((a, b) => b.y - a.y);

        ancoras.forEach((ancora, n) => {

            const { colunas, fundo } = colunasDoFolder(itens, ancora);

            const faltam = COLUNAS_OBRIGATORIAS_FOLDER.filter(campo => !colunas.some(coluna => coluna.campo === campo));

            if(faltam.length){

                const nomes = faltam.map(campo => NOMES_COLUNAS_FOLDER[campo]).join(", ");

                avisos.tabelas.push(`Página ${indice + 1}: tabela sem a coluna ${nomes} (ficou de fora)`);

                return;
            }

            const proxima = ancoras[n + 1];

            const limite = proxima ? colunasDoFolder(itens, proxima).topo : -Infinity;

            const daTabela = itens.filter(item => item.y < fundo - 2 && item.y > limite + 2);

            const { linhas, rotulos } = linhasDoFolder(daTabela, colunas);

            maquinas.push(...maquinasDaTabela(linhas, rotulos, avisos, indice + 1));
        });
    });

    return { maquinas, avisos: textosAvisosFolder(avisos) };
}


const nomeMaquinaFolder = (maquina) =>
    [maquina.modelo, maquina.fabricante, maquina.modeloFabrica].filter(Boolean).join(" ");


function textosAvisosFolder(avisos){

    const textos = [...avisos.tabelas];

    if(avisos.sobras.length){

        textos.push(
            `Linha(s) fora dos grupos de modelo no folder (ficaram no modelo de cima, confira): ${avisos.sobras.map(nomeMaquinaFolder).join(", ")}`
        );
    }

    if(avisos.semNome.length){

        textos.push(
            `${avisos.semNome.length} máquina(s) sem o nome do modelo do fabricante no folder (a ficha acha pela marca): ${avisos.semNome.map(nomeMaquinaFolder).join(", ")}`
        );
    }

    if(avisos.diferentes.length){

        textos.push(
            "Número(s) escrito(s) diferente no folder (o site entendeu como medida normal): " +
            avisos.diferentes.map(({ maquina, campo, bruto }) => `${nomeMaquinaFolder(maquina)}: ${NOMES_COLUNAS_FOLDER[campo]} "${bruto}"`).join(", ")
        );
    }

    if(avisos.ilegiveis.length){

        textos.push(
            "Número(s) que o site não entendeu (ficaram em branco): " +
            avisos.ilegiveis.map(({ maquina, campo, bruto }) => `${nomeMaquinaFolder(maquina)}: ${NOMES_COLUNAS_FOLDER[campo]} "${bruto}"`).join(", ")
        );
    }

    return textos;
}
