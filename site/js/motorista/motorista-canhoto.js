// ======================================
// MINHAS ENTREGAS - O CANHOTO ASSINADO (as imagens que sobem)
// ======================================
// As imagens do ✍️ Assinar na tela, com a assinatura em azul de caneta (só o pedaço assinado do quadro). Com a NF em PDF e os quadros do canhoto achados (motorista-nf-canhoto.js): a 1ª página da NF, como o canhoto de papel, com a data e a hora no quadro da DATA DE RECEBIMENTO e a assinatura, o nome e o CPF no da IDENTIFICAÇÃO E ASSINATURA DO RECEBEDOR, uma imagem por NF. Sem isso (NF em foto, PDF escaneado, NF que não abriu, sem internet): o canhoto feito pelo site (o recebimento dos equipamentos da NF de remessa, sempre com o número dela, a máquina, o cliente e o local, quem recebeu e a assinatura). Embaixo de todas, o carimbo do dia, da hora e do local (motorista-carimbo.js).
//
// dados (o dadosDoCanhoto do motorista-assinatura.js): { quando (Date), nome, cpf, assinatura
// (o canvas recortado e azul, ou null) }.


const LARGURA_CANHOTO = configuracao("LARGURA_CANHOTO");

const MARGEM_CANHOTO = 48;

// a assinatura no canhoto feito pelo site: no máximo esta altura (a largura acompanha)
const ALTURA_MAXIMA_ASSINATURA = 360;

// espaço em branco embaixo para o carimbo (até duas linhas)
const ESPACO_CARIMBO = 150;

// a cor da caneta (a assinatura, a data e o nome no canhoto)
const TINTA_CANHOTO = "#1d3a8f";


// só o pedaço assinado do quadro (com uma folga), pintado da cor da caneta; null sem assinatura
function recorteAssinatura(quadro){

    const { width: largura, height: altura } = quadro;

    if(!largura || !altura) return null;

    const pontos = quadro.getContext("2d").getImageData(0, 0, largura, altura).data;

    let [esquerda, topo, direita, fundo] = [largura, altura, -1, -1];

    for(let y = 0; y < altura; y++){

        for(let x = 0; x < largura; x++){

            if(pontos[(y * largura + x) * 4 + 3] < 20) continue;

            esquerda = Math.min(esquerda, x);

            direita = Math.max(direita, x);

            topo = Math.min(topo, y);

            fundo = Math.max(fundo, y);
        }
    }

    if(direita < 0) return null;

    const folga = 4;

    const recorte = document.createElement("canvas");

    recorte.width = direita - esquerda + 1 + folga * 2;

    recorte.height = fundo - topo + 1 + folga * 2;

    const contexto = recorte.getContext("2d");

    contexto.drawImage(quadro, esquerda - folga, topo - folga, recorte.width, recorte.height, 0, 0, recorte.width, recorte.height);

    contexto.globalCompositeOperation = "source-in";

    contexto.fillStyle = TINTA_CANHOTO;

    contexto.fillRect(0, 0, recorte.width, recorte.height);

    return recorte;
}


// ======================================
// NA NF (O CANHOTO DE PAPEL)
// ======================================

// a data e a hora no quadro da data; a assinatura (à esquerda), o nome e o CPF no outro
function carimbarCanhotoNf(contexto, quadros, { quando, nome, cpf, assinatura }){

    const { data, assinatura: quadro } = quadros;

    const [dia, hora] = dataHoraCarimbo(quando).split(" ");

    contexto.save();

    contexto.fillStyle = TINTA_CANHOTO;

    contexto.textBaseline = "middle";

    const letraData = Math.max(8, Math.min(data.altura * 0.4, data.largura / 5.5));

    contexto.font = `600 ${letraData}px Arial, sans-serif`;

    contexto.fillText(dia, data.x, data.y + data.altura * 0.33, data.largura);

    contexto.font = `400 ${letraData * 0.85}px Arial, sans-serif`;

    contexto.fillText(hora, data.x, data.y + data.altura * 0.76, data.largura);

    let x = quadro.x;

    if(assinatura){

        const escala = Math.min(quadro.altura / assinatura.height, quadro.largura * 0.55 / assinatura.width);

        const [largura, altura] = [assinatura.width * escala, assinatura.height * escala];

        contexto.drawImage(assinatura, quadro.x, quadro.y + (quadro.altura - altura) / 2, largura, altura);

        x += largura + quadro.altura * 0.3;
    }

    const espaco = quadro.x + quadro.largura - x;

    const letra = Math.max(8, Math.min(quadro.altura * 0.3, espaco / 9));

    contexto.font = `600 ${letra}px Arial, sans-serif`;

    contexto.fillText(nome, x, quadro.y + quadro.altura * (cpf ? 0.32 : 0.5), espaco);

    if(cpf){

        contexto.font = `400 ${letra * 0.9}px Arial, sans-serif`;

        contexto.fillText(`CPF ${cpf}`, x, quadro.y + quadro.altura * 0.74, espaco);
    }

    contexto.restore();
}


// o carimbo embaixo da NF: quando, onde, quem recebeu e o número da NF
function linhasNfAssinada({ quando, nome, cpf }, local, numero){

    return [
        `Assinado na tela do celular em ${dataHoraCarimbo(quando)} · Local: ${textoLocalizacao(local)}`,
        `Recebido por: ${nome}${cpf ? ` · CPF ${cpf}` : ""}${numero ? ` · NF de remessa nº ${numero}` : ""}`
    ];
}


// a página da NF com o canhoto assinado e, embaixo dela (sem cobrir nada), o carimbo
function canvasNfAssinada(nf, dados, linhas){

    const { pagina } = nf;

    const canvas = document.createElement("canvas");

    canvas.width = pagina.width;

    canvas.height = pagina.height + medidasCarimbo(pagina.width, pagina.height, linhas.length).altura;

    const contexto = canvas.getContext("2d");

    contexto.fillStyle = "#ffffff";

    contexto.fillRect(0, 0, canvas.width, canvas.height);

    contexto.drawImage(pagina, 0, 0);

    carimbarCanhotoNf(contexto, nf.quadros, dados);

    desenharCarimbo(canvas, linhas);

    return canvas;
}


// ======================================
// O CANHOTO FEITO PELO SITE (sem a NF)
// ======================================

function quebrarTextoCanhoto(contexto, texto, largura){

    const linhas = [];

    let atual = "";

    String(texto).split(/\s+/).filter(Boolean).forEach(palavra => {

        const junto = atual ? `${atual} ${palavra}` : palavra;

        if(atual && contexto.measureText(junto).width > largura){

            linhas.push(atual);

            atual = palavra;

        }else{

            atual = junto;
        }
    });

    if(atual) linhas.push(atual);

    return linhas;
}


// fundo branco: o título, o recebimento, a entrega, quem recebeu e a assinatura; embaixo, o
// espaço do carimbo
function canvasCanhotoDigital(entrega, numeros, { nome, cpf, assinatura }){

    const util = LARGURA_CANHOTO - MARGEM_CANHOTO * 2;

    const blocos = [
        ["CANHOTO DE RECEBIMENTO · assinado na tela do celular", "700 32px Arial, sans-serif"],
        [textoRecebimento(numeros), "700 30px Arial, sans-serif"],
        ...dadosEntregaAssinatura(entrega).map(([rotulo, valor]) => [`${rotulo}: ${valor}`, "400 28px Arial, sans-serif"]),
        [`Recebido por: ${nome}${cpf ? ` · CPF: ${cpf}` : ""}`, "700 30px Arial, sans-serif"]
    ];

    const medidor = document.createElement("canvas").getContext("2d");

    const linhas = blocos.flatMap(([texto, fonte]) => {

        medidor.font = fonte;

        return quebrarTextoCanhoto(medidor, texto, util).map(linha => [linha, fonte]);
    });

    const desenho = assinatura || $("quadroAssinatura");

    const escala = Math.min(util / desenho.width, ALTURA_MAXIMA_ASSINATURA / desenho.height);

    const alturaAssinatura = Math.round(desenho.height * escala);

    const canvas = document.createElement("canvas");

    canvas.width = LARGURA_CANHOTO;

    canvas.height = MARGEM_CANHOTO + linhas.length * 44 + 20 + alturaAssinatura + 60 + ESPACO_CARIMBO;

    const contexto = canvas.getContext("2d");

    contexto.fillStyle = "#ffffff";

    contexto.fillRect(0, 0, canvas.width, canvas.height);

    contexto.fillStyle = "#0f172a";

    contexto.textBaseline = "top";

    let y = MARGEM_CANHOTO;

    linhas.forEach(([linha, fonte]) => { contexto.font = fonte; contexto.fillText(linha, MARGEM_CANHOTO, y); y += 44; });

    y += 20;

    contexto.drawImage(desenho, MARGEM_CANHOTO, y, Math.round(desenho.width * escala), alturaAssinatura);

    y += alturaAssinatura + 8;

    contexto.fillRect(MARGEM_CANHOTO, y, util, 2);

    contexto.font = "400 24px Arial, sans-serif";

    contexto.fillText("Assinatura de quem recebeu", MARGEM_CANHOTO, y + 12);

    return canvas;
}


// as imagens que sobem: uma por NF com os quadros do canhoto; sem nenhuma, o canhoto feito pelo site
function imagensDoCanhoto(entrega, numeros, dados, local, nfs){

    const naNf = nfs.filter(nf => nf.quadros);

    if(naNf.length) return naNf.map(nf => canvasNfAssinada(nf, dados, linhasNfAssinada(dados, local, nf.numero || numeros.join(", "))));

    const canvas = canvasCanhotoDigital(entrega, numeros, dados);

    desenharCarimbo(canvas, linhasCarimbo(dados.quando, null, local));

    return [canvas];
}
