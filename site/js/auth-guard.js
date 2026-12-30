// ======================================
// AUTH GUARD
// ======================================
// Incluir em toda página que precisa de login (depois de supabase-config.js). Sem sessão ativa
// manda pra login.html antes da página aparecer; depois confere perfil (com cache), acesso à página
// e filial (sem acesso, manda para a primeira página do PAGINAS_DESTINO que tiver), e mostra os
// itens `.so-admin` para admin. O login de terceiro (grupo "terceiro" no perfil: transportadora e
// motorista) só abre as páginas de terceiro (RECURSOS_TERCEIRO; as duas listas saem do cadastro das
// páginas, paginas.js), mesmo com outra marcada no Admin, e não vê filial do estoque. Sair
// (fazerLogout), de qualquer página: pergunta antes (com o que a página diz que ainda não subiu,
// avisoAntesDeSair, e o rascunho que sai do aparelho); com alteração da agenda feita sem internet
// que ainda não subiu, pergunta de novo; sai do login (sem internet, apaga o login guardado) e limpa
// o aparelho (dados-no-aparelho.js), também quando o login foi desativado. Ao abrir, a sessão vem de
// lerSessao(): com login salvo no aparelho, espera no máximo 1,5 s sem internet (8 s com) e segue
// com o login salvo, porque sem internet o login vencido ficaria até 30 s tentando renovar
// (supabase-js) com a página escondida; o admin e o perfil guardado vêm do login salvo
// (usuarioSalvoNoAparelho). Ao mostrar a página, guarda quanto ela levou para aparecer
// (msPaginaMostrada: o tempo para abrir do Histórico de uso, uso-registro.js).
//
// Inclui esse script em toda página que precisa de login
// (depois de supabase-config.js). Se não tiver sessão ativa,
// manda pra login.html antes da página aparecer. Depois do
// login, confere se o usuário tem acesso a esta página
// (tabela "perfis"); se não tiver, manda pra uma que tenha.

// ======================================
// SESSÃO AO ABRIR A PÁGINA
// ======================================
// Sem internet, o login vencido (dura 1 h) fica até 30 s tentando renovar
// (supabase-js) e a página escondida esse tempo todo. Com login salvo no
// aparelho, a abertura não espera mais que isso: segue com o login salvo
// (quem protege os dados é o banco). A mesma resposta serve para a abertura
// inteira (protegerPagina, ehAdmin, buscarPerfil): lerSessao(), mais abaixo.
// Ficam antes da protegerPagina, que roda assim que o arquivo carrega.

const ESPERA_SESSAO_MS = 8000;

const ESPERA_SESSAO_SEM_REDE_MS = 1500;

let promessaSessao = null;

// quando a página apareceu, em ms desde o clique no link (0 = ainda escondida)
let msPaginaMostrada = 0;


(async function protegerPagina(){

    // Esconde a página até a sessão ser confirmada, pra quem
    // não está logado não ver a tela antes do redirect.
    document.documentElement.style.visibility = "hidden";

    try{

        const { data, error } = await lerSessao();

        if(error || !data.session){

            // Sem internet o token pode não renovar. Se esse navegador
            // já fez login antes, deixa entrar (os dados continuam
            // protegidos pelo Supabase, não por esta tela).
            const semRede =
                !navigator.onLine ||
                error?.name === "AuthRetryableFetchError";

            if(semRede && existeLoginSalvo()){

                console.warn(
                    "[auth] Sem conexão: usando o login salvo no navegador"
                );

            }else{

                window.location.href = "login.html";

                return;
            }
        }

    }catch(erro){

        console.error("[auth] Erro ao verificar sessão:", erro);
    }

    // A situação do aparelho (dispositivo.js) já vai sendo pedida ao banco
    // enquanto o perfil carrega: a página não espera uma consulta depois da outra
    const situacaoAparelho = situacaoDoDispositivo();

    // Admin vê os itens marcados com class="so-admin"
    // (começam escondidos com display:none no HTML)
    if(await ehAdmin()){

        document
            .querySelectorAll(".so-admin")
            .forEach(elemento => {
                elemento.style.display = "";
            });
    }

    // Sem acesso a esta página: já foi redirecionado
    // (a página continua escondida até a troca)
    if(!(await liberarPaginaAtual())) return;

    // aparelho ainda não liberado pelo admin: fica só o aviso. O que já estava
    // liberado não espera a resposta do banco (dispositivo.js)
    if(!(await conferirDispositivo(situacaoAparelho))) return;

    document.documentElement.style.visibility = "";

    msPaginaMostrada = Math.round(performance.now());

    // daqui em diante, cada consulta lê a sessão de novo
    promessaSessao = null;

})();


function lerSessao(){

    if(promessaSessao) return promessaSessao;

    const consulta = supabaseClient.auth.getSession();

    if(!existeLoginSalvo()) return consulta;

    promessaSessao =
        Promise.race([
            consulta,
            new Promise(pronto =>
                setTimeout(
                    () => pronto({
                        data: { session: null },
                        error: { name: "AuthRetryableFetchError", message: "O login não renovou a tempo (sem internet?)" }
                    }),
                    navigator.onLine === false ? ESPERA_SESSAO_SEM_REDE_MS : ESPERA_SESSAO_MS
                )
            )
        ]);

    return promessaSessao;
}


// o usuário do login guardado no aparelho (sem internet, quando não renovou)
function usuarioSalvoNoAparelho(){

    try{

        const chave =
            Object.keys(localStorage).find(nome =>
                nome.startsWith("sb-") && nome.endsWith("-auth-token")
            );

        return chave ? (JSON.parse(localStorage.getItem(chave) || "null")?.user || null) : null;

    }catch(erro){

        return null;
    }
}


// ======================================
// LOGIN SALVO NO NAVEGADOR
// ======================================
// O Supabase guarda a sessão no localStorage numa chave
// "sb-...-auth-token". O logout apaga essa chave.

function existeLoginSalvo(){

    try{

        return Object.keys(localStorage).some(
            chave =>
                chave.startsWith("sb-") &&
                chave.endsWith("-auth-token")
        );

    }catch(erro){

        return false;
    }
}


// ======================================
// ADMIN
// ======================================
// O papel vem de app_metadata.role no login (o usuário não
// consegue alterar esse campo). Isso só controla o que aparece
// na tela — quem protege os dados de verdade são as policies
// de RLS no Supabase.

async function ehAdmin(){

    try{

        const { data } = await lerSessao();

        // sem internet o login vencido não renova: vale o salvo no aparelho
        const usuario = data?.session?.user || usuarioSalvoNoAparelho();

        return usuario?.app_metadata?.role === "admin";

    }catch(erro){

        return false;
    }
}


// ======================================
// PERFIL E PERMISSÕES
// ======================================
// Cada usuário tem uma linha na tabela "perfis":
// - acessos: páginas liberadas (nome do arquivo sem .html, em
//   minúsculas: index, propostas, agenda, estoque, tabelas, weg,
//   transportadoras = só ver) mais "fretes" (dados das tabelas de frete);
// - filiais: filiais do estoque que ele enxerga (ITAJAI, JOINVILLE);
// - ativo: false bloqueia o usuário;
// - grupo: "colaborador" (W Rental) ou "terceiro" (transportadora,
//   motorista): o terceiro só tem as páginas de RECURSOS_TERCEIRO (paginas.js),
//   mesmo com outra marcada (o banco recusa o resto, em tem_acesso).
// Admin (app_metadata.role) tem acesso a tudo. Sem linha no
// banco (ou sem conexão e sem cópia salva), só "propostas".
// Isso só controla a tela; o que protege os dados é o RLS.
// O perfil fica copiado no navegador pra funcionar sem internet.

const CHAVE_PERFIL_CACHE = "authPerfil";

let perfilUsuario = null;

let promessaPerfil = null;


// carrega o perfil uma vez só; quem precisar dele dá await aqui
function carregarPerfil(){

    if(!promessaPerfil){

        promessaPerfil = buscarPerfil();
    }

    return promessaPerfil;
}


function salvarPerfilCache(id, perfil){

    try{

        localStorage.setItem(
            CHAVE_PERFIL_CACHE,
            JSON.stringify({ id: id, perfil: perfil })
        );

    }catch(erro){

        console.error("[auth] Erro ao salvar o perfil offline:", erro);
    }
}


// id vazio (sem sessão, offline) aceita a cópia que estiver salva
function lerPerfilCache(id){

    try{

        const salvo =
            JSON.parse(localStorage.getItem(CHAVE_PERFIL_CACHE) || "null");

        if(!salvo || !salvo.perfil) return null;

        if(id && salvo.id !== id) return null;

        return salvo.perfil;

    }catch(erro){

        return null;
    }
}


async function buscarPerfil(){

    const padrao = {
        admin: false,
        acessos: ["propostas"],
        filiais: [],
        ativo: true,
        grupo: "colaborador"
    };

    let usuario = null;

    try{

        const { data } = await lerSessao();

        usuario = data?.session?.user || null;

        if(usuario){

            if(usuario.app_metadata?.role === "admin"){

                perfilUsuario = {
                    admin: true,
                    acessos: [],
                    filiais: [],
                    ativo: true,
                    grupo: "colaborador"
                };

            }else{

                // "*": antes do SQL dos terceiros a coluna grupo não existe, e
                // pedir ela pelo nome daria erro (o login ficaria só com Propostas)
                const { data: linha, error } =
                    await supabaseClient
                        .from("perfis")
                        .select("*")
                        .eq("id", usuario.id)
                        .maybeSingle();

                if(error) throw error;

                perfilUsuario =
                    linha
                        ? {
                            admin: false,
                            acessos: linha.acessos || [],
                            filiais: linha.filiais || [],
                            ativo: linha.ativo !== false,
                            grupo: linha.grupo === "terceiro" ? "terceiro" : "colaborador"
                        }
                        : padrao;
            }

            salvarPerfilCache(usuario.id, perfilUsuario);

            return perfilUsuario;
        }

    }catch(erro){

        console.error("[auth] Falha ao ler o perfil:", erro);
    }

    // sem conexão ou sem sessão: usa a cópia salva (ou só propostas), do
    // mesmo usuário do login guardado no aparelho
    perfilUsuario =
        lerPerfilCache(usuario?.id || usuarioSalvoNoAparelho()?.id) || padrao;

    return perfilUsuario;
}


// "admin" é só pra admin; o resto vem da lista de acessos (o terceiro, só
// as páginas de terceiro)
function temAcesso(recurso){

    if(!perfilUsuario) return false;

    if(recurso === "admin") return perfilUsuario.admin;

    if(perfilUsuario.admin) return true;

    if(perfilUsuario.grupo === "terceiro" && !RECURSOS_TERCEIRO.includes(recurso)) return false;

    return perfilUsuario.acessos.includes(recurso);
}


// o estoque das filiais é só de colaborador
function temFilial(filial){

    if(!perfilUsuario) return false;

    return (
        perfilUsuario.admin ||
        (perfilUsuario.grupo !== "terceiro" && perfilUsuario.filiais.includes(filial))
    );
}


// nome do arquivo desta página (endereço sem nome = index.html)
function nomeArquivoAtual(){

    let atual = "";

    try{

        atual =
            decodeURIComponent(
                window.location.pathname.split("/").pop() || ""
            );

    }catch(erro){

        atual = "";
    }

    return atual || "index.html";
}


async function sairDoSistema(aviso){

    alert(aviso);

    await encerrarSessao(usuarioSalvoNoAparelho()?.id || "");

    window.location.href = "login.html";
}


// true = pode ficar nesta página; false = já foi redirecionado
async function liberarPaginaAtual(){

    const perfil = await carregarPerfil();

    if(!perfil.ativo){

        await sairDoSistema("Usuário desativado. Fale com o administrador.");

        return false;
    }

    if(temAcesso(recursoDaPagina(nomeArquivoAtual()))) return true;

    const destino =
        PAGINAS_DESTINO.find(
            arquivo => temAcesso(recursoDaPagina(arquivo))
        );

    if(destino){

        window.location.href = destino;

        return false;
    }

    await sairDoSistema("Sem acesso a nenhuma página. Fale com o administrador.");

    return false;
}


// ======================================
// LOGOUT
// ======================================
// Chamado pelo botão "Sair" na topbar. Pergunta antes: sair sem querer obriga a
// digitar o usuário e a senha de novo (o motorista, na obra). A página pode
// juntar à pergunta o que ainda não subiu (avisoAntesDeSair: a Minhas entregas,
// motorista-pendentes.js); o rascunho que sai do aparelho também vai nela. Com
// alteração da agenda feita sem internet que ainda não subiu, pergunta de novo,
// em qualquer página (dados-no-aparelho.js).

async function fazerLogout(){

    const avisos =
        [typeof avisoAntesDeSair === "function" ? avisoAntesDeSair() : "", avisoRascunhosAoSair()]
            .filter(Boolean)
            .map(aviso => `\n\n${aviso}`)
            .join("");

    if(!confirm(`Sair da conta?${avisos}\n\nPara entrar de novo, vai precisar do usuário e da senha.`)) return;

    // quem sai: o login guardado no aparelho (não espera a internet)
    const usuario = usuarioSalvoNoAparelho()?.id || "";

    if(!(await confirmarFilaAoSair(usuario))) return;

    await encerrarSessao(usuario);

    window.location.href = "login.html";
}


// sai do login e limpa o aparelho. Sem internet o supabase-js não apaga o login
// guardado (ele avisa o servidor antes e para no erro): aí apaga aqui, senão o
// login.html entraria de novo com ele
async function encerrarSessao(usuario){

    const resultado = await supabaseClient.auth.signOut().catch(erro => ({ error: erro }));

    const error = resultado?.error;

    if(error){

        console.warn("[auth] O servidor não confirmou a saída (sem internet?):", error?.message || error);

        apagarLoginSalvo();
    }

    await limparAparelhoAoSair(usuario);
}


function apagarLoginSalvo(){

    try{

        Object.keys(localStorage)
            .filter(chave => chave.startsWith("sb-") && chave.endsWith("-auth-token"))
            .forEach(chave => localStorage.removeItem(chave));

    }catch(erro){

        console.warn("[auth] Não deu para apagar o login guardado:", erro?.message || erro);
    }
}
