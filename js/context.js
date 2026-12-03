// Alternativas de resposta construídas por contexto (curadoria própria, além das do arquivo de vocabulário).
// CTX[id] = { w: significados válidos da palavra NAQUELA frase, s: traduções aceitas da frase inteira }
// As alternativas do arquivo (respostas_en / respostas_pt) continuam valendo para os itens de tradução simples.
(function (root) {
  'use strict';
  var ET = root.ET = root.ET || {};

  var CTX = {
    5: { w: ['isso', 'isto', 'ele'], s: ['é um livro', 'isso é um livro', 'isto é um livro', 'ele é um livro'] },
    9: { w: ['o', 'ele'], s: ['eu o vejo', 'o vejo', 'eu vejo ele', 'vejo ele', 'eu vejo o', 'vejo o'] },
    10: { w: ['a', 'ela'], s: ['eu a vejo', 'a vejo', 'eu vejo ela', 'vejo ela', 'eu vejo a', 'vejo a'] },
    11: { w: ['nos', 'nós', 'a gente'], s: ['eles nos veem', 'elas nos veem', 'eles veem a gente', 'elas veem a gente', 'eles veem nós', 'eles nos vêem'] },
    12: { w: ['os', 'as', 'eles', 'elas'], s: ['eu os vejo', 'eu as vejo', 'os vejo', 'as vejo', 'eu vejo eles', 'eu vejo elas', 'vejo eles', 'vejo elas'] },
    18: { w: ['este', 'esse'], s: ['este livro é meu', 'esse livro é meu'] },
    19: { w: ['aquela', 'essa'], s: ['aquela casa é grande', 'essa casa é grande'] },
    20: { w: ['estes', 'esses'], s: ['estes livros são novos', 'esses livros são novos'] },
    21: { w: ['ser', 'estar', 'ficar'], s: ['eu quero ser feliz', 'quero ser feliz', 'eu quero estar feliz', 'quero estar feliz', 'eu quero ficar feliz', 'quero ficar feliz'] },
    26: { w: ['está', 'é', 'faz'], s: ['está frio', 'faz frio', 'está fazendo frio', 'é frio'] },
    32: { w: ['estou', 'eu estou', 'sou', 'eu sou'], s: ['estou certo', 'eu estou certo', 'estou certa', 'eu estou certa', 'estou correto', 'eu estou correto', 'estou correta', 'eu estou correta', 'tenho razão', 'eu tenho razão'] },
    33: { w: ['você está', 'está', 'vocês estão', 'estão', 'tu estás'], s: ['você está pronto', 'você está pronta', 'vocês estão prontos', 'vocês estão prontas', 'está pronto', 'está pronta', 'estão prontos', 'tu estás pronto', 'tu estás pronta'] },
    34: { w: ['ele está', 'está'], s: ['ele está aqui'] },
    35: { w: ['ela está', 'está'], s: ['ela está aqui'] },
    36: { w: ['está', 'é', 'faz'], s: ['está frio', 'faz frio', 'está fazendo frio', 'é frio'] },
    37: { w: ['estamos', 'nós estamos'], s: ['estamos prontos', 'nós estamos prontos', 'estamos prontas', 'nós estamos prontas', 'a gente está pronto'] },
    38: { w: ['eles estão', 'elas estão', 'estão'], s: ['eles estão aqui', 'elas estão aqui', 'estão aqui'] },
    39: { w: ['estava', 'estive'], s: ['eu estava aqui', 'estava aqui', 'eu estive aqui', 'estive aqui'] },
    40: { w: ['estavam', 'estiveram'], s: ['eles estavam aqui', 'elas estavam aqui', 'eles estiveram aqui', 'elas estiveram aqui', 'estavam aqui'] },
    47: { w: ['qual', 'que'], s: ['qual livro você quer', 'que livro você quer', 'qual livro vocês querem', 'qual livro tu queres', 'qual livro quer', 'qual é o livro que você quer'] },
    48: { w: ['de quem'], s: ['de quem é este livro', 'de quem é esse livro', 'de quem é o livro', 'este livro é de quem', 'esse livro é de quem'] },
    49: { w: ['quanto'], s: ['quanto custa', 'quanto é', 'quanto custa isso', 'quanto é isso', 'qual é o preço', 'qual o preço', 'quanto custa isto'] },
    50: { w: ['quantos'], s: ['quantos livros'] },
    51: { w: ['quantos anos', 'qual a idade', 'que idade', 'qual idade'], s: ['quantos anos você tem', 'quantos anos vocês têm', 'quantos anos tu tens', 'qual é a sua idade', 'qual a sua idade', 'qual é sua idade', 'qual sua idade', 'que idade você tem', 'você tem quantos anos'] },
    52: { w: ['quanto tempo', 'qual a duração', 'por quanto tempo'], s: ['quanto tempo dura a viagem', 'quanto tempo é a viagem', 'quanto tempo leva a viagem', 'quanto tempo demora a viagem', 'qual é a duração da viagem', 'qual a duração da viagem', 'a viagem dura quanto tempo'] },
    53: { w: [], s: ['você gosta de café', 'vocês gostam de café', 'tu gostas de café', 'gosta de café'] },
    54: { w: [], s: ['ela trabalha aqui'] },
    55: { w: [], s: ['você dormiu bem', 'vocês dormiram bem', 'tu dormiste bem', 'dormiu bem'] },
    56: { w: ['posso', 'consigo', 'poder', 'conseguir'], s: ['eu posso ajudar', 'posso ajudar', 'eu consigo ajudar', 'consigo ajudar'] },
    57: { w: ['poderia', 'podia'], s: ['você poderia me ajudar', 'poderia me ajudar', 'você podia me ajudar', 'vocês poderiam me ajudar', 'tu poderias me ajudar', 'podia me ajudar'] },
    58: { w: [], s: ['eu irei amanhã', 'irei amanhã', 'eu vou amanhã', 'vou amanhã', 'eu vou ir amanhã', 'vou ir amanhã'] },
    59: { w: [], s: ['eu gostaria de água', 'gostaria de água', 'eu queria água', 'queria água', 'eu gostaria de uma água', 'eu gostaria de um pouco de água'] },
    60: { w: ['deveria', 'devia', 'deveriam'], s: ['você deveria dormir', 'você devia dormir', 'vocês deveriam dormir', 'tu deverias dormir', 'tu devias dormir', 'deveria dormir'] },
    62: { w: ['faço', 'fazer'], s: ['eu faço meu dever de casa', 'faço meu dever de casa', 'eu faço o meu dever de casa', 'eu faço minha lição de casa', 'eu faço a minha lição de casa', 'faço minha lição de casa', 'eu faço minha tarefa de casa', 'eu faço a minha tarefa de casa', 'eu faço meu tema de casa'] },
    63: { w: ['faço', 'fazer', 'preparo'], s: ['eu faço um bolo', 'faço um bolo', 'eu preparo um bolo'] },
    66: { w: ['pego', 'obtenho', 'consigo', 'recebo', 'ganho', 'pegar', 'obter'], s: ['eu pego um livro', 'eu obtenho um livro', 'eu consigo um livro', 'eu recebo um livro', 'eu ganho um livro', 'pego um livro'] },
    68: { w: ['pegue', 'pega', 'pegar', 'leve', 'leva', 'levar'], s: ['pegue este livro', 'pegue esse livro', 'pega este livro', 'pega esse livro', 'leve este livro', 'leve esse livro', 'leva este livro', 'leva esse livro'] },
    73: { w: ['sei', 'saber'], s: ['eu sei a resposta', 'sei a resposta'] },
    76: { w: ['olhe', 'olha', 'olhar'], s: ['olhe para o carro', 'olha para o carro', 'olhe o carro', 'olha o carro', 'olhem para o carro'] },
    77: { w: ['assisto', 'assistir', 'vejo'], s: ['eu assisto à televisão', 'eu assisto a televisão', 'eu assisto televisão', 'eu assisto tv', 'eu assisto à tv', 'eu assisto a tv', 'assisto tv', 'assisto televisão', 'eu vejo tv', 'eu vejo televisão'] },
    78: { w: ['ouço', 'ouvir', 'escuto'], s: ['eu ouço um som', 'ouço um som', 'eu escuto um som', 'eu ouço um barulho'] },
    79: { w: ['escuto', 'escutar', 'ouço', 'ouvir'], s: ['eu escuto música', 'escuto música', 'eu ouço música', 'ouço música'] },
    81: { w: ['conte', 'conta', 'contar', 'diga'], s: ['conte me a história', 'me conte a história', 'me conta a história', 'conta me a história', 'conte a história para mim', 'conta a história para mim'] },
    84: { w: ['faço', 'pergunto', 'perguntar', 'fazer'], s: ['eu faço uma pergunta', 'faço uma pergunta', 'eu pergunto'] },
    92: { w: ['moro', 'vivo', 'morar', 'viver'], s: ['eu moro aqui', 'moro aqui', 'eu vivo aqui', 'vivo aqui'] },
    105: { w: ['por isso', 'então', 'portanto', 'aí'], s: ['estou cansado por isso durmo', 'estou cansada por isso durmo', 'estou cansado então durmo', 'eu estou cansado então eu durmo', 'estou cansado então eu durmo', 'eu estou cansado por isso eu durmo', 'eu estou cansado por isso durmo', 'estou cansado por isso eu durmo', 'eu estou cansado então durmo'] },
    107: { w: ['depois', 'então', 'aí'], s: ['coma depois durma', 'come depois dorme', 'coma e depois durma', 'coma então durma', 'come e depois dorme'] },
    108: { w: ['não'], s: ['eu não estou triste', 'não estou triste'] },
    110: { w: ['não'], s: ['não obrigado', 'não obrigada'] },
    111: { w: ['um'], s: ['eu tenho um livro', 'tenho um livro'] },
    112: { w: ['uma'], s: ['eu tenho uma maçã', 'tenho uma maçã'] },
    113: { w: ['o'], s: ['o carro está aqui'] },
    114: { w: ['um pouco de', 'um pouco', 'alguma'], s: ['eu preciso de um pouco de água', 'preciso de um pouco de água', 'eu preciso de água', 'eu preciso de alguma água', 'preciso de água'] },
    115: { w: ['algum'], s: ['você tem algum dinheiro', 'vocês têm algum dinheiro', 'tu tens algum dinheiro', 'você tem dinheiro', 'tem algum dinheiro'] },
    117: { w: ['muito'], s: ['está muito frio', 'faz muito frio', 'está fazendo muito frio'] },
    118: { w: ['demais', 'muito', 'excessivamente'], s: ['está quente demais', 'está muito quente', 'está calor demais', 'está demasiado quente'] },
    119: { w: ['também'], s: ['eu também trabalho aqui', 'também trabalho aqui', 'eu trabalho aqui também'] },
    121: { w: ['dentro de', 'dentro da', 'dentro', 'em', 'na'], s: ['a bola está dentro da caixa', 'a bola está na caixa'] },
    122: { w: ['sobre', 'em cima de', 'em cima da', 'em cima', 'em', 'na'], s: ['a bola está sobre a caixa', 'a bola está em cima da caixa', 'a bola está na caixa'] },
    123: { w: ['em', 'na', 'à', 'junto a', 'junto à'], s: ['estou junto à porta', 'eu estou junto à porta', 'eu estou na porta', 'estou na porta', 'eu estou à porta', 'estou à porta'] },
    124: { w: ['para', 'a', 'à', 'para a'], s: ['eu vou para a escola', 'vou para a escola', 'eu vou à escola', 'vou à escola', 'eu vou a escola'] },
    125: { w: ['de', 'do'], s: ['eu sou do brasil', 'sou do brasil'] },
    126: { w: ['para'], s: ['isto é para você', 'isso é para você', 'este é para você', 'esse é para você', 'isto é para ti', 'isso é para ti'] },
    129: { w: ['de'], s: ['um copo de água', 'uma xícara de água', 'um copo dágua', 'um copo d água'] },
    130: { w: ['debaixo de', 'debaixo da', 'debaixo', 'embaixo de', 'embaixo da', 'embaixo', 'sob'], s: ['a bola está debaixo da caixa', 'a bola está embaixo da caixa', 'a bola está sob a caixa'] },
    131: { w: ['antes', 'antes de', 'antes do'], s: ['antes do almoço'] },
    132: { w: ['depois', 'depois de', 'depois do', 'após'], s: ['depois do almoço', 'após o almoço'] },
    146: { w: ['antigo', 'velho'], s: ['um livro antigo', 'um livro velho'] },
    152: { w: ['difícil'], s: ['uma pergunta difícil', 'uma questão difícil'] },
    153: { w: ['certo', 'certa', 'correto', 'correta', 'razão'], s: ['você está certo', 'você está certa', 'você está correto', 'você está correta', 'você tem razão', 'vocês estão certos', 'tu estás certo'] },
    157: { w: ['quanta', 'quanto', 'muito', 'muita'], s: ['quanta água'] },
    158: { w: ['quantos', 'muitos'], s: ['quantos carros'] },
    169: { w: ['casa'], s: ['esta é minha casa', 'esta é a minha casa', 'essa é minha casa', 'essa é a minha casa'] },
    183: { w: ['boa noite'], s: ['boa noite até amanhã', 'boa noite te vejo amanhã', 'boa noite vejo você amanhã'] }
  };

  // Sinônimos realmente equivalentes para os itens de tradução simples (EN -> PT).
  var EXTRA_PT = {
    2: ['vós'], 6: ['a gente'], 13: ['meus', 'minhas'], 14: ['seus', 'suas', 'teus', 'tuas'], 15: ['seu', 'sua'], 16: ['nossos', 'nossas'], 17: ['seu', 'sua', 'seus', 'suas'],
    41: ['que', 'quê'], 43: ['aonde'], 45: ['porque', 'porquê'], 61: ['possuir'], 71: ['gostar de', 'curtir'], 72: ['adorar'], 70: ['precisar de', 'necessitar'], 74: ['acreditar'],
    75: ['enxergar'], 80: ['falar'], 82: ['dizer'], 83: ['falar', 'bater papo'], 86: ['compreender'], 94: ['tomar'], 98: ['auxiliar'], 99: ['utilizar'], 100: ['achar'],
    103: ['porém'], 104: ['pois'], 116: ['todas', 'todo', 'toda'], 120: ['só', 'unicamente'], 133: ['cá'], 134: ['aí'], 135: ['já'], 137: ['normalmente', 'usualmente'],
    138: ['algumas vezes', 'de vez em quando'], 139: ['jamais'], 141: ['boa'], 142: ['mau', 'má', 'mal'], 144: ['pequena'], 145: ['nova'], 147: ['calor'], 148: ['fria', 'gelado'],
    149: ['contente', 'alegre'], 154: ['errada', 'incorreto'], 155: ['rápida', 'veloz', 'depressa'], 156: ['lenta', 'devagar'], 165: ['menino', 'menina', 'garoto'],
    168: ['muro'], 170: ['automóvel'], 171: ['grana'], 172: ['alimento'], 174: ['hora'], 179: ['celular', 'telemóvel'], 181: ['oi', 'alô'], 184: ['por gentileza'],
    185: ['valeu', 'muito obrigado', 'muito obrigada'], 186: ['desculpa', 'sinto muito', 'perdão', 'me desculpe', 'foi mal'], 187: ['licença', 'dá licença', 'desculpe', 'perdão'],
    188: ['como vai', 'como vai você', 'como você vai', 'como está', 'como estás', 'tudo bem', 'como vocês estão'], 189: ['tudo bem', 'eu estou ótimo', 'bem'],
    190: ['qual seu nome', 'qual o seu nome', 'qual é o teu nome', 'qual teu nome', 'como é seu nome', 'como é o seu nome', 'como se chama'], 191: ['eu me chamo', 'me chamo'],
    192: ['sei lá'], 193: ['eu não compreendo', 'não compreendo', 'eu não entendi', 'não entendi'], 194: ['você consegue me ajudar', 'tu podes me ajudar', 'pode me dar uma ajuda'],
    195: ['você é de onde', 'de onde tu és', 'de onde vocês são'], 196: ['quanto custa isso', 'quanto é isso', 'qual é o preço', 'qual o preço'], 197: ['eu queria', 'queria'],
    198: ['eu preciso de uma ajuda', 'preciso de uma ajuda'], 199: ['até logo', 'até mais tarde', 'até depois', 'vejo você depois', 'te vejo depois', 'até breve'], 200: ['até logo']
  };

  // Sinônimos equivalentes PT -> EN.
  var EXTRA_EN = {
    71: ['to enjoy', 'enjoy'], 86: ['comprehend'], 116: ['everything', 'everyone', 'everybody'], 120: ['just'], 135: ['right now'], 137: ['normally', 'generally'],
    143: ['large'], 144: ['little'], 149: ['glad'], 154: ['incorrect'], 155: ['quick'], 165: ['kid'], 169: ['home'], 179: ['telephone', 'cell phone', 'cellphone', 'mobile phone', 'mobile', 'smartphone'],
    181: ['hey'], 185: ['thank you very much'], 189: ["I'm good", "I'm well", "I'm okay", "I'm ok", "I'm all right", 'fine'],
    188: ['how are you doing', "how's it going"], 194: ['can you help me please', 'will you help me'], 196: ['how much does it cost', 'how much is this', 'how much'],
    198: ['I need some help', 'help me'], 199: ['see you', 'see ya later', 'see you soon'], 200: ['good bye', 'bye bye']
  };

  // Variações aceitas da frase inteira em inglês (modo Frases e lacunas).
  var EN_SENT_EXTRA = {
    49: ['how much does it cost', 'how much is this'], 59: ['I would like some water', "I'd like water", "I'd like some water"], 58: ["I'll go tomorrow", 'I am going tomorrow', "I'm going tomorrow"],
    77: ['I watch television'], 81: ['tell me a story'], 121: ['the ball is inside the box'], 122: ['the ball is on top of the box'], 130: ['the ball is underneath the box', 'the ball is beneath the box'],
    129: ['a glass of water'], 152: ['a difficult question'], 153: ['you are correct'], 157: ['how much water is there'], 62: ['I do homework'], 183: ['good night see you tomorrow', 'goodnight see you tomorrow'],
    169: ['this is my home'], 115: ['do you have money', 'have you got any money'], 76: ['look at that car'], 114: ['I need water'], 123: ['I am by the door']
  };

  // Itens em que a imagem identifica a resposta de forma justa (modo exclusivamente visual).
  // Crocodile (177) e alligator (180) ficam de fora de propósito: precisam de contexto textual.
  var VISUAL = {
    72: ['love', 'heart'], 89: ['read', 'reading', 'to read'], 90: ['write', 'writing', 'to write'], 93: ['eat', 'eating', 'to eat'], 94: ['drink', 'drinking', 'to drink'],
    95: ['sleep', 'sleeping', 'to sleep'], 147: ['hot'], 148: ['cold'], 149: ['happy'], 150: ['sad'], 162: ['ball', 'a ball'], 163: ['man', 'a man'], 164: ['woman', 'a woman'],
    165: ['child', 'kid', 'a child'], 167: ['family', 'a family'], 168: ['wall', 'a wall', 'brick wall'], 169: ['house', 'a house', 'home'], 170: ['car', 'a car'],
    171: ['money', 'cash'], 172: ['food', 'meal'], 173: ['water', 'glass of water', 'a glass of water'], 175: ['spoon', 'a spoon'], 176: ['spider', 'a spider'],
    178: ['book', 'a book', 'open book'], 179: ['phone', 'a phone', 'cell phone', 'cellphone', 'mobile phone', 'smartphone', 'telephone']
  };

  var HINTS = {
    177: 'Réptil de focinho estreito, em “V”, com dentes aparentes mesmo de boca fechada.',
    180: 'Réptil de focinho largo e arredondado, em “U”, de cor mais escura.'
  };

  ET.context = { CTX: CTX, EXTRA_PT: EXTRA_PT, EXTRA_EN: EXTRA_EN, EN_SENT_EXTRA: EN_SENT_EXTRA, VISUAL: VISUAL, HINTS: HINTS };
  if (typeof module !== 'undefined') module.exports = ET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
