// ======================================
// MINHAS ENTREGAS - O QUADRO DA ASSINATURA
// ======================================
// O quadro branco do ✍️ Assinar na tela (motorista-assinatura.js), onde o cliente assina com o dedo: nítido na tela do celular (que tem mais pontos por pixel), um toque só já deixa um ponto, o traço sai liso e encostar no quadro fecha o teclado. Cada traço fica guardado: se o quadro muda de tamanho (girou o celular), a assinatura é desenhada de novo, do tamanho que cabe no quadro novo e no meio dele, sem precisar assinar outra vez (dá para deitar o celular para assinar e voltar em pé para o Salvar).


// quantos traços o cliente já fez (zero: não assinou)
let tracosAssinatura = 0;

let desenhandoAssinatura = false;

// os pontos [x, y] de cada traço, no tamanho de agora do quadro (para desenhar de novo quando ele muda)
let pontosAssinatura = [];

// o tamanho do quadro na tela quando foi acertado (mudou: o celular girou)
let tamanhoQuadroAssinatura = { largura: 0, altura: 0 };

// a assinatura recortada e azul (motorista-canhoto.js), feita de novo a cada traço; null sem assinatura
let assinaturaRecortada = null;


// o quadro do tamanho que tem na tela, nítido no celular (que tem mais pontos por pixel); o que
// estava desenhado sai. Devolve o lápis, pronto para desenhar
function acertarTamanhoQuadro(){

    const quadro = $("quadroAssinatura");

    const escala = window.devicePixelRatio || 1;

    const caixa = quadro.getBoundingClientRect();

    tamanhoQuadroAssinatura = { largura: caixa.width, altura: caixa.height };

    quadro.width = Math.max(1, Math.round(caixa.width * escala));

    quadro.height = Math.max(1, Math.round(caixa.height * escala));

    const contexto = quadro.getContext("2d");

    contexto.setTransform(escala, 0, 0, escala, 0, 0);

    contexto.lineWidth = 2.5;

    contexto.lineCap = "round";

    contexto.lineJoin = "round";

    contexto.strokeStyle = "#0f172a";

    return contexto;
}


// limpa e acerta o tamanho
function prepararQuadroAssinatura(){

    acertarTamanhoQuadro();

    tracosAssinatura = 0;

    pontosAssinatura = [];

    assinaturaRecortada = null;

    $("painelAssinatura").classList.remove("assinado");

    desenharPreviasNf();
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

    // o preventDefault segura o foco no campo: o teclado ficaria aberto em cima do quadro
    if(document.activeElement?.matches?.("input, textarea")) document.activeElement.blur();

    const quadro = $("quadroAssinatura");

    quadro.setPointerCapture?.(evento.pointerId);

    const contexto = quadro.getContext("2d");

    const [x, y] = pontoAssinatura(evento);

    // um toque só já deixa um ponto
    contexto.beginPath();

    contexto.moveTo(x, y);

    contexto.lineTo(x + 0.1, y + 0.1);

    contexto.stroke();

    pontosAssinatura.push([[x, y]]);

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

    pontosAssinatura[pontosAssinatura.length - 1]?.push(...pontos);

    const [x, y] = pontos[pontos.length - 1];

    contexto.beginPath();

    contexto.moveTo(x, y);
}


// acabou o traço: a NF do painel mostra a assinatura como vai ficar no canhoto
function terminarTraco(){

    if(!desenhandoAssinatura) return;

    desenhandoAssinatura = false;

    assinaturaRecortada = recorteAssinatura($("quadroAssinatura"));

    desenharPreviasNf();
}


// um traço guardado, de uma vez, como o dedo fez (o ponto do toque e a linha pelos pontos)
function desenharTraco(contexto, [[x, y], ...resto]){

    contexto.beginPath();

    contexto.moveTo(x, y);

    contexto.lineTo(x + 0.1, y + 0.1);

    resto.forEach(([seguinteX, seguinteY]) => contexto.lineTo(seguinteX, seguinteY));

    contexto.stroke();
}


// o quadro mudou de tamanho (o celular girou): a assinatura volta, do tamanho que cabe no quadro
// novo e no meio dele (deitado o quadro é mais largo: em pé, ela fica menor, sem cortar nada)
function redesenharAssinatura(){

    const antes = tamanhoQuadroAssinatura;

    const contexto = acertarTamanhoQuadro();

    const agora = tamanhoQuadroAssinatura;

    if(!antes.largura || !antes.altura) return prepararQuadroAssinatura();

    if(!pontosAssinatura.length) return;

    const escala = Math.min(agora.largura / antes.largura, agora.altura / antes.altura);

    const sobraX = (agora.largura - antes.largura * escala) / 2;

    const sobraY = (agora.altura - antes.altura * escala) / 2;

    pontosAssinatura = pontosAssinatura.map(traco => traco.map(([x, y]) => [x * escala + sobraX, y * escala + sobraY]));

    pontosAssinatura.forEach(traco => desenharTraco(contexto, traco));

    // um traço pela metade na hora do giro acaba ali (o dedo começa outro)
    desenhandoAssinatura = false;

    assinaturaRecortada = recorteAssinatura($("quadroAssinatura"));

    desenharPreviasNf();
}


// o painel aberto e o quadro com outro tamanho na tela (girou o celular)
function quadroMudouDeTamanho(){

    if($("painelAssinatura").hidden) return;

    const caixa = $("quadroAssinatura").getBoundingClientRect();

    const { largura, altura } = tamanhoQuadroAssinatura;

    if(!caixa.width || !caixa.height || (Math.abs(caixa.width - largura) < 1 && Math.abs(caixa.height - altura) < 1)) return;

    redesenharAssinatura();
}


// o dedo no quadro e o quadro que muda de tamanho
(function ligarQuadroAssinatura(){

    const quadro = $("quadroAssinatura");

    if(!quadro) return;

    quadro.addEventListener("pointerdown", comecarTraco);

    quadro.addEventListener("pointermove", continuarTraco);

    ["pointerup", "pointercancel", "pointerleave"].forEach(nome => quadro.addEventListener(nome, terminarTraco));

    // o ResizeObserver avisa quando o quadro já está com o tamanho novo (o aviso do giro, no iPhone,
    // às vezes vem antes de a tela acabar de girar)
    if(window.ResizeObserver) new ResizeObserver(quadroMudouDeTamanho).observe(quadro);

    else window.addEventListener("resize", quadroMudouDeTamanho);

})();
