// ======================================
// ADMIN - TELA
// ======================================
// Os usuários e acessos, um cartão por login: à esquerda o usuário (o simples sem o domínio,
// login-usuario.js, com o 🔑 que troca a senha, admin-logins.js), o grupo (admin-grupos.js) e o
// Ativo; à direita os acessos, em botões de ligar e desligar que quebram a linha em vez de alargar a
// tela: as páginas internas, as filiais do estoque e as páginas de terceiro, cada uma com quem é o
// login ao lado (a Transportadora, admin-transportadora.js, e o Motorista, admin-motoristas.js). O
// cartão do terceiro só tem as páginas de terceiro (as outras não valem para ele).

// liga ou desliga um item de uma lista, sem repetir
function alternarItemLista(lista, item, ligado){

    const sem = lista.filter(existente => existente !== item);

    return ligado ? [...sem, item] : sem;
}


// um acesso de ligar e desligar: a caixinha e o nome num botão, aceso quando marcado. aoMudar(marcada)
// devolve true se salvou (se falhar, a caixinha volta pro que estava)
function criarChipAdmin(marcada, rotulo, aoMudar, titulo = rotulo){

    const chip = criar("label", "chip-admin");

    const caixa = document.createElement("input");

    caixa.type = "checkbox";

    caixa.checked = marcada;

    caixa.title = titulo;

    caixa.addEventListener(
        "change",
        async () => {

            caixa.disabled = true;

            const salvou = await aoMudar(caixa.checked);

            caixa.disabled = false;

            if(!salvou) caixa.checked = !caixa.checked;
        }
    );

    chip.append(caixa, criar("span", "", rotulo));

    return chip;
}


// quem é o login, ao lado da página de terceiro (ACESSOS_ADMIN.coluna)
const ESCOLHAS_COLUNA_ADMIN = {
    motorista: perfil => criarEscolhaMotoristaAdmin(perfil),
    transportadora: perfil => criarEscolhaTransportadoraAdmin(perfil)
};


// o usuário (o simples sem o domínio), com o 🔑 que troca a senha
function criarNomeUsuarioAdmin(perfil){

    const quem = criar("div", "col-usuario");

    const nome = criar("span", "nome-usuario-admin", usuarioDoLogin(perfil.email) || perfil.id);

    if(ehLoginSimples(perfil.email)) nome.title = "Usuário simples (entra sem e-mail)";

    quem.appendChild(nome);

    const senha = criar("button", "btn-senha-admin", "🔑");

    senha.type = "button";

    senha.title = "Trocar a senha";

    senha.setAttribute("aria-label", `Trocar a senha de ${usuarioDoLogin(perfil.email)}`);

    senha.addEventListener("click", () => trocarSenhaAdmin(perfil));

    quem.appendChild(senha);

    return quem;
}


// o botão de uma página (nome: o que aparece; o title é sempre o nome inteiro)
function criarChipAcessoAdmin(perfil, acesso, nome = acesso.rotulo){

    return criarChipAdmin(
        perfil.acessos.includes(acesso.chave),
        nome,
        async (marcada) => {

            const salvou =
                await salvarPerfilAdmin(perfil, { acessos: alternarItemLista(perfil.acessos, acesso.chave, marcada) });

            if(!salvou) return false;

            // confere o que o banco gravou de verdade (uma regra no Supabase pode descartar um
            // acesso que não conhece)
            if(perfil.acessos.includes(acesso.chave) !== marcada){

                console.error("[admin] O banco não gravou o acesso:", acesso.chave, perfil.acessos);

                mostrarToast(`O banco não aceitou "${acesso.rotulo}" (ver regras da tabela perfis no Supabase)`, true);

                return false;
            }

            return true;
        },
        acesso.rotulo
    );
}


function criarChipFilialAdmin(perfil, filial){

    return criarChipAdmin(
        perfil.filiais.includes(filial.chave),
        filial.rotulo,
        (marcada) => salvarPerfilAdmin(perfil, { filiais: alternarItemLista(perfil.filiais, filial.chave, marcada) }),
        `Estoque ${filial.rotulo}`
    );
}


// uma linha de acessos: o nome dela e os botões
function linhaAcessosAdmin(rotulo, itens){

    const linha = criar("div", "linha-acessos-admin");

    const botoes = criar("div", "chips-admin");

    botoes.append(...itens);

    linha.append(criar("span", "rotulo-acessos-admin", rotulo), botoes);

    return linha;
}


// as páginas de terceiro, cada uma com quem é o login ao lado ("Viagens" e a transportadora; o
// "(transportadora)" do nome fica só no title)
function chipsTerceiroAdmin(perfil){

    return ACESSOS_ADMIN
        .filter(acesso => RECURSOS_TERCEIRO.includes(acesso.chave))
        .map(acesso => {

            const par = criar("span", "par-terceiro-admin");

            par.appendChild(criarChipAcessoAdmin(perfil, acesso, acesso.rotulo.replace(/\s*\(.*\)$/, "")));

            if(acesso.coluna) par.appendChild(ESCOLHAS_COLUNA_ADMIN[acesso.coluna](perfil));

            return par;
        });
}


// os acessos do cartão: as páginas internas e as filiais (o terceiro não tem) e as de terceiro
function criarAcessosAdmin(perfil){

    const acessos = criar("div", "acessos-usuario-admin");

    if(ehTerceiroAdmin(perfil)){

        acessos.append(
            linhaAcessosAdmin("Terceiro", chipsTerceiroAdmin(perfil)),
            criar("p", "nota-terceiro-admin", "🔒 As páginas internas e as filiais do estoque não valem para terceiro.")
        );

        return acessos;
    }

    acessos.append(
        linhaAcessosAdmin("Páginas", ACESSOS_ADMIN.filter(acesso => !RECURSOS_TERCEIRO.includes(acesso.chave)).map(acesso => criarChipAcessoAdmin(perfil, acesso))),
        linhaAcessosAdmin("Estoque", FILIAIS_ADMIN.map(filial => criarChipFilialAdmin(perfil, filial))),
        linhaAcessosAdmin("Terceiro", chipsTerceiroAdmin(perfil))
    );

    return acessos;
}


function criarCartaoUsuarioAdmin(perfil){

    const cartao = criar("div", "cartao-usuario-admin");

    cartao.classList.toggle("inativo", !perfil.ativo);

    cartao.classList.toggle("terceiro", ehTerceiroAdmin(perfil));

    const quem = criar("div", "quem-usuario-admin");

    quem.append(
        criarNomeUsuarioAdmin(perfil),
        criarEscolhaGrupoAdmin(perfil),
        criarChipAdmin(
            perfil.ativo,
            "Ativo",
            async (marcada) => {

                const salvou = await salvarPerfilAdmin(perfil, { ativo: marcada });

                if(salvou) cartao.classList.toggle("inativo", !perfil.ativo);

                return salvou;
            },
            "Usuário ativo"
        )
    );

    cartao.append(quem, criarAcessosAdmin(perfil));

    return cartao;
}


function desenharPerfis(){

    const filtro =
        $("filtroUsuarios").value.trim().toLowerCase();

    const visiveis =
        perfisAdmin.filter(perfil =>
            perfilNoFiltroGrupo(perfil) &&
            (!filtro || String(perfil.email || "").toLowerCase().includes(filtro))
        );

    $("corpoAdmin").replaceChildren(...visiveis.map(criarCartaoUsuarioAdmin));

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
