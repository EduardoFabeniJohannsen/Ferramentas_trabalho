// ======================================
// ESTOQUE - QUEM CARREGA
// ======================================
// O 🚚 Quem carrega da ficha do patrimônio e da busca por um modelo, em duas tabelas: em cima, as
// medidas do equipamento (peso, largura, comprimento e altura retraída); embaixo, os caminhões
// cadastrados em Transportadoras, um por linha (com a transportadora e quem dirige), com as medidas
// deles (o peso que carregam, a largura, o comprimento e a altura total: a da prancha mais a do
// equipamento, até 4,40 m), a medida que não dá em vermelho e o Check (✅ ou ❌), quem carrega
// primeiro. É a mesma conta do aviso da agenda. A ficha usa a versão da máquina; o modelo, as
// maiores medidas das versões dele no folder, também quando o modelo não está neste estoque. Na
// ficha vem aberto; no cartão do modelo, fechado (só a contagem), e fica como a pessoa deixou
// enquanto digita. Os caminhões sem medidas ficam numa nota. O 🔎 Filtrar caminhões, em cima da
// tabela, mostra só um caminhão ou uma transportadora (estoque-carga-filtro.js).
//
// A conta fica em carga-veiculo.js (medidasDaConta). Os veículos e os motoristas são lidos junto
// com o folder e de novo ao voltar para a aba. Quem não vê os veículos (o banco só mostra a quem tem
// a agenda ou Transportadoras), ou sem nenhum veículo com medidas, fica sem o 🚚; sem os motoristas,
// os caminhões aparecem sem quem dirige. Ao parar o mouse numa medida em vermelho, o porquê.

const TABELA_MOTORISTAS_ESTOQUE = "motoristas";

// as colunas das duas tabelas: { medida, equipamento (o título em cima), caminhao (o título curto
// embaixo, para caber no celular), dica (o título inteiro, ao parar o mouse) }
const COLUNAS_CARGA = [
    { medida: "peso", equipamento: "Peso", caminhao: "Peso", dica: "O peso que o caminhão carrega (kg)" },
    { medida: "largura", equipamento: "Largura", caminhao: "Larg.", dica: "A largura do caminhão (m)" },
    { medida: "comprimento", equipamento: "Comprimento", caminhao: "Compr.", dica: "O comprimento do caminhão (m)" },
    { medida: "altura", equipamento: "Altura retraída", caminhao: "Alt.", dica: "A altura da prancha mais a do equipamento (m)" }
];

// os veículos (CAMPOS_VEICULO_CARGA) e os motoristas ({ nome, transportadora, veiculo_id })
const frotaEstoque = { veiculos: [], motoristas: [] };

// o 🚚 aberto ou fechado: na ficha começa aberto; no cartão do modelo, fechado
const quemCarregaAberto = { ficha: true, modelo: false };

// como o resumo do 🚚 chama os caminhões sem o filtro (com ele: filtroDaCarga)
const VEICULOS_CADASTRADOS = { um: "O único veículo cadastrado", varios: "cadastrados" };

// o caminhão sem a transportadora no cadastro
const SEM_TRANSPORTADORA = "Sem transportadora";


// o número de uma medida como no folder: 12.000 (kg) e 2,50 (m)
const numeroDaMedida = (medida, valor) => medida === "peso" ? textoQuilos(valor) : textoMetros(valor);


// uma leitura que pode faltar: as linhas, ou null (fica com o que já tinha)
async function lerFrotaEstoque(consulta, oQue){

    try{

        const { data, error } = await consulta;

        if(error) throw error;

        return data || [];

    }catch(erro){

        console.warn(`[estoque] Sem ${oQue} para o 🚚 Quem carrega:`, erro?.message || erro);

        return null;
    }
}


async function carregarFrotaEstoque(){

    const [veiculos, motoristas] = await Promise.all([
        lerFrotaEstoque(supabaseClient.from(TABELA_VEICULOS).select(CAMPOS_VEICULO_CARGA), "os veículos"),
        lerFrotaEstoque(supabaseClient.from(TABELA_MOTORISTAS_ESTOQUE).select("nome, transportadora, veiculo_id"), "os motoristas")
    ]);

    if(veiculos) frotaEstoque.veiculos = veiculos;

    if(motoristas) frotaEstoque.motoristas = motoristas;

    if(textoBusca() && dadosExibidos) desenharResumo(dadosExibidos);
}


// "João e Zé" (os motoristas do veículo), ou ""
function quemDirigeEstoque(veiculo){

    return juntarComE(frotaEstoque.motoristas
        .filter(motorista =>
            motorista.transportadora === veiculo.transportadora && String(motorista.veiculo_id) === String(veiculo.id))
        .map(motorista => motorista.nome)
        .sort((a, b) => a.localeCompare(b, "pt-BR")));
}


// um veículo e a máquina: { id, nome, transportadora, quem, medidas (medidasDaConta), carrega }.
// carrega: true (cabe em tudo o que dá para comparar), false, ou null (nada para comparar)
function linhaDoVeiculo(veiculo, maquina){

    const medidas = medidasDaConta(veiculo, [maquina]);

    return {
        id: String(veiculo.id),
        nome: `${primeiraMaiuscula(nomeDoVeiculo(veiculo).nome)} ${placasDoVeiculoCarga(veiculo)}`.trim(),
        transportadora: veiculo.transportadora || SEM_TRANSPORTADORA,
        quem: quemDirigeEstoque(veiculo),
        medidas,
        carrega: medidas.some(item => item.confere) ? !medidas.some(item => item.passa) : null
    };
}


// quem carrega primeiro, depois sem conta e quem não carrega; então pela transportadora e o veículo
function ordenarVeiculosCarga(linhas){

    const ordem = (linha) => linha.carrega === true ? 0 : linha.carrega === null ? 1 : 2;

    return linhas.sort((a, b) =>
        ordem(a) - ordem(b) ||
        a.transportadora.localeCompare(b.transportadora, "pt-BR") ||
        a.nome.localeCompare(b.nome, "pt-BR"));
}


// veiculos: como chamar os caminhões, um só e vários (VEICULOS_CADASTRADOS, ou os do filtro)
function resumoQuemCarrega(carregam, total, veiculos = VEICULOS_CADASTRADOS){

    if(total === 1) return `🚚 ${veiculos.um} ${carregam ? "carrega" : "não carrega"}`;

    if(carregam === total) return `🚚 Os ${total} veículos ${veiculos.varios} carregam`;

    return carregam ? `🚚 Carregam ${carregam} de ${total} veículos ${veiculos.varios}` : `🚚 Nenhum dos ${total} veículos ${veiculos.varios} carrega`;
}


// a tabela de cima: as medidas do equipamento, com a unidade
function htmlTabelaEquipamento(maquina){

    const valores = { peso: maquina.peso, largura: maquina.largura, comprimento: maquina.comprimento, altura: maquina.alturaRetraida };

    const versoes = maquina.versoes > 1 ? ` <span>(as maiores medidas das ${maquina.versoes} versões no folder)</span>` : "";

    const celula = ({ medida }) => valores[medida] == null
        ? `<td class="carga-sem-medida" title="Sem esta medida no folder">—</td>`
        : `<td>${numeroDaMedida(medida, valores[medida])} ${medida === "peso" ? "kg" : "m"}</td>`;

    return `
        <p class="carga-titulo">Equipamento: ${escaparHtml(maquina.nome)}${versoes}</p>
        <div class="rolagem-carga">
            <table class="tabela-carga tabela-equipamento">
                <thead><tr>${COLUNAS_CARGA.map(coluna => `<th>${coluna.equipamento}</th>`).join("")}</tr></thead>
                <tbody><tr>${COLUNAS_CARGA.map(celula).join("")}</tr></tbody>
            </table>
        </div>`;
}


// a medida do caminhão (na altura, a total); em vermelho se não dá, com o porquê ao parar o mouse
function celulaDoVeiculo(item){

    const altura = item.medida === "altura";

    if(!item.doVeiculo) return `<td class="carga-sem-medida" title="Sem esta medida em Transportadoras">—</td>`;

    if(altura && !item.daCarga) return `<td class="carga-sem-medida" title="Sem a altura do equipamento no folder">—</td>`;

    const dica = item.passa
        ? primeiraMaiuscula(item.texto)
        : altura ? `Prancha ${textoMetros(item.doVeiculo)} m + equipamento ${textoMetros(item.daCarga)} m` : "";

    return `<td${item.passa ? ' class="nao-cabe"' : ""}${dica ? ` title="${escaparHtml(dica)}"` : ""}>` +
        `${numeroDaMedida(item.medida, altura ? item.total : item.doVeiculo)}</td>`;
}


function htmlLinhaVeiculo(linha){

    const check = linha.carrega === true ? "✅" : linha.carrega === false ? "❌" : "?";

    const classe = linha.carrega === true ? "carga-sim" : linha.carrega === false ? "carga-nao" : "carga-sem-conta";

    const quem = [linha.transportadora, linha.quem].filter(Boolean).join(" · ");

    // as duas placas da carreta: no celular, quebra depois do +, não antes
    const nome = escaparHtml(linha.nome).replace(" + ", "&nbsp;+ ");

    return `
        <tr class="${classe}">
            <td class="carga-caminhao"><strong>${nome}</strong><span>${escaparHtml(quem)}</span></td>
            ${linha.medidas.map(celulaDoVeiculo).join("")}
            <td class="carga-check"${linha.carrega === null ? ' title="Nenhuma medida para comparar"' : ""}>${check}</td>
        </tr>`;
}


// a tabela de baixo: os caminhões, um por linha
function htmlTabelaVeiculos(linhas){

    const titulos = COLUNAS_CARGA.map(coluna => `<th title="${coluna.dica}">${coluna.caminhao}</th>`).join("");

    return `
        <div class="rolagem-carga">
            <table class="tabela-carga tabela-veiculos">
                <thead><tr><th>Caminhão</th>${titulos}<th>Check</th></tr></thead>
                <tbody>${linhas.map(htmlLinhaVeiculo).join("")}</tbody>
            </table>
        </div>
        <p class="carga-nota">Alt. = a altura da prancha mais a do equipamento; na estrada, até ${textoMetros(ALTURA_MAXIMA_ESTRADA)} m.</p>`;
}


// os veículos sem medidas não entram na conta: "prancha DDD4D44 (Trans B)". transportadoras (com o
// filtro): só os delas
function htmlSemMedidas(transportadoras = null){

    const nomes = frotaEstoque.veiculos
        .filter(veiculo => !veiculoComMedidas(veiculo) && (!transportadoras || transportadoras.has(veiculo.transportadora || SEM_TRANSPORTADORA)))
        .map(veiculo => `${nomeDoVeiculo(veiculo).nome} ${placasDoVeiculoCarga(veiculo)} (${veiculo.transportadora || "sem transportadora"})`);

    return nomes.length
        ? `<p class="carga-nota">Sem as medidas em Transportadoras, ficaram de fora: ${escaparHtml(juntarComE(nomes))}.</p>`
        : "";
}


// o 🚚 de uma máquina (medidasParaCarga). onde = "ficha" ou "modelo". Sem veículo com medidas, ou
// sem nenhuma medida da máquina: nada
function htmlQuemCarrega(maquina, onde){

    const veiculos = frotaEstoque.veiculos.filter(veiculoComMedidas);

    if(!maquina || !veiculos.length || !CAMPOS_MAQUINA_CARGA.some(campo => maquina[campo] != null)) return "";

    // o 🔎 Filtrar caminhões (estoque-carga-filtro.js): só os que aparecem contam no resumo
    const filtro = filtroDaCarga(ordenarVeiculosCarga(veiculos.map(veiculo => linhaDoVeiculo(veiculo, maquina))));

    const carregam = filtro.mostradas.filter(linha => linha.carrega === true).length;

    const resumo = resumoQuemCarrega(carregam, filtro.mostradas.length, filtro.veiculos);

    return `
        <details class="quem-carrega"${quemCarregaAberto[onde] ? " open" : ""}>
            <summary data-clique="lembrarQuemCarrega" data-arg="${onde}">${escaparHtml(resumo)}</summary>
            ${htmlTabelaEquipamento(maquina)}
            ${htmlFiltroCarga(filtro)}
            ${htmlTabelaVeiculos(filtro.mostradas)}
            ${htmlSemMedidas(filtro.transportadoras)}
        </details>`;
}


// o 🚚 de um modelo (o do cartão, ou o digitado que não está no estoque): as maiores medidas das
// versões dele no folder
function htmlQuemCarregaModelo(modelo){

    const versoes = versoesParaCarga(modelo, maquinasDoFolder());

    return versoes.length ? htmlQuemCarrega(medidasParaCarga(modelo, versoes), "modelo") : "";
}


// clicou no 🚚 (o <summary>): fica como a pessoa deixou quando a busca redesenha
function lembrarQuemCarrega(onde){

    quemCarregaAberto[onde] = !quemCarregaAberto[onde];
}
