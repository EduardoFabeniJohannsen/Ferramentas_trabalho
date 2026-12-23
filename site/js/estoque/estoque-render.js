// ======================================
// ESTOQUE - DESENHO DO RESUMO
// ======================================
// HTML dos cards de status e avisos (um aviso por linha), com os 🔎 Filtros aplicados
// (estoque-filtros.js): com filtro, os cards sem máquina somem. Cada máquina mostra a marca, o modelo
// de fábrica e o ano e, em "Todas as filiais", a filial. Na vista 📍 Nos clientes, no lugar dos cards
// vão as obras (desenharObras, estoque-obras.js).

// ======================================
// DESENHAR RESUMO
// ======================================

function escaparHtml(texto){

    return String(texto ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}


// só locados mostram a previsão de retorno nos detalhes
const STATUS_COM_PREVISAO = ["locado", "locado_manutencao"];


// dados que estão na tela (a busca redesenha com eles)
let dadosExibidos = null;


// dd/mm/aaaa -> número comparável (aaaammdd). Sem data (ex: "Sem
// previsão") vai pro fim.
function chaveDataPrevisao(texto){

    const partes =
        String(texto || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    return partes
        ? Number(partes[3] + partes[2] + partes[1])
        : 99999999;
}


// locados: previsão de retorno mais cedo primeiro; os demais (e o
// desempate) por patrimônio
function compararMaquinas(a, b, chaveStatus){

    if(STATUS_COM_PREVISAO.includes(chaveStatus)){

        const diferenca =
            chaveDataPrevisao(a.r) - chaveDataPrevisao(b.r);

        if(diferenca) return diferenca;
    }

    return a.p.localeCompare(b.p, "pt-BR", { numeric: true });
}


// "JLG 1930ES · 2019" e, em "Todas as filiais" (ou na prévia com todas), a filial
function htmlInfoMaquina(maquina){

    const info =
        [[maquina.m, maquina.f].filter(Boolean).join(" "), maquina.a]
            .filter(Boolean)
            .join(" · ");

    return info ? `<span class="info">${escaparHtml(info)}</span>` : "";
}


// o patrimônio, com a filial ao lado quando a máquina diz qual é
function htmlPatrimonioMaquina(maquina){

    const filial =
        maquina.fi ? `<span class="tag-filial">${escaparHtml(nomeFilial(maquina.fi))}</span>` : "";

    return `<span class="linha-pat"><span class="pat">${escaparHtml(maquina.p)}</span>${filial}</span>`;
}


function htmlItemModelo(item, chaveStatus){

    const quantidade = item.lista.length;

    if(!quantidade){

        return `
            <div class="modelo-linha zero">
                <span>${escaparHtml(item.rotulo)}</span>
                <b>0</b>
            </div>
        `;
    }

    const maquinas =
        item.lista
            .slice()
            .sort((a, b) => compararMaquinas(a, b, chaveStatus))
            .map(maquina =>
                `<li>
                    ${htmlPatrimonioMaquina(maquina)}${htmlInfoMaquina(maquina)}${
                    maquina.c
                        ? `<span class="cli">${escaparHtml(maquina.c)}</span>`
                        : ""
                }${
                    maquina.r && STATUS_COM_PREVISAO.includes(chaveStatus)
                        ? `<span class="ret">Retorno: ${escaparHtml(maquina.r)}</span>`
                        : ""
                }
                </li>`
            )
            .join("");

    return `
        <details class="modelo-linha">
            <summary>
                <span>${escaparHtml(item.rotulo)}</span>
                <b>${quantidade}</b>
            </summary>
            <ul class="lista-maquinas">${maquinas}</ul>
        </details>
    `;
}


function desenharResumo(dados){

    const area = $("resumoEstoque");

    dadosExibidos = dados;

    // os 🔎 Filtros (a ficha do patrimônio procura no estoque inteiro: dadosExibidos)
    const filtrado = filtrarEstoqueParaTela(dados);

    // 📍 Nos clientes: as obras onde estão as máquinas (a pesquisa filtra as obras)
    if(vistaEstoque === "obras") return desenharObras(filtrado);

    const busca = textoBusca();

    if(busca){

        area.innerHTML = htmlBusca(filtrado, busca);

        return;
    }

    const comFiltro = temFiltroEstoque();

    area.innerHTML =
        STATUS_ESTOQUE.map(status => {

            const grupos =
                montarGrupos(
                    status.chave,
                    filtrado.status?.[status.chave] || {}
                );

            const total =
                filtrado.totais?.[status.chave] || 0;

            // com filtro, só os status que têm máquina
            if(comFiltro && !total) return "";

            const corpo =
                grupos.length
                    ? grupos.map(grupo => `
                        <div class="grupo-titulo">${grupo.titulo}</div>
                        ${grupo.itens.map(item => htmlItemModelo(item, status.chave)).join("")}
                    `).join("")
                    : `<p class="vazio-estoque">Nenhuma máquina</p>`;

            return `
                <div class="card-status ${status.chave}${total ? "" : " sem-maquina"}">
                    <div class="card-status-topo">
                        <h3>${status.nome}</h3>
                        <span class="total">${total}</span>
                    </div>
                    ${corpo}
                </div>
            `;
        }).join("") || `<p class="vazio-estoque">Nenhuma máquina com estes filtros.</p>`;
}


function formatarDataHora(iso){

    const data = new Date(iso);

    const dia =
        data.toLocaleDateString(
            "pt-BR",
            { timeZone: "America/Sao_Paulo" }
        );

    const hora =
        data.toLocaleTimeString(
            "pt-BR",
            {
                timeZone: "America/Sao_Paulo",
                hour: "2-digit",
                minute: "2-digit"
            }
        );

    return `${dia} - ${hora}`;
}


function mostrarAvisosEstoque(avisos){

    const campo = $("avisosEstoque");

    if(avisos && avisos.length){

        // um aviso por linha (a lista de repetidos pode ser longa)
        campo.innerText = avisos.map(aviso => "⚠️ " + aviso).join("\n");

        campo.classList.remove("oculto");

    }else{

        campo.innerText = "";

        campo.classList.add("oculto");
    }
}


function mostrarPublicado(){

    previaAtual = null;

    $("faixaPrevia").classList.add("oculto");

    if(!resumoPublicado){

        $("estoqueAtualizado").innerText =
            filialAtual === FILIAL_TODAS
                ? "Nenhuma filial com estoque publicado ainda."
                : `Nenhum resumo publicado ainda para ${nomeFilial(filialAtual)}.`;

        $("resumoEstoque").innerHTML = "";

        mostrarAvisosEstoque([]);

        return;
    }

    const por =
        resumoPublicado.atualizado_por
            ? ` (por ${resumoPublicado.atualizado_por})`
            : "";

    // "Todas as filiais": a hora de cada filial
    $("estoqueAtualizado").innerText =
        resumoPublicado.porFilial
            ? `ATUALIZADO: ${textoAtualizadoFiliais(resumoPublicado.porFilial)}`
            : `ATUALIZADO: ${formatarDataHora(resumoPublicado.atualizado_em)}${por}`;

    desenharResumo(resumoPublicado.dados);

    mostrarAvisosEstoque(resumoPublicado.dados.avisos);
}
