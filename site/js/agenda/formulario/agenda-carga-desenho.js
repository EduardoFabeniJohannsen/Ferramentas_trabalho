// ======================================
// AGENDA - DESENHO DA CARGA
// ======================================
// Embaixo do aviso de carga do formulário, sempre que a transportadora tem veículo com medidas: o
// 📐 Desenho da carga, do veículo escolhido na caixa Veículo (começa no do motorista; sem ele, no
// primeiro que carrega; cada opção diz se carrega). A escolha não é campo do agendamento: não grava
// rascunho e vale até mudar a transportadora ou o motorista.
// Visto de cima, o veículo (a cabine mostra a frente) com as máquinas arrumadas como na conta do
// aviso (as estreitas lado a lado), com as medidas do veículo e das máquinas; visto de lado, o piso
// da prancha com as máquinas em cima e a linha do limite de 4,40 m. O que não cabe fica em vermelho.
// Embaixo, o número de cada máquina no desenho com as medidas dela, e o peso. Na troca técnica e na
// entrega/coleta, um desenho para a ida e outro para a volta.
//
// Desenhado com caixas (div) em porcentagem, na escala das medidas: as letras ficam
// do mesmo tamanho em qualquer tela. A cabine é só para mostrar a frente (não entra
// na conta). As filas saem de filasDaCarga (carga-veiculo.js), a mesma conta do
// aviso. Fechar o desenho vale para os outros agendamentos, até recarregar a página.

// o tamanho da cabine no desenho, em metros
const CABINE_DESENHO = { comprimento: 1.6, altura: 2.9 };

// o espaço acima da linha do limite (ou da máquina mais alta), na vista de lado
const FOLGA_DESENHO_LADO = 0.45;

// a vista de lado fica com no máximo isso de altura (px): numa prancha curta o desenho todo fica
// mais estreito, na mesma escala, para não ocupar o formulário inteiro
const ALTURA_DESENHO_LADO_PX = 170;

let desenhoCargaFechado = false;

// o veículo escolhido na caixa do desenho: { chave: "transportadora|motorista", id }
let escolhaVeiculoDesenho = null;


// uma caixa do desenho, na posição em % do quadro ({ left: 12.5, width: 40 })
function caixaDesenho(classe, posicao, texto){

    const caixa = criar("div", classe, texto);

    Object.entries(posicao).forEach(([lado, valor]) => { caixa.style[lado] = `${valor.toFixed(3)}%`; });

    return caixa;
}


// "1 a 4" (seguidos) ou "1 e 3"
function numerosDesenho(numeros){

    const seguidos = numeros.every((numero, indice) => !indice || numero === numeros[indice - 1] + 1);

    return seguidos && numeros.length > 1
        ? `${numeros[0]} a ${numeros[numeros.length - 1]}`
        : juntarComE(numeros.map(String));
}


// "WAD44012 · 12,60 × 2,49 m · 3,10 m de altura · 23.200 kg"
function textoMaquinaDesenho(maquina){

    const ate = maquina.ate ? "até " : "";

    return [
        maquina.nome,
        maquina.comprimento && maquina.largura
            ? `${ate}${textoMetros(maquina.comprimento)} × ${textoMetros(maquina.largura)} m`
            : "sem o comprimento e a largura no folder",
        maquina.alturaRetraida && `${ate}${textoMetros(maquina.alturaRetraida)} m de altura`,
        maquina.peso && `${ate}${textoQuilos(maquina.peso)} kg`
    ].filter(Boolean).join(" · ");
}


// as medidas de um desenho: as máquinas numeradas na ordem do formulário, cada uma com a posição
// no veículo (x da frente para trás, y de um lado ao outro, em metros), o comprimento que ocupam e
// o tamanho do quadro (da frente da cabine ao fim da prancha ou da última máquina)
function medidasDoDesenho(veiculo, carga){

    const maquinas = carga.maquinas.map((maquina, indice) => ({ ...maquina, numero: indice + 1 }));

    const largura = numeroCarga(veiculo.largura);

    const comprimento = numeroCarga(veiculo.comprimento);

    const posicoes = [];

    let ocupa = 0;

    filasDaCarga(maquinas, largura).forEach(fila => {

        let lado = 0;

        fila.maquinas.forEach(maquina => {

            posicoes.push({ maquina, x: ocupa, y: lado });

            lado += numeroCarga(maquina.largura);
        });

        ocupa += fila.comprimento;
    });

    const piso = maiorCarga([veiculo.altura_com_patola, veiculo.altura_sem_patola]);

    const alta = maiorCarga(maquinas.filter(maquina => numeroCarga(maquina.comprimento)).map(maquina => maquina.alturaRetraida));

    return {
        maquinas,
        posicoes,
        largura,
        comprimento,
        ocupa,
        piso,
        total: CABINE_DESENHO.comprimento + Math.max(comprimento, ocupa),
        // a altura da vista de lado: o limite, a máquina mais alta em cima do piso ou a cabine
        alturaLado: Math.max(ALTURA_MAXIMA_ESTRADA, piso + alta, CABINE_DESENHO.altura) + FOLGA_DESENHO_LADO
    };
}


// a medida embaixo do desenho: do começo da prancha até onde vai (%), com o texto
function cotaDesenho(medidas, tamanho, texto, passa){

    const cota = criar("div", passa ? "carga-cota carga-passa" : "carga-cota");

    cota.style.marginLeft = `${(CABINE_DESENHO.comprimento / medidas.total * 100).toFixed(3)}%`;

    cota.style.width = `${(tamanho / medidas.total * 100).toFixed(3)}%`;

    cota.appendChild(criar("span", "", texto));

    return cota;
}


// visto de cima: a cabine, a prancha e as máquinas; embaixo, as medidas da prancha e das máquinas
function vistaDeCima(medidas, veiculo){

    const desenhaveis = medidas.posicoes.filter(({ maquina }) =>
        numeroCarga(maquina.comprimento) && numeroCarga(maquina.largura)
    );

    const larguraCarga = maiorCarga(desenhaveis.map(({ maquina, y }) => y + numeroCarga(maquina.largura)));

    const altura = Math.max(medidas.largura, larguraCarga);

    const emX = (metros) => metros / medidas.total * 100;

    const emY = (metros) => metros / altura * 100;

    const quadro = criar("div", "carga-planta");

    quadro.style.aspectRatio = `${medidas.total} / ${altura}`;

    quadro.append(
        caixaDesenho("carga-cabine", {
            left: 0, width: emX(CABINE_DESENHO.comprimento - 0.2), top: emY(medidas.largura * 0.08), height: emY(medidas.largura * 0.84)
        }),
        caixaDesenho("carga-prancha", {
            left: emX(CABINE_DESENHO.comprimento), width: emX(medidas.comprimento), top: 0, height: emY(medidas.largura)
        })
    );

    desenhaveis.forEach(({ maquina, x, y }) => {

        const comprimento = numeroCarga(maquina.comprimento);

        const largura = numeroCarga(maquina.largura);

        const passa =
            x + comprimento > medidas.comprimento + FOLGA_CARGA ||
            y + largura > medidas.largura + FOLGA_CARGA;

        const caixa = caixaDesenho(
            passa ? "carga-maquina carga-passa" : "carga-maquina",
            { left: emX(CABINE_DESENHO.comprimento + x), width: emX(comprimento), top: emY(y), height: emY(largura) },
            String(maquina.numero)
        );

        caixa.title = textoMaquinaDesenho(maquina);

        quadro.appendChild(caixa);
    });

    const vista = criar("div", "carga-vista");

    const ate = ateNaCarga(medidas.maquinas);

    vista.append(
        criar("small", "", "Visto de cima"),
        quadro,
        cotaDesenho(
            medidas,
            medidas.comprimento,
            `${primeiraMaiuscula(nomeDoVeiculo(veiculo).nome)}: ${textoMetros(medidas.comprimento)} × ${textoMetros(medidas.largura)} m`,
            false
        )
    );

    if(medidas.ocupa && larguraCarga){

        vista.appendChild(
            cotaDesenho(
                medidas,
                medidas.ocupa,
                `Máquinas: ${ate}${textoMetros(medidas.ocupa)} × ${textoMetros(larguraCarga)} m`,
                medidas.ocupa > medidas.comprimento + FOLGA_CARGA || larguraCarga > medidas.largura + FOLGA_CARGA
            )
        );
    }

    return vista;
}


// visto de lado: a prancha até o piso, as máquinas em cima e a linha do limite da estrada
// (null: sem a altura do piso ou das máquinas)
function vistaDeLado(medidas){

    const desenhaveis = medidas.posicoes.filter(({ maquina }) =>
        numeroCarga(maquina.comprimento) && numeroCarga(maquina.alturaRetraida)
    );

    if(!medidas.piso || !desenhaveis.length) return null;

    const maisAlta = desenhaveis.reduce((alta, item) =>
        numeroCarga(item.maquina.alturaRetraida) > numeroCarga(alta.maquina.alturaRetraida) ? item : alta
    );

    const total = medidas.piso + numeroCarga(maisAlta.maquina.alturaRetraida);

    const altura = medidas.alturaLado;

    const emX = (metros) => metros / medidas.total * 100;

    const emY = (metros) => metros / altura * 100;

    const quadro = criar("div", "carga-lado");

    quadro.style.aspectRatio = `${medidas.total} / ${altura}`;

    quadro.append(
        caixaDesenho("carga-cabine", {
            left: 0, width: emX(CABINE_DESENHO.comprimento - 0.2), bottom: 0, height: emY(CABINE_DESENHO.altura)
        }),
        caixaDesenho(
            "carga-prancha",
            { left: emX(CABINE_DESENHO.comprimento), width: emX(medidas.comprimento), bottom: 0, height: emY(medidas.piso) },
            `piso a ${textoMetros(medidas.piso)} m`
        )
    );

    desenhaveis.forEach(({ maquina, x }) => {

        const alta = numeroCarga(maquina.alturaRetraida);

        const passa = medidas.piso + alta > ALTURA_MAXIMA_ESTRADA + FOLGA_CARGA;

        const caixa = caixaDesenho(
            passa ? "carga-maquina carga-passa" : "carga-maquina",
            {
                left: emX(CABINE_DESENHO.comprimento + x),
                width: emX(numeroCarga(maquina.comprimento)),
                bottom: emY(medidas.piso),
                height: emY(alta)
            }
        );

        caixa.title = textoMaquinaDesenho(maquina);

        quadro.appendChild(caixa);
    });

    const limite = caixaDesenho("carga-limite", { left: 0, width: 100, bottom: emY(ALTURA_MAXIMA_ESTRADA) });

    limite.appendChild(criar("span", "", `limite da estrada: ${textoMetros(ALTURA_MAXIMA_ESTRADA)} m`));

    quadro.append(
        limite,
        caixaDesenho(
            total > ALTURA_MAXIMA_ESTRADA + FOLGA_CARGA ? "carga-altura carga-passa" : "carga-altura",
            { left: emX(CABINE_DESENHO.comprimento + maisAlta.x), bottom: emY(total) },
            `${ateNaCarga([maisAlta.maquina])}${textoMetros(total)} m`
        )
    );

    const vista = criar("div", "carga-vista");

    vista.append(criar("small", "", "Visto de lado"), quadro);

    return vista;
}


// o número de cada máquina no desenho com as medidas dela, e o peso contra o que o veículo carrega
function legendaDesenho(medidas, veiculo){

    const grupos = [];

    medidas.maquinas.forEach(maquina => {

        const grupo = grupos.find(item => item.maquina.nome === maquina.nome);

        if(grupo) grupo.numeros.push(maquina.numero);

        else grupos.push({ maquina, numeros: [maquina.numero] });
    });

    const legenda = criar("div", "carga-legenda");

    grupos.forEach(({ maquina, numeros }) => {

        legenda.appendChild(criar("span", "", `${numerosDesenho(numeros)} · ${textoMaquinaDesenho(maquina)}`));
    });

    const peso = somaCarga(medidas.maquinas.map(maquina => maquina.peso));

    const capacidade = numeroCarga(veiculo.capacidade_carga);

    if(peso){

        const ate = ateNaCarga(medidas.maquinas);

        legenda.appendChild(
            criar(
                "span",
                capacidade && peso > capacidade + FOLGA_CARGA ? "carga-peso carga-passa" : "carga-peso",
                capacidade
                    ? `Peso: ${ate}${textoQuilos(peso)} de ${textoQuilos(capacidade)} kg`
                    : `Peso: ${ate}${textoQuilos(peso)} kg`
            )
        );
    }

    return legenda;
}


// a escolha da caixa só vale com a mesma transportadora e o mesmo motorista
const chaveEscolhaDesenho = (transportadora) => `${transportadora}|${$("agMotorista").value}`;


// o veículo do desenho: o escolhido na caixa, senão o do motorista, senão o primeiro que carrega
// tudo, senão o primeiro
function veiculoDoDesenho(veiculos, cargas, transportadora){

    const escolhido =
        escolhaVeiculoDesenho?.chave === chaveEscolhaDesenho(transportadora) &&
        veiculos.find(veiculo => String(veiculo.id) === String(escolhaVeiculoDesenho.id));

    const doMotorista = veiculoDoFormulario(transportadora);

    return escolhido ||
        veiculos.find(veiculo => veiculo === doMotorista) ||
        veiculos.find(veiculo => carregaTudo(veiculo, cargas)) ||
        veiculos[0];
}


// "Prancha AAA1A11 (João) · ✅ carrega"
function nomeVeiculoDesenho(veiculo, transportadora, cargas){

    const quem = motoristasCadastrados
        .filter(motorista =>
            motorista.transportadora === transportadora &&
            String(veiculoDoMotorista[motorista.id]) === String(veiculo.id)
        )
        .map(motorista => motorista.nome);

    return `${primeiraMaiuscula(nomeDoVeiculo(veiculo).nome)} ${placasDoVeiculoCarga(veiculo)}`.trim() +
        (quem.length ? ` (${juntarComE(quem)})` : "") +
        (carregaTudo(veiculo, cargas) ? " · ✅ carrega" : " · ⚠️ não carrega");
}


// a caixa Veículo, em cima do desenho
function criarEscolhaVeiculo(veiculos, veiculo, transportadora, cargas){

    const rotulo = criar("label", "carga-escolha", "Veículo");

    const seletor = criar("select");

    veiculos.forEach(item => {

        const opcao = criar("option", "", nomeVeiculoDesenho(item, transportadora, cargas));

        opcao.value = String(item.id);

        opcao.selected = item === veiculo;

        seletor.appendChild(opcao);
    });

    // não é campo do agendamento: não grava rascunho nem conta como alteração
    seletor.addEventListener("input", evento => evento.stopPropagation());

    seletor.addEventListener("change", evento => {

        evento.stopPropagation();

        escolhaVeiculoDesenho = { chave: chaveEscolhaDesenho(transportadora), id: seletor.value };

        atualizarCargaVeiculo();
    });

    rotulo.appendChild(seletor);

    return rotulo;
}


// o 📐 Desenho da carga do formulário (null: a transportadora sem veículo com o comprimento, sem o
// folder ou sem máquina com as medidas)
function desenhoDoFormulario(){

    const transportadora = $("agTransportadora").value;

    const veiculos = veiculosCadastrados.filter(veiculo =>
        veiculo.transportadora === transportadora && numeroCarga(veiculo.comprimento) > 0
    );

    if(!transportadora || !veiculos.length || !maquinasFolderAgenda.length) return null;

    const cargas = cargasDoFormulario();

    const comMaquinas = cargas.filter(carga => carga.maquinas.length);

    if(!comMaquinas.length) return null;

    const veiculo = veiculoDoDesenho(veiculos, comMaquinas, transportadora);

    return criarDesenhoCarga(veiculo, cargas, criarEscolhaVeiculo(veiculos, veiculo, transportadora, comMaquinas));
}


// o desenho de um veículo, com a caixa Veículo em cima
function criarDesenhoCarga(veiculo, cargas, escolha){

    const comMaquinas = cargas.filter(carga => carga.maquinas.length);

    const caixa = criar("details", "carga-desenho");

    caixa.open = !desenhoCargaFechado;

    const titulo = criar("summary", "", "📐 Desenho da carga");

    // guarda no clique, antes de abrir ou fechar (o teclado também clica). O "toggle" chega depois:
    // se o aviso redesenhou nesse meio tempo, o do desenho antigo e o do novo (que já nasce aberto)
    // desfaziam a escolha
    titulo.addEventListener("click", () => { desenhoCargaFechado = caixa.open; });

    caixa.append(titulo, escolha);

    comMaquinas.forEach(carga => {

        const medidas = medidasDoDesenho(veiculo, carga);

        const viagem = criar("div", "carga-viagem");

        // com recolha, a ida e a volta
        if(cargas.length > 1) viagem.appendChild(criar("strong", "", carga.volta ? "Volta" : "Ida"));

        const vistas = criar("div", "carga-vistas");

        vistas.style.maxWidth = `${Math.round(ALTURA_DESENHO_LADO_PX * medidas.total / medidas.alturaLado)}px`;

        if(medidas.largura) vistas.appendChild(vistaDeCima(medidas, veiculo));

        const lado = vistaDeLado(medidas);

        if(lado) vistas.appendChild(lado);

        viagem.append(vistas, legendaDesenho(medidas, veiculo));

        caixa.appendChild(viagem);
    });

    return caixa;
}
