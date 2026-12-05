import { Obra } from './obra';
export type DadosCatalogo = Pick<Obra, 'titulo' | 'autor' | 'tipo' | 'categoria' | 'descricao' | 'capaUrl'>;
export const CATALOGO_INICIAL: DadosCatalogo[] = [
  {
    "titulo": "O Hobbit",
    "autor": "J. R. R. Tolkien",
    "tipo": "LIVRO",
    "categoria": "Fantasia",
    "descricao": "Bilbo Bolseiro deixa sua vida tranquila para acompanhar uma expedição de anões.",
    "capaUrl": ""
  },
  {
    "titulo": "Orgulho e Preconceito",
    "autor": "Jane Austen",
    "tipo": "LIVRO",
    "categoria": "Romance",
    "descricao": "Elizabeth Bennet revê seus julgamentos em meio às convenções sociais e afetivas de sua época.",
    "capaUrl": ""
  },
  {
    "titulo": "Frankenstein",
    "autor": "Mary Shelley",
    "tipo": "LIVRO",
    "categoria": "Terror",
    "descricao": "Um cientista cria um ser vivo e enfrenta as consequências de sua ambição.",
    "capaUrl": ""
  },
  {
    "titulo": "O Alienista",
    "autor": "Machado de Assis",
    "tipo": "CONTO",
    "categoria": "Literatura",
    "descricao": "Um médico transforma sua cidade em laboratório para investigar os limites da sanidade.",
    "capaUrl": ""
  },
  {
    "titulo": "A Metamorfose",
    "autor": "Franz Kafka",
    "tipo": "LIVRO",
    "categoria": "Literatura",
    "descricao": "Uma transformação inexplicável abala a vida de Gregor Samsa e de sua família.",
    "capaUrl": ""
  },
  {
    "titulo": "O Corvo",
    "autor": "Edgar Allan Poe",
    "tipo": "POESIA",
    "categoria": "Mistério",
    "descricao": "Um visitante enigmático intensifica a dor e a inquietação de um narrador enlutado.",
    "capaUrl": ""
  },
  {
    "titulo": "Os Lusíadas",
    "autor": "Luís de Camões",
    "tipo": "POESIA",
    "categoria": "Literatura",
    "descricao": "Poema épico que articula a viagem de Vasco da Gama, história e mitologia.",
    "capaUrl": ""
  },
  {
    "titulo": "Capitães da Areia",
    "autor": "Jorge Amado",
    "tipo": "LIVRO",
    "categoria": "Drama",
    "descricao": "Jovens em situação de rua vivem desafios e laços de solidariedade em Salvador.",
    "capaUrl": ""
  },
  {
    "titulo": "O Cortiço",
    "autor": "Aluísio Azevedo",
    "tipo": "LIVRO",
    "categoria": "Literatura",
    "descricao": "A vida em uma habitação coletiva revela desigualdades e conflitos sociais.",
    "capaUrl": ""
  },
  {
    "titulo": "Memórias Póstumas de Brás Cubas",
    "autor": "Machado de Assis",
    "tipo": "LIVRO",
    "categoria": "Literatura",
    "descricao": "Um narrador defunto revisita sua trajetória com ironia e críticas sociais.",
    "capaUrl": ""
  },
  {
    "titulo": "One Piece",
    "autor": "Eiichiro Oda",
    "tipo": "MANGA",
    "categoria": "Aventura",
    "descricao": "Luffy e sua tripulação exploram os mares em busca de um lendário tesouro.",
    "capaUrl": ""
  },
  {
    "titulo": "Naruto",
    "autor": "Masashi Kishimoto",
    "tipo": "MANGA",
    "categoria": "Ação",
    "descricao": "Um jovem ninja busca reconhecimento e constrói vínculos enquanto persegue seu sonho.",
    "capaUrl": ""
  },
  {
    "titulo": "Fullmetal Alchemist",
    "autor": "Hiromu Arakawa",
    "tipo": "MANGA",
    "categoria": "Fantasia",
    "descricao": "Dois irmãos alquimistas buscam reparar as consequências de um experimento proibido.",
    "capaUrl": ""
  },
  {
    "titulo": "Death Note",
    "autor": "Tsugumi Ohba e Takeshi Obata",
    "tipo": "MANGA",
    "categoria": "Suspense",
    "descricao": "Um caderno sobrenatural desencadeia um confronto de inteligência e dilemas morais.",
    "capaUrl": ""
  },
  {
    "titulo": "Berserk",
    "autor": "Kentaro Miura",
    "tipo": "MANGA",
    "categoria": "Fantasia",
    "descricao": "Um guerreiro atravessa um mundo sombrio marcado pela ambição, violência e destino.",
    "capaUrl": ""
  },
  {
    "titulo": "Solo Leveling",
    "autor": "Chugong",
    "tipo": "MANHWA",
    "categoria": "Fantasia",
    "descricao": "Um caçador inicialmente fraco encontra uma oportunidade singular de aumentar seu poder.",
    "capaUrl": ""
  },
  {
    "titulo": "Tower of God",
    "autor": "SIU",
    "tipo": "MANHWA",
    "categoria": "Aventura",
    "descricao": "Um jovem ingressa em uma torre misteriosa repleta de provas e alianças.",
    "capaUrl": ""
  },
  {
    "titulo": "Noblesse",
    "autor": "Son Jeho e Lee Kwangsu",
    "tipo": "MANHWA",
    "categoria": "Fantasia",
    "descricao": "Um ser poderoso desperta após séculos e tenta se adaptar ao mundo moderno.",
    "capaUrl": ""
  },
  {
    "titulo": "Tales of Demons and Gods",
    "autor": "Mad Snail",
    "tipo": "MANHUA",
    "categoria": "Fantasia",
    "descricao": "Um cultivador recebe a chance de refazer sua trajetória e proteger pessoas importantes.",
    "capaUrl": ""
  },
  {
    "titulo": "Martial Peak",
    "autor": "Momo",
    "tipo": "MANHUA",
    "categoria": "Ação",
    "descricao": "Um jovem persegue o domínio das artes marciais e enfrenta sucessivos desafios.",
    "capaUrl": ""
  },
  {
    "titulo": "Watchmen",
    "autor": "Alan Moore e Dave Gibbons",
    "tipo": "HQ",
    "categoria": "Suspense",
    "descricao": "Uma investigação expõe conflitos éticos e políticos em um mundo de vigilantes.",
    "capaUrl": ""
  },
  {
    "titulo": "Maus",
    "autor": "Art Spiegelman",
    "tipo": "HQ",
    "categoria": "História",
    "descricao": "Uma narrativa gráfica de memória familiar aborda a perseguição e a sobrevivência no Holocausto.",
    "capaUrl": ""
  },
  {
    "titulo": "Persépolis",
    "autor": "Marjane Satrapi",
    "tipo": "HQ",
    "categoria": "Biografia",
    "descricao": "Uma narrativa autobiográfica acompanha a formação de uma jovem em meio a mudanças políticas no Irã.",
    "capaUrl": ""
  },
  {
    "titulo": "Re:Zero",
    "autor": "Tappei Nagatsuki",
    "tipo": "LIGHT_NOVEL",
    "categoria": "Fantasia",
    "descricao": "Um jovem transportado para outro mundo precisa lidar com uma habilidade ligada à morte.",
    "capaUrl": ""
  },
  {
    "titulo": "Sword Art Online",
    "autor": "Reki Kawahara",
    "tipo": "LIGHT_NOVEL",
    "categoria": "Ficção científica",
    "descricao": "Jogadores presos em um mundo virtual precisam encontrar uma forma de sobreviver e retornar.",
    "capaUrl": ""
  },
  {
    "titulo": "The Wandering Inn",
    "autor": "pirateaba",
    "tipo": "WEB_NOVEL",
    "categoria": "Fantasia",
    "descricao": "Uma jovem chega a um mundo fantástico e encontra na administração de uma hospedaria um novo caminho.",
    "capaUrl": ""
  },
  {
    "titulo": "A Mathematical Theory of Communication",
    "autor": "Claude E. Shannon",
    "tipo": "ARTIGO",
    "categoria": "Ciência",
    "descricao": "Artigo fundador da teoria da informação, sobre representação e transmissão de mensagens.",
    "capaUrl": ""
  },
  {
    "titulo": "Computing Machinery and Intelligence",
    "autor": "Alan Turing",
    "tipo": "ARTIGO",
    "categoria": "Tecnologia",
    "descricao": "O artigo discute a inteligência das máquinas e propõe o jogo da imitação como abordagem.",
    "capaUrl": ""
  },
  {
    "titulo": "Attention Is All You Need",
    "autor": "Ashish Vaswani e colaboradores",
    "tipo": "ARTIGO",
    "categoria": "Tecnologia",
    "descricao": "Trabalho que apresenta a arquitetura Transformer baseada em mecanismos de atenção.",
    "capaUrl": ""
  },
  {
    "titulo": "Stellar Atmospheres",
    "autor": "Cecilia Payne-Gaposchkin",
    "tipo": "TRABALHO_ACADEMICO",
    "categoria": "Ciência",
    "descricao": "Tese sobre atmosferas estelares e a interpretação de espectros para estudar a composição das estrelas.",
    "capaUrl": ""
  }
];
