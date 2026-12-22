// ======================================
// ADMIN - CADASTRO DOS CLIENTES: O BANCO
// ======================================
// Lê e grava para a seção 📇 Cadastro dos clientes (admin-cadastro.js), sem tela: os agendamentos
// fora da lixeira (de 1000 em 1000, só o que o cadastro usa: cliente, tipo, data, locais, contatos,
// e-mails e pagamento), o cadastro (tabela clientes_cadastro, lida em clientes-cadastro.js), salvar
// e apagar o cadastro de um cliente. Também leva o cadastro junto quando o 🏷️ Nomes dos clientes
// padroniza um nome para outro cliente (e o traz de volta no ↩️ Desfazer).
//
// Só o admin grava (policy com eh_admin() na tabela; o SQL não fica neste repositório).

const COLUNAS_AGENDA_CADASTRO = [
    "id", "data", "tipo", "cliente", "excluido_em",
    "origem_nome", "origem_endereco", "link_origem",
    "destino_nome", "destino_endereco", "link_destino",
    "contato", "emails", "forma_pagamento", "prazos_pagamento"
].join(", ");

// transferência entre obras: o contato do local de coleta (sem a coluna no banco, busca sem)
const COLUNA_CONTATO_COLETA_CADASTRO = "contato_origem";


// a linha do banco com os nomes da agenda (o que locaisDoItem e o pagamento usam)
function itemDaLinhaCadastro(linha){

    return {
        id: linha.id,
        data: linha.data || "",
        tipo: linha.tipo,
        cliente: String(linha.cliente || ""),
        origemNome: linha.origem_nome || "",
        origemEndereco: linha.origem_endereco || "",
        linkOrigem: linha.link_origem || "",
        destinoNome: linha.destino_nome || "",
        destinoEndereco: linha.destino_endereco || "",
        linkDestino: linha.link_destino || "",
        contato: linha.contato || "",
        contatoOrigem: linha.contato_origem || "",
        emails: linha.emails || "",
        formaPagamento: linha.forma_pagamento || "",
        prazosPagamento: Array.isArray(linha.prazos_pagamento) ? linha.prazos_pagamento : []
    };
}


// os agendamentos com cliente, fora da lixeira, com os nomes da agenda
async function buscarAgendaCadastro(){

    let linhas;

    try{

        linhas = await buscarLinhasClientes(`${COLUNAS_AGENDA_CADASTRO}, ${COLUNA_CONTATO_COLETA_CADASTRO}`);

    }catch(erro){

        if(!String(erro?.message || "").includes(COLUNA_CONTATO_COLETA_CADASTRO)) throw erro;

        linhas = await buscarLinhasClientes(COLUNAS_AGENDA_CADASTRO);
    }

    return linhas
        .filter(linha => !linha.excluido_em && String(linha.cliente || "").trim())
        .map(itemDaLinhaCadastro);
}


// grava o cadastro de um cliente (cria ou troca o que tinha) e devolve a linha gravada
async function salvarCadastroBanco(cadastro){

    const { data, error } =
        await supabaseClient
            .from(TABELA_CADASTRO_CLIENTES)
            .upsert(cadastro, { onConflict: "chave" })
            .select(COLUNAS_CADASTRO_CLIENTES);

    if(error) throw error;

    return (Array.isArray(data) ? data[0] : data) || cadastro;
}


async function apagarCadastroBanco(chave){

    const { error } =
        await supabaseClient
            .from(TABELA_CADASTRO_CLIENTES)
            .delete()
            .eq("chave", chave);

    if(error) throw error;
}


// troca a chave e o nome de um cadastro
async function renomearCadastroBanco(chaveAntes, chave, nome){

    const { error } =
        await supabaseClient
            .from(TABELA_CADASTRO_CLIENTES)
            .update({ chave, nome })
            .eq("chave", chaveAntes)
            .select("chave");

    if(error) throw error;
}


// 🏷️ padronizou nomes para outro cliente (outra chave): o cadastro do nome de antes passa para o
// correto, se o correto ainda não tem. Guarda em desfazer.cadastro o que mudou. Sem a tabela no
// banco, ou sem cadastro, não faz nada
async function moverCadastroDosNomes(nomesAntes, correto, desfazer){

    const chaveNova = chaveEmpresa(correto);

    const antigas = new Set(nomesAntes.map(chaveEmpresa).filter(chave => chave !== chaveNova));

    if(!antigas.size) return;

    const { linhas, erro } = await lerCadastroClientes();

    if(erro || linhas.some(linha => chaveEmpresa(linha.nome) === chaveNova)) return;

    const doAntigo = linhas.find(linha => antigas.has(chaveEmpresa(linha.nome)));

    if(!doAntigo) return;

    await renomearCadastroBanco(doAntigo.chave, chaveNova, correto);

    desfazer.cadastro = { chave: doAntigo.chave, nome: doAntigo.nome, nova: chaveNova };
}


// ↩️ o cadastro volta para o nome de antes
async function desfazerMoverCadastro(desfazer){

    const mudou = desfazer?.cadastro;

    if(mudou) await renomearCadastroBanco(mudou.nova, mudou.chave, mudou.nome);
}
