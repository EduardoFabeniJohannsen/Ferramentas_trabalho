// ======================================
// ADMIN - GRUPOS (COLABORADOR E TERCEIRO)
// ======================================
// A coluna Grupo da tabela de usuários (perfis.grupo): 🏢 Colaborador W Rental ou 🤝 Terceiro
// (transportadora e motorista). O terceiro só tem as páginas de terceiro (Minhas entregas e Viagens,
// RECURSOS_TERCEIRO no auth-guard.js): as caixinhas das outras páginas e das filiais ficam travadas,
// e o banco recusa o resto mesmo marcado (tem_acesso). Passar para terceiro pergunta antes e tira as
// outras páginas e as filiais. O filtro do alto mostra todos, só os colaboradores ou só os
// terceiros. Sem a coluna no banco (o SQL dos terceiros não rodou), o grupo fica desligado com o
// aviso. Carregar depois de admin-dados.js e antes de admin-tela.js.


function grupoDoPerfil(perfil){

    return perfil?.grupo === "terceiro" ? "terceiro" : "colaborador";
}


function ehTerceiroAdmin(perfil){

    return grupoDoPerfil(perfil) === "terceiro";
}


// a caixinha da página não vale para o terceiro (só as páginas de terceiro)
function acessoTravadoAdmin(perfil, chave){

    return ehTerceiroAdmin(perfil) && !RECURSOS_TERCEIRO.includes(chave);
}


// o filtro do alto: "" (todos), "colaborador" ou "terceiro"
function perfilNoFiltroGrupo(perfil){

    const filtro = $("filtroGrupoUsuarios")?.value || "";

    return !filtro || grupoDoPerfil(perfil) === filtro;
}


function criarCelulaGrupoAdmin(perfil){

    const td = criar("td", "col-grupo");

    const select = document.createElement("select");

    select.className = "select-grupo-admin";

    GRUPOS_ADMIN.forEach(grupo => {

        const opcao = criar("option", "", grupo.rotulo);

        opcao.value = grupo.chave;

        select.appendChild(opcao);
    });

    select.value = grupoDoPerfil(perfil);

    if(semColunaGrupoAdmin){

        select.disabled = true;

        select.title = "Falta rodar no Supabase o SQL dos terceiros (terceiros.sql)";

    }else{

        select.title = "Colaborador da W Rental, ou terceiro (transportadora, motorista: só as páginas de terceiro)";

        select.addEventListener("change", () => mudarGrupoAdmin(perfil, select));
    }

    td.appendChild(select);

    return td;
}


// as páginas internas que o login perde ao virar terceiro ("Agenda, Estoque")
function paginasInternasAdmin(perfil){

    return ACESSOS_ADMIN
        .filter(acesso => perfil.acessos.includes(acesso.chave) && !RECURSOS_TERCEIRO.includes(acesso.chave))
        .map(acesso => acesso.rotulo);
}


async function mudarGrupoAdmin(perfil, select){

    const grupo = select.value;

    const anterior = grupoDoPerfil(perfil);

    let dados = { grupo };

    if(grupo === "terceiro"){

        const internas = paginasInternasAdmin(perfil);

        const perde = [
            internas.length ? `as páginas ${internas.join(", ")}` : "",
            perfil.filiais.length ? "as filiais do estoque" : ""
        ].filter(Boolean).join(" e ");

        if(perde && !confirm(`${usuarioDoLogin(perfil.email)} vira terceiro e perde ${perde}. Continuar?`)){

            select.value = anterior;

            return;
        }

        dados = {
            grupo,
            acessos: perfil.acessos.filter(chave => RECURSOS_TERCEIRO.includes(chave)),
            filiais: []
        };
    }

    select.disabled = true;

    const salvou = await salvarPerfilAdmin(perfil, dados);

    select.disabled = false;

    if(!salvou){

        select.value = anterior;

        return;
    }

    // as caixinhas travam ou destravam
    desenharPerfis();
}
