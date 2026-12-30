// O CNPJ do cliente lido da NF de remessa (nf-cnpj.js), sem navegador: no DANFE inventado
// (dados-nf.js), o do destinatário, e não o de quem emitiu (no alto e na chave de acesso), o da
// transportadora nem o da obra (dados adicionais); a ordem do texto embaralhada, o CPF, o CNPJ sem a
// máscara e o com letras; sem achar o certo (sem o CNPJ, dígito errado, NF entre filiais, sem o
// título), não lê; com tudo na mesma altura, vale a ordem do texto. A chave de acesso (o dígito do
// fim), os CNPJs e CPFs de um texto e o PDF que não abre (o pdf.js de mentira).
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { CNPJS_NF, CPF_NF, CHAVE_NF, itensNf } = require("./dados-nf.js");

const raiz = path.resolve(__dirname, "..", "site", "js");

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, extra !== undefined ? "-> " + JSON.stringify(extra) : "");
};

const avisos = [];
const ctx = { console: { warn: (...partes) => avisos.push(partes.join(" ")), log(){}, error(){} } };
vm.createContext(ctx);
for(const arquivo of ["cpf.js", "cnpj.js", "nf-cnpj.js"]) vm.runInContext(fs.readFileSync(path.join(raiz, arquivo), "utf8"), ctx);

const chamar = (codigo, dados) => { ctx.__dados = dados; return JSON.parse(vm.runInContext(`JSON.stringify(${codigo})`, ctx)); };
const ler = (opcoes) => chamar("cnpjDestinatarioNf(__dados)", JSON.parse(JSON.stringify(itensNf(opcoes))));

// ---------- o do destinatário ----------
confere("o CNPJ do destinatário (não o de quem emitiu, o da transportadora nem o da obra)", ler() === CNPJS_NF.cliente, ler());
confere("com a ordem do texto embaralhada, também (vale a posição na página)", ler({ embaralhada: true }) === CNPJS_NF.cliente, ler({ embaralhada: true }));
confere("o CPF do cliente que não é empresa", ler({ destinatario: CPF_NF }) === CPF_NF, ler({ destinatario: CPF_NF }));
confere("o CNPJ sem a máscara sai com ela", ler({ destinatario: "11222333000181" }) === CNPJS_NF.cliente, ler({ destinatario: "11222333000181" }));
confere("o CNPJ novo, com letras (em minúsculas também)", ler({ destinatario: "12.ABC.345/01DE-35" }) === "12.ABC.345/01DE-35" &&
    ler({ destinatario: "12.abc.345/01de-35" }) === "12.ABC.345/01DE-35", ler({ destinatario: "12.abc.345/01de-35" }));
confere("tudo na mesma altura (a posição não ajuda): o primeiro depois do título, na ordem do texto", ler({ umaLinha: true }) === CNPJS_NF.cliente, ler({ umaLinha: true }));

// ---------- sem achar o certo, não lê (melhor que o CNPJ errado) ----------
const vazios = {
    "sem o CNPJ do destinatário (não pega o da transportadora nem o da obra)": ler({ destinatario: "" }),
    "o dígito do fim errado": ler({ destinatario: "11.222.333/0001-82" }),
    "a NF entre filiais (a mesma raiz de quem emitiu, pela chave)": ler({ destinatario: CNPJS_NF.filial }),
    "sem o título do bloco (a palavra no canhoto não conta)": ler({ semTitulo: true }),
    "sem nada": chamar("cnpjDestinatarioNf(__dados)", [])
};
for(const [caso, lido] of Object.entries(vazios)) confere(`não lê: ${caso}`, lido === "", lido);
confere("sem a chave de acesso, não sabe quem emitiu: a filial passa", ler({ destinatario: CNPJS_NF.filial, semChave: true }) === CNPJS_NF.filial);

// ---------- a chave de acesso e os documentos de um texto ----------
const chave = CHAVE_NF.replace(/\s/g, "");
const chaves = chamar("[chaveAcessoNf(['CHAVE DE ACESSO', __dados[0]]), chaveAcessoNf([__dados[1]]), chaveAcessoNf(['1' + __dados[2]]), chaveAcessoNf(['CHAVE'])]",
    [CHAVE_NF, chave.slice(0, 43) + ((Number(chave[43]) + 1) % 10), chave]);
confere("a chave de acesso: com os espaços, o dígito do fim errado não vale, achada no meio de um número maior",
    JSON.stringify(chaves) === JSON.stringify([chave, "", chave, ""]), chaves);
const documentos = chamar("documentosDoTexto(__dados)", "CNPJ: 11.222.333/0001-81 e 11.222.333/0001-82; CPF 123.456.789-09, 22333444000181 e 122333444000181");
confere("os documentos de um texto: na ordem, sem a máscara; o dígito errado e o pedaço de outro número ficam de fora",
    JSON.stringify(documentos) === JSON.stringify(["11222333000181", "12345678909", "22333444000181"]), documentos);
const contas = chamar("[digitoModulo11('112223330001'), digitoModulo11('1122233300018'), documentoValido('123.456.789-09'), documentoValido('123.456.789-00'), documentoValido('11.222.333/0001-81')]");
confere("a conta de 11 (os dois dígitos de 11.222.333/0001-81) e o CNPJ ou CPF certo", JSON.stringify(contas) === "[8,1,true,false,true]", contas);

// ---------- o PDF (pdf.js de mentira) ----------
(async () => {
    // a página de pé com 595 de altura: o y do PDF cresce para cima, o da tela para baixo
    ctx.__destruidos = 0;
    ctx.__itensPdf = itensNf().map(item => ({ str: item.texto, transform: [7, 0, 0, 7, item.x, 595 - item.y] }));
    vm.runInContext(`abrirPdf = async () => ({
        getPage: async () => ({
            getViewport: () => ({ convertToViewportPoint: (x, y) => [x, 595 - y] }),
            getTextContent: async () => ({ items: [{ str: " ", transform: [1, 0, 0, 1, 0, 0] }, ...__itensPdf] })
        }),
        destroy(){ __destruidos++; }
    });`, ctx);
    const doPdf = await vm.runInContext("lerCnpjDaNf({})", ctx);
    confere("o PDF: lê a 1ª página, com a posição de pé, e fecha o documento", doPdf === CNPJS_NF.cliente && ctx.__destruidos === 1, [doPdf, ctx.__destruidos]);

    vm.runInContext(`abrirPdf = async () => { throw new Error("Invalid PDF structure"); };`, ctx);
    const quebrado = await vm.runInContext("lerCnpjDaNf({})", ctx);
    confere("o PDF que não abre (ou sem internet para o leitor): não lê, só avisa no console", quebrado === "" && avisos.some(aviso => aviso.includes("Invalid PDF structure")), [quebrado, avisos]);

    console.log(falhas ? `${falhas} falha(s)` : "todos ok");
    process.exitCode = falhas ? 1 : 0;
})();
