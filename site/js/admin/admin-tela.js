// ======================================
// ADMIN - TELA
// ======================================
// Tabela de usuários com o grupo (admin-grupos.js), uma caixinha por acesso e por filial, e logo
// depois de cada página de terceiro a coluna de quem é o login: Transportadora
// (admin-transportadora.js) e Motorista (admin-motoristas.js). O usuário simples aparece sem o
// domínio (login-usuario.js), com o 🔑 que troca a senha (admin-logins.js). No terceiro, as
// caixinhas das páginas internas e das filiais ficam travadas.

// liga ou desliga um item de uma lista, sem repetir
function alternarItemLista(lista, item, ligado){

    const sem = lista.filter(existente => existente !== item);

    return ligado ? [...sem, item] : sem;
}


// célula com uma caixinha; aoMudar(marcada) devolve true se salvou
// (se falhar, a caixinha volta pro que estava). travada: não vale para o
// grupo do login (terceiro), fica desmarcada e desligada
function criarCaixaAdmin(marcada, rotulo, aoMudar, classe, travada = false){

    const td = document.createElement("td");

    if(classe) td.className = classe;

    const caixa = document.createElement("input");

    caixa.type = "checkbox";

    caixa.checked = marcada && !travada;

    caixa.title = rotulo;

    if(travada){

        caixa.disabled = true;

        caixa.title = `${rotulo}: não vale para terceiro (só as páginas de terceiro)`;

        td.classList.add("travada");

        td.appendChild(caixa);

        return td;
    }

    caixa.addEventListener(
        "change",
        async () => {

            caixa.disabled = true;

            const salvou = await aoMudar(caixa.checked);

            caixa.disabled = false;

            if(!salvou) caixa.checked = !caixa.checked;
        }
    );

    td.appendChild(caixa);

    return td;
}


// a coluna de quem é o login, ao lado da página de terceiro (ACESSOS_ADMIN.coluna)
const TITULOS_COLUNA_ADMIN = { motorista: "Motorista", transportadora: "Transportadora" };

const CELULAS_COLUNA_ADMIN = {
    motorista: perfil => criarCelulaMotoristaAdmin(perfil),
    transportadora: perfil => criarCelulaTransportadoraAdmin(perfil)
};


// o usuário (o simples sem o domínio), com o 🔑 que troca a senha
function criarCelulaUsuarioAdmin(perfil){

    const td = criar("td", "col-usuario");

    const nome = criar("span", "nome-usuario-admin", usuarioDoLogin(perfil.email) || perfil.id);

    if(ehLoginSimples(perfil.email)) nome.title = "Usuário simples (entra sem e-mail)";

    td.appendChild(nome);

    const senha = criar("button", "btn-senha-admin", "🔑");

    senha.type = "button";

    senha.title = "Trocar a senha";

    senha.setAttribute("aria-label", `Trocar a senha de ${usuarioDoLogin(perfil.email)}`);

    senha.addEventListener("click", () => trocarSenhaAdmin(perfil));

    td.appendChild(senha);

    return td;
}


function desenharCabecalhoAdmin(){

    const cabecalho = $("cabecalhoAdmin");

    cabecalho.innerHTML = "";

    const linha = document.createElement("tr");

    const titulos = [
        { texto: "Usuário", classe: "col-usuario" },
        { texto: "Grupo", classe: "" },
        { texto: "Ativo", classe: "" },
        // depois de cada página de terceiro, a coluna de quem é o login
        ...ACESSOS_ADMIN.flatMap(acesso => [
            { texto: acesso.rotulo, classe: "" },
            ...(acesso.coluna ? [{ texto: TITULOS_COLUNA_ADMIN[acesso.coluna], classe: "" }] : [])
        ]),
        ...FILIAIS_ADMIN.map((filial, indice) => ({
            texto: `Estoque ${filial.rotulo}`,
            classe: indice === 0 ? "inicio-grupo" : ""
        }))
    ];

    titulos.forEach(titulo => {

        const th = document.createElement("th");

        th.innerText = titulo.texto;

        if(titulo.classe) th.className = titulo.classe;

        linha.appendChild(th);
    });

    cabecalho.appendChild(linha);
}


function desenharPerfis(){

    desenharCabecalhoAdmin();

    const corpo = $("corpoAdmin");

    corpo.innerHTML = "";

    const filtro =
        $("filtroUsuarios").value.trim().toLowerCase();

    const visiveis =
        perfisAdmin.filter(perfil =>
            perfilNoFiltroGrupo(perfil) &&
            (!filtro || String(perfil.email || "").toLowerCase().includes(filtro))
        );

    visiveis.forEach(perfil => {

        const tr = document.createElement("tr");

        tr.classList.toggle("inativo", !perfil.ativo);

        tr.classList.toggle("terceiro", ehTerceiroAdmin(perfil));

        tr.appendChild(criarCelulaUsuarioAdmin(perfil));

        tr.appendChild(criarCelulaGrupoAdmin(perfil));

        tr.appendChild(
            criarCaixaAdmin(
                perfil.ativo,
                "Usuário ativo",
                async (marcada) => {

                    const salvou =
                        await salvarPerfilAdmin(perfil, { ativo: marcada });

                    if(salvou) tr.classList.toggle("inativo", !perfil.ativo);

                    return salvou;
                }
            )
        );

        ACESSOS_ADMIN.forEach(acesso => {

            tr.appendChild(
                criarCaixaAdmin(
                    perfil.acessos.includes(acesso.chave),
                    acesso.rotulo,
                    async (marcada) => {

                        const salvou =
                            await salvarPerfilAdmin(
                                perfil,
                                {
                                    acessos: alternarItemLista(
                                        perfil.acessos,
                                        acesso.chave,
                                        marcada
                                    )
                                }
                            );

                        if(!salvou) return false;

                        // confere o que o banco gravou de verdade (uma regra
                        // no Supabase pode descartar um acesso que não conhece)
                        if(perfil.acessos.includes(acesso.chave) !== marcada){

                            console.error(
                                "[admin] O banco não gravou o acesso:",
                                acesso.chave,
                                perfil.acessos
                            );

                            mostrarToast(
                                `O banco não aceitou "${acesso.rotulo}" (ver regras da tabela perfis no Supabase)`,
                                true
                            );

                            return false;
                        }

                        return true;
                    },
                    "",
                    acessoTravadoAdmin(perfil, acesso.chave)
                )
            );

            if(acesso.coluna) tr.appendChild(CELULAS_COLUNA_ADMIN[acesso.coluna](perfil));
        });

        FILIAIS_ADMIN.forEach((filial, indice) => {

            tr.appendChild(
                criarCaixaAdmin(
                    perfil.filiais.includes(filial.chave),
                    `Estoque ${filial.rotulo}`,
                    (marcada) =>
                        salvarPerfilAdmin(
                            perfil,
                            {
                                filiais: alternarItemLista(
                                    perfil.filiais,
                                    filial.chave,
                                    marcada
                                )
                            }
                        ),
                    indice === 0 ? "inicio-grupo" : "",
                    ehTerceiroAdmin(perfil)
                )
            );
        });

        corpo.appendChild(tr);
    });

    $("contagemUsuarios").innerText =
        `${visiveis.length} usuário(s)`;
}


// ======================================
// NOVO USUÁRIO
// ======================================

// o Tipo do novo usuário: colaborador aqui; transportadora e motorista em
// admin-logins.js (o login de terceiro já pronto, num passo)
async function criarUsuario(){

    if(tipoNovoLogin() !== "colaborador") return criarLoginTerceiro();

    const campoEmail = $("novoEmail");

    const campoSenha = $("novaSenha");

    const botao = $("btnCriarUsuario");

    const email = campoEmail.value.trim().toLowerCase();

    const senha = campoSenha.value;

    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){

        return mostrarToast("Informe um e-mail válido", true);
    }

    if(senha.length < 8){

        return mostrarToast("A senha precisa ter pelo menos 8 caracteres", true);
    }

    botao.disabled = true;

    const resultado = await criarUsuarioAdmin(email, senha);

    botao.disabled = false;

    if(resultado.erro){

        return mostrarToast(resultado.erro, true);
    }

    campoEmail.value = "";

    campoSenha.value = "";

    // o filtro some pra o usuário novo aparecer
    $("filtroUsuarios").value = "";

    mostrarToast("Usuário criado (só Propostas liberada)");

    await carregarPerfisAdmin();
}
