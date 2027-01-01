// ======================================
// ANÁLISE DE MOVIMENTAÇÕES - CURVA
// ======================================
// As saídas e os retornos somados desde o começo do período, em duas linhas (SVG, sem biblioteca: a
// CSP só deixa script do próprio site). A distância entre elas é o saldo e a linha mais inclinada
// mostra quando saiu ou voltou mais. Com a legenda, o número no fim de cada linha (se couber) e a
// régua que acompanha o mouse, o dedo ou as setas do teclado mostrando o somado até o dia (ou a
// semana, no período longo). Os mesmos números ficam na tabela embaixo, só os dias que mudaram.
// Redesenha quando a tela muda de largura.

const MARGEM_CURVA_MOVIMENTOS = { topo: 12, direita: 14, base: 24, esquerda: 40 };

// o espaço do número no fim de cada linha; na tela estreita ele some (fica a legenda e a dica)
const ESPACO_ROTULO_CURVA = 96;

const LARGURA_MINIMA_ROTULO_CURVA = 480;

// os dois números do fim ficam pelo menos a essa distância um do outro (perto demais, se afastam)
const DISTANCIA_ROTULOS_CURVA = 16;

const SERIES_CURVA_MOVIMENTOS = [
    { campo: "saidas", classe: "saida", singular: "saída", varios: "saídas" },
    { campo: "retornos", classe: "retorno", singular: "retorno", varios: "retornos" }
];

let curvaMovimentos = null;


// "sex, 02/10" (por dia) ou "04/10" (por semana: o somado vai até o domingo)
function dataDaCurva(ponto, porSemana){

    return porSemana ? diaMes(ponto.fim) : tituloDaFaixa(ponto, false);
}


function esconderDicaCurva(){

    const dica = $("dicaCurvaMovimentos");

    if(dica) dica.hidden = true;

    if(!curvaMovimentos) return;

    // entrar de novo pelo teclado começa do último dia
    curvaMovimentos.indice = null;

    curvaMovimentos.regua.setAttribute("visibility", "hidden");

    curvaMovimentos.destaques.forEach(ponto => ponto.setAttribute("visibility", "hidden"));
}


function mostrarDicaCurva(indice){

    const curva = curvaMovimentos;

    const ponto = curva?.pontos[indice];

    if(!ponto) return;

    curva.indice = indice;

    const x = curva.xDe(indice);

    curva.regua.setAttribute("x1", x);

    curva.regua.setAttribute("x2", x);

    curva.regua.setAttribute("visibility", "visible");

    curva.destaques.forEach((destaque, posicao) => {

        destaque.setAttribute("cx", x);

        destaque.setAttribute("cy", curva.yDe(ponto[SERIES_CURVA_MOVIMENTOS[posicao].campo]));

        destaque.setAttribute("visibility", "visible");
    });

    const dica = $("dicaCurvaMovimentos");

    // o número em destaque e o nome depois (linhaDicaMovimentos, do gráfico de barras)
    dica.replaceChildren(
        criar("div", "dica-titulo", `Até ${dataDaCurva(ponto, curva.porSemana)}`),
        ...SERIES_CURVA_MOVIMENTOS.map(serie => linhaDicaMovimentos(serie.classe, ponto[serie.campo], serie.singular, serie.varios)),
        criar("div", "dica-saldo", `Saldo: ${textoSaldo(ponto.saidas - ponto.retornos)}`)
    );

    dica.hidden = false;

    // à direita da régua; sem espaço, à esquerda
    const largura = dica.offsetWidth;

    dica.style.left = `${x + 12 + largura <= curva.largura ? x + 12 : Math.max(0, x - 12 - largura)}px`;
}


// o ponto mais perto do x: a régua acha o dia, ninguém precisa acertar a linha
function aoMoverNaCurva(evento){

    const curva = curvaMovimentos;

    if(!curva) return;

    const x = evento.clientX - curva.svg.getBoundingClientRect().left;

    const indice = Math.round((x - curva.inicioX) / curva.passoX - 0.5);

    mostrarDicaCurva(Math.min(Math.max(indice, 0), curva.pontos.length - 1));
}


// pelo teclado: as setas andam de ponto em ponto; Home e End vão para as pontas
function aoTeclarNaCurva(evento){

    const curva = curvaMovimentos;

    if(!curva) return;

    const ultimo = curva.pontos.length - 1;

    const atual = curva.indice ?? ultimo;

    const novo = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: ultimo }[evento.key];

    if(novo === undefined) return;

    evento.preventDefault();

    mostrarDicaCurva(Math.min(Math.max(novo, 0), ultimo));
}


// a grade (linhas finas e contínuas; a do zero mais forte), os números do eixo e as datas embaixo
function desenharEixoCurva(svg, medidas){

    const { margem, largura, altura, eixo, yDe, xDe, pontos, passoX } = medidas;

    for(let valor = 0; valor <= eixo.topo; valor += eixo.passo){

        svg.appendChild(elementoSvg("line", {
            class: valor ? "grade-movimentos" : "base-grafico",
            x1: margem.esquerda, x2: largura - margem.direita, y1: yDe(valor), y2: yDe(valor)
        }));

        const rotulo = elementoSvg("text", { x: margem.esquerda - 6, y: yDe(valor) + 4, "text-anchor": "end" });

        rotulo.textContent = numeroBR(valor);

        svg.appendChild(rotulo);
    }

    // uma data a cada tantos pontos, para caber (na semana, o domingo: até onde vai o somado)
    const pulo = Math.max(1, Math.ceil(ESPACO_DATA_MOVIMENTOS / passoX));

    pontos.forEach((ponto, indice) => {

        if(indice % pulo) return;

        const data = elementoSvg("text", { x: xDe(indice), y: altura - 6, "text-anchor": "middle" });

        data.textContent = diaMes(ponto.fim);

        svg.appendChild(data);
    });
}


// os dois números do fim: perto demais, um se afasta do outro (o de cima sobe), sem sair do gráfico
function afastarRotulosCurva([yA, yB], topo, base){

    const distancia = DISTANCIA_ROTULOS_CURVA;

    if(Math.abs(yA - yB) >= distancia) return [yA, yB];

    const meio = Math.min(Math.max((yA + yB) / 2, topo + distancia / 2), base - distancia / 2);

    const cima = meio - distancia / 2;

    const baixo = meio + distancia / 2;

    return yA <= yB ? [cima, baixo] : [baixo, cima];
}


// as linhas, o ponto do fim de cada uma com o número (se couber) e os pontos da régua
function desenharLinhasCurva(svg, medidas){

    const { pontos, margem, altura, xDe, yDe, comRotulos } = medidas;

    const ultimo = pontos.length - 1;

    const final = pontos[ultimo];

    SERIES_CURVA_MOVIMENTOS.forEach(serie => {

        svg.appendChild(elementoSvg("path", {
            class: `linha-curva curva-${serie.classe}`,
            d: pontos.map((ponto, indice) => `${indice ? "L" : "M"}${xDe(indice).toFixed(1)},${yDe(ponto[serie.campo]).toFixed(1)}`).join(" ")
        }));
    });

    const alturas = afastarRotulosCurva(
        SERIES_CURVA_MOVIMENTOS.map(serie => yDe(final[serie.campo])),
        margem.topo,
        altura - margem.base
    );

    SERIES_CURVA_MOVIMENTOS.forEach((serie, posicao) => {

        svg.appendChild(elementoSvg("circle", { class: `ponto-curva curva-${serie.classe}`, cx: xDe(ultimo), cy: yDe(final[serie.campo]), r: 4 }));

        if(!comRotulos) return;

        const rotulo = elementoSvg("text", { class: "rotulo-fim-curva", x: xDe(ultimo) + 10, y: alturas[posicao] + 4 });

        rotulo.textContent = plural(final[serie.campo], serie.singular, serie.varios);

        svg.appendChild(rotulo);
    });

    return SERIES_CURVA_MOVIMENTOS.map(serie => {

        const ponto = elementoSvg("circle", { class: `ponto-curva curva-${serie.classe}`, r: 5, visibility: "hidden" });

        svg.appendChild(ponto);

        return ponto;
    });
}


// dados: { porSemana, pontos } (curvaDeMovimentos, em movimentos-calculo.js); sem movimento, o texto
function desenharCurvaMovimentos(dados, textoVazio = "Nenhum movimento no período"){

    const area = $("curvaMovimentos");

    curvaMovimentos = null;

    area.querySelector("svg")?.remove();

    area.querySelector(".grafico-vazio")?.remove();

    esconderDicaCurva();

    const final = dados?.pontos.at(-1);

    if(!final || (!final.saidas && !final.retornos)){

        area.appendChild(criar("p", "grafico-vazio", textoVazio));

        return;
    }

    const { pontos, porSemana } = dados;

    const largura = Math.max(260, area.clientWidth);

    const comRotulos = largura >= LARGURA_MINIMA_ROTULO_CURVA;

    const margem = { ...MARGEM_CURVA_MOVIMENTOS, direita: comRotulos ? ESPACO_ROTULO_CURVA : MARGEM_CURVA_MOVIMENTOS.direita };

    const altura = ALTURA_GRAFICO_MOVIMENTOS;

    const passoX = (largura - margem.esquerda - margem.direita) / pontos.length;

    const eixo = eixoDoGrafico(Math.max(final.saidas, final.retornos));

    const xDe = (indice) => margem.esquerda + (indice + 0.5) * passoX;

    const yDe = (valor) => altura - margem.base - valor / eixo.topo * (altura - margem.topo - margem.base);

    const medidas = { pontos, margem, largura, altura, eixo, passoX, xDe, yDe, comRotulos };

    const svg = elementoSvg("svg", {
        width: largura,
        height: altura,
        viewBox: `0 0 ${largura} ${altura}`,
        role: "img",
        tabindex: "0",
        "aria-label": `Somadas de ${diaMes(pontos[0].inicio)} a ${diaMes(final.fim)}: ` +
            `${plural(final.saidas, "saída", "saídas")} e ${plural(final.retornos, "retorno", "retornos")} ` +
            `(saldo ${textoSaldo(final.saidas - final.retornos)}). As setas mostram ${porSemana ? "cada semana" : "cada dia"}; ` +
            "os números também estão na tabela embaixo."
    });

    desenharEixoCurva(svg, medidas);

    const regua = elementoSvg("line", { class: "regua-curva", x1: 0, x2: 0, y1: margem.topo, y2: altura - margem.base, visibility: "hidden" });

    svg.appendChild(regua);

    const destaques = desenharLinhasCurva(svg, medidas);

    svg.addEventListener("pointermove", aoMoverNaCurva);

    svg.addEventListener("pointerdown", aoMoverNaCurva);

    // no dedo, soltar também conta como sair: a dica fica até tocar fora
    svg.addEventListener("pointerleave", evento => {

        if(evento.pointerType !== "touch") esconderDicaCurva();
    });

    svg.addEventListener("keydown", aoTeclarNaCurva);

    svg.addEventListener("focus", () => mostrarDicaCurva(curvaMovimentos?.indice ?? pontos.length - 1));

    svg.addEventListener("blur", esconderDicaCurva);

    area.insertBefore(svg, $("dicaCurvaMovimentos"));

    curvaMovimentos = { svg, pontos, porSemana, regua, destaques, xDe, yDe, inicioX: margem.esquerda, passoX, largura, indice: null };
}


// os números da curva em tabela: só os dias (ou semanas) em que o somado mudou
function desenharNumerosCurvaMovimentos(dados, textoVazio){

    const corpo = $("corpoCurvaMovimentos");

    const mudaram = dados ? dados.pontos.filter(ponto => ponto.mudou) : [];

    if(!mudaram.length){

        linhaVaziaAnalise(corpo, 4, textoVazio);

        return;
    }

    corpo.replaceChildren(...mudaram.map(ponto => linhaMovimentos({
        nome: dataDaCurva(ponto, dados.porSemana),
        saidas: ponto.saidas,
        retornos: ponto.retornos,
        saldo: ponto.saidas - ponto.retornos
    })));
}


// tocou fora da curva (no celular a dica não some sozinha ao soltar o dedo)
document.addEventListener("pointerdown", evento => {

    if(curvaMovimentos && !curvaMovimentos.svg.contains(evento.target)) esconderDicaCurva();
});


let quadroRedesenhoCurva = 0;

// só quando a largura muda: no celular, a barra do navegador muda a altura ao rolar (e redesenhar
// esconderia a dica)
window.addEventListener("resize", () => {

    cancelAnimationFrame(quadroRedesenhoCurva);

    quadroRedesenhoCurva = requestAnimationFrame(() => {

        const curva = curvaMovimentos;

        if(curva && Math.max(260, $("curvaMovimentos").clientWidth) !== curva.largura) desenharCurvaMovimentos(curva);
    });
});
