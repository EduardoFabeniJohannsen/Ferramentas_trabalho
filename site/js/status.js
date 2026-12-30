// ======================================
// CIDADE DE SAÍDA E MENSAGENS DE STATUS
// ======================================
// obterCidadeSaida(), obterFreteBonificado() (a caixa Frete bonificado, embaixo do Valor frete em
// propostas.html: entrega, retirada ou as duas de graça; sai "Bonificado" nas mensagens e as contas
// usam um frete só, ou nenhum), textoStatus() (o texto de cada mensagem, sem copiar; o 📤 Mandar
// para gerar guarda o do frete) e gerarStatus() (Autorizado e ICMS na página inicial; FreteZOHO ou
// FreteZOHOLocComp pelo botão Copiar frete da proposta, conforme a locação complementar do ⚙️. Na
// locação complementar, entrega e retirada saem uma em cada linha, recuadas embaixo do "FRETE
// INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR"). Todo texto do frete termina com as observações da
// proposta: o CNPJ de cada nota (a NF de remessa pela filial de onde a máquina sai, Itajaí ou
// Joinville, e a cobrança da locação pela matriz Eldorado), o valor sujeito a alterações e a
// validade. A validade e o vencimento do boleto do frete são regras comerciais do banco
// (regras-comerciais.js, só nas Propostas): sem elas, o Copiar frete avisa.

// ======================================
// CIDADE DE SAÍDA DO FRETE
// ======================================
// De onde o equipamento sai, nas mensagens de frete.
// O toggle fica em ⚙️ Configurações (propostas.html) e o estado
// (cidadeSaidaAtual) vive em propostas-dados.js. Em outra página,
// que não tem o toggle, fica sempre Itajaí.
// zap = como aparece na Proposta Zap; zoho = na mensagem do Copiar frete;
// filial = a que tira a NF de remessa (o CNPJ no texto do frete).

const CIDADES_SAIDA = {

    ITAJAI: {
        zap: "Itajai",
        zoho: "ITAJAÍ",
        filial: "Itajaí"
    },

    JOINVILLE: {
        zap: "Joinville",
        zoho: "JOINVILLE",
        filial: "Joinville"
    }
};


function obterCidadeSaida(){

    const chave =
        typeof cidadeSaidaAtual !== "undefined"
            ? cidadeSaidaAtual
            : "ITAJAI";

    return CIDADES_SAIDA[chave] || CIDADES_SAIDA.ITAJAI;
}


// ======================================
// FRETE BONIFICADO
// ======================================
// A entrega, a retirada ou as duas saem de graça para o cliente. A caixa fica
// embaixo do Valor frete (propostas.html); em outra página, as duas são cobradas.
// "" = as duas cobradas, "entrega" ou "retirada" = a bonificada, "ambas" = as duas.

const FRETES_BONIFICADOS = ["entrega", "retirada", "ambas"];


function obterFreteBonificado(){

    const valor = $("freteBonificado")?.value;

    return FRETES_BONIFICADOS.includes(valor) ? valor : "";
}


// qual = "entrega" ou "retirada"
function freteEstaBonificado(qual){

    const bonificado = obterFreteBonificado();

    return bonificado === qual || bonificado === "ambas";
}


// quantos fretes o cliente paga: 2 (ida e volta), 1 ou 0 (os dois bonificados)
function fretesCobrados(){

    const bonificado = obterFreteBonificado();

    return bonificado === "ambas" ? 0 : bonificado ? 1 : 2;
}


// ======================================
// STATUS
// ======================================
// Autorizado e ICMS: botões da página inicial. FreteZOHO e FreteZOHOLocComp:
// o "Copiar frete" da proposta escolhe um pelo ⚙️ (propostas-textos.js).

const TIPOS_STATUS_FRETE = ["FreteZOHO", "FreteZOHOLocComp"];


// as observações da proposta, em todo texto do frete (com ou sem locação
// complementar e com as duas bonificadas): o CNPJ de cada nota (a NF de remessa
// sai pela filial de onde a máquina sai), o valor sujeito a alterações e até
// quando a proposta vale (o dia do orçamento é o de hoje, mais os dias da regra
// DIAS_VALIDADE_PROPOSTA: o 📤 Mandar para gerar guarda o texto com a data do
// dia em que mandou)
function observacoesFreteZoho(){

    return `- CNPJ da NF de remessa - Filial de ${obterCidadeSaida().filial}
- CNPJ da cobrança da locação - Matriz Eldorado
- Valor sujeito a alterações conforme mercado, impostos etc.
- Proposta válida até ${dataBR(dataISO(regraComercial("DIAS_VALIDADE_PROPOSTA")))}`;
}


// o nome no aviso de copiado
const NOMES_STATUS = {
    autorizado: "Autorizado",
    ICMS: "ICMS",
    FreteZOHO: "Frete",
    FreteZOHOLocComp: "Frete (locação complementar)"
};


// o texto de cada mensagem: { texto, aviso } ou { erro } (falta cidade, frete ou
// as regras comerciais)
function textoStatus(tipo){

    // a validade e o boleto do frete são regras comerciais (regras-comerciais.js,
    // que só as Propostas carregam: as outras páginas não chegam aqui com o frete)
    if(TIPOS_STATUS_FRETE.includes(tipo) && !regrasComerciaisCarregadas()){

        return { erro: avisoSemRegrasComerciais() };
    }

    const cidade =
        $("cidade")
            ? $("cidade")
                .value
                .trim()
                .toUpperCase()
            : "CIDADE";


    const frete =
        $("valorFrete")
            ? $("valorFrete").value
            : "0,00";


    // entrega e retirada bonificadas: o cliente não paga frete, não precisa do valor
    const semFrete =
        fretesCobrados() === 0;


    // FreteZOHO só faz sentido com cidade e frete preenchidos
    if(
        tipo === "FreteZOHO" &&
        (!cidade || (!frete.trim() && !semFrete))
    ){

        return { erro: semFrete ? "Informe a cidade" : "Informe cidade e frete" };
    }


    // locação complementar: a mensagem diz a rota, precisa da cidade
    if(tipo === "FreteZOHOLocComp" && !cidade){

        return { erro: "Informe a cidade" };
    }


    const saida =
        obterCidadeSaida().zoho;


    // o frete bonificado sai sem valor (BONIFICADO no lugar do R$)
    // qual = "entrega" ou "retirada"
    const valorZoho = (qual) =>
        freteEstaBonificado(qual) ? "BONIFICADO" : `R$ ${frete}`;

    const nomeZoho = (qual, nome) =>
        freteEstaBonificado(qual) ? `${nome} BONIFICADA` : nome;


    const linhasFreteZoho =
`- Frete entrega: ${valorZoho("entrega")} - ${saida} x ${cidade}
- Frete retirada: ${valorZoho("retirada")} - ${cidade} x ${saida}`;


    // os dois bonificados: o Copiar frete copia só essas duas linhas, com ou
    // sem locação complementar (sem boleto, valores nem transportadores)
    if(semFrete && TIPOS_STATUS_FRETE.includes(tipo)){

        return { texto: `${linhasFreteZoho}\n${observacoesFreteZoho()}`, aviso: "Frete bonificado copiado" };
    }


    // cada texto só se monta quando é o pedido: os do frete leem as regras
    // comerciais, que a página inicial (Autorizado e ICMS) não carrega
    const mensagens = {


        autorizado: () =>
            `Autorizado Via Contrato XXX - Responsável: XXX <XXX>`,


        FreteZOHO: () =>
`- FRETE POR CONTA DO CLIENTE / FATURADOS DO TRANSPORTADOR DIRETO PARA O CLIENTE ( Boleto - ${regraComercial("DIAS_VENCIMENTO_BOLETO_FRETE")} DD )

${linhasFreteZoho}

- Valores sujeitos à alteração no retorno conforme reajustes de mercado, combustível, pedágios e inflação do período (IPCA).
- Alteração de endereço de entrega/coleta poderá alterar o valor do frete.

${observacoesFreteZoho()}

Transportadores Indicados:
Dionizio Transportes:
47 9784-0248

Magnus Guinchos:
47 9754-0321

RR Guinchos:
47 9180-5385`,


        // o valor do frete já está no item, então vai só a rota: entrega e
        // retirada uma em cada linha, recuadas embaixo do título
        FreteZOHOLocComp: () =>
`- FRETE INCLUSO NO ITEM LOCAÇÃO COMPLEMENTAR
  - ${nomeZoho("entrega", "ENTREGA")} ( ${saida} x ${cidade} )
  - ${nomeZoho("retirada", "RETIRADA")} ( ${cidade} x ${saida} )
${observacoesFreteZoho()}`,


        ICMS: () =>
            `Saida sem incidencia de ICMS cfe Cap. II, art 6 do RICMS/SC`

    };


    const texto =
        mensagens[tipo]?.();


    if(!texto) return null;


    return { texto, aviso: `${NOMES_STATUS[tipo] || tipo} copiado` };
}


// os botões: copia a mensagem (ou avisa o que falta)
function gerarStatus(tipo){

    const status = textoStatus(tipo);

    if(!status) return;

    if(status.erro) return mostrarToast(status.erro, true);

    copiar(status.texto, status.aviso);
}
