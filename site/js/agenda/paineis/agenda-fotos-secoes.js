// ======================================
// AGENDA - FOTOS DA ENTREGA (📷): OS BLOCOS DA JANELA
// ======================================
// A janela do 📷 (agenda-fotos.js) em blocos, um por tipo de arquivo, sempre na mesma ordem e no mesmo lugar: 📄 NF de remessa e 📝 canhoto assinado lado a lado e, embaixo, 📷 fotos da máquina (e 🚫 frete frustrado, só quando tem foto; no celular, um embaixo do outro). Cada bloco tem o número de arquivos, o botão de pôr e, vazio, o que fazer. A máquina vem por momento da viagem (fotos-momentos.js), na ordem: o momento que ainda não tem foto diz "nenhuma ainda", para ver o que falta, e as sem momento (as que se põem aqui) ficam no fim, em "Outras fotos". Cada foto (miniatura, 📋 Copiar, ⬇️ e 🗑️) é a de fotos-entregas.js.


// carregando ou sem o SQL das fotos: o aviso em cima dos blocos ("" = some)
function mostrarAvisoFotosAgenda(texto, classe = "fotos-dica"){

    const aviso = $("avisoFotosAgenda");

    aviso.className = classe;

    aviso.innerText = texto;

    aviso.hidden = !texto;
}


// fotos: as do agendamento; null = carregando ou sem o SQL (os blocos ficam em branco)
function desenharSecoesFotosAgenda(fotos, item){

    document.querySelectorAll("#galeriaFotosAgenda .secao-fotos").forEach(secao => desenharSecaoFotos(secao, fotos, item));
}


function desenharSecaoFotos(secao, fotos, item){

    const tipo = secao.dataset.tipo;

    const doTipo = (fotos || []).filter(foto => foto.tipo === tipo);

    secao.querySelector(".conta-secao-fotos").innerText = doTipo.length ? String(doTipo.length) : "";

    // a do frete frustrado só o motorista põe: o bloco só aparece com foto
    if(tipo === "frustrado") secao.hidden = !doTipo.length;

    secao.querySelector(".vazio-secao-fotos").hidden = !fotos || doTipo.length > 0;

    const blocos =
        !doTipo.length ? [] :
        tipo === "maquina" ? blocosMaquinaAgenda(doTipo, momentosDoAgendamento(item)) :
        [{ marca: "", titulo: "", fotos: doTipo }];

    const opcoes = { copiar: true, aoApagar: foto => apagarFotoAgenda(foto) };

    secao.querySelector(".conteudo-secao-fotos").replaceChildren(...blocos.map(bloco => blocoFotosAgenda(tipo, bloco, opcoes)));
}


// a 📷 máquina: um bloco por momento do agendamento, na ordem da viagem (o que ainda não tem foto
// também, para ver o que falta), e as sem momento (as de antes e as que se põem aqui) no fim
function blocosMaquinaAgenda(fotos, momentos){

    const conhecidas = new Set(momentos.map(momento => momento.marca));

    const outras = fotos.filter(foto => !conhecidas.has(marcaDaFoto(foto)));

    return [
        ...momentos.map(momento => ({ marca: momento.marca, titulo: momento.rotulo, fotos: fotos.filter(foto => marcaDaFoto(foto) === momento.marca) })),
        ...(outras.length ? [{ marca: "", titulo: "Outras fotos", fotos: outras }] : [])
    ];
}


// um bloco: o título (o momento, na máquina) e as fotos; o momento sem foto é uma linha só
function blocoFotosAgenda(tipo, bloco, opcoes){

    const grupo = criar("div", "grupo-fotos");

    grupo.dataset.tipo = tipo;

    if(bloco.marca) grupo.dataset.marca = bloco.marca;

    if(bloco.titulo) grupo.appendChild(criar("h5", "titulo-grupo-fotos", bloco.fotos.length ? `${bloco.titulo} (${bloco.fotos.length})` : bloco.titulo));

    if(!bloco.fotos.length){

        grupo.classList.add("momento-sem-foto");

        grupo.appendChild(criar("span", "falta-foto-momento", "nenhuma ainda"));

        return grupo;
    }

    const lista = criar("div", "lista-fotos");

    bloco.fotos.forEach(foto => lista.appendChild(cartaoFoto(foto, opcoes)));

    grupo.appendChild(lista);

    return grupo;
}
