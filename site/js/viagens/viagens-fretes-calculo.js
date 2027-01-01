// ======================================
// VIAGENS DA TRANSPORTADORA - TABELA DE FRETES (CONTAS)
// ======================================
// As contas da aba 💲 Tabela de fretes, sem tela: o valor digitado (350, 350,50 ou R$ 1.234,5; NC ou
// "não carrega"; vazio tira o valor) virando o que vai para o banco (reais sem o ponto do milhar, como
// o resto da tabela: 1234,50), o modelo e a cidade como o banco guarda (maiúsculas, sem acento), a
// tabela montada das linhas do banco (as máquinas nas linhas, as cidades nas colunas; a que ainda não
// tem nenhuma começa com os modelos e as cidades das tabelas das outras), o que mudou, o 📈 reajuste
// (arredonda para o real) e o 🚚 Equipamentos: se a máquina vem ligada (pela tabela e, sem nada nela,
// por caber em algum veículo da transportadora, versão por versão do folder).
//
// O banco confere tudo de novo (salvar_fretes_transportadora): as regras do modelo e da cidade daqui
// são as de lá. A conta de caber é a do carga-veiculo.js (com o folder-plataformas.js, que carregam
// antes).


// o valor que não é número (as Propostas mostram como está)
const NAO_CARREGA_FRETE = "NÃO CARREGA";

// o que a célula mostra no lugar do NÃO CARREGA (cabe na coluna)
const SIGLA_NAO_CARREGA = "NC";

// W + as letras da família e do motor + o tamanho (+ R ou outra letra): WAE14, WTE8, WAE16R, WTLD25
const MODELO_FRETE_VALIDO = /^W[A-Z]{1,4}[0-9]{1,3}[A-Z]{0,2}$/;

// só letras, com espaço, apóstrofo ou hífen entre as palavras: ITAJAI, BC, JARAGUA DO SUL
const CIDADE_FRETE_VALIDA = /^[A-Z]+([ '-][A-Z]+)*$/;


// { valor } ("" tira o valor) ou { erro: true }
function lerValorFrete(texto){

    const limpo = String(texto ?? "").trim();

    if(!limpo) return { valor: "" };

    const letras = semAcento(limpo).toUpperCase().replace(/[^A-Z]/g, "");

    if(!/\d/.test(limpo) && (letras === SIGLA_NAO_CARREGA || letras === "NAOCARREGA")) return { valor: NAO_CARREGA_FRETE };

    // o R$ na frente pode; letra no meio do número não (o brToNumber tiraria a letra)
    const numero = limpo.replace(/^R\$/i, "").replace(/\s/g, "");

    if(!/^\d[\d.,]*$/.test(numero)) return { erro: true };

    const reais = brToNumber(numero);

    if(!Number.isFinite(reais) || reais <= 0) return { erro: true };

    return { valor: formatarValorFrete(reais) };
}


// 350 -> "350"; 350.5 -> "350,50" (os centavos só quando tem)
function formatarValorFrete(reais){

    const centavos = Math.round(reais * 100);

    const resto = centavos % 100;

    const inteiros = (centavos - resto) / 100;

    return resto ? `${inteiros},${String(resto).padStart(2, "0")}` : String(inteiros);
}


// o que a célula mostra
function textoCelulaFrete(valor){

    return valor === NAO_CARREGA_FRETE ? SIGLA_NAO_CARREGA : String(valor ?? "");
}


// "R$ 350,50", "NÃO CARREGA" ou "sem valor" (o título da célula mudada e a lista do 🔔)
function textoValorFrete(valor){

    if(!valor) return "sem valor";

    return valor === NAO_CARREGA_FRETE ? NAO_CARREGA_FRETE : `R$ ${valor}`;
}


// como o banco guarda: "wae 14" -> "WAE14"
function normalizarModeloFrete(texto){

    return semAcento(String(texto ?? "")).replace(/\s/g, "").toUpperCase();
}


// " Itajaí " -> "ITAJAI"
function normalizarCidadeFrete(texto){

    return semAcento(String(texto ?? "")).replace(/\s+/g, " ").trim().toUpperCase();
}


function chaveFrete(modelo, cidade){

    return `${modelo}|${cidade}`;
}


// WAD12, WAD16 ... WME8, WME10 (o número em ordem de número), sem repetir
function ordenarModelosFrete(modelos){

    return [...new Set(modelos.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
}


function ordenarCidadesFrete(cidades){

    return [...new Set(cidades.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}


// dados: o que a fretes_da_transportadora devolve. { modelos, cidades, valores: Map(chave -> valor),
// vazia (sem nenhuma linha ainda: os modelos e as cidades vêm das tabelas das outras), sugestoesModelos,
// sugestoesCidades }
function montarTabelaFretes(dados){

    const linhas = Array.isArray(dados?.linhas) ? dados.linhas : [];

    const valores = new Map();

    linhas.forEach(linha => {

        const valor = String(linha.valor ?? "").trim();

        if(valor) valores.set(chaveFrete(normalizarModeloFrete(linha.modelo), normalizarCidadeFrete(linha.cidade)), valor);
    });

    const sugestoesModelos = ordenarModelosFrete((dados?.modelos || []).map(normalizarModeloFrete));

    const sugestoesCidades = ordenarCidadesFrete((dados?.cidades || []).map(normalizarCidadeFrete));

    const vazia = !linhas.length;

    return {
        modelos: vazia ? sugestoesModelos : ordenarModelosFrete(linhas.map(linha => normalizarModeloFrete(linha.modelo))),
        cidades: vazia ? sugestoesCidades : ordenarCidadesFrete(linhas.map(linha => normalizarCidadeFrete(linha.cidade))),
        valores,
        vazia,
        sugestoesModelos,
        sugestoesCidades
    };
}


// o valor de agora da célula: o digitado (o rascunho: chave -> texto) ou o do banco
function valorAtualFrete(tabela, rascunho, chave){

    return rascunho.has(chave) ? rascunho.get(chave) : (tabela.valores.get(chave) || "");
}


// o que vai para o banco: { mudancas: [{ modelo, cidade, valor }] (em ordem de modelo e cidade),
// invalidas: [chave] }
function mudancasFretes(tabela, rascunho){

    const mudancas = [];

    const invalidas = [];

    rascunho.forEach((texto, chave) => {

        const lido = lerValorFrete(texto);

        if(lido.erro){

            invalidas.push(chave);

            return;
        }

        if(lido.valor === (tabela.valores.get(chave) || "")) return;

        const [modelo, cidade] = chave.split("|");

        mudancas.push({ modelo, cidade, valor: lido.valor });
    });

    const ordemModelos = ordenarModelosFrete(mudancas.map(mudanca => mudanca.modelo));

    mudancas.sort((a, b) => ordemModelos.indexOf(a.modelo) - ordemModelos.indexOf(b.modelo) || a.cidade.localeCompare(b.cidade, "pt-BR"));

    return { mudancas, invalidas };
}


// "5", "-3", "2,5%" -> o número; null: não é percentual que dê para aplicar (zero, nada ou de -100
// para baixo, que zeraria os valores)
function lerPercentualFrete(texto){

    const limpo = String(texto ?? "").trim().replace(/%$/, "").trim();

    if(!/^[+-]?\d+([.,]\d+)?$/.test(limpo)) return null;

    const percentual = Number(limpo.replace(",", "."));

    return percentual && percentual > -100 ? percentual : null;
}


// 📈 um valor reajustado (percentual: 5 = +5%), arredondado para o real (se der zero, fica com os
// centavos). null: NÃO CARREGA, vazio e o inválido ficam como estão
function reajustarValorFrete(valor, percentual){

    const lido = lerValorFrete(valor);

    if(lido.erro || !lido.valor || lido.valor === NAO_CARREGA_FRETE) return null;

    const novo = brToNumber(lido.valor) * (1 + percentual / 100);

    return formatarValorFrete(Math.round(novo) || novo);
}


function naoCarregaFrete(valor){

    return lerValorFrete(valor).valor === NAO_CARREGA_FRETE;
}


// 🚚 o que a conta dos veículos precisa: { cadastrados (quantos veículos a transportadora tem),
// veiculos (só os com alguma medida), folder, contas (Map: a conta de cada modelo, feita uma vez) } ou
// null (o banco não mandou: o SQL da v16.210.0 não rodou)
function montarCargaFretes(dados){

    if(!Array.isArray(dados?.veiculos) || !Array.isArray(dados?.folder)) return null;

    const cadastrados = dados.veiculos.filter(Boolean);

    return {
        cadastrados: cadastrados.length,
        veiculos: cadastrados.filter(veiculoComMedidas),
        folder: dados.folder.filter(maquina => maquina?.modelo),
        contas: new Map()
    };
}


// { versoes, cabem }: quantas versões do modelo o folder tem e quantas cabem em algum veículo, cada
// uma com as medidas dela (e não com a maior de todas, como a agenda: o modelo com uma versão que
// cabe, carrega). null: não dá para saber (sem veículo com medida, o modelo fora do folder ou
// nenhuma medida dos dois para comparar)
function cargaDoModeloFretes(modelo, folder, veiculos){

    const versoes = versoesParaCarga(modelo, folder);

    if(!veiculos.length || !versoes.length) return null;

    let comparou = false;

    const cabem = versoes.filter(versao => veiculos.some(veiculo => {

        const medidas = medidasDaConta(veiculo, [medidasParaCarga(modelo, [versao])]);

        if(!medidas.some(item => item.confere)) return false;

        comparou = true;

        return !medidas.some(item => item.passa);
    })).length;

    return comparou ? { versoes: versoes.length, cabem } : null;
}


// a conta do modelo (carga: montarCargaFretes) ou null
function contaCargaFretes(carga, modelo){

    if(!carga) return null;

    if(!carga.contas.has(modelo)) carga.contas.set(modelo, cargaDoModeloFretes(modelo, carga.folder, carga.veiculos));

    return carga.contas.get(modelo);
}


// os valores do banco de um modelo, das cidades que têm
function valoresDoModeloFretes(tabela, modelo){

    const comeco = `${modelo}|`;

    return [...tabela.valores].filter(([chave]) => chave.startsWith(comeco)).map(([, valor]) => valor);
}


// ligado no 🚚 Equipamentos enquanto ninguém escolheu: com valor na tabela, ligado (o que está na
// tabela vale mais que a conta); só NÃO CARREGA, desligado; sem nada na tabela, o que a conta dos
// veículos diz; sem como saber, ligado
function padraoModeloFretes(tabela, carga, modelo){

    const valores = valoresDoModeloFretes(tabela, modelo);

    if(valores.some(valor => !naoCarregaFrete(valor))) return true;

    if(valores.length) return false;

    const conta = contaCargaFretes(carga, modelo);

    return conta ? conta.cabem > 0 : true;
}


// o que o 🚚 Equipamentos diz da conta ("" sem como saber)
function textoCargaFretes(conta){

    if(!conta) return "";

    if(!conta.cabem) return "🚚 não carrega";

    return conta.cabem === conta.versoes ? "🚚 carrega" : `🚚 carrega ${conta.cabem} de ${conta.versoes} versões`;
}
