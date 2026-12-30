// ======================================
// PROPOSTAS - TEXTOS
// ======================================
// Oportunidade e proposta ZOHO, copiarTexto(), e os botões embaixo do Copiar Proposta Zap: Copiar
// frete (normal ou locação complementar, pela escolha do ⚙️; no lugar dos botões de frete da barra
// de cima) e Copiar faturamento (a forma de pagamento, igual à da Proposta Zap).

// ======================================
// PROPOSTAS - TEXTOS
// ======================================
// Geração dos textos/mensagens (ZOHO, Zap, status) e o
// init() da página de propostas.
// Depende de helpers.js e propostas-dados.js (precisam
// vir carregados antes).


// ======================================
// TEXTOS AUTOMÁTICOS
// ======================================

function gerarTextos(){

    const nome =
        $("nomeCliente")?.value
            .toUpperCase()
            .trim();


    const equipamentos =
        obterEquipamentos();


    const cidade =
        $("cidade")?.value
            .toUpperCase()
            .trim();


    const periodoInput =
        $("periodo")?.value.trim();


    // campo Períodos (1 = vazio)
    const periodosCampo =
        obterPeriodoProposta().periodosCampo;


    let periodo = "";


    if(periodoInput){

        if(periodosCampo > 1){

            // 28 + 3, 30 + 2...: só a quantidade de períodos
            periodo =
                `${periodosCampo} PERIODOS`;

        }else if(isNaN(periodoInput)){

            periodo =
                periodoInput.toUpperCase();

        }else{

            const numero =
                Number(periodoInput);


            if(numero === 1){

                periodo =
                    "DIARIA";

            }else if(
                numero > 30 &&
                numero % 30 === 0
            ){

                periodo =
                    `${numero / 30} PERIODOS`;

            }else{

                periodo =
                    `${numero} DIAS`;
            }
        }
    }


    const hoje =
        formatarData(
            new Date()
        );


    // ==================================
    // OPORTUNIDADE
    // ==================================

    // só o cliente e a data: SG PINTURAS_09/12/2026
    if(nome){

        $("textoOportunidade").innerText =
            `${nome}_${hoje}`;

    }else{

        $("textoOportunidade").innerText = "";
    }


    // ==================================
    // ORÇAMENTO
    // ==================================

    if(
        nome &&
        equipamentos.length &&
        periodo &&
        cidade
    ){

        const modelosTexto =
            equipamentos
                .map(item => {

                    return (
                        item.quantidade > 1
                            ? `${item.quantidade} ${item.modelo}`
                            : item.modelo
                    );

                })
                .join(" + ");


        $("textoOrcamento").innerText =
            `${nome}_${modelosTexto}_${periodo}`;

    }else{

        $("textoOrcamento").innerText = "";
    }


    preencherValorTabela();
}


// ======================================
// COPIAR TEXTO
// ======================================

function copiarTexto(id){

    const texto =
        $(id)?.innerText.trim();


    if(!texto){

        return mostrarToast(
            id === "textoOportunidade"
                ? "Informe o nome do cliente"
                : "Preencha nome, equipamento, período e cidade",
            true
        );
    }


    copiar(texto, "Copiado");
}


// ======================================
// COPIAR FRETE E FATURAMENTO (botões de baixo)
// ======================================

// a mensagem do frete pelo ⚙️: com a locação complementar o frete vai no item
// (só a rota); sem ela, o frete pago à parte com os transportadores (status.js)
function copiarFrete(){

    gerarStatus(locacaoComplementarAtiva ? "FreteZOHOLocComp" : "FreteZOHO");
}


// a forma de pagamento, igual à da Proposta Zap (propostas-pagamento.js); o
// prazo padrão e o do cliente novo são regras comerciais: sem elas, avisa
function copiarFaturamento(){

    if(!regrasComerciaisCarregadas()) return mostrarToast(avisoSemRegrasComerciais(), true);

    copiar(textoFormaPagamento(), "Faturamento copiado");
}
