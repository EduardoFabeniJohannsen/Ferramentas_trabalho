// ======================================
// ESTOQUE - QUEM CARREGA
// ======================================
// O 🚚 Quem carrega da ficha do patrimônio e da busca por um modelo: cada veículo cadastrado em
// Transportadoras, por transportadora, com quem dirige, e se ele carrega a máquina (✅, com o peso
// na capacidade) ou o que passa (❌: o peso, a largura, o comprimento ou a altura em cima da
// prancha; a mesma conta do aviso da agenda). A ficha usa a versão da máquina; o modelo, as maiores
// medidas das versões dele no folder ("até"), também quando o modelo não está neste estoque. Na
// ficha vem aberto; no cartão do modelo, fechado (só a contagem), e fica como a pessoa deixou
// enquanto digita. Os veículos sem medidas ficam numa nota.
//
// A conta fica em carga-veiculo.js. Os veículos e os motoristas são lidos junto com o folder e de
// novo ao voltar para a aba. Quem não vê os veículos (o banco só mostra a quem tem a agenda ou
// Transportadoras), ou sem nenhum veículo com medidas, fica sem o 🚚; sem os motoristas, os
// veículos aparecem sem quem dirige.

const TABELA_MOTORISTAS_ESTOQUE = "motoristas";

// os veículos (CAMPOS_VEICULO_CARGA) e os motoristas ({ nome, transportadora, veiculo_id })
const frotaEstoque = { veiculos: [], motoristas: [] };

// o 🚚 aberto ou fechado: na ficha começa aberto; no cartão do modelo, fechado
const quemCarregaAberto = { ficha: true, modelo: false };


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


// "João e Zé", "sem motorista", ou null (sem os motoristas não dá para dizer)
function quemDirigeEstoque(veiculo){

    if(!frotaEstoque.motoristas.length) return null;

    const nomes = frotaEstoque.motoristas
        .filter(motorista =>
            motorista.transportadora === veiculo.transportadora && String(motorista.veiculo_id) === String(veiculo.id))
        .map(motorista => motorista.nome)
        .sort((a, b) => a.localeCompare(b, "pt-BR"));

    return nomes.length ? juntarComE(nomes) : "sem motorista";
}


// um veículo e a máquina: { transportadora, carrega, veiculo, quem, detalhe }
function veiculoParaMaquina(veiculo, maquina){

    const problemas = problemasDaCarga(veiculo, [maquina]);

    const capacidade = numeroCarga(veiculo.capacidade_carga);

    const peso = numeroCarga(maquina.peso);

    return {
        transportadora: veiculo.transportadora || "Sem transportadora",
        carrega: !problemas.length,
        veiculo: `${primeiraMaiuscula(nomeDoVeiculo(veiculo).nome)} ${placasDoVeiculoCarga(veiculo)}`.trim(),
        quem: quemDirigeEstoque(veiculo),
        detalhe: problemas.length
            ? juntarComE(problemas)
            : capacidade && peso ? `${ateNaCarga([maquina])}${textoQuilos(peso)} de ${textoQuilos(capacidade)} kg` : ""
    };
}


// [[transportadora, linhas]]: primeiro as que têm quem carregue; em cada uma, quem carrega primeiro
function gruposQuemCarrega(linhas){

    const grupos = new Map();

    linhas.forEach(linha => grupos.set(linha.transportadora, [...(grupos.get(linha.transportadora) || []), linha]));

    const algumCarrega = (lista) => lista.some(linha => linha.carrega) ? 1 : 0;

    return [...grupos.entries()]
        .map(([nome, lista]) => [nome, lista.sort((a, b) => b.carrega - a.carrega || a.veiculo.localeCompare(b.veiculo, "pt-BR"))])
        .sort(([a, listaA], [b, listaB]) => algumCarrega(listaB) - algumCarrega(listaA) || a.localeCompare(b, "pt-BR"));
}


function resumoQuemCarrega(carregam, total){

    if(total === 1) return `🚚 O único veículo cadastrado ${carregam ? "carrega" : "não carrega"}`;

    if(carregam === total) return `🚚 Os ${total} veículos cadastrados carregam`;

    return carregam ? `🚚 Carregam ${carregam} de ${total} veículos cadastrados` : `🚚 Nenhum dos ${total} veículos cadastrados carrega`;
}


function htmlLinhaCarga(linha){

    return `<li class="${linha.carrega ? "carga-sim" : "carga-nao"}">` +
        `<strong>${linha.carrega ? "✅" : "❌"} ${escaparHtml(linha.veiculo)}</strong>` +
        (linha.quem ? ` · ${escaparHtml(linha.quem)}` : "") +
        (linha.detalhe ? `<span class="carga-detalhe">${escaparHtml(linha.detalhe)}</span>` : "") +
        "</li>";
}


// os veículos sem medidas não entram na conta: "prancha DDD4D44 (Trans B)"
function htmlSemMedidas(){

    const nomes = frotaEstoque.veiculos
        .filter(veiculo => !veiculoComMedidas(veiculo))
        .map(veiculo => `${nomeDoVeiculo(veiculo).nome} ${placasDoVeiculoCarga(veiculo)} (${veiculo.transportadora || "sem transportadora"})`);

    return nomes.length
        ? `<p class="carga-nota">Sem as medidas em Transportadoras, ficaram de fora: ${escaparHtml(juntarComE(nomes))}.</p>`
        : "";
}


// o 🚚 de uma máquina (medidasParaCarga). onde = "ficha" ou "modelo"; nota = de onde vêm as medidas.
// Sem veículo com medidas, ou sem nenhuma medida da máquina: nada
function htmlQuemCarrega(maquina, onde, nota = ""){

    const veiculos = frotaEstoque.veiculos.filter(veiculoComMedidas);

    if(!maquina || !veiculos.length || !CAMPOS_MAQUINA_CARGA.some(campo => maquina[campo] != null)) return "";

    const linhas = veiculos.map(veiculo => veiculoParaMaquina(veiculo, maquina));

    const grupos = gruposQuemCarrega(linhas)
        .map(([nome, lista]) => `
            <div class="carga-transportadora">
                <h4>${escaparHtml(nome)}</h4>
                <ul>${lista.map(htmlLinhaCarga).join("")}</ul>
            </div>`)
        .join("");

    return `
        <details class="quem-carrega"${quemCarregaAberto[onde] ? " open" : ""}>
            <summary data-clique="lembrarQuemCarrega" data-arg="${onde}">${resumoQuemCarrega(linhas.filter(linha => linha.carrega).length, linhas.length)}</summary>
            ${nota ? `<p class="carga-nota">${escaparHtml(nota)}</p>` : ""}
            ${grupos}
            ${htmlSemMedidas()}
        </details>`;
}


// "6.985 kg, 5,30 x 1,50 m e 2,01 m de altura retraída"
function textoMedidasCarga(maquina){

    return juntarComE([
        maquina.peso != null ? `${textoQuilos(maquina.peso)} kg` : "",
        maquina.comprimento != null && maquina.largura != null
            ? `${textoMetros(maquina.comprimento)} x ${textoMetros(maquina.largura)} m`
            : "",
        maquina.alturaRetraida != null ? `${textoMetros(maquina.alturaRetraida)} m de altura retraída` : ""
    ].filter(Boolean));
}


// o 🚚 de um modelo (o do cartão, ou o digitado que não está no estoque): as maiores medidas das
// versões dele no folder
function htmlQuemCarregaModelo(modelo){

    const versoes = versoesParaCarga(modelo, maquinasDoFolder());

    if(!versoes.length) return "";

    const maquina = medidasParaCarga(modelo, versoes);

    const codigos = juntarComE([...new Set(versoes.map(versao => versao.modelo))]);

    const medidas = textoMedidasCarga(maquina);

    const nota = medidas
        ? `A conta usa ${versoes.length === 1 ? "as medidas" : `as maiores medidas das ${versoes.length} versões`} do ${codigos} no folder: ${medidas}.`
        : "";

    return htmlQuemCarrega(maquina, "modelo", nota);
}


// clicou no 🚚 (o <summary>): fica como a pessoa deixou quando a busca redesenha
function lembrarQuemCarrega(onde){

    quemCarregaAberto[onde] = !quemCarregaAberto[onde];
}
