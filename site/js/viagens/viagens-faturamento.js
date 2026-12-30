// ======================================
// VIAGENS DA TRANSPORTADORA - FATURAMENTO DO FRETE E AS NFs
// ======================================
// Para a transportadora faturar o frete. Com o frete por conta do cliente (todo ou parte), o 🧾
// Faturar o frete para o cliente: o CNPJ e os e-mails do financeiro dele, cada um com o 📋 Copiar
// (vazio: "ainda não informado"); na troca de contrato com o cliente de antes pagando a coleta, os
// e-mails dele também. Sem o CNPJ no agendamento, o da NF de remessa em PDF anexada, com o "lido da
// NF" (nf-cnpj.js: baixa e lê cada NF uma vez, com o "lendo a NF anexada..." até lá; o 📥 Excel
// leva o que já leu). Na linha 🧾 NF, os números e um 📄 para baixar cada NF que o escritório
// anexou (o mesmo arquivo da galeria das fotos). Nada entra como HTML.
//
// O banco só manda o CNPJ e os e-mails quando o cliente paga (viagens_transportadora, com as marcas
// fatura_cliente e fatura_cliente_de_antes, e só os endereços de e-mail do campo). Antes desse SQL,
// as marcas não vêm e o bloco não aparece. O CNPJ é o que o escritório põe no formulário da agenda
// (agenda-cnpj.js), ou o da NF, que a agenda grava ao anexar (agenda-nf-cnpj.js).


// caminho da NF -> o CNPJ lido dela ("" = não deu para ler; null = lendo)
const cnpjsDasNfsViagens = new Map();


// o banco disse que um cliente paga o frete desta viagem (a cancelada não se fatura)
function faturaClienteViagem(viagem){

    return !viagemCancelada(viagem) && (viagem.fatura_cliente === true || viagem.fatura_cliente_de_antes === true);
}


// "CNPJ: 12.345.678/0001-90 [📋 Copiar]"; vazio: o aviso no lugar do botão. origem: de onde veio,
// depois do valor ("lido da NF")
function linhaCopiarViagem(rotulo, valor, vazio, copiado, origem = ""){

    const texto = String(valor || "").trim();

    const linha = criar("p", "linha-viagem linha-faturamento-viagem");

    linha.appendChild(criar("span", "rotulo-viagem", `${rotulo}: `));

    if(!texto){

        linha.appendChild(criar("span", "faturamento-vazio", vazio));

        return linha;
    }

    linha.appendChild(criar("span", "valor-faturamento-viagem", texto));

    if(origem) linha.appendChild(criar("span", "origem-faturamento-viagem", origem));

    const botao = criar("button", "btn-copiar-faturamento", "📋 Copiar");

    botao.type = "button";

    botao.title = `Copiar: ${texto}`;

    botao.addEventListener("click", () => copiar(texto, copiado));

    linha.appendChild(botao);

    return linha;
}


// a NF de remessa em PDF de onde ler o CNPJ: o cliente paga, o agendamento não tem o CNPJ e o tipo
// tem a NF de remessa (a W Rental manda a máquina para ele); null = não precisa ou não tem
function nfDoCnpjViagem(viagem, fotos){

    if(!viagem.fatura_cliente || String(viagem.cnpj_faturamento || "").trim() || !TIPOS_NF_REMESSA.includes(viagem.tipo)) return null;

    return (fotos || []).find(foto => foto.tipo === "nf" && ehPdf(foto)) || null;
}


// baixa e lê o CNPJ da NF (uma vez por NF) e troca o bloco do cartão no lugar (o resto do cartão
// fica como está)
async function lerCnpjNfViagem(id, nf){

    cnpjsDasNfsViagens.set(nf.caminho, null);

    let cnpj = "";

    try{

        cnpj = await lerCnpjDaNf((await arquivoDaFoto(nf.caminho)).blob);

    }catch(erro){

        console.warn("[viagens] Não deu para baixar a NF:", erro?.message || erro);
    }

    cnpjsDasNfsViagens.set(nf.caminho, cnpj);

    const viagem = (dadosViagens?.viagens || []).find(outra => Number(outra.id) === Number(id));

    document.querySelectorAll(`.viagem[data-id="${Number(id)}"] .faturamento-viagem`).forEach(bloco => {

        const novo = viagem ? blocoFaturamentoViagem(viagem, fotosViagens.get(Number(id)) || []) : null;

        if(novo) bloco.replaceWith(novo);

        else bloco.remove();
    });
}


// o CNPJ do agendamento; sem ele, o lido da NF de remessa anexada
function linhaCnpjViagem(viagem, fotos, rotulo){

    const nf = nfDoCnpjViagem(viagem, fotos);

    if(nf && !cnpjsDasNfsViagens.has(nf.caminho)) lerCnpjNfViagem(viagem.id, nf);

    const lido = nf ? cnpjsDasNfsViagens.get(nf.caminho) : "";

    if(lido === null) return linhaCopiarViagem(rotulo, "", "lendo a NF anexada...", "CNPJ copiado");

    if(lido) return linhaCopiarViagem(rotulo, lido, "", "CNPJ copiado", "lido da NF");

    return linhaCopiarViagem(rotulo, viagem.cnpj_faturamento, "ainda não informado pela W Rental", "CNPJ copiado");
}


// 🧾 o CNPJ e os e-mails de quem paga o frete; null = a W Rental paga (ou o SQL não rodou)
function blocoFaturamentoViagem(viagem, fotos = []){

    if(!faturaClienteViagem(viagem)) return null;

    const bloco = criar("div", "faturamento-viagem");

    bloco.appendChild(criar("p", "titulo-faturamento-viagem", "🧾 Faturar o frete para o cliente"));

    // troca de contrato: o cliente novo paga a entrega, o de antes paga a coleta
    const troca = viagem.tipo === TIPO_TROCA_CONTRATO;

    if(viagem.fatura_cliente){

        bloco.appendChild(linhaCnpjViagem(viagem, fotos, troca ? "CNPJ do cliente novo (frete da entrega)" : "CNPJ"));

        bloco.appendChild(linhaCopiarViagem(troca ? "E-mails do cliente novo" : "E-mails do financeiro", viagem.emails_faturamento, "ainda não informados pela W Rental", "E-mails copiados"));
    }

    if(viagem.fatura_cliente_de_antes){

        bloco.appendChild(linhaCopiarViagem("E-mails do cliente de antes (frete da coleta)", viagem.emails_coleta_faturamento, "ainda não informados pela W Rental", "E-mails copiados"));
    }

    return bloco;
}


// para o 📥 Excel: { cnpj, emails } de quem paga o frete (vazios quando a W Rental paga); sem o CNPJ
// no agendamento, o que já leu da NF
function faturamentoExcelViagem(viagem, fotos = []){

    if(!faturaClienteViagem(viagem)) return { cnpj: "", emails: "" };

    const emails = [
        viagem.fatura_cliente ? String(viagem.emails_faturamento || "").trim() : "",
        viagem.fatura_cliente_de_antes && viagem.emails_coleta_faturamento ? `coleta: ${viagem.emails_coleta_faturamento}` : ""
    ].filter(Boolean).join(" / ");

    const nf = nfDoCnpjViagem(viagem, fotos);

    const cnpj = String(viagem.cnpj_faturamento || "").trim() || (nf && cnpjsDasNfsViagens.get(nf.caminho)) || "";

    return { cnpj: viagem.fatura_cliente ? cnpj : "", emails };
}


// 🧾 NF: os números (remessa e retorno) e um 📄 para baixar cada NF que o escritório anexou;
// null = nem número nem arquivo
function linhaNfViagem(viagem, fotos){

    const numeros = [
        viagem.nf_remessa ? `remessa ${viagem.nf_remessa}` : "",
        viagem.nf_retorno ? `retorno ${viagem.nf_retorno}` : ""
    ].filter(Boolean).join(" · ");

    const anexadas = fotos.filter(foto => foto.tipo === "nf");

    if(!numeros && !anexadas.length) return null;

    const linha = linhaViagem("🧾 NF", numeros || "anexada", "linha-nf-viagem");

    anexadas.forEach(foto => {

        const botao = criar("button", "btn-nf-viagem", foto.numero ? `📄 Abrir a NF nº ${foto.numero}` : "📄 Abrir a NF");

        botao.type = "button";

        botao.title = "Baixar a NF que a W Rental anexou (o celular abre no leitor)";

        botao.addEventListener("click", () => baixarFotoEntrega(foto));

        linha.appendChild(botao);
    });

    return linha;
}
