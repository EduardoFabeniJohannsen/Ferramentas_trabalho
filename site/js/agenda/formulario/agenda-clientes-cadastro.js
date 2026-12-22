// ======================================
// AGENDA - CADASTRO DOS CLIENTES NO FORMULÁRIO
// ======================================
// O 📇 cadastro dos clientes (que o admin edita no Admin) no formulário: lido a cada vez que o
// formulário abre (sem internet, a cópia do aparelho), junta com os clientes do histórico pela
// chaveEmpresa do nome (cliente só do cadastro, sem agendamento, também aparece nas sugestões).
// Com cadastro, os locais dele vêm primeiro e os e-mails e o pagamento dele passam na frente dos
// do último agendamento (a regra fica em clientes-cadastro.js). Sem a tabela no banco, segue só
// com o histórico, sem avisar.

// { chaveEmpresa do nome: linha do cadastro }
let cadastroClientesAgenda = new Map();

let cargaCadastroClientes = null;


function carregarCadastroClientesAgenda(){

    if(cargaCadastroClientes) return cargaCadastroClientes;

    cargaCadastroClientes = (async () => {

        const { linhas, erro, detalhe } =
            await lerCadastroClientes(consulta => comTempoLimite(consulta, TEMPO_LIMITE_CARGA_MS));

        let lidas = erro ? null : linhas;

        if(!erro) guardarCopiaOffline("cadastro-clientes", linhas);

        // sem internet: o cadastro da cópia do aparelho
        if(erro === "falhou" && erroDeRede(detalhe)){

            const copia = await lerCopiaOffline("cadastro-clientes");

            if(copia) lidas = copia.valor;
        }

        // sem a tabela no banco: sem cadastro (com outra falha, fica o que já tinha)
        if(erro === "falta") lidas = [];

        if(lidas) cadastroClientesAgenda = new Map(lidas.map(linha => [chaveEmpresa(linha.nome), linha]));

        cargaCadastroClientes = null;

        desenharSugestoesClientes();
    })();

    return cargaCadastroClientes;
}


// põe o cadastro em cada cliente do histórico (cliente.cadastro) e cria os que só estão no
// cadastro (sem agendamento)
function juntarCadastroNosClientes(clientes){

    cadastroClientesAgenda.forEach((linha, chave) => {

        if(!chave) return;

        if(clientes.has(chave)){

            clientes.get(chave).cadastro = linha;

        }else{

            clientes.set(chave, { nome: String(linha.nome || "").trim(), itens: [], jeitos: new Map(), cadastro: linha });
        }
    });

    return clientes;
}
