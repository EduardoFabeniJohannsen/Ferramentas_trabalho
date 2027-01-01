// ======================================
// O VEÍCULO CARREGA? (AGENDA, ESTOQUE E VIAGENS)
// ======================================
// A conta de se um veículo das transportadoras (prancha ou carreta, cadastrado em Transportadoras)
// leva as máquinas, pelas medidas do folder das plataformas: o peso somado contra a capacidade de
// carga, a largura e o comprimento contra os do veículo (máquinas estreitas vão lado a lado) e a
// altura: a da prancha (a maior das duas, com e sem patola) mais a altura retraída da máquina não
// pode passar de 4,40 m. Usada pelo aviso do formulário da agenda (agenda-carga-veiculo.js), pelo
// 🚚 Quem carrega do estoque (estoque-carga.js) e pelo 🚚 Equipamentos da tabela de fretes da Viagens
// (viagens-fretes-calculo.js: cada versão do modelo com as medidas dela).
//
// Com a versão da máquina, as medidas dela; só com o modelo (ou sem saber a versão), as maiores das
// versões do modelo no folder ("até"). medidasDaConta dá cada medida (a do veículo, a das máquinas
// e se passa), para as tabelas do estoque; problemasDaCarga, só o texto do que passa, para o aviso
// da agenda. Os números saem do jeito do folder (textoMetros e textoQuilos, de
// folder-plataformas.js, que carrega antes).

const TABELA_VEICULOS = "veiculos";

// as colunas da tabela veiculos que a conta usa
const CAMPOS_VEICULO_CARGA =
    "id, transportadora, tipo, placa, placa2, largura, comprimento, altura_com_patola, altura_sem_patola, capacidade_carga";

const ALTURA_MAXIMA_ESTRADA = configuracao("ALTURA_MAXIMA_ESTRADA");

// as contas com metros deixam resto (1,3 + 3,1 dá 4,4000000000000004)
const FOLGA_CARGA = 0.001;

// as medidas do folder que entram na conta
const CAMPOS_MAQUINA_CARGA = ["peso", "comprimento", "largura", "alturaRetraida"];


const numeroCarga = (valor) => Number(valor) || 0;

const somaCarga = (valores) => valores.reduce((total, valor) => total + numeroCarga(valor), 0);

const maiorCarga = (valores) => Math.max(0, ...valores.map(numeroCarga));

const placasDoVeiculoCarga = (veiculo) => [veiculo.placa, veiculo.placa2].filter(Boolean).join(" + ");

const primeiraMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "a, b e c"
const juntarComE = (partes) =>
    partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0] || "";

const ateNaCarga = (maquinas) => maquinas.some(maquina => maquina.ate) ? "até " : "";


// só veículo com alguma medida entra na conta
function veiculoComMedidas(veiculo){

    return ["capacidade_carga", "comprimento", "largura", "altura_com_patola", "altura_sem_patola"]
        .some(campo => numeroCarga(veiculo[campo]) > 0);
}


// Prancha e Carreta; outro tipo vira "o veículo"
function nomeDoVeiculo(veiculo){

    const tipo = String(veiculo.tipo || "").toLowerCase();

    return ["prancha", "carreta"].includes(tipo)
        ? { artigo: "a", de: "da", nome: tipo }
        : { artigo: "o", de: "do", nome: "veículo" };
}


// as versões do folder de um patrimônio ou de um modelo: WTE8O079 -> as do WTE8O; WTE8 (mais curto
// que o modelo do folder) -> as do WTE8O e as do WTE8C. SUB e INUTI no começo não contam
function versoesParaCarga(texto, maquinas){

    const patrimonio = String(texto || "").trim().toUpperCase().replace(/^(SUB|INUTI)/, "");

    const codigo = codigoFolderDoPatrimonio(patrimonio, maquinas);

    if(codigo) return maquinas.filter(maquina => maquina.modelo === codigo);

    return /^[A-Z]+\d+$/.test(patrimonio) ? maquinas.filter(maquina => maquina.modelo.startsWith(patrimonio)) : [];
}


// { nome, peso, comprimento, largura, alturaRetraida, ate, versoes (quantas) } para a conta: a maior
// medida das versões
function medidasParaCarga(nome, versoes){

    const medidas = { nome, versoes: versoes.length };

    CAMPOS_MAQUINA_CARGA.forEach(campo => {

        const valores = versoes.map(maquina => maquina[campo]).filter(valor => valor != null);

        medidas[campo] = valores.length ? Math.max(...valores) : null;
    });

    // versões com medidas diferentes: a conta vai com a maior ("até")
    medidas.ate = CAMPOS_MAQUINA_CARGA.some(campo => new Set(versoes.map(maquina => maquina[campo])).size > 1);

    return medidas;
}


// as filas da carga, da frente para trás: as estreitas dividem a fila (lado a lado) quando cabem na
// largura do veículo; as outras vão uma atrás da outra. [{ largura, comprimento, maquinas }] (a
// máquina sem largura fica sozinha numa fila, com largura Infinity). O desenho do formulário da
// agenda (agenda-carga-desenho.js) usa as mesmas filas
function filasDaCarga(maquinas, largura){

    const filas = [];

    [...maquinas]
        .sort((a, b) => numeroCarga(b.largura) - numeroCarga(a.largura))
        .forEach(maquina => {

            const larga = numeroCarga(maquina.largura);

            const fila = larga && largura && filas.find(item => item.largura + larga <= largura + FOLGA_CARGA);

            if(fila){

                fila.largura += larga;

                fila.comprimento = Math.max(fila.comprimento, numeroCarga(maquina.comprimento));

                fila.maquinas.push(maquina);

            }else{

                filas.push({ largura: larga || Infinity, comprimento: numeroCarga(maquina.comprimento), maquinas: [maquina] });
            }
        });

    return filas;
}


// o comprimento que as máquinas ocupam: o das filas somadas
function comprimentoDaCarga(maquinas, largura){

    return somaCarga(filasDaCarga(maquinas, largura).map(fila => fila.comprimento));
}


// cada medida da conta, na ordem do aviso: { medida, doVeiculo (a capacidade, a largura, o
// comprimento ou a altura da prancha; 0 = sem cadastro), daCarga (o das máquinas), confere (os dois
// existem), passa (não cabe) e o texto do que passa }. Na altura, total = a prancha mais a máquina
// mais alta, que não pode passar de 4,40 m
function medidasDaConta(veiculo, maquinas){

    const uma = maquinas.length === 1;

    const ate = ateNaCarga(maquinas);

    const { artigo, de, nome } = nomeDoVeiculo(veiculo);

    const capacidade = numeroCarga(veiculo.capacidade_carga);

    const peso = somaCarga(maquinas.map(maquina => maquina.peso));

    const larguraVeiculo = numeroCarga(veiculo.largura);

    const largura = maiorCarga(maquinas.map(maquina => maquina.largura));

    const comprimentoVeiculo = numeroCarga(veiculo.comprimento);

    const comprimento = comprimentoDaCarga(maquinas, larguraVeiculo);

    const prancha = maiorCarga([veiculo.altura_com_patola, veiculo.altura_sem_patola]);

    const alta = maiorCarga(maquinas.map(maquina => maquina.alturaRetraida));

    const medida = (nomeMedida, doVeiculo, daCarga, passa, texto) =>
        ({ medida: nomeMedida, doVeiculo, daCarga, confere: !!doVeiculo && !!daCarga, passa, texto: passa ? texto : "" });

    return [
        medida("peso", capacidade, peso, !!capacidade && peso > capacidade + FOLGA_CARGA,
            `${uma ? "pesa" : "pesam juntas"} ${ate}${textoQuilos(peso)} kg (${artigo} ${nome} carrega ${textoQuilos(capacidade)} kg)`),
        medida("largura", larguraVeiculo, largura, !!larguraVeiculo && largura > larguraVeiculo + FOLGA_CARGA,
            `${uma ? "tem" : "a mais larga tem"} ${ate}${textoMetros(largura)} m de largura (${artigo} ${nome} tem ${textoMetros(larguraVeiculo)} m)`),
        medida("comprimento", comprimentoVeiculo, comprimento, !!comprimentoVeiculo && comprimento > comprimentoVeiculo + FOLGA_CARGA,
            `${uma ? "tem" : "precisam de"} ${ate}${textoMetros(comprimento)} m de comprimento (${artigo} ${nome} tem ${textoMetros(comprimentoVeiculo)} m)`),
        {
            ...medida("altura", prancha, alta, !!prancha && !!alta && prancha + alta > ALTURA_MAXIMA_ESTRADA + FOLGA_CARGA,
                `${uma ? "fica" : "a mais alta fica"} com ${ate}${textoMetros(prancha + alta)} m de altura em cima ${de} ${nome} (o limite da estrada é ${textoMetros(ALTURA_MAXIMA_ESTRADA)} m)`),
            total: prancha + alta
        }
    ];
}


// o que não deixa o veículo levar as máquinas: [texto] (vazio = carrega)
function problemasDaCarga(veiculo, maquinas){

    return medidasDaConta(veiculo, maquinas).filter(item => item.passa).map(item => item.texto);
}
