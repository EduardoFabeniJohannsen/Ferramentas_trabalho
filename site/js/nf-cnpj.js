// ======================================
// CNPJ DO CLIENTE NA NF DE REMESSA (PDF)
// ======================================
// O CNPJ (ou o CPF) do destinatário da NF de remessa em PDF, que é o cliente: a agenda lê ao anexar
// a NF no 📷 e grava no agendamento (agenda-nf-cnpj.js); a Viagens lê da NF anexada enquanto o
// agendamento não tem o CNPJ, para a transportadora faturar o frete (viagens-faturamento.js). Só
// nos tipos com a NF de remessa (TIPOS_NF_REMESSA: a W Rental manda a máquina para o cliente). A NF
// em foto não tem o texto: não lê.
//
// O DANFE tem vários CNPJs: o de quem emitiu (no alto e na chave de acesso), o do destinatário (o
// bloco DESTINATÁRIO / REMETENTE), o da transportadora (mais embaixo) e, às vezes, outros nos dados
// adicionais. Vale o CNPJ ou o CPF certo (os dígitos do fim) mais perto embaixo do título do bloco
// do destinatário, antes do título do bloco seguinte, e que não seja de quem emitiu (a raiz, os 8
// primeiros do CNPJ da chave de acesso: na NF entre filiais não tem cliente). Sem nenhum ali (o
// título de lado, por exemplo), vale o primeiro depois do título na ordem do texto; sem o título,
// não lê. Só a 1ª página, com o pdf.js (leitor-pdf.js) e as contas do cnpj.js.


// o título do bloco, sozinho ("DESTINATÁRIO / REMETENTE"; o acento pode vir trocado ou sumir); a
// palavra numa frase (a do canhoto, por exemplo) não conta
const TITULO_DESTINATARIO_NF = /^\s*DESTINAT.{0,2}RIO\s*(\/\s*REMETENTE)?\s*:?\s*$/i;

// os títulos dos blocos que vêm depois: o CNPJ dali para baixo é de outro (o da transportadora...)
const BLOCOS_DEPOIS_DESTINATARIO_NF = /^\s*(FATURA|DUPLICATA|COBRAN|C.{0,2}LCULO DO IMPOSTO|TRANSPORTADOR|LOCAL DE (ENTREGA|RETIRADA)|INFORMA.{0,4}ES DO LOCAL|DADOS DOS? PRODUTOS?)/i;

// a chave de acesso: UF, ano e mês, o CNPJ de quem emitiu (com letras também), modelo, série,
// número, código e o dígito
const CHAVE_ACESSO_NF = /^\d{6}[0-9A-Z]{12}\d{26}$/;


// os CNPJs e CPFs certos de um pedaço do texto, sem a máscara, na ordem: o CNPJ com a máscara (com
// letras também), o CPF com a máscara e o CNPJ só de números, sozinho (não um pedaço de outro número)
function documentosDoTexto(texto){

    const achados = [];

    const procurar = (regra, grupo) => {

        for(const achou of String(texto).matchAll(regra)){

            achados.push({ onde: achou.index + achou[0].length - achou[grupo].length, documento: documentoSemPontuacao(achou[grupo]) });
        }
    };

    procurar(/[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}/gi, 0);

    procurar(/\d{3}\.\d{3}\.\d{3}-\d{2}/g, 0);

    procurar(/(^|[^0-9A-Z])(\d{14})(?![0-9A-Z])/gi, 2);

    return achados.filter(achado => documentoValido(achado.documento)).sort((a, b) => a.onde - b.onde).map(achado => achado.documento);
}


// a chave de acesso (44 letras e números, com o dígito do fim certo) num dos pedaços do texto; ""
function chaveAcessoNf(textos){

    for(const texto of textos){

        const corrido = documentoSemPontuacao(texto);

        for(let inicio = 0; inicio + 44 <= corrido.length; inicio++){

            const chave = corrido.slice(inicio, inicio + 44);

            if(CHAVE_ACESSO_NF.test(chave) && digitoModulo11(chave.slice(0, 43)) === Number(chave[43])) return chave;
        }
    }

    return "";
}


// o CNPJ (ou CPF) do destinatário, com a máscara, nos pedaços do texto da 1ª página da NF
// ([{ texto, x, y }], na ordem do PDF, com y crescendo para baixo); "" = não achou
function cnpjDestinatarioNf(itens){

    const titulo = itens.find(item => TITULO_DESTINATARIO_NF.test(item.texto));

    if(!titulo) return "";

    // a raiz de quem emitiu (a W Rental): a dela, de qualquer filial, não é a do cliente
    const raizEmitente = chaveAcessoNf(itens.map(item => item.texto)).slice(6, 14);

    const doCliente = (documento) => !raizEmitente || documento.length !== 14 || documento.slice(0, 8) !== raizEmitente;

    const documentos = itens
        .flatMap((item, posicao) => documentosDoTexto(item.texto).map(documento => ({ documento, x: item.x, y: item.y, posicao })))
        .filter(achado => doCliente(achado.documento));

    // pela posição: embaixo do título, até o bloco seguinte, o mais perto dele
    const fim = Math.min(Infinity, ...itens.filter(item => item.y > titulo.y && BLOCOS_DEPOIS_DESTINATARIO_NF.test(item.texto)).map(item => item.y));

    const noBloco = documentos.filter(achado => achado.y > titulo.y && achado.y < fim).sort((a, b) => a.y - b.y || a.x - b.x);

    if(noBloco.length) return formatarCnpjOuCpf(noBloco[0].documento);

    // pela ordem do texto: o primeiro depois do título, antes do bloco seguinte
    const posicaoTitulo = itens.indexOf(titulo);

    const posicaoFim = itens.findIndex((item, posicao) => posicao > posicaoTitulo && BLOCOS_DEPOIS_DESTINATARIO_NF.test(item.texto));

    const depois = documentos.find(achado => achado.posicao >= posicaoTitulo && (posicaoFim < 0 || achado.posicao < posicaoFim));

    return depois ? formatarCnpjOuCpf(depois.documento) : "";
}


// os pedaços do texto da 1ª página, com a posição na página de pé (y crescendo para baixo, também
// na página virada)
async function itensTextoNf(documento){

    const pagina = await documento.getPage(1);

    const tela = pagina.getViewport({ scale: 1 });

    const { items } = await pagina.getTextContent();

    return items.filter(item => String(item.str || "").trim()).map(item => {

        const [x, y] = tela.convertToViewportPoint(item.transform[4], item.transform[5]);

        return { texto: item.str, x, y };
    });
}


// o CNPJ (ou CPF) do cliente na NF em PDF (Blob ou File), com a máscara; "" = não achou ou não abriu
// (não é PDF, sem internet para baixar o leitor...)
async function lerCnpjDaNf(arquivo){

    let documento = null;

    try{

        documento = await abrirPdf(arquivo, { disableFontFace: true });

        return cnpjDestinatarioNf(await itensTextoNf(documento));

    }catch(erro){

        console.warn("[NF] Não deu para ler o CNPJ da NF:", erro?.message || erro);

        return "";

    }finally{

        documento?.destroy();
    }
}
