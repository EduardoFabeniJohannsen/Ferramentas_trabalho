// ======================================
// AGENDA - O CNPJ DO CLIENTE LIDO DA NF (📄)
// ======================================
// Anexada a NF de remessa em PDF no 📷 (agenda-fotos.js), lê o CNPJ (ou o CPF) do destinatário
// (nf-cnpj.js) e põe no agendamento: o CNPJ do cliente para faturar (agenda-cnpj.js), que a
// transportadora vê na Viagens quando o frete é do cliente. Com o campo vazio, grava e avisa; com
// outro, pergunta se troca pelo da NF; com o mesmo, nada. Não leu (a NF em foto, sem o texto) e o
// campo vazio: avisa para preencher no formulário. Só nos tipos com a NF de remessa e o campo.
//
// O aviso começa por "NF enviada": vem logo depois do da NF, no lugar dele.


async function cnpjDaNfAgenda(item, arquivo){

    // o agendamento de agora (a agenda pode ter recarregado enquanto a NF subia)
    const atual = () => agendamentos.find(ag => ag.id === item.id) || item;

    if(!TIPOS_NF_REMESSA.includes(atual().tipo) || !temCampoCnpj(atual().tipo)) return;

    const lido = arquivo.type === "application/pdf" ? await lerCnpjDaNf(arquivo) : "";

    const antes = documentoSemPontuacao(atual().cnpjFaturamento);

    if(!lido){

        if(!antes) mostrarToast("NF enviada, mas o CNPJ do cliente não foi lido dela: preencha no formulário do agendamento");

        return;
    }

    if(documentoSemPontuacao(lido) === antes) return;

    if(antes && !confirm(`A NF é para o CNPJ ${lido}, e o agendamento está com o ${formatarCnpjOuCpf(antes)}. Trocar pelo da NF?`)) return;

    try{

        Object.assign(atual(), await atualizarAgendamento(item.id, { cnpjFaturamento: lido }));

        mostrarToast(antes ? `NF enviada. CNPJ do cliente trocado pelo dela: ${lido}` : `NF enviada. CNPJ do cliente lido dela: ${lido}`);

    }catch(erro){

        console.error("[agenda] Falha ao gravar o CNPJ lido da NF:", detalhesErro(erro));

        mostrarToast(mensagemErroSalvar(erro), true);
    }
}
