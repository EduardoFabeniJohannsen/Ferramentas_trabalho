// ======================================
// LOGIN COM USUÁRIO SIMPLES
// ======================================
// O login de terceiro (motorista, transportadora) pode ser um usuário simples, sem e-mail (ex:
// joao.dionizio). O Supabase só aceita e-mail, então ele vira joao.dionizio@login.wrental.invalid:
// o .invalid é reservado (nunca existe na internet), então nenhum e-mail sai para esse endereço e
// ninguém consegue registrar o domínio. Quem tem e-mail continua entrando com ele. Usado no login
// (login.js) e no Admin (criar o login de terceiro e mostrar o usuário na tabela).


const DOMINIO_LOGIN_SIMPLES = "login.wrental.invalid";

// letras sem acento, números, ponto, hífen e sublinhado; de 3 a 40, começando e terminando
// com letra ou número
const REGRA_USUARIO_SIMPLES = /^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$/;


// o que a pessoa digitou no login -> o e-mail do Supabase ("Joao.Dionizio" ->
// "joao.dionizio@login.wrental.invalid"); com @, fica como está
function emailDoLogin(texto){

    const limpo = String(texto || "").trim().toLowerCase();

    if(!limpo || limpo.includes("@")) return limpo;

    return `${limpo}@${DOMINIO_LOGIN_SIMPLES}`;
}


function ehLoginSimples(email){

    return String(email || "").toLowerCase().endsWith(`@${DOMINIO_LOGIN_SIMPLES}`);
}


// o e-mail -> o que mostrar (o usuário simples sem o domínio; o e-mail de verdade, inteiro)
function usuarioDoLogin(email){

    const texto = String(email || "");

    return ehLoginSimples(texto) ? texto.slice(0, texto.lastIndexOf("@")) : texto;
}


function usuarioSimplesValido(usuario){

    return REGRA_USUARIO_SIMPLES.test(String(usuario || "")) && !/[._-]{2}/.test(usuario);
}


// "João da Silva", "Transportes Dionizio" -> "joao.dionizio": o 1º nome de cada parte, sem
// acento, e as palavras que não dizem nada (transportes, da, de...) de fora
function sugestaoUsuarioSimples(...partes){

    const VAZIAS = ["transportes", "transporte", "transportadora", "logistica", "ltda", "me", "da", "de", "do", "das", "dos", "e"];

    return partes
        .map(parte =>
            String(parte || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .replace(/[^a-z0-9 ]+/g, " ")
                .split(" ")
                .filter(palavra => palavra && !VAZIAS.includes(palavra))[0] || ""
        )
        .filter(Boolean)
        .join(".")
        .slice(0, 40);
}
