import type { PartOfSpeech } from "./types.ts";

// Short usage notes based on the committed core entries (definitions.ca/en,
// Chinese, and Spanish). Phrases are original examples. These do not replace
// the stored translations or add unverified terms to the reverse index.
type Reading = [
  chinese: string, spanish: string, phrase: string,
  part?: PartOfSpeech, aliases?: string[],
];

export const commonSenses = new Map<string, Reading[]>(Object.entries<Reading[]>({
  agafar: [
    ["拿，抓住", "coger", "agafar la mà", "verb", ["拿", "抓", "agarrar", "asir"]],
    ["乘坐", "tomar", "agafar el metro", "verb"],
  ],
  anar: [
    ["去，前往", "ir", "anar a classe", "verb", ["去", "前往"]],
    ["与动词原形连用，表示过去", "", "vaig arribar ahir", "verb"],
  ],
  baixar: [
    ["下去，下来", "bajar", "baixar les escales", "verb"],
    ["降低", "bajar", "baixar el volum", "verb"],
    ["下车", "bajar", "baixar del tren", "verb"],
    ["下载", "descargar", "baixar un fitxer", "verb"],
  ],
  banc: [
    ["银行", "banco", "un compte al banc", "noun"],
    ["长椅", "banco", "un banc del parc", "noun"],
  ],
  beure: [
    ["喝", "beber", "beure aigua", "verb", ["tomar"]],
    ["饮料", "", "el beure", "noun"],
  ],
  bo: [["好的", "bueno", "és molt bo", "adjective", ["好"]]],
  bon: [["好的（bo 放在阳性单数名词前的形式）", "buen", "bon dia", "adjective", ["好", "bueno"]]],
  bé: [
    ["好，顺利地", "bien", "tot va bé", "adverb"],
    ["财产", "propiedad", "béns immobles", "noun"],
  ],
  calent: [
    ["热的", "caliente", "un cafè calent", "adjective", ["热"]],
  ],
  carta: [
    ["信，信件", "carta", "escriure una carta", "noun", ["信"]],
    ["菜单", "carta", "demanar la carta", "noun"],
    ["纸牌", "carta", "jugar a cartes", "noun", ["扑克牌"]],
  ],
  cap: [
    ["头，头部", "cabeza", "mal de cap", "noun", ["头", "头部", "脑袋"]],
    ["没有一个（与否定词连用）", "ningún", "no tinc cap dubte", "determiner", ["ninguno"]],
    ["负责人，首领", "jefe", "el cap de l’equip", "noun", ["老板"]],
    ["任何一个（疑问或条件句）", "algún", "tens cap pregunta?", "determiner", ["alguno"]],
    ["海角", "cabo", "el cap de Creus", "noun"],
  ],
  car: [
    ["贵的", "caro", "un hotel car", "adjective", ["贵"]],
    ["亲爱的", "querido", "un amic molt car", "adjective"],
    ["因为", "ya que", "marxem, car és tard", "conjunction", ["puesto que"]],
  ],
  casa: [
    ["家", "hogar", "tornar a casa", "noun"],
    ["房子", "casa", "una casa de pedra", "noun", ["屋"]],
  ],
  clau: [
    ["钥匙", "llave", "la clau de casa", "noun"],
    ["关键的", "clave", "un moment clau", "adjective"],
    ["钉子", "clavo", "clavar un clau", "noun"],
  ],
  com: [
    ["怎么，如何", "cómo", "com estàs?", "adverb", ["怎么样"]],
    ["像，如同", "como", "blanc com la neu"],
  ],
  compte: [
    ["账单", "cuenta", "el compte, si us plau", "noun"],
    ["账户", "cuenta", "un compte bancari", "noun", ["帐户"]],
    ["小心！", "cuidado", "compte amb el gos!", "interjection"],
  ],
  cop: [
    ["次，回", "vez", "un altre cop", "noun", ["次", "回", "一次机会或场合"]],
    ["撞击，敲打", "golpe", "un cop a la porta", "noun", ["碰撞", "打击"]],
  ],
  de: [
    ["的（所属）", "de", "el llibre de la Maria", "preposition", ["的"]],
    ["从，来自", "de", "soc de Barcelona", "preposition", ["从"]],
  ],
  deixar: [
    ["留下，放下", "dejar", "deixar les claus aquí", "verb", ["留", "poner"]],
    ["允许，让", "permitir", "deixar passar", "verb"],
    ["借出", "prestar", "deixar un llibre a algú", "verb"],
    ["停止做某事", "dejar de", "deixar de fumar", "verb", ["interrumpir"]],
  ],
  demanar: [
    ["请求，索取", "pedir", "demanar ajuda", "verb", ["请"]],
    ["询问", "preguntar", "demanar l’hora", "verb"],
  ],
  dreta: [
    ["右边", "derecha", "girar a la dreta", "noun"],
    ["右翼，右派", "derecha", "un partit de dretes", "noun", ["右派", "右翼分子"]],
  ],
  dir: [
    ["说，告诉", "decir", "dir la veritat", "verb", ["说", "告诉"]],
    ["叫作（自反用法）", "llamarse", "em dic Anna", "verb"],
  ],
  dret: [
    ["右边的", "derecho", "el braç dret", "adjective", ["右", "derecha"]],
    ["权利", "derecho", "el dret a votar", "noun"],
    ["法律，法学", "derecho", "estudiar dret", "noun", ["法律"]],
    ["直的，直立的", "recto", "estar dret", "adjective", ["直"]],
  ],
  dur: [
    ["硬的", "duro", "pa dur", "adjective", ["硬"]],
    ["带，携带", "llevar", "dur una motxilla", "verb"],
  ],
  escala: [
    ["楼梯", "escalera", "pujar l’escala", "noun"],
    ["比例尺", "escala", "un mapa a escala", "noun", ["尺度"]],
    ["音阶", "escala", "una escala musical", "noun"],
  ],
  estació: [
    ["车站", "estación", "l’estació de tren", "noun", ["站"]],
    ["季节", "estación", "les quatre estacions", "noun", ["季"]],
  ],
  estar: [
    ["处于某种状态", "estar", "estic cansat", "verb"],
    ["待在，停留", "estar", "estar a casa", "verb", ["在"]],
    ["正在做某事", "estar + gerundio", "estic estudiant", "verb"],
  ],
  feina: [
    ["工作，职业", "trabajo", "buscar feina", "noun", ["工作", "职业", "empleo", "ocupación"]],
    ["工作地点", "trabajo", "anar a la feina", "noun", ["职场", "工作场所"]],
  ],
  fer: [
    ["做，进行", "hacer", "fer els deures", "verb", ["做"]],
    ["制作", "hacer", "fer un pastís", "verb"],
    ["使，让", "hacer", "fer riure", "verb", ["使"]],
    ["表示天气或经过的时间", "hacer", "fa fred · fa dos dies", "verb"],
    ["野生的，未驯服的", "fiero", "un animal fer", "adjective"],
  ],
  haver: [
    ["助动词，构成复合时态", "haber", "he arribat", "verb", ["助动词"]],
    ["有，存在（与 hi 连用）", "haber", "hi ha un parc", "verb", ["有"]],
  ],
  home: [
    ["男人", "hombre", "un home jove", "noun", ["varón"]],
    ["丈夫", "marido", "el meu home", "noun", ["esposo"]],
  ],
  hora: [
    ["小时", "hora", "dues hores", "noun"],
    ["时刻，钟点", "hora", "quina hora és?", "noun"],
    ["预约时间", "cita", "demanar hora", "noun"],
  ],
  i: [["和，以及", "y", "pa i aigua", "conjunction", ["和", "以及", "e"]]],
  llengua: [
    ["语言", "idioma", "la llengua catalana", "noun", ["lengua"]],
    ["舌头", "lengua", "treure la llengua", "noun"],
  ],
  llibre: [
    ["书，书籍", "libro", "llegir un llibre", "noun", ["书", "书籍", "书本"]],
    ["账簿", "libro de cuentas", "un llibre de comptes", "noun", ["帐簿", "账册"]],
  ],
  lletra: [
    ["字母", "letra", "la lletra A", "noun"],
    ["字迹，笔迹", "caligrafía", "tenir bona lletra", "noun"],
    ["歌词", "letra", "la lletra d’una cançó", "noun"],
    ["信件", "carta", "escriure una lletra", "noun"],
  ],
  llum: [
    ["光，光线", "luz", "la llum del sol", "noun", ["光"]],
    ["灯", "lámpara", "un llum de taula", "noun"],
  ],
  menjar: [
    ["吃", "comer", "menjar fruita", "verb", ["吃饭", "进食", "用餐", "吃东西"]],
    ["食物，饭菜", "comida", "el menjar de casa", "noun", ["食物", "alimento"]],
  ],
  nom: [
    ["名字，名称", "nombre", "el meu nom", "noun", ["名", "姓名", "denominación"]],
    ["名词", "sustantivo", "un nom propi", "noun"],
  ],
  nou: [
    ["新的", "nuevo", "un llibre nou", "adjective", ["新", "崭新", "nueva"]],
    ["九", "nueve", "nou dies", "numeral"],
    ["核桃", "nuez", "trencar una nou", "noun"],
  ],
  pare: [["父亲，爸爸", "padre", "el meu pare", "noun", ["父", "爸", "爹", "爸爸", "父亲", "papá"]]],
  part: [
    ["部分", "parte", "una part del llibre", "noun"],
    ["分娩", "parto", "un part natural", "noun", ["出生"]],
  ],
  partit: [
    ["比赛", "partido", "un partit de futbol", "noun", ["match"]],
    ["政党", "partido", "un partit polític", "noun"],
  ],
  passar: [
    ["经过，路过", "pasar", "passar pel parc", "verb", ["经过", "路过"]],
    ["发生", "pasar", "què ha passat?", "verb"],
    ["度过", "pasar", "passar el dia a casa", "verb"],
    ["被当作", "pasar por", "passar per expert", "verb", ["被理解为"]],
  ],
  poder: [
    ["能，能够", "poder", "puc venir demà", "verb", ["能够", "会"]],
    ["可以（获准）", "poder", "puc entrar?", "verb", ["可以"]],
    ["权力", "poder", "tenir poder", "noun"],
  ],
  portar: [
    ["带，携带", "llevar", "portar una bossa", "verb", ["带", "携带"]],
    ["带来", "traer", "portar bones notícies", "verb"],
    ["穿，戴", "llevar puesto", "portar ulleres", "verb", ["穿", "戴"]],
  ],
  prendre: [
    ["拿，取", "tomar", "prendre un llibre", "verb", ["取得"]],
    ["喝，服用", "tomar", "prendre un cafè", "verb", ["喝", "饮"]],
    ["夺走，拿走", "quitar", "prendre la pilota", "verb", ["夺去", "拿下"]],
    ["作出（决定）", "tomar", "prendre una decisió", "verb"],
    ["占领", "apoderarse de", "prendre la ciutat", "verb", ["apoderarse"]],
    ["偷走", "robar", "prendre la cartera", "verb", ["偷", "盗", "盗窃"]],
  ],
  provar: [
    ["试，尝试", "probar", "provar de fer-ho", "verb"],
    ["品尝", "probar", "provar la sopa", "verb", ["尝"]],
    ["证明", "probar", "provar una hipòtesi", "verb", ["论证"]],
  ],
  pujar: [
    ["上去，登上", "subir", "pujar les escales", "verb", ["上去"]],
    ["上涨，上升", "subir", "els preus pugen", "verb", ["上升"]],
    ["提高，调高", "subir", "pujar el volum", "verb", ["提高"]],
    ["上车", "subir", "pujar a l’autobús", "verb"],
    ["上传", "subir", "pujar un fitxer", "verb"],
  ],
  quedar: [
    ["约好见面", "quedar", "quedem a les sis", "verb", ["聚会"]],
    ["剩下", "quedar", "queden dos dies", "verb"],
    ["留下（自反用法）", "quedarse", "em quedo a casa", "verb"],
  ],
  ràpid: [
    ["快的，迅速的", "rápido", "un tren ràpid", "adjective", ["快的", "快"]],
    ["快速地", "rápidamente", "caminar ràpid", "adverb"],
  ],
  salut: [
    ["健康", "salud", "tenir bona salut", "noun"],
    ["干杯！", "¡salud!", "salut!", "interjection"],
  ],
  si: [["如果", "si", "si vols", "conjunction"]],
  sí: [["是的，对", "sí", "sí, és clar", "adverb", ["是"]]],
  saber: [
    ["知道", "saber", "no ho sé", "verb"],
    ["会，懂得如何做", "saber", "saber nedar", "verb"],
    ["知识", "saber", "el saber", "noun"],
  ],
  sol: [
    ["太阳", "sol", "fa sol", "noun"],
    ["独自的，单独的", "solo", "viatjar sol", "adjective", ["单独", "独自"]],
  ],
  sortir: [
    ["出去，离开", "salir", "sortir de casa", "verb", ["出去", "出", "离开"]],
    ["出现，出来", "salir", "surt el sol", "verb"],
  ],
  taula: [
    ["桌子", "mesa", "parar taula", "noun"],
    ["表格", "tabla", "una taula de dades", "noun"],
  ],
  temps: [
    ["时间", "tiempo", "tenir temps", "noun", ["时光", "光阴"]],
    ["天气", "tiempo", "quin temps fa?", "noun"],
  ],
  tenir: [
    ["有，拥有", "tener", "tenir un cotxe", "verb", ["有", "拥有"]],
    ["拿着，握着", "tener", "tenir les claus a la mà", "verb"],
  ],
  terra: [
    ["土地，土壤", "tierra", "terra fèrtil", "noun", ["土", "泥土", "土地", "土壤"]],
    ["地面，地板", "suelo", "caure a terra", "noun", ["地面", "地表", "地板"]],
    ["陆地", "tierra", "terra ferma", "noun"],
  ],
  tornar: [
    ["回来，返回", "volver", "tornar a casa", "verb", ["返回", "regresar"]],
    ["归还", "devolver", "tornar un llibre", "verb", ["还给"]],
    ["再次（接 a 和动词原形）", "volver a", "tornar a començar", "verb", ["再次"]],
  ],
  trobar: [
    ["找到", "encontrar", "trobar les claus", "verb", ["hallar"]],
    ["遇见，碰面", "encontrarse", "ens trobem al parc", "verb"],
    ["觉得，认为", "parecer", "ho trobo difícil", "verb"],
  ],
  vegada: [["次，回", "vez", "la primera vegada", "noun", ["次", "回"]]],
  veure: [
    ["看见", "ver", "veure el mar", "verb", ["见"]],
  ],
  viure: [
    ["居住", "vivir", "viure a Barcelona", "verb"],
    ["生活，活着", "vivir", "viure bé", "verb", ["生"]],
  ],
  voler: [
    ["想要", "querer", "vull un cafè", "verb", ["想", "要", "desear"]],
    ["爱，喜爱", "querer", "voler bé a algú", "verb"],
    ["意愿", "voluntad", "el seu voler", "noun"],
  ],
}));
