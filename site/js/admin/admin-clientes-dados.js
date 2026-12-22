// ======================================
// ADMIN - NOMES DOS CLIENTES: O BANCO
// ======================================
// Lê e grava a tabela agendamentos para a seção 🏷️ Nomes dos clientes (admin-clientes.js), sem tela. Lê todos os agendamentos (os antigos e os da lixeira também), de 1000 em 1000, só o id, o cliente, os outros contratos da coleta e a data. Padronizar troca o nome em todos os agendamentos escritos daquele jeito (pelo nome exato, então pega também os criados depois de carregar) e no cliente dos outros contratos; o gatilho do banco põe cada mudança no 📜 Histórico da agenda, com o login do admin. Guarda o que mudou para o ↩️ Desfazer, que volta só os que continuam com o nome novo. Leva junto o 📇 cadastro do nome de antes (admin-cadastro-dados.js). Sem SQL: o admin já edita os agendamentos.

const TABELA_AGENDAMENTOS_CLIENTES = "agendamentos";

const TAMANHO_PAGINA_CLIENTES = 1000;

// trava contra laço sem fim (anos de agenda cabem nisso)
const LIMITE_LINHAS_CLIENTES = 50000;

// o desfazer volta de tantos em tantos (a lista de ids vai no endereço)
const LOTE_DESFAZER_CLIENTES = 200;


async function buscarLinhasClientes(colunas){

    let linhas = [];

    for(let inicio = 0; inicio < LIMITE_LINHAS_CLIENTES; inicio += TAMANHO_PAGINA_CLIENTES){

        const { data, error } =
            await supabaseClient
                .from(TABELA_AGENDAMENTOS_CLIENTES)
                .select(colunas)
                .order("id")
                .range(inicio, inicio + TAMANHO_PAGINA_CLIENTES - 1);

        if(error) throw error;

        linhas = linhas.concat(data || []);

        if((data || []).length < TAMANHO_PAGINA_CLIENTES) break;
    }

    return linhas;
}


// todos os agendamentos: [{ id, cliente, outros_contratos, data }]. Sem a
// coluna outros_contratos no banco, busca sem ela
async function buscarClientesAgenda(){

    try{

        return await buscarLinhasClientes("id, cliente, outros_contratos, data");

    }catch(erro){

        if(!/outros_contratos/.test(erro?.message || "")) throw erro;

        return buscarLinhasClientes("id, cliente, data");
    }
}


// troca os nomes de antes pelo correto. desfazer ({ correto, clientes: [],
// contratos: [] }) vai sendo preenchido a cada gravação: se der erro no meio,
// o que já mudou continua podendo voltar. Devolve quantos agendamentos mudaram
async function padronizarNomesBanco(nomesAntes, correto, linhas, desfazer){

    const ids = new Set();

    for(const nome of nomesAntes){

        const { data, error } =
            await supabaseClient
                .from(TABELA_AGENDAMENTOS_CLIENTES)
                .update({ cliente: correto })
                .eq("cliente", nome)
                .select("id");

        if(error) throw error;

        if(data?.length){

            desfazer.clientes.push({ nome, ids: data.map(linha => linha.id) });

            data.forEach(linha => ids.add(linha.id));
        }
    }

    // o cliente dos outros contratos (coleta com mais de um contrato)
    for(const linha of linhas){

        const contratos = contratosDaLinhaCliente(linha.outros_contratos);

        if(!contratos.some(contrato => nomesAntes.includes(contrato.cliente))) continue;

        const novos = contratos.map(contrato =>
            nomesAntes.includes(contrato.cliente) ? { ...contrato, cliente: correto } : contrato);

        const { data, error } =
            await supabaseClient
                .from(TABELA_AGENDAMENTOS_CLIENTES)
                .update({ outros_contratos: novos })
                .eq("id", linha.id)
                .select("id");

        if(error) throw error;

        if(data?.length){

            desfazer.contratos.push({ id: linha.id, antes: linha.outros_contratos });

            ids.add(linha.id);
        }
    }

    // o 📇 cadastro do nome de antes vai junto (uma falha aqui não desfaz os nomes)
    if(ids.size){

        try{

            await moverCadastroDosNomes(nomesAntes, correto, desfazer);

        }catch(erro){

            console.warn("[clientes] O cadastro não foi junto com o nome:", erro?.message || erro);
        }
    }

    return ids.size;
}


// ↩️ volta o que padronizarNomesBanco mudou (só os que continuam com o nome
// novo: o que alguém mudou depois fica como está)
async function desfazerPadronizacaoBanco(desfazer){

    for(const { nome, ids } of desfazer.clientes){

        for(let inicio = 0; inicio < ids.length; inicio += LOTE_DESFAZER_CLIENTES){

            const { error } =
                await supabaseClient
                    .from(TABELA_AGENDAMENTOS_CLIENTES)
                    .update({ cliente: nome })
                    .in("id", ids.slice(inicio, inicio + LOTE_DESFAZER_CLIENTES))
                    .eq("cliente", desfazer.correto)
                    .select("id");

            if(error) throw error;
        }
    }

    for(const { id, antes } of desfazer.contratos){

        const { error } =
            await supabaseClient
                .from(TABELA_AGENDAMENTOS_CLIENTES)
                .update({ outros_contratos: antes })
                .eq("id", id)
                .select("id");

        if(error) throw error;
    }

    await desfazerMoverCadastro(desfazer);
}
