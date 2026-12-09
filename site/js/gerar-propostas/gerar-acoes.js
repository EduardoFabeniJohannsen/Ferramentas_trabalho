// ======================================
// GERAR NO ZOHO - AÇÕES DO CARTÃO
// ======================================
// Os botões de cada proposta. Na fila: o ✋ Estou gerando (ou Soltar, ou Assumir de quem está gerando,
// perguntando antes), o 🗑️ Excluir (pergunta antes), o 📄 Abrir na tela de propostas, o campo do Nº
// do Zoho (Enter = ✅) e o ✅ Gerada (pergunta antes se outra pessoa está gerando). Nas geradas: 🗑️,
// 📄 Abrir, ✏️ Nº do Zoho e ↩️ Voltar para gerar. O Nº digitado e ainda não gravado continua no
// campo quando a lista recarrega.

// id -> o Nº do Zoho digitado e ainda não gravado (a lista recarrega a cada mudança na fila)
const numerosDigitadosGerar = {};


// a lista recarrega depois de cada ação: o botão se desliga até lá.
// acao() devolvendo false = desistiu (não desliga)
function botaoGerar(texto, classe, titulo, acao){

    const botao = criar("button", classe, texto);

    botao.type = "button";

    if(titulo) botao.title = titulo;

    botao.addEventListener("click", () => {

        if(acao() === false) return;

        botao.disabled = true;
    });

    return botao;
}


// o e-mail de quem está gerando é o do login (o banco preenche)
function gerandoPorMim(proposta){

    return !!loginFila.email &&
        String(proposta.gerando_por || "").toLowerCase() === loginFila.email.toLowerCase();
}


const quemGerando = (proposta) => proposta.gerando_por || "Alguém";


// na fila: ✋ Estou gerando, ou quem está gerando e há quanto tempo
function linhaGerandoGerar(proposta){

    const linha = criar("div", "gerando-gerar");

    if(!proposta.gerando_em){

        linha.appendChild(
            botaoGerar("✋ Estou gerando", "btn-gerando", "Avisa os outros que você está gerando esta", () => {

                marcarGerando(proposta.id, true);
            })
        );

        return linha;
    }

    const minha = gerandoPorMim(proposta);

    linha.classList.add(minha ? "gerando-eu" : "gerando-outro");

    linha.appendChild(
        elementoTempo(
            "span",
            "quem-gerando",
            proposta.gerando_em,
            minha ? "✋ Você está gerando · " : `✋ ${quemGerando(proposta)} está gerando · `
        )
    );

    linha.appendChild(
        minha
            ? botaoGerar("Soltar", "btn-soltar-gerar", "Deixa para outra pessoa gerar", () => {

                marcarGerando(proposta.id, false);
            })
            : botaoGerar("Assumir", "btn-soltar-gerar", "Passa a proposta para você", () => {

                if(!confirm(`${quemGerando(proposta)} está gerando a proposta de ${proposta.cliente}. Assumir no lugar?`)) return false;

                marcarGerando(proposta.id, true);
            })
    );

    return linha;
}


// o Nº da proposta no Zoho, opcional, antes do ✅ Gerada
function campoNumeroZoho(proposta){

    const campo = criar("input", "numero-zoho-gerar");

    campo.type = "text";

    campo.autocomplete = "off";

    campo.placeholder = "Nº no Zoho";

    campo.title = "Nº da proposta no Zoho (opcional): fica nas Geradas e quem mandou vê";

    campo.value = numerosDigitadosGerar[proposta.id] || "";

    campo.addEventListener("input", () => { numerosDigitadosGerar[proposta.id] = campo.value; });

    return campo;
}


function concluirGerada(proposta, campo){

    if(
        proposta.gerando_em &&
        !gerandoPorMim(proposta) &&
        !confirm(`${quemGerando(proposta)} está gerando a proposta de ${proposta.cliente}. Marcar como gerada mesmo assim?`)
    ){
        return false;
    }

    marcarPropostaGerada(proposta.id, true, campo.value.trim());
}


// ✏️ nas geradas: põe, troca ou apaga (vazio) o Nº do Zoho
function editarNumeroZoho(proposta){

    const atual = proposta.numero_zoho || "";

    const numero = window.prompt(`Nº da proposta de ${proposta.cliente} no Zoho (vazio apaga):`, atual);

    if(numero === null || numero.trim() === atual) return false;

    salvarNumeroZoho(proposta.id, numero.trim());
}


// 🗑️ e 📄 à esquerda (o 🗑️ longe do ✅); o Nº e o ✅ (ou ✏️ e ↩️) à direita
function acoesCartaoGerar(proposta){

    const esquerda = criar("div", "acoes-lado-gerar");

    esquerda.append(
        botaoGerar("🗑️ Excluir", "btn-excluir-gerar", "Apaga de vez", () => {

            if(!confirm(`Excluir a proposta de ${proposta.cliente}? Não dá para desfazer.`)) return false;

            excluirPropostaGerar(proposta.id);
        }),
        botaoGerar("📄 Abrir", "btn-abrir-gerar", "Abre na tela de propostas, para conferir ou corrigir", () =>
            abrirPropostaNaTela(proposta)
        )
    );

    const direita = criar("div", "acoes-lado-gerar");

    if(proposta.gerada_em){

        direita.append(
            botaoGerar(
                proposta.numero_zoho ? "✏️ Nº do Zoho" : "✏️ Pôr o Nº do Zoho",
                "btn-numero-gerar",
                "O Nº da proposta no Zoho",
                () => editarNumeroZoho(proposta)
            ),
            botaoGerar("↩️ Voltar para gerar", "btn-voltar-gerar", "", () => {

                marcarPropostaGerada(proposta.id, false);
            })
        );

    }else{

        const campo = campoNumeroZoho(proposta);

        const gerada = botaoGerar("✅ Gerada", "btn-gerada", "Já gerei no Zoho", () => concluirGerada(proposta, campo));

        campo.addEventListener("keydown", (evento) => {

            if(evento.key === "Enter" && !gerada.disabled) gerada.click();
        });

        direita.append(campo, gerada);
    }

    const acoes = criar("div", "acoes-gerar");

    acoes.append(esquerda, direita);

    return acoes;
}
