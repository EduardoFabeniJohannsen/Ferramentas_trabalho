// O folder das plataformas de mentira, para os testes da ficha do patrimônio e do 📄 Atualizar
// folder (estoque.html): as páginas do folder com os casos do folder de verdade (nome do modelo no
// meio do grupo, linha fora dos grupos, máquina sem nome, número escrito diferente, espaço no meio
// do nome), o PDF de verdade gerado aqui, para o pdf.js da página ler, e a leitura pelo próprio
// site sem navegador (lerNoSite: os scripts do folder rodados no vm do Node). Não abre o navegador:
// é usado pelo teste rápido da leitura (teste-estoque-folder-leitura) e pelo da página
// (teste-estoque-folder). Uso:
//
//   const { paginasFolder, lerNoSite } = require("./dados-folder.js");
//   const { ler } = lerNoSite();
//   const lido = ler(paginasFolder(false)); // { maquinas, avisos }
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const raiz = path.resolve(__dirname, "..", "site");

// centro de cada coluna (página deitada, 842 de largura)
const X = {
    modelo: 60, altura: 120, comprimento: 180, largura: 240, alturaRetraida: 300, carga: 360,
    pessoas: 410, alcance: 460, peso: 520, modeloFabrica: 610, fabricante: 720
};

// pedaço de texto centrado em x (largura aproximada da Helvetica); h = tamanho da letra
const pedaco = (s, centro, y, h = 6) => {
    const w = s.length * h * 0.5;
    return { s, x: centro - w / 2, y, w, h };
};

// cabeçalho em duas linhas, como no folder
const CABECALHO = {
    modelo: ["Modelo", "W Rental"], altura: ["Altura de", "trabalho"], comprimento: ["Comprimento", "(m)"],
    largura: ["Largura", "(m)"], alturaRetraida: ["Altura", "retraída"], carga: ["Carga", "(kg)"],
    pessoas: ["Pessoas", ""], alcance: ["Alcance", "horizontal"], peso: ["Peso do", "equipamento"],
    modeloFabrica: ["Modelo do", "fabricante"], fabricante: ["Fabricante", ""]
};

const MEDIDAS = ["altura", "comprimento", "largura", "alturaRetraida", "carga", "pessoas", "alcance", "peso"];

// m = os valores na ordem de MEDIDAS ("" = célula vazia)
const linha = (modeloFabrica, fabricante, m) =>
    ({ modeloFabrica, fabricante, ...Object.fromEntries(MEDIDAS.map((campo, i) => [campo, m[i] || ""])) });

// grupos = [[nome do modelo W Rental (null = linha sem nome), [linhas]]]. O nome fica no meio
// das linhas do grupo (ou na 1ª, com alinhar "topo"). sem = colunas que a tabela não tem
function tabela(topo, grupos, { sem = [], alinhar = "centro" } = {}){
    const itens = [];
    Object.entries(CABECALHO).filter(([campo]) => !sem.includes(campo)).forEach(([campo, [cima, baixo]]) => {
        itens.push(pedaco(cima, X[campo], topo));
        if(baixo) itens.push(pedaco(baixo, X[campo], topo - 8));
    });
    let y = topo - 20;
    grupos.forEach(([nome, linhas]) => {
        const ys = linhas.map(() => (y -= 12) + 12);
        linhas.forEach((dados, i) => Object.entries(dados).forEach(([campo, texto]) => {
            if(texto) itens.push(pedaco(texto, X[campo], ys[i]));
        }));
        if(nome) itens.push(pedaco(nome, X.modelo, alinhar === "topo" ? ys[0] : (ys[0] + ys[ys.length - 1]) / 2, 7));
    });
    return itens;
}

const TESOURAS = (novo) => [
    ["WTE8O", [
        linha("GS1930", "GENIE", ["7,79", "1,83", "0,76", "2,13", "227", "2", "", novo ? "1.250" : "1.226"]),
        linha("1930ES", "JLG", ["7,72", "1,83", "0,76", "2,15", "230", "2", "", "1.270"]),
        linha("", "LGMG", ["7,80", "1,85", "0,81", "2,20", "230", "2", "", "1.350"])
    ]],
    ["WTE10", [
        linha("COMPACT 10", "HAULOT TE", ["10,00", "2,46", "0,81", "2,39", "450", "3", "", "2.500"]),
        linha("GS2646", "GENIE", ["9.92", "2,44", "1,17", "2,26", "454", "3", "", "2.267"])
    ]],
    // o folder esqueceu de juntar esta célula com a de um modelo
    [null, [linha("", "LGMG", ["12,00", "2,48", "1,17", "2,40", "320", "2", "", "2.700"])]],
    ["W TE12R", [linha("COMPACT 12RTE", "HAULOTTE", ["12,00", "3,80", "2,30", "2,60", "450", "4", "", "4.900"])]]
];

// capa, tesouras, articuladas (duas tabelas) e quick up (com nota no pé). O novo: o peso da
// GS1930 mudou, o WAE16R saiu e o WQ9 entrou
function paginasFolder(novo){
    const capa = [pedaco("FOLDER DE PLATAFORMAS", 420, 400, 24), pedaco("Plataformas elevatórias para locação", 420, 360, 12)];
    const tesouras = [pedaco("TESOURAS", 30, 470, 14), ...tabela(540, TESOURAS(novo), { sem: ["alcance"] })];
    const articuladas = [
        ...tabela(540, [["WAE12", [
            linha("Z34/22N", "GENIE", ["12,52", "4,01", "1,52", "2,00", "227", "2", "6,71", "4.990"]),
            linha("E300A JP", "JLG", ["11,00", "3,94", "1,50", "2,00", "200", "2", "6,50", "7,300"])
        ]]]),
        ...(novo ? [] : [
            pedaco("ARTICULADAS COM JIB", 60, 460, 10),
            ...tabela(430, [["W AE16R", [linha("A16JE", "LGMG", ["16,00", "5,50", "1,80", "2,10", "230", "2", "8,00", "6.600"])]]])
        ])
    ];
    const quickUp = [
        ...tabela(540, [
            ["WQ8", [linha("QUICK UP 8", "HAULOTTE", ["8,00", "1,40", "0,74", "1,98", "136", "", "", "450"])]],
            ...(novo ? [["WQ9", [
                linha("QUICK UP 9", "HAULOTTE", ["9,00", "1,45", "0,74", "2,00", "136", "", "", "480"]),
                linha("QS-9", "GENIE", ["9,10", "1,40", "0,76", "1,99", "130", "", "", "470"])
            ]]] : [])
        ], { sem: ["pessoas", "alcance"] }),
        pedaco("* Medidas do fabricante. Podem mudar sem aviso.", 200, 80, 5)
    ];
    return [capa, tesouras, articuladas, quickUp];
}

// PDF de verdade (Helvetica, um texto por pedaço) para o pdf.js do navegador ler
function gerarPdf(paginas){
    const escapar = (texto) => texto.replace(/[\\()]/g, (letra) => "\\" + letra);
    const corpos = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        `<< /Type /Pages /Kids [${paginas.map((_, i) => `${4 + 2 * i} 0 R`).join(" ")}] /Count ${paginas.length} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    ];
    paginas.forEach((itens, i) => {
        const conteudo = itens
            .map(item => `BT /F1 ${item.h} Tf 1 0 0 1 ${item.x.toFixed(2)} ${item.y.toFixed(2)} Tm (${escapar(item.s)}) Tj ET`)
            .join("\n");
        corpos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + 2 * i} 0 R >>`);
        corpos.push(`<< /Length ${Buffer.byteLength(conteudo, "latin1")} >>\nstream\n${conteudo}\nendstream`);
    });
    let pdf = "%PDF-1.4\n";
    const posicoes = corpos.map((corpo, i) => {
        const posicao = Buffer.byteLength(pdf, "latin1");
        pdf += `${i + 1} 0 obj\n${corpo}\nendobj\n`;
        return posicao;
    });
    const xref = Buffer.byteLength(pdf, "latin1");
    pdf += `xref\n0 ${corpos.length + 1}\n0000000000 65535 f \n` + posicoes.map(p => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
    pdf += `trailer\n<< /Size ${corpos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf, "latin1");
}

// a leitura do folder pelo site, sem navegador: ler(paginas) é o que o lerFolder do site lê nas
// páginas; chamar("metrosFolder", "7,79") chama uma função do site com um texto; resumo(maquina) é
// uma linha com o modelo e as medidas
function lerNoSite(){
    const ctx = { document: { querySelectorAll: () => [] } };
    vm.createContext(ctx);
    for(const arquivo of ["helpers.js", "folder-plataformas.js", "estoque/estoque-folder-leitura.js"]){
        vm.runInContext(fs.readFileSync(path.join(raiz, "js", arquivo), "utf8"), ctx);
    }
    const ler = (paginas) => { ctx.__paginas = paginas; return JSON.parse(vm.runInContext("JSON.stringify(lerFolder(__paginas))", ctx)); };
    const chamar = (funcao, texto) => JSON.parse(vm.runInContext(`JSON.stringify(${funcao}(${JSON.stringify(texto)}))`, ctx));
    const resumo = (maquina) => [maquina.modelo, maquina.fabricante, maquina.modeloFabrica, ...MEDIDAS.map(campo => maquina[campo])].join("|");
    return { ler, chamar, resumo };
}


module.exports = { pedaco, linha, tabela, TESOURAS, paginasFolder, gerarPdf, lerNoSite };
