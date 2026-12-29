// ======================================
// MINHAS ENTREGAS - CARIMBO DAS FOTOS
// ======================================
// As fotos que o motorista manda (e a assinatura do cliente, motorista-assinatura.js) saem com um carimbo gravado embaixo da imagem: o dia, a hora e o local, em dois: o Local exato (as coordenadas do GPS do celular, com a precisão) e o Local aproximado (a rua, o bairro e a cidade, motorista-endereco.js), para ninguém questionar onde e quando foram tiradas. Foto da galeria tirada há mais de 10 min (pela data que a câmera grava na foto): o carimbo diz quando ela foi tirada e, à parte, quando e de onde foi enviada, para não parecer que foi tirada no lugar do envio. O GPS fica ligado enquanto o painel da assinatura está aberto (a localização fica pronta enquanto o cliente assina) e um pouco depois de cada foto; o envio e o Salvar esperam por ele no máximo ESPERA_GPS_MS, com a contagem dos segundos na tela, e seguem sem: sem GPS, sem permissão ou sem resposta, o carimbo diz isso.
//
// O GPS só funciona em https (o site publicado). A data da câmera vem do EXIF do JPEG
// (DateTimeOriginal); a foto reduzida perde o EXIF, por isso o carimbo fica na imagem. A posição
// de até LOCALIZACAO_RECENTE_MS atrás vale de novo (o motorista no mesmo lugar); o GPS desliga
// sozinho esse tempo depois do último pedido (gasta bateria), menos com o painel aberto.


const MINUTOS_FOTO_NA_HORA = configuracao("MINUTOS_FOTO_NA_HORA");

const ESPERA_GPS_MS = configuracao("ESPERA_GPS_MS");

const LOCALIZACAO_RECENTE_MS = configuracao("LOCALIZACAO_RECENTE_MS");

// só o começo do arquivo: o EXIF fica no início do JPEG
const BYTES_EXIF = 128 * 1024;


// a última posição ({ latitude, longitude, precisao, em }) e o motivo de não ter ("" = procurando)
let ultimaLocalizacao = null;

let erroLocalizacao = "";

// o watchPosition ligado (ou null), o painel que segura ele ligado e quando ele desliga
let vigiaLocalizacao = null;

let localizacaoSegura = false;

let fimVigiaLocalizacao = null;

// quem quer saber quando a posição (ou o erro) chega: o painel e quem espera no localizacaoAgora
const ouvintesLocalizacao = new Set();


function avisarLocalizacao(){

    ouvintesLocalizacao.forEach(ouvir => ouvir());
}


function pararLocalizacao(){

    if(vigiaLocalizacao !== null) navigator.geolocation?.clearWatch(vigiaLocalizacao);

    vigiaLocalizacao = null;
}


// desliga o GPS um tempo depois do último pedido (com o painel aberto, não)
function agendarFimLocalizacao(){

    clearTimeout(fimVigiaLocalizacao);

    if(!localizacaoSegura) fimVigiaLocalizacao = setTimeout(pararLocalizacao, LOCALIZACAO_RECENTE_MS);
}


// liga o GPS (se não está ligado); segurar: fica ligado até o soltarLocalizacao
function vigiarLocalizacao(segurar = false){

    if(segurar) localizacaoSegura = true;

    agendarFimLocalizacao();

    if(vigiaLocalizacao !== null) return;

    if(!navigator.geolocation){

        erroLocalizacao = "celular sem GPS";

        return avisarLocalizacao();
    }

    erroLocalizacao = "";

    vigiaLocalizacao = navigator.geolocation.watchPosition(
        posicao => {
            ultimaLocalizacao = { latitude: posicao.coords.latitude, longitude: posicao.coords.longitude, precisao: posicao.coords.accuracy, em: Date.now() };
            erroLocalizacao = "";
            avisarLocalizacao();
        },
        erro => {
            // sem permissão não adianta insistir; sem resposta, o GPS continua procurando
            erroLocalizacao = erro?.code === 1 ? "sem permissão de localização" : "GPS não respondeu";
            if(erro?.code === 1) pararLocalizacao();
            avisarLocalizacao();
        },
        { enableHighAccuracy: true, timeout: ESPERA_GPS_MS, maximumAge: LOCALIZACAO_RECENTE_MS }
    );
}


// o painel fechou: o GPS desliga no tempo de sempre
function soltarLocalizacao(){

    localizacaoSegura = false;

    agendarFimLocalizacao();
}


// a posição pega há pouco, ou null
function localizacaoRecente(){

    if(!ultimaLocalizacao || Date.now() - ultimaLocalizacao.em > LOCALIZACAO_RECENTE_MS) return null;

    const { latitude, longitude, precisao } = ultimaLocalizacao;

    return { latitude, longitude, precisao };
}


// { latitude, longitude, precisao } ou { erro: "texto para o carimbo" }: a posição recente na hora
// ou a que chegar em até ESPERA_GPS_MS; nunca falha nem passa disso. aoContar(segundos): enquanto
// espera, quantos segundos faltam (na hora e a cada segundo), para a tela mostrar a contagem
function localizacaoAgora(aoContar = null){

    const recente = localizacaoRecente();

    if(recente){

        vigiarLocalizacao();

        return Promise.resolve(recente);
    }

    vigiarLocalizacao();

    if(erroLocalizacao === "celular sem GPS") return Promise.resolve({ erro: erroLocalizacao });

    return new Promise(ok => {

        const fim = Date.now() + ESPERA_GPS_MS;

        const contar = () => aoContar?.(Math.max(1, Math.ceil((fim - Date.now()) / 1000)));

        const terminar = (resultado) => {

            clearTimeout(desiste);

            clearInterval(relogio);

            ouvintesLocalizacao.delete(ouvir);

            ok(resultado);
        };

        const ouvir = () => {

            const agora = localizacaoRecente();

            if(agora) return terminar(agora);

            if(erroLocalizacao === "sem permissão de localização") terminar({ erro: erroLocalizacao });
        };

        const desiste = setTimeout(() => terminar({ erro: erroLocalizacao || "GPS não respondeu" }), ESPERA_GPS_MS);

        const relogio = aoContar ? setInterval(contar, 1000) : null;

        contar();

        ouvintesLocalizacao.add(ouvir);
    });
}


// para o painel: "📍 Localização pronta (± 12 m)" / procurando / o motivo de não ter
function textoSituacaoLocalizacao(){

    const recente = localizacaoRecente();

    if(recente) return `📍 Localização pronta${Number.isFinite(recente.precisao) ? ` (± ${Math.round(recente.precisao)} m)` : ""}`;

    if(erroLocalizacao === "sem permissão de localização") return "📍 Sem permissão de localização: o canhoto sai sem o local (libere a localização do site no navegador).";

    if(erroLocalizacao === "celular sem GPS") return "📍 Este celular não dá a localização: o canhoto sai sem o local.";

    return "📍 Procurando a localização... (se não achar, o canhoto sai sem o local)";
}


// "-26.91234, -48.66123 (± 12 m)"
function textoLocalizacao(local){

    if(local.erro) return local.erro;

    const precisao = Number.isFinite(local.precisao) ? ` (± ${Math.round(local.precisao)} m)` : "";

    return `${local.latitude.toFixed(5)}, ${local.longitude.toFixed(5)}${precisao}`;
}


// "Local exato: -26.91234, -48.66123 (± 12 m)" e, com o endereço achado pelas coordenadas
// (motorista-endereco.js), "Local aproximado: R. Brusque, 358 - Centro, Itajaí/SC"; sem o GPS, só
// "Local: o motivo". de: " do envio" (a foto antiga da galeria)
function partesLocal(local, de = ""){

    if(local.erro) return [`Local${de}: ${local.erro}`];

    const exato = `Local exato${de}: ${textoLocalizacao(local)}`;

    return local.endereco ? [exato, `Local aproximado${de}: ${local.endereco}`] : [exato];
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

// foto na hora: quando e o local exato e, embaixo, o local aproximado. Foto antiga da galeria:
// quando foi tirada e, à parte, quando e de onde foi enviada. Com o titulo (o momento: "Carregando
// na W Rental"), ele vem antes
function linhasCarimbo(agora, tirada, local, titulo = ""){

    const antiga = tirada && Math.abs(agora - tirada) > MINUTOS_FOTO_NA_HORA * 60000;

    const [exato, ...aproximado] = partesLocal(local, antiga ? " do envio" : "");

    const linhas = antiga
        ? [`Foto de ${dataHoraCarimbo(tirada)}`, `Enviada em ${dataHoraCarimbo(agora)} · ${exato}`, ...aproximado]
        : [`${dataHoraCarimbo(tirada || agora)} · ${exato}`, ...aproximado];

    return titulo ? [titulo, ...linhas] : linhas;
}


// o tamanho da letra, o espaço entre as linhas, a margem e a altura da faixa do carimbo
function medidasCarimbo(largura, altura, quantasLinhas){

    const fonte = Math.max(14, Math.round(Math.min(largura, altura * 1.5) * 0.03));

    const entre = Math.round(fonte * 1.3);

    const margem = Math.round(fonte * 0.5);

    return { fonte, entre, margem, altura: quantasLinhas * entre + margem * 2 };
}


// a faixa escura embaixo da imagem, com as linhas em branco
function desenharCarimbo(canvas, linhas){

    const contexto = canvas.getContext("2d");

    const { fonte, entre, margem, altura } = medidasCarimbo(canvas.width, canvas.height, linhas.length);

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
// antiga) e o local do celular agora (localizacaoAgora, pego uma vez para as fotos da vez); o
// titulo (o momento da foto, fotos-momentos.js) vai em cima
async function carimboDaFoto(arquivo, local, titulo = ""){

    const agora = new Date();

    let tirada = await dataTiradaFoto(arquivo);

    const modificada = Number(arquivo?.lastModified);

    if(!tirada && modificada && agora - modificada > MINUTOS_FOTO_NA_HORA * 60000) tirada = new Date(modificada);

    const linhas = linhasCarimbo(agora, tirada, local, titulo);

    return canvas => desenharCarimbo(canvas, linhas);
}
