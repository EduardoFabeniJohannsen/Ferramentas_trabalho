// ======================================
// CONFIGURAÇÕES (as decisões do site)
// ======================================
// O cadastro único das decisões do site: quanto tempo guardar, quanto buscar do banco, de quanto em
// quanto atualizar, validades, tamanhos de foto e arquivo, limiares de alerta e regras do negócio,
// cada uma com o valor, a unidade, o nome e o porquê, por área (AREAS_CONFIGURACOES). Quem usa lê
// pelo nome da constante: const DIAS_PASSADOS_AGENDA = configuracao("DIAS_PASSADOS_AGENDA"); o
// texto do valor ("30 dias", "5 MB") sai do textoConfiguracao. As que valem no banco (a limpeza dos
// históricos, por exemplo) levam `banco`, com onde ficam: mudar uma delas também precisa de SQL. O
// Admin mostra todas na aba ⚙️ Configurações e o `npm run mapa` lista no ARQUIVOS.md, com os
// arquivos que usam cada uma. Em toda página menos o login, logo depois do arquivo-faltando.js.
//
// A marcada com `editavel` ({ minimo, maximo, aoDiminuir }) o admin muda ali mesmo, sem mexer no
// código: o valor de agora fica na tabela configuracoes_mudadas, que o banco lê (a do banco) ou a
// página lê ao abrir (valorAtualConfiguracao, como as recargas sozinhas), e aqui fica o de quando
// ninguém mudou (configuracoes-mudadas.js). aoDiminuir é a pergunta antes de diminuir (o que se
// perde ou o que custa).
//
// O que entra: o número que alguém pode querer mudar por causa do uso ou do negócio. Fica de fora a
// mecânica (esperas curtas, juntar avisos seguidos, novas tentativas internas) e o desenho
// (larguras, alturas, quantos nomes antes do "e mais"). O teste-configuracoes.js acusa número solto
// no topo de um arquivo que não esteja aqui nem na lista das técnicas dele, constante com o nome de
// uma daqui declarada de outro jeito e texto de página que diz um valor diferente do daqui (o
// `data-configuracao` no .html marca onde o texto diz o valor).
//
// Unidades: ms, minutos e dias saem como tempo por extenso ("10 minutos", "2,5 segundos"); meses;
// bytes (KB e MB); % (de 0 a 100) e fração (de 0 a 1, em %); px e m; o resto é o nome do que se
// conta ("linhas", "propostas").

const AREAS_CONFIGURACOES = [

    { area: "Limpeza e guarda no banco", itens: [

        { constante: "MESES_HISTORICO_USO", valor: 12, unidade: "meses", nome: "Guarda do 📊 Histórico de uso",
          explica: "As páginas abertas, o tempo e os botões de cada pessoa. O mais antigo que isso é apagado.",
          banco: "a tarefa limpeza-historicos (todo dia às 0h10)" },

        { constante: "MESES_HISTORICO_AGENDA", valor: 12, unidade: "meses", nome: "Guarda do 📜 Histórico da agenda",
          explica: "Quem criou, mudou ou excluiu cada agendamento. O mais antigo que isso é apagado.",
          banco: "a tarefa limpeza-historicos (todo dia às 0h10)" },

        { constante: "MESES_FOTOS_MAQUINA", valor: 12, unidade: "meses", nome: "Guarda das 📷 fotos da máquina",
          explica: "Contados do envio de cada foto: a mais antiga que isso é apagada (o arquivo e a linha). O 📝 canhoto e a 📄 NF ficam sempre: são a prova da entrega. Numa locação mais longa que isso, a foto da entrega sai antes da coleta.",
          banco: "a tarefa limpeza-fotos-maquina (todo dia às 0h20), que chama a função limpar-fotos",
          editavel: { minimo: 1, maximo: 60,
              aoDiminuir: "Na próxima limpeza do banco (todo dia às 0h20), as 📷 fotos da máquina mais antigas que isso são apagadas e não voltam. O 📝 canhoto e a 📄 NF ficam." } },

        { constante: "DIAS_ERROS_SITE", valor: 30, unidade: "dias", nome: "Guarda dos ⚠️ Erros",
          explica: "Os erros do navegador de cada pessoa, na aba ⚠️ Erros do Admin. Os mais antigos saem quando chega um novo.",
          banco: "a função registrar_erro_site" },

        { constante: "DIAS_GUARDA_ARMAZENAMENTO", valor: 1100, unidade: "dias", nome: "Guarda da medição do 💾 Armazenamento",
          explica: "O tamanho do banco e dos arquivos de cada dia (uns 3 anos), de onde saem o gráfico e a previsão.",
          banco: "a função registrar_uso_armazenamento (a tarefa uso-armazenamento-diario, todo dia às 23:55)" },

        { constante: "DIAS_REGISTRO_TAREFAS", valor: 30, unidade: "dias", nome: "Guarda do registro das tarefas automáticas",
          explica: "O banco anota cada rodada das limpezas e da medição do armazenamento; o mais antigo que isso é apagado.",
          banco: "as tarefas limpeza-historicos, limpeza-fotos-maquina e uso-armazenamento-diario (cron.job_run_details)" }
    ] },

    { area: "Leitura do banco", itens: [

        { constante: "TEMPO_LIMITE_CARGA_MS", valor: 20000, unidade: "ms", nome: "Espera de uma leitura",
          explica: "Sem resposta nesse tempo (sinal fraco), a leitura conta como sem rede: a tela avisa ou, na agenda, mostra a cópia do aparelho." },

        { constante: "ESPERAS_TENTAR_DE_NOVO_MS", valor: [1000, 3000], unidade: "ms", nome: "Novas tentativas na falha passageira",
          explica: "Sem rede por um instante ou o servidor fora do ar: espera e tenta de novo, uma vez para cada espera. A agenda não tenta (tem a cópia)." },

        { constante: "LINHAS_POR_PAGINA", valor: 1000, unidade: "linhas", nome: "Linhas por consulta",
          explica: "A tabela grande vem em partes desse tamanho. É o máximo que o Supabase entrega numa consulta: o que passa disso some sem erro.",
          banco: "o Max rows da API do Supabase (Project Settings, Data API)" },

        { constante: "LIMITE_LINHAS_PADRAO", valor: 100000, unidade: "linhas", nome: "Trava da leitura em partes",
          explica: "A leitura em partes para aqui (contra um laço sem fim): uma tabela maior que isso viria cortada." }
    ] },

    { area: "Atualização das páginas", itens: [

        { constante: "INTERVALO_VOLTA_ABA_MS", valor: 30000, unidade: "ms", nome: "Recarga ao voltar para a aba",
          explica: "Na Agenda, na Minhas entregas, na Viagens e nos Leads, voltar para a aba recarrega se a última carga foi há mais que isso." },

        { constante: "RECARGA_MOTORISTA_MINUTOS", valor: 1, unidade: "minutos", nome: "Recarga da Minhas entregas (motorista)",
          explica: "Com a tela ligada, o celular do motorista busca as entregas de novo nesse intervalo, mesmo sem ele mexer (o celular no painel do caminhão): no celular, o aviso ao vivo da agenda cai quando o sinal falha, e a mudança de horário ou o cancelamento tem que chegar. A leitura é pequena (só as entregas dele). Com a tela apagada ou em outro app, não busca; ao voltar, busca na hora.",
          editavel: { minimo: 1, maximo: 30 } },

        { constante: "RECARGA_AGENDA_MINUTOS", valor: 5, unidade: "minutos", nome: "Recarga da Agenda e da Viagens",
          explica: "O que alguém salva chega na hora pelo aviso ao vivo da agenda; esta recarga é só a garantia de um aviso perdido (sem internet). Busca nesse intervalo só enquanto a pessoa mexe na página: parada (como no Online agora) ou em outra aba, não busca, e ao voltar busca o que ficou para trás. Assim a aba esquecida aberta o dia todo não gasta leituras do banco.",
          editavel: { minimo: 1, maximo: 60,
              aoDiminuir: "Cada Agenda e Viagens aberta passa a buscar no banco com mais frequência: são mais leituras no plano grátis do Supabase." } },

        { constante: "RECARGA_SEGURANCA_MS", valor: 300000, unidade: "ms", nome: "Recarga da Gerar propostas",
          explica: "A Gerar propostas recarrega sozinha nesse intervalo, mesmo com a aba escondida (o aviso de proposta nova aparece ao voltar): um aviso perdido (sem internet) não deixa a fila parada." },

        { constante: "INTERVALO_VERIFICAR_VERSAO_MS", valor: 120000, unidade: "ms", nome: "Procura de versão nova",
          explica: "De quanto em quanto cada aba aberta confere se saiu versão nova do site (e se atualiza sozinha)." },

        { constante: "TEMPO_PARADO_PARA_ATUALIZAR_MS", valor: 60000, unidade: "ms", nome: "Parado para atualizar",
          explica: "Com versão nova, a página só recarrega sozinha depois de ficar esse tempo sem ninguém mexer nela." }
    ] },

    { area: "Agenda", itens: [

        { constante: "DIAS_PASSADOS_AGENDA", valor: 30, unidade: "dias", nome: "Dias para trás",
          explica: "Quantos dias para trás a agenda carrega. Os agendamentos sem data vêm sempre; os mais antigos, só pela pesquisa 🔍." },

        { constante: "LIMITE_BUSCA_ANTIGOS", valor: 200, unidade: "agendamentos", nome: "Antigos na pesquisa",
          explica: "A pesquisa 🔍 traz até tantos agendamentos de antes dos dias carregados (os mais recentes)." },

        { constante: "PAGINA_HISTORICO", valor: 100, unidade: "registros", nome: "📜 Histórico: registros por vez",
          explica: "Quantos registros o 📜 Histórico traz de cada vez; o Carregar mais traz os próximos." },

        { constante: "LIMITE_LINHAS_SINCRONIZAR", valor: 150, unidade: "agendamentos", nome: "Recarga só do que mudou",
          explica: "Na recarga, até tantos agendamentos mudados vêm sozinhos; mais que isso, vem a agenda inteira (custa quase o mesmo e é uma consulta só)." },

        { constante: "TEMPO_LIMITE_PREFERENCIAS_MS", valor: 3000, unidade: "ms", nome: "Espera das preferências",
          explica: "Ao abrir, a agenda espera as preferências do banco (colunas, filtros, botões) até esse tempo; depois, valem as do navegador." },

        { constante: "LIMITE_HISTORICO_CLIENTES", valor: 3000, unidade: "agendamentos", nome: "Sugestões de cliente",
          explica: "Quantos agendamentos antigos entram nas sugestões de cliente do formulário (os mais recentes)." },

        { constante: "VALIDADE_HISTORICO_CLIENTES_MS", valor: 600000, unidade: "ms", nome: "Validade das sugestões de cliente",
          explica: "Depois disso, abrir o formulário busca as sugestões de novo." },

        { constante: "MAX_LOCAIS_CLIENTE", valor: 15, unidade: "locais", nome: "Locais do cliente no formulário",
          explica: "Quantos locais do cliente viram botão no formulário: os do 📇 cadastro primeiro, depois os que ele já usou." },

        { constante: "DIAS_POR_PERIODO_RENOVACAO", valor: 30, unidade: "dias", nome: "Período da renovação",
          explica: "Na renovação, \"3 períodos\" são 3 vezes isso (como nas Propostas)." },

        { constante: "TEMPO_LIMITE_GRAVAR_MS", valor: 15000, unidade: "ms", nome: "Espera para gravar",
          explica: "Gravar sem resposta nesse tempo põe o agendamento na fila do aparelho, que sobe quando a internet volta (sem gravar duas vezes)." },

        { constante: "INTERVALO_ENVIO_FILA_MS", valor: 30000, unidade: "ms", nome: "Envio da fila sem internet",
          explica: "Com algo na fila do aparelho, tenta subir de novo nesse intervalo (o aviso de que a internet voltou nem sempre vem)." },

        { constante: "LIMITE_ESTOQUE_ANTIGO_MS", valor: 43200000, unidade: "ms", nome: "Estoque antigo",
          explica: "Passou disso sem publicar o estoque, a data dele fica em destaque no 🔍 estoque da agenda." },

        { constante: "TEMPO_LIMITE_LOCADAS_MS", valor: 4000, unidade: "ms", nome: "Espera da conferência das locadas ao salvar",
          explica: "Ao salvar uma saída para o cliente com máquina nova (ou com outra data), a agenda pergunta ao banco se ela está locada no último estoque e só volta depois da saída. Sem resposta nesse tempo, salva sem essa conferência: o salvar nunca fica preso no estoque." }
    ] },

    { area: "Minhas entregas e Viagens", itens: [

        { constante: "DIAS_ANTERIORES_MOTORISTA", valor: 7, unidade: "dias", nome: "Dias anteriores na Minhas entregas",
          explica: "A Minhas entregas abre nas pendências de hoje; o 🕘 Anteriores mostra os fretes de até tantos dias atrás (o que a função entregas_motorista devolve), para o motorista conferir e pôr o canhoto que faltou. O que for mais antigo, o escritório põe no 📷 da agenda e a transportadora, na Viagens.",
          banco: "a função entregas_motorista" },

        { constante: "VALIDADE_AVISO_MOTORISTA_MINUTOS", valor: 1440, unidade: "minutos", nome: "Validade do 🔔 aviso de serviço novo",
          explica: "Com o celular do motorista desligado ou sem sinal, o aviso espera no serviço de notificações do celular (do Google ou da Apple) até isso; depois, cai fora sem chegar. Precisa cobrir o celular desligado de noite com o serviço marcado para a manhã seguinte. O serviço continua na Minhas entregas de qualquer jeito.",
          banco: "a Edge Function avisar-motorista (o TTL de cada aviso)" },

        { constante: "DIAS_PERIODO_MAXIMO_VIAGENS", valor: 400, unidade: "dias", nome: "Período máximo da Viagens",
          explica: "O maior período que a Viagens pode pedir de uma vez (a página pede um mês).",
          banco: "a função viagens_transportadora (recusa um período maior)" }
    ] },

    { area: "Fotos e arquivos", itens: [

        { constante: "LADO_MAIOR_FOTO_MAQUINA", valor: 1280, unidade: "px", nome: "Tamanho da foto da máquina",
          explica: "A 📷 foto da máquina (da agenda e da Minhas entregas) sobe com o lado maior nesse tamanho: os riscos, o desgaste e os adesivos continuam à vista. São várias por agendamento: maior, o arquivo pesa mais e enche o armazenamento." },

        { constante: "QUALIDADE_FOTO_MAQUINA", valor: 0.7, unidade: "fração", nome: "Qualidade da foto da máquina (JPEG)",
          explica: "Menos deixa o arquivo mais leve e a foto pior. Um pouco abaixo da do papel, sem diferença que se veja na máquina." },

        { constante: "LADO_MAIOR_FOTO_PAPEL", valor: 1600, unidade: "px", nome: "Tamanho da foto de papel",
          explica: "O 📝 canhoto e a 📄 NF fotografados sobem com o lado maior nesse tamanho, maior que o da máquina, para a letra pequena continuar legível. O papel, quase todo branco, pesa pouco." },

        { constante: "QUALIDADE_FOTO_PAPEL", valor: 0.75, unidade: "fração", nome: "Qualidade da foto de papel (JPEG)",
          explica: "Um pouco acima da da máquina: a letra do canhoto e da NF precisa ficar nítida." },

        { constante: "LARGURA_CANHOTO", valor: 1400, unidade: "px", nome: "Largura do canhoto assinado",
          explica: "O canhoto que o cliente assina na tela da Minhas entregas sai com essa largura: a 1ª página da NF com a assinatura no canhoto (a letra pequena da NF precisa continuar legível) ou, sem a NF em PDF, o canhoto feito pelo site." },

        { constante: "QUALIDADE_CANHOTO", valor: 0.85, unidade: "fração", nome: "Qualidade do canhoto (JPEG)",
          explica: "Mais alta que a das fotos: o texto do canhoto precisa ficar legível." },

        { constante: "LARGURA_FOTO_EMAIL", valor: 640, unidade: "px", nome: "Largura da foto no email de confirmação",
          explica: "As fotos marcadas com ✉️ No email vão junto no 📋 Copiar email da confirmação de entrega, de coleta e de troca, no máximo com essa largura (vão com a resolução delas: quem recebe abre maior). O canhoto, deitado, ocupa essa largura: menor, a letra dele fica difícil de ler." },

        { constante: "ALTURA_FOTO_EMAIL", valor: 480, unidade: "px", nome: "Altura da foto no email de confirmação",
          explica: "A foto em pé fica no máximo com essa altura no email, para duas ou três fotos não deixarem o email comprido demais." },

        { constante: "LIMITE_PDF_BYTES", valor: 5242880, unidade: "bytes", nome: "Tamanho máximo do PDF",
          explica: "O PDF sobe como está: a NF de remessa, o pedido de compra e os documentos da transportadora.",
          banco: "o limite de cada bucket (fotos-entregas, pedidos-compra e docs-transportadoras)" },

        { constante: "MINUTOS_FOTO_NA_HORA", valor: 10, unidade: "minutos", nome: "Foto na hora",
          explica: "Tirada até tanto antes de enviar, a foto é \"na hora\" (o carimbo tem a hora dela e o local); mais antiga, o carimbo diz quando foi tirada e, à parte, o envio." },

        { constante: "ESPERA_GPS_MS", valor: 10000, unidade: "ms", nome: "Espera pela localização",
          explica: "O envio da foto e o Salvar da assinatura esperam o GPS do celular no máximo isso; sem resposta, seguem e o carimbo diz que não achou. Na assinatura o GPS liga quando o painel abre, e a localização costuma estar pronta antes do Salvar." },

        { constante: "LOCALIZACAO_RECENTE_MS", valor: 120000, unidade: "ms", nome: "Localização que vale de novo",
          explica: "A posição pega há menos que isso vale para a próxima foto ou assinatura (o motorista no mesmo lugar), sem esperar o GPS. O GPS desliga sozinho esse tempo depois do último uso, para não gastar bateria." },

        { constante: "ESPERA_ENDERECO_MS", valor: 5000, unidade: "ms", nome: "Espera pelo endereço do carimbo",
          explica: "Depois do GPS, o envio da foto e o Salvar da assinatura esperam no máximo isso pelo Local aproximado (a rua, o bairro e a cidade, que o Google acha pelas coordenadas); sem resposta (sem internet na obra), o carimbo sai só com o Local exato. A busca costuma levar menos de 1 segundo, e o Google Maps já começa a baixar quando a câmera ou o painel da assinatura abrem." }
    ] },

    { area: "Aparelhos e presença", itens: [

        { constante: "VALIDADE_APARELHO_LIBERADO_MS", valor: 2592000000, unidade: "ms", nome: "Aparelho liberado lembrado",
          explica: "O aparelho que o admin liberou abre sem esperar a conferência; tanto tempo sem abrir o site, volta a esperar." },

        { constante: "INTERVALO_CONFERIR_DISPOSITIVO_MS", valor: 600000, unidade: "ms", nome: "Conferência do aparelho",
          explica: "Com a página à vista, confere nesse intervalo se o admin desconectou o aparelho. De 2 em 2 minutos, as abas abertas o dia todo faziam quase todas as chamadas ao banco." },

        { constante: "ESPERA_CONFERIR_AO_VOLTAR_MS", valor: 120000, unidade: "ms", nome: "Conferência ao voltar para a aba",
          explica: "Ao voltar para a aba, confere o aparelho só se a última conferência foi há mais que isso." },

        { constante: "ESPERA_CONFERIR_PENDENTE_MS", valor: 15000, unidade: "ms", nome: "Aparelho aguardando liberação",
          explica: "A tela de espera confere nesse intervalo se o admin já liberou o aparelho." },

        { constante: "MINUTOS_ULTIMO_ACESSO_APARELHO", valor: 5, unidade: "minutos", nome: "Último acesso do aparelho",
          explica: "O banco anota o último acesso de cada aparelho no máximo nesse intervalo (ou quando muda o lugar).",
          banco: "a função registrar_dispositivo" },

        { constante: "LIMITE_PARADO_MS", valor: 120000, unidade: "ms", nome: "Parado",
          explica: "Sem mexer na página por esse tempo, a pessoa aparece parada no Online agora, o tempo de uso para de contar e a Agenda e a Viagens param a recarga sozinha até ela voltar." },

        { constante: "INTERVALO_CONFERIR_PRESENCA_MS", valor: 20000, unidade: "ms", nome: "Presença no Online agora",
          explica: "De quanto em quanto cada página confere o estado da pessoa (mexendo, parada ou em outra aba) para o Online agora." },

        { constante: "VALIDADE_CIDADE_IP_MS", valor: 21600000, unidade: "ms", nome: "Cidade pelo IP",
          explica: "A cidade aproximada (pelo IP) fica guardada no navegador por esse tempo, sem consultar a cada página." }
    ] },

    { area: "Admin", itens: [

        { constante: "INTERVALO_APARELHOS_ADMIN_MS", valor: 30000, unidade: "ms", nome: "📱 Aparelhos: pedidos novos",
          explica: "Com o Admin à vista, a lista dos aparelhos lê de novo nesse intervalo (o pedido novo aparece sozinho)." },

        { constante: "ENVIO_USO_MS", valor: 60000, unidade: "ms", nome: "Envio do histórico de uso",
          explica: "Cada página manda o tempo e os botões ao banco nesse intervalo (e ao sair dela)." },

        { constante: "LIMITE_BOTOES_USO", valor: 80, unidade: "botões", nome: "Botões por página aberta",
          explica: "O histórico de uso guarda até tantos botões diferentes de cada página aberta (o resto não entra)." },

        { constante: "LIMITE_TEMPO_ABERTURA_MS", valor: 600000, unidade: "ms", nome: "⏱️ Tempo para abrir: o máximo que vale",
          explica: "Acima disso o tempo não conta (o computador dormiu no meio da abertura)." },

        { constante: "TEMPO_BOM_MS", valor: 2500, unidade: "ms", nome: "⏱️ Tempo para abrir: bom",
          explica: "Até isso a abertura fica ✅ (as faixas são as do Google para a página carregada, o LCP)." },

        { constante: "TEMPO_LENTO_MS", valor: 4000, unidade: "ms", nome: "⏱️ Tempo para abrir: lento",
          explica: "Acima disso fica 🔴; entre o bom e isso, ⚠️." },

        { constante: "LIMITE_USO_SITE", valor: 20000, unidade: "linhas", nome: "Trava do 📊 Histórico de uso",
          explica: "A leitura do histórico para aqui (todos os usuários em 90 dias cabem); passou, a tela avisa que cortou." },

        { constante: "LIMITE_ERROS_SITE", valor: 200, unidade: "erros", nome: "⚠️ Erros na lista",
          explica: "A aba ⚠️ Erros lê até tantos, os mais recentes." },

        { constante: "LIMITE_LINHAS_CLIENTES", valor: 50000, unidade: "linhas", nome: "Trava dos 🏷️ Nomes dos clientes",
          explica: "A leitura dos agendamentos para aqui (anos de agenda cabem nisso)." },

        { constante: "LIMIAR_ATENCAO_ARMAZENAMENTO", valor: 70, unidade: "%", nome: "💾 Armazenamento: atenção",
          explica: "Acima disso do limite do plano, o medidor fica ⚠️." },

        { constante: "LIMIAR_ABA_ARMAZENAMENTO", valor: 80, unidade: "%", nome: "💾 Armazenamento: número na aba",
          explica: "Acima disso do limite do plano, o medidor conta no número do botão da aba." },

        { constante: "LIMIAR_CRITICO_ARMAZENAMENTO", valor: 90, unidade: "%", nome: "💾 Armazenamento: crítico",
          explica: "Acima disso do limite do plano, o medidor fica 🔴." },

        { constante: "DIAS_PREVISAO_ARMAZENAMENTO", valor: 30, unidade: "dias", nome: "💾 Previsão: dias olhados",
          explica: "A previsão de quando enche olha o crescimento desses últimos dias registrados." },

        { constante: "MINIMO_DIAS_PREVISAO", valor: 3, unidade: "dias", nome: "💾 Previsão: mínimo de dias",
          explica: "Com menos dias registrados que isso, não há previsão." }
    ] },

    { area: "Propostas", itens: [

        { constante: "TAXA_SEGURO", valor: 0.07, unidade: "fração", nome: "Seguro",
          explica: "Contra acidentes e furtos, sobre a locação (Proposta Zap e o Total com seguro do Calcular Desconto)." },

        { constante: "ACRESCIMO_BITRIBUTACAO", valor: 0.2, unidade: "fração", nome: "Bitributação",
          explica: "O acréscimo no frete que entra como locação complementar: nas Propostas, com a bitributação ativada; na WEG, sempre." },

        { constante: "DIAS_VALIDADE_PROPOSTA", valor: 7, unidade: "dias", nome: "Validade da proposta",
          explica: "Dias corridos depois do orçamento." },

        { constante: "DIAS_VENCIMENTO_BOLETO_FRETE", valor: 14, unidade: "dias", nome: "Boleto do frete terceirizado",
          explica: "O vencimento do boleto do frete terceirizado, no texto da Proposta Zap e no resumo." },

        { constante: "ESPERA_ATENCAO_MIN", valor: 30, unidade: "minutos", nome: "Fila do Gerar: atenção",
          explica: "A espera da proposta mandada para gerar fica amarela depois disso." },

        { constante: "ESPERA_ATRASADA_MIN", valor: 120, unidade: "minutos", nome: "Fila do Gerar: atrasada",
          explica: "A espera da proposta mandada para gerar fica vermelha depois disso." },

        { constante: "INTERVALO_REPETIDA_MS", valor: 600000, unidade: "ms", nome: "Proposta copiada de novo",
          explica: "Copiar de novo a mesma proposta (mesmo cliente e texto) dentro desse tempo não vira outro registro." },

        { constante: "LIMITE_MINHAS_MANDADAS", valor: 10, unidade: "propostas", nome: "Minhas mandadas",
          explica: "Quantas das últimas propostas que a pessoa mandou para gerar aparecem embaixo do 📤 Mandar para gerar." },

        { constante: "DIAS_PROPOSTAS_ADMIN", valor: 90, unidade: "dias", nome: "Propostas copiadas: período",
          explica: "A página Propostas copiadas mostra as dos últimos dias." },

        { constante: "LIMITE_PROPOSTAS_ADMIN", valor: 500, unidade: "propostas", nome: "Propostas copiadas: máximo",
          explica: "A página Propostas copiadas lê até tantas (as mais recentes)." },

        { constante: "DIAS_GERADAS", valor: 30, unidade: "dias", nome: "Gerar propostas: período",
          explica: "A lista das propostas geradas mostra as dos últimos dias." },

        { constante: "LIMITE_PROPOSTAS_GERAR", valor: 500, unidade: "propostas", nome: "Gerar propostas: máximo",
          explica: "A página Gerar propostas lê até tantas (as mais recentes)." },

        { constante: "VOLUME_SOM_GERAR", valor: 0.25, unidade: "fração", nome: "Gerar propostas: volume do aviso",
          explica: "O volume do som que toca quando chega proposta nova na fila." }
    ] },

    { area: "WEG", itens: [

        { constante: "PERIODO_DIAS_WEG", valor: 28, unidade: "dias", nome: "Período do contrato",
          explica: "Cada período do contrato da WEG. Os preços do contrato (por período) ficam no banco (tabela precos_weg), não no código." },

        { constante: "PERIODOS_FRETE_BONIFICADO_WEG", valor: 5, unidade: "períodos", nome: "Frete bonificado",
          explica: "A partir de tantos períodos, o frete da WEG é bonificado (não entra no total)." }
    ] },

    { area: "Leads", itens: [

        { constante: "LIMITE_BUSCA_ATRASADA_MS", valor: 93600000, unidade: "ms", nome: "Busca de leads atrasada",
          explica: "A busca roda todo dia; passou disso sem rodar, a página avisa que algo deu errado." }
    ] },

    { area: "Análises", itens: [

        { constante: "LIMITE_LINHAS_ANALISE", valor: 50000, unidade: "linhas", nome: "Trava das análises",
          explica: "A leitura dos agendamentos para aqui (anos de agenda cabem nisso)." },

        { constante: "DIAS_GRAFICO_POR_DIA", valor: 62, unidade: "dias", nome: "Gráfico por dia",
          explica: "Períodos maiores que isso mostram uma coluna por semana em vez de uma por dia." },

        { constante: "DIFERENCA_ALERTA_CIDADE", valor: 0.05, unidade: "fração", nome: "Alerta de preço na cidade",
          explica: "Na Análise de fretes, a transportadora mais usada numa cidade vira alerta se cobra pelo menos isso a mais que outra." },

        { constante: "VARIACAO_ESTAVEL", valor: 0.01, unidade: "fração", nome: "Preço estável",
          explica: "No preço por modelo da Análise de fretes, variação menor que isso (para cima ou para baixo) é estável." }
    ] },

    { area: "Estoque, carga e mapa", itens: [

        { constante: "ALTURA_MAXIMA_ESTRADA", valor: 4.4, unidade: "m", nome: "Altura máxima na estrada",
          explica: "O veículo com a carga, pela resolução do Contran: acima disso, o aviso de carga acusa." },

        { constante: "DIAS_PRAZO_OBRAS", valor: 7, unidade: "dias", nome: "Prazo dos filtros das obras",
          explica: "No estoque, os filtros ⏰ Retorno e 🆕 Chegaram olham essa janela de dias." },

        { constante: "MAX_PARADAS_ROTA", valor: 10, unidade: "paradas", nome: "Paradas da rota no Google Maps",
          explica: "O Google Maps abre até 10 paradas pelo link (9 no caminho e o destino): a rota leva as primeiras." }
    ] }
];


// todas numa lista só, cada uma com a área; o valor de lista fica congelado (ninguém muda sem querer)
const CONFIGURACOES_INFO = Object.freeze(
    AREAS_CONFIGURACOES.flatMap(({ area, itens }) =>
        itens.map(item =>
            Object.freeze({
                ...item, area,
                valor: Array.isArray(item.valor) ? Object.freeze([...item.valor]) : item.valor,
                ...(item.editavel ? { editavel: Object.freeze({ ...item.editavel }) } : {})
            })
        )
    )
);

const CONFIGURACOES_POR_NOME = new Map(CONFIGURACOES_INFO.map(item => [item.constante, item]));


// nome que não está aqui é erro de digitação: para na hora, em vez de seguir com undefined
function itemConfiguracao(constante){

    const item = CONFIGURACOES_POR_NOME.get(constante);

    if(!item) throw new Error(`Configuração desconhecida: ${constante} (cadastre em configuracoes.js)`);

    return item;
}


function configuracao(constante){

    return itemConfiguracao(constante).valor;
}


// o valor por extenso, como vai nos textos das páginas: "30 dias", "5 MB", "7%"
function textoConfiguracao(constante){

    const { valor, unidade } = itemConfiguracao(constante);

    return textoValorConfiguracao(valor, unidade);
}


// ======================================
// O VALOR EM TEXTO
// ======================================

// 1234.5 -> "1.234,5"
function numeroConfiguracao(numero){

    const [inteiro, decimal] = String(numero).split(".");

    return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (decimal ? `,${decimal}` : "");
}


// [tamanho em ms, singular, plural], do maior para o menor
const PASSOS_TEMPO_CONFIGURACAO = [
    [86400000, "dia", "dias"],
    [3600000, "hora", "horas"],
    [60000, "minuto", "minutos"],
    [1000, "segundo", "segundos"]
];


// na maior unidade em que o tempo é inteiro: 600000 -> "10 minutos"; quebrado, em segundos ("2,5 segundos")
function textoTempoConfiguracao(ms){

    const passo =
        PASSOS_TEMPO_CONFIGURACAO.find(([tamanho]) => ms >= tamanho && ms % tamanho === 0) ||
        PASSOS_TEMPO_CONFIGURACAO[PASSOS_TEMPO_CONFIGURACAO.length - 1];

    const quantos = ms / passo[0];

    return `${numeroConfiguracao(quantos)} ${quantos === 1 ? passo[1] : passo[2]}`;
}


function textoBytesConfiguracao(bytes){

    if(bytes >= 1048576 && bytes % 1048576 === 0) return `${numeroConfiguracao(bytes / 1048576)} MB`;

    if(bytes >= 1024 && bytes % 1024 === 0) return `${numeroConfiguracao(bytes / 1024)} KB`;

    return `${numeroConfiguracao(bytes)} bytes`;
}


function textoValorConfiguracao(valor, unidade){

    if(Array.isArray(valor)) return valor.map(parte => textoValorConfiguracao(parte, unidade)).join(" e ");

    if(unidade === "ms") return textoTempoConfiguracao(valor);

    if(unidade === "minutos") return textoTempoConfiguracao(valor * 60000);

    if(unidade === "dias") return textoTempoConfiguracao(valor * 86400000);

    if(unidade === "meses") return `${numeroConfiguracao(valor)} ${valor === 1 ? "mês" : "meses"}`;

    if(unidade === "bytes") return textoBytesConfiguracao(valor);

    if(unidade === "%") return `${numeroConfiguracao(valor)}%`;

    // 0.07 -> "7%" (o arredondamento tira o resto da conta: 0.07 * 100 dá 7.000000000000001)
    if(unidade === "fração") return `${numeroConfiguracao(Math.round(valor * 1000) / 10)}%`;

    return `${numeroConfiguracao(valor)} ${unidade}`;
}
