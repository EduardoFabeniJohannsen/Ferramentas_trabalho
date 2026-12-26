// ======================================
// ADMIN - LOGINS DE TERCEIRO E SENHA
// ======================================
// O novo login de terceiro num passo só (o Tipo do "Novo usuário"): 🚚 Transportadora (a escolhida vê
// as Viagens dela) ou 👷 Motorista (o escolhido vê a Minhas entregas), com o usuário já sugerido pelo
// nome (um usuário simples, sem e-mail: joao.dionizio, login-usuario.js; ou um e-mail), a senha (o 🎲
// gera uma) e o grupo terceiro, tudo pela Edge Function gerenciar-logins (só admin). Depois de criar,
// mostra o endereço, o usuário e a senha com o 📋 Copiar, para mandar pelo WhatsApp. O 🔑 de cada
// usuário troca a senha (nunca a de um admin). Sem a função publicada no Supabase, avisa o que falta.


const FUNCAO_LOGINS = "gerenciar-logins";

const AVISO_SEM_FUNCAO_LOGINS = "Falta publicar no Supabase a função gerenciar-logins (o código fica fora do repositório)";

// os tipos do "Novo usuário": o que pedir e a dica embaixo
const TIPOS_NOVO_LOGIN = {
    colaborador: {
        email: "E-mail do novo usuário",
        dica: "O usuário nasce só com Propostas liberada e já pode entrar. Marque os outros acessos na tabela. Anote a senha para passar à filial: ela não aparece de novo."
    },
    transportadora: {
        quem: "Escolha a transportadora",
        email: "Usuário (ex: dionizio) ou e-mail",
        dica: "O login da transportadora já nasce terceiro, só com as Viagens dela: todas as viagens, de todos os motoristas, com o frete e as fotos. O usuário pode ser simples, sem e-mail."
    },
    motorista: {
        quem: "Escolha o motorista",
        email: "Usuário (ex: joao.dionizio) ou e-mail",
        dica: "O login do motorista já nasce terceiro, só com a Minhas entregas dele (sem frete, card, e-mails nem pagamento). O usuário pode ser simples, sem e-mail."
    }
};

// o usuário sugerido da última escolha (digitado por cima, a sugestão não troca)
let sugestaoNovoLogin = "";

// { titulo, usuario, senha } do último login criado ou senha trocada (só na tela, até fechar)
let acessoNovoLogin = null;


function tipoNovoLogin(){

    const tipo = $("novoTipo")?.value;

    return TIPOS_NOVO_LOGIN[tipo] ? tipo : "colaborador";
}


function opcaoNovoLogin(texto, valor){

    const opcao = criar("option", "", texto);

    opcao.value = valor;

    return opcao;
}


// o motorista (separado por transportadora) ou a transportadora do novo login
function preencherQuemNovoLogin(tipo){

    const select = $("novoQuem");

    select.replaceChildren(opcaoNovoLogin(TIPOS_NOVO_LOGIN[tipo].quem || "", ""));

    if(tipo === "transportadora"){

        transportadorasAdmin.forEach(transportadora => select.appendChild(opcaoNovoLogin(transportadora.nome, String(transportadora.id))));
    }

    if(tipo === "motorista"){

        [...new Set(motoristasAdmin.map(motorista => motorista.transportadora || ""))]
            .sort((a, b) => a.localeCompare(b, "pt-BR"))
            .forEach(transportadora => {

                const grupo = document.createElement("optgroup");

                grupo.label = transportadora || "Sem transportadora";

                motoristasAdmin
                    .filter(motorista => (motorista.transportadora || "") === transportadora)
                    .forEach(motorista => grupo.appendChild(opcaoNovoLogin(motorista.nome, String(motorista.id))));

                select.appendChild(grupo);
            });
    }
}


// trocou o Tipo: os campos e a dica de cada um
function atualizarNovoLogin(){

    const tipo = tipoNovoLogin();

    const terceiro = tipo !== "colaborador";

    $("novoQuem").hidden = !terceiro;

    if(terceiro) preencherQuemNovoLogin(tipo);

    $("novoEmail").placeholder = TIPOS_NOVO_LOGIN[tipo].email;

    $("dicaNovoLogin").innerText = TIPOS_NOVO_LOGIN[tipo].dica;

    if($("novoEmail").value === sugestaoNovoLogin) $("novoEmail").value = "";

    sugestaoNovoLogin = "";
}


// escolheu quem: o usuário sugerido pelo nome ("João Silva" da Dionizio -> joao.dionizio)
function sugerirUsuarioNovoLogin(){

    const tipo = tipoNovoLogin();

    const id = Number($("novoQuem").value);

    const motorista = tipo === "motorista" ? motoristasAdmin.find(item => item.id === id) : null;

    const transportadora = tipo === "transportadora" ? transportadorasAdmin.find(item => item.id === id) : null;

    const sugestao =
        motorista ? sugestaoUsuarioSimples(motorista.nome, motorista.transportadora)
            : transportadora ? sugestaoUsuarioSimples(transportadora.nome)
                : "";

    const campo = $("novoEmail");

    if(!campo.value || campo.value === sugestaoNovoLogin) campo.value = sugestao;

    sugestaoNovoLogin = sugestao;
}


// "kpt-4821-mzq": fácil de ditar (sem letra que confunde com número)
function gerarSenhaLogin(){

    const sorteio = new Uint32Array(10);

    crypto.getRandomValues(sorteio);

    const letras = "abcdefghjkmnpqrstuvwxyz";

    const letra = (n) => letras[sorteio[n] % letras.length];

    const numero = (n) => String(sorteio[n] % 10);

    return `${letra(0)}${letra(1)}${letra(2)}-${numero(3)}${numero(4)}${numero(5)}${numero(6)}-${letra(7)}${letra(8)}${letra(9)}`;
}


function gerarSenhaNovoLogin(){

    $("novaSenha").value = gerarSenhaLogin();
}


// chama a Edge Function: { ...resposta } ou { erro } (a mensagem dela, ou o que falta)
async function chamarGerenciarLogins(corpo){

    try{

        const { data, error } = await supabaseClient.functions.invoke(FUNCAO_LOGINS, { body: corpo });

        if(!error) return data || {};

        // a função ainda não foi publicada: 404, ou o navegador barra (sem o CORS dela)
        if(error.context?.status === 404 || error.name === "FunctionsFetchError"){

            return { erro: navigator.onLine === false ? "Sem internet: tente de novo" : AVISO_SEM_FUNCAO_LOGINS };
        }

        let mensagem = "";

        try{

            mensagem = (await error.context.json())?.erro || "";

        }catch(erroLeitura){

            // sem corpo legível: fica a mensagem padrão
        }

        if(!mensagem) console.error("[admin] Falha em gerenciar-logins:", error);

        return { erro: mensagem || "Não deu certo: tente de novo" };

    }catch(erro){

        console.error("[admin] Falha em gerenciar-logins:", erro);

        return { erro: "Não deu certo: tente de novo" };
    }
}


async function criarLoginTerceiro(){

    const tipo = tipoNovoLogin();

    const quem = $("novoQuem").value;

    const digitado = $("novoEmail").value.trim().toLowerCase();

    const senha = $("novaSenha").value;

    if(!quem) return mostrarToast(TIPOS_NOVO_LOGIN[tipo].quem, true);

    if(digitado.includes("@") ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(digitado) : !usuarioSimplesValido(digitado)){

        return mostrarToast("Usuário: de 3 a 40 letras sem acento, números, ponto ou hífen (ex: joao.dionizio), ou um e-mail", true);
    }

    if(senha.length < 8) return mostrarToast("A senha precisa ter pelo menos 8 caracteres", true);

    const botao = $("btnCriarUsuario");

    botao.disabled = true;

    const resultado =
        await chamarGerenciarLogins({
            acao: "criar-terceiro",
            tipo,
            email: emailDoLogin(digitado),
            senha,
            [tipo === "motorista" ? "motorista_id" : "transportadora_id"]: Number(quem)
        });

    botao.disabled = false;

    if(resultado.erro) return mostrarToast(resultado.erro, true);

    const nome = $("novoQuem").selectedOptions[0]?.innerText || "";

    mostrarAcessoLogin({
        titulo: `${tipo === "motorista" ? "👷 Motorista" : "🚚 Transportadora"} ${nome}: login criado`,
        usuario: usuarioDoLogin(resultado.email || emailDoLogin(digitado)),
        senha
    });

    $("novoEmail").value = "";

    $("novaSenha").value = "";

    $("novoQuem").value = "";

    sugestaoNovoLogin = "";

    // o filtro some pra o login novo aparecer
    $("filtroUsuarios").value = "";

    mostrarToast("Login criado");

    await carregarPerfisAdmin();
}


async function trocarSenhaAdmin(perfil){

    const usuario = usuarioDoLogin(perfil.email);

    const senha = prompt(`Senha nova de ${usuario} (mínimo 8 caracteres):`, gerarSenhaLogin());

    if(senha === null) return;

    if(senha.length < 8) return mostrarToast("A senha precisa ter pelo menos 8 caracteres", true);

    const resultado = await chamarGerenciarLogins({ acao: "senha", id: perfil.id, senha });

    if(resultado.erro) return mostrarToast(resultado.erro, true);

    mostrarAcessoLogin({ titulo: `🔑 ${usuario}: senha trocada`, usuario, senha });

    mostrarToast("Senha trocada");
}


// ======================================
// O ACESSO PARA MANDAR (ENDEREÇO, USUÁRIO E SENHA)
// ======================================

function textoAcessoLogin(acesso){

    return [
        "Acesso ao sistema da W Rental",
        `Endereço: ${new URL("login.html", window.location.href).href}`,
        `Usuário: ${acesso.usuario}`,
        `Senha: ${acesso.senha}`
    ].join("\n");
}


function mostrarAcessoLogin(acesso){

    acessoNovoLogin = acesso;

    $("tituloAcessoLogin").innerText = acesso.titulo;

    $("textoAcessoLogin").innerText = textoAcessoLogin(acesso);

    $("acessoLogin").hidden = false;
}


function copiarAcessoLogin(){

    if(acessoNovoLogin) copiar(textoAcessoLogin(acessoNovoLogin), "Copiado: cole no WhatsApp da pessoa");
}


// fechar tira a senha da tela
function fecharAcessoLogin(){

    acessoNovoLogin = null;

    $("textoAcessoLogin").innerText = "";

    $("acessoLogin").hidden = true;
}
