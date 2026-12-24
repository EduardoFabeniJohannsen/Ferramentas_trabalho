// ======================================
// MINHAS ENTREGAS - CARIMBO DAS FOTOS
// ======================================
// As fotos que o motorista manda (e a assinatura do cliente, motorista-assinatura.js) saem com um carimbo gravado embaixo da imagem: o dia, a hora e o local (as coordenadas do GPS do celular, com a precisão), para ninguém questionar onde e quando foram tiradas. Foto da galeria tirada há mais de 10 min (pela data que a câmera grava na foto): o carimbo diz quando ela foi tirada e, à parte, quando e de onde foi enviada, para não parecer que foi tirada no lugar do envio. Sem GPS ou sem permissão, o carimbo diz isso.
//
// O GPS só funciona em https (o site publicado). A data da câmera vem do EXIF do JPEG
// (DateTimeOriginal); a foto reduzida perde o EXIF, por isso o carimbo fica na imagem.


// tirada até tantos minutos antes de enviar: foto "na hora" (carimbo de uma linha)
const MINUTOS_FOTO_NA_HORA = 10;

const ESPERA_GPS_MS = 15000;

// a permissão de localização que ninguém responde não segura o envio para sempre
const ESPERA_MAXIMA_GPS_MS = 40000;

// só o começo do arquivo: o EXIF fica no início do JPEG
const BYTES_EXIF = 128 * 1024;


// { latitude, longitude, precisao } ou { erro: "texto para o carimbo" }; nunca falha
function localizacaoAgora(){

    return new Promise(ok => {

        if(!navigator.geolocation) return ok({ erro: "celular sem GPS" });

        const desiste = setTimeout(() => ok({ erro: "GPS não respondeu" }), ESPERA_MAXIMA_GPS_MS);

        navigator.geolocation.getCurrentPosition(
            posicao => {
                clearTimeout(desiste);
                ok({ latitude: posicao.coords.latitude, longitude: posicao.coords.longitude, precisao: posicao.coords.accuracy });
            },
            erro => {
                clearTimeout(desiste);
                ok({ erro: erro?.code === 1 ? "sem permissão de localização" : "GPS não respondeu" });
            },
            { enableHighAccuracy: true, timeout: ESPERA_GPS_MS, maximumAge: 60000 }
        );
    });
}


// "-26.91234, -48.66123 (± 12 m)"
function textoLocalizacao(local){

    if(local.erro) return local.erro;

    const precisao = Number.isFinite(local.precisao) ? ` (± ${Math.round(local.precisao)} m)` : "";

    return `${local.latitude.toFixed(5)}, ${local.longitude.toFixed(5)}${precisao}`;
}


// "24/12/2026 14:32"
function dataHoraCarimbo(data){

    return data.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", "");
}


// ======================================
// A DATA QUE A CÂMERA GRAVOU (EXIF)
// ======================================

// "2026:12:24 14:32:05" (hora do celular, sem fuso) -> Date
function dataDoTextoExif(texto){

    const partes = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(texto);

    if(!partes) return null;

    const [ano, mes, dia, hora, minuto, segundo] = partes.slice(1).map(Number);

    const data = new Date(ano, mes - 1, dia, hora, minuto, segundo);

    return ano > 2000 && !isNaN(data) ? data : null;
}


// o bloco TIFF do EXIF: DateTimeOriginal (na sub-IFD do Exif), senão o DateTime da IFD0
function dataDoBlocoExif(dados, inicio){

    const pequeno = dados.getUint16(inicio) === 0x4949;

    const u16 = posicao => dados.getUint16(inicio + posicao, pequeno);

    const u32 = posicao => dados.getUint32(inicio + posicao, pequeno);

    // o valor (ou o endereço dele) da etiqueta na IFD, ou null
    const procurar = (ifd, etiqueta) => {

        for(let i = 0; i < u16(ifd); i++){

            const entrada = ifd + 2 + i * 12;

            if(u16(entrada) === etiqueta) return u32(entrada + 8);
        }

        return null;
    };

    const texto = endereco => {

        let saida = "";

        for(let i = 0; i < 19; i++) saida += String.fromCharCode(dados.getUint8(inicio + endereco + i));

        return saida;
    };

    const ifd0 = u32(4);

    const exif = procurar(ifd0, 0x8769);

    const original = exif !== null ? procurar(exif, 0x9003) : null;

    const geral = procurar(ifd0, 0x0132);

    return dataDoTextoExif(original !== null ? texto(original) : geral !== null ? texto(geral) : "");
}


// a data em que a foto foi tirada (EXIF do JPEG), ou null (sem EXIF, PNG, foto do WhatsApp)
async function dataTiradaFoto(arquivo){

    try{

        if(!/jpe?g/i.test(arquivo?.type || "")) return null;

        const dados = new DataView(await arquivo.slice(0, BYTES_EXIF).arrayBuffer());

        if(dados.getUint16(0) !== 0xFFD8) return null;

        let posicao = 2;

        while(posicao + 10 < dados.byteLength){

            const marca = dados.getUint16(posicao);

            // APP1 com "Exif\0\0": o bloco TIFF começa 10 bytes depois da marca
            if(marca === 0xFFE1 && dados.getUint32(posicao + 4) === 0x45786966) return dataDoBlocoExif(dados, posicao + 10);

            // fim dos cabeçalhos (começa a imagem) ou arquivo estranho
            if((marca & 0xFF00) !== 0xFF00 || marca === 0xFFDA) return null;

            posicao += 2 + dados.getUint16(posicao + 2);
        }

    }catch(erro){

        console.warn("[motorista] Não deu para ler a data da foto:", erro);
    }

    return null;
}


// ======================================
// O CARIMBO
// ======================================

// foto na hora: uma linha (quando e onde). Foto antiga da galeria: quando foi tirada e, à parte,
// quando e de onde foi enviada
function linhasCarimbo(agora, tirada, local){

    const antiga = tirada && Math.abs(agora - tirada) > MINUTOS_FOTO_NA_HORA * 60000;

    if(antiga){

        return [`Foto de ${dataHoraCarimbo(tirada)}`, `Enviada em ${dataHoraCarimbo(agora)} · local do envio: ${textoLocalizacao(local)}`];
    }

    return [`${dataHoraCarimbo(tirada || agora)} · Local: ${textoLocalizacao(local)}`];
}


// a faixa escura embaixo da imagem, com as linhas em branco
function desenharCarimbo(canvas, linhas){

    const contexto = canvas.getContext("2d");

    const fonte = Math.max(14, Math.round(Math.min(canvas.width, canvas.height * 1.5) * 0.03));

    const entre = Math.round(fonte * 1.3);

    const margem = Math.round(fonte * 0.5);

    const altura = linhas.length * entre + margem * 2;

    const topo = canvas.height - altura;

    contexto.fillStyle = "rgba(0, 0, 0, 0.6)";

    contexto.fillRect(0, topo, canvas.width, altura);

    contexto.fillStyle = "#ffffff";

    contexto.font = `600 ${fonte}px Arial, sans-serif`;

    contexto.textBaseline = "top";

    // a linha comprida encolhe para caber
    linhas.forEach((linha, posicao) => contexto.fillText(linha, margem, topo + margem + posicao * entre + Math.round((entre - fonte) / 2), canvas.width - margem * 2));
}


// o desenhar(canvas) do enviarFotoEntrega: a data da foto (EXIF; sem ele, a do arquivo, se já é
// antiga) e o local do celular agora (localizacaoAgora, pego uma vez para as fotos da vez)
async function carimboDaFoto(arquivo, local){

    const agora = new Date();

    let tirada = await dataTiradaFoto(arquivo);

    const modificada = Number(arquivo?.lastModified);

    if(!tirada && modificada && agora - modificada > MINUTOS_FOTO_NA_HORA * 60000) tirada = new Date(modificada);

    const linhas = linhasCarimbo(agora, tirada, local);

    return canvas => desenharCarimbo(canvas, linhas);
}
