// ======================================
// ESTOQUE - NOS CLIENTES: AS OBRAS
// ======================================
// O 📍 Nos clientes: as máquinas locadas (e as locadas em manutenção) do estoque na tela, juntas por obra (o mesmo cliente no mesmo endereço) e as obras por cidade, a com mais máquinas primeiro (a cidade sai do endereço: estoque-cidades.js). A pesquisa (cidade, cliente, obra, endereço, patrimônio, modelo ou referência; todas as palavras) e o filtro de prazo (retorno em até 7 dias ou que já passou; chegaram nos últimos 7 dias). Também os textos: as datas curtas, o link do Google Maps de cada obra, a rota das obras marcadas (sai de onde a pessoa está) e o 📋 Copiar para o Zap. A tela fica em estoque-obras.js.

const STATUS_NOS_CLIENTES = ["locado", "locado_manutencao"];

// os filtros de prazo olham esta janela de dias
const DIAS_PRAZO_OBRAS = 7;

// o Google Maps abre até 10 paradas pelo link (9 no caminho + o destino)
const MAX_OBRAS_ROTA = 10;

const SEM_CIDADE_OBRAS = "Sem cidade";


// dd/mm/aaaa -> aaaammdd (número); sem data, 0
function numeroDataObra(texto){

    const partes = String(texto || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    return partes ? Number(partes[3] + partes[2] + partes[1]) : 0;
}


// hoje + n dias em aaaammdd
function numeroHojeObras(dias = 0){

    return Number(dataISO(dias).replace(/-/g, ""));
}


// "10/12" neste ano; "10/12/25" em outro
function dataCurtaObra(texto){

    const partes = String(texto || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if(!partes) return String(texto || "");

    return partes[3] === dataISO(0).slice(0, 4) ? `${partes[1]}/${partes[2]}` : `${partes[1]}/${partes[2]}/${partes[3].slice(2)}`;
}


// "passou" (o retorno previsto já foi), "perto" (até 7 dias) ou ""
function prazoRetornoObra(retorno){

    const numero = numeroDataObra(retorno);

    if(!numero) return "";

    if(numero < numeroHojeObras(0)) return "passou";

    return numero <= numeroHojeObras(DIAS_PRAZO_OBRAS) ? "perto" : "";
}


// "⚠️ retorno 09/12 (passou)", "⏰ retorno 12/12" ou "retorno 20/01"
function textoRetornoObra(retorno){

    if(!numeroDataObra(retorno)) return retorno ? `retorno: ${retorno}` : "";

    const prazo = prazoRetornoObra(retorno);

    const data = dataCurtaObra(retorno);

    if(prazo === "passou") return `⚠️ retorno ${data} (passou)`;

    return prazo === "perto" ? `⏰ retorno ${data}` : `retorno ${data}`;
}


// as obras do estoque: [{ chave, cliente, fantasia, nomes, endereco, cidade, maquinas }]. Obra =
// o mesmo cliente no mesmo endereço (duas obras com o mesmo endereço viram uma, com os dois nomes)
function montarObras(dados){

    const obras = new Map();

    STATUS_NOS_CLIENTES.forEach(status => {

        Object.entries(dados?.status?.[status] || {}).forEach(([modelo, lista]) => {

            lista.forEach(maquina => {

                const cliente = String(maquina.c || "").trim();

                const endereco = partesEnderecoObra(maquina.en);

                const chave = `${chaveSemAcento(cliente)}|${chaveSemAcento(endereco.texto)}`;

                if(!obras.has(chave)){

                    obras.set(chave, {
                        chave,
                        cliente,
                        fantasia: "",
                        nomes: [],
                        endereco,
                        cidade: endereco.cidade ? `${endereco.cidade}/${endereco.uf}` : SEM_CIDADE_OBRAS,
                        maquinas: []
                    });
                }

                const obra = obras.get(chave);

                const nome = String(maquina.o || "").trim();

                // o nome da obra só quando diz algo além do cliente
                const novo = nome && chaveSemAcento(nome) !== chaveSemAcento(cliente) &&
                    !obra.nomes.some(outro => chaveSemAcento(outro) === chaveSemAcento(nome));

                if(novo) obra.nomes.push(nome);

                if(!obra.fantasia && maquina.nf && chaveSemAcento(maquina.nf) !== chaveSemAcento(cliente)) obra.fantasia = maquina.nf;

                obra.maquinas.push({
                    patrimonio: maquina.p,
                    modelo,
                    manutencao: status === "locado_manutencao",
                    desde: maquina.d || "",
                    retorno: maquina.r || "",
                    referencia: maquina.ct || ""
                });
            });
        });
    });

    return [...obras.values()].map(obra => ({
        ...obra,
        maquinas: obra.maquinas.sort((a, b) => a.patrimonio.localeCompare(b.patrimonio, "pt-BR", { numeric: true }))
    }));
}


// tem alguma máquina no estoque nos clientes, mas nenhuma com o endereço (publicado antes)
function obrasSemEndereco(dados){

    const maquinas =
        STATUS_NOS_CLIENTES.flatMap(status => Object.values(dados?.status?.[status] || {}).flat());

    return maquinas.length > 0 && !maquinas.some(maquina => maquina.en);
}


// o texto em que a pesquisa procura
function textoBuscaObra(obra){

    return chaveSemAcento([
        obra.cidade,
        obra.cliente,
        obra.fantasia,
        ...obra.nomes,
        obra.endereco.texto,
        ...obra.maquinas.flatMap(maquina => [maquina.patrimonio, maquina.modelo, maquina.referencia])
    ].join(" "));
}


// a pesquisa (todas as palavras) e o prazo ("retorno", "chegaram" ou "")
function obraCombina(obra, busca, prazo){

    const palavras = chaveSemAcento(busca).split(" ").filter(Boolean);

    if(palavras.length){

        const texto = textoBuscaObra(obra);

        if(!palavras.every(palavra => texto.includes(palavra))) return false;
    }

    if(prazo === "retorno") return obra.maquinas.some(maquina => prazoRetornoObra(maquina.retorno));

    if(prazo === "chegaram") return obra.maquinas.some(maquina => numeroDataObra(maquina.desde) >= numeroHojeObras(-DIAS_PRAZO_OBRAS));

    return true;
}


// [{ chave, obras, maquinas }]: as cidades com mais máquinas primeiro ("Sem cidade" no fim) e,
// em cada uma, as obras pelo nome do cliente
function cidadesDasObras(obras){

    const cidades = new Map();

    obras.forEach(obra => {

        if(!cidades.has(obra.cidade)) cidades.set(obra.cidade, { chave: obra.cidade, obras: [], maquinas: 0 });

        const cidade = cidades.get(obra.cidade);

        cidade.obras.push(obra);

        cidade.maquinas += obra.maquinas.length;
    });

    return [...cidades.values()]
        .map(cidade => ({ ...cidade, obras: cidade.obras.sort((a, b) => a.cliente.localeCompare(b.cliente, "pt-BR")) }))
        .sort((a, b) =>
            (a.chave === SEM_CIDADE_OBRAS) - (b.chave === SEM_CIDADE_OBRAS) ||
            b.maquinas - a.maquinas ||
            a.chave.localeCompare(b.chave, "pt-BR")
        );
}


// ---------- links e textos ----------

function linkMapsObra(obra){

    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(enderecoParaBusca(obra.endereco.texto));
}


// a rota pelas obras (na ordem da lista, até 10), saindo de onde a pessoa está
function linkRotaObras(obras){

    const enderecos =
        obras
            .filter(obra => obra.endereco.texto)
            .slice(0, MAX_OBRAS_ROTA)
            .map(obra => enderecoParaBusca(obra.endereco.texto));

    if(!enderecos.length) return "";

    const parametros = new URLSearchParams({ api: "1", destination: enderecos[enderecos.length - 1], travelmode: "driving" });

    if(enderecos.length > 1) parametros.set("waypoints", enderecos.slice(0, -1).join("|"));

    return "https://www.google.com/maps/dir/?" + parametros;
}


// "WAD17021 (WAD17) · desde 07/12 · ⏰ retorno 10/12 · Ref. 004843-01/2026 · 🔧 em manutenção"
function textoMaquinaObra(maquina){

    return [
        `${maquina.patrimonio} (${maquina.modelo})`,
        maquina.desde ? `desde ${dataCurtaObra(maquina.desde)}` : "",
        textoRetornoObra(maquina.retorno),
        maquina.referencia ? `Ref. ${maquina.referencia}` : "",
        maquina.manutencao ? "🔧 em manutenção" : ""
    ].filter(Boolean).join(" · ");
}


// o 📋 Copiar das obras marcadas, para o Zap
function textoCopiarObras(obras){

    const blocos = obras.map(obra => [
        `*${obra.cliente || "Sem cliente"}*` + (obra.fantasia ? ` (${obra.fantasia})` : ""),
        ...obra.nomes.map(nome => `Obra: ${nome}`),
        obra.endereco.texto || "Sem endereço no estoque",
        obra.endereco.texto ? linkMapsObra(obra) : "",
        ...obra.maquinas.map(maquina => `- ${textoMaquinaObra(maquina)}`)
    ].filter(Boolean).join("\n"));

    const titulo = `📍 Visitas: ${obras.length} ${obras.length === 1 ? "obra" : "obras"}`;

    return [titulo, ...blocos].join("\n\n");
}
