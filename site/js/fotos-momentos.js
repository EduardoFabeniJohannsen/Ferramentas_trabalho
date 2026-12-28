// ======================================
// FOTOS DAS ENTREGAS - OS MOMENTOS DA MÁQUINA
// ======================================
// O motorista tira duas fotos da máquina em cada viagem: ao carregar no caminhão e depois de descarregar. Na entrega, carregando na W Rental e descarregando no cliente; na coleta, carregando no cliente e descarregando na W Rental; na troca técnica e na entrega/coleta, também as da máquina que volta (carregando no cliente e descarregando na W Rental). O lugar de cada lado sai do agendamento: a W Rental pelo nome ou pelo lado do pátio do tipo, a oficina na manutenção, o local de coleta e o de entrega na transferência entre obras e na troca de contrato, as unidades na transferência entre unidades. O momento vai no nome do arquivo (1/maquina-carga-...jpg), sem coluna nova no banco; a foto de antes, sem momento, fica em "Fotos da máquina". A galeria (fotos-entregas.js) mostra um bloco por momento, na agenda, na Minhas entregas e na Viagens.


// na ordem da viagem: a marca no nome do arquivo, o lado onde acontece e se é da máquina que volta
const MOMENTOS_FOTO_MAQUINA = [
    { marca: "carga", lado: "origem", acao: "Carregando" },
    { marca: "descarga", lado: "destino", acao: "Descarregando" },
    { marca: "carga-volta", lado: "destino", acao: "Carregando", volta: true },
    { marca: "descarga-volta", lado: "origem", acao: "Descarregando", volta: true }
];


// "na W Rental", "no cliente"...: onde fica o lado ("origem" ou "destino") do agendamento, pelo
// nome do local daquele lado (vazio = o pátio, no lado do pátio do tipo)
function lugarDaFoto(tipo, lado, nome){

    const texto = String(nome || "").trim();

    if(tipo === TIPO_TRANSFERENCIA_UNIDADES) return lado === "origem" ? "na unidade de saída" : "na unidade de chegada";

    if(ehLocalWR(texto) || (!texto && ladoDoPatio(tipo) === lado)) return "na W Rental";

    if(tipo === TIPO_MANUTENCAO_TERCEIRIZADA) return "na oficina";

    if(TIPOS_DOIS_LOCAIS_CLIENTE.includes(tipo)) return lado === "origem" ? "no local de coleta" : "no local de entrega";

    return "no cliente";
}


// os momentos de um agendamento, na ordem da viagem: [{ marca, rotulo }] ("Carregando na W Rental")
function momentosFotoMaquina(tipo, nomeOrigem, nomeDestino){

    const nomes = { origem: nomeOrigem, destino: nomeDestino };

    return MOMENTOS_FOTO_MAQUINA
        .filter(momento => !momento.volta || TIPOS_COM_RECOLHA.includes(tipo))
        .map(momento => ({
            marca: momento.marca,
            rotulo: `${momento.acao} ${lugarDaFoto(tipo, momento.lado, nomes[momento.lado])}${momento.volta ? " (a que volta)" : ""}`
        }));
}


// do agendamento como a página tem: origemNome na agenda; origem_nome na Minhas entregas e na Viagens
function momentosDoAgendamento(item){

    return momentosFotoMaquina(item?.tipo, item?.origemNome ?? item?.origem_nome, item?.destinoNome ?? item?.destino_nome);
}


// a marca no nome do arquivo: "carga" em 1/maquina-carga-1735000000000-k3j9x2.jpg; "" = sem
function marcaDaFoto(foto){

    const partes = String(foto?.caminho || "").split("/").pop().split("-").slice(1);

    const fim = partes.findIndex(parte => !/^[a-z]+$/.test(parte));

    return partes.slice(0, fim < 0 ? partes.length : fim).join("-");
}


// os blocos da galeria, só os que têm foto: [{ tipo, marca, titulo, fotos }]. A máquina, um por
// momento (momentos, os do agendamento) e as sem momento (as de antes e as que o escritório põe)
// num bloco só
function gruposFotosEntrega(fotos, momentos = []){

    const conhecidas = new Set(momentos.map(momento => momento.marca));

    return Object.entries(TIPOS_FOTO).flatMap(([tipo, info]) => {

        const doTipo = fotos.filter(foto => foto.tipo === tipo);

        const geral = { tipo, marca: "", titulo: `${info.icone} ${info.rotulo}` };

        if(tipo !== "maquina") return [{ ...geral, fotos: doTipo }];

        return [
            ...momentos.map(momento => ({
                tipo, marca: momento.marca, titulo: `${info.icone} ${momento.rotulo}`,
                fotos: doTipo.filter(foto => marcaDaFoto(foto) === momento.marca)
            })),
            { ...geral, fotos: doTipo.filter(foto => !conhecidas.has(marcaDaFoto(foto))) }
        ];
    }).filter(grupo => grupo.fotos.length);
}
