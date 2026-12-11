// ======================================
// AGENDA - O VEÍCULO CARREGA?
// ======================================
// Embaixo do Motorista do formulário: se o veículo do motorista (escolhido em Transportadoras)
// carrega as máquinas do agendamento, pelas medidas do folder das plataformas. Confere o peso
// somado contra a capacidade de carga, a largura e o comprimento contra os do veículo (máquinas
// estreitas vão lado a lado) e a altura: a da prancha (a maior das duas, com e sem patola) mais a
// altura retraída da máquina não pode passar de 4,40 m. A máquina de recolha conta à parte (vai na
// volta). Não carrega: diz o que passa e quem da transportadora carrega. Sem motorista, ou com
// motorista sem veículo, avisa quando nenhum veículo da transportadora carrega (ou só alguns). Só
// avisa: salvar continua livre.
//
// As medidas são as da versão da máquina quando o patrimônio está no pátio (a marca e o modelo de
// fábrica vêm da função estoque_disponiveis, lida uma vez); só com o modelo, ou com a máquina fora
// do pátio, as maiores das versões do modelo no folder ("até"). Os veículos, o veículo de cada
// motorista e o folder vêm de agenda-veiculos.js.

// altura máxima do veículo com a carga, na estrada (resolução do Contran)
const ALTURA_MAXIMA_ESTRADA = 4.4;

// as contas com metros deixam resto (1,3 + 3,1 dá 4,4000000000000004)
const FOLGA_CARGA = 0.001;

// as medidas do folder que entram na conta
const CAMPOS_MAQUINA_CARGA = ["peso", "comprimento", "largura", "alturaRetraida"];

// quem carrega: os nomes antes do "e mais"
const LIMITE_QUEM_CARREGA = 5;

// { "WTE8O079": { p, m, f } }: as máquinas do pátio (null = ainda não leu)
let estoqueDaCarga = null;

let lendoEstoqueDaCarga = false;


const numeroCarga = (valor) => Number(valor) || 0;

const somaCarga = (valores) => valores.reduce((total, valor) => total + numeroCarga(valor), 0);

const maiorCarga = (valores) => Math.max(0, ...valores.map(numeroCarga));

const placasDoVeiculoAgenda = (veiculo) => [veiculo.placa, veiculo.placa2].filter(Boolean).join(" + ");

const primeiraMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "a, b e c"
const juntarComE = (partes) =>
    partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}` : partes[0] || "";

const maquinasNoTexto = (maquinas) =>
    maquinas.length === 1 ? `o ${maquinas[0].nome}` : `as ${maquinas.length} máquinas`;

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


// as máquinas do pátio, para a versão certa de cada patrimônio (lê uma vez)
function lerEstoqueDaCarga(){

    if(estoqueDaCarga || lendoEstoqueDaCarga) return;

    lendoEstoqueDaCarga = true;

    carregarEstoqueDisponivel()
        .then(filiais => {

            const maquinas = {};

            filiais.forEach(filial =>
                [filial.disponiveis, filial.manutencao].forEach(grupo =>
                    Object.values(grupo || {}).flat().forEach(item => {

                        if(item?.p) maquinas[String(item.p).toUpperCase()] = item;
                    })
                )
            );

            estoqueDaCarga = maquinas;

            atualizarCargaVeiculo();
        })
        .catch(erro => {

            // sem ele, a conta usa as maiores medidas de cada modelo
            console.warn("[carga] Sem o estoque disponível:", erro?.message || erro);

            estoqueDaCarga = {};
        })
        .finally(() => { lendoEstoqueDaCarga = false; });
}


// "WTE8o079" -> { nome, peso, comprimento, largura, alturaRetraida, ate } pelo folder, ou null
function medidasDaCarga(texto){

    const nome = String(texto || "").trim();

    const patrimonio = nome.toUpperCase().replace(/^(SUB|INUTI)/, "");

    const maquinas = maquinasFolderAgenda;

    const codigo = codigoFolderDoPatrimonio(patrimonio, maquinas);

    // só o modelo, mais curto que o do folder (WTE8: o WTE8O e o WTE8C)
    const versoes =
        codigo
            ? maquinas.filter(maquina => maquina.modelo === codigo)
            : /^[A-Z]+\d+$/.test(patrimonio)
                ? maquinas.filter(maquina => maquina.modelo.startsWith(patrimonio))
                : [];

    if(!versoes.length) return null;

    const doPatio = estoqueDaCarga?.[patrimonio];

    const exata = doPatio ? versaoNoFolder(doPatio, maquinas).maquina : null;

    const lista = exata ? [exata] : versoes;

    const medidas = { nome };

    CAMPOS_MAQUINA_CARGA.forEach(campo => {

        const valores = lista.map(maquina => maquina[campo]).filter(valor => valor != null);

        medidas[campo] = valores.length ? Math.max(...valores) : null;
    });

    // versões com medidas diferentes: a conta vai com a maior ("até")
    medidas.ate = CAMPOS_MAQUINA_CARGA.some(campo => new Set(lista.map(maquina => maquina[campo])).size > 1);

    return medidas;
}


// as máquinas de um campo ("2x WAD16 + WTE12046"): uma por unidade, e as que o folder não tem
function cargaDoCampo(texto){

    const carga = { maquinas: [], semFolder: [] };

    separarPlataformas(texto).forEach(({ quantidade, patrimonio }) => {

        const medidas = medidasDaCarga(patrimonio);

        if(!medidas){

            carga.semFolder.push(patrimonio);

            return;
        }

        for(let i = 0; i < Math.min(quantidade, 50); i++) carga.maquinas.push(medidas);
    });

    return carga;
}


// a ida (as máquinas) e, na troca técnica e na entrega/coleta, a volta (a de recolha)
function cargasDoFormulario(){

    const cargas = [{ volta: false, ...cargaDoCampo($("agPlataforma").value) }];

    if(TIPOS_COM_RECOLHA.includes($("agTipo").value)){

        cargas.push({ volta: true, ...cargaDoCampo($("agPlataformaRecolha").value) });
    }

    return cargas;
}


// o comprimento que as máquinas ocupam: as estreitas dividem a fila (lado a lado) quando cabem na
// largura do veículo; as outras vão uma atrás da outra
function comprimentoDaCarga(maquinas, largura){

    const filas = [];

    [...maquinas]
        .sort((a, b) => numeroCarga(b.largura) - numeroCarga(a.largura))
        .forEach(maquina => {

            const larga = numeroCarga(maquina.largura);

            const fila = larga && largura && filas.find(item => item.largura + larga <= largura + FOLGA_CARGA);

            if(fila){

                fila.largura += larga;

                fila.comprimento = Math.max(fila.comprimento, numeroCarga(maquina.comprimento));

            }else{

                filas.push({ largura: larga || Infinity, comprimento: numeroCarga(maquina.comprimento) });
            }
        });

    return somaCarga(filas.map(fila => fila.comprimento));
}


// o que não deixa o veículo levar as máquinas: [texto] (vazio = carrega)
function problemasDaCarga(veiculo, maquinas){

    const uma = maquinas.length === 1;

    const ate = ateNaCarga(maquinas);

    const { artigo, de, nome } = nomeDoVeiculo(veiculo);

    const problemas = [];

    const capacidade = numeroCarga(veiculo.capacidade_carga);

    const peso = somaCarga(maquinas.map(maquina => maquina.peso));

    if(capacidade && peso > capacidade + FOLGA_CARGA){

        problemas.push(`${uma ? "pesa" : "pesam juntas"} ${ate}${textoQuilos(peso)} kg (${artigo} ${nome} carrega ${textoQuilos(capacidade)} kg)`);
    }

    const larguraVeiculo = numeroCarga(veiculo.largura);

    const largura = maiorCarga(maquinas.map(maquina => maquina.largura));

    if(larguraVeiculo && largura > larguraVeiculo + FOLGA_CARGA){

        problemas.push(`${uma ? "tem" : "a mais larga tem"} ${ate}${textoMetros(largura)} m de largura (${artigo} ${nome} tem ${textoMetros(larguraVeiculo)} m)`);
    }

    const comprimentoVeiculo = numeroCarga(veiculo.comprimento);

    const comprimento = comprimentoDaCarga(maquinas, larguraVeiculo);

    if(comprimentoVeiculo && comprimento > comprimentoVeiculo + FOLGA_CARGA){

        problemas.push(`${uma ? "tem" : "precisam de"} ${ate}${textoMetros(comprimento)} m de comprimento (${artigo} ${nome} tem ${textoMetros(comprimentoVeiculo)} m)`);
    }

    const prancha = maiorCarga([veiculo.altura_com_patola, veiculo.altura_sem_patola]);

    const alta = maiorCarga(maquinas.map(maquina => maquina.alturaRetraida));

    if(prancha && alta && prancha + alta > ALTURA_MAXIMA_ESTRADA + FOLGA_CARGA){

        problemas.push(`${uma ? "fica" : "a mais alta fica"} com ${ate}${textoMetros(prancha + alta)} m de altura em cima ${de} ${nome} (o limite da estrada é ${textoMetros(ALTURA_MAXIMA_ESTRADA)} m)`);
    }

    return problemas;
}


const carregaTudo = (veiculo, cargas) => cargas.every(carga => !problemasDaCarga(veiculo, carga.maquinas).length);


// "23.200 kg; 12,60 x 2,49 m; 3,10 m de altura" (uma máquina) ou "46.400 kg juntas"
function resumoDaCarga(maquinas){

    const ate = ateNaCarga(maquinas);

    const peso = somaCarga(maquinas.map(maquina => maquina.peso));

    if(maquinas.length > 1) return peso ? `${ate}${textoQuilos(peso)} kg juntas` : "";

    const [maquina] = maquinas;

    return [
        peso && `${ate}${textoQuilos(peso)} kg`,
        maquina.comprimento && maquina.largura && `${textoMetros(maquina.comprimento)} x ${textoMetros(maquina.largura)} m`,
        maquina.alturaRetraida && `${textoMetros(maquina.alturaRetraida)} m de altura`
    ].filter(Boolean).join("; ");
}


// "Ana (carreta BBB2B22 + CCC3C33), prancha DDD4D44 (sem motorista)": sem o motorista do formulário
function quemCarrega(veiculos, transportadora, motoristaAtual){

    const comMotorista = [];

    const semMotorista = [];

    veiculos.forEach(veiculo => {

        const descricao = `${nomeDoVeiculo(veiculo).nome} ${placasDoVeiculoAgenda(veiculo)}`;

        const motoristas = motoristasCadastrados.filter(motorista =>
            motorista.transportadora === transportadora &&
            String(veiculoDoMotorista[motorista.id]) === String(veiculo.id)
        );

        if(!motoristas.length) semMotorista.push(`${descricao} (sem motorista)`);

        motoristas
            .filter(motorista => motorista.nome !== motoristaAtual)
            .forEach(motorista => comMotorista.push(`${motorista.nome} (${descricao})`));
    });

    const nomes = [...comMotorista.sort((a, b) => a.localeCompare(b, "pt-BR")), ...semMotorista];

    const resto = nomes.length - LIMITE_QUEM_CARREGA;

    return nomes.slice(0, LIMITE_QUEM_CARREGA).join(", ") + (resto > 0 ? ` e mais ${resto}` : "");
}


// o veículo do motorista do formulário (null: sem motorista, sem veículo ou sem medidas)
function veiculoDoFormulario(transportadora){

    const nome = $("agMotorista").value;

    const motorista =
        nome && motoristasCadastrados.find(item => item.transportadora === transportadora && item.nome === nome);

    const id = motorista && veiculoDoMotorista[motorista.id];

    const veiculo = id && veiculosCadastrados.find(item => String(item.id) === String(id));

    return veiculo && veiculoComMedidas(veiculo) ? veiculo : null;
}


// o motorista tem veículo: carrega (com o peso) ou o que passa, e quem mais carrega
function linhasDoVeiculo(veiculo, cargas, carregam, transportadora){

    const motorista = $("agMotorista").value;

    const { artigo, nome } = nomeDoVeiculo(veiculo);

    const frase = `${artigo} ${nome} ${placasDoVeiculoAgenda(veiculo)}, de ${motorista},`;

    const avisos = cargas
        .map(carga => ({ carga, problemas: problemasDaCarga(veiculo, carga.maquinas) }))
        .filter(({ problemas }) => problemas.length);

    if(!avisos.length){

        const capacidade = numeroCarga(veiculo.capacidade_carga);

        const peso = Math.max(...cargas.map(carga => somaCarga(carga.maquinas.map(maquina => maquina.peso))));

        const ate = ateNaCarga(cargas.flatMap(carga => carga.maquinas));

        const quanto = capacidade && peso ? ` (${ate}${textoQuilos(peso)} de ${textoQuilos(capacidade)} kg)` : "";

        return [["carga-ok", `✅ ${primeiraMaiuscula(frase)} carrega${quanto}.`]];
    }

    const outros = carregam.filter(item => item !== veiculo);

    return [
        ...avisos.map(({ carga, problemas }) => [
            "carga-aviso",
            "⚠️ " + primeiraMaiuscula(
                `${carga.volta ? "na volta, " : ""}${frase} não carrega ${maquinasNoTexto(carga.maquinas)}: ${juntarComE(problemas)}.`
            )
        ]),
        [
            "carga-nota",
            outros.length
                ? `Carregam: ${quemCarrega(outros, transportadora, motorista)}.`
                : `Nenhum outro veículo da ${transportadora} carrega.`
        ]
    ];
}


// sem o veículo do motorista e nenhum veículo da transportadora carrega
function linhasNenhumCarrega(veiculos, cargas, transportadora){

    const semNenhum = cargas.filter(carga =>
        !veiculos.some(veiculo => !problemasDaCarga(veiculo, carga.maquinas).length)
    );

    // cada viagem tem quem carregue, mas nenhum veículo faz as duas
    if(!semNenhum.length) return [["carga-aviso", `⚠️ Nenhum veículo cadastrado da ${transportadora} carrega a ida e a volta.`]];

    return semNenhum.map(carga => {

        const resumo = resumoDaCarga(carga.maquinas);

        return [
            "carga-aviso",
            `⚠️ Nenhum veículo cadastrado da ${transportadora} carrega${carga.volta ? ", na volta," : ""} ` +
                `${maquinasNoTexto(carga.maquinas)}${resumo ? ` (${resumo})` : ""}.`
        ];
    });
}


// [[classe, texto]] do aviso (vazio = some)
function linhasCargaVeiculo(){

    const transportadora = $("agTransportadora").value;

    const veiculos = veiculosCadastrados.filter(veiculo =>
        veiculo.transportadora === transportadora && veiculoComMedidas(veiculo)
    );

    if(!transportadora || !veiculos.length || !maquinasFolderAgenda.length) return [];

    const todas = cargasDoFormulario();

    const cargas = todas.filter(carga => carga.maquinas.length);

    if(!cargas.length) return [];

    lerEstoqueDaCarga();

    const semFolder = todas.flatMap(carga => carga.semFolder);

    const nota = semFolder.length ? [["carga-nota", `Sem as medidas no folder: ${semFolder.join(", ")}.`]] : [];

    const carregam = veiculos.filter(veiculo => carregaTudo(veiculo, cargas));

    const veiculo = veiculoDoFormulario(transportadora);

    if(veiculo) return [...linhasDoVeiculo(veiculo, cargas, carregam, transportadora), ...nota];

    // todos carregam: nada a dizer
    if(carregam.length === veiculos.length) return [];

    if(carregam.length){

        return [["carga-nota", `🚚 Carregam: ${quemCarrega(carregam, transportadora, $("agMotorista").value)}.`], ...nota];
    }

    return [...linhasNenhumCarrega(veiculos, cargas, transportadora), ...nota];
}


function atualizarCargaVeiculo(){

    const caixa = $("avisoCargaVeiculo");

    const linhas = linhasCargaVeiculo();

    caixa.replaceChildren(...linhas.map(([classe, texto]) => criar("span", classe, texto)));

    caixa.hidden = !linhas.length;
}


// trocar o tipo, a transportadora, o motorista ou a máquina de recolha. As linhas das máquinas
// (sincronizarPlataformas), abrir o formulário e a chegada dos dados chamam direto
function ligarCargaVeiculo(){

    const campos = ["agTipo", "agTransportadora", "agMotorista", "agPlataformaRecolha"];

    ["input", "change"].forEach(evento => {

        $("modalAgenda").addEventListener(evento, (e) => {

            if(campos.includes(e.target.id)) atualizarCargaVeiculo();
        });
    });
}
