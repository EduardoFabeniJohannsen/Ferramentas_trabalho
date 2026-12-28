// ======================================
// AGENDA - AS FOTOS QUE VÃO NO EMAIL DE CONFIRMAÇÃO
// ======================================
// Na janela das confirmações do ✉️ (de entrega, de coleta e de troca: agenda-email-confirmacao.js), cada foto do sistema ganha o ✉️ No email: as marcadas aparecem na prévia, embaixo do texto, e vão junto no 📋 Copiar email, para colar no Outlook de uma vez, sem print. Já vêm marcadas a foto da máquina no cliente (entrega e troca: descarregando a máquina que vai; coleta e troca: carregando a que volta) e, na entrega e na troca, o 📝 canhoto, quando tem uma só de cada; com mais de uma, o usuário marca qual. A foto vai inteira; o canhoto assinado na tela com a NF (a página inteira) vai só a parte do canhoto, de cima até a linha tracejada do corte (sem achar a linha, vai inteiro). No email, cada foto fica no máximo com LARGURA_FOTO_EMAIL de largura e ALTURA_FOTO_EMAIL de altura, com a resolução dela.
//
// A foto vai no HTML copiado como data: (a imagem dentro do próprio email). O 📋 Copiar de cada
// foto continua, para colar à parte se o Outlook não aceitar.


const LARGURA_FOTO_EMAIL = configuracao("LARGURA_FOTO_EMAIL");

const ALTURA_FOTO_EMAIL = configuracao("ALTURA_FOTO_EMAIL");

// a página da NF é em pé: mais alta que larga em tanto (o canhoto feito pelo site é deitado)
const PROPORCAO_PAGINA_NF = 1.2;

// a linha do corte fica no tanto de cima da página
const PARTE_CORTE_NF = 0.35;

// um ponto mais escuro que isso (a média das cores, 0 a 255) é tinta
const TOM_CORTE_NF = 190;

// as fotos do agendamento aberto (sem os PDFs), na ordem da galeria
let fotosDoEmail = [];

// os ids das marcadas; null = ainda não leu as fotos (ao ler, as que já vêm marcadas)
let marcadasEmail = null;

// caminho -> a promessa da imagem pronta para o email ({ dataUrl, url, largura, altura })
const imagensEmail = new Map();


// a janela abriu de novo: as fotos são lidas outra vez
function limparFotosEmail(){

    fotosDoEmail = [];

    marcadasEmail = null;
}


// a foto da máquina no cliente: entrega, descarregando a que vai; coleta, carregando a que volta
// (só a coleta com outra máquina na mesma viagem tem a "volta"); troca, as duas
function momentosDoEmail(item, tipo){

    if(tipo === "troca") return ["descarga", "carga-volta"];

    if(tipo === "coleta") return [TIPOS_COM_RECOLHA.includes(item.tipo) ? "carga-volta" : "carga"];

    return ["descarga"];
}


// as que já vêm marcadas: de cada momento no cliente e do canhoto, a única que tiver
function marcadasPadraoEmail(fotos, item, tipo){

    const grupos = momentosDoEmail(item, tipo).map(marca => fotos.filter(foto => foto.tipo === "maquina" && marcaDaFoto(foto) === marca));

    if(comNfRemessa(tipo)) grupos.push(fotos.filter(foto => foto.tipo === "canhoto"));

    return new Set(grupos.filter(grupo => grupo.length === 1).map(([foto]) => foto.id));
}


// chamada quando as fotos da janela chegam (agenda-fotos.js): marca e põe o ✉️ em cada uma
function prepararFotosEmail(item, fotos, galeria){

    fotosDoEmail = (fotos || []).filter(foto => !ehPdf(foto));

    const existem = new Set(fotosDoEmail.map(foto => foto.id));

    marcadasEmail = marcadasEmail
        ? new Set([...marcadasEmail].filter(id => existem.has(id)))
        : marcadasPadraoEmail(fotosDoEmail, item, tipoConfirmacao);

    galeria?.querySelectorAll(".foto-entrega").forEach(cartao => {

        const foto = fotosDoEmail.find(outra => String(outra.id) === cartao.dataset.id);

        if(foto) cartao.prepend(caixaFotoEmail(foto));
    });

    desenharConfirmacao();
}


function caixaFotoEmail(foto){

    const rotulo = criar("label", "marcar-foto-email");

    const caixa = criar("input");

    caixa.type = "checkbox";

    caixa.checked = !!marcadasEmail?.has(foto.id);

    caixa.addEventListener("change", () => marcarFotoEmail(foto.id, caixa.checked));

    rotulo.title = foto.tipo === "canhoto" ? "Vai junto no 📋 Copiar email (só a parte do canhoto)" : "Vai junto no 📋 Copiar email";

    rotulo.append(caixa, " ✉️ No email");

    return rotulo;
}


function marcarFotoEmail(id, ligada){

    if(!marcadasEmail) marcadasEmail = new Set();

    if(ligada) marcadasEmail.add(id);

    else marcadasEmail.delete(id);

    desenharConfirmacao();
}


// as marcadas, na ordem da galeria (a máquina antes, o canhoto depois)
function fotosMarcadasEmail(){

    return fotosDoEmail.filter(foto => marcadasEmail?.has(foto.id));
}


// ======================================
// A IMAGEM DO EMAIL (O CANHOTO RECORTADO)
// ======================================

// a faixa do canhoto na página inteira da NF: { topo, fundo } em px, de cima (sem a margem branca)
// até a linha tracejada do corte; null = não é a página inteira ou não achou a linha
function recorteDoCanhoto(canvas){

    const largura = canvas.width;

    if(canvas.height < largura * PROPORCAO_PAGINA_NF) return null;

    const linhas = Math.round(canvas.height * PARTE_CORTE_NF);

    const { data } = canvas.getContext("2d").getImageData(0, 0, largura, linhas);

    // a linha y: quanto dela tem tinta, em quantos trechos e de onde até onde
    const linha = (y) => {

        let tinta = 0, trechos = 0, antes = false, primeiro = -1, ultimo = -1;

        for(let x = 0; x < largura; x++){

            const i = (y * largura + x) * 4;

            const escuro = (data[i] + data[i + 1] + data[i + 2]) / 3 < TOM_CORTE_NF;

            if(escuro){ tinta++; ultimo = x; if(primeiro < 0) primeiro = x; if(!antes) trechos++; }

            antes = escuro;
        }

        return { parte: tinta / largura, trechos, extensao: primeiro < 0 ? 0 : (ultimo - primeiro) / largura };
    };

    const limpa = (y) => linha(y).parte < 0.03;

    // o tracejado: de ponta a ponta, em muitos trechos, metade tinta, e fino (em cima e embaixo, branco)
    const corte = (y) => { const l = linha(y); return l.extensao > 0.8 && l.trechos >= 15 && l.parte > 0.2 && l.parte < 0.85 && limpa(y - 3) && limpa(y + 3); };

    for(let y = 3; y < linhas - 3; y++){

        if(!corte(y)) continue;

        let topo = 0;

        while(topo < y && linha(topo).parte < 0.005) topo++;

        return topo < y - 3 ? { topo: Math.max(0, topo - 8), fundo: y - 2 } : null;
    }

    return null;
}


function dataUrlDoBlob(blob){

    return new Promise((ok, falha) => {

        const leitor = new FileReader();

        leitor.onload = () => ok(leitor.result);

        leitor.onerror = () => falha(leitor.error);

        leitor.readAsDataURL(blob);
    });
}


async function prepararImagemEmail(foto){

    const { blob, url } = await arquivoDaFoto(foto.caminho);

    const imagem = await carregarImagem(url);

    const pagina = imagemNoCanvas(imagem, imagem.naturalWidth, imagem.naturalHeight);

    const recorte = foto.tipo === "canhoto" ? recorteDoCanhoto(pagina) : null;

    if(!recorte){

        const tipo = String(blob.type).startsWith("image/") ? blob.type : "image/jpeg";

        return { dataUrl: await dataUrlDoBlob(new Blob([blob], { type: tipo })), url, largura: pagina.width, altura: pagina.height };
    }

    const canhoto = document.createElement("canvas");

    canhoto.width = pagina.width;

    canhoto.height = recorte.fundo - recorte.topo;

    canhoto.getContext("2d").drawImage(pagina, 0, -recorte.topo);

    const pedaco = await blobDoCanvas(canhoto, "image/jpeg", configuracao("QUALIDADE_CANHOTO"));

    return { dataUrl: await dataUrlDoBlob(pedaco), url: URL.createObjectURL(pedaco), largura: canhoto.width, altura: canhoto.height };
}


// a mesma foto prepara uma vez só (falhou: tenta de novo da próxima)
function imagemDoEmail(foto){

    if(!imagensEmail.has(foto.caminho)){

        const promessa = prepararImagemEmail(foto);

        promessa.catch(() => imagensEmail.delete(foto.caminho));

        imagensEmail.set(foto.caminho, promessa);
    }

    return imagensEmail.get(foto.caminho);
}


// o tamanho no email: cabe na largura e na altura de lá, sem aumentar a foto pequena
function tamanhoNoEmail({ largura, altura }){

    const escala = Math.min(1, LARGURA_FOTO_EMAIL / largura, ALTURA_FOTO_EMAIL / altura);

    return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}


// ======================================
// NA PRÉVIA E NO COPIAR
// ======================================

// embaixo do texto da prévia, do tamanho que fica no email
function previaFotosEmail(previa){

    const fotos = fotosMarcadasEmail();

    if(!fotos.length) return;

    const caixa = criar("div", "fotos-previa-email");

    fotos.forEach(foto => {

        const imagem = criar("img", "foto-previa-email");

        imagem.alt = TIPOS_FOTO[foto.tipo]?.rotulo || "Foto";

        caixa.appendChild(imagem);

        imagemDoEmail(foto).then(pronta => {

            const { largura, altura } = tamanhoNoEmail(pronta);

            Object.assign(imagem, { src: pronta.url, width: largura, height: altura });

        }).catch(() => imagem.replaceWith(criar("p", "foto-previa-falhou", "⚠️ Não deu para abrir uma das fotos: ela não vai no email.")));
    });

    previa.appendChild(caixa);
}


// o email com as fotos marcadas embaixo do texto, cada uma num parágrafo, depois de uma linha em
// branco; { html, fotos (quantas foram), falharam }
async function htmlComFotosEmail(html){

    const prontas = await Promise.all(fotosMarcadasEmail().map(foto => imagemDoEmail(foto).catch(() => null)));

    const fotos = prontas.filter(Boolean);

    const p = (conteudo) => `<p style="margin:0">${conteudo}</p>`;

    const imagens = fotos.map(pronta => {

        const { largura, altura } = tamanhoNoEmail(pronta);

        return p("&nbsp;") + p(`<img src="${pronta.dataUrl}" width="${largura}" height="${altura}" style="width:${largura}px;height:${altura}px" alt="">`);
    });

    return { html: html.replace(/<\/div>$/, imagens.join("") + "</div>"), fotos: fotos.length, falharam: prontas.length - fotos.length };
}
