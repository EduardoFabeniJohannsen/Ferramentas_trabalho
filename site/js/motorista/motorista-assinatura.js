// ======================================
// MINHAS ENTREGAS - ASSINATURA NA TELA
// ======================================
// O ✍️ Assinar na tela do cartão (nos tipos com NF de remessa, menos a cancelada), para quando não há caneta no local: o cliente confere a NF (o 📄 que o escritório pôs no 📷 da agenda; abre no leitor de PDF do celular), escreve o nome (e, se quiser, o documento) e assina com o dedo. Vira a imagem de um canhoto (o recebimento dos equipamentos da NF de remessa, com o número dela, a máquina, o cliente e o local, quem recebeu e a assinatura) com o carimbo do dia, da hora e do local (motorista-carimbo.js), e entra nas fotos da entrega como 📝 Canhoto assinado. Sem internet, a imagem fica guardada no celular e sobe sozinha depois (motorista-pendentes.js).
//
// O número da NF vem da função entregas_motorista (nf_remessa); sem o SQL que põe ele lá,
// o canhoto sai sem o número ("da NF de remessa desta entrega").


const LARGURA_CANHOTO = configuracao("LARGURA_CANHOTO");

const MARGEM_CANHOTO = 48;

// a assinatura no canhoto: no máximo esta altura (a largura acompanha)
const ALTURA_MAXIMA_ASSINATURA = 360;

// espaço em branco embaixo para o carimbo (até duas linhas)
const ESPACO_CARIMBO = 150;

const QUALIDADE_CANHOTO = configuracao("QUALIDADE_CANHOTO");

// a entrega do painel aberto
let entregaAssinatura = null;

// quantos traços o cliente já fez (zero: não assinou)
let tracosAssinatura = 0;

let desenhandoAssinatura = false;

let salvandoAssinatura = false;

// a largura do quadro na tela (girou o celular: o quadro recomeça)
let larguraQuadroAssinatura = 0;


function podeAssinarNaTela(entrega){

    return !!entrega && TIPOS_NF_REMESSA.includes(entrega.tipo) && String(entrega.status || "").trim() !== "Cancelado";
}


function textoRecebimento(entrega){

    const nf = String(entrega.nf_remessa || "").trim();

    return nf
        ? `Recebi os equipamentos abaixo, da NF de remessa nº ${nf}.`
        : "Recebi os equipamentos abaixo, da NF de remessa desta entrega.";
}


// [rótulo, valor] da entrega, no painel e no canhoto
function dadosEntregaAssinatura(entrega){

    const destino = localMotorista(entrega, "destino");

    return [
        ["Equipamento", entrega.plataforma],
        ["Cliente", entrega.cliente],
        ["Local", [destino.nome, destino.endereco].filter(Boolean).join(" · ")]
    ].filter(([, valor]) => String(valor || "").trim());
}


function avisoAssinatura(texto, erro = false){

    const aviso = $("avisoAssinatura");

    aviso.innerText = texto;

    aviso.classList.toggle("erro", erro);
}


// ======================================
// O PAINEL
// ======================================

function abrirAssinatura(id){

    const entrega = entregaDoMotorista(id);

    if(!entrega) return;

    entregaAssinatura = entrega;

    $("textoAssinatura").replaceChildren(
        criar("strong", "", textoRecebimento(entrega)),
        ...dadosEntregaAssinatura(entrega).map(([rotulo, valor]) => criar("span", "", `${rotulo}: ${valor}`))
    );

    // a NF que o escritório pôs, para o cliente conferir
    const notas = (fotosMotorista.get(Number(id)) || []).filter(foto => foto.tipo === "nf");

    $("nfAssinatura").replaceChildren(...notas.map((nota, posicao) =>
        botaoFoto(notas.length > 1 ? `📄 Abrir a NF ${posicao + 1}` : "📄 Abrir a NF de remessa", "Baixar e abrir a NF (PDF)", () => baixarFotoEntrega(nota), "btn-nf-assinatura")));

    $("nomeAssinatura").value = "";

    $("documentoAssinatura").value = "";

    avisoAssinatura("");

    $("painelAssinatura").hidden = false;

    document.body.classList.add("assinatura-aberta");

    // o quadro só tem tamanho depois de aparecer
    prepararQuadroAssinatura();
}


function fecharAssinatura(){

    if(salvandoAssinatura) return;

    $("painelAssinatura").hidden = true;

    document.body.classList.remove("assinatura-aberta");

    entregaAssinatura = null;
}


// ======================================
// O QUADRO (ASSINAR COM O DEDO)
// ======================================

// limpa e acerta o tamanho (nítido na tela do celular, que tem mais pontos por pixel)
function prepararQuadroAssinatura(){

    const quadro = $("quadroAssinatura");

    const escala = window.devicePixelRatio || 1;

    const caixa = quadro.getBoundingClientRect();

    larguraQuadroAssinatura = caixa.width;

    quadro.width = Math.max(1, Math.round(caixa.width * escala));

    quadro.height = Math.max(1, Math.round(caixa.height * escala));

    const contexto = quadro.getContext("2d");

    contexto.setTransform(escala, 0, 0, escala, 0, 0);

    contexto.lineWidth = 2.5;

    contexto.lineCap = "round";

    contexto.lineJoin = "round";

    contexto.strokeStyle = "#0f172a";

    tracosAssinatura = 0;

    $("painelAssinatura").classList.remove("assinado");
}


function limparAssinatura(){

    prepararQuadroAssinatura();

    avisoAssinatura("");
}


function pontoAssinatura(evento){

    const caixa = $("quadroAssinatura").getBoundingClientRect();

    return [evento.clientX - caixa.left, evento.clientY - caixa.top];
}


function comecarTraco(evento){

    evento.preventDefault();

    const quadro = $("quadroAssinatura");

    quadro.setPointerCapture?.(evento.pointerId);

    const contexto = quadro.getContext("2d");

    const [x, y] = pontoAssinatura(evento);

    // um toque só já deixa um ponto
    contexto.beginPath();

    contexto.moveTo(x, y);

    contexto.lineTo(x + 0.1, y + 0.1);

    contexto.stroke();

    desenhandoAssinatura = true;

    tracosAssinatura++;

    $("painelAssinatura").classList.add("assinado");

    // o "Falta a assinatura" já foi resolvido
    if($("avisoAssinatura").classList.contains("erro")) avisoAssinatura("");
}


function continuarTraco(evento){

    if(!desenhandoAssinatura) return;

    evento.preventDefault();

    const contexto = $("quadroAssinatura").getContext("2d");

    // os pontos que o celular juntou num evento só: o traço fica liso
    const juntos = evento.getCoalescedEvents?.();

    const pontos = (juntos?.length ? juntos : [evento]).map(pontoAssinatura);

    pontos.forEach(([x, y]) => contexto.lineTo(x, y));

    contexto.stroke();

    const [x, y] = pontos[pontos.length - 1];

    contexto.beginPath();

    contexto.moveTo(x, y);
}


function terminarTraco(){

    desenhandoAssinatura = false;
}


// ======================================
// O CANHOTO (A IMAGEM QUE SOBE)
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
function canvasCanhotoDigital(entrega, nome, documento){

    const util = LARGURA_CANHOTO - MARGEM_CANHOTO * 2;

    const blocos = [
        ["CANHOTO DE RECEBIMENTO · assinado na tela do celular", "700 32px Arial, sans-serif"],
        [textoRecebimento(entrega), "400 30px Arial, sans-serif"],
        ...dadosEntregaAssinatura(entrega).map(([rotulo, valor]) => [`${rotulo}: ${valor}`, "400 28px Arial, sans-serif"]),
        [`Recebido por: ${nome}${documento ? ` · Documento: ${documento}` : ""}`, "700 30px Arial, sans-serif"]
    ];

    const medidor = document.createElement("canvas").getContext("2d");

    const linhas = blocos.flatMap(([texto, fonte]) => {

        medidor.font = fonte;

        return quebrarTextoCanhoto(medidor, texto, util).map(linha => [linha, fonte]);
    });

    const quadro = $("quadroAssinatura");

    const escala = Math.min(util / quadro.width, ALTURA_MAXIMA_ASSINATURA / quadro.height);

    const alturaAssinatura = Math.round(quadro.height * escala);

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

    contexto.drawImage(quadro, MARGEM_CANHOTO, y, Math.round(quadro.width * escala), alturaAssinatura);

    y += alturaAssinatura + 8;

    contexto.fillRect(MARGEM_CANHOTO, y, util, 2);

    contexto.font = "400 24px Arial, sans-serif";

    contexto.fillText("Assinatura de quem recebeu", MARGEM_CANHOTO, y + 12);

    return canvas;
}


async function salvarAssinatura(){

    const entrega = entregaAssinatura;

    if(!entrega || salvandoAssinatura) return;

    const nome = $("nomeAssinatura").value.trim();

    const documento = $("documentoAssinatura").value.trim();

    if(!nome){

        avisoAssinatura("Escreva o nome de quem recebeu.", true);

        $("nomeAssinatura").focus();

        return;
    }

    if(!tracosAssinatura) return avisoAssinatura("Falta a assinatura: o cliente assina com o dedo no quadro branco.", true);

    const id = Number(entrega.id);

    salvandoAssinatura = true;

    $("btnSalvarAssinatura").disabled = true;

    try{

        avisoAssinatura("Pegando a localização...");

        const local = await localizacaoAgora();

        const canvas = canvasCanhotoDigital(entrega, nome, documento);

        desenharCarimbo(canvas, linhasCarimbo(new Date(), null, local));

        const imagem = await blobDoCanvas(canvas, "image/jpeg", QUALIDADE_CANHOTO);

        avisoAssinatura("Enviando...");

        const resultado = await enviarOuGuardarCanhoto(id, imagem);

        salvandoAssinatura = false;

        fecharAssinatura();

        mostrarToast(
            resultado === "guardada"
                ? "Sem internet: a assinatura ficou guardada no celular e sobe sozinha quando tiver sinal"
                : "Assinatura salva: está no 📝 Canhoto assinado",
            resultado === "guardada"
        );

    }catch(erro){

        console.error("[motorista] Falha ao salvar a assinatura:", erro);

        avisoAssinatura(mensagemErroFoto(erro), true);

    }finally{

        salvandoAssinatura = false;

        $("btnSalvarAssinatura").disabled = false;
    }
}


// o quadro, o Esc e o celular girado
(function prepararPainelAssinatura(){

    const quadro = $("quadroAssinatura");

    if(!quadro) return;

    quadro.addEventListener("pointerdown", comecarTraco);

    quadro.addEventListener("pointermove", continuarTraco);

    ["pointerup", "pointercancel", "pointerleave"].forEach(nome => quadro.addEventListener(nome, terminarTraco));

    document.addEventListener("keydown", evento => {

        if(evento.key === "Escape" && !$("painelAssinatura").hidden) fecharAssinatura();
    });

    // o teclado que abre só muda a altura: a largura mudou é porque girou
    window.addEventListener("resize", () => {

        if($("painelAssinatura").hidden || quadro.getBoundingClientRect().width === larguraQuadroAssinatura) return;

        const tinha = tracosAssinatura > 0;

        prepararQuadroAssinatura();

        if(tinha) avisoAssinatura("A tela girou: assine de novo.", true);
    });

})();
