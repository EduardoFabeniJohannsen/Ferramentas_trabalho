// ======================================
// MAPA: AS PARADAS, A LISTA AO LADO E A ROTA DO DIA
// ======================================
// O 🗺️ Mapa da agenda, da Minhas entregas e do estoque, com as paradas que a página monta (montarParadasMapa: uma por local, numeradas como os pinos; mostrarParadasNoMapa abre). Ao lado do mapa (#listaMapa), separadas por dia (no estoque, por cidade), com a situação de cada uma (procurando, aproximado, sem local e o motivo) e o "Rota ↗" do dia: abre no Google Maps a rota que sai da W Rental Itajaí e passa pelos locais do dia na ordem do horário (o Google abre até 10 paradas pelo link). Clicar na lista leva ao pino. No topo, o resumo (#resumoMapa). Cada página define tituloParadaMapa(parada), tituloDiaMapa(dia) e conteudoJanelaMapa(parada); se quiser, também saidaRotaMapa() (de onde a rota sai; "" = de onde a pessoa está) e textoRotaMapa(dia) (a dica do Rota ↗). Carregar depois de mapa-google.js.

// o Google Maps abre até 10 paradas pelo link (9 no caminho + o destino)
const MAX_PARADAS_ROTA = 10;

// as paradas desta abertura: { numero, item, lado, dia, papel, ponto | erro, marcador }
let paradasMapa = [];

// conta as aberturas: o que chega de uma abertura antiga é ignorado
let aberturaMapa = 0;


// "08:00" antes de "14:30"; sem horário (CONFIRMAR, IMEDIATO, vazio) no fim do dia
function chaveHorarioMapa(horario){

    const texto = String(horario || "").trim();

    return /^\d{1,2}:\d{2}/.test(texto) ? texto.padStart(5, "0") : "99:99" + texto;
}


// uma parada por local (a transferência entre obras tem duas), já na ordem
// dos itens. ladosDoItem(item) = ladosNoMapa(...) com os campos da página
function montarParadasMapa(itens, ladosDoItem, diaDoItem){

    let numero = 0;

    return itens.flatMap(item => {

        const lados = ladosDoItem(item);

        return lados.map(lado => ({
            numero: ++numero,
            item,
            lado,
            dia: diaDoItem(item),
            // na transferência entre obras: "Retirada" ou "Entrega"
            papel: lados.length > 1 ? lado.papel : ""
        }));
    });
}


// ---------- abrir ----------

// mostra as paradas no mapa (a janela da página já está à vista): a lista na
// hora, os pinos conforme cada local é achado
async function mostrarParadasNoMapa(paradas, { idMapa, textoVazio }){

    const abertura = ++aberturaMapa;

    recomecarBuscasMapa();

    limparMarcadoresMapa();

    paradasMapa = paradas;

    mostrarAvisosMapa([]);

    desenharListaMapa(textoVazio);

    atualizarResumoMapa();

    try{

        await carregarGoogleMaps(await buscarChaveGoogleMaps());

    }catch(erro){

        if(abertura !== aberturaMapa) return;

        console.error("[mapa] O mapa não carregou:", erro);

        mostrarAvisosMapa([erro.aviso || "O mapa não carregou. Tente de novo."]);

        // sem mapa, nada foi procurado: a lista fica só com os agendamentos
        paradasMapa.forEach(parada => { if(parada.situacao) parada.situacao.textContent = ""; });

        $("resumoMapa").textContent = "";

        return;
    }

    if(abertura !== aberturaMapa) return;

    prepararMapaGoogle(idMapa);

    await localizarParadas(paradasMapa, parada => {

        if(abertura !== aberturaMapa) return;

        colocarMarcadorMapa(parada);

        atualizarItemListaMapa(parada);

        atualizarResumoMapa();
    });

    if(abertura !== aberturaMapa) return;

    enquadrarMapa(paradasMapa);

    atualizarRotasMapa();

    mostrarAvisosMapa([problemasMapa.funcao, problemasMapa.busca]);

    desenharUnidadesMapa().catch(erro => console.error("[mapa] Unidades no mapa:", erro));
}


// ---------- resumo ----------

function atualizarResumoMapa(){

    const total = paradasMapa.length;

    const achados = paradasMapa.filter(parada => parada.ponto).length;

    const aproximados = paradasMapa.filter(parada => parada.ponto && parada.ponto.exato === false).length;

    const semLocal = paradasMapa.filter(parada => parada.erro).length;

    const procurando = total - achados - semLocal;

    const partes = [`${achados} de ${total} no mapa`];

    if(aproximados) partes.push(`${aproximados} aproximado(s)`);

    if(semLocal) partes.push(`${semLocal} sem local`);

    if(procurando) partes.push(`procurando ${procurando}…`);

    $("resumoMapa").textContent = total ? partes.join(" · ") : "";
}


// ---------- a lista ao lado do mapa ----------

// [[dia, paradas], ...] na ordem da lista
function paradasPorDia(){

    const dias = new Map();

    paradasMapa.forEach(parada => {

        if(!dias.has(parada.dia)) dias.set(parada.dia, []);

        dias.get(parada.dia).push(parada);
    });

    return [...dias];
}


function desenharListaMapa(textoVazio){

    const lista = $("listaMapa");

    lista.innerHTML = "";

    if(!paradasMapa.length){

        lista.appendChild(criar("p", "mapa-vazio", textoVazio));

        return;
    }

    paradasPorDia().forEach(([dia, paradas]) => {

        const bloco = criar("section", "mapa-dia");

        bloco.style.setProperty("--cor-dia", corDoGrupoMapa(dia));

        const topo = criar("div", "mapa-dia-topo");

        topo.appendChild(criar("strong", "", dia ? tituloDiaMapa(dia) : "📌 Sem data"));

        const rota = criar("button", "btn-secundario btn-rota-mapa", "Rota ↗");

        rota.type = "button";

        rota.dataset.dia = dia;

        rota.disabled = true;

        rota.title =
            typeof textoRotaMapa === "function"
                ? textoRotaMapa(dia)
                : `Abre no Google Maps a rota do dia: sai da W Rental ${UNIDADE_SAIDA_PADRAO} e passa pelos locais na ordem do horário (até ${MAX_PARADAS_ROTA})`;

        rota.addEventListener("click", () => abrirRotaDoDia(dia));

        topo.appendChild(rota);

        const itens = criar("ol", "mapa-paradas");

        paradas.forEach(parada => itens.appendChild(criarItemListaMapa(parada)));

        bloco.append(topo, itens);

        lista.appendChild(bloco);
    });
}


function criarItemListaMapa(parada){

    const linha = criar("li", "mapa-parada");

    linha.dataset.numero = parada.numero;

    const texto = criar("div", "mapa-parada-texto");

    parada.situacao = criar("small", "mapa-parada-situacao", "procurando…");

    texto.append(criar("span", "mapa-parada-titulo", tituloParadaMapa(parada)), parada.situacao);

    linha.append(criar("span", "mapa-num", String(parada.numero)), texto);

    linha.addEventListener("click", () => focarParadaMapa(parada));

    parada.linha = linha;

    return linha;
}


function atualizarItemListaMapa(parada){

    if(!parada.linha) return;

    const { lado, ponto } = parada;

    parada.linha.classList.toggle("sem-local", !!parada.erro);

    parada.linha.classList.toggle("aproximado", !!ponto && ponto.exato === false);

    if(parada.erro){

        parada.situacao.textContent = "⚠️ Sem local: " + parada.erro;

        return;
    }

    const onde = lado.endereco || lado.nome || "local do link";

    const aviso =
        ponto.fonte === "cidade" ? "≈ só a cidade (rua não achada) · " :
        ponto.exato === false ? "≈ aproximado · " : "";

    parada.situacao.textContent = aviso + onde;
}


// o "Rota ↗" de cada dia liga quando o dia tem algum local no mapa
function atualizarRotasMapa(){

    document.querySelectorAll("#listaMapa .btn-rota-mapa").forEach(botao => {

        botao.disabled = !paradasMapa.some(parada => (parada.dia || "") === botao.dataset.dia && parada.ponto);
    });
}


// o "Abrir no Google Maps" da janela do pino: o link do agendamento ou o ponto
function linkAbrirNoMaps(lado, ponto){

    const link = String(lado.link || "").trim();

    if(link) return /^https?:\/\//i.test(link) ? link : "https://" + link;

    return `https://www.google.com/maps/search/?api=1&query=${ponto.lat},${ponto.lng}`;
}


// "Local aproximado" ou de onde veio o ponto (para a janela do pino)
function textoPrecisaoMapa(ponto){

    if(ponto.fonte === "cidade") return "≈ Só a cidade: a rua do endereço não foi achada no Google";

    if(ponto.exato === false) return "≈ Local aproximado (achado pelo endereço)";

    return ponto.fonte === "endereco" ? "📍 Achado pelo endereço" : "📍 Local do link";
}


// ---------- a rota do dia ----------

function linkRotaMapa(paradas){

    const pontos =
        paradas
            .filter(parada => parada.ponto)
            .slice(0, MAX_PARADAS_ROTA)
            .map(parada => `${parada.ponto.lat},${parada.ponto.lng}`);

    if(!pontos.length) return "";

    const parametros = new URLSearchParams({ api: "1" });

    // a saída: a da página (saidaRotaMapa; "" = de onde a pessoa está, sem origin no link) ou a
    // unidade padrão (pelas coordenadas, se já achou; senão o endereço)
    const daPagina = typeof saidaRotaMapa === "function" ? saidaRotaMapa() : null;

    if(daPagina){

        parametros.set("origin", daPagina);

    }else if(daPagina === null){

        const saida = unidadePorCidade(UNIDADE_SAIDA_PADRAO);

        const pontoSaida = localMapaGuardado(chaveEnderecoMapa(saida.endereco));

        parametros.set("origin", pontoSaida ? `${pontoSaida.lat},${pontoSaida.lng}` : saida.endereco);
    }

    parametros.set("destination", pontos[pontos.length - 1]);

    parametros.set("travelmode", "driving");

    if(pontos.length > 1) parametros.set("waypoints", pontos.slice(0, -1).join("|"));

    return "https://www.google.com/maps/dir/?" + parametros;
}


function abrirRotaDoDia(dia){

    const paradas = paradasMapa.filter(parada => (parada.dia || "") === (dia || "") && parada.ponto);

    const link = linkRotaMapa(paradas);

    if(!link) return;

    if(paradas.length > MAX_PARADAS_ROTA){

        mostrarToast(`O Google Maps abre até ${MAX_PARADAS_ROTA} paradas: foram as ${MAX_PARADAS_ROTA} primeiras da lista`);
    }

    window.open(link, "_blank", "noopener");
}
