// ======================================
// ESTOQUE - AS FILIAIS
// ======================================
// O relatório com todas as filiais juntas: acha a coluna da filial (Filial, Unidade, Empresa,
// Estabelecimento...: a que traz o nome das filiais) e diz de qual filial é cada máquina pelo nome
// (com ou sem acento, "W RENTAL CURITIBA", "Filial Joinville - SC"). Na prévia, separa o resumo em
// um por filial (cada filial publica o dela). A escolha "Todas as filiais" junta o estoque das
// filiais que a pessoa vê, cada máquina com a filial dela. Também a caixa Filial do topo.
//
// As filiais são as unidades da W Rental (unidades-wrental.js), com os nomes que a coluna pode
// trazer (apelidos). Máquina de filial que o site não conhece fica de fora, com o aviso
// (estoque-parser.js). No estoque publicado de cada filial, a máquina não guarda a filial; no
// "Todas" e na prévia, guarda (fi).

// o começo dos títulos que podem ser a coluna da filial (sem acento, minúsculo)
const TITULOS_COLUNA_FILIAL = ["filial", "unidade", "empresa", "estabelecimento", "loja", "base", "deposito"];


// "W RENTAL - CURITIBA/PR" -> "CURITIBA" ("" = nenhuma). Vale o apelido mais comprido que aparece
// inteiro ("ELDORADO DO SUL" antes de "ELDORADO")
function filialDoTexto(texto){

    const limpo = ` ${semAcento(texto).toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim()} `;

    let achada = "";

    let tamanho = 0;

    Object.entries(FILIAIS).forEach(([chave, filial]) => {

        filial.apelidos.forEach(apelido => {

            if(apelido.length > tamanho && limpo.includes(` ${apelido} `)){

                achada = chave;

                tamanho = apelido.length;
            }
        });
    });

    return achada;
}


// a coluna da filial: um dos títulos acima em que a maioria dos valores é uma filial (-1: a
// planilha é de uma filial só). cabecalho já sem acento e minúsculo
function colunaFilial(cabecalho, linhas){

    let melhor = -1;

    let melhorAcertos = 0;

    cabecalho.forEach((titulo, coluna) => {

        if(!TITULOS_COLUNA_FILIAL.some(inicio => titulo.startsWith(inicio))) return;

        const valores = linhas.map(linha => String(linha[coluna] ?? "").trim()).filter(Boolean);

        const acertos = valores.filter(filialDoTexto).length;

        if(acertos * 2 > valores.length && acertos > melhorAcertos){

            melhor = coluna;

            melhorAcertos = acertos;
        }
    });

    return melhor;
}


const nomeFilial = (chave) => chave === FILIAL_TODAS ? "Todas as filiais" : (FILIAIS[chave]?.nome || chave);

// as filiais que a pessoa vê, na ordem da tela
const filiaisVisiveis = () => Object.keys(FILIAIS).filter(chave => temFilial(chave));

const filialDoId = (id) => Object.keys(FILIAIS).find(chave => FILIAIS[chave].id === id) || "";


function resumoVazioEstoque(arquivo, avisos){

    return {
        arquivo: arquivo || "",
        status: Object.fromEntries(STATUS_ESTOQUE.map(status => [status.chave, {}])),
        totais: Object.fromEntries(STATUS_ESTOQUE.map(status => [status.chave, 0])),
        ignoradas: 0,
        avisos: [...(avisos || [])]
    };
}


// passa as máquinas de um estoque para outro; filial = a que entra em cada máquina (fi), ou null
// para tirar
function copiarMaquinasEstoque(de, para, filial){

    STATUS_ESTOQUE.forEach(status => {

        Object.entries(de?.status?.[status.chave] || {}).forEach(([modelo, lista]) => {

            lista.forEach(({ fi, ...maquina }) => {

                const destino = typeof para === "function" ? para(fi) : para;

                if(!destino.status[status.chave][modelo]) destino.status[status.chave][modelo] = [];

                destino.status[status.chave][modelo].push(filial ? { ...maquina, fi: filial } : maquina);

                destino.totais[status.chave]++;
            });
        });
    });
}


// a prévia da planilha com todas as filiais -> { ITAJAI: resumo, ... }, na ordem das filiais. Os
// avisos da planilha vão em todas (são do mesmo arquivo)
function separarPorFilial(resumo){

    const porFilial = {};

    copiarMaquinasEstoque(resumo, (filial) => {

        if(!porFilial[filial]) porFilial[filial] = { ...resumoVazioEstoque(resumo.arquivo, resumo.avisos), ignoradas: resumo.ignoradas };

        return porFilial[filial];

    }, null);

    return Object.fromEntries(Object.keys(FILIAIS).filter(chave => porFilial[chave]).map(chave => [chave, porFilial[chave]]));
}


const totalDoResumo = (resumo) => Object.values(resumo?.totais || {}).reduce((soma, quantas) => soma + quantas, 0);


// o estoque das filiais ([[chave, dados]]) num só, cada máquina com a filial dela. O mesmo aviso em
// várias filiais aparece uma vez ("Itajaí, Joinville: ...")
function juntarFiliais(entradas){

    const junto = resumoVazioEstoque("", []);

    const avisos = new Map();

    entradas.forEach(([chave, dados]) => {

        copiarMaquinasEstoque(dados, junto, chave);

        (dados?.avisos || []).forEach(aviso => avisos.set(aviso, [...(avisos.get(aviso) || []), nomeFilial(chave)]));
    });

    junto.avisos = [...avisos].map(([aviso, nomes]) => `${nomes.join(", ")}: ${aviso}`);

    return junto;
}


// a caixa Filial do topo: "Todas as filiais" (com mais de uma) e as que a pessoa vê
function desenharEscolhaFilial(){

    const caixa = $("escolhaFilial");

    const visiveis = filiaisVisiveis();

    caixa.innerHTML = "";

    [...(visiveis.length > 1 ? [FILIAL_TODAS] : []), ...visiveis].forEach(chave => {

        const opcao = criar("option", "", nomeFilial(chave));

        opcao.value = chave;

        caixa.appendChild(opcao);
    });

    caixa.value = filialAtual;
}


// "Itajaí: 22/12/2026 - 18:26 · Joinville: 22/12/2026 - 13:01" (o "Todas as filiais")
function textoAtualizadoFiliais(linhas){

    return linhas
        .map(linha => `${nomeFilial(linha.filial)}: ${formatarDataHora(linha.atualizado_em)}`)
        .join(" · ");
}
