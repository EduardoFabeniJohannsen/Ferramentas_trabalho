// ======================================
// ADMIN - APARELHOS (LISTA POR LOGIN)
// ======================================
// A lista do 📱 Aparelhos agrupada por login: uma linha por login (quantos aparelhos, quantos aguardam, quantos estão sem nome e o último acesso) que abre e fecha os aparelhos dele. Os logins com aparelho aguardando vêm primeiro e já abertos; os outros ficam fechados, em ordem alfabética. Dentro, o aguardando primeiro, depois os liberados e os desconectados, cada grupo do usado há menos tempo para o mais antigo. Busca (login, nome, aparelho, código, cidade ou IP), filtro de situação e Abrir todos/Fechar todos. Cada aparelho: o nome que o admin deu, o tipo com o código, o local, a situação, as datas e Liberar, Desconectar, 📊 o que foi feito nele (abre o 📊 Histórico de uso só com ele: admin-uso-aparelhos.js), ✏️ nome e 🗑️ excluir (admin-aparelhos.js).
//
// O que o admin abriu e fechou fica guardado enquanto a página está aberta (a lista atualiza
// sozinha a cada 30 s e não fecha o que ele abriu); mexer na busca ou na situação recomeça.
// Buscando ou filtrando, os logins da lista abrem sozinhos; o login achado pelo nome traz todos
// os aparelhos dele.

const COLUNAS_APARELHOS = 7;

// usuário -> true (aberto) ou false (fechado): o que o admin escolheu
const gruposAparelhosEscolhidos = new Map();


function pluralAparelhos(quantos){

    return `${quantos} aparelho${quantos === 1 ? "" : "s"}`;
}


function textoBuscaAparelhos(texto){

    return semAcento(texto).toLowerCase().trim();
}


// a situação escolhida e a busca (o login achado traz todos os aparelhos dele)
function aparelhosFiltrados(){

    const busca = textoBuscaAparelhos($("buscaAparelhos").value);

    const situacao = $("filtroSituacaoAparelhos").value;

    return aparelhosAdmin.filter(aparelho => {

        if(situacao && aparelho.situacao !== situacao) return false;

        if(!busca) return true;

        const onde = [emailDoAparelho(aparelho), aparelho.nome, aparelho.aparelho, codigoAparelhoAdmin(aparelho), aparelho.cidade, aparelho.ip];

        return textoBuscaAparelhos(onde.filter(Boolean).join(" ")).includes(busca);
    });
}


// aguardando primeiro, depois os liberados e os desconectados; em cada um, o usado há menos tempo
function ordemAparelhos(a, b){

    return ORDEM_SITUACAO_APARELHO.indexOf(a.situacao) - ORDEM_SITUACAO_APARELHO.indexOf(b.situacao) ||
        String(b.ultimo_acesso || "").localeCompare(String(a.ultimo_acesso || ""));
}


// um grupo por login: os com aparelho aguardando primeiro, depois pelo login. As contas do
// resumo são de todos os aparelhos do login, não só dos que passaram no filtro
function gruposAparelhos(lista){

    const porUsuario = new Map();

    lista.forEach(aparelho => {

        if(!porUsuario.has(aparelho.usuario)) porUsuario.set(aparelho.usuario, []);

        porUsuario.get(aparelho.usuario).push(aparelho);
    });

    return [...porUsuario]
        .map(([usuario, aparelhos]) => {

            const todos = aparelhosAdmin.filter(item => item.usuario === usuario);

            return {
                usuario,
                login: emailDoAparelho(aparelhos[0]),
                aparelhos: aparelhos.sort(ordemAparelhos),
                todos: todos.length,
                aguardando: todos.filter(item => item.situacao === "pendente").length,
                semNome: todos.filter(item => !item.nome).length,
                ultimo: todos.reduce((maior, item) => String(item.ultimo_acesso || "") > maior ? String(item.ultimo_acesso) : maior, "")
            };
        })
        .sort((a, b) => (b.aguardando > 0) - (a.aguardando > 0) || a.login.localeCompare(b.login, "pt-BR"));
}


function filtrandoAparelhos(){

    return !!(textoBuscaAparelhos($("buscaAparelhos").value) || $("filtroSituacaoAparelhos").value);
}


// o que o admin escolheu; sem escolha, aberto buscando ou filtrando e quando há aparelho aguardando
function grupoAparelhosAberto(grupo){

    if(gruposAparelhosEscolhidos.has(grupo.usuario)) return gruposAparelhosEscolhidos.get(grupo.usuario);

    return filtrandoAparelhos() || grupo.aguardando > 0;
}


// "8 aparelhos · ⏳ 1 aguardando · 2 sem nome · último acesso 31/12/2026 10:05"
function resumoGrupoAparelhos(grupo){

    const resumo = criar("span", "resumo-grupo-aparelhos");

    resumo.append(grupo.aparelhos.length === grupo.todos ? pluralAparelhos(grupo.todos) : `${grupo.aparelhos.length} de ${pluralAparelhos(grupo.todos)}`);

    if(grupo.aguardando) resumo.append(" · ", criar("span", "aguardando-grupo-aparelhos", `⏳ ${grupo.aguardando} aguardando`));

    if(grupo.semNome) resumo.append(` · ${grupo.semNome} sem nome`);

    if(grupo.ultimo) resumo.append(` · último acesso ${dataHoraBR(grupo.ultimo)}`);

    return resumo;
}


// a linha do login: clicar abre ou fecha os aparelhos dele
function linhaGrupoAparelhos(grupo, aberto){

    const linha = criar("tr", grupo.aguardando ? "grupo-aparelhos grupo-aguardando" : "grupo-aparelhos");

    const celula = criar("td");

    celula.colSpan = COLUNAS_APARELHOS;

    const botao = criar("button", "botao-grupo-aparelhos");

    botao.type = "button";

    botao.title = aberto ? "Fechar os aparelhos deste login" : "Ver os aparelhos deste login";

    botao.setAttribute("aria-expanded", String(aberto));

    botao.append(criar("span", "seta-grupo-aparelhos", aberto ? "▾" : "▸"), criar("strong", "", grupo.login));

    botao.addEventListener("click", () => {

        gruposAparelhosEscolhidos.set(grupo.usuario, !aberto);

        desenharAparelhos();
    });

    celula.append(botao, resumoGrupoAparelhos(grupo));

    linha.appendChild(celula);

    return linha;
}


// "Computador · Windows · Chrome" e embaixo "Código A3F9C2": o mesmo código
// aparece no topo da tela da pessoa (dispositivo.js), para saber qual é qual
function celulaAparelho(aparelho){

    const celula = criar("td", "", aparelho.aparelho || "—");

    const codigo = codigoAparelhoAdmin(aparelho);

    if(codigo) celula.appendChild(criar("span", "codigo-aparelho-admin", `Código ${codigo}`));

    return celula;
}


// "Itajaí/Santa Catarina" e embaixo "IP 189.4.5.6" (de onde acessou por último).
// A cidade vem pelo IP: é aproximada (internet de celular e VPN mostram outra).
function celulaLocalAparelho(aparelho){

    const celula = criar("td", "col-local-aparelho", aparelho.cidade || "—");

    if(aparelho.ip) celula.appendChild(criar("span", "ip-aparelho", `IP ${aparelho.ip}`));

    return celula;
}


function botaoAparelho(texto, titulo, acao, classe){

    const botao = criar("button", classe || "", texto);

    botao.type = "button";

    botao.title = titulo;

    botao.addEventListener("click", acao);

    return botao;
}


function linhaAparelho(aparelho){

    const linha = criar("tr", `linha-aparelho aparelho-${aparelho.situacao}`);

    linha.appendChild(criar("td", aparelho.nome ? "col-nome-aparelho" : "col-nome-aparelho sem-nome-aparelho", aparelho.nome || "sem nome"));

    linha.appendChild(celulaAparelho(aparelho));

    linha.appendChild(celulaLocalAparelho(aparelho));

    linha.appendChild(criar("td", "", ROTULOS_SITUACAO_APARELHO[aparelho.situacao] || aparelho.situacao));

    linha.appendChild(criar("td", "", dataHoraBR(aparelho.criado_em)));

    linha.appendChild(criar("td", "", dataHoraBR(aparelho.ultimo_acesso)));

    const acoes = criar("td", "acoes-aparelho");

    if(aparelho.situacao !== "liberado"){

        acoes.appendChild(botaoAparelho("Liberar", "Liberar este aparelho", () => mudarSituacaoAparelho(aparelho, "liberado"), "btn-liberar-aparelho"));
    }

    if(aparelho.situacao !== "bloqueado"){

        acoes.appendChild(botaoAparelho("Desconectar", "Tirar este aparelho do sistema agora", () => mudarSituacaoAparelho(aparelho, "bloqueado"), "btn-desconectar-aparelho"));
    }

    acoes.appendChild(botaoAparelho("📊", "Ver o que foi feito neste aparelho (📊 Histórico de uso)", () => verUsoDoAparelho(aparelho), "btn-uso-aparelho"));

    acoes.appendChild(botaoAparelho("✏️", "Dar um nome (só o admin vê)", () => renomearAparelho(aparelho)));

    acoes.appendChild(botaoAparelho("🗑️", "Excluir da lista (se voltar, vira um pedido novo)", () => excluirAparelho(aparelho)));

    linha.appendChild(acoes);

    return linha;
}


function linhaAvisoAparelhos(texto){

    const linha = criar("tr");

    const celula = criar("td", "aviso-aparelhos", texto);

    celula.colSpan = COLUNAS_APARELHOS;

    linha.appendChild(celula);

    return linha;
}


// "39 aparelhos de 12 logins"; filtrando, "5 de 39 aparelhos · 2 logins"
function textoContagemAparelhos(mostrados, logins){

    const deLogins = `${logins} login${logins === 1 ? "" : "s"}`;

    const total = aparelhosAdmin.length;

    return mostrados === total ? `${pluralAparelhos(total)} de ${deLogins}` : `${mostrados} de ${pluralAparelhos(total)} · ${deLogins}`;
}


// data-entrada da busca e data-mudanca da situação: o aberto e o fechado recomeçam
function filtrarAparelhos(){

    gruposAparelhosEscolhidos.clear();

    desenharAparelhos();
}


// data-clique: abre todos os logins da lista ou, se já estão todos abertos, fecha
function abrirFecharAparelhos(){

    const grupos = gruposAparelhos(aparelhosFiltrados());

    const abrir = grupos.some(grupo => !grupoAparelhosAberto(grupo));

    grupos.forEach(grupo => gruposAparelhosEscolhidos.set(grupo.usuario, abrir));

    desenharAparelhos();
}


function desenharAparelhos(){

    desenharBotaoTrava();

    const pendentes = aparelhosAdmin.filter(item => item.situacao === "pendente").length;

    $("tituloAparelhos").innerText = pendentes ? `Aparelhos (${pendentes} aguardando)` : "Aparelhos";

    contarAbaAdmin("contaAbaAparelhos", pendentes);

    const botaoAbrir = $("btnAbrirAparelhos");

    if(falhaAparelhos){

        $("contagemAparelhos").innerText = "";

        botaoAbrir.disabled = true;

        $("corpoAparelhos").replaceChildren(linhaAvisoAparelhos(falhaAparelhos));

        return;
    }

    const filtrados = aparelhosFiltrados();

    const grupos = gruposAparelhos(filtrados);

    const linhas = [];

    grupos.forEach(grupo => {

        const aberto = grupoAparelhosAberto(grupo);

        linhas.push(linhaGrupoAparelhos(grupo, aberto));

        if(aberto) grupo.aparelhos.forEach(aparelho => linhas.push(linhaAparelho(aparelho)));
    });

    if(!linhas.length) linhas.push(linhaAvisoAparelhos(aparelhosAdmin.length ? "Nenhum aparelho com essa busca" : "Nenhum aparelho ainda"));

    $("corpoAparelhos").replaceChildren(...linhas);

    $("contagemAparelhos").innerText = textoContagemAparelhos(filtrados.length, grupos.length);

    botaoAbrir.disabled = !grupos.length;

    botaoAbrir.innerText = grupos.some(grupo => !grupoAparelhosAberto(grupo)) ? "▾ Abrir todos" : "▸ Fechar todos";
}
