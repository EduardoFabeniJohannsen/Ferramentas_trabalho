// ======================================
// MINHAS ENTREGAS - CONCLUIR E FRETE FRUSTRADO
// ======================================
// O fim do serviço pelo motorista, nos dele sem concluir nem cancelar: o ✅ Concluir serviço, o
// último passo do Passo a passo, em qualquer dia (entregar antes do dia pode), depois das fotos de
// cada momento da máquina e, nos tipos com canhoto, do canhoto assinado (faltando algo, diz o quê), e
// o 🚫 Frete frustrado, no ⋯ do serviço aberto (motorista-servico.js), do dia do serviço em diante
// (ir antes e não achar o cliente não é frete frustrado: ele volta no dia), quando não deu para
// fazer: a 📷 foto no local (com o carimbo do dia, da hora e do local) e o motivo escrito; o
// escritório vê na agenda e remarca. Registrado, o cartão mostra o motivo e o ↩️ Desfazer. Pergunta
// antes e passa pelas funções concluir_servico_motorista e registrar_frete_frustrado do banco, que
// conferem de novo (passar-servico.js); depois volta para a lista e recarrega.
//
// Antes do SQL (a entrega vem sem a chave frustrado_motivo), nada disso aparece. O motivo digitado
// fica guardado enquanto a lista recarrega (a foto sobe e redesenha o cartão). A foto tirada sem
// internet (salva no celular, motorista-fotos-salvas.js) conta para o passo, mas o concluir e o frete
// frustrado esperam ela subir.


const FUNCAO_CONCLUIR_MOTORISTA = "concluir_servico_motorista";

const FUNCAO_FRUSTRADO_MOTORISTA = "registrar_frete_frustrado";

// o "momento" da foto do frete frustrado: sem marca no nome do arquivo, o título no carimbo
const MOMENTO_FRUSTRADO = { marca: "", rotulo: "Frete frustrado no local" };

// id -> o motivo digitado, com o 🚫 Frete frustrado aberto
const frustradosAbertos = new Map();

// os que tocaram no ✅ Concluir faltando algo: a linha do que falta fica
const faltaMostrada = new Set();


// o SQL do concluir e do frete frustrado rodou (a entrega vem com a chave)
function sqlConcluirMotorista(entrega){

    return !!entrega && "frustrado_motivo" in entrega;
}


function motivoFrustrado(entrega){

    return String(entrega?.frustrado_motivo || "").trim();
}


// sem concluir nem cancelar e sem frete frustrado registrado, de qualquer dia (entregar antes do dia
// pode): o ✅ Concluir
function podeFecharServico(entrega){

    const status = statusMotorista(entrega);

    return sqlConcluirMotorista(entrega) && status !== STATUS_CONCLUIDO && status !== "Cancelado" && !motivoFrustrado(entrega);
}


// o 🚫 Frete frustrado: do dia do serviço em diante (o registrar_frete_frustrado do banco confere)
function podeFrustrarServico(entrega, hoje){

    return podeFecharServico(entrega) && diaDaEntregaMotorista(entrega) <= hoje;
}


function fotosDaEntregaMotorista(entrega){

    return fotosMotorista.get(Number(entrega.id)) || [];
}


// o que ainda falta para concluir: ["📷 Descarregando no cliente", "📝 o canhoto assinado"]; com
// foto salva no celular, que ela suba (o passo dela não entra)
function faltaParaConcluir(entrega){

    const fotos = fotosDaEntregaMotorista(entrega);

    const salvas = fotosSalvasDaEntrega(entrega.id);

    const temFoto = (tipo, marca) => fotos.some(foto => foto.tipo === tipo && (marca === undefined || marcaDaFoto(foto) === marca)) ||
        salvas.some(salva => salva.tipo === tipo && (marca === undefined || salva.marca === marca));

    const falta = momentosDoAgendamento(entrega)
        .filter(momento => !temFoto("maquina", momento.marca))
        .map(momento => `📷 ${momento.rotulo}`);

    if(podeAssinarNaTela(entrega) && !temFoto("canhoto")) falta.push("📝 o canhoto assinado");

    if(salvas.length) falta.push("⏳ as fotos salvas no celular subirem (precisa de conexão)");

    return falta;
}


function botaoFecharServico(texto, classe, aoTocar){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    botao.addEventListener("click", aoTocar);

    return botao;
}


// o passo do ✅ Concluir e a linha do que falta (o formulário do frete frustrado fica, para não perder
// o que foi digitado)
function preencherFecharServico(bloco, entrega){

    const id = Number(entrega.id);

    const falta = faltaParaConcluir(entrega);

    const cabeca = criar("div", "cabeca-passo");

    cabeca.append(criar("span", "numero-passo"), criar("span", "nome-passo", "Concluir o serviço"));

    const botoes = criar("div", "botoes-fechar-servico");

    botoes.appendChild(botaoFecharServico("✅ Concluir serviço", `btn-concluir-motorista${falta.length ? " falta" : ""}`, () => concluirServicoMotorista(entrega)));

    const partes = [cabeca, botoes];

    if(faltaMostrada.has(id) && falta.length) partes.push(criar("p", "falta-concluir", `Para concluir, falta: ${falta.join(" · ")}`));

    bloco.querySelector(".topo-fechar-servico").replaceChildren(...partes);

    const estado = bloco.querySelector(".estado-foto-frustrado");

    if(estado) estado.innerText = textoFotoFrustrado(entrega);
}


// no cartão do motorista-tela.js; null = não vale para este serviço
function blocoFecharServico(entrega){

    if(!podeFecharServico(entrega)) return null;

    const bloco = criar("div", "fechar-servico");

    bloco.dataset.agendamento = entrega.id;

    bloco.appendChild(criar("div", "topo-fechar-servico passo-servico passo-concluir"));

    preencherFecharServico(bloco, entrega);

    if(frustradosAbertos.has(Number(entrega.id))) bloco.appendChild(formFrustradoMotorista(entrega));

    return bloco;
}


// a foto subiu ou foi apagada (motorista-fotos.js): o que falta e a foto do frete frustrado mudam
function redesenharFecharServico(id){

    const entrega = entregaDoMotorista(id);

    if(!entrega) return;

    document.querySelectorAll(".fechar-servico").forEach(bloco => {

        if(Number(bloco.dataset.agendamento) === id) preencherFecharServico(bloco, entrega);
    });
}


async function concluirServicoMotorista(entrega){

    const id = Number(entrega.id);

    if(faltaParaConcluir(entrega).length){

        faltaMostrada.add(id);

        redesenharFecharServico(id);

        return;
    }

    if(!confirm("Concluir este serviço?")) return;

    if(!(await chamarFuncaoServico(FUNCAO_CONCLUIR_MOTORISTA, { p_agendamento_id: id }, "concluir o serviço"))) return;

    faltaMostrada.delete(id);

    mostrarToast("✅ Serviço concluído");

    if(servicoAbertoMotorista === id) fecharServicoMotorista();

    await carregarEntregasMotorista();
}


// ======================================
// 🚫 FRETE FRUSTRADO
// ======================================

function textoFotoFrustrado(entrega){

    if(fotosDaEntregaMotorista(entrega).some(foto => foto.tipo === "frustrado")) return "✅ Foto no local enviada";

    if(fotoFrustradoSalva(entrega)) return "📴 Foto no local salva, esperando conexão para enviar";

    return enviosFotosMotorista.has(Number(entrega.id)) ? "⏳ A foto está subindo..." : "Ainda sem a foto no local";
}


// a foto no local tirada sem internet, salva no celular (motorista-fotos-salvas.js)
function fotoFrustradoSalva(entrega){

    return fotosSalvasDaEntrega(entrega.id).some(salva => salva.tipo === "frustrado");
}


function formFrustradoMotorista(entrega){

    const id = Number(entrega.id);

    const form = criar("div", "form-frustrado");

    form.appendChild(criar("p", "titulo-frustrado", "🚫 Frete frustrado: não deu para fazer o serviço"));

    form.appendChild(criar("p", "passo-frustrado", "1. Tire a foto no local"));

    form.appendChild(botaoEnviarFotoMotorista(id, "frustrado", "📷 Foto no local", MOMENTO_FRUSTRADO));

    form.appendChild(criar("p", "estado-foto-frustrado", textoFotoFrustrado(entrega)));

    form.appendChild(criar("p", "passo-frustrado", "2. Escreva o motivo"));

    const motivo = criar("textarea", "motivo-frustrado");

    motivo.rows = 3;

    motivo.placeholder = "Ex.: cliente fechado, obra sem acesso para o caminhão";

    motivo.setAttribute("aria-label", "Motivo do frete frustrado");

    motivo.value = frustradosAbertos.get(id) || "";

    motivo.addEventListener("input", () => frustradosAbertos.set(id, motivo.value));

    form.appendChild(motivo);

    const botoes = criar("div", "botoes-frustrado");

    botoes.append(
        botaoFecharServico("🚫 Registrar frete frustrado", "btn-enviar-frustrado", () => enviarFreteFrustrado(entrega)),
        botaoFecharServico("Cancelar", "btn-cancelar-frustrado", () => fecharFrustradoMotorista(id))
    );

    form.appendChild(botoes);

    return form;
}


function alternarFrustradoMotorista(entrega){

    const id = Number(entrega.id);

    if(frustradosAbertos.has(id)){

        fecharFrustradoMotorista(id);

        return;
    }

    frustradosAbertos.set(id, "");

    document.querySelectorAll(".fechar-servico").forEach(bloco => {

        if(Number(bloco.dataset.agendamento) === id) bloco.appendChild(formFrustradoMotorista(entrega));
    });
}


function fecharFrustradoMotorista(id){

    frustradosAbertos.delete(id);

    document.querySelectorAll(`.fechar-servico[data-agendamento="${id}"] .form-frustrado`).forEach(form => form.remove());
}


async function enviarFreteFrustrado(entrega){

    const id = Number(entrega.id);

    const motivo = String(frustradosAbertos.get(id) || "").trim();

    if(!fotosDaEntregaMotorista(entrega).some(foto => foto.tipo === "frustrado")){

        mostrarToast(
            enviosFotosMotorista.has(id) ? "Espere a foto terminar de subir"
                : fotoFrustradoSalva(entrega) ? "A foto no local está salva no celular: espere ela subir (precisa de conexão)"
                    : "Falta a foto no local",
            true);

        return;
    }

    if(!motivo){

        mostrarToast("Escreva o motivo", true);

        return;
    }

    if(!confirm("Registrar frete frustrado? O escritório da W Rental vai ver a foto e o motivo.")) return;

    if(!(await chamarFuncaoServico(FUNCAO_FRUSTRADO_MOTORISTA, { p_agendamento_id: id, p_motivo: motivo }, "registrar o frete frustrado"))) return;

    frustradosAbertos.delete(id);

    mostrarToast("🚫 Frete frustrado registrado");

    if(servicoAbertoMotorista === id) fecharServicoMotorista();

    await carregarEntregasMotorista();
}


// já registrado: o motivo no cartão e o ↩️ Desfazer (enquanto a agenda não mudou o serviço)
function avisoFrustradoMotorista(entrega){

    const motivo = motivoFrustrado(entrega);

    if(!motivo) return null;

    // "28/12/2026 14:32" (helpers.js)
    const quando = entrega.frustrado_em ? dataHoraBR(entrega.frustrado_em) : "";

    const aviso = criar("div", "aviso-frustrado-motorista");

    aviso.appendChild(criar("p", "titulo-frustrado", `🚫 Frete frustrado registrado${quando ? ` (${quando})` : ""}`));

    aviso.appendChild(criar("p", "motivo-registrado", motivo));

    const status = statusMotorista(entrega);

    if(status !== STATUS_CONCLUIDO && status !== "Cancelado" && entrega.tipo !== TIPO_FRETE_FRUSTRADO){

        aviso.appendChild(botaoFecharServico("↩️ Desfazer", "btn-desfazer-frustrado", () => desfazerFreteFrustrado(entrega)));
    }

    return aviso;
}


async function desfazerFreteFrustrado(entrega){

    if(!confirm("Desfazer o frete frustrado? A foto no local fica (apague no 🗑️ se precisar).")) return;

    if(!(await chamarFuncaoServico(FUNCAO_FRUSTRADO_MOTORISTA, { p_agendamento_id: Number(entrega.id), p_motivo: null }, "desfazer o frete frustrado"))) return;

    mostrarToast("Frete frustrado desfeito");

    await carregarEntregasMotorista();
}
