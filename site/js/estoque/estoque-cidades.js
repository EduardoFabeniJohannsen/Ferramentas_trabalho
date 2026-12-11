// ======================================
// ESTOQUE - A CIDADE DO ENDEREÇO DA OBRA
// ======================================
// O relatório do estoque traz o endereço da obra numa linha só, sem separar o bairro da cidade ("Av. Carlos Ely Castro, 100 - * CENTRO ITAJAI SC"). A cidade sai do fim do endereço, pela lista dos municípios de SC, PR e RS do IBGE: vale o nome mais comprido que fecha o endereço ("CENTRO BALNEARIO CAMBORIU" é Balneário Camboriú, não Camboriú). Com a UF errada no relatório, procura nas outras listas; com uma letra a mais ou a menos ("Bluemenau"), acha o parecido; fora das listas, fica a última palavra. Devolve também o endereço arrumado ("Av. Carlos Ely Castro, 100 - CENTRO, Itajaí/SC"). Usado pelo 📍 Nos clientes (estoque-obras-dados.js) e pela ficha do patrimônio.
//
// Os nomes vêm de servicodados.ibge.gov.br/api/v1/localidades/estados/{UF}/municipios
// (dezembro de 2026). Município novo: acrescente na linha da UF, em ordem.

const MUNICIPIOS_IBGE = {
    SC: "Abdon Batista|Abelardo Luz|Agrolândia|Agronômica|Água Doce|Águas de Chapecó|Águas Frias|Águas Mornas|Alfredo Wagner|Alto Bela Vista|Anchieta|Angelina|Anita Garibaldi|Anitápolis|Antônio Carlos|Apiúna|Arabutã|Araquari|Araranguá|Armazém|Arroio Trinta|Arvoredo|Ascurra|Atalanta|Aurora|Balneário Arroio do Silva|Balneário Barra do Sul|Balneário Camboriú|Balneário Gaivota|Balneário Piçarras|Balneário Rincão|Bandeirante|Barra Bonita|Barra Velha|Bela Vista do Toldo|Belmonte|Benedito Novo|Biguaçu|Blumenau|Bocaina do Sul|Bom Jardim da Serra|Bom Jesus|Bom Jesus do Oeste|Bom Retiro|Bombinhas|Botuverá|Braço do Norte|Braço do Trombudo|Brunópolis|Brusque|Caçador|Caibi|Calmon|Camboriú|Campo Alegre|Campo Belo do Sul|Campo Erê|Campos Novos|Canelinha|Canoinhas|Capão Alto|Capinzal|Capivari de Baixo|Catanduvas|Caxambu do Sul|Celso Ramos|Cerro Negro|Chapadão do Lageado|Chapecó|Cocal do Sul|Concórdia|Cordilheira Alta|Coronel Freitas|Coronel Martins|Correia Pinto|Corupá|Criciúma|Cunha Porã|Cunhataí|Curitibanos|Descanso|Dionísio Cerqueira|Dona Emma|Doutor Pedrinho|Entre Rios|Ermo|Erval Velho|Faxinal dos Guedes|Flor do Sertão|Florianópolis|Formosa do Sul|Forquilhinha|Fraiburgo|Frei Rogério|Galvão|Garopaba|Garuva|Gaspar|Governador Celso Ramos|Grão-Pará|Gravatal|Guabiruba|Guaraciaba|Guaramirim|Guarujá do Sul|Guatambú|Herval d'Oeste|Ibiam|Ibicaré|Ibirama|Içara|Ilhota|Imaruí|Imbituba|Imbuia|Indaial|Iomerê|Ipira|Iporã do Oeste|Ipuaçu|Ipumirim|Iraceminha|Irani|Irati|Irineópolis|Itá|Itaiópolis|Itajaí|Itapema|Itapiranga|Itapoá|Ituporanga|Jaborá|Jacinto Machado|Jaguaruna|Jaraguá do Sul|Jardinópolis|Joaçaba|Joinville|José Boiteux|Jupiá|Lacerdópolis|Lages|Laguna|Lajeado Grande|Laurentino|Lauro Müller|Lebon Régis|Leoberto Leal|Lindóia do Sul|Lontras|Luiz Alves|Luzerna|Macieira|Mafra|Major Gercino|Major Vieira|Maracajá|Maravilha|Marema|Massaranduba|Matos Costa|Meleiro|Mirim Doce|Modelo|Mondaí|Monte Carlo|Monte Castelo|Morro da Fumaça|Morro Grande|Navegantes|Nova Erechim|Nova Itaberaba|Nova Trento|Nova Veneza|Novo Horizonte|Orleans|Otacílio Costa|Ouro|Ouro Verde|Paial|Painel|Palhoça|Palma Sola|Palmeira|Palmitos|Papanduva|Paraíso|Passo de Torres|Passos Maia|Paulo Lopes|Pedras Grandes|Penha|Peritiba|Pescaria Brava|Petrolândia|Pinhalzinho|Pinheiro Preto|Piratuba|Planalto Alegre|Pomerode|Ponte Alta|Ponte Alta do Norte|Ponte Serrada|Porto Belo|Porto União|Pouso Redondo|Praia Grande|Presidente Castello Branco|Presidente Getúlio|Presidente Nereu|Princesa|Quilombo|Rancho Queimado|Rio das Antas|Rio do Campo|Rio do Oeste|Rio do Sul|Rio dos Cedros|Rio Fortuna|Rio Negrinho|Rio Rufino|Riqueza|Rodeio|Romelândia|Salete|Saltinho|Salto Veloso|Sangão|Santa Cecília|Santa Helena|Santa Rosa de Lima|Santa Rosa do Sul|Santa Terezinha|Santa Terezinha do Progresso|Santiago do Sul|Santo Amaro da Imperatriz|São Bento do Sul|São Bernardino|São Bonifácio|São Carlos|São Cristóvão do Sul|São Domingos|São Francisco do Sul|São João Batista|São João do Itaperiú|São João do Oeste|São João do Sul|São Joaquim|São José|São José do Cedro|São José do Cerrito|São Lourenço do Oeste|São Ludgero|São Martinho|São Miguel da Boa Vista|São Miguel do Oeste|São Pedro de Alcântara|Saudades|Schroeder|Seara|Serra Alta|Siderópolis|Sombrio|Sul Brasil|Taió|Tangará|Tigrinhos|Tijucas|Timbé do Sul|Timbó|Timbó Grande|Três Barras|Treviso|Treze de Maio|Treze Tílias|Trombudo Central|Tubarão|Tunápolis|Turvo|União do Oeste|Urubici|Urupema|Urussanga|Vargeão|Vargem|Vargem Bonita|Vidal Ramos|Videira|Vitor Meireles|Witmarsum|Xanxerê|Xavantina|Xaxim|Zortéa",
    PR: "Abatiá|Adrianópolis|Agudos do Sul|Almirante Tamandaré|Altamira do Paraná|Alto Paraíso|Alto Paraná|Alto Piquiri|Altônia|Alvorada do Sul|Amaporã|Ampére|Anahy|Andirá|Ângulo|Antonina|Antônio Olinto|Apucarana|Arapongas|Arapoti|Arapuã|Araruna|Araucária|Ariranha do Ivaí|Assaí|Assis Chateaubriand|Astorga|Atalaia|Balsa Nova|Bandeirantes|Barbosa Ferraz|Barra do Jacaré|Barracão|Bela Vista da Caroba|Bela Vista do Paraíso|Bituruna|Boa Esperança|Boa Esperança do Iguaçu|Boa Ventura de São Roque|Boa Vista da Aparecida|Bocaiúva do Sul|Bom Jesus do Sul|Bom Sucesso|Bom Sucesso do Sul|Borrazópolis|Braganey|Brasilândia do Sul|Cafeara|Cafelândia|Cafezal do Sul|Califórnia|Cambará|Cambé|Cambira|Campina da Lagoa|Campina do Simão|Campina Grande do Sul|Campo Bonito|Campo do Tenente|Campo Largo|Campo Magro|Campo Mourão|Cândido de Abreu|Candói|Cantagalo|Capanema|Capitão Leônidas Marques|Carambeí|Carlópolis|Cascavel|Castro|Catanduvas|Centenário do Sul|Cerro Azul|Céu Azul|Chopinzinho|Cianorte|Cidade Gaúcha|Clevelândia|Colombo|Colorado|Congonhinhas|Conselheiro Mairinck|Contenda|Corbélia|Cornélio Procópio|Coronel Domingos Soares|Coronel Vivida|Corumbataí do Sul|Cruz Machado|Cruzeiro do Iguaçu|Cruzeiro do Oeste|Cruzeiro do Sul|Cruzmaltina|Curitiba|Curiúva|Diamante D'Oeste|Diamante do Norte|Diamante do Sul|Dois Vizinhos|Douradina|Doutor Camargo|Doutor Ulysses|Enéas Marques|Engenheiro Beltrão|Entre Rios do Oeste|Esperança Nova|Espigão Alto do Iguaçu|Farol|Faxinal|Fazenda Rio Grande|Fênix|Fernandes Pinheiro|Figueira|Flor da Serra do Sul|Floraí|Floresta|Florestópolis|Flórida|Formosa do Oeste|Foz do Iguaçu|Foz do Jordão|Francisco Alves|Francisco Beltrão|General Carneiro|Godoy Moreira|Goioerê|Goioxim|Grandes Rios|Guaíra|Guairaçá|Guamiranga|Guapirama|Guaporema|Guaraci|Guaraniaçu|Guarapuava|Guaraqueçaba|Guaratuba|Honório Serpa|Ibaiti|Ibema|Ibiporã|Icaraíma|Iguaraçu|Iguatu|Imbaú|Imbituva|Inácio Martins|Inajá|Indianópolis|Ipiranga|Iporã|Iracema do Oeste|Irati|Iretama|Itaguajé|Itaipulândia|Itambaracá|Itambé|Itapejara d'Oeste|Itaperuçu|Itaúna do Sul|Ivaí|Ivaiporã|Ivaté|Ivatuba|Jaboti|Jacarezinho|Jaguapitã|Jaguariaíva|Jandaia do Sul|Janiópolis|Japira|Japurá|Jardim Alegre|Jardim Olinda|Jataizinho|Jesuítas|Joaquim Távora|Jundiaí do Sul|Juranda|Jussara|Kaloré|Lapa|Laranjal|Laranjeiras do Sul|Leópolis|Lidianópolis|Lindoeste|Loanda|Lobato|Londrina|Luiziana|Lunardelli|Lupionópolis|Mallet|Mamborê|Mandaguaçu|Mandaguari|Mandirituba|Manfrinópolis|Mangueirinha|Manoel Ribas|Marechal Cândido Rondon|Maria Helena|Marialva|Marilândia do Sul|Marilena|Mariluz|Maringá|Mariópolis|Maripá|Marmeleiro|Marquinho|Marumbi|Matelândia|Matinhos|Mato Rico|Mauá da Serra|Medianeira|Mercedes|Mirador|Miraselva|Missal|Moreira Sales|Morretes|Munhoz de Melo|Nossa Senhora das Graças|Nova Aliança do Ivaí|Nova América da Colina|Nova Aurora|Nova Cantu|Nova Esperança|Nova Esperança do Sudoeste|Nova Fátima|Nova Laranjeiras|Nova Londrina|Nova Olímpia|Nova Prata do Iguaçu|Nova Santa Bárbara|Nova Santa Rosa|Nova Tebas|Novo Itacolomi|Ortigueira|Ourizona|Ouro Verde do Oeste|Paiçandu|Palmas|Palmeira|Palmital|Palotina|Paraíso do Norte|Paranacity|Paranaguá|Paranapoema|Paranavaí|Pato Bragado|Pato Branco|Paula Freitas|Paulo Frontin|Peabiru|Perobal|Pérola|Pérola d'Oeste|Piên|Pinhais|Pinhal de São Bento|Pinhalão|Pinhão|Piraí do Sul|Piraquara|Pitanga|Pitangueiras|Planaltina do Paraná|Planalto|Ponta Grossa|Pontal do Paraná|Porecatu|Porto Amazonas|Porto Barreiro|Porto Rico|Porto Vitória|Prado Ferreira|Pranchita|Presidente Castelo Branco|Primeiro de Maio|Prudentópolis|Quarto Centenário|Quatiguá|Quatro Barras|Quatro Pontes|Quedas do Iguaçu|Querência do Norte|Quinta do Sol|Quitandinha|Ramilândia|Rancho Alegre|Rancho Alegre D'Oeste|Realeza|Rebouças|Renascença|Reserva|Reserva do Iguaçu|Ribeirão Claro|Ribeirão do Pinhal|Rio Azul|Rio Bom|Rio Bonito do Iguaçu|Rio Branco do Ivaí|Rio Branco do Sul|Rio Negro|Rolândia|Roncador|Rondon|Rosário do Ivaí|Sabáudia|Salgado Filho|Salto do Itararé|Salto do Lontra|Santa Amélia|Santa Cecília do Pavão|Santa Cruz de Monte Castelo|Santa Fé|Santa Helena|Santa Inês|Santa Isabel do Ivaí|Santa Izabel do Oeste|Santa Lúcia|Santa Maria do Oeste|Santa Mariana|Santa Mônica|Santa Tereza do Oeste|Santa Terezinha de Itaipu|Santana do Itararé|Santo Antônio da Platina|Santo Antônio do Caiuá|Santo Antônio do Paraíso|Santo Antônio do Sudoeste|Santo Inácio|São Carlos do Ivaí|São Jerônimo da Serra|São João|São João do Caiuá|São João do Ivaí|São João do Triunfo|São Jorge d'Oeste|São Jorge do Ivaí|São Jorge do Patrocínio|São José da Boa Vista|São José das Palmeiras|São José dos Pinhais|São Manoel do Paraná|São Mateus do Sul|São Miguel do Iguaçu|São Pedro do Iguaçu|São Pedro do Ivaí|São Pedro do Paraná|São Sebastião da Amoreira|São Tomé|Sapopema|Sarandi|Saudade do Iguaçu|Sengés|Serranópolis do Iguaçu|Sertaneja|Sertanópolis|Siqueira Campos|Sulina|Tamarana|Tamboara|Tapejara|Tapira|Teixeira Soares|Telêmaco Borba|Terra Boa|Terra Rica|Terra Roxa|Tibagi|Tijucas do Sul|Toledo|Tomazina|Três Barras do Paraná|Tunas do Paraná|Tuneiras do Oeste|Tupãssi|Turvo|Ubiratã|Umuarama|União da Vitória|Uniflor|Uraí|Ventania|Vera Cruz do Oeste|Verê|Virmond|Vitorino|Wenceslau Braz|Xambrê",
    RS: "Aceguá|Água Santa|Agudo|Ajuricaba|Alecrim|Alegrete|Alegria|Almirante Tamandaré do Sul|Alpestre|Alto Alegre|Alto Feliz|Alvorada|Amaral Ferrador|Ametista do Sul|André da Rocha|Anta Gorda|Antônio Prado|Arambaré|Araricá|Aratiba|Arroio do Meio|Arroio do Padre|Arroio do Sal|Arroio do Tigre|Arroio dos Ratos|Arroio Grande|Arvorezinha|Augusto Pestana|Áurea|Bagé|Balneário Pinhal|Barão|Barão de Cotegipe|Barão do Triunfo|Barra do Guarita|Barra do Quaraí|Barra do Ribeiro|Barra do Rio Azul|Barra Funda|Barracão|Barros Cassal|Benjamin Constant do Sul|Bento Gonçalves|Boa Vista das Missões|Boa Vista do Buricá|Boa Vista do Cadeado|Boa Vista do Incra|Boa Vista do Sul|Bom Jesus|Bom Princípio|Bom Progresso|Bom Retiro do Sul|Boqueirão do Leão|Bossoroca|Bozano|Braga|Brochier|Butiá|Caçapava do Sul|Cacequi|Cachoeira do Sul|Cachoeirinha|Cacique Doble|Caibaté|Caiçara|Camaquã|Camargo|Cambará do Sul|Campestre da Serra|Campina das Missões|Campinas do Sul|Campo Bom|Campo Novo|Campos Borges|Candelária|Cândido Godói|Candiota|Canela|Canguçu|Canoas|Canudos do Vale|Capão Bonito do Sul|Capão da Canoa|Capão do Cipó|Capão do Leão|Capela de Santana|Capitão|Capivari do Sul|Caraá|Carazinho|Carlos Barbosa|Carlos Gomes|Casca|Caseiros|Catuípe|Caxias do Sul|Centenário|Cerrito|Cerro Branco|Cerro Grande|Cerro Grande do Sul|Cerro Largo|Chapada|Charqueadas|Charrua|Chiapetta|Chuí|Chuvisca|Cidreira|Ciríaco|Colinas|Colorado|Condor|Constantina|Coqueiro Baixo|Coqueiros do Sul|Coronel Barros|Coronel Bicaco|Coronel Pilar|Cotiporã|Coxilha|Crissiumal|Cristal|Cristal do Sul|Cruz Alta|Cruzaltense|Cruzeiro do Sul|David Canabarro|Derrubadas|Dezesseis de Novembro|Dilermando de Aguiar|Dois Irmãos|Dois Irmãos das Missões|Dois Lajeados|Dom Feliciano|Dom Pedrito|Dom Pedro de Alcântara|Dona Francisca|Doutor Maurício Cardoso|Doutor Ricardo|Eldorado do Sul|Encantado|Encruzilhada do Sul|Engenho Velho|Entre Rios do Sul|Entre-Ijuís|Erebango|Erechim|Ernestina|Erval Grande|Erval Seco|Esmeralda|Esperança do Sul|Espumoso|Estação|Estância Velha|Esteio|Estrela|Estrela Velha|Eugênio de Castro|Fagundes Varela|Farroupilha|Faxinal do Soturno|Faxinalzinho|Fazenda Vilanova|Feliz|Flores da Cunha|Floriano Peixoto|Fontoura Xavier|Formigueiro|Forquetinha|Fortaleza dos Valos|Frederico Westphalen|Garibaldi|Garruchos|Gaurama|General Câmara|Gentil|Getúlio Vargas|Giruá|Glorinha|Gramado|Gramado dos Loureiros|Gramado Xavier|Gravataí|Guabiju|Guaíba|Guaporé|Guarani das Missões|Harmonia|Herval|Herveiras|Horizontina|Hulha Negra|Humaitá|Ibarama|Ibiaçá|Ibiraiaras|Ibirapuitã|Ibirubá|Igrejinha|Ijuí|Ilópolis|Imbé|Imigrante|Independência|Inhacorá|Ipê|Ipiranga do Sul|Iraí|Itaara|Itacurubi|Itapuca|Itaqui|Itati|Itatiba do Sul|Ivorá|Ivoti|Jaboticaba|Jacuizinho|Jacutinga|Jaguarão|Jaguari|Jaquirana|Jari|Jóia|Júlio de Castilhos|Lagoa Bonita do Sul|Lagoa dos Três Cantos|Lagoa Vermelha|Lagoão|Lajeado|Lajeado do Bugre|Lavras do Sul|Liberato Salzano|Lindolfo Collor|Linha Nova|Maçambará|Machadinho|Mampituba|Manoel Viana|Maquiné|Maratá|Marau|Marcelino Ramos|Mariana Pimentel|Mariano Moro|Marques de Souza|Mata|Mato Castelhano|Mato Leitão|Mato Queimado|Maximiliano de Almeida|Minas do Leão|Miraguaí|Montauri|Monte Alegre dos Campos|Monte Belo do Sul|Montenegro|Mormaço|Morrinhos do Sul|Morro Redondo|Morro Reuter|Mostardas|Muçum|Muitos Capões|Muliterno|Não-Me-Toque|Nicolau Vergueiro|Nonoai|Nova Alvorada|Nova Araçá|Nova Bassano|Nova Boa Vista|Nova Bréscia|Nova Candelária|Nova Esperança do Sul|Nova Hartz|Nova Pádua|Nova Palma|Nova Petrópolis|Nova Prata|Nova Ramada|Nova Roma do Sul|Nova Santa Rita|Novo Barreiro|Novo Cabrais|Novo Hamburgo|Novo Machado|Novo Tiradentes|Novo Xingu|Osório|Paim Filho|Palmares do Sul|Palmeira das Missões|Palmitinho|Panambi|Pantano Grande|Paraí|Paraíso do Sul|Pareci Novo|Parobé|Passa Sete|Passo do Sobrado|Passo Fundo|Paulo Bento|Paverama|Pedras Altas|Pedro Osório|Pejuçara|Pelotas|Picada Café|Pinhal|Pinhal da Serra|Pinhal Grande|Pinheirinho do Vale|Pinheiro Machado|Pinto Bandeira|Pirapó|Piratini|Planalto|Poço das Antas|Pontão|Ponte Preta|Portão|Porto Alegre|Porto Lucena|Porto Mauá|Porto Vera Cruz|Porto Xavier|Pouso Novo|Presidente Lucena|Progresso|Protásio Alves|Putinga|Quaraí|Quatro Irmãos|Quevedos|Quinze de Novembro|Redentora|Relvado|Restinga Sêca|Rio dos Índios|Rio Grande|Rio Pardo|Riozinho|Roca Sales|Rodeio Bonito|Rolador|Rolante|Ronda Alta|Rondinha|Roque Gonzales|Rosário do Sul|Sagrada Família|Saldanha Marinho|Salto do Jacuí|Salvador das Missões|Salvador do Sul|Sananduva|Sant'Ana do Livramento|Santa Bárbara do Sul|Santa Cecília do Sul|Santa Clara do Sul|Santa Cruz do Sul|Santa Margarida do Sul|Santa Maria|Santa Maria do Herval|Santa Rosa|Santa Tereza|Santa Vitória do Palmar|Santana da Boa Vista|Santiago|Santo Ângelo|Santo Antônio da Patrulha|Santo Antônio das Missões|Santo Antônio do Palma|Santo Antônio do Planalto|Santo Augusto|Santo Cristo|Santo Expedito do Sul|São Borja|São Domingos do Sul|São Francisco de Assis|São Francisco de Paula|São Gabriel|São Jerônimo|São João da Urtiga|São João do Polêsine|São Jorge|São José das Missões|São José do Herval|São José do Hortêncio|São José do Inhacorá|São José do Norte|São José do Ouro|São José do Sul|São José dos Ausentes|São Leopoldo|São Lourenço do Sul|São Luiz Gonzaga|São Marcos|São Martinho|São Martinho da Serra|São Miguel das Missões|São Nicolau|São Paulo das Missões|São Pedro da Serra|São Pedro das Missões|São Pedro do Butiá|São Pedro do Sul|São Sebastião do Caí|São Sepé|São Valentim|São Valentim do Sul|São Valério do Sul|São Vendelino|São Vicente do Sul|Sapiranga|Sapucaia do Sul|Sarandi|Seberi|Sede Nova|Segredo|Selbach|Senador Salgado Filho|Sentinela do Sul|Serafina Corrêa|Sério|Sertão|Sertão Santana|Sete de Setembro|Severiano de Almeida|Silveira Martins|Sinimbu|Sobradinho|Soledade|Tabaí|Tapejara|Tapera|Tapes|Taquara|Taquari|Taquaruçu do Sul|Tavares|Tenente Portela|Terra de Areia|Teutônia|Tio Hugo|Tiradentes do Sul|Toropi|Torres|Tramandaí|Travesseiro|Três Arroios|Três Cachoeiras|Três Coroas|Três de Maio|Três Forquilhas|Três Palmeiras|Três Passos|Trindade do Sul|Triunfo|Tucunduva|Tunas|Tupanci do Sul|Tupanciretã|Tupandi|Tuparendi|Turuçu|Ubiretama|União da Serra|Unistalda|Uruguaiana|Vacaria|Vale do Sol|Vale Real|Vale Verde|Vanini|Venâncio Aires|Vera Cruz|Veranópolis|Vespasiano Corrêa|Viadutos|Viamão|Vicente Dutra|Victor Graeff|Vila Flores|Vila Lângaro|Vila Maria|Vila Nova do Sul|Vista Alegre|Vista Alegre do Prata|Vista Gaúcha|Vitória das Missões|Westfália|Xangri-lá"
};

const UFS_BRASIL = new Set([
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
    "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"
]);

// o nome de município mais comprido tem 5 palavras ("Santa Terezinha do Progresso")
const MAX_PALAVRAS_MUNICIPIO = 5;

// nome comparável -> nome certo, por UF (montado na primeira vez que precisa)
let municipiosDaUF = null;


// para comparar nomes: maiúsculas, sem acento, só letras e números ("Herval d'Oeste" ->
// "HERVAL DOESTE"; "Grão-Pará" -> "GRAO PARA")
function chaveSemAcento(texto){

    return semAcento(String(texto || ""))
        .toUpperCase()
        .replace(/['’`´]/g, "")
        .replace(/[^A-Z0-9]+/g, " ")
        .trim();
}


function listasDeMunicipios(){

    if(municipiosDaUF) return municipiosDaUF;

    municipiosDaUF = {};

    Object.entries(MUNICIPIOS_IBGE).forEach(([uf, nomes]) => {

        municipiosDaUF[uf] = new Map(nomes.split("|").map(nome => [chaveSemAcento(nome), nome]));
    });

    return municipiosDaUF;
}


// uma letra a mais, a menos ou trocada ("BLUEMENAU" e "BLUMENAU")
function quaseIgual(a, b){

    if(Math.abs(a.length - b.length) > 1) return false;

    let i = 0;

    let j = 0;

    let diferencas = 0;

    while(i < a.length && j < b.length){

        if(a[i] === b[j]){

            i++;

            j++;

            continue;
        }

        if(++diferencas > 1) return false;

        if(a.length > b.length) i++;

        else if(b.length > a.length) j++;

        else{

            i++;

            j++;
        }
    }

    return diferencas + (a.length - i) + (b.length - j) <= 1;
}


// o município que fecha as palavras (chaves = as palavras já comparáveis): { nome, uf,
// palavras } ou null. Primeiro a UF do endereço, depois as outras (a do relatório pode estar
// errada); por último, o parecido com a última palavra
function procurarMunicipio(chaves, uf){

    const listas = listasDeMunicipios();

    const ufs = [uf, ...Object.keys(listas).filter(outra => outra !== uf)].filter(sigla => listas[sigla]);

    for(const sigla of ufs){

        for(let n = Math.min(MAX_PALAVRAS_MUNICIPIO, chaves.length); n >= 1; n--){

            const nome = listas[sigla].get(chaves.slice(-n).join(" "));

            if(nome) return { nome, uf: sigla, palavras: n };
        }
    }

    const ultima = chaves[chaves.length - 1] || "";

    if(ultima.length < 6) return null;

    for(const sigla of ufs){

        for(const [chave, nome] of listas[sigla]){

            if(!chave.includes(" ") && quaseIgual(chave, ultima)) return { nome, uf: sigla, palavras: 1 };
        }
    }

    return null;
}


// "Dalçóquio,, 5550" -> "Dalçóquio, 5550"; "100 - * CENTRO" -> "100 - CENTRO" (o Sisloc põe
// "*" ou "." no complemento vazio)
function limparEnderecoObra(texto){

    return String(texto || "")
        .replace(/\s+/g, " ")
        .replace(/\s*,(?:\s*,)+/g, ",")
        .replace(/\s-\s(?:[*.]+\s)+/g, " - ")
        .trim();
}


// { cidade, uf, resto, texto }: "Av. Carlos Ely Castro, 100 - * CENTRO ITAJAI SC" ->
// cidade "Itajaí", uf "SC", resto "Av. Carlos Ely Castro, 100 - CENTRO" e o texto arrumado
// "Av. Carlos Ely Castro, 100 - CENTRO, Itajaí/SC". Sem cidade achada: cidade "" e o texto limpo
function partesEnderecoObra(endereco){

    const limpo = limparEnderecoObra(endereco);

    const fim = limpo.match(/^(.*?)[\s,\/-]+([A-Za-z]{2})\.?$/);

    const ufDoTexto = fim && UFS_BRASIL.has(fim[2].toUpperCase()) ? fim[2].toUpperCase() : "";

    const palavras = (ufDoTexto ? fim[1] : limpo).split(" ").filter(Boolean);

    // só as palavras com letras contam para o nome (o "-" e o "S/N" não atrapalham)
    const comLetras =
        palavras
            .map((palavra, indice) => ({ chave: chaveSemAcento(palavra), indice }))
            .filter(({ chave }) => /[A-Z]/.test(chave) && !/\d/.test(chave));

    const achado = procurarMunicipio(comLetras.map(({ chave }) => chave), ufDoTexto);

    // fora das listas: a última palavra, se o endereço termina na UF ("... Bairro CIDADE SC")
    const ultima = !achado && ufDoTexto ? comLetras[comLetras.length - 1] : null;

    if(!achado && !ultima) return { cidade: "", uf: ufDoTexto, resto: limpo, texto: limpo };

    const inicio = achado ? comLetras[comLetras.length - achado.palavras].indice : ultima.indice;

    const cidade =
        achado
            ? achado.nome
            : palavras[inicio].charAt(0).toUpperCase() + palavras[inicio].slice(1).toLowerCase();

    const uf = achado ? achado.uf : ufDoTexto;

    const resto = palavras.slice(0, inicio).join(" ").replace(/[\s,-]+$/, "");

    return { cidade, uf, resto, texto: [resto, `${cidade}/${uf}`].filter(Boolean).join(", ") };
}
