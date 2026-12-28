// ======================================
// TRANSPORTADORAS - FORMULÁRIOS
// ======================================
// Campos, abrir/fechar o modal (só leitura: campos travados e sem Salvar) e salvar
// (veículo e motorista ficam em transp-form-veiculo.js e transp-form-motorista.js; a máscara
// e a conferência do CPF, em cpf.js).

function criarCampoForm(rotulo, id, valor, extras, largo){

    const bloco =
        criar("div", "campo-form" + (largo ? " largo" : ""));

    bloco.id = "bloco-" + id;

    const label = criar("label", "", rotulo);

    label.htmlFor = id;

    const input = criar("input");

    input.id = id;

    input.type = "text";

    input.autocomplete = "off";

    input.value =
        (valor === null || valor === undefined)
            ? ""
            : valor;

    Object.assign(input, extras || {});

    bloco.appendChild(label);

    bloco.appendChild(input);

    return bloco;
}


// maiúsculo enquanto digita, sem pular o cursor
function maiusculoCampoTransp(evento){

    const campo = evento.target;

    const maiusculo = campo.value.toUpperCase();

    if(campo.value === maiusculo) return;

    const inicio = campo.selectionStart;

    const fim = campo.selectionEnd;

    campo.value = maiusculo;

    campo.setSelectionRange(inicio, fim);
}


// quem só vê: campos travados, sem Salvar e título sem "Editar"
function abrirModalTransp(titulo){

    if(transpSoLeitura){

        titulo = titulo.replace(/^Editar /, "Dados do ");

        $("corpoModalTransp")
            .querySelectorAll(".grade-transp input, .grade-transp select")
            .forEach(campo => { campo.disabled = true; });
    }

    $("btnSalvarTransp").style.display =
        transpSoLeitura ? "none" : "";

    $("tituloModalTransp").innerText = titulo;

    $("modalTransp").classList.add("aberto");

    const caixa = $("modalTransp").querySelector(".modal-transp");

    if(caixa) caixa.scrollTop = 0;
}


function fecharModalTransp(){

    $("modalTransp").classList.remove("aberto");

    modalTransp = { tipo: "", id: null };
}


function salvarModalTransp(){

    if(transpSoLeitura) return;

    if(modalTransp.tipo === "veiculo") return salvarVeiculoTransp();

    if(modalTransp.tipo === "motorista") return salvarMotoristaTransp();
}
