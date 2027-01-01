// O cadastro das decisões do site (site/js/configuracoes.js), sem navegador: cada decisão bem
// cadastrada (área, nome, porquê, unidade e valor; a que o admin muda, com o mínimo e o máximo), o
// valor por extenso de cada unidade ("10
// minutos", "5 MB", "7%"), o nome desconhecido que para na hora, o valor congelado, quem usa lendo
// pelo próprio nome (e só nome que existe), a decisão que ninguém usa, os textos das páginas que
// dizem o valor (data-configuracao) e a guarda: número solto no topo de um arquivo do site que não
// está no cadastro nem na lista das técnicas daqui.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const raiz = path.resolve(__dirname, "..", "site");

// Números soltos no topo de um arquivo que não são decisão (não vão para o cadastro). Constante
// nova assim entra aqui, no grupo do motivo dela; a que alguém pode querer mudar vai para o
// configuracoes.js.
const TECNICAS = {

    // mecânica: esperas curtas, juntar avisos seguidos, novas tentativas, de quanto em quanto
    // confere, o tamanho de cada pedaço de uma leitura, a cópia guardada no navegador
    mecanica: [
        "ATRASO_MINHAS_MS", "ATRASO_NOTIFICACOES_MS", "ATRASO_RECARGA_GERAR_MS", "ATRASO_RECARGA_VIVA_MS", "ATRASO_SALVAR_OBS_MS",
        "BUSCAS_MAPA_JUNTAS", "DIAS_FOTOS_ANTES_AGENDA", "ESPERA_CIDADE_DISPOSITIVO_MS",
        "ESPERA_RESPOSTA_DISPOSITIVO_MS", "ESPERA_SESSAO_MS", "ESPERA_SESSAO_SEM_REDE_MS",
        "ESPERA_SUBIR_PREFERENCIAS_MS", "ESPERA_TIRAR_AVISOS_MS", "IDS_POR_LEITURA_AGENDA", "LOTE_DESFAZER_CLIENTES", "MAX_LOCAIS_MAPA",
        "PASSO_CONFERIR_DISPOSITIVO_MS", "PASSO_USO_MS", "RELOGIO_TEMPOS_MS", "RETENTAR_ATUALIZACAO_MS",
        "RETENTAR_RECARGA_GERAR_MS", "RETENTAR_RECARGA_VIVA_MS", "STATUS_TENTAR_DE_NOVO",
        "TENTATIVAS_BUSCA_MAPA", "VERSAO_LOCAIS_MAPA"
    ],

    // desenho: tamanhos na tela, colunas, quantos aparecem antes do "e mais" ou do "Mostrar todos"
    desenho: [
        "ABAS_NA_PREVIA", "ALTURA_DESENHO_LADO_PX", "ALTURA_GRAFICO_ARMAZENAMENTO", "ALTURA_GRAFICO_MOVIMENTOS",
        "ALTURA_GRAFICO_VIAGENS", "ALTURA_MAXIMA_ASSINATURA", "BOTOES_NUMA_FILEIRA", "CLIENTES_VISIVEIS_MOVIMENTOS",
        "COLUNAS_APARELHOS", "COLUNAS_PRECO_MODELO", "COLUNAS_TEMPOS_USO", "COLUNAS_USO_USUARIOS", "DISTANCIA_ROTULOS_CURVA",
        "DISTANCIA_ROTULOS_FIM", "ESPACO_CARIMBO", "ESPACO_DATA_ARMAZENAMENTO", "ESPACO_DATA_GRAFICO", "ESPACO_DATA_MOVIMENTOS",
        "ESPACO_ROTULO_CURVA", "ESPACO_ROTULO_FIM_ARMAZENAMENTO", "FILEIRAS_BOTOES_LINHA", "FOLGA_DESENHO_LADO", "LARGURA_MAXIMA_BARRA",
        "LARGURA_MAXIMA_MOVIMENTOS", "LARGURA_MINIMA_COLUNA", "LARGURA_MINIMA_GRAFICO_ARMAZENAMENTO",
        "LARGURA_MINIMA_ROTULO_CURVA", "LARGURA_MINIMA_ROTULO_FIM", "LARGURA_PADRAO_COLUNA", "LIMITE_BOTOES_USO_TELA", "LIMITE_CARDS_LEADS",
        "LIMITE_LINHAS_TELA", "LIMITE_LISTA_CADASTRO", "LIMITE_LISTA_FOLDER", "LIMITE_QUEM_CARREGA",
        "LIMITE_VISITAS_USO_TELA", "MARGEM_CANHOTO", "OBRAS_CIDADES_ABERTAS", "OPCOES_COM_PESQUISA",
        "OPCOES_PARA_PESQUISA", "PASSO_PROPOSTAS_ADMIN", "TAMANHO_ROTULO_USO", "TRANSPORTADORAS_NA_DICA"
    ],

    // contas e formatos: unidades, folgas de arredondamento, desempates, o formato de um arquivo, códigos
    contas: [
        "BYTES_EXIF", "DESEMPATE_FOLDER", "FILIAL_JOINVILLE_DEMANDA", "FILIAL_PADRAO_DEMANDA", "FOLGA_CARGA", "FOLGA_LINHA_OC",
        "LINHA_CABECALHO_EXCEL", "MAX_PALAVRAS_MUNICIPIO", "PARTE_CORTE_NF", "PARTE_LINHA_NF", "PROPORCAO_PAGINA_NF",
        "TOM_CORTE_NF", "TOM_LINHA_NF", "UM_DIA_MS"
    ]
};

// as unidades que o textoValorConfiguracao conhece (o resto vira o nome do que se conta, e um nome
// errado passaria sem ninguém ver)
const UNIDADES = [
    "ms", "minutos", "dias", "meses", "bytes", "%", "fração", "px", "m",
    "linhas", "agendamentos", "registros", "locais", "botões", "erros", "propostas", "paradas", "períodos"
];

let falhas = 0;
const confere = (nome, ok, extra) => {
    if(!ok) falhas++;
    // a lista vazia (nada errado) não aparece
    const mostrar = extra !== undefined && !(Array.isArray(extra) && !extra.length);
    console.log(ok ? "ok   " : "FALHA", nome, mostrar ? "-> " + JSON.stringify(extra) : "");
};

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(raiz, "js", "configuracoes.js"), "utf8"), ctx);
const rodar = (codigo) => vm.runInContext(codigo, ctx);

const ITENS = JSON.parse(rodar("JSON.stringify(CONFIGURACOES_INFO)"));
const NOMES = new Set(ITENS.map(item => item.constante));
const textoDe = (constante) => rodar(`textoConfiguracao(${JSON.stringify(constante)})`);

// ---------- o cadastro ----------

const areas = JSON.parse(rodar("JSON.stringify(AREAS_CONFIGURACOES.map(a => ({ area: a.area, quantos: a.itens.length })))"));
confere("cada área tem nome e pelo menos uma decisão, sem repetir a área",
    areas.every(a => a.area && a.quantos > 0) && new Set(areas.map(a => a.area)).size === areas.length);

confere("as constantes não se repetem", NOMES.size === ITENS.length);

const malFeitas = ITENS.filter(item =>
    !/^[A-Z][A-Z0-9_]*$/.test(item.constante) ||
    !item.nome || /\.$/.test(item.nome) ||
    !/\.$/.test(item.explica || "") ||
    !UNIDADES.includes(item.unidade) ||
    !(Array.isArray(item.valor) ? item.valor.length && item.valor.every(v => Number.isFinite(v) && v > 0) : Number.isFinite(item.valor) && item.valor > 0) ||
    ("banco" in item && (!item.banco || /\.$/.test(item.banco)))
).map(item => item.constante);
confere("cada decisão: constante em maiúsculas, nome, porquê (com ponto final), unidade conhecida, valor positivo e, a do banco, onde ela fica", malFeitas.length === 0, malFeitas);

confere("as frações ficam entre 0 e 1 e os % entre 0 e 100",
    ITENS.every(item => item.unidade === "fração" ? item.valor < 1 : item.unidade === "%" ? item.valor <= 100 : true));

// a que o admin muda (editavel): o valor do cadastro (o de quando ninguém mudou) fica entre o mínimo
// e o máximo. Onde vale (no banco, ou na página pelo valor de agora): em "quem usa", embaixo
const editaveisMal = ITENS.filter(item => "editavel" in item).filter(item => {
    const { minimo, maximo, aoDiminuir } = item.editavel || {};
    return Array.isArray(item.valor) || !Number.isInteger(minimo) || !Number.isInteger(maximo) ||
        minimo < 1 || minimo > item.valor || item.valor > maximo || (aoDiminuir !== undefined && !/\.$/.test(aoDiminuir));
}).map(item => item.constante);
confere("a que o admin muda (editavel) tem o mínimo e o máximo inteiros, com o valor do cadastro entre eles (e a pergunta de antes de diminuir, com ponto final)",
    editaveisMal.length === 0, editaveisMal);

const guardaFotos = ITENS.find(item => item.constante === "MESES_FOTOS_MAQUINA");
confere("a guarda das 📷 fotos da máquina: 12 meses, e o admin muda de 1 a 60, com a pergunta de antes de diminuir dizendo que as fotos não voltam",
    guardaFotos?.valor === 12 && guardaFotos?.editavel?.minimo === 1 && guardaFotos?.editavel?.maximo === 60 &&
        /não voltam/.test(guardaFotos?.editavel?.aoDiminuir || ""), guardaFotos?.editavel);

confere("configuracao devolve o valor", rodar('configuracao("DIAS_PASSADOS_AGENDA")') === 30 && rodar('configuracao("VOLUME_SOM_GERAR")') === 0.25);

const erroDesconhecida = rodar('(() => { try{ configuracao("DIAS_QUE_NAO_EXISTE"); return ""; }catch(erro){ return erro.message; } })()');
confere("nome desconhecido para na hora, dizendo onde cadastrar", /DIAS_QUE_NAO_EXISTE/.test(erroDesconhecida) && /configuracoes\.js/.test(erroDesconhecida), erroDesconhecida);

confere("o valor não muda por fora (a decisão e a lista ficam congeladas)", rodar(`(() => {
    "use strict";
    const tenta = (mudar) => { try{ mudar(); return false; }catch(erro){ return erro instanceof TypeError; } };
    return tenta(() => { CONFIGURACOES_INFO[0].valor = 1; }) &&
        tenta(() => { configuracao("ESPERAS_TENTAR_DE_NOVO_MS").push(1); }) &&
        tenta(() => { itemConfiguracao("MESES_FOTOS_MAQUINA").editavel.maximo = 1; }) &&
        tenta(() => { CONFIGURACOES_INFO.push({}); });
})()`));

// ---------- o valor por extenso ----------

const exemplos = [
    [600000, "ms", "10 minutos"], [1000, "ms", "1 segundo"], [2500, "ms", "2,5 segundos"], [93600000, "ms", "26 horas"],
    [2592000000, "ms", "30 dias"], [120, "minutos", "2 horas"], [1, "minutos", "1 minuto"], [1, "dias", "1 dia"],
    [1100, "dias", "1.100 dias"], [1, "meses", "1 mês"], [12, "meses", "12 meses"], [5242880, "bytes", "5 MB"],
    [131072, "bytes", "128 KB"], [1000, "bytes", "1.000 bytes"], [70, "%", "70%"], [0.14, "fração", "14%"],
    [0.145, "fração", "14,5%"], [4.4, "m", "4,4 m"], [100000, "linhas", "100.000 linhas"], [[1000, 3000], "ms", "1 segundo e 3 segundos"]
];
const errados = exemplos
    .map(([valor, unidade, esperado]) => [valor, unidade, esperado, rodar(`textoValorConfiguracao(${JSON.stringify(valor)}, ${JSON.stringify(unidade)})`)])
    .filter(([, , esperado, saiu]) => saiu !== esperado);
confere("o valor por extenso em cada unidade (tempo na maior unidade inteira, milhar com ponto, decimal com vírgula)", errados.length === 0, errados);

const semTexto = ITENS.filter(item => !textoDe(item.constante) || /undefined|NaN/.test(textoDe(item.constante))).map(item => item.constante);
confere("toda decisão sai por extenso", semTexto.length === 0, semTexto);

// ---------- quem usa ----------

const scripts = fs.readdirSync(path.join(raiz, "js"), { recursive: true })
    .map(nome => nome.replace(/\\/g, "/"))
    .filter(nome => nome.endsWith(".js") && !nome.startsWith("vendor/") && nome !== "configuracoes.js")
    .map(nome => ({ nome, texto: fs.readFileSync(path.join(raiz, "js", nome), "utf8") }));

const paginas = fs.readdirSync(raiz).filter(nome => nome.endsWith(".html"))
    .map(nome => ({ nome, texto: fs.readFileSync(path.join(raiz, nome), "utf8") }));

const lidas = scripts.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/\b(?:configuracao|textoConfiguracao|valorAtualConfiguracao|textoAtualConfiguracao)\("([^"]*)"\)/g)].map(achou => [achou[1], nome]));
const marcadas = paginas.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/\bdata-configuracao="([^"]*)"/g)].map(achou => [achou[1], nome]));

const naoExistem = [...lidas, ...marcadas].filter(([constante]) => !NOMES.has(constante));
confere("todo configuracao(\"…\"), textoConfiguracao(\"…\"), valorAtualConfiguracao(\"…\") e data-configuracao cita uma decisão do cadastro", naoExistem.length === 0, naoExistem);

// a que o admin muda vale no banco (o banco lê da tabela) ou a página lê o valor de agora
// (valorAtualConfiguracao, que vem da tabela): lida pelo configuracao("X"), a página ficaria com o
// do cadastro e não veria a mudança
const doCadastro = scripts.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/\b(?:configuracao|textoConfiguracao)\("([^"]*)"\)/g)].map(achou => [achou[1], nome]));
const atuais = scripts.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/\b(?:valorAtualConfiguracao|textoAtualConfiguracao)\("([^"]*)"\)/g)].map(achou => [achou[1], nome]));
const editaveisSemValorDeAgora = ITENS.filter(item => item.editavel).flatMap(item => [
    ...(!item.banco && !atuais.some(([constante]) => constante === item.constante) ? [`${item.constante}: nem vale no banco nem a página lê o valor de agora`] : []),
    ...doCadastro.filter(([constante]) => constante === item.constante).map(([constante, nome]) => `${nome}: lê a ${constante} do cadastro (use valorAtualConfiguracao)`)
]);
confere("a que o admin muda vale no banco ou a página lê o valor de agora (valorAtualConfiguracao), nunca o do cadastro",
    editaveisSemValorDeAgora.length === 0, editaveisSemValorDeAgora);
confere("as recargas sozinhas o admin muda, e a página lê o valor de agora",
    ["RECARGA_MOTORISTA_MINUTOS", "RECARGA_AGENDA_MINUTOS"].every(constante => ITENS.find(item => item.constante === constante)?.editavel && atuais.some(([c]) => c === constante)));

// const X = configuracao("X"): o nome da constante é o do cadastro (procurar um acha o outro)
const declaradas = scripts.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/^(?:const|let|var) ([A-Z][A-Z0-9_]*) = ([^\r\n]*)$/gm)].map(achou => ({ arquivo: nome, constante: achou[1], valor: achou[2] })));
const declaradasErrado = declaradas
    .filter(d => NOMES.has(d.constante) ? d.valor !== `configuracao("${d.constante}");` : /^configuracao\(/.test(d.valor))
    .map(d => `${d.arquivo}: ${d.constante} = ${d.valor}`);
confere("constante com o nome de uma decisão só lê do cadastro (const X = configuracao(\"X\")), e com outro nome não lê", declaradasErrado.length === 0, declaradasErrado);

const usadas = new Set([...lidas, ...marcadas].map(([constante]) => constante));
const semUso = ITENS.filter(item => !item.banco && !usadas.has(item.constante)).map(item => item.constante);
confere("toda decisão do site é usada em algum arquivo (só a que vale só no banco fica sem)", semUso.length === 0, semUso);

// ---------- os textos das páginas ----------

const textosErrados = paginas.flatMap(({ nome, texto }) =>
    [...texto.matchAll(/<([a-z]+)\b([^>]*\bdata-configuracao="([^"]*)"[^>]*)>([^<]*)/g)]
        .filter(([, , atributos, constante, conteudo]) => {
            if(!NOMES.has(constante)) return false;
            const titulo = (atributos.match(/\btitle="([^"]*)"/) || [])[1] || "";
            return !`${conteudo} ${titulo}`.replace(/\s+/g, " ").includes(textoDe(constante));
        })
        .map(([, , , constante, conteudo]) => `${nome}: ${constante} deveria dizer "${textoDe(constante)}" (diz "${conteudo.trim()}")`));
confere("o texto marcado com data-configuracao (ou o title dele) diz o valor do cadastro", textosErrados.length === 0, textosErrados);

confere("as páginas marcam onde o texto diz o valor (o 5 MB do pedido, os 12 meses do histórico, a guarda das fotos da máquina, os limiares do armazenamento...)",
    ["LIMITE_PDF_BYTES", "MESES_HISTORICO_USO", "LIMITE_PARADO_MS", "DIAS_ERROS_SITE", "LIMIAR_ATENCAO_ARMAZENAMENTO", "LIMIAR_ABA_ARMAZENAMENTO",
        "LIMIAR_CRITICO_ARMAZENAMENTO", "DIAS_PRAZO_OBRAS", "DIAS_GERADAS", "DIAS_PROPOSTAS_ADMIN", "DIAS_GRAFICO_POR_DIA",
        "MESES_FOTOS_MAQUINA"].every(constante => marcadas.some(([c]) => c === constante)));

// ---------- a guarda: número solto no topo de um arquivo ----------

// os scripts que carregam antes do configuracoes.js em alguma página, ou só no login, não podem ler
// o cadastro (o registro de erros e o arquivo que não carregou não dependem de nada)
const srcs = (texto) => [...texto.matchAll(/<script[^>]+src="js\/([^"]+)"/g)].map(achou => achou[1]);
const semCadastro = new Set();
const foraDoLogin = new Set(paginas.filter(p => p.nome !== "login.html").flatMap(p => srcs(p.texto)));
paginas.forEach(({ nome, texto }) => {
    const lista = srcs(texto);
    const ondeEsta = lista.indexOf("configuracoes.js");
    lista.forEach((src, posicao) => {
        if(nome === "login.html" ? !foraDoLogin.has(src) : ondeEsta < 0 || posicao < ondeEsta) semCadastro.add(src);
    });
});

const NUMERO_SOLTO = /^const ([A-Z][A-Z0-9_]*) = ([-\d\s.*+/()e]+|\[[-\d\s.,*+/()e]+\]);/gm;
const tecnicas = new Set(Object.values(TECNICAS).flat());
const soltos = scripts
    .filter(({ nome }) => !semCadastro.has(nome))
    .flatMap(({ nome, texto }) => [...texto.matchAll(NUMERO_SOLTO)].map(achou => ({ arquivo: nome, constante: achou[1], valor: achou[2] })));

const decisoesSoltas = soltos.filter(s => !tecnicas.has(s.constante))
    .map(s => `${s.constante} = ${s.valor} (${s.arquivo}): se alguém pode querer mudar (prazo, quanto guardar ou buscar, intervalo, ` +
        `validade, tamanho, limiar, regra do negócio), cadastre em configuracoes.js e leia com configuracao("${s.constante}"); ` +
        "se é só mecânica, desenho ou conta, ponha o nome em TECNICAS no teste-configuracoes.js");
confere("nenhum número solto no topo de um arquivo fora do cadastro (ou da lista das técnicas)", decisoesSoltas.length === 0, decisoesSoltas);

const tecnicasQueSairam = [...tecnicas].filter(constante => !soltos.some(s => s.constante === constante));
confere("a lista das técnicas só tem constante que existe (a que saiu do código sai daqui)", tecnicasQueSairam.length === 0, tecnicasQueSairam);

confere("uma técnica não é também decisão do cadastro", [...tecnicas].every(constante => !NOMES.has(constante)));

console.log(falhas ? `${falhas} falha(s)` : "todos ok");
process.exitCode = falhas ? 1 : 0;
