// ======================================
// PROPOSTAS - MINHAS MANDADAS
// ======================================
// Embaixo do 📤 Mandar para gerar: as últimas propostas que eu mandei para a fila e como está cada uma
// (⏳ esperando há quanto tempo, ✋ quem está gerando, ✅ gerada por quem, com o Nº do Zoho e 📋), com
// o 📄 Abrir para trazer a proposta de volta para a tela. Quando uma das minhas é gerada, avisa na
// hora (canal da fila). Some sem nenhuma, e antes do SQL que deixa cada um ver as suas.
//
// Lê pela policy "ver as minhas" (usuario_id = o login). Os tempos e o 📄
// Abrir vêm de fila-propostas.js.

const LIMITE_MINHAS_MANDADAS = 10;

const ATRASO_MINHAS_MS = 500;

let minhasMandadas = [];

// id -> gerada_em da última carga: a que estava esperando e agora foi gerada ganha o aviso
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

    avisarMinhasGeradas();

    desenharMinhasMandadas();
}


function agendarMinhasMandadas(){

    if(timerMinhasMandadas) return;

    timerMinhasMandadas = setTimeout(() => {

        timerMinhasMandadas = null;

        carregarMinhasMandadas();

    }, ATRASO_MINHAS_MS);
}


// estava esperando e foi gerada: avisa (na primeira carga, não)
function avisarMinhasGeradas(){

    const geradasAgora =
        estadoMinhasMandadas
            ? minhasMandadas.filter(proposta =>
                proposta.gerada_em &&
                estadoMinhasMandadas.has(proposta.id) &&
                !estadoMinhasMandadas.get(proposta.id)
            )
            : [];

    estadoMinhasMandadas =
        new Map(minhasMandadas.map(proposta => [proposta.id, proposta.gerada_em || ""]));

    if(!geradasAgora.length) return;

    const [primeira] = geradasAgora;

    mostrarToast(
        geradasAgora.length > 1
            ? `✅ ${geradasAgora.length} propostas suas foram geradas no Zoho`
            : `✅ Sua proposta da ${primeira.cliente} foi gerada por ${primeira.gerada_por || "?"}` +
              (primeira.numero_zoho ? ` (Nº ${primeira.numero_zoho})` : "")
    );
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
