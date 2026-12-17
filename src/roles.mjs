// Editorial role priors for planning. Names are textual references only.
// The first position is a default. Allocation can move a flex at every pick.
export const roles = ['Top','Jungle','Mid','Bot','Support'];
const lists = [
  "Aatrox|Ambessa|Camille|Cho'Gath|Darius|Dr. Mundo|Fiora|Gangplank|Garen|Gnar|Gragas|Gwen|Irelia|Jax|Jayce|K'Sante|Kennen|Kled|Malphite|Mordekaiser|Nasus|Olaf|Ornn|Pantheon|Poppy|Quinn|Renekton|Riven|Rumble|Sett|Shen|Singed|Sion|Tryndamere|Udyr|Urgot|Volibear|Warwick|Yorick|Zaahen|Yone|Aurora|Ryze|Vladimir|Vayne|Akali|Yasuo|Sylas|Trundle|Zac|Maokai|Rammus|Rek'Sai",
  "Amumu|Brand|Diana|Ekko|Elise|Fiddlesticks|Hecarim|Ivern|Jarvan IV|Karthus|Kha'Zix|Kindred|Lee Sin|Lillia|Locke|Maokai|Naafiri|Nidalee|Nocturne|Rammus|Rek'Sai|Sejuani|Shyvana|Skarner|Trundle|Vi|Viego|Wukong|Xin Zhao|Zac|Zyra|Gragas|Poppy|Pantheon|Taliyah|Olaf|Udyr|Volibear|Warwick|Gwen|Jax|Zed|Qiyana|Talon|Morgana|Zaahen|Rumble|Rell",
  "Ahri|Akali|Anivia|Annie|Aurelion Sol|Aurora|Azir|Cassiopeia|Corki|Galio|Hwei|Kassadin|LeBlanc|Lissandra|Malzahar|Mel|Neeko|Orianna|Qiyana|Ryze|Swain|Sylas|Syndra|Taliyah|Talon|Twisted Fate|Veigar|Vex|Viktor|Vladimir|Xerath|Yasuo|Yone|Zed|Zoe|Tristana|Smolder|Lucian|Jayce|Irelia|Karma|Lux|Seraphine|Naafiri|Ekko|Ziggs|Zilean|Varus|Ezreal|Gragas|Renekton|Pantheon",
  "Aphelios|Ashe|Caitlyn|Draven|Ezreal|Jhin|Jinx|Kai'Sa|Kalista|Kog'Maw|Lucian|Miss Fortune|Nilah|Senna|Sivir|Smolder|Tristana|Twitch|Varus|Vayne|Xayah|Yunara|Zeri|Ziggs|Seraphine|Corki|Yasuo|Hwei|Swain|Karthus|Brand",
  "Alistar|Bard|Blitzcrank|Braum|Janna|Karma|Leona|Lulu|Lux|Milio|Morgana|Nami|Nautilus|Pyke|Rakan|Rell|Renata Glasc|Seraphine|Sona|Soraka|Tahm Kench|Taric|Thresh|Yuumi|Zilean|Maokai|Poppy|Shen|Pantheon|Amumu|Zyra|Zac|Neeko|Ashe|Senna|Swain|Galio|Elise|Annie|Gragas|Fiddlesticks|Hwei|Rumble|Mel|Brand|Xerath"
];
export const pool = new Map();
lists.forEach((line,i) => line.split('|').forEach(name => {
  if (!pool.has(name)) pool.set(name,[]);
  pool.get(name).push(roles[i]);
}));
export const names = [...pool.keys()].sort();
