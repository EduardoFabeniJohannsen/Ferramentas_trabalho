// O cadastro dos tipos de agendamento (TIPOS_INFO, em agendamento-comum.js):
// as listas de cada assunto saem dele com os mesmos tipos de quando eram
// digitadas à mão em cada arquivo. Tipo novo: acrescente-o aqui nas listas em
// que ele entra. No fim, confere que nenhum outro arquivo escreve o tipo à mão.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const raiz = path.resolve(__dirname, "..", "site");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(raiz + "/js/agendamento-comum.js", "utf8"), ctx);
const valor = (nome) => vm.runInContext(nome, ctx);

const ENTREGA = "Entrega", COLETA = "Coleta", OBRAS = "Transferência", UNIDADES = "Transferência entre unidades";
const TECNICA = "Troca técnica", ENTREGA_COLETA = "Entrega/Coleta", CONTRATO = "Troca de contrato", FRUSTRADO = "Frete frustrado";
const MANUTENCAO = "Manutenção terceirizada";

let falhas = 0;
const confere = (nome, ok, detalhe) => {
    if(!ok) falhas++;
    console.log(ok ? "ok   " : "FALHA", nome, ok ? "" : JSON.stringify(detalhe));
};
const mesmos = (lista, esperado) => JSON.stringify([...lista].sort()) === JSON.stringify([...esperado].sort());
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

confere("TIPOS na ordem do formulário", igual(valor("TIPOS"), [ENTREGA, COLETA, OBRAS, UNIDADES, TECNICA, ENTREGA_COLETA, CONTRATO, MANUTENCAO, FRUSTRADO]), valor("TIPOS"));

// [lista, tipos que entram]
const listas = [
    ["TIPOS_COM_RECOLHA", [TECNICA, ENTREGA_COLETA]],
    ["TIPOS_DOIS_LOCAIS_CLIENTE", [OBRAS, CONTRATO]],
    ["TIPOS_EXPEDICAO", [ENTREGA, TECNICA, ENTREGA_COLETA, UNIDADES, MANUTENCAO]],
    ["TIPOS_CARREGAMENTO_MOTORISTA", [ENTREGA, TECNICA, ENTREGA_COLETA, UNIDADES, MANUTENCAO]],
    ["TIPOS_CONTRATO_NOVO", [ENTREGA, ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_DUAS_REFERENCIAS", [ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_GERAM_COLETA", [ENTREGA, OBRAS, TECNICA, ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_CONFIRMAM_ENTREGA", [ENTREGA, TECNICA, ENTREGA_COLETA, CONTRATO]],
    // a troca técnica tem um email só, o da troca (a entrega e a coleta)
    ["TIPOS_CONFIRMAM_COLETA", [COLETA, ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_CONFIRMAM_TROCA", [TECNICA]],
    ["TIPOS_ADM_COLETA", [COLETA]],
    ["TIPOS_NF_REMESSA", [ENTREGA, TECNICA, ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_NF_RETORNO", [COLETA, TECNICA, ENTREGA_COLETA, CONTRATO]],
    ["TIPOS_GERAM_TRANSFERENCIA", [ENTREGA, OBRAS]],
    ["TIPOS_MESMO_CONTRATO", [OBRAS]],
    ["TIPOS_SEM_PROPOSTA", [MANUTENCAO]],
    ["TIPOS_FRETE_NOSSO", [MANUTENCAO]],
    ["TIPOS_RESERVAM_MAQUINA", [ENTREGA, TECNICA, ENTREGA_COLETA, OBRAS, UNIDADES, CONTRATO, MANUTENCAO]],
    ["TIPOS_SAEM_DEMANDA", [ENTREGA, TECNICA, ENTREGA_COLETA]],
    ["TIPOS_VOLTAM_DEMANDA", [COLETA]]
];
listas.forEach(([nome, esperado]) => confere(nome, mesmos(valor(nome), esperado), valor(nome)));

confere("ordem Entregas primeiro (frete frustrado fica de fora: vai antes de todos)",
    igual(valor("ORDEM_TIPOS_ENTREGAS"), [ENTREGA, TECNICA, ENTREGA_COLETA, UNIDADES, COLETA, OBRAS, CONTRATO, MANUTENCAO]), valor("ORDEM_TIPOS_ENTREGAS"));
confere("ordem Coletas primeiro",
    igual(valor("ORDEM_TIPOS_COLETAS"), [COLETA, ENTREGA, TECNICA, ENTREGA_COLETA, UNIDADES, OBRAS, CONTRATO, MANUTENCAO]), valor("ORDEM_TIPOS_COLETAS"));

confere("nome na tela: só a transferência entre obras muda", igual(valor("ROTULOS_TIPO"), { [OBRAS]: "Transferência entre obras" }) &&
    ctx.rotuloTipo(OBRAS) === "Transferência entre obras" && ctx.rotuloTipo(ENTREGA) === ENTREGA, valor("ROTULOS_TIPO"));

const saida = [["plataforma", "saida"]], troca = [["plataforma", "saida"], ["plataforma_recolha", "retorno"]], transf = [["plataforma", "transferencia"]];
confere("o que cada tipo movimenta (Análise de movimentações)", igual(valor("MOVIMENTOS_DO_TIPO"), {
    [ENTREGA]: saida, [COLETA]: [["plataforma", "retorno"]], [OBRAS]: transf, [UNIDADES]: transf,
    [TECNICA]: troca, [ENTREGA_COLETA]: troca, [CONTRATO]: transf, [MANUTENCAO]: [["plataforma", "manutencao"]],
    [FRUSTRADO]: [["plataforma", "frustrado"]]
}), valor("MOVIMENTOS_DO_TIPO"));

confere("pátio na saída: entrega, troca técnica, entrega/coleta e manutenção terceirizada (a ida)", mesmos(valor("TIPOS").filter(t => ctx.ladoDoPatio(t) === "origem"), [ENTREGA, TECNICA, ENTREGA_COLETA, MANUTENCAO]));
confere("pátio na chegada: coleta", mesmos(valor("TIPOS").filter(t => ctx.ladoDoPatio(t) === "destino"), [COLETA]));
confere("sem pátio: transferências, troca de contrato, frete frustrado e tipo que não existe",
    mesmos(valor("TIPOS").filter(t => !ctx.ladoDoPatio(t)), [OBRAS, UNIDADES, CONTRATO, FRUSTRADO]) && ctx.ladoDoPatio("Outro") === "" && ctx.ladoDoPatio(undefined) === "");
confere("título do Zap: só a troca técnica muda (TROCA)",
    igual(valor("TIPOS_INFO").filter(i => i.tituloZap).map(i => [i.tipo, i.tituloZap]), [[TECNICA, "Troca"]]));
confere("todo tipo tem o que movimenta", valor("TIPOS_INFO").every(info => Array.isArray(info.movimentos) && info.movimentos.length));
confere("as ordens não se repetem", new Set(valor("ORDEM_TIPOS_ENTREGAS").map(t => valor("TIPOS_INFO").find(i => i.tipo === t).ordem)).size === valor("ORDEM_TIPOS_ENTREGAS").length);
confere("as constantes batem com o valor salvo", valor("[TIPO_ENTREGA, TIPO_COLETA, TIPO_TRANSFERENCIA_OBRAS, TIPO_TROCA_TECNICA, TIPO_MANUTENCAO_TERCEIRIZADA]").join("|") === [ENTREGA, COLETA, OBRAS, TECNICA, MANUTENCAO].join("|"));

// nos outros arquivos o tipo vem das constantes TIPO_*: nada de "Coleta" escrito
// à mão numa comparação ou num tipo: (o texto de tela, como titulo: "Entrega", pode)
const valoresTipos = valor("TIPOS").map(t => t.replace(/[/]/g, "\\/")).join("|");
const tipoAMao = new RegExp(`(tipo\\s*[!=]==?\\s*|tipos?:\\s*\\[?\\s*)"(${valoresTipos})"`);
const arquivosJs = (pasta) => fs.readdirSync(pasta, { withFileTypes: true }).flatMap(item =>
    item.isDirectory() ? (item.name === "vendor" ? [] : arquivosJs(path.join(pasta, item.name)))
        : item.name.endsWith(".js") ? [path.join(pasta, item.name)] : []);
const aMao = arquivosJs(path.join(raiz, "js"))
    .filter(arquivo => !arquivo.endsWith("agendamento-comum.js"))
    .flatMap(arquivo => fs.readFileSync(arquivo, "utf8").split(/\r?\n/)
        .map((linha, i) => [linha, i + 1])
        .filter(([linha]) => !/^\s*\/\//.test(linha) && tipoAMao.test(linha))
        .map(([, n]) => `${path.relative(raiz, arquivo)}:${n}`));
confere("nenhum tipo escrito à mão fora do cadastro (use TIPO_*)", !aMao.length, aMao);

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
