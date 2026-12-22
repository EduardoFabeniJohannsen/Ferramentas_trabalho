// ======================================
// CADASTRO DOS CLIENTES (AGENDA E ADMIN)
// ======================================
// O cadastro de cada cliente (tabela clientes_cadastro, editada só pelo admin no 📇 Cadastro dos
// clientes): os locais (nome, endereço, link e contato), os e-mails do faturamento e a forma e os
// prazos de pagamento. Junta o cadastro com o histórico (os agendamentos anteriores do cliente): os
// locais do cadastro vêm primeiro, na ordem dele, e depois os do histórico que não estão nele nem
// foram tirados pelo admin; e-mails e pagamento vazios no cadastro = os do histórico. Usado pelo
// formulário da agenda (agenda-clientes*.js) e pelo Admin (admin-cadastro*.js).
//
// O cliente do cadastro é achado pela chaveEmpresa do nome (com ou sem LTDA, acento...),
// a mesma da agenda. Sem a tabela no banco (o SQL não fica neste repositório),
// lerCadastroClientes devolve { linhas: [], erro: "falta" } e tudo segue com o
// histórico. Carregar depois de agendamento-comum.js.

const TABELA_CADASTRO_CLIENTES = "clientes_cadastro";

const COLUNAS_CADASTRO_CLIENTES =
    "chave, nome, locais, ocultos, emails, forma_pagamento, prazos_pagamento, atualizado_em, atualizado_por";


// a tabela ainda não existe no banco (o SQL não rodou)
function faltaTabelaCadastro(erro){

    const mensagem = String(erro?.message || "");

    return ["PGRST205", "42P01"].includes(erro?.code) ||
        (mensagem.includes(TABELA_CADASTRO_CLIENTES) && /exist|find|schema cache/i.test(mensagem));
}


// o mesmo endereço escrito com ou sem acento, maiúscula ou espaço sobrando
function chaveEnderecoCliente(endereco){

    return semAcento(endereco || "").toUpperCase().replace(/\s+/g, " ").trim();
}


// "28/35, 42" -> [28, 35, 42]
function prazosDoTexto(texto){

    return String(texto || "")
        .split(/[^\d]+/)
        .map(Number)
        .filter(numero => numero > 0);
}


// os lados do cliente no agendamento (o lado da W Rental não conta), cada um
// com o contato que foi usado nele. Transferência entre obras: os dois (a
// entrega antes: é onde a máquina foi parar). Troca de contrato: só a entrega
// (a coleta é no cliente de antes). item com os nomes da agenda (origemNome...)
function locaisDoItem(item){

    const origem = { nome: item.origemNome, endereco: item.origemEndereco, link: item.linkOrigem };

    const destino = { nome: item.destinoNome, endereco: item.destinoEndereco, link: item.linkDestino };

    const lados =
        ladoDoPatio(item.tipo) === "destino"
            ? [{ ...origem, contato: item.contato }]
            : (ladoDoPatio(item.tipo) === "origem" || item.tipo === TIPO_TROCA_CONTRATO)
                ? [{ ...destino, contato: item.contato }]
                : item.tipo === TIPO_TRANSFERENCIA_OBRAS
                    ? [{ ...destino, contato: item.contato }, { ...origem, contato: item.contatoOrigem }]
                    : [];

    return lados.filter(lado => String(lado.endereco || "").trim() && !ehLocalWR(lado.nome));
}


// os locais do cliente: os do cadastro (na ordem dele) e depois os do histórico, um por endereço,
// o mais recente primeiro (com o nome, link e contato da última vez), sem os que já estão no
// cadastro e sem os que o admin tirou (ocultos). itens = os agendamentos do cliente, o mais
// recente primeiro. Cada local: { nome, endereco, link, contato, doCadastro, usadoEm }
function locaisComCadastro(itens, cadastro){

    const locais = new Map();

    const ocultos = new Set((cadastro?.ocultos || []).map(chaveEnderecoCliente));

    (cadastro?.locais || []).forEach(local => {

        const chave = chaveEnderecoCliente(local.endereco);

        if(chave && !locais.has(chave)) locais.set(chave, { ...local, doCadastro: true, usadoEm: "" });
    });

    itens.forEach(item => {

        locaisDoItem(item).forEach(local => {

            const chave = chaveEnderecoCliente(local.endereco);

            if(!locais.has(chave) && !ocultos.has(chave)){

                locais.set(chave, { ...local, doCadastro: false, usadoEm: item.data || "" });
            }
        });
    });

    return [...locais.values()];
}


// os e-mails do faturamento: os do cadastro; vazio, os do último agendamento que tem
function emailsComCadastro(itens, cadastro){

    const doCadastro = String(cadastro?.emails || "").trim();

    return doCadastro
        ? { emails: doCadastro, doCadastro: true }
        : { emails: itens.map(item => item.emails).find(Boolean) || "", doCadastro: false };
}


// { forma, prazos, doCadastro }: a do cadastro; sem ela, a da última entrega (null: nenhuma)
function pagamentoComCadastro(itens, cadastro){

    const prazosCadastro = Array.isArray(cadastro?.prazos_pagamento) ? cadastro.prazos_pagamento : [];

    if(cadastro?.forma_pagamento || prazosCadastro.length){

        return { forma: cadastro.forma_pagamento || "", prazos: prazosCadastro.map(String), doCadastro: true };
    }

    const ultima = itens.find(item => TIPOS_CONTRATO_NOVO.includes(item.tipo) && item.formaPagamento);

    return ultima
        ? { forma: ultima.formaPagamento, prazos: (ultima.prazosPagamento || []).map(String), doCadastro: false }
        : null;
}


// { linhas, erro: "" | "falta" (sem a tabela) | "falhou", detalhe }. consultar recebe a consulta
// (a agenda põe o tempo limite)
async function lerCadastroClientes(consultar = (consulta) => consulta){

    try{

        const { data, error } =
            await consultar(supabaseClient.from(TABELA_CADASTRO_CLIENTES).select(COLUNAS_CADASTRO_CLIENTES));

        if(error) throw error;

        return { linhas: data || [], erro: "" };

    }catch(erro){

        if(faltaTabelaCadastro(erro)) return { linhas: [], erro: "falta" };

        console.warn("[clientes] Falha ao ler o cadastro dos clientes:", erro?.message || erro);

        return { linhas: [], erro: "falhou", detalhe: erro };
    }
}
