// ======================================
// ADMIN - APARELHOS (trava de aparelhos)
// ======================================
// Seção "Aparelhos" do admin (trava de aparelhos), sem a lista (admin-aparelhos-lista.js): busca os
// aparelhos de cada login (tabela `dispositivos`, só admin lê e altera pelo RLS), com o e-mail de
// cada um (de `perfisAdmin`, por isso carrega depois dos perfis) e o código do aparelho (6 letras do
// `chave_hash`, o mesmo que aparece no topo da tela da pessoa); Liberar, Desconectar, ✏️ nome e
// 🗑️ excluir; botão que liga e desliga a trava (`trava_dispositivos`). Atualiza sozinho a cada 30 s
// com a aba à vista. O nome e o código de cada aparelho servem também ao filtro de aparelho do
// 📊 Histórico de uso (admin-uso-aparelhos.js) e ao Online agora (admin-online.js).
//
// Quem confere o aparelho em cada página é o dispositivo.js; quem bloqueia os
// dados é o banco (tem_acesso).

const TABELA_DISPOSITIVOS = "dispositivos";

const TABELA_TRAVA_DISPOSITIVOS = "trava_dispositivos";

const ROTULOS_SITUACAO_APARELHO = {
    pendente: "⏳ Aguardando",
    liberado: "✅ Liberado",
    bloqueado: "⛔ Desconectado"
};

// aguardando primeiro, depois os liberados e por último os desconectados
const ORDEM_SITUACAO_APARELHO = ["pendente", "liberado", "bloqueado"];

let aparelhosAdmin = [];

let travaAparelhosLigada = null;

let falhaAparelhos = "";


function mensagemFalhaAparelhos(erro){

    const codigo = erro?.code || "";

    if(codigo === "42P01" || codigo === "PGRST205"){

        return "A trava de aparelhos ainda não existe no banco: rode o SQL no Supabase.";
    }

    // coluna que falta (cidade, ip): SQL antigo da trava
    if(codigo === "42703"){

        return "Rode de novo o SQL mais recente da trava de aparelhos no Supabase.";
    }

    return "Não foi possível carregar os aparelhos (verifique a conexão).";
}


async function carregarAparelhos(){

    falhaAparelhos = "";

    $("contagemAparelhos").innerText = "Carregando...";

    try{

        const [aparelhos, trava] = await Promise.all([
            supabaseClient
                .from(TABELA_DISPOSITIVOS)
                .select("id, usuario, chave_hash, situacao, aparelho, nome, cidade, ip, criado_em, liberado_em, ultimo_acesso")
                .order("ultimo_acesso", { ascending: false }),
            supabaseClient
                .from(TABELA_TRAVA_DISPOSITIVOS)
                .select("ligada")
                .eq("id", 1)
                .maybeSingle()
        ]);

        if(aparelhos.error) throw aparelhos.error;

        if(trava.error) throw trava.error;

        aparelhosAdmin = Array.isArray(aparelhos.data) ? aparelhos.data : [];

        travaAparelhosLigada = trava.data ? trava.data.ligada === true : null;

    }catch(erro){

        console.error("[admin] Falha ao carregar os aparelhos:", erro);

        aparelhosAdmin = [];

        travaAparelhosLigada = null;

        falhaAparelhos = mensagemFalhaAparelhos(erro);
    }

    desenharAparelhos();

    // o nome de cada aparelho também no 📊 Histórico de uso (admin-uso-aparelhos.js) e no Online
    // agora (admin-online.js)
    atualizarAparelhosUso();

    desenharUsuariosOnline();
}


function emailDoAparelho(aparelho){

    const perfil = perfisAdmin.find(item => item.id === aparelho.usuario);

    return perfil ? usuarioDoLogin(perfil.email) : "(usuário removido)";
}


// "A3F9C2": as 6 primeiras letras do chave_hash, como no topo da tela da pessoa (dispositivo.js)
// e no 📊 Histórico de uso (o banco grava o mesmo código em cada página aberta)
function codigoAparelhoAdmin(aparelho){

    return String(aparelho?.chave_hash || "").slice(0, 6).toUpperCase();
}


function desenharBotaoTrava(){

    const botao = $("btnTrava");

    botao.classList.toggle("ativo", travaAparelhosLigada === true);

    botao.disabled = travaAparelhosLigada === null;

    botao.innerText =
        travaAparelhosLigada === null ? "🔒 Trava: indisponível"
            : travaAparelhosLigada ? "🔒 Trava ligada (clique para desligar)"
            : "🔓 Trava desligada (clique para ligar)";
}


// .select() volta vazio quando o RLS barrou (sem erro): conta como falha
async function salvarAparelho(aparelho, dados, mensagem){

    const { data, error } =
        await supabaseClient
            .from(TABELA_DISPOSITIVOS)
            .update(dados)
            .eq("id", aparelho.id)
            .select("id");

    if(error || !data?.length){

        console.error("[admin] Falha ao salvar o aparelho:", error);

        mostrarToast("Não foi possível salvar o aparelho", true);

        return;
    }

    mostrarToast(mensagem);

    await carregarAparelhos();
}


async function mudarSituacaoAparelho(aparelho, situacao){

    const dados = { situacao };

    if(situacao === "liberado") dados.liberado_em = new Date().toISOString();

    await salvarAparelho(
        aparelho,
        dados,
        situacao === "liberado"
            ? "Aparelho liberado"
            : `Aparelho desconectado (sai ao abrir outra página, ao voltar para a aba ou em até ${textoConfiguracao("INTERVALO_CONFERIR_DISPOSITIVO_MS")})`
    );
}


async function renomearAparelho(aparelho){

    const nome = window.prompt("Nome deste aparelho (só você vê):", aparelho.nome || "");

    if(nome === null) return;

    await salvarAparelho(aparelho, { nome: nome.trim().slice(0, 80) || null }, "Nome salvo");
}


async function excluirAparelho(aparelho){

    if(!window.confirm(`Excluir este aparelho de ${emailDoAparelho(aparelho)}? Se ele voltar, aparece como pedido novo.`)) return;

    const { error } =
        await supabaseClient
            .from(TABELA_DISPOSITIVOS)
            .delete()
            .eq("id", aparelho.id);

    if(error){

        console.error("[admin] Falha ao excluir o aparelho:", error);

        mostrarToast("Não foi possível excluir o aparelho", true);

        return;
    }

    mostrarToast("Aparelho excluído");

    await carregarAparelhos();
}


async function alternarTravaAparelhos(){

    if(travaAparelhosLigada === null) return;

    const ligar = !travaAparelhosLigada;

    const pendentes =
        aparelhosAdmin.filter(item => item.situacao === "pendente").length;

    const pergunta =
        ligar
            ? "Ligar a trava? A partir de agora, quem não é admin só acessa os dados de aparelho liberado aqui." +
              (pendentes ? ` Há ${pendentes} aparelho(s) aguardando.` : "")
            : "Desligar a trava? Qualquer aparelho volta a acessar com o login e a senha.";

    if(!window.confirm(pergunta)) return;

    const { data, error } =
        await supabaseClient
            .from(TABELA_TRAVA_DISPOSITIVOS)
            .update({ ligada: ligar })
            .eq("id", 1)
            .select("ligada");

    if(error || !data?.length){

        console.error("[admin] Falha ao mudar a trava:", error);

        mostrarToast("Não foi possível mudar a trava", true);

        return;
    }

    mostrarToast(ligar ? "Trava ligada" : "Trava desligada");

    await carregarAparelhos();
}
