// ======================================
// AGENDA - FRETE SUGERIDO PELO LOCAL
// ======================================
// Embaixo do Frete do formulário, o último frete usado para o local do cliente, com o botão "Usar":
// o do mesmo endereço; sem ele, o da mesma cidade (avisando que é outro endereço). Só nos tipos com
// pátio (entrega, coleta, troca técnica e entrega/coleta), só de viagens do mesmo jeito (simples ou
// com recolha), da mesma unidade da W Rental e não canceladas; a mesma transportadora vem antes. A
// coleta criada pelo ↩️ da transferência entre obras abre com o frete em branco e a dica já
// aparece. Os agendamentos vêm de agendamentosComCliente (agenda-clientes.js, com os antigos).
// Carregar depois de agenda-clientes-locais.js e antes de agenda-init.js.


// os dois lados de uma viagem do pátio: o do cliente e o da W Rental (null nos
// tipos sem pátio: as transferências, a troca de contrato e o frete frustrado)
function ladosDaViagem(tipo, origem, destino){

    const patio = ladoDoPatio(tipo);

    if(!patio) return null;

    return patio === "origem"
        ? { cliente: destino, patio: origem }
        : { cliente: origem, patio: destino };
}


function viagemDoItem(item){

    return ladosDaViagem(
        item.tipo,
        { nome: item.origemNome, endereco: item.origemEndereco },
        { nome: item.destinoNome, endereco: item.destinoEndereco }
    );
}


// a viagem que está no formulário (null sem pátio ou sem o endereço do cliente)
function viagemDoFormulario(){

    const tipo = $("agTipo").value;

    const lados = ladosDaViagem(
        tipo,
        { nome: $("agOrigemNome").value, endereco: $("agOrigemEndereco").value },
        { nome: $("agDestinoNome").value, endereco: $("agDestinoEndereco").value }
    );

    if(!lados || !chaveCliente(lados.cliente.endereco)) return null;

    return { tipo, transportadora: $("agTransportadora").value, ...lados };
}


// a unidade de onde a máquina sai (ou para onde volta): vazio ou "W Rental" é
// Itajaí (saiDeItajai, agenda-unidades.js). Frete de outra unidade não serve
function unidadeDaViagem(patio){

    const nome = String(patio.nome || "").trim();

    if(saiDeItajai({ origemNome: nome })) return UNIDADE_SAIDA_PADRAO;

    return unidadePorNome(nome)?.cidade || chaveCliente(nome);
}


function cidadeDaViagem(lados){

    return chaveCliente(cidadeDoEndereco(lados.cliente.endereco));
}


// o último frete para o local do formulário: { item, lados, mesmoEndereco } ou
// null. O mesmo endereço antes da mesma cidade; em cada um, a mesma
// transportadora antes (agendamentosComCliente já vem do mais recente)
function sugestaoFreteLocal(){

    const viagem = viagemDoFormulario();

    if(!viagem) return null;

    const comRecolha = TIPOS_COM_RECOLHA.includes(viagem.tipo);

    const unidade = unidadeDaViagem(viagem.patio);

    const parecidas = agendamentosComCliente()
        .filter(item => item.status !== "Cancelado" && brToNumber(item.frete) > 0 && TIPOS_COM_RECOLHA.includes(item.tipo) === comRecolha)
        .map(item => ({ item, lados: viagemDoItem(item) }))
        .filter(({ lados }) => lados && unidadeDaViagem(lados.patio) === unidade);

    const daTransportadora = (lista) =>
        (viagem.transportadora && lista.find(({ item }) => item.transportadora === viagem.transportadora)) || lista[0];

    const endereco = chaveCliente(viagem.cliente.endereco);

    const noEndereco = parecidas.filter(({ lados }) => chaveCliente(lados.cliente.endereco) === endereco);

    if(noEndereco.length) return { ...daTransportadora(noEndereco), mesmoEndereco: true };

    const cidade = cidadeDaViagem(viagem);

    const naCidade = cidade ? parecidas.filter(({ lados }) => cidadeDaViagem(lados) === cidade) : [];

    return naCidade.length ? { ...daTransportadora(naCidade), mesmoEndereco: false } : null;
}


// "💡 Último frete para este local: R$ 300,00 (Entrega em 12/11/2026, Trans A)"
// ou "💡 Último frete em Gaspar/SC (outro endereço: Obra Beta): ..."
function textoSugestaoFrete(sugestao){

    const { item, lados } = sugestao;

    const onde =
        sugestao.mesmoEndereco
            ? "para este local"
            : `em ${cidadeDoEndereco(lados.cliente.endereco)} (outro endereço: ${lados.cliente.nome || lados.cliente.endereco})`;

    const transportadora = $("agTransportadora").value;

    const outra = transportadora && item.transportadora !== transportadora ? ", outra transportadora" : "";

    const quando = item.data ? `em ${dataBR(item.data)}` : "sem data";

    return `💡 Último frete ${onde}: R$ ${item.frete} (${rotuloTipo(item.tipo)} ${quando}, ${item.transportadora || "sem transportadora"}${outra})`;
}


// a dica embaixo do Frete (some sem sugestão ou com o frete já igual a ela)
function atualizarSugestaoFrete(){

    const caixa = $("sugestaoFreteLocal");

    const sugestao = sugestaoFreteLocal();

    if(!sugestao || brToNumber($("agFrete").value) === brToNumber(sugestao.item.frete)){

        caixa.hidden = true;

        caixa.replaceChildren();

        return;
    }

    const usar = criar("button", "btn-usar-frete", "Usar");

    usar.type = "button";

    usar.title = `Pôr R$ ${sugestao.item.frete} no Frete`;

    usar.addEventListener("click", () => usarSugestaoFrete(sugestao.item.frete));

    caixa.replaceChildren(criar("span", "", textoSugestaoFrete(sugestao)), usar);

    caixa.hidden = false;
}


// o "Usar": o frete passa a ser o sugerido (o input avisa o texto do frete
// dividido, o rascunho e esta dica, que some)
function usarSugestaoFrete(valor){

    $("agFrete").value = valor;

    $("agFrete").dispatchEvent(new Event("input", { bubbles: true }));
}


// digitar o local, trocar o tipo, a transportadora ou o frete. Escolher um local
// nos botões, abrir o formulário e chegar o histórico chamam direto
// (usarLocalCliente e desenharLocaisCliente, em agenda-clientes-locais.js)
function ligarSugestaoFrete(){

    const campos = ["agTipo", "agOrigemNome", "agOrigemEndereco", "agDestinoNome", "agDestinoEndereco", "agTransportadora", "agFrete"];

    ["input", "change"].forEach(evento => {

        $("modalAgenda").addEventListener(evento, (e) => {

            if(campos.includes(e.target.id)) atualizarSugestaoFrete();
        });
    });
}
