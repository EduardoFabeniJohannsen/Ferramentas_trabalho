// ======================================
// FOTOS DAS ENTREGAS (COMUM)
// ======================================
// As fotos de cada agendamento (📷 a máquina, ao carregar e depois de descarregar, com o momento no nome do arquivo: fotos-momentos.js; 📝 o canhoto assinado; e 🚫 a foto no local do frete frustrado, que só o motorista põe), postas pelo motorista na Minhas entregas (motorista-fotos.js) ou pelo escritório no 📷 da agenda (agenda-fotos.js), e a 📄 NF de remessa (PDF ou foto, com o número dela, que vai no canhoto assinado na tela), que só o escritório põe e o motorista abre para o cliente conferir antes de assinar. Reduz a foto no aparelho antes de subir, em JPEG (a da máquina menor e mais leve; a de papel, o canhoto e a NF, maior, para a letra continuar legível; quem chama pode desenhar por cima antes, como o carimbo do motorista), guarda o arquivo no bucket privado fotos-entregas (uma pasta por agendamento) e uma linha na tabela fotos_entregas; lê, mostra em miniaturas (toque abre a inteira; o PDF baixa), baixa, copia para colar no Outlook e apaga. Sem o SQL das fotos (ou o da NF), avisa e não quebra.
//
// A imagem vem pelo próprio supabase-js (download, vira um endereço blob:), porque a CSP
// só deixa mostrar imagem do próprio site, data: e blob:. Quem pode o quê é o banco que
// diz (o SQL fica fora do repositório): quem tem a agenda vê e põe foto em qualquer
// agendamento; o motorista, só nos dele (os da Minhas entregas); apagar, só quem enviou e o admin.


const BUCKET_FOTOS = "fotos-entregas";

const TABELA_FOTOS = "fotos_entregas";

// na ordem em que aparecem; escritorio: só o 📷 da agenda põe (o motorista só abre); papel: a foto
// sai maior, para a letra continuar legível
const TIPOS_FOTO = {
    maquina: { icone: "📷", rotulo: "Fotos da máquina" },
    canhoto: { icone: "📝", rotulo: "Canhoto assinado", papel: true },
    nf: { icone: "📄", rotulo: "NF de remessa", escritorio: true, papel: true },
    // a foto no local do frete frustrado: só o motorista põe (motorista-concluir.js)
    frustrado: { icone: "🚫", rotulo: "Frete frustrado (no local)" }
};

const LADO_MAIOR_FOTO_MAQUINA = configuracao("LADO_MAIOR_FOTO_MAQUINA");

const QUALIDADE_FOTO_MAQUINA = configuracao("QUALIDADE_FOTO_MAQUINA");

const LADO_MAIOR_FOTO_PAPEL = configuracao("LADO_MAIOR_FOTO_PAPEL");

const QUALIDADE_FOTO_PAPEL = configuracao("QUALIDADE_FOTO_PAPEL");

const AVISO_SEM_SQL_FOTOS = "As fotos ainda não estão liberadas no Supabase (falta rodar o SQL das fotos).";

const AVISO_SEM_SQL_NF = "A NF ainda não está liberada no Supabase (falta rodar o SQL da NF e da assinatura).";

const LIMITE_PDF_BYTES = configuracao("LIMITE_PDF_BYTES");


// caminho -> Promise<{ blob, url }>: a mesma foto não baixa duas vezes
const arquivosFotos = new Map();

// { id, email, admin } do login, para saber em quais fotos aparece o 🗑️
let quemFotos = null;


// a tabela ou o bucket das fotos ainda não existem no banco
function faltaSqlFotos(erro){

    // a coluna do número da NF que falta também cita a tabela: é só o SQL da NF
    if(faltaSqlNf(erro)) return false;

    return faltaTabelaNoBanco(erro, TABELA_FOTOS) || /bucket not found/i.test(String(erro?.message || ""));
}


// as fotos já funcionam, mas o bucket ainda não aceita PDF, a tabela ainda não aceita o tipo nf
// ou ainda não tem a coluna do número da NF
function faltaSqlNf(erro){

    const texto = `${erro?.error || ""} ${erro?.message || ""}`;

    return /mime type .*not supported|invalid_mime_type|fotos_entregas_tipo_check/i.test(texto) ||
        (["PGRST204", "42703"].includes(erro?.code) && /numero/i.test(texto));
}


// o envio falhou por falta de internet (o arquivo continua no aparelho)
function erroDeInternet(erro){

    return /failed to fetch|network|load failed|timeout/i.test(String(erro?.message || ""));
}


function ehPdf(foto){

    return /\.pdf$/i.test(String(foto?.caminho || ""));
}


function mensagemErroFoto(erro){

    const texto = String(erro?.message || "");

    if(faltaSqlFotos(erro)) return AVISO_SEM_SQL_FOTOS;

    if(faltaSqlNf(erro)) return AVISO_SEM_SQL_NF;

    if(erroDeInternet(erro)){

        return "Sem internet: a foto não foi. Tente de novo quando tiver sinal (ela continua no aparelho).";
    }

    if(erro?.code === "42501" || /row-level security|unauthorized|permission/i.test(texto)){

        return "Sem permissão para pôr foto neste agendamento.";
    }

    return `Não deu para enviar a foto: ${texto || "motivo desconhecido"}`;
}


async function prepararQuemFotos(){

    if(quemFotos) return quemFotos;

    let id = "";

    let email = "";

    let admin = false;

    try{

        const { data } = await supabaseClient.auth.getSession();

        id = data?.session?.user?.id || "";

        email = data?.session?.user?.email || "";

        admin = await ehAdmin();

    }catch(erro){

        console.warn("[fotos] Não deu para saber quem está no login:", erro);
    }

    quemFotos = { id, email, admin };

    return quemFotos;
}


function podeApagarFoto(foto){

    return !!quemFotos && (quemFotos.admin || (!!foto.usuario && foto.usuario === quemFotos.id));
}


// ======================================
// LER, ENVIAR E APAGAR
// ======================================

// as fotos dos agendamentos (ids) ou as criadas desde a data (desde, AAAA-MM-DD)
async function lerFotosEntregas({ ids, desde } = {}){

    if(ids && !ids.length) return [];

    return lerTodasAsLinhas(() => {

        let consulta =
            supabaseClient
                .from(TABELA_FOTOS)
                // tudo: o numero (da NF) só existe depois do SQL da NF
                .select("*");

        if(ids) consulta = consulta.in("agendamento_id", ids);

        if(desde) consulta = consulta.gte("criado_em", desde);

        return consulta.order("id");
    });
}


// id do agendamento -> [fotos], na ordem em que chegaram
function fotosPorAgendamento(fotos){

    const mapa = new Map();

    fotos.forEach(foto => {

        const id = Number(foto.agendamento_id);

        if(!mapa.has(id)) mapa.set(id, []);

        mapa.get(id).push(foto);
    });

    return mapa;
}


// reduz (o PDF sobe como está), sobe o arquivo e grava a linha; a linha que não entrou leva o
// arquivo junto. opcoes: { desenhar(canvas) (por cima da foto, antes de virar JPEG), pronta: true
// (já reduzida por quem chama: sobe como está), numero (o da NF, que vai no canhoto assinado na tela),
// marca (um pedaço a mais no nome do arquivo: "tela" no canhoto assinado na tela, 1/canhoto-tela-...) }
async function enviarFotoEntrega(agendamentoId, tipo, arquivo, opcoes = {}){

    const pdf = arquivo.type === "application/pdf";

    if(pdf && arquivo.size > LIMITE_PDF_BYTES) throw new Error(`o PDF passa de ${textoConfiguracao("LIMITE_PDF_BYTES")}`);

    const foto = pdf || opcoes.pronta ? arquivo : await reduzirFoto(arquivo, opcoes.desenhar, TIPOS_FOTO[tipo]?.papel === true);

    const sorteio = Math.random().toString(36).slice(2, 8);

    const caminho = `${agendamentoId}/${tipo}${opcoes.marca ? `-${opcoes.marca}` : ""}-${Date.now()}-${sorteio}.${pdf ? "pdf" : "jpg"}`;

    const { error: erroArquivo } =
        await supabaseClient
            .storage
            .from(BUCKET_FOTOS)
            .upload(caminho, foto, { contentType: pdf ? "application/pdf" : "image/jpeg", upsert: false });

    if(erroArquivo) throw erroArquivo;

    const { data, error } =
        await supabaseClient
            .from(TABELA_FOTOS)
            .insert({ agendamento_id: agendamentoId, tipo, caminho, ...(opcoes.numero ? { numero: opcoes.numero } : {}) })
            .select()
            .single();

    if(error){

        await supabaseClient.storage.from(BUCKET_FOTOS).remove([caminho]).catch(() => {});

        throw error;
    }

    arquivosFotos.set(caminho, Promise.resolve({ blob: foto, url: URL.createObjectURL(foto) }));

    const quem = await prepararQuemFotos();

    return { usuario: quem.id, email: quem.email, criado_em: new Date().toISOString(), ...data, agendamento_id: agendamentoId, tipo, caminho };
}


// sai do banco e do bucket; o banco diz não (0 linhas) para quem não enviou nem é admin
async function apagarFotoEntrega(foto){

    const { data, error } =
        await supabaseClient
            .from(TABELA_FOTOS)
            .delete()
            .eq("id", foto.id)
            .select("id");

    if(error) throw error;

    if(!data?.length) throw new Error("Só quem enviou a foto (ou o admin) pode apagar");

    const { error: erroArquivo } = await supabaseClient.storage.from(BUCKET_FOTOS).remove([foto.caminho]);

    if(erroArquivo) console.warn("[fotos] A foto saiu da lista, mas o arquivo ficou no bucket:", erroArquivo);

    arquivosFotos.get(foto.caminho)?.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {});

    arquivosFotos.delete(foto.caminho);
}


// ======================================
// A IMAGEM (REDUZIR, MOSTRAR, COPIAR, BAIXAR)
// ======================================

function carregarImagem(url){

    return new Promise((ok, falha) => {

        const imagem = new Image();

        imagem.onload = () => ok(imagem);

        imagem.onerror = () => falha(new Error("Não deu para abrir a imagem (formato não aceito?)"));

        imagem.src = url;
    });
}


// o fundo branco: PNG transparente não fica preto no JPEG
function imagemNoCanvas(imagem, largura, altura){

    const canvas = document.createElement("canvas");

    canvas.width = largura;

    canvas.height = altura;

    const contexto = canvas.getContext("2d");

    contexto.fillStyle = "#ffffff";

    contexto.fillRect(0, 0, largura, altura);

    contexto.drawImage(imagem, 0, 0, largura, altura);

    return canvas;
}


function blobDoCanvas(canvas, tipo, qualidade){

    return new Promise((ok, falha) => {

        canvas.toBlob(blob => blob ? ok(blob) : falha(new Error("Não deu para preparar a foto")), tipo, qualidade);
    });
}


// em JPEG, com o lado maior e a qualidade da foto da máquina ou, com papel, da de papel (a foto
// menor não aumenta); desenhar(canvas) vai por cima
async function reduzirFoto(arquivo, desenhar, papel = false){

    const ladoMaior = papel ? LADO_MAIOR_FOTO_PAPEL : LADO_MAIOR_FOTO_MAQUINA;

    const url = URL.createObjectURL(arquivo);

    try{

        const imagem = await carregarImagem(url);

        const escala = Math.min(1, ladoMaior / Math.max(imagem.naturalWidth, imagem.naturalHeight));

        const largura = Math.max(1, Math.round(imagem.naturalWidth * escala));

        const altura = Math.max(1, Math.round(imagem.naturalHeight * escala));

        const canvas = imagemNoCanvas(imagem, largura, altura);

        if(desenhar) desenhar(canvas);

        return await blobDoCanvas(canvas, "image/jpeg", papel ? QUALIDADE_FOTO_PAPEL : QUALIDADE_FOTO_MAQUINA);

    }finally{

        URL.revokeObjectURL(url);
    }
}


function arquivoDaFoto(caminho){

    if(!arquivosFotos.has(caminho)){

        const promessa = (async () => {

            const { data, error } = await supabaseClient.storage.from(BUCKET_FOTOS).download(caminho);

            if(error || !data) throw error || new Error("Foto vazia");

            return { blob: data, url: URL.createObjectURL(data) };
        })();

        // falhou: tenta de novo da próxima vez
        promessa.catch(() => arquivosFotos.delete(caminho));

        arquivosFotos.set(caminho, promessa);
    }

    return arquivosFotos.get(caminho);
}


// a área de transferência só aceita PNG
async function pngDaFoto(caminho){

    const { url } = await arquivoDaFoto(caminho);

    const imagem = await carregarImagem(url);

    return blobDoCanvas(imagemNoCanvas(imagem, imagem.naturalWidth, imagem.naturalHeight), "image/png");
}


async function copiarFotoEntrega(foto){

    try{

        if(!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("navegador sem copiar imagem");

        // a promessa vai direto no ClipboardItem: o navegador guarda o clique enquanto a foto prepara
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngDaFoto(foto.caminho) })]);

        mostrarToast("Foto copiada: cole no Outlook (Ctrl+V)");

    }catch(erro){

        console.error("[fotos] Falha ao copiar a foto:", erro);

        mostrarToast("Não deu para copiar a foto: use o ⬇️ Baixar", true);
    }
}


async function baixarFotoEntrega(foto){

    try{

        const { url } = await arquivoDaFoto(foto.caminho);

        const link = criar("a");

        link.href = url;

        link.download = ehPdf(foto) ? `nf-${foto.agendamento_id}-${foto.id}.pdf` : `foto-${foto.agendamento_id}-${foto.tipo}-${foto.id}.jpg`;

        document.body.appendChild(link);

        link.click();

        link.remove();

    }catch(erro){

        console.error("[fotos] Falha ao baixar a foto:", erro);

        mostrarToast("Não deu para baixar a foto: confira a internet", true);
    }
}


// ======================================
// A GALERIA
// ======================================

// "joao · 24/12 14:32" (o e-mail inteiro fica no title)
function legendaFoto(foto){

    const quem = String(foto.email || "").split("@")[0];

    const quando = foto.criado_em
        ? new Date(foto.criado_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "")
        : "";

    const numero = foto.tipo === "nf" && foto.numero ? `Nº ${foto.numero}` : "";

    return [numero, quem, quando].filter(Boolean).join(" · ");
}


function botaoFoto(texto, titulo, acao, classe = ""){

    const botao = criar("button", `btn-foto ${classe}`.trim(), texto);

    botao.type = "button";

    botao.title = titulo;

    botao.addEventListener("click", acao);

    return botao;
}


// o PDF não tem miniatura: o quadro baixa o arquivo (o celular abre no leitor de PDF)
function miniaturaPdf(foto, link){

    link.removeAttribute("target");

    link.download = `nf-${foto.agendamento_id}-${foto.id}.pdf`;

    link.title = "Baixar e abrir a NF (PDF)";

    link.classList.add("arquivo-pdf");

    link.appendChild(criar("span", "icone-pdf", "📄"));

    link.appendChild(criar("span", "rotulo-pdf", foto.numero ? `Abrir a NF nº ${foto.numero}` : "Abrir a NF (PDF)"));
}


function cartaoFoto(foto, opcoes){

    const cartao = criar("figure", "foto-entrega");

    cartao.dataset.id = foto.id;

    const link = criar("a", "abrir-foto");

    link.target = "_blank";

    link.rel = "noopener";

    link.title = "Abrir a foto inteira";

    const imagem = criar("img", "miniatura-foto");

    imagem.alt = TIPOS_FOTO[foto.tipo]?.rotulo || "Foto";

    if(ehPdf(foto)) miniaturaPdf(foto, link);

    else link.appendChild(imagem);

    cartao.appendChild(link);

    arquivoDaFoto(foto.caminho)
        .then(({ url }) => { if(!ehPdf(foto)) imagem.src = url; link.href = url; })
        .catch(() => {
            cartao.classList.add("foto-falhou");
            imagem.alt = navigator.onLine === false ? "📴 Sem internet: a foto aparece quando a conexão voltar" : "Não deu para abrir a foto";
        });

    const legenda = criar("figcaption", "legenda-foto", legendaFoto(foto));

    legenda.title = foto.email || "";

    cartao.appendChild(legenda);

    const botoes = criar("div", "botoes-foto");

    if(opcoes.copiar && !ehPdf(foto)) botoes.appendChild(botaoFoto("📋 Copiar", "Copiar a foto para colar no Outlook", () => copiarFotoEntrega(foto), "btn-copiar-foto"));

    botoes.appendChild(botaoFoto("⬇️", ehPdf(foto) ? "Baixar a NF (para anexar no Outlook)" : "Baixar a foto", () => baixarFotoEntrega(foto), "btn-baixar-foto"));

    if(opcoes.aoApagar && podeApagarFoto(foto)){

        botoes.appendChild(botaoFoto("🗑️", foto.tipo === "nf" ? "Apagar a NF" : "Apagar a foto", () => opcoes.aoApagar(foto), "btn-apagar-foto"));
    }

    cartao.appendChild(botoes);

    return cartao;
}


// um bloco por tipo (só os que têm foto; a máquina, um por momento: gruposFotosEntrega, em
// fotos-momentos.js). opcoes: { copiar: true (📋, para o Outlook), aoApagar(foto) (o 🗑️, nas
// fotos que o login pode apagar), momentos (os do agendamento: momentosDoAgendamento) }
function galeriaFotosEntrega(fotos, opcoes = {}){

    const galeria = criar("div", "galeria-fotos");

    gruposFotosEntrega(fotos, opcoes.momentos).forEach(({ tipo, marca, titulo, fotos: doGrupo }) => {

        const grupo = criar("div", "grupo-fotos");

        grupo.dataset.tipo = tipo;

        if(marca) grupo.dataset.marca = marca;

        grupo.appendChild(criar("h4", "titulo-grupo-fotos", `${titulo} (${doGrupo.length})`));

        const lista = criar("div", "lista-fotos");

        doGrupo.forEach(foto => lista.appendChild(cartaoFoto(foto, opcoes)));

        grupo.appendChild(lista);

        galeria.appendChild(grupo);
    });

    return galeria;
}
