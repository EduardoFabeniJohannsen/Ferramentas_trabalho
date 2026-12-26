// ======================================
// ADMIN - ARMAZENAMENTO (GRÁFICO DO CRESCIMENTO)
// ======================================
// O tamanho do banco e dos arquivos dia a dia, em duas linhas (SVG, sem biblioteca: a CSP só deixa script do próprio site), com a legenda, o nome e o número no fim de cada linha e a régua que acompanha o mouse, o dedo ou as setas do teclado mostrando os números do dia. Os mesmos números ficam na tabela embaixo (Ver os números de cada dia, admin-armazenamento-tabelas.js). Com a aba escondida não desenha (a largura seria zero): desenha ao abrir a aba e quando a tela muda de largura.
//
// As cores ficam no admin-armazenamento.css, pela classe de cada linha.

const ALTURA_GRAFICO_ARMAZENAMENTO = 220;

const MARGEM_GRAFICO_ARMAZENAMENTO = { topo: 14, direita: 16, base: 26, esquerda: 60 };

// o espaço do nome e do número no fim de cada linha; na tela estreita eles somem (fica a legenda)
const ESPACO_ROTULO_FIM_ARMAZENAMENTO = 124;

const LARGURA_MINIMA_ROTULO_FIM = 520;

// os nomes no fim das linhas precisam dessa distância entre si, senão ficam só na legenda
const DISTANCIA_ROTULOS_FIM = 16;

// espaço mínimo para cada data embaixo, sem encavalar
const ESPACO_DATA_ARMAZENAMENTO = 64;

// mais estreito que isso, o gráfico rola de lado dentro da caixa dele (admin-armazenamento.css)
const LARGURA_MINIMA_GRAFICO_ARMAZENAMENTO = 280;

const SERIES_ARMAZENAMENTO = [
    { campo: "banco", nome: "Banco", classe: "serie-banco" },
    { campo: "arquivos", nome: "Arquivos", classe: "serie-arquivos" }
];

const DIAS_SEMANA_ARMAZENAMENTO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// os dias do último desenho (para redesenhar ao abrir a aba ou mudar a largura)
let diasGraficoArmazenamento = null;

let graficoArmazenamento = null;


const larguraGraficoArmazenamento = (area) => Math.max(LARGURA_MINIMA_GRAFICO_ARMAZENAMENTO, area.clientWidth);


function svgArmazenamento(tag, atributos = {}){

    const elemento = document.createElementNS("http://www.w3.org/2000/svg", tag);

    Object.entries(atributos).forEach(([nome, valor]) => elemento.setAttribute(nome, valor));

    return elemento;
}


// um passo redondo para o eixo (1, 2, 2,5 ou 5 vezes 10^n bytes), uns 4 degraus até o topo
function eixoArmazenamento(maximo){

    const bruto = Math.max(maximo, 1e6) / 4;

    const base = 10 ** Math.floor(Math.log10(bruto));

    const passo = [1, 2, 2.5, 5, 10].map(fator => fator * base).find(valor => valor >= bruto);

    return { passo, topo: Math.max(passo, Math.ceil(maximo / passo) * passo) };
}


// "2026-12-26" -> "26/12"
function dataCurtaArmazenamento(dia){

    const [, mes, numero] = dia.split("-");

    return `${numero}/${mes}`;
}


// "2026-12-26" -> "sáb, 26/12/2026"
function dataLongaArmazenamento(dia){

    const [ano, mes, numero] = dia.split("-").map(Number);

    return `${DIAS_SEMANA_ARMAZENAMENTO[new Date(Date.UTC(ano, mes - 1, numero)).getUTCDay()]}, ${dataBR(dia)}`;
}


function esconderDicaArmazenamento(){

    const dica = $("dicaArmazenamento");

    if(dica) dica.hidden = true;

    if(!graficoArmazenamento) return;

    graficoArmazenamento.regua.setAttribute("visibility", "hidden");

    graficoArmazenamento.destaques.forEach(ponto => ponto.setAttribute("visibility", "hidden"));
}


function mostrarDicaArmazenamento(indice){

    const grafico = graficoArmazenamento;

    const dia = grafico?.dias[indice];

    if(!dia) return;

    grafico.indice = indice;

    const x = grafico.xDe(dia.dia);

    grafico.regua.setAttribute("x1", x);

    grafico.regua.setAttribute("x2", x);

    grafico.regua.setAttribute("visibility", "visible");

    grafico.destaques.forEach((ponto, posicao) => {

        ponto.setAttribute("cx", x);

        ponto.setAttribute("cy", grafico.yDe(dia[SERIES_ARMAZENAMENTO[posicao].campo]));

        ponto.setAttribute("visibility", "visible");
    });

    // o número em destaque e o nome depois: quem olha já sabe a linha e quer o número
    const linhas = SERIES_ARMAZENAMENTO.map(serie => {

        const linha = criar("div", "linha-dica-armazenamento");

        linha.append(criar("span", `chave-linha ${serie.classe}`), criar("strong", "", formatarBytes(dia[serie.campo])), ` ${serie.nome}`);

        return linha;
    });

    const dica = $("dicaArmazenamento");

    dica.replaceChildren(criar("div", "titulo-dica-armazenamento", dataLongaArmazenamento(dia.dia)), ...linhas);

    dica.hidden = false;

    // à direita da régua; sem espaço, à esquerda
    const largura = dica.offsetWidth;

    dica.style.left = `${x + 12 + largura <= grafico.largura ? x + 12 : Math.max(0, x - 12 - largura)}px`;

    dica.style.top = `${grafico.svg.offsetTop + 6}px`;
}


// o dia mais perto do x: a régua acha o dia, ninguém precisa acertar a linha
function indiceArmazenamentoNoX(x){

    const grafico = graficoArmazenamento;

    let melhor = 0;

    grafico.dias.forEach((dia, indice) => {

        if(Math.abs(grafico.xDe(dia.dia) - x) < Math.abs(grafico.xDe(grafico.dias[melhor].dia) - x)) melhor = indice;
    });

    return melhor;
}


function aoMoverNoGraficoArmazenamento(evento){

    if(!graficoArmazenamento) return;

    mostrarDicaArmazenamento(indiceArmazenamentoNoX(evento.clientX - graficoArmazenamento.svg.getBoundingClientRect().left));
}


// pelo teclado: as setas andam de dia em dia; Home e End vão para as pontas
function aoTeclarNoGraficoArmazenamento(evento){

    const grafico = graficoArmazenamento;

    if(!grafico) return;

    const ultimo = grafico.dias.length - 1;

    const atual = grafico.indice ?? ultimo;

    const novo = { ArrowLeft: atual - 1, ArrowRight: atual + 1, Home: 0, End: ultimo }[evento.key];

    if(novo === undefined) return;

    evento.preventDefault();

    mostrarDicaArmazenamento(Math.min(Math.max(novo, 0), ultimo));
}


function criarLegendaArmazenamento(){

    const legenda = criar("div", "legenda-armazenamento");

    SERIES_ARMAZENAMENTO.forEach(serie => {

        const item = criar("span", "item-legenda-armazenamento");

        item.append(criar("span", `chave-linha ${serie.classe}`), serie.nome);

        legenda.appendChild(item);
    });

    return legenda;
}


// a grade (linhas finas e contínuas; a do zero mais forte) e os números do eixo
function desenharEixoArmazenamento(svg, medidas){

    const { margem, largura, passo, topo, yDe } = medidas;

    for(let valor = 0; valor <= topo + passo / 2; valor += passo){

        svg.appendChild(svgArmazenamento("line", {
            class: valor ? "grade-armazenamento" : "base-armazenamento",
            x1: margem.esquerda, x2: largura - margem.direita, y1: yDe(valor), y2: yDe(valor)
        }));

        const rotulo = svgArmazenamento("text", { x: margem.esquerda - 8, y: yDe(valor) + 4, "text-anchor": "end" });

        rotulo.textContent = valor ? formatarBytes(valor) : "0";

        svg.appendChild(rotulo);
    }
}


// as datas embaixo: o último dia sempre; os outros, se não encavalam com o anterior nem com o último
function desenharDatasArmazenamento(svg, medidas){

    const { dias, altura, xDe } = medidas;

    const xFinal = xDe(dias[dias.length - 1].dia);

    let anterior = -Infinity;

    dias.forEach((dia, indice) => {

        const x = xDe(dia.dia);

        const ehUltimo = indice === dias.length - 1;

        if(!ehUltimo && (x - anterior < ESPACO_DATA_ARMAZENAMENTO || xFinal - x < ESPACO_DATA_ARMAZENAMENTO)) return;

        const data = svgArmazenamento("text", { x, y: altura - 6, "text-anchor": indice === 0 ? "start" : (ehUltimo ? "end" : "middle") });

        data.textContent = dataCurtaArmazenamento(dia.dia);

        svg.appendChild(data);

        anterior = x;
    });
}


// as linhas, o ponto do último dia com o nome e o número (se couberem) e os pontos da régua
function desenharLinhasArmazenamento(svg, medidas){

    const { dias, xDe, yDe, comRotulos } = medidas;

    const final = dias[dias.length - 1];

    const xFinal = xDe(final.dia);

    SERIES_ARMAZENAMENTO.forEach(serie => {

        svg.appendChild(svgArmazenamento("path", {
            class: `linha-armazenamento ${serie.classe}`,
            d: dias.map((dia, indice) => `${indice ? "L" : "M"}${xDe(dia.dia).toFixed(1)},${yDe(dia[serie.campo]).toFixed(1)}`).join(" ")
        }));
    });

    const fins = SERIES_ARMAZENAMENTO.map(serie => ({ serie, y: yDe(final[serie.campo]) }));

    const cabem = comRotulos && fins.every((fim, i) => fins.every((outro, j) => i === j || Math.abs(fim.y - outro.y) >= DISTANCIA_ROTULOS_FIM));

    fins.forEach(({ serie, y }) => {

        svg.appendChild(svgArmazenamento("circle", { class: `ponto-armazenamento ${serie.classe}`, cx: xFinal, cy: y, r: 4 }));

        if(!cabem) return;

        const rotulo = svgArmazenamento("text", { class: "rotulo-fim-armazenamento", x: xFinal + 10, y: y + 4 });

        rotulo.textContent = `${serie.nome} ${formatarBytes(final[serie.campo])}`;

        svg.appendChild(rotulo);
    });

    return SERIES_ARMAZENAMENTO.map(serie => {

        const ponto = svgArmazenamento("circle", { class: `ponto-armazenamento ${serie.classe}`, r: 5, visibility: "hidden" });

        svg.appendChild(ponto);

        return ponto;
    });
}


// dias: [{ dia, banco, arquivos }] do mais antigo para o mais novo; null = ainda sem leitura
function desenharGraficoArmazenamento(dias){

    diasGraficoArmazenamento = dias;

    const area = $("graficoArmazenamento");

    // com a aba escondida a largura é zero: desenha quando a aba abrir
    if(!area || area.offsetParent === null) return;

    graficoArmazenamento = null;

    area.querySelectorAll(":scope > :not(#dicaArmazenamento)").forEach(filho => filho.remove());

    esconderDicaArmazenamento();

    if(!dias) return;

    if(dias.length < 2){

        area.appendChild(criar("p", "grafico-vazio-armazenamento", "O gráfico aparece a partir do 2º dia registrado (um registro por dia)."));

        return;
    }

    const largura = larguraGraficoArmazenamento(area);

    const comRotulos = largura >= LARGURA_MINIMA_ROTULO_FIM;

    const margem = { ...MARGEM_GRAFICO_ARMAZENAMENTO, direita: comRotulos ? ESPACO_ROTULO_FIM_ARMAZENAMENTO : MARGEM_GRAFICO_ARMAZENAMENTO.direita };

    const altura = ALTURA_GRAFICO_ARMAZENAMENTO;

    const alturaUtil = altura - margem.topo - margem.base;

    const primeiro = numeroDoDiaArmazenamento(dias[0].dia);

    const intervalo = numeroDoDiaArmazenamento(dias[dias.length - 1].dia) - primeiro;

    const { passo, topo } = eixoArmazenamento(Math.max(...dias.flatMap(dia => SERIES_ARMAZENAMENTO.map(serie => dia[serie.campo]))));

    const xDe = (dia) => margem.esquerda + (numeroDoDiaArmazenamento(dia) - primeiro) / intervalo * (largura - margem.esquerda - margem.direita);

    const yDe = (valor) => margem.topo + alturaUtil - valor / topo * alturaUtil;

    const medidas = { dias, margem, largura, altura, passo, topo, xDe, yDe, comRotulos };

    const final = dias[dias.length - 1];

    const svg = svgArmazenamento("svg", {
        width: largura,
        height: altura,
        viewBox: `0 0 ${largura} ${altura}`,
        role: "img",
        tabindex: "0",
        "aria-label": `Crescimento de ${dataBR(dias[0].dia)} a ${dataBR(final.dia)}: ` +
            SERIES_ARMAZENAMENTO.map(serie => `${serie.nome} de ${formatarBytes(dias[0][serie.campo])} para ${formatarBytes(final[serie.campo])}`).join("; ") +
            ". As setas mostram cada dia; os números também estão na tabela embaixo."
    });

    desenharEixoArmazenamento(svg, medidas);

    desenharDatasArmazenamento(svg, medidas);

    const regua = svgArmazenamento("line", { class: "regua-armazenamento", x1: 0, x2: 0, y1: margem.topo, y2: margem.topo + alturaUtil, visibility: "hidden" });

    svg.appendChild(regua);

    const destaques = desenharLinhasArmazenamento(svg, medidas);

    svg.addEventListener("pointermove", aoMoverNoGraficoArmazenamento);

    svg.addEventListener("pointerdown", aoMoverNoGraficoArmazenamento);

    // no dedo, soltar também conta como sair: a dica fica até tocar fora
    svg.addEventListener("pointerleave", evento => {

        if(evento.pointerType !== "touch") esconderDicaArmazenamento();
    });

    svg.addEventListener("keydown", aoTeclarNoGraficoArmazenamento);

    svg.addEventListener("focus", () => mostrarDicaArmazenamento(graficoArmazenamento?.indice ?? dias.length - 1));

    svg.addEventListener("blur", esconderDicaArmazenamento);

    area.insertBefore(criarLegendaArmazenamento(), $("dicaArmazenamento"));

    area.insertBefore(svg, $("dicaArmazenamento"));

    graficoArmazenamento = { svg, dias, xDe, yDe, regua, destaques, largura, indice: null };
}


// ao abrir a aba (admin-abas.js) e quando a largura muda
function redesenharGraficoArmazenamento(){

    desenharGraficoArmazenamento(diasGraficoArmazenamento);
}


// tocou fora do gráfico (no celular a dica não some sozinha ao soltar o dedo)
document.addEventListener("pointerdown", evento => {

    if(graficoArmazenamento && !graficoArmazenamento.svg.contains(evento.target)) esconderDicaArmazenamento();
});


let quadroRedesenhoArmazenamento = 0;

// só quando a largura muda: no celular, a barra do navegador muda a altura ao rolar (e
// redesenhar esconderia a dica)
function aoMudarTamanhoArmazenamento(){

    const area = $("graficoArmazenamento");

    if(graficoArmazenamento && area && larguraGraficoArmazenamento(area) === graficoArmazenamento.largura) return;

    redesenharGraficoArmazenamento();
}

window.addEventListener("resize", () => {

    cancelAnimationFrame(quadroRedesenhoArmazenamento);

    quadroRedesenhoArmazenamento = requestAnimationFrame(aoMudarTamanhoArmazenamento);
});
