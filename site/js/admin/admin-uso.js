// ======================================
// ADMIN - HISTÓRICO DE USO (TELA)
// ======================================
// Seção "Histórico de uso": período (hoje, 7, 30 e 90 dias), usuário, aparelho (quem usa o mesmo login: admin-uso-aparelhos.js) e página. Todos os usuários: uma linha por pessoa (quantos aparelhos, dias com uso, tempo usando, páginas abertas, cliques, a mais usada e o último uso; quem não usou fica no fim). Um usuário (o nome na tabela ou no Online agora): o que foi feito em cada aparelho, tempo por página, os botões mais usados e o dia a dia. Nos dois, embaixo, o ⏱️ Tempo para abrir (admin-uso-tempos.js). As contas ficam em admin-uso-dados.js. Nada entra como HTML.
//
// Trocar o período ou o usuário busca de novo no banco; a página e o aparelho só refazem as
// contas (o aparelho escolhido com todos os usuários abre a pessoa dele, e aí busca).

const COLUNAS_USO_USUARIOS = 8;

// dia a dia: no máximo isso de páginas abertas na tela (as mais recentes)
const LIMITE_VISITAS_USO_TELA = 300;

const DIAS_SEMANA_USO = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];


// data-clique dos períodos ("7" chega como número)
function escolherPeriodoUso(periodo){

    periodoUso = String(periodo);

    marcarPeriodoUso();

    carregarUsoSite();
}


function marcarPeriodoUso(){

    document.querySelectorAll("[data-clique='escolherPeriodoUso']").forEach(botao => {

        botao.classList.toggle("ativo", String(botao.dataset.arg) === periodoUso);
    });
}


// data-mudanca do usuário: busca de novo (um usuário vem com os botões dele)
function trocarUsuarioUso(){

    conferirAparelhoDoUsuarioUso();

    carregarUsoSite();
}


// o nome na tabela do histórico e no Online agora
function verUsoDoUsuario(id){

    $("filtroUsoUsuario").value = String(id);

    if(!$("filtroUsoUsuario").value) return;

    conferirAparelhoDoUsuarioUso();

    carregarUsoSite();

    abrirAbaAdmin("uso");

    $("secaoUso").scrollIntoView({ behavior: "smooth", block: "start" });
}


// ======================================
// TEXTOS
// ======================================

function pluralUso(quantidade, singular, varios){

    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? singular : varios}`;
}


// "40 s", "12 min", "2 h 05 min"
function duracaoUso(segundos){

    if(segundos < 60) return `${Math.round(segundos)} s`;

    const minutos = Math.round(segundos / 60);

    if(minutos < 60) return `${minutos} min`;

    return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, "0")} min`;
}


function horaUso(iso){

    return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}


// "2026-12-14" -> "seg, 14/12/2026"
function tituloDiaUso(dia){

    const [ano, mes, numero] = dia.split("-");

    return `${DIAS_SEMANA_USO[new Date(Number(ano), Number(mes) - 1, Number(numero)).getDay()]}, ${numero}/${mes}/${ano}`;
}


function textoVazioUso(vazio){

    if(carregandoUso) return "Carregando...";

    return falhaUso || vazio;
}


function linhaVaziaUso(corpo, colunas, texto){

    const linha = criar("tr");

    const celula = criar("td", "uso-vazio", texto);

    celula.colSpan = colunas;

    linha.appendChild(celula);

    corpo.replaceChildren(linha);
}


// ======================================
// CAIXAS
// ======================================

// a escolhida continua na lista mesmo sem uso no período
function preencherCaixaUso(id, primeira, opcoes){

    const caixa = $(id);

    const escolhida = caixa.value;

    const lista = [...opcoes];

    if(escolhida && !lista.some(([valor]) => valor === escolhida)) lista.push([escolhida, escolhida]);

    lista.sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

    caixa.replaceChildren(new Option(primeira, ""), ...lista.map(([valor, texto]) => new Option(texto, valor)));

    caixa.value = escolhida;
}


function preencherCaixasUso(){

    const usuarios = new Map(perfisAdmin.map(perfil => [perfil.id, usuarioDoLogin(perfil.email) || perfil.id]));

    usoSite.forEach(visita => {

        if(!usuarios.has(visita.usuario)) usuarios.set(visita.usuario, usuarioDoLogin(visita.email) || visita.usuario);
    });

    preencherCaixaUso("filtroUsoUsuario", "Todos os usuários", usuarios);

    const paginas = new Set(usoSite.map(visita => visita.pagina));

    preencherCaixaUso("filtroUsoPagina", "Todas as páginas", [...paginas].map(pagina => [pagina, nomePaginaOnline(pagina)]));

    // admin-uso-aparelhos.js: os do usuário escolhido, ou de todos com o login na frente
    preencherAparelhosUso();
}


// ======================================
// TODOS OS USUÁRIOS
// ======================================

function botaoUsuarioUso(id, nome){

    const botao = criar("button", "link-uso", nome);

    botao.type = "button";

    botao.dataset.clique = "verUsoDoUsuario";

    botao.dataset.arg = id;

    botao.title = "Ver o que esta pessoa fez";

    return botao;
}


function desenharUsoPorUsuario(visitas){

    const corpo = $("corpoUsoUsuarios");

    const linhas = usoPorUsuario(visitas);

    if(carregandoUso || falhaUso || !linhas.length){

        linhaVaziaUso(corpo, COLUNAS_USO_USUARIOS, textoVazioUso("Nenhum usuário"));

        return;
    }

    corpo.replaceChildren(...linhas.map(item => {

        const linha = criar("tr", item.visitas ? "" : "sem-uso");

        const nome = criar("td", "col-usuario");

        nome.appendChild(botaoUsuarioUso(item.id, item.nome));

        linha.append(
            nome,
            celulaQuantosAparelhosUso(item),
            criar("td", "", item.visitas ? String(item.dias) : "—"),
            criar("td", "", item.visitas ? duracaoUso(item.segundos) : "sem uso no período"),
            criar("td", "", item.visitas ? item.visitas.toLocaleString("pt-BR") : "—"),
            criar("td", "", item.visitas ? item.cliques.toLocaleString("pt-BR") : "—"),
            criar("td", "", item.maisUsada ? nomePaginaOnline(item.maisUsada) : "—"),
            criar("td", "", item.ultimo ? dataHoraBR(item.ultimo) : "—")
        );

        return linha;
    }));
}


// ======================================
// UM USUÁRIO
// ======================================

function desenharResumoUsuarioUso(visitas, usuario){

    const soma = somarUso(visitas);

    const resumo = $("resumoUsoUsuario");

    // com o aparelho escolhido, o dele: "ana · Celular do João · 3F2A1B"
    const nome = nomeUsuarioUso(usuario, visitas[0]?.email) + textoAparelhoEscolhidoUso();

    if(!soma.visitas){

        resumo.replaceChildren(criar("strong", "", nome), `: ${textoVazioUso("nenhum uso no período")}`);

        return;
    }

    resumo.replaceChildren(
        criar("strong", "", nome),
        `: ${pluralUso(soma.dias, "dia com uso", "dias com uso")} · ${duracaoUso(soma.segundos)} usando · ` +
        `${pluralUso(soma.visitas, "página aberta", "páginas abertas")} · ${pluralUso(soma.cliques, "clique", "cliques")} · ` +
        `último uso ${dataHoraBR(soma.ultimo)}`
    );
}


// barrinha da parte do tempo (o número fica do lado: não depende da cor)
function celulaParteUso(fracao){

    const celula = criar("td", "uso-parte");

    const trilho = criar("span", "uso-trilho");

    const preenchido = criar("span", "uso-preenchido");

    preenchido.style.width = `${Math.min(100, fracao * 100)}%`;

    trilho.appendChild(preenchido);

    celula.append(trilho, `${Math.round(fracao * 100)}%`);

    return celula;
}


function desenharPaginasUso(visitas){

    const corpo = $("corpoUsoPaginas");

    const paginas = usoPorPagina(visitas);

    if(!paginas.length){

        linhaVaziaUso(corpo, 5, textoVazioUso("Nenhuma página aberta no período"));

        return;
    }

    corpo.replaceChildren(...paginas.map(item => {

        const linha = criar("tr");

        linha.append(
            criar("td", "col-usuario", nomePaginaOnline(item.pagina)),
            criar("td", "", item.visitas.toLocaleString("pt-BR")),
            criar("td", "", duracaoUso(item.segundos)),
            celulaParteUso(item.parte),
            criar("td", "", item.cliques.toLocaleString("pt-BR"))
        );

        return linha;
    }));
}


function desenharBotoesUso(visitas){

    const corpo = $("corpoUsoBotoes");

    const botoes = botoesMaisUsados(visitas);

    if(!botoes.length){

        linhaVaziaUso(corpo, 3, textoVazioUso("Nenhum botão clicado no período"));

        return;
    }

    corpo.replaceChildren(...botoes.map(item => {

        const linha = criar("tr");

        const nome = criar("td", "col-usuario", item.rotulo || item.funcao);

        // o nome da função, para quem mexe no site achar o botão
        nome.appendChild(criar("small", "uso-funcao", item.funcao));

        linha.append(
            nome,
            criar("td", "", nomePaginaOnline(item.pagina)),
            criar("td", "", item.vezes.toLocaleString("pt-BR"))
        );

        return linha;
    }));
}


// "12" com os botões no title ("📥 Excel ×3")
function celulaCliquesUso(visita){

    const celula = criar("td", "", visita.cliques ? visita.cliques.toLocaleString("pt-BR") : "—");

    if(visita.botoes.length){

        celula.title = visita.botoes.map(botao => `${botao.rotulo || botao.funcao} ×${botao.vezes}`).join("\n");
    }

    return celula;
}


function desenharDiasUso(visitas){

    const corpo = $("corpoUsoDias");

    if(!visitas.length){

        linhaVaziaUso(corpo, 5, textoVazioUso("Nenhuma página aberta no período"));

        $("avisoDiasUso").innerText = "";

        return;
    }

    const linhas = [];

    let mostradas = 0;

    for(const dia of usoDiaADia(visitas)){

        if(mostradas >= LIMITE_VISITAS_USO_TELA) break;

        const titulo = criar("tr", "uso-titulo-dia");

        const celula = criar("td", "", "");

        celula.colSpan = 5;

        celula.append(
            criar("strong", "", tituloDiaUso(dia.dia)),
            ` · ${duracaoUso(dia.segundos)} usando · ${pluralUso(dia.visitas, "página aberta", "páginas abertas")}`
        );

        titulo.appendChild(celula);

        linhas.push(titulo);

        for(const visita of dia.lista.slice(0, LIMITE_VISITAS_USO_TELA - mostradas)){

            const linha = criar("tr");

            linha.append(
                criar("td", "", `${horaUso(visita.abertaEm)}–${horaUso(visita.ateEm)}`),
                criar("td", "col-usuario", nomePaginaOnline(visita.pagina)),
                criar("td", "", duracaoUso(visita.segundos)),
                celulaCliquesUso(visita),
                celulaAparelhoUso(visita)
            );

            linhas.push(linha);

            mostradas++;
        }
    }

    corpo.replaceChildren(...linhas);

    $("avisoDiasUso").innerText =
        visitas.length > mostradas ? `Mostrando as ${mostradas} páginas abertas mais recentes de ${visitas.length.toLocaleString("pt-BR")}.` : "";
}


// visitas: as do aparelho escolhido; daPagina: as de todos os aparelhos (a tabela Por aparelho)
function desenharUsoDoUsuario(visitas, usuario, daPagina){

    desenharResumoUsuarioUso(visitas, usuario);

    desenharAparelhosDoUsuarioUso(daPagina);

    desenharPaginasUso(visitas);

    desenharBotoesUso(visitas);

    desenharDiasUso(visitas);
}


// ======================================
// A SEÇÃO
// ======================================

// data-mudanca da página; também depois de cada busca
function desenharUsoSite(){

    preencherCaixasUso();

    const pagina = $("filtroUsoPagina").value;

    const usuario = $("filtroUsoUsuario").value;

    const daPagina = carregandoUso || falhaUso ? [] : usoSite.filter(visita => !pagina || visita.pagina === pagina);

    const visitas = visitasDoAparelhoUso(daPagina);

    $("contagemUso").innerText =
        carregandoUso || falhaUso ? "" : pluralUso(visitas.length, "página aberta", "páginas abertas");

    $("avisoUso").innerText =
        usoCortado ? `Mostrando só as ${textoConfiguracao("LIMITE_USO_SITE")} mais recentes: escolha um período menor ou um usuário.` : "";

    $("usoTodos").hidden = !!usuario;

    $("usoUsuario").hidden = !usuario;

    if(usuario) desenharUsoDoUsuario(visitas, usuario, daPagina);

    else desenharUsoPorUsuario(visitas);

    // ⏱️ Tempo para abrir (admin-uso-tempos.js): nos dois casos
    desenharTemposUso(visitas);
}
