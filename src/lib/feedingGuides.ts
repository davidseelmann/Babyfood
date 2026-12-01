import type { FeedingGuide, GuideCategory } from '../types/recipe';

export const GUIDE_CATEGORY_LABELS: Record<GuideCategory, string> = {
  seguranca: 'Segurança',
  progressao: 'Cortes & Fases',
  nutricao: 'Nutrição & Alergénios',
  cozinha: 'Cozinha em Família',
};

export const FEEDING_GUIDES: FeedingGuide[] = [
  {
    id: 'prontidao-postura-rotina',
    title: 'Sinais de Prontidão, Postura 90-90-90 & Rotina Diária',
    subtitle: 'Como saber se o bebé está pronto aos ~6 meses, montar a cadeira de forma segura e estruturar horários sem stress.',
    category: 'seguranca',
    ageRange: '6–12 meses',
    readMinutes: 5,
    summary:
      'A diversificação alimentar começa por volta dos 6 meses, quando o bebé reúne todos os sinais motores de prontidão. Uma postura estável (regra 90-90-90) é a base para uma deglutição segura.',
    keyTakeaways: [
      'Aguarde pelos 4 sinais de prontidão em simultâneo (nunca apenas pela idade ou por olhar para a comida).',
      'Regra 90-90-90 na cadeira: costas direitas (90°), ancas (90°) e joelhos apoiados num pousa-pés firme (90°).',
      'Até aos 12 meses, o leite materno ou fórmula continua a ser o alimento principal; a comida sólida complementa e ensina.',
      'Ofereça 30–60 ml de água num copo aberto ou com palhinha durante as refeições desde os 6 meses.',
    ],
    sections: [
      {
        heading: '1. Os 4 Sinais de Prontidão (Obrigatórios)',
        body: 'Segundo a DGS e a ESPGHAN, a introdução de sólidos deve ocorrer perto dos 6 meses (nunca antes das 17 semanas nem depois das 26 semanas) apenas quando o bebé mostra maturidade motora:',
        bullets: [
          'Controlo firme da cabeça e pescoço sem tombar para a frente ou para os lados.',
          'Consegue manter-se sentado com apoio mínimo (não precisa de sentar sozinho no chão, mas tem de ficar ereto na cadeira sem escorregar).',
          'Coordenação olho-mão-boca: agarra objetos com firmeza e leva-os intencionalmente à boca.',
          'Diminuição do reflexo de extrusão da língua (deixa de empurrar automaticamente tudo para fora da boca) e interesse ativo pelos alimentos.',
        ],
        callout: {
          tone: 'warning',
          title: 'Atenção à posição reclinada',
          text: 'Nunca alimente o bebé numa espreguiçadeira, ovo ou cadeira reclinada. O tronco deve estar vertical (90°) para que a gravidade e a tosse funcionem corretamente.',
        },
      },
      {
        heading: '2. Regra 90-90-90 na Cadeira da Papa',
        body: 'O suporte plantar (pés apoiados) dá estabilidade ao core e aumenta drasticamente a força da tosse e o controlo mandibular:',
        bullets: [
          'Ancas bem encostadas atrás formando um ângulo de 90° com o tronco.',
          'Joelhos dobrados a 90° na borda do assento.',
          'Pés totalmente apoiados numa base rígida a 90° (se a cadeira não tiver pousa-pés, adicione uma barra ajustável).',
          'Tabuleiro à altura intermédia entre o umbigo e o peito, permitindo pousar os cotovelos confortavelmente.',
        ],
      },
      {
        heading: '3. Evolução Natural do Número de Refeições',
        body: 'Respeite o ritmo do bebé. Nos primeiros meses o objetivo principal é exposição a sabores, texturas, ferro e alergénios — não esvaziar pratos:',
        bullets: [
          '6–7 meses: 1 refeição por dia (idealmente de manhã ou ao almoço, 30–60 min após o leite, quando está bem-disposto).',
          '8–9 meses: 2 refeições por dia (ex. pequeno-almoço + almoço ou jantar em família).',
          '10–11 meses: 3 refeições estruturadas por dia, com maior diversidade de texturas.',
          '12+ meses: 3 refeições principais + 2 lanches; os alimentos sólidos passam gradualmente a ser a principal fonte calórica.',
        ],
        callout: {
          tone: 'tip',
          title: 'Dica prática para o leite',
          text: 'Dos 6 aos 9 meses ofereça leite 30–45 min antes dos sólidos para o bebé não chegar frustrado de fome. A partir dos 10–12 meses comece a inverter gradualmente, dando sólidos primeiro.',
        },
      },
      {
        heading: '4. Hidratação & Copo Aberto',
        body: 'Introduza água potável (ou fervida e arrefecida se indicado pelo pediatra) assim que iniciar sólidos:',
        bullets: [
          '6–12 meses: cerca de 60–120 ml de água por dia, em pequenos goles às refeições (nunca substituir mamadas por água).',
          'Prefira um copo aberto pequeno e pesado (silicone ou vidro resistente) ou copo com palhinha curta sem válvula — evita cáries e fortalece a musculatura oral.',
          'Evite sumos de fruta (mesmo 100% naturais), chás açucarados e bebidas vegetais como substituto do leite no 1.º ano.',
        ],
      },
    ],
    sources: [
      'DGS Portugal — Alimentação Saudável dos 0 aos 6 Anos (PNPAS)',
      'ESPGHAN Complementary Feeding Guidelines',
      'OMS — Guiding Principles for Complementary Feeding',
    ],
  },
  {
    id: 'cortes-texturas-progressao',
    title: 'Cortes Seguros, Teste do Dedo & Progressão de Texturas',
    subtitle: 'Guia visual completo dos 6 meses aos 4+ anos: da pega palmar à pega em pinça, talheres e prato familiar.',
    category: 'progressao',
    ageRange: '6m – 4+ anos',
    readMinutes: 6,
    summary:
      'O formato certo muda conforme a motricidade fina evolui. Aos 6–9 meses, pedaços maiores e macios são mais seguros que cubos pequenos; aos 9–12 meses, a pega em pinça abre porta a pedaços de 1 cm.',
    keyTakeaways: [
      'Aplique sempre o Teste do Dedo: se o alimento não esmagar facilmente entre o polegar e o indicador, está demasiado rijo para um bebé.',
      '6–9 meses (pega palmar): tiras do comprimento e largura de 2 dedos adultos que sobressaem da mão fechada.',
      '9–12 meses (pega em pinça): cubos macios de 1 cm, lascas húmidas e redondos sempre em quartos ou achatados.',
      'Não adie texturas além dos 9–10 meses: atrasar grumos e sólidos macios aumenta a seletividade alimentar após 1 ano.',
    ],
    cutShapes: [
      {
        shape: 'finger-strip',
        ageLabel: '6–9 meses (Pega palmar)',
        examples: 'Batata-doce assada, omelete dobrada, pão ligeiramente tostado, tiras de curgete ou pera bem madura.',
      },
      {
        shape: 'fork-mash',
        ageLabel: '6–10 meses (Colher pré-carregada)',
        examples: 'Sopa espessa, papas de aveia, puré rústico com azeite cru, lentilhas vermelhas cremosas, abacate esmagado.',
      },
      {
        shape: 'flaked-fine',
        ageLabel: '6–12 meses (Peixe & Carnes desfiadas)',
        examples: 'Salmão, pescada ou bacalhau em lascas húmidas verificadas dedo a dedo; frango/vitela estufada bem desfiada em molho.',
      },
      {
        shape: 'pincer-dice',
        ageLabel: '9–24 meses (Pega em pinça)',
        examples: 'Cubos macios de 1 cm de abóbora, batata, queijo fresco, almôndegas partidas, massa cortada.',
      },
      {
        shape: 'quartered-lengthwise',
        ageLabel: '6m – 4 anos (Redondos firmes)',
        examples: 'Uvas, tomate-cereja, cerejas sem caroço, salsichas (evitar <3a) — sempre cortados em 4 ao comprido.',
      },
      {
        shape: 'smashed-flat',
        ageLabel: '6–18 meses (Pequenos redondos)',
        examples: 'Mirtilos, grão-de-bico, ervilhas, feijão e milho doce — esmagados com garfo para perderem o formato esférico.',
      },
    ],
    sections: [
      {
        heading: '1. O Teste do Dedo (Squish Test)',
        body: 'Antes de colocar qualquer legume, fruta ou carne no tabuleiro do bebé, aperte-o entre as pontas do polegar e do indicador (simulando a força das gengivas):',
        bullets: [
          'Seguro: cede e desfaz-se suavemente com pressão ligeira sem partir em lascas duras.',
          'Demasiado firme: se resiste ou estala (ex. cenoura pouco cozida, maçã crua), cozinhe mais 5–8 minutos a vapor/forno ou rale muito fino.',
          'Alimentos escorregadios (abacate, manga, banana): deixe parte da casca limpa numa ponta ou envolva em aveia fina, coco ralado ou sementes de cânhamo para melhorar a aderência.',
        ],
      },
      {
        heading: '2. Progressão Detalhada por Faixa Etária',
        body: 'Os bebés não precisam de dentes molares para mastigar alimentos macios — as gengivas são firmes e eficazes quando o corte é adequado:',
        bullets: [
          '6–9 meses: Combine purés texturizados / colheres pré-carregadas com tiras macias (tamanho de 2 dedos). Evite pão branco mole (faz pasta no céu da boca — toste ligeiramente e corte em tiras ou embeba em açorda/ovo).',
          '9–12 meses: Surge a pega em pinça (polegar + indicador). Reduza tiras para cubos de ~1 cm, lascas de peixe, leguminosas achatadas e massas pequenas bem cozidas.',
          '12–24 meses: Transição para o prato da família com garfo de pontas arredondadas e colher. Mantenha redondos em quartos (uvas, tomate-cereja) e evite frutos secos inteiros.',
          '2–4 anos: Cortes à medida da criança, introdução gradual de crus mais macios (pepino fino, tomate em quartos), mantendo vigilância com uvas inteiras, pipocas e frutos secos inteiros até aos 4–5 anos.',
        ],
      },
      {
        heading: '3. BLW, Purés ou Método Misto?',
        body: 'Não existe uma única abordagem correta. O método misto (sopa/papa à colher + alimentos macios à mão na mesma refeição ou ao longo do dia) é muito popular em Portugal e combina o melhor dos dois mundos:',
        bullets: [
          'Na colher, deixe o bebé segurar uma segunda colher ou pré-carregue a colher para que leve à boca autonomamente.',
          'Nunca force a colher contra os lábios fechados nem raspe o queixo a cada segundo — respeite o sinal de boca aberta.',
          'A partir dos 8–9 meses, deixe os purés progressivamente mais grossos e esmagados a garfo (menos liquidificados).',
        ],
      },
    ],
    sources: [
      'Solid Starts — Food Sizes & Shapes Guide',
      'DGS Portugal — Manual de Alimentação em Creches',
      'AAP — Starting Solid Foods & Texture Progression',
    ],
  },
  {
    id: 'reflexo-vomito-engasgamento',
    title: 'Reflexo de Vómito vs. Engasgamento & Top 10 Riscos',
    subtitle: 'Aprenda a distinguir o reflexo protetor normal de uma emergência real e saiba neutralizar os 10 maiores riscos.',
    category: 'seguranca',
    ageRange: '6m – 4+ anos',
    readMinutes: 6,
    summary:
      'O reflexo de vómito (gagging) é barulhento, frequente e protetor nos primeiros meses. O engasgamento verdadeiro é silencioso e exige atuação imediata. Conhecer a diferença reduz o medo à mesa.',
    keyTakeaways: [
      'Reflexo de vómito = barulhento (tosse, ânsia, olhos lacrimejantes, cara vermelha) -> mantenha a calma e NÃO interfira.',
      'Engasgamento = silencioso ou guincho agudo, incapacidade de tossir/chorar, lábios azulados/pálidos -> emergência imediata.',
      'NUNCA faça "varrimento cego" com o dedo na boca do bebé: pode empurrar o alimento mais fundo para a via aérea.',
      'Neutralize sempre os 10 alimentos de alto risco alterando a forma (em quartos, achatados, cozinhados, diluídos ou evitados).',
    ],
    comparisonTable: {
      leftHeader: 'Reflexo de Vómito (Normal)',
      rightHeader: 'Engasgamento (Emergência)',
      rows: [
        {
          topic: 'Som',
          left: 'Barulhento: tosse forte, som de ânsia, choro possível.',
          right: 'Silencioso, tosse inaudível ou ruído agudo/estridente.',
        },
        {
          topic: 'Cor do rosto',
          left: 'Face avermelhada pelo esforço; recupera cor normal em segundos.',
          right: 'Palidez acinzentada ou tom azulado à volta dos lábios e nariz.',
        },
        {
          topic: 'Comportamento',
          left: 'Empurra a língua para a frente, cospe o pedaço e continua.',
          right: 'Olhar de pânico, incapacidade de respirar, esforço no peito.',
        },
        {
          topic: 'O que fazer',
          left: 'Ficar calmo, sorrir, dar tempo (não gritar nem tirar da cadeira de repente).',
          right: 'Retirar da cadeira imediatamente, iniciar manobras de desobstrução e ligar 112.',
        },
      ],
    },
    sections: [
      {
        heading: '1. Porquê acontece tanto o Reflexo de Vómito aos 6–8 meses?',
        body: 'Nos bebés pequenos, o ponto que dispara o reflexo de vómito está muito mais à frente na língua do que nos adultos. É um mecanismo de defesa genial que empurra comida mal mastigada para a frente antes de chegar à garganta:',
        bullets: [
          'Com a prática de explorar alimentos seguros, o reflexo recua naturalmente para a parte posterior da língua.',
          'Se o adulto entra em pânico ou grita, o bebé pode inspirar bruscamente de susto — manter a voz serena protege-o.',
          'Se o bebé cuspir o pedaço no tabuleiro, deixe-o explorar novamente sem dramatizar.',
        ],
      },
      {
        heading: '2. Os 10 Alimentos de Maior Risco & Como Adaptar',
        body: 'Estes alimentos concentram a grande maioria dos incidentes pediátricos até aos 4 anos. A forma de corte é inegociável:',
        bullets: [
          '1. Uvas e tomate-cereja: SEMPRE cortados em quartos ao comprido (nunca inteiros nem apenas ao meio) até aos 4 anos.',
          '2. Mirtilos, grão-de-bico e ervilhas: SEMPRE esmagados/achatados com garfo dos 6 aos 18 meses.',
          '3. Cenoura e maçã cruas: NUNCA em palitos crus <3–4 anos; cozinhe até desfazerem entre dois dedos ou rale finamente.',
          '4. Frutos secos inteiros e sementes grandes: NUNCA inteiros até aos 4–5 anos; ofereça apenas em farinha fina ou manteiga bem diluída.',
          '5. Manteigas de frutos secos (amendoim, amêndoa, tahini): NUNCA puras à colher (pegam-se ao palato); dilua sempre em água morna, iogurte ou papa.',
          '6. Pipocas: Evitar totalmente até aos 4–5 anos (cascas leves que podem ser aspiradas para os pulmões).',
          '7. Salsichas e enchidos: Evitar pelo sal e aditivos; se servidos a crianças mais velhas, cortar sempre em tiras compridas finas, nunca em rodelas.',
          '8. Pão muito fofo/húmido (tipo pão de forma): Pode formar uma bola pastosa; prefira pão de mistura/massa mãe ligeiramente tostado.',
          '9. Carnes secas ou fibrosas (peito de frango seco, bife grelhado rijo): Prefira coxa de frango, estufados húmidos, picados macios ou tiras desfiadas em molho.',
          '10. Queijo em cubos duros/elásticos (ex. mozzarella em bola inteira): Rale fino, derreta em pratos mornos ou corte queijo fresco muito macio.',
        ],
        callout: {
          tone: 'warning',
          title: 'Formação em Primeiros Socorros Pediátricos',
          text: 'Recomendamos vivamente que ambos os cuidadores façam um breve curso prático de Suporte Básico de Vida Pediátrico (INEM / Cruz Vermelha) antes dos 6 meses. Nunca deixe uma criança a comer sem supervisão visual direta ou a andar/correr.',
        },
      },
    ],
    sources: [
      'Solid Starts — Gagging vs. Choking & High-Risk Foods',
      'APSI Portugal — Prevenção de Engasgamento Infantil',
      'AAP Policy on Prevention of Choking Among Children',
    ],
  },
  {
    id: 'alergenos-protocolo-completo',
    title: 'Protocolo Completo dos 9 Principais Alergénios',
    subtitle: 'Introdução precoce entre os 6 e os 12 meses, regra das 3 exposições, doses de manutenção e sinais de alerta.',
    category: 'nutricao',
    ageRange: '6–12 meses',
    readMinutes: 6,
    summary:
      'A evidência científica atual (estudos LEAP/EAT, ESPGHAN e DGS) confirma que introduzir alergénios cedo — a partir dos 6 meses e de forma regular — ajuda a treinar o sistema imunitário e reduz o risco de alergia.',
    keyTakeaways: [
      'Os 9 principais alergénios: Leite, Ovo, Amendoim, Frutos de Casca Rija, Peixe, Marisco, Soja, Trigo/Glúten e Sésamo.',
      'Introduza 1 alergénio novo de cada vez, idealmente de manhã ou ao almoço, para poder observar durante 2–4 horas.',
      'Faça 3 exposições em dias diferentes e depois mantenha o alimento na ementa 2x/semana para sustentar a tolerância.',
      'Em bebés com eczema grave ou alergia já diagnosticada (ex. APLV/ovo), alinhe o plano com o pediatra antes do amendoim/ovo.',
    ],
    sections: [
      {
        heading: '1. Passo a Passo para Introduzir Cada Alergénio',
        body: 'Não precisa de atrasar semanas entre legumes/frutas comuns, mas para os 9 alergénios principais siga este ritmo tranquilo:',
        bullets: [
          'Dia 1 (Micro-dose): Ofereça ¼ a ½ colher de chá misturada num alimento já testado (papa, puré, iogurte) de manhã ou ao almoço.',
          'Observação: Observe a pele, lábios, respiração e comportamento nas 2 horas seguintes (a maioria das reações IgE ocorre em minutos a 2h).',
          'Dia 2 e Dia 3: Aumente gradualmente para 1 colher de chá se não houve reação. Registe cada exposição no separador "100 Alimentos".',
          'Manutenção (Crucial!): Uma vez tolerado, inclua esse alergénio 2 a 3 vezes por semana (ex. manteiga de amendoim na papa, tahini no húmus, ovo em omelete/queques).',
        ],
      },
      {
        heading: '2. Como Preparar Cada um dos 9 Alergénios em Segurança',
        body: 'Adapte sempre a textura à idade do bebé:',
        bullets: [
          'Ovo: SEMPRE bem cozinhado (gema e clara totalmente sólidas — omelete em tiras, ovo cozido esmagado em abacate ou em queques).',
          'Amendoim & Frutos de Casca Rija (amêndoa, caju, noz, avelã): 100% fruta sem sal/açúcar, SEMPRE diluído em água morna/papa/iogurte ou em farinha fina dentro de bolos/papas.',
          'Sésamo: ½ c. chá de tahini diluído com água morna e limão ou em húmus caseiro sem sal.',
          'Lacticínios: Iogurte natural gordo sem açúcar, requeijão ou queijo fresco sem sal a partir dos 6m (leite de vaca como bebida só aos 12m+).',
          'Trigo / Glúten: Massa penne bem cozida, pão de mistura tostado em tiras, cuscuz ou papas de aveia/trigo.',
          'Peixe & Marisco: Pescada, salmão ou bacalhau demolhado em lascas sem espinhas; camarão bem cozinhado e picado muito finamente em pataniscas ou arroz.',
          'Soja: Tofu macio cozido a vapor em tiras ou edamame sem vagem esmagado em pasta (evite molho de soja pelo excesso de sal).',
        ],
      },
      {
        heading: '3. Reação Leve vs. Sinais de Emergência (Anafilaxia)',
        body: 'Distinguir irritação de contacto (comum com tomate, morango, citrinos ou canela à volta da boca) de uma reação alérgica real:',
        bullets: [
          'Irritação de contacto (não alérgica): vermelhidão leve apenas onde o alimento tocou na pele, sem comichão nem inchaço; desaparece em 30–60 min após lavar com água.',
          'Reação leve a moderada: urticária localizada (manchas/babas com relevo), comichão, vómito isolado — pare o alimento, fotografe e contacte o pediatra ou SNS 24 (808 24 24 24).',
          'EMERGÊNCIA (Ligue 112 imediatamente): envolvimento de 2 ou mais sistemas (ex. urticária + vómitos), inchaço dos lábios/língua/olhos, tosse persistente, pieira, dificuldade em respirar, palidez súbita ou prostração.',
        ],
        callout: {
          tone: 'info',
          title: 'Dica de preparação de pele',
          text: 'Em bebés com pele sensível, aplicar uma camada fina de creme barreira à volta da boca antes de alimentos ácidos (tomate, laranja, iogurte) evita falsas manchas de irritação.',
        },
      },
    ],
    sources: [
      'EAACI & ESPGHAN — Early Allergen Introduction Consensus',
      'Solid Starts — Introducing Top Allergens to Babies',
      'DGS Portugal — Diversificação Alimentar',
    ],
  },
  {
    id: 'nutricao-ferro-gorduras-peixe',
    title: 'Nutrição Essencial: Ferro + Vitamina C, Gorduras Boas & Peixe',
    subtitle: 'Os nutrientes críticos dos 6 aos 24 meses e as combinações práticas que multiplicam a absorção no prato.',
    category: 'nutricao',
    ageRange: '6–24+ meses',
    readMinutes: 5,
    summary:
      'Aos 6 meses as reservas de ferro acumuladas na gravidez começam a esgotar-se e o cérebro cresce a ritmo recorde. Foque cada refeição principal em: 1 fonte de ferro + 1 fonte de vitamina C + 1 gordura boa.',
    keyTakeaways: [
      'Sirva um alimento rico em ferro em quase todas as refeições principais (carne, peixe, ovo, lentilhas, feijão, grão, aveia).',
      'Combine sempre ferro vegetal com Vitamina C (limão, laranja, tomate, pimento, brócolos, morango, kiwi) para triplicar a absorção.',
      'Não restrinja gorduras saudáveis antes dos 2 anos: adicione 1 c. chá de azeite virgem extra em cru à sopa/prato (DGS).',
      'Escolha peixes baixos em mercúrio (salmão, pescada, bacalhau demolhado, sardinha, dourada, tamboril) 2–3x/semana.',
    ],
    comparisonTable: {
      leftHeader: 'Fonte de Ferro (No Prato)',
      rightHeader: 'Parceiro de Vitamina C (Absorção)',
      rows: [
        {
          topic: 'Lentilhas vermelhas / verdes',
          left: 'Bolonhesa, caril suave, estufado ou creme de sopa.',
          right: 'Tomate triturado, pimento vermelho assado ou gotas de limão.',
        },
        {
          topic: 'Grão-de-bico & Feijão',
          left: 'Estufado com abóbora, húmus ou falafel de forno.',
          right: 'Sumo de limão no húmus, brócolos ou laranja de sobremesa.',
        },
        {
          topic: 'Aveia & Sementes',
          left: 'Papas de aveia, panquecas, queques ou sementes de cânhamo/chia.',
          right: 'Mirtilos esmagados, framboesas, manga, kiwi ou morango.',
        },
        {
          topic: 'Carnes & Peixes (Ferro Heme)',
          left: 'Vitela, borrego, peru, coxa de frango, salmão, pescada.',
          right: 'Já tem alta absorção; melhora ainda mais com legumes ricos em Vit. C.',
        },
      ],
    },
    sections: [
      {
        heading: '1. Gorduras Saudáveis para o Cérebro (0–24 meses)',
        body: 'Cerca de 50% das calorias do bebé devem provir de gorduras de alta qualidade para mielinização cerebral e absorção de vitaminas A, D, E e K:',
        bullets: [
          'Azeite virgem extra português: adicione 1 colher de chá em cru sobre a sopa ou legumes cozidos (recomendação oficial da DGS).',
          'Ómega-3 (DHA/EPA): salmão, cavala pequena, sardinha sem espinhas, sementes de chia hidratadas, linhaça moída, sementes de cânhamo e noz moída.',
          'Lacticínios gordos naturais: iogurte grego natural gordo (sem açúcar), requeijão e manteiga sem sal em pequenas quantidades (nunca versões magras ou "light" para bebés!).',
        ],
      },
      {
        heading: '2. Guia de Peixe Seguro & Mercúrio',
        body: 'Portugal tem excelente tradição de peixe — escolha espécies ricas em ómega-3 e pobres em metais pesados:',
        bullets: [
          'Excelentes (2–3x/semana): salmão, pescada, bacalhau bem demolhado, dourada, robalo, linguado, sardinha, cavala pequena, tamboril e solha.',
          'Com moderação (máx. 1x/semana): atum em conserva ao natural com baixo sal (preferir atum listado / skipjack).',
          'Evitar em bebés e grávidas: peixe-espada-preto, espadarte, cação/tintura, tamboril muito grande ou atum rabilho (elevado teor de mercúrio).',
        ],
      },
      {
        heading: '3. Cálcio & Leite de Vaca',
        body: 'Embora iogurte e queijo baixo em sal possam ser usados na cozinha desde os 6 meses, o leite de vaca inteiro como bebida principal deve esperar pelos 12 meses:',
        bullets: [
          'Antes dos 12 meses, excesso de proteína/cálcio do leite de vaca sobrecarrega os rins imaturos e bloqueia a absorção de ferro.',
          'Após os 12 meses, limite o leite de vaca total a 350–450 ml/dia (incluindo iogurtes) para não deslocar o apetite por ferro e legumes.',
        ],
      },
    ],
    sources: [
      'DGS Portugal — Alimentação Saudável dos 0 aos 6 Anos',
      'EFSA — Dietary Reference Values & Fish Mercury Guidance',
      'ESPGHAN — Iron Requirements in Infancy',
    ],
  },
  {
    id: 'sal-acucar-mel-especiarias',
    title: 'Sal, Açúcar, Mel & Guia de Ervas e Especiarias (6m+)',
    subtitle: 'Limites exatos por idade, o perigo real do mel antes dos 12 meses e como dar sabor de chef usando apenas ervas e especiarias.',
    category: 'cozinha',
    ageRange: '6m – 4+ anos',
    readMinutes: 5,
    summary:
      'Comida de bebé não tem de ser insípida! Eliminando sal, açúcar e mel, pode (e deve) usar alho, cebola, ervas aromáticas portuguesas, citrinos e especiarias suaves desde os 6 meses.',
    keyTakeaways: [
      'Zero sal adicionado até aos 12 meses (<400 mg sódio/dia no total); máximo ~1 g de sal/dia entre 1 e 3 anos.',
      'Zero mel antes dos 12 meses — NEM MESMO cozinhado no forno! Os esporos de Clostridium botulinum resistem ao calor doméstico.',
      'Zero açúcares adicionados até aos 24 meses; adoce naturalmente com banana madura, maçã/pera assada, abóbora ou pasta de tâmaras.',
      'Ervas e especiarias suaves desde os 6 meses expandem o paladar e reduzem a seletividade na infância.',
    ],
    sections: [
      {
        heading: '1. Limites de Sal, Açúcar e Mel por Idade',
        body: 'Os rins do bebé são imaturos e o paladar está a calibrar-se para a vida toda:',
        bullets: [
          'Sal: 0 g adicionado (6–12m); sal mínimo <1 g/dia (12–24m); <2 g/dia (2–4a). Atenção ao sódio escondido em caldos em cubo, pão industrial, azeitonas, bacalhau mal demolhado e queijos curados.',
          'Mel (botulismo infantil): estritamente proibido antes dos 12 meses, cru ou cozinhado em bolos/marinadas. A partir dos 12m, usar com moderação como açúcar livre.',
          'Açúcar adicionado & Adoçantes: evitar totalmente antes dos 2 anos (incluindo xarope de ácer, agave, açúcar de coco, bolachas "Maria" e iogurtes aromatizados).',
        ],
        callout: {
          tone: 'warning',
          title: 'Regra de ouro do Ponto de Separação',
          text: 'Em todas as receitas do MesaPequena, cozinhamos tudo com aromáticos (alho, cebola, louro, ervas, citrinos) e retiramos a dose do bebé e da criança ANTES de adicionar flor de sal, pimenta ou queijos curados para os adultos.',
        },
      },
      {
        heading: '2. Mapa de Ervas & Especiarias Seguras (desde os 6 meses)',
        body: 'Comece com uma pitada pequena e observe o entusiasmo do bebé:',
        bullets: [
          'Ervas frescas portuguesas: coentros, salsa, hortelã, manjericão, cebolinho, alecrim fino (muito picado) e tomilho — adicione no final para aroma vibrante.',
          'Especiarias quentes e doces: canela do Ceilão (prefira Ceilão à Cássia pelo menor teor de cumarina), noz-moscada (pitada), baunilha natural em vagem/extrato sem álcool, cardamomo.',
          'Especiarias de cozinha do mundo: curcuma/açafrão-das-índias, cominhos moídos, pimentão-doce (colorau suave), coentros em grão moídos, orégãos, gengibre fresco ralado (pequena quantidade), folha de louro (retirar antes de servir).',
          'Aromáticos naturais de umami: cebola bem caramelizada, alho assado, tomate assado, cogumelos salteados, raspa e sumo de limão ou laranja.',
        ],
      },
    ],
    sources: [
      'DGS Portugal — Redução de Sal e Açúcar na Infância',
      'OMS — Guideline: Sugars Intake for Adults and Children',
      'NHS & Solid Starts — Herbs and Spices for Babies',
    ],
  },
  {
    id: 'cozinha-familia-pratos-elaborados',
    title: 'Cozinhar Pratos Elaborados em Família & Conservação Segura',
    subtitle: 'Técnicas culinárias para cozinhar 1 só refeição deliciosa (risottos, lasanhas, caldeiradas, caris) e regras de congelação.',
    category: 'cozinha',
    ageRange: 'Toda a família',
    readMinutes: 6,
    summary:
      'Não precisa de cozinhar comida aborrecida nem fazer dois tachos diferentes. Com técnicas clássicas de cozinha — refogado paciente, selagem, assados caramelizados e emulsões — o prato sem sal sabe incrível.',
    keyTakeaways: [
      'Construa camadas de sabor: refogue cebola/alho lentamente, torre especiarias 30 seg em azeite, sele carnes/peixes antes de estufar.',
      'Use caldo caseiro sem sal (ou água aromática com louro, cenoura, alho-francês e talos de salsa) em risottos, caldeiradas e sopas.',
      'Os adultos finalizam no prato com flor de sal, pimenta preta moída, raspa de citrinos, queijo curado ou ervas frescas.',
      'Arrefeça sobras em <2 horas; guarde 2–3 dias no frigorífico (≤4 °C) ou até 2–3 meses congelado em porções individuais.',
    ],
    sections: [
      {
        heading: '1. 5 Técnicas de Chef para Sabor Profundo Sem Sal',
        body: 'Quando não usa sal durante a cozedura, a técnica culinária faz toda a diferença entre um prato "de hospital" e um jantar memorável:',
        bullets: [
          'Refogado paciente (6–8 min em lume brando): cebola, alho-francês, cenoura e alho suados lentamente em azeite libertam doçura natural que substitui o sal.',
          'Assar a alta temperatura (190–200 °C): carameliza abóbora, batata-doce, tomate-cereja, beringela e pimentos — perfeito para bases de lasanhas, risottos e sopas.',
          'Tostar especiarias secas (blooming): juntar cominhos, curcuma ou pimentão-doce ao azeite quente 30 segundos antes dos líquidos desperta os óleos essenciais.',
          'Emulsionar molhos sem natas pesadas: use água da cozedura da massa, requeijão, iogurte grego fora do lume ou parte do próprio legume assado triturado.',
          'Acidez e frescura no final: sumo e raspa de limão ou laranja iluminam peixes, caris, leguminosas e legumes assados, enganando o paladar como o sal.',
        ],
      },
      {
        heading: '2. Como Adaptar Pratos de Forno (Lasanhas, Empadões, Quiches)',
        body: 'Nos pratos gratinados onde o sal costuma entrar na montagem:',
        bullets: [
          'Prepare todo o recheio e o molho/puré sem sal.',
          'Monte primeiro 1 ou 2 ramequins/mini-formas individuais para o bebé e a criança (congelam lindamente!).',
          'Só então tempere a travessa grande dos adultos com sal, pimenta e queijo curado e leve tudo ao forno em simultâneo.',
        ],
      },
      {
        heading: '3. Regras de Conservação, Congelação & Reaquecimento',
        body: 'Cozinhar pratos elaborados compensa o dobro quando congela doses extra para dias corridos:',
        bullets: [
          'Frigorífico (≤4 °C): carnes, peixes e estufados duram 2 dias para bebés (até 3 dias para adultos); arroz cozido deve ser arrefecido rápido (<1h) e consumido em 24–48h.',
          'Congelador (−18 °C): bolonhesas, caris, almôndegas, hambúrgueres, falafel, sopas, panquecas e queques mantêm-se ótimos 2–3 meses (identifique sempre data e alergénios).',
          'Descongelação segura: passe para o frigorífico na noite anterior ou descongele diretamente ao lume/forno — nunca à temperatura ambiente.',
          'Reaquecimento: aqueça até ferver/fumegar bem no centro (>75 °C), mexa para eliminar pontos quentes, deixe arrefecer e teste no pulso/lábio antes de servir. Reaqueça cada porção apenas 1 vez.',
        ],
      },
    ],
    sources: [
      'ASAE & DGS — Segurança Alimentar Doméstica',
      'NHS — Storing and Reheating Baby Food Safely',
    ],
  },
  {
    id: 'seletividade-autonomia-mesa',
    title: 'Seletividade Alimentar & Construir Bons Hábitos (12m–4+ anos)',
    subtitle: 'A Divisão de Responsabilidades, a regra das 10–15 exposições e estratégias reais para lidar com recusas sem batalhas.',
    category: 'progressao',
    ageRange: '12m – 4+ anos',
    readMinutes: 5,
    summary:
      'Entre os 15 e os 24 meses é completamente normal surgir neofobia alimentar (receio de alimentos novos) e o apetite abrandar. A forma como reagimos à mesa molda a relação com a comida para sempre.',
    keyTakeaways: [
      'Divisão de Responsabilidades (Ellyn Satter): os pais decidem O QUÊ, QUANDO e ONDE se come; a criança decide SE e QUANTO come.',
      'Uma criança pode precisar de 10 a 15 exposições calmas (ver, cheirar, tocar, lamber) antes de engolir um alimento novo.',
      'Inclua sempre pelo menos 1 alimento "seguro" de que a criança gosta no prato familiar — nunca cozinhe um menu paralelo.',
      'Evite subornos ("se comeres brócolos tens sobremesa") ou distrações com ecrãs: ambos pioram a seletividade a médio prazo.',
    ],
    sections: [
      {
        heading: '1. O Princípio da Divisão de Responsabilidades',
        body: 'Reduzir a pressão transforma o ambiente das refeições em poucas semanas:',
        bullets: [
          'Papel do adulto: planear refeições variadas e nutritivas, manter horários previsíveis (evitando "petiscar" a toda a hora) e comer o mesmo à mesa.',
          'Papel da criança: ouvir os próprios sinais de fome e saciedade — há dias em que come muito e dias em que come quase nada (avalie a ingestão ao longo da semana, não de uma refeição isolada).',
          'Micro-porções sem intimidação: um monte enorme de um legume novo assusta; comece com 1 ou 2 pedacinhos ao lado de alimentos familiares.',
        ],
      },
      {
        heading: '2. 6 Estratégias Práticas que Funcionam Mesmo',
        body: 'Pequenos ajustes consistentes superam qualquer negociação:',
        bullets: [
          '1. Servir em estilo familiar (travessas ao centro): crianças a partir dos 2 anos adoram servir-se com uma pinça ou colher.',
          '2. Prato de aprendizagem ("prato do não obrigado"): um pratinho vazio ao lado onde podem pousar um alimento que ainda não querem provar, em vez de o atirarem ao chão.',
          '3. Molhos para mergulhar ("dips"): iogurte grego com ervas, húmus, puré de abacate ou molho de tomate suave aumentam muito a aceitação de legumes.',
          '4. Envolver na cozinha: lavar legumes, rasgar espinafres, mexer a massa das panquecas ou escolher entre dois legumes no supermercado.',
          '5. Linguagem neutra e sensorial: descreva cor, crocância e cheiro ("esta cenoura é doce e macia") em vez de rotular alimentos como "bons/maus" ou elogiar só por comer.',
          '6. Sem ecrãs à mesa: telemóveis e desenhos animados desligam a consciência da mastigação, da saciedade e dos sabores.',
        ],
        callout: {
          tone: 'tip',
          title: 'Dica para novos pratos complexos',
          text: 'Quando servir um prato novo mais elaborado (ex. caril, risotto ou caldeirada), desconstrua uma pequena parte no prato da criança (ex. 2 colheres do estufado + 1 tira de pão + 1 alimento seguro conhecido).',
        },
      },
    ],
    sources: [
      'Ellyn Satter Institute — Division of Responsibility in Feeding',
      'DGE / DGS Portugal — Guia de Boas Práticas na Educação Alimentar',
      'Solid Starts — Reverse Picky Eating',
    ],
  },
];
