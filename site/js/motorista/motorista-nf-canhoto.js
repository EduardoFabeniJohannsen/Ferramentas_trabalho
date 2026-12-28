// ======================================
// MINHAS ENTREGAS - A NF NA ASSINATURA
// ======================================
// A NF de remessa que o escritório pôs, no ✍️ Assinar na tela: baixa, desenha a 1ª página (PDF, pelo pdf.js; foto, como está) na largura do canhoto (LARGURA_CANHOTO) e mostra no painel, para o cliente conferir, já com a assinatura, a data e o nome no canhoto enquanto ele assina (os quadros em amarelo antes de assinar; tocar na NF abre o PDF inteiro). No PDF, acha os quadros do canhoto: a DATA DE RECEBIMENTO e a IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR (pelo texto do PDF; a borda de cada quadro, pelas linhas da página desenhada), e o pedaço do quadro da assinatura ao lado do título, onde ela cabe maior. É neles que a assinatura é carimbada (motorista-canhoto.js). Foto da NF, PDF escaneado ou sem esses textos: sem quadros, e o canhoto sai feito pelo site. Sem internet, a NF não abre e o canhoto também sai feito pelo site.
//
// Cada NF preparada: { nota (a linha da foto), numero, pagina (o canvas da 1ª página), quadros
// ({ data, assinatura, aoLado }, cada um { x, y, largura, altura } na página, ou null) }.


// a linha que separa os quadros: um ponto mais escuro que isso (0 a 255) é tinta
const TOM_LINHA_NF = 170;

// a linha conta como linha com tinta em tanta parte do caminho (o tracejado do corte não conta)
const PARTE_LINHA_NF = 0.8;

// as NFs do painel aberto: a promessa (nunca falha: a que não abriu fica de fora)
let nfsAssinatura = Promise.resolve([]);

// as que abriram, na ordem das notas, para a prévia (vazio enquanto abrem)
let nfsProntasAssinatura = [];

// cada abertura do painel conta uma vez: a NF que chega depois de fechar (ou de abrir outra) não vale
let vezNfsAssinatura = 0;


// ======================================
// ABRIR A NF
// ======================================

// a 1ª página do PDF desenhada e os textos dela ({ texto, x, y (a base da letra), largura, altura })
async function paginaDoPdfNf(blob){

    const documento = await abrirPdf(blob);

    try{

        const pagina = await documento.getPage(1);

        const viewport = pagina.getViewport({ scale: LARGURA_CANHOTO / pagina.getViewport({ scale: 1 }).width });

        const canvas = document.createElement("canvas");

        canvas.width = Math.round(viewport.width);

        canvas.height = Math.round(viewport.height);

        const contexto = canvas.getContext("2d");

        contexto.fillStyle = "#ffffff";

        contexto.fillRect(0, 0, canvas.width, canvas.height);

        await pagina.render({ canvasContext: contexto, viewport }).promise;

        const textos = (await pagina.getTextContent()).items
            .filter(item => String(item.str || "").trim())
            .map(item => {

                const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);

                return { texto: item.str, x, y, largura: item.width * viewport.scale, altura: Math.hypot(item.transform[2], item.transform[3]) * viewport.scale };
            });

        return { pagina: canvas, textos };

    }finally{

        documento.destroy();
    }
}


// a foto da NF na largura do canhoto
async function paginaDaFotoNf(url){

    const imagem = await carregarImagem(url);

    const escala = LARGURA_CANHOTO / imagem.naturalWidth;

    return imagemNoCanvas(imagem, LARGURA_CANHOTO, Math.round(imagem.naturalHeight * escala));
}


async function prepararNf(nota, numero){

    const { blob, url } = await arquivoDaFoto(nota.caminho);

    if(!ehPdf(nota)) return { nota, numero, pagina: await paginaDaFotoNf(url), quadros: null };

    const { pagina, textos } = await paginaDoPdfNf(blob);

    return { nota, numero, pagina, quadros: quadrosDoCanhoto(pagina, textos) };
}


// abre as NFs da entrega (com o tempo limite das leituras); a que não abre fica de fora
function prepararNfsAssinatura(notas, numeros){

    const vez = ++vezNfsAssinatura;

    nfsProntasAssinatura = [];

    const promessas = notas.map((nota, posicao) =>
        comTempoLimite(prepararNf(nota, String(nota.numero || numeros[posicao] || numeros[0] || "").trim()), TEMPO_LIMITE_CARGA_MS)
            .catch(erro => { console.warn("[motorista] A NF não abriu na assinatura:", erro); return null; })
    );

    nfsAssinatura = Promise.all(promessas).then(nfs => {

        const prontas = nfs.filter(Boolean);

        if(vez === vezNfsAssinatura) nfsProntasAssinatura = prontas;

        return prontas;
    });

    return nfsAssinatura;
}


// o painel fechou: a NF que ainda está abrindo não entra em lugar nenhum
function esquecerNfsAssinatura(){

    vezNfsAssinatura++;

    nfsProntasAssinatura = [];

    nfsAssinatura = Promise.resolve([]);

    $("previaNfAssinatura").replaceChildren();
}


// ======================================
// OS QUADROS DO CANHOTO
// ======================================

// os textos juntos por linha (mesma altura), da esquerda para a direita, com onde cada um começa
function linhasDeTextoNf(textos){

    const linhas = [];

    [...textos].sort((a, b) => a.y - b.y || a.x - b.x).forEach(item => {

        const linha = linhas.find(l => Math.abs(l.y - item.y) < Math.max(2, item.altura * 0.5));

        if(linha) linha.itens.push(item);

        else linhas.push({ y: item.y, itens: [item] });
    });

    return linhas.map(({ y, itens }) => {

        let texto = "";

        const partes = itens.sort((a, b) => a.x - b.x).map(item => {

            const inicio = texto ? texto.length + 1 : 0;

            texto = texto ? `${texto} ${semAcento(item.texto).toUpperCase()}` : semAcento(item.texto).toUpperCase();

            return { inicio, fim: texto.length, item };
        });

        return { y, texto, partes };
    });
}


// onde o texto aparece: { x, fim (onde acaba), y (a base da letra), altura }, ou null
function acharTextoNf(linhas, regra){

    for(const linha of linhas){

        const achou = regra.exec(linha.texto);

        if(!achou) continue;

        // a posição dentro de cada pedaço, pela proporção das letras
        const ponto = (indice) => {

            const parte = linha.partes.find(p => indice >= p.inicio && indice <= p.fim) || linha.partes[linha.partes.length - 1];

            const proporcao = Math.min(1, (indice - parte.inicio) / Math.max(1, parte.fim - parte.inicio));

            return { x: parte.item.x + parte.item.largura * proporcao, altura: parte.item.altura };
        };

        const inicio = ponto(achou.index);

        return { x: inicio.x, fim: ponto(achou.index + achou[0].length).x, y: linha.y, altura: inicio.altura };
    }

    return null;
}


// a tinta da página numa faixa de linhas: tinta(x, y) diz se o ponto é escuro
function tintaDaPagina(pagina, de, ate){

    const topo = Math.max(0, Math.floor(de));

    const altura = Math.max(1, Math.min(pagina.height, Math.ceil(ate)) - topo);

    const { data } = pagina.getContext("2d").getImageData(0, topo, pagina.width, altura);

    return (x, y) => {

        const linha = Math.round(y) - topo;

        const coluna = Math.round(x);

        if(linha < 0 || linha >= altura || coluna < 0 || coluna >= pagina.width) return false;

        const i = (linha * pagina.width + coluna) * 4;

        return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11 < TOM_LINHA_NF;
    };
}


// a 1ª linha, de "de" para "ate" (para baixo, para a direita ou, com ate < de, ao contrário), com
// tinta em quase todo o caminho
function acharLinhaNf(tinta, de, ate, caminho){

    const passo = ate >= de ? 1 : -1;

    for(let posicao = Math.round(de); passo > 0 ? posicao <= ate : posicao >= ate; posicao += passo){

        const pontos = caminho(posicao);

        if(pontos.filter(([x, y]) => tinta(x, y)).length >= pontos.length * PARTE_LINHA_NF) return posicao;
    }

    return null;
}


// os pontos de um caminho reto, de 3 em 3
function pontosNf(de, ate, fixo, deitado){

    const pontos = [];

    for(let andar = de; andar <= ate; andar += 3) pontos.push(deitado ? [andar, fixo] : [fixo, andar]);

    return pontos;
}


// os quadros da data e da assinatura (dentro das bordas, embaixo do título de cada um) e, no da
// assinatura, o pedaço ao lado do título (aoLado: da borda de cima à de baixo, onde a assinatura
// cabe maior), ou null
function quadrosDoCanhoto(pagina, textos){

    const linhas = linhasDeTextoNf(textos);

    const data = acharTextoNf(linhas, /DATA\s+D[EO]\s+RECEBIMENTO/);

    const assinatura = acharTextoNf(linhas, /(IDENTIFICACAO\s+E\s+)?ASSINATURA\s+D[OE]\s+RECEBEDOR/);

    // os dois títulos na mesma faixa, a data antes
    if(!data || !assinatura || data.x >= assinatura.x || Math.abs(data.y - assinatura.y) > data.altura * 3) return null;

    const topo = Math.max(data.y, assinatura.y) + data.altura * 0.4;

    const tinta = tintaDaPagina(pagina, topo - data.altura * 8, topo + data.altura * 12);

    // em cima: a borda de cima do quadro da assinatura, sobre o título (acima dos acentos); sem
    // borda, um pouco acima do título
    const cima = acharLinhaNf(tinta, assinatura.y - assinatura.altura * 1.1, assinatura.y - assinatura.altura * 6,
        y => pontosNf(assinatura.x, assinatura.fim, y, true)) ?? assinatura.y - assinatura.altura * 1.5;

    // embaixo: a borda de baixo do quadro da data; sem borda, uns três títulos de altura
    const fundo = acharLinhaNf(tinta, topo + 4, topo + data.altura * 10, y => pontosNf(data.x + 2, assinatura.x - 4, y, true)) ?? topo + data.altura * 3.5;

    const empe = x => pontosNf(topo + 3, fundo - 3, x, false);

    // a borda entre os dois quadros e a do fim do quadro da assinatura (sem ela, o fim da página)
    const divisa = acharLinhaNf(tinta, data.fim + 2, assinatura.x - 1, empe) ?? assinatura.x - 4;

    const direita = acharLinhaNf(tinta, assinatura.fim + 4, pagina.width - 1, empe) ?? pagina.width - data.altura * 2;

    const folga = Math.max(3, data.altura * 0.3);

    const quadro = (x1, x2) => ({ x: x1 + folga, y: topo + folga * 0.5, largura: x2 - x1 - folga * 2, altura: fundo - topo - folga });

    const fimTitulo = assinatura.fim + folga * 2;

    return {
        data: quadro(data.x - folga * 0.5, divisa),
        assinatura: quadro(assinatura.x - folga * 0.5, direita),
        aoLado: { x: fimTitulo, y: cima + folga, largura: Math.max(0, direita - folga - fimTitulo), altura: fundo - cima - folga * 1.5 }
    };
}


// ======================================
// A PRÉVIA NO PAINEL
// ======================================

// um quadro por NF (enquanto abre: o aviso); tocar abre a NF inteira (no leitor de PDF do celular)
async function mostrarPreviasNf(notas, numeros){

    const area = $("previaNfAssinatura");

    area.replaceChildren(...(notas.length ? [criar("p", "aviso-previa-nf", "📄 Abrindo a NF...")] : []));

    const vez = vezNfsAssinatura + 1;

    const nfs = await prepararNfsAssinatura(notas, numeros);

    // o painel fechou ou abriu outra entrega enquanto a NF abria; sem NF, nada a mostrar
    if(vez !== vezNfsAssinatura || !notas.length) return;

    area.replaceChildren(...nfs.map(nf => {

        const previa = criar("canvas", "previa-nf");

        previa.width = nf.pagina.width;

        previa.height = nf.pagina.height;

        previa.title = "Tocar abre a NF inteira";

        previa.addEventListener("click", () => baixarFotoEntrega(nf.nota));

        return previa;
    }));

    if(nfs.length < notas.length){

        area.appendChild(criar("p", "aviso-previa-nf erro", "📄 Não deu para abrir a NF aqui (sem internet?): use o 📄 Abrir a NF. O canhoto sai feito pelo site."));
    }

    desenharPreviasNf();
}


// a NF com a assinatura como vai ficar; antes de assinar, os quadros em amarelo
function desenharPreviasNf(){

    const previas = [...document.querySelectorAll("#previaNfAssinatura .previa-nf")];

    previas.forEach((previa, posicao) => {

        const nf = nfsProntasAssinatura[posicao];

        if(!nf) return;

        const contexto = previa.getContext("2d");

        contexto.drawImage(nf.pagina, 0, 0);

        if(!nf.quadros) return;

        if(tracosAssinatura) return carimbarCanhotoNf(contexto, nf.quadros, dadosDoCanhoto());

        contexto.fillStyle = "rgba(250, 204, 21, 0.35)";

        const { data, assinatura, aoLado } = nf.quadros;

        [data, assinatura].forEach(q => contexto.fillRect(q.x, q.y, q.largura, q.altura));

        // ao lado do título, só o que fica acima do quadro da assinatura (o resto já está pintado)
        if(aoLado) contexto.fillRect(aoLado.x, aoLado.y, aoLado.largura, assinatura.y - aoLado.y);
    });
}
