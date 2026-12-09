// ======================================
// MENU (TOPBAR)
// ======================================
// Links entre as páginas, montados aqui, num lugar só (PAGINAS_MENU). Em cada página aparecem só os
// das páginas que a pessoa pode abrir, menos o dela mesma: cada link fica escondido até confirmar o
// acesso da página no perfil (`soAdmin`: até confirmar que é admin, só o admin.html). Sem nenhum
// link (o motorista, na página dele), o ☰ Menu some. O link 📝 Gerar no Zoho mostra quantas propostas
// faltam gerar, e atualiza a cada aviso da fila. No computador a barra fica na lateral
// esquerda, com o botão « Esconder no alto (deixa só uma faixa fina com o », que mostra de novo; a
// escolha fica guardada no navegador em `barraLateralEscondida`). No celular ela continua em cima:
// põe o botão ☰ Menu no começo da barra e os links só aparecem com ele aberto (tocar fora ou Esc
// fecha). Também mede a altura da barra e guarda em `--altura-topbar`, que o `.container`
// (style.css) usa no celular para começar abaixo dela.
//
// Links entre TODAS as páginas, montados aqui, num lugar só.
// Em cada página aparecem os das páginas que a pessoa pode abrir (admin ou
// acesso liberado no Admin), menos o dela mesma: sem o acesso, o auth-guard.js
// mandaria embora (o motorista só vê a dele). Sem nenhum link, o ☰ Menu some.
// Os links digitados na mão em cada HTML são trocados por estes.
// No computador a barra fica na lateral, com o « Esconder; no celular, em cima.
// Página nova? É só somar uma linha na lista abaixo.
// Carregar depois de helpers.js, em toda página que tem a topbar.

(function montarMenuTopbar(){

    const PAGINAS_MENU = [

        { arquivo: "index.html", rotulo: "🏠 Página inicial" },

        { arquivo: "propostas.html", rotulo: "📄 Propostas" },

        // pendentes: o link mostra quantas faltam gerar, e atualiza na hora
        { arquivo: "gerar-propostas.html", rotulo: "📝 Gerar no Zoho", pendentes: true },

        { arquivo: "agenda.html", rotulo: "📅 Agenda" },

        { arquivo: "estoque.html", rotulo: "📦 Estoque" },

        { arquivo: "tabelas.html", rotulo: "🛠️ Tabelas" },

        { arquivo: "WEG.html", rotulo: "🏢 WEG" },

        { arquivo: "transportadoras.html", rotulo: "🚚 Transportadoras" },

        { arquivo: "leads.html", rotulo: "🎯 Leads" },

        { arquivo: "propostas-copiadas.html", rotulo: "📊 Propostas Zap" },

        { arquivo: "analise-fretes.html", rotulo: "📈 Análise de fretes" },

        { arquivo: "analise-movimentacoes.html", rotulo: "🔄 Análise de movimentações" },

        // a página do login de motorista (só as entregas dele)
        { arquivo: "motorista.html", rotulo: "🚛 Minhas entregas" },

        // soAdmin: o link só aparece para admin (as outras: para quem tem o
        // acesso da página, admin ou liberado na página Admin)

        { arquivo: "admin.html", rotulo: "👤 Admin", soAdmin: true }
    ];


    const topbar =
        document.querySelector(".topbar");

    // login.html e outras páginas sem topbar ficam como estão
    if(!topbar) return;


    // nome do arquivo desta página (endereço sem nome = index.html)
    let atual = "";

    try{

        atual =
            decodeURIComponent(
                window.location.pathname.split("/").pop() || ""
            );

    }catch(erro){

        atual = "";
    }

    atual = (atual || "index.html").toLowerCase();


    // tira os links antigos (digitados na mão em cada página)
    topbar
        .querySelectorAll("a.botao-topbar")
        .forEach(link => link.remove());


    // os links entram antes do botão Sair (ou da versão)
    let referencia =
        topbar.querySelector('button[data-clique="fazerLogout"]') ||
        topbar.querySelector(".versao");

    if(referencia && referencia.parentNode !== topbar){

        referencia = null;
    }


    PAGINAS_MENU
        .filter(pagina => pagina.arquivo.toLowerCase() !== atual)
        .forEach(pagina => {

            const link =
                document.createElement("a");

            link.href = pagina.arquivo;

            link.className = "botao-topbar";

            link.innerText = pagina.rotulo;

            // escondido até saber se a pessoa pode abrir a página (o papel de
            // admin, ou o perfil; a página também fica escondida até lá, pelo
            // auth-guard.js)
            link.style.display = "none";

            const liberada =
                pagina.soAdmin
                    ? ehAdmin()
                    : carregarPerfil().then(() => temAcesso(recursoDaPagina(pagina.arquivo)));

            liberada.then(pode => {

                if(pode) link.style.display = "";

                if(pode && pagina.pendentes) acompanharPendentes(link, pagina.rotulo);

                mostrarBotaoMenu();
            });

            topbar.insertBefore(link, referencia);
        });


    // "📝 Gerar no Zoho (2)": quantas propostas faltam gerar (helpers.js), de
    // novo a cada aviso de proposta mandada ou gerada
    function acompanharPendentes(link, rotulo){

        const atualizar = async () => {

            const quantas = await contarPropostasParaGerar();

            link.innerText = quantas ? `${rotulo} (${quantas})` : rotulo;

            link.classList.toggle("tem-pendentes", quantas > 0);
        };

        atualizar();

        let jaConectou = false;

        canalPropostasGerar()
            .on("broadcast", { event: EVENTO_PROPOSTAS_GERAR }, atualizar)
            .subscribe(estado => {

                if(estado !== "SUBSCRIBED") return;

                // reconectou: pode ter perdido avisos enquanto estava fora
                if(jaConectou) atualizar();

                jaConectou = true;
            });
    }


    // Celular: os links ficam atrás do ☰ Menu (style.css esconde e mostra),
    // pra barra ocupar uma linha só. No computador o botão nem aparece.
    const botaoMenu =
        document.createElement("button");

    botaoMenu.type = "button";

    botaoMenu.className = "btn-menu-celular";

    const abrirMenuCelular = (abrir) => {

        topbar.classList.toggle("menu-aberto", abrir);

        botaoMenu.innerText = abrir ? "✕ Fechar" : "☰ Menu";

        botaoMenu.setAttribute("aria-expanded", String(abrir));
    };

    abrirMenuCelular(false);

    // sem link nenhum (o motorista, na página dele), o ☰ não abriria nada
    function mostrarBotaoMenu(){

        const algumLink =
            [...topbar.querySelectorAll("a.botao-topbar")]
                .some(link => link.style.display !== "none");

        // no style (e não no hidden): o style.css mostra o botão no celular
        botaoMenu.style.display = algumLink ? "" : "none";
    }

    botaoMenu.addEventListener("click", () =>
        abrirMenuCelular(!topbar.classList.contains("menu-aberto"))
    );

    // tocar fora da barra ou Esc fecha
    document.addEventListener("click", evento => {

        if(!topbar.contains(evento.target)) abrirMenuCelular(false);
    });

    document.addEventListener("keydown", evento => {

        if(evento.key === "Escape") abrirMenuCelular(false);
    });


    // Computador: a barra fica na lateral (style.css) e este botão esconde
    // (fica só uma faixa fina com o », que mostra de novo). A escolha fica
    // guardada neste navegador. No celular o botão nem aparece.
    const CHAVE_BARRA_ESCONDIDA = "barraLateralEscondida";

    const botaoEsconder =
        document.createElement("button");

    botaoEsconder.type = "button";

    botaoEsconder.className = "btn-esconder-barra";

    const esconderBarra = (esconder) => {

        document.documentElement.classList.toggle("barra-escondida", esconder);

        botaoEsconder.innerText = esconder ? "»" : "« Esconder";

        botaoEsconder.title = esconder ? "Mostrar a barra" : "Esconder a barra";

        botaoEsconder.setAttribute("aria-label", botaoEsconder.title);

        botaoEsconder.setAttribute("aria-expanded", String(!esconder));
    };

    esconderBarra(lerLocal(CHAVE_BARRA_ESCONDIDA) === "1");

    botaoEsconder.addEventListener("click", () => {

        const esconder =
            !document.documentElement.classList.contains("barra-escondida");

        esconderBarra(esconder);

        if(esconder) gravarLocal(CHAVE_BARRA_ESCONDIDA, "1");

        else removerLocal(CHAVE_BARRA_ESCONDIDA);
    });

    topbar.prepend(botaoEsconder);

    topbar.prepend(botaoMenu);


    // No celular a barra fica em cima, fixa, e pode crescer (o ☰ aberto mostra
    // os links). O conteúdo (.container, em style.css) desce a altura real
    // dela, guardada em --altura-topbar, pra nunca ficar nada escondido embaixo.
    // (No computador ela fica na lateral e essa medida não é usada.)
    const atualizarAlturaTopbar = () => {

        document.documentElement.style.setProperty(
            "--altura-topbar",
            `${topbar.offsetHeight}px`
        );
    };

    atualizarAlturaTopbar();

    if(typeof ResizeObserver === "function"){

        new ResizeObserver(atualizarAlturaTopbar).observe(topbar);

    }else{

        window.addEventListener("resize", atualizarAlturaTopbar);
    }

})();
