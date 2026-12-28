// ======================================
// PROPOSTAS - MINHAS MANDADAS
// ======================================
// Embaixo do 📤 Mandar para gerar: as últimas propostas que eu mandei para a fila e como está cada uma
// (⏳ esperando há quanto tempo, ✋ quem está gerando, ✅ gerada por quem, com o Nº do Zoho e 📋), com
// o 📄 Abrir para trazer a proposta de volta para a tela. Corrigida na fila (✏️ Editar): por quem,
// quando e o que era antes (cliente e nome da pessoa) e quais textos mudaram. Quando uma das minhas é
// gerada ou corrigida, avisa na hora (canal da fila). Some sem nenhuma, e antes do SQL que deixa
// cada um ver as suas.
//
// Lê pela policy "propostas_gerar: ver", na parte das suas (usuario_id = o login). Os tempos, o 📄 Abrir
// e os nomes dos textos vêm de fila-propostas.js. A correção (corrigida_em,
// corrigida_por e correcao) o gatilho do banco preenche; antes do SQL dela,
// não aparece nada.

const LIMITE_MINHAS_MANDADAS = configuracao("LIMITE_MINHAS_MANDADAS");

const ATRASO_MINHAS_MS = 500;

let minhasMandadas = [];

// id -> { gerada, corrigida } da última carga: a que foi gerada ou corrigida
// desde então ganha o aviso
let estadoMinhasMandadas = null;

let timerMinhasMandadas = null;


async function carregarMinhasMandadas(){

    if(!loginFila.id) await carregarLoginFila();

    if(!loginFila.id) return;

    try{

        const { data, error } =
            await supabaseClient
                .from(TABELA_PROPOSTAS_GERAR)
                .select("*")
                .eq("usuario_id", loginFila.id)
                .order("criado_em", { ascending: false })
                .limit(LIMITE_MINHAS_MANDADAS);

        if(error) throw error;

        minhasMandadas = data || [];

    }catch(erro){

        // sem a tabela (SQL não rodado) só fica escondida: o 📤 já avisa
        (semTabelaParaGerar(erro) ? console.warn : console.error)("[propostas] Falha ao carregar as minhas mandadas:", erro?.message || erro);

        minhasMandadas = [];
    }

    avisarMinhasMudancas();

    desenharMinhasMandadas();
}


function agendarMinhasMandadas(){

    if(timerMinhasMandadas) return;

    timerMinhasMandadas = setTimeout(() => {

        timerMinhasMandadas = null;

        carregarMinhasMandadas();

    }, ATRASO_MINHAS_MS);
}


// o que a correção mudou: [rótulo, antes, agora] do cliente e do nome da pessoa (o que voltou a ser
// como era não conta) e os nomes dos textos corrigidos
function correcaoMinha(proposta){

    const correcao = proposta.correcao || {};

    const campos = [
        ["Cliente", correcao.cliente, proposta.cliente],
        ["Nome da pessoa", correcao.contato, proposta.dados?.contato || ""]
    ].filter(([, antes, agora]) => antes !== undefined && antes !== agora);

    const textos =
        TEXTOS_FILA.filter(([chave]) => (correcao.textos || []).includes(chave)).map(([, rotulo]) => rotulo);

    return { campos, textos };
}


// para o aviso: ["cliente", "nome da pessoa", "Frete"...]
function itensCorrecaoMinha(proposta){

    const { campos, textos } = correcaoMinha(proposta);

    return [...campos.map(([rotulo]) => rotulo.toLowerCase()), ...textos];
}


function textoMinhasGeradas(geradas){

    const [primeira] = geradas;

    return geradas.length > 1
        ? `✅ ${geradas.length} propostas suas foram geradas no Zoho`
        : `✅ Sua proposta da ${primeira.cliente} foi gerada por ${primeira.gerada_por || "?"}` +
          (primeira.numero_zoho ? ` (Nº ${primeira.numero_zoho})` : "");
}


function textoMinhasCorrigidas(corrigidas){

    const [primeira] = corrigidas;

    if(corrigidas.length > 1) return `✏️ ${corrigidas.length} propostas suas foram corrigidas na fila`;

    const itens = itensCorrecaoMinha(primeira);

    return `✏️ Sua proposta da ${primeira.cliente} foi corrigida por ${primeira.corrigida_por || "?"}` +
        (itens.length ? `: ${itens.join(", ")}` : "");
}


// foi gerada ou corrigida desde a última carga: avisa (na primeira carga, não;
// as duas coisas juntas saem no mesmo aviso)
function avisarMinhasMudancas(){

    const antes = estadoMinhasMandadas;

    estadoMinhasMandadas = new Map(minhasMandadas.map(proposta => [
        proposta.id,
        { gerada: proposta.gerada_em || "", corrigida: proposta.corrigida_em || "" }
    ]));

    if(!antes) return;

    const conhecidas = minhasMandadas.filter(proposta => antes.has(proposta.id));

    const geradas = conhecidas.filter(proposta => proposta.gerada_em && !antes.get(proposta.id).gerada);

    const corrigidas =
        conhecidas.filter(proposta => proposta.corrigida_em && proposta.corrigida_em !== antes.get(proposta.id).corrigida);

    const avisos = [
        geradas.length ? textoMinhasGeradas(geradas) : "",
        corrigidas.length ? textoMinhasCorrigidas(corrigidas) : ""
    ].filter(Boolean);

    if(avisos.length) mostrarToast(avisos.join(" · "));
}


// ✏️ corrigida na fila: por quem, quando, o que era antes e quais textos mudaram
function correcaoMinhaMandada(proposta){

    const { campos, textos } = correcaoMinha(proposta);

    const bloco =
        criar("div", "minha-corrigida", `✏️ Corrigida por ${proposta.corrigida_por || "?"} em ${dataHoraBR(proposta.corrigida_em)}`);

    campos.forEach(([rotulo, antes, agora]) =>
        bloco.appendChild(criar("div", "minha-correcao", `${rotulo}: ${antes || "(vazio)"} → ${agora || "(vazio)"}`)));

    if(textos.length) bloco.appendChild(criar("div", "minha-correcao", `Textos corrigidos: ${textos.join(", ")}`));

    return bloco;
}


// ⏳ esperando, ✋ gerando ou ✅ gerada
function statusMinhaMandada(proposta){

    if(proposta.gerada_em){

        const linha = criar("div", "minha-status minha-gerada", `✅ Gerada por ${proposta.gerada_por || "?"}`);

        if(!proposta.numero_zoho) return linha;

        // o Nº numa linha só dele (a coluna é estreita: não quebra no meio)
        const numero = criar("div", "minha-numero", `Nº no Zoho: ${proposta.numero_zoho}`);

        const copiarNumero = criar("button", "btn-copiar-minha", "📋");

        copiarNumero.type = "button";

        copiarNumero.title = "Copiar o Nº do Zoho";

        copiarNumero.addEventListener("click", () => copiar(proposta.numero_zoho, "Copiado: Nº do Zoho"));

        numero.appendChild(copiarNumero);

        linha.appendChild(numero);

        return linha;
    }

    if(proposta.gerando_em){

        return elementoTempo("div", "minha-status minha-gerando", proposta.gerando_em, `✋ ${proposta.gerando_por || "Alguém"} está gerando · `);
    }

    return elementoTempo("div", "minha-status espera-gerar", proposta.criado_em, "⏳ Esperando · ", true);
}


function itemMinhaMandada(proposta){

    const item = criar("div", "minha-mandada");

    const topo = criar("div", "minha-topo");

    topo.appendChild(criar("strong", "", proposta.cliente));

    topo.appendChild(criar("span", "minha-quando", dataHoraBR(proposta.criado_em)));

    const abrir = criar("button", "btn-abrir-minha", "📄 Abrir");

    abrir.type = "button";

    abrir.title = "Trazer esta proposta de volta para a tela";

    abrir.addEventListener("click", () => abrirPropostaNaTela(proposta));

    topo.appendChild(abrir);

    item.append(topo, statusMinhaMandada(proposta));

    if(proposta.corrigida_em) item.appendChild(correcaoMinhaMandada(proposta));

    return item;
}


function desenharMinhasMandadas(){

    const secao = $("minhasMandadas");

    if(!secao) return;

    secao.hidden = !minhasMandadas.length;

    const esperando = minhasMandadas.filter(proposta => !proposta.gerada_em).length;

    $("resumoMinhasMandadas").textContent =
        `📤 Minhas mandadas${esperando ? ` (${esperando} esperando)` : ""}`;

    $("listaMinhasMandadas").replaceChildren(...minhasMandadas.map(itemMinhaMandada));
}


// o init chama: a primeira carga, o aviso do canal e os tempos a cada minuto
function iniciarMinhasMandadas(){

    carregarMinhasMandadas();

    ouvirPropostasGerar(agendarMinhasMandadas);

    iniciarRelogioTempos();
}
