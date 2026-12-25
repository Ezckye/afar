// What to say about a star: the story of its name if it has one, and what its light tells about it.
import { lightYears, lightLeft, roughly } from './light.js';
import { num } from '../words.js';

/** Stars with a story, by name, or by letter or number for those without one. */
export const STORY = {
  Sirius:
    'The brightest star in the night sky. The name is Greek for “scorching”. A dead star no bigger than Earth circles it.',
  Canopus: 'The second-brightest star in the night sky. Spacecraft have steered by it since the 1960s.',
  Arcturus:
    '“Guardian of the bear” in Greek, because it follows the Great Bear around the sky. The brightest star in the northern half of it.',
  'Rigil Kentaurus':
    '“Foot of the centaur” in Arabic. With Toliman and faint Proxima, it makes up the nearest star system to ours.',
  Vega: 'From the Arabic for “swooping eagle”. In 1850 it became the first star after the Sun to be photographed. In about 12,000 years it will be the pole star.',
  Capella:
    '“Little goat” in Latin. It looks like one star and is four: two yellow giants that circle each other every 104 days, and two red dwarfs far out.',
  Rigel:
    '“Foot” in Arabic: Orion’s left foot. It gives off about as much light in a second as the Sun does in a day.',
  Procyon: '“Before the dog” in Greek, because it rises ahead of Sirius, the Dog Star. A dead star circles it.',
  Achernar:
    '“End of the river” in Arabic. It spins so fast that it is about a third wider at the waist than from pole to pole.',
  Betelgeuse:
    'A swollen star near the end of its life, so big that it would swallow Mars if it stood where the Sun is. Early in 2020 it faded to about a third of its usual light behind dust it had coughed out. One day it will explode, most likely within the next 100,000 years.',
  Hadar: 'With Rigil Kentaurus, one of the two Pointers that show the way to the Southern Cross. It is really three stars.',
  Altair:
    '“The flying eagle” in Arabic. It turns once in less than ten hours, so fast that it is flattened. In Chinese legend it is the Cowherd, kept apart from the Weaver Girl, Vega, by the Milky Way.',
  Acrux: 'The foot of the Southern Cross and its brightest star. A telescope splits it into two blue ones.',
  Aldebaran:
    '“The follower” in Arabic, because it trails the Pleiades across the sky. It marks the Bull’s eye. The Hyades cluster around it is really more than twice as far away.',
  Spica:
    '“Ear of wheat” in Latin, held by the Virgin. Two heavy stars circle each other every four days, so close that they pull each other into egg shapes.',
  Antares:
    '“Rival of Mars” in Greek, for its color. It is so big that it would swallow Mars if it stood where the Sun is.',
  Pollux: 'The nearest giant star. With Castor it is one of the heavenly Twins.',
  Fomalhaut:
    '“Mouth of the fish” in Arabic. A young star wrapped in dust, where the Webb telescope saw three belts, one inside the other.',
  Mimosa: 'The second star of the Southern Cross, and one of the hottest of all the bright stars.',
  Deneb: '“Tail” in Arabic: the tail of the Swan. It is by far the most distant of the twenty brightest stars.',
  Toliman:
    'Part of the nearest star system, a little cooler and smaller than the Sun. It and Rigil Kentaurus circle each other every 80 years.',
  Regulus: '“Little king” in Latin: the heart of the Lion. It spins once in 16 hours, nearly fast enough to fly apart.',
  Adhara:
    '“The maidens” in Arabic. About 4.7 million years ago it was much closer to us, and outshone every other star in the sky.',
  Castor: 'One of the Twins. It looks like one star and is six: three close pairs circling one another.',
  Gacrux: 'The top of the Southern Cross, and the nearest red giant.',
  Shaula: '“The raised tail” in Arabic: the sting of the Scorpion.',
  Bellatrix: '“Woman warrior” in Latin. It marks Orion’s left shoulder.',
  Elnath: '“The butting one” in Arabic: the tip of one of the Bull’s horns. It once belonged to the Charioteer too.',
  Miaplacidus: '“Calm waters”, half Arabic and half Latin.',
  Alnilam: '“String of pearls” in Arabic. The middle star of Orion’s Belt, and by far the farthest of the three.',
  Alnair: '“The bright one” in Arabic. The Crane’s brightest star was once the end of the Southern Fish’s tail.',
  Alnitak: '“The belt” in Arabic: the eastern end of Orion’s Belt. The Horsehead and Flame nebulae are right beside it.',
  Regor:
    '“Roger” backwards: a joke on Apollo’s star charts, for the astronaut Roger Chaffee. One of its two stars has blown away its own outer layers, down to the core.',
  Alioth: 'The brightest star of the Big Dipper, where the handle meets the bowl.',
  Mirfak: '“The elbow” in Arabic. The brightest of a crowd of young stars that fill a pair of binoculars.',
  'Kaus Australis': '“Southern bow”, half Arabic and half Latin. The brightest star of the Archer, at the foot of his bow.',
  Dubhe: '“Bear” in Arabic. A line from Merak through it leads to the North Star.',
  Wezen: '“Weight” in Arabic. It is only some 12 million years old, and already near its end.',
  Alkaid: '“The leader” in Arabic, of a line of mourners behind a coffin. We see the end of the Big Dipper’s handle.',
  Avior: 'Named in the 1930s for British airmen, who needed a name for every star they steered by.',
  Sargas: 'One of the oldest star names still in use. It goes back to ancient Mesopotamia.',
  Menkalinan:
    '“Shoulder of the charioteer” in Arabic. Two stars almost exactly alike, which take turns passing in front of each other.',
  Atria: 'Its letter and its constellation run together: Alpha of the Southern Triangle, Triangulum Australe.',
  Alhena: '“The brand” in Arabic: a mark burned into a camel’s neck.',
  Alsephina: '“The ship” in Arabic. Part of the False Cross, which is often taken for the Southern Cross.',
  Peacock: 'Named in the 1930s for British airmen, who needed a name for every star they steered by. It is the brightest star of the Peacock.',
  Polaris:
    'The North Star. Earth’s axis points almost exactly at it, so it stands still while the rest of the sky turns. It swells and shrinks a little every four days.',
  Mirzam: '“The herald” in Arabic: it rises just before Sirius.',
  Alphard: '“The solitary one” in Arabic. There is no other bright star near it.',
  Hamal: '“Ram” in Arabic. Around 2,000 years ago, the Sun stood in this part of the sky on the first day of spring.',
  Algieba: '“The forehead” in Arabic, though it sits in the Lion’s mane. A small telescope shows two golden giants side by side.',
  Diphda: '“Frog” in Arabic. The brightest star of the Sea Monster.',
  Nunki: 'A name from ancient Babylon, for the holy city of Eridu. It is in the handle of the Teapot.',
  Menkent: '“Shoulder of the centaur”, from Arabic.',
  Alpheratz:
    'Short for “the horse’s navel” in Arabic. It now belongs to Andromeda, but still marks a corner of the Great Square of Pegasus.',
  Mirach: 'The way to the Andromeda Galaxy starts here: two stars up. A small galaxy, Mirach’s Ghost, hides in its glare.',
  Saiph: '“Sword” in Arabic, though it marks Orion’s right knee.',
  Kochab: 'One of the two Guardians of the Pole. Three thousand years ago it was the bright star nearest the pole itself.',
  Tiaki: 'A Polynesian name, from the Tuamotu islands. One of the brightest red giants in the sky.',
  Rasalhague: '“Head of the serpent bearer” in Arabic.',
  Algol:
    '“The ghoul” in Arabic. Every 2.87 days a dimmer star passes in front of it, and for a few hours it fades to a third of its light.',
  Almach: 'The Arabic name of a desert lynx. A gold star and a blue one, among the prettiest pairs in a small telescope.',
  Denebola: '“Tail of the lion” in Arabic.',
  Navi: '“Ivan” backwards: a joke on Apollo’s star charts by Gus Grissom, whose middle name it was. It spins so fast that it sheds rings of gas.',
  Muhlifain: 'Two white stars almost exactly alike, which circle each other every 84 years.',
  Naos: '“Ship” in Greek. One of the hottest stars you can see without a telescope.',
  Aspidiske: '“Little shield” in Greek: an ornament on the stern of the ship Argo.',
  Alphecca: '“The broken ring” in Arabic. The jewel in the Northern Crown.',
  Suhail: 'An old Arabic name for several bright southern stars, Canopus among them.',
  Mizar:
    'The bend in the Big Dipper’s handle. If your eyes are good you can see Alcor right beside it. It was the first star seen to be double in a telescope, in 1617.',
  Sadr: '“The chest” in Arabic: the heart of the Swan.',
  Shedar: '“The breast” in Arabic. The brightest star of Queen Cassiopeia, most of the time.',
  Eltanin:
    '“The great serpent” in Arabic. Watching it in the 1720s, James Bradley found the first direct proof that Earth moves.',
  Mintaka:
    '“The belt” in Arabic: the western end of Orion’s Belt. It is right above the equator, so it rises due east and sets due west wherever you are.',
  Caph: '“Palm of the hand” in Arabic. One end of Cassiopeia’s W.',
  Dschubba: '“Forehead” in Arabic: the front of the Scorpion. It suddenly grew brighter in the summer of 2000, and has been unsteady since.',
  Larawag: 'A name from the Wardaman people of northern Australia. It is in the Scorpion’s back.',
  Men: 'A hot blue giant that swells and shrinks every six hours.',
  Merak: '“The loins” of the bear in Arabic. A line from it through Dubhe leads to the North Star.',
  Izar: '“Loincloth” in Arabic. An orange star beside a blue one, a pair so lovely that it was also called Pulcherrima, “most beautiful”.',
  Enif: '“The nose” in Arabic: the muzzle of the winged horse.',
  Mula: '“The root” in Sanskrit: what Hindu stargazers called this part of the Scorpion’s tail.',
  Ankaa: '“The phoenix” in Arabic, after the constellation it leads.',
  Phecda: '“Thigh” of the bear in Arabic: a bottom corner of the Big Dipper’s bowl.',
  Sabik: '“The one ahead” in Arabic. Two white stars that circle each other every 88 years.',
  Scheat: 'From the Arabic for “shin”. A red giant at one corner of the Great Square of Pegasus.',
  Aludra: '“The maiden” in Arabic. One of the farthest stars you can see easily.',
  Alderamin: '“The right arm” in Arabic. In about 5,500 years it will be the pole star.',
  Markeb: '“Something to ride” in Arabic, such as a ship. Part of the False Cross, which is often taken for the Southern Cross.',
  Aljanah: '“The wing” in Arabic: a wing of the Swan.',
  Markab: '“Something to ride” in Arabic, such as a saddle. A corner of the Great Square of Pegasus.',
  Menkar: '“Nostril” in Arabic: the Sea Monster’s nose.',
  Saik: '“The driver” in Arabic. A runaway: it was probably thrown out when a companion exploded, and now pushes a glowing wave of gas ahead of it.',
  Zosma: '“Girdle” in Greek, though it is on the Lion’s hip.',
  Acrab: '“Scorpion” in Arabic. It looks like one star and is at least six.',
  Arneb: '“Hare” in Arabic. The brightest star of the Hare is also one of the farthest you can see easily.',
  Gienah: '“Wing” in Arabic: a wing of the Crow.',
  Ascella: '“Armpit” in Latin: the Archer’s. It is the bottom of the Teapot’s handle.',
  Zubeneschamali:
    '“The northern claw” in Arabic: the Scales were once the Scorpion’s claws. Some people swear that it looks green.',
  Unukalhai: '“The serpent’s neck” in Arabic.',
  Sheratan: '“The two signs” in Arabic. With Mesarthim beside it, it once marked the start of spring.',
  Phact: '“Ring dove” in Arabic.',
  Mahasim: '“The wrist” in Arabic: the Charioteer’s.',
  Kraz: 'The yellow one of the four stars that draw the Crow. Nobody is sure where its name comes from.',
  Ruchbah: '“Knee” in Arabic: Cassiopeia’s.',
  Muphrid: '“The single one” in Arabic. It and Arcturus are close neighbors, only about three light-years apart.',
  KeKouan: 'From the Chinese for “cavalry officer”.',
  Hassaleh: 'Its name first turned up in a Czech star catalog around 1950, and nobody knows where it came from.',
  Lesath: 'With Shaula, it makes the sting of the Scorpion. The two are also known as the Cat’s Eyes.',
  'Kaus Media': '“Middle of the bow”, half Arabic and half Latin.',
  Tarazed: 'From the Persian for the beam of a pair of scales, with Altair in the middle.',
  'Yed Prior': '“The hand in front”, half Arabic and half Latin: the hand that holds the Serpent.',
  Athebyne: 'From the Arabic for “the two wolves”. In the old desert picture of these stars they lie in wait for a baby camel.',
  Porrima: 'Named after a Roman goddess of prophecy. Two stars almost exactly alike, which circle each other every 169 years.',
  Hatysa: 'The tip of Orion’s sword, just below the Orion Nebula. Two very heavy stars swing close past each other every 29 days.',
  Zubenelgenubi: '“The southern claw” in Arabic: the Scales were once the Scorpion’s claws. Binoculars show two stars.',
  Cebalrai: '“The shepherd’s dog”, from Arabic.',
  Cursa: '“The footstool” in Arabic: it stands by Orion’s foot.',
  Kornephoros: '“Club bearer” in Greek. The brightest star of Hercules.',
  Rasalgethi: '“Head of the kneeler” in Arabic: Hercules hangs upside down. If it stood where the Sun is, it would reach past Earth.',
  Imai: 'The faintest of the four main stars of the Southern Cross. The Mursi people of Ethiopia gave it this name, and tell from it when their river will rise.',
  Rastaban: '“Head of the serpent” in Arabic: one of the Dragon’s eyes.',
  Nihal: '“Camels beginning to drink” in Arabic.',
  Rutilicus: 'A star much like the Sun, a little older and bigger, with a smaller one that circles it every 34 years.',
  Paikauhale: 'A Hawaiian name, for someone who wanders from house to house. It has a strangely strong magnetic field.',
  'Kaus Borealis': '“Northern bow”, half Arabic and half Latin. It is the lid of the Teapot.',
  Algenib: '“The side” in Arabic. A corner of the Great Square of Pegasus. It swells and shrinks every 3.6 hours.',
  Tureis: '“Little shield” in Arabic. It swells and shrinks every 3.4 hours.',
  Choo: 'From the Chinese for “pestle”. It spins so fast that it sheds gas from its waist.',
  Alcyone: 'The brightest of the Pleiades, the seven sisters of Greek myth.',
  Vindemiatrix: '“The grape harvester” in Latin. When it first showed before sunrise, the Romans knew it was time to pick.',
  'Deneb Algedi': '“Tail of the goat” in Arabic. Neptune was discovered not far from it, in 1846.',
  Fawaris: '“The riders” in Arabic. In about 9,000 years it will be the pole star.',
  Tejat: 'The foot of one of the Twins. A red giant about a hundred times as wide as the Sun.',
  Acamar:
    '“End of the river” in Arabic, the same words as Achernar. The river ended here until sailors saw farther south.',
  Albaldah: 'Named after an empty patch of sky beside it. “The town” in Arabic.',
  Gomeisa: '“The bleary-eyed woman” in Arabic. The only other star of note in the Little Dog.',
  'Cor Caroli':
    '“Charles’s heart” in Latin, after King Charles I of England. A magnetic field thousands of times stronger than Earth’s gathers odd metals into spots on it.',
  Fang: 'From the Chinese for “room”: one of the 28 stopping places of the Moon.',
  Alniyat: '“The arteries” in Arabic: it stands beside Antares, the Scorpion’s heart.',
  Sadalsuud: '“Luckiest of the lucky” in Arabic: it came up with the Sun when the gentle rains began.',
  Matar: '“Lucky star of rain” in Arabic.',
  Algorab: '“The raven” in Arabic.',
  Sadalmelik: '“Luck of the king” in Arabic. A yellow supergiant, a rare kind of star.',
  Zaurak: '“Boat” in Arabic, on the long river Eridanus.',
  Tianguan:
    '“Gate of heaven” in Chinese. In the year 1054, astronomers in China saw a “guest star” beside it. What is left of that explosion is the Crab Nebula.',
  Algenubi: '“The southern one” in Arabic: one of two stars in the Lion’s head.',
  Alnasl: '“Arrowhead” in Arabic: the spout of the Teapot. It points toward the middle of our galaxy.',
  Girtab: '“Scorpion” in Sumerian, which makes it one of the oldest star names there are.',
  Okab: '“Eagle” in Arabic.',
  Mizan: '“Scales” in Arabic. The brightest star of the little Triangle.',
  Pherkad: '“Calf” in Arabic. One of the two Guardians of the Pole.',
  Xamidimura: 'With Pipirima beside it, “the eyes of the lion” in the Khoekhoe language of southern Africa.',
  Pipirima: 'With Xamidimura beside it, a brother and sister of Tahitian legend, who ran away from home into the sky.',
  Aldhanab: '“The tail” in Arabic. The Crane was once part of the Southern Fish.',
  Furud: '“The single ones” in Arabic.',
  'Al Zara': 'One of the farthest stars you can see without a telescope.',
  Minkar: '“Beak” in Arabic: the Crow’s.',
  Almaaz:
    '“The billy goat” in Arabic. Every 27 years a huge dark disk around a hidden companion slides in front of it, and dims it for almost two years. The next time is 2036.',
  Seginus: 'The Herdsman’s shoulder. The name was garbled on its way from Greek through Arabic to Latin.',
  Albireo:
    'A gold star beside a blue one, perhaps the best-loved pair in small telescopes. The name comes from a copying mistake, and means nothing.',
  'Albireo B': 'The blue partner of the best-loved pair in small telescopes. Whether the two really belong together is not settled.',
  Dabih: '“The butcher” in Arabic. A bright yellow star with a faint blue one that binoculars show.',
  Mebsuta: '“The outstretched paw” in Arabic, from a time when the Lion was much bigger than now.',
  'Tania Australis': 'Arab stargazers saw three pairs of hoofprints here, left by a gazelle in three leaps. This is the second leap.',
  'Tania Borealis': 'Arab stargazers saw three pairs of hoofprints here, left by a gazelle in three leaps. This is the second leap.',
  'Alula Borealis': 'Arab stargazers saw three pairs of hoofprints here, left by a gazelle in three leaps. This is the first leap.',
  'Alula Australis':
    'The first double star whose orbit anyone worked out, in 1828: two stars like the Sun that circle each other every 60 years. The name is Arabic for “the first leap” of a gazelle.',
  Talitha: 'Arab stargazers saw three pairs of hoofprints here, left by a gazelle in three leaps. This is the third leap.',
  Alkaphrah: '“The leap” in Arabic. Arab stargazers saw a gazelle’s three pairs of hoofprints here.',
  Hamalwarid: 'Arab stargazers saw ostriches here, on their way to drink from the Milky Way.',
  Namalsadirah: 'Arab stargazers saw ostriches here, on their way back from drinking at the Milky Way.',
  Persian: 'Named after Persia on Chinese star charts of the 1600s, which Jesuit priests helped to draw.',
  Wazn: '“Weight” in Arabic.',
  'Ke Kwan': 'From the Chinese for “cavalry officer”.',
  Aldhibah: '“The wolves” in Arabic. In the old desert picture of these stars they lie in wait for a baby camel.',
  Aldhiba: '“The wolves” in Arabic. In the old desert picture of these stars they lie in wait for a baby camel.',
  Dziban: '“The two wolves” in Arabic. A small telescope shows two yellow-white stars.',
  Haedus: '“Kid” in Latin: one of the young goats that the Charioteer carries.',
  Tabit: 'A star a little bigger than the Sun, and close to us. It is in the lion skin that Orion holds up.',
  Fuyue: 'Named after Fu Yue, a builder who became adviser to a Chinese king more than 3,000 years ago.',
  Errai: '“The shepherd” in Arabic. It is next in line to be the pole star, in about 2,000 years.',
  'Yed Posterior': '“The hand behind”, half Arabic and half Latin: the hand that holds the Serpent.',
  Alfirk: '“The flock” in Arabic. It swells and shrinks every 4.6 hours. Stars that do the same are named after it.',
  Brachium: '“Arm” in Latin. It is a red giant.',
  Sulafat: '“Turtle” in Arabic: in Greek myth, the first lyre was made from a turtle’s shell.',
  Garafsa: 'It swells and shrinks a little every 3.4 hours.',
  Skat: 'From the Arabic for “shin”: the Water Bearer’s leg.',
  Edasich: '“The male hyena” in Arabic. In 2002 it became the first giant star known to have a planet.',
  Propus: '“Forward foot” in Greek: one of the Twins’.',
  'Gorgonea Tertia': '“Third of the Gorgons” in Latin: it is in the severed head of Medusa.',
  Megrez: '“Root” of the bear’s tail in Arabic. The faintest of the Big Dipper’s seven stars.',
  Sinistra: '“Left” in Latin: the Serpent Bearer’s left hand.',
  Chertan: '“Two little ribs” in Arabic: the Lion’s.',
  Azmidi: '“Little shield” in Greek, garbled along the way.',
  Segin: 'The faintest of the five stars in Cassiopeia’s W.',
  'Saif al Jabbar': '“Sword of the giant” in Arabic.',
  Alzirr: '“The button” in Arabic.',
  Muscida: '“Muzzle” in Latin: the Great Bear’s nose.',
  Almizan: '“The scales” in Arabic.',
  Ashlesha: 'Named after one of the Moon’s stopping places in Hindu astronomy. It looks like one star and is at least four.',
  Heze: 'It is almost exactly above the equator, so it rises due east and sets due west wherever you are.',
  Meissa: '“The shining one” in Arabic: Orion’s head. It lights up a ring of gas far wider than the Moon looks.',
  Minelauva: 'From the Arabic for one of the Moon’s stopping places.',
  Chamukuy: '“Small bird” in Yucatec Maya.',
  Kabalfird: 'It moves across the sky faster than most: the width of the Moon in some 2,200 years.',
  Homam: '“Man of high spirit” in Arabic.',
  Mothallah: '“Triangle” in Arabic: the tip of it.',
  Adhafera: '“The braid” in Arabic: a curl in the Lion’s mane.',
  'Al Thalimain Prior': '“The two ostriches” in Arabic. This is the one in front.',
  'Al Thalimain Posterior': '“The two ostriches” in Arabic. This is the one behind.',
  Achird: 'A star much like the Sun and one of the nearest, with a small orange companion.',
  Dheneb: '“Tail” in Arabic.',
  Kaffaljidhma: '“The cut-off hand” in Arabic.',
  'Al Kaff al Jidhmah': '“The cut-off hand” in Arabic.',
  'Al Jabhah': '“The forehead” in Arabic. The faintest-looking star of the Lion’s main outline is really its brightest by far.',
  Unurgunite: 'An ancestor of the Boorong people of Australia, who fought the Moon. The two bright stars beside him are his wives.',
  Nekkar: 'From the Arabic for “cattle driver”, badly garbled.',
  Wasat: '“Middle” in Arabic. Pluto was discovered right beside it, in 1930.',
  Sadalbari: '“Luck of the excellent one” in Arabic.',
  Rana: '“Frog” in Latin.',
  Subra: 'From the Arabic for “mane”, though it has slipped down to the Lion’s paw.',
  Sheliak: '“Lyre” in Arabic. Two stars so close that gas pours from one onto the other as they circle every 13 days.',
  Biham: '“The young beasts” in Arabic.',
  Ain: '“Eye” in Arabic: the Bull’s other one. It really belongs to the Hyades cluster, and has a planet.',
  Tarf: '“Glance” in Arabic: the eyes of the Lion, which once was much bigger than now.',
  Alahakan: 'A star a little hotter than the Sun, and close to us. A smaller one circles it every nine months.',
  'Deneb Kaitos Shemali': '“Northern tail of the sea monster” in Arabic.',
  Algedi: '“The kid” in Arabic. Good eyes see two stars here. They only happen to line up: the other is about five times as far away.',
  'Prima Giedi': '“First of the kids”. It only happens to stand beside Algedi, which is about five times closer to us.',
  'Kursi al Jabbar': '“Chair of the giant” in Arabic. A star a little hotter than the Sun, and close to us.',
  Zavijava: '“Corner” in Arabic. Astronomers used it during the eclipse of 1922 to check Einstein’s claim that the Sun bends starlight.',
  Ginan: 'The fifth star of the Southern Cross. In the stories of the Wardaman people of Australia it is a red bag full of songs.',
  'Al Naymat': '“The ostriches” in Arabic.',
  Bharani: 'Named after one of the Moon’s stopping places in Hindu astronomy.',
  Alpherg: 'From the Arabic for the spout of a water bucket.',
  Atlas: 'The father of the Pleiades in Greek myth. He stands beside his daughters.',
  Pleione: 'The mother of the Pleiades in Greek myth. It spins so fast that it sheds rings of gas.',
  Electra: 'One of the seven sisters. In one story she hides her face after the fall of Troy.',
  Maia: 'One of the seven sisters. The faint cloud around her was discovered on a photograph, in 1885.',
  Merope: 'One of the seven sisters, wrapped in a blue cloud that the cluster is passing through.',
  Taygeta: 'One of the seven sisters. In Greek myth her son founded Sparta.',
  Celaeno: 'One of the seven sisters, and hard to see. She is sometimes called the Lost Pleiad.',
  Asterope: 'One of the seven sisters. She is really two faint stars side by side.',
  Rotanev:
    'Read it backwards. With Sualocin beside it, it spells Nicolaus Venator: the Latin name of an assistant at the Palermo observatory, who slipped himself into a star catalog in 1814.',
  Sualocin:
    'Read it backwards. With Rotanev beside it, it spells Nicolaus Venator: the Latin name of an assistant at the Palermo observatory, who slipped himself into a star catalog in 1814.',
  'Prima Hyadum': '“First of the Hyades”, the nearest star cluster. It is the point of the Bull’s V.',
  'Secunda Hyadum': '“Second of the Hyades”, the nearest star cluster.',
  'Nasak Shamiya': '“The northern row” in Arabic.',
  'Nasak Yamani': '“The southern row” in Arabic.',
  Sadaltager: '“Luck of the merchant” in Arabic. A telescope shows two white stars almost exactly alike.',
  Nusakan: '“The two rows” in Arabic. A strong magnetic field gathers odd metals on it.',
  Thuban: '“Snake” in Arabic. It was the pole star when the pyramids of Egypt were built.',
  Fulu: '“Side road” in Chinese.',
  Saclateni: 'An orange giant with a small blue partner that vanishes behind it for more than a month every two years and eight months.',
  Taiyangshou: '“Guard of the Sun” in Chinese.',
  Nashira: '“Bringer of good news” in Arabic.',
  Alshain: 'From the Persian for the beam of a pair of scales, with Altair in the middle.',
  Ran: 'Named after a Norse goddess of the sea. One of the nearest stars like the Sun, only much younger, with belts of dust around it and a giant planet.',
  Grumium: '“Snout” in Latin: the Dragon’s.',
  Hydor: '“Water” in Greek.',
  'Baten Kaitos': '“Belly of the sea monster” in Arabic.',
  Muliphen: 'A young star with a disk of dust around it.',
  'Arsh al Jauzah': '“Throne of Orion” in Arabic: four stars at his feet.',
  Manubrij: '“Handle” in Latin.',
  Miram: 'A telescope shows an orange star with a small blue one beside it.',
  Yen: 'Named after Yan, a state of ancient China. Its light is full of barium, which was dumped on it by a companion that has since died.',
  Albali: '“The swallower” in Arabic.',
  Misam: '“The wrist” in Arabic.',
  Praecipua: '“The chief” in Latin. It is the brightest star of the Little Lion, and would be its Alpha if a mapmaker had not left the letter out in 1845.',
  Dalim: '“Ostrich” in Arabic.',
  Alrescha: '“The cord” in Arabic: the knot in the string that ties the two Fish together.',
  Giausar: 'From the Persian for the dragon that was thought to swallow the Moon during an eclipse.',
  Marfik: '“Elbow” in Arabic: the Serpent Bearer’s.',
  Atik: '“Shoulder” in Arabic, though it is near Perseus’s foot.',
  Polis: '“Foal” in Coptic, the language of ancient Egypt’s Christians.',
  Sceptrum: 'All that is left of a forgotten constellation, the Scepter of Brandenburg.',
  Sadachbia: '“Luck of the tents” in Arabic: it rose before the Sun when nomads could set out with theirs again.',
  'Rijl al Awwa': '“Foot of the barking dog” in Arabic.',
  Iklil: '“Crown” in Arabic: the Scorpion’s.',
  Mesarthim: 'Two white stars almost exactly alike. Robert Hooke stumbled on them in 1664 while following a comet.',
  Rasalas: 'From the Arabic for “the northern star of the lion’s head”.',
  Azha: '“The hatching place” in Arabic, where the ostriches had their nest.',
  Zaniah: '“Corner” in Arabic. It looks like one star and is three.',
  Ukdah: '“Knot” in Arabic: a coil of the Water Serpent.',
  Zubenelhakrabi: '“The scorpion’s claw” in Arabic: the Scales were once the Scorpion’s claws.',
  Kitalpha: '“Part of a horse” in Arabic. The brightest star of the Little Horse.',
  'Jabhat Acrabi': '“Forehead of the scorpion” in Arabic.',
  Wurren: 'A name from the Wardaman people of northern Australia. Two stars that take turns passing in front of each other, every 40 hours.',
  'Asellus Australis':
    '“The southern donkey” in Latin. It and the northern donkey stand on either side of a manger, the Beehive cluster.',
  'Asellus Borealis':
    '“The northern donkey” in Latin. It and the southern donkey stand on either side of a manger, the Beehive cluster.',
  'Asellus Primus': '“First of the donkeys” in Latin.',
  'Asellus Tertius': '“Third of the donkeys” in Latin.',
  'Arkab Prior': 'From the Arabic for “Achilles tendon”: the Archer’s. Good eyes see two stars, which only happen to line up.',
  'Arkab Posterior': 'From the Arabic for “Achilles tendon”: the Archer’s. Good eyes see two stars, which only happen to line up.',
  Rukbat: '“Knee” in Arabic: the Archer’s. It was given the letter Alpha, although more than a dozen stars of the Archer outshine it.',
  Sadalnazi: '“Luck of the camel hurrying to pasture” in Arabic.',
  Menkib: '“Shoulder” in Arabic. It is so hot that it lights up the whole California Nebula beside it.',
  Alcor: 'Mizar’s faint partner. People have tested their eyes on it for centuries.',
  Jabbah: '“Forehead” in Arabic. It looks like one star and is seven.',
  Mekbuda: '“The folded paw” in Arabic, from a time when the Lion was much bigger than now. It swells and shrinks every ten days.',
  Alchiba: '“Tent” in Arabic. It was given the letter Alpha, although four stars of the Crow outshine it.',
  'Deneb al Okab Borealis': '“Northern tail of the eagle”, half Arabic and half Latin.',
  Zubanah: '“Claw” in Arabic: the Crab’s. A small telescope shows a gold star beside a blue one.',
  Aldulfin: '“The dolphin” in Arabic: its tail.',
  Beid: '“Egg” in Arabic, from the ostriches’ nest.',
  Keid:
    '“Eggshells” in Arabic. In Star Trek it is the sun of Vulcan, Spock’s home. One of its two small companions is the easiest dead star to see in a small telescope.',
  Syrma: '“Train” in Greek: the hem of the Virgin’s dress.',
  Alkes: '“Cup” in Arabic.',
  Gudja: '“Water goanna”, a big lizard, in the language of the Wardaman people of northern Australia.',
  Titawin:
    'In 1999 it became the first star like the Sun known to have several planets. It is named after the old city of Tetouan in Morocco.',
  Zhang: '“Spread net” in Chinese: one of the 28 stopping places of the Moon.',
  Meridiana: '“Southern” in Latin. The brightest star of the Southern Crown, by a hair.',
  Minchir: '“Nostril of the snake” in Arabic.',
  Ancha: '“Hip” in medieval Latin: the Water Bearer’s.',
  Kang: '“Neck” of the dragon in Chinese: one of the 28 stopping places of the Moon.',
  Xuange: '“Dark lance” in Chinese. It is strangely short of metals, and the few other stars like it are named after it.',
  Suudalnujum: '“Luck of the stars” in Arabic.',
  Circitores: '“The circling ones” in Latin, for how it runs around the pole.',
  'Al Kidr': '“The pot” in Arabic.',
  'The Garnet Star':
    'William Herschel named it for its deep red color. One of the biggest stars known: if it stood where the Sun is, it would reach out to about Jupiter.',
  Chara: '“Joy” in Greek: one of the two Hunting Dogs. It is so much like the Sun that it is a favorite in the search for life.',
  Alsciaukat: '“The thorn” in Arabic.',
  Torcular: '“Wine press” in Latin.',
  Acubens: '“The claws” in Arabic: the Crab’s.',
  Kurhah: '“A white blaze on a horse’s forehead” in Arabic.',
  'Al Salib': '“The cross” in Arabic: what the Dolphin looked like to Arab stargazers. A telescope shows two golden stars.',
  'Akfa Farkadain': '“The dimmer of the two calves” in Arabic.',
  'Fum al Hui': 'In the Southern Fish, not far from bright Fomalhaut.',
  Alkalurops: '“Shepherd’s staff” in Greek, by way of Arabic. It looks like one star and is three.',
  'The Ruby Star': 'One of the reddest of the brighter stars. It is a supergiant hundreds of times as wide as the Sun.',
  Alterf: '“The glance” in Arabic: the Lion’s eyes.',
  Diadem: '“Crown” in Greek, worn on Queen Berenice’s hair. Two stars exactly alike, which circle each other every 26 years.',
  Guniibuu: 'The robin red-breast, in the languages of the Kamilaroi and Euahlayi people of Australia. Three orange dwarfs, close to us.',
  Marfak: '“Elbow” in Arabic: Cassiopeia’s.',
  'Nasr Alwaki': '“The swooping eagle” in Arabic, which is also how Vega beside it got its name.',
  Botein: '“Little belly” in Arabic: the Ram’s.',
  'Al Taj': '“The crown” in Arabic.',
  'Al Dafirah': '“The braid” in Arabic: Queen Berenice’s hair was once the tuft of the Lion’s tail.',
  Yildun: '“Star” in Turkish. It is right next to the North Star in the Little Dipper’s handle.',
  'Apami-Atsa': '“Child of the waters”, from ancient Persia.',
  'Al Aghnam': '“The sheep” in Arabic.',
  Heka: '“A white spot” in Arabic. It marks Orion’s head, with Meissa.',
  Sham: '“Arrow” in Arabic: the feathered end of it.',
  'Bidelman’s Helium Variable Star': 'One side of it is rich in helium and the other is not, so its light changes as it turns, every nine days.',
  Maasym: '“Wrist” in Arabic: Hercules’s. In 1783 William Herschel worked out that the Sun, with all its planets, is traveling roughly this way.',
  Alkarab: '“The bucket rope” in Arabic.',
  Aladfar: '“The talons” in Arabic, of the swooping eagle that is Vega.',
  Anser: '“Goose” in Latin. The Little Fox used to carry a goose in its jaws.',
  Alhaud: '“The pond” in Arabic, where a leaping gazelle came to hide.',
  'Al Sharasif': '“The ribs” in Arabic: the Water Serpent’s, before the Cup was set on its back.',
  'Al Minlear al Asad': '“The lion’s nose” in Arabic.',
  Fumalsamakah: '“Mouth of the fish” in Arabic.',
  Albulaan: '“The two swallowers” in Arabic.',
  Kastra: '“Fortress” in Latin.',
  'Lilii Borea': 'All that is left of a forgotten constellation, the Lily of France.',
  Khambaliya: '“Crooked claw” in Coptic, the language of ancient Egypt’s Christians.',
  Zubrah: '“Mane” in Arabic: the Lion’s.',
  Cujam: '“Club” in Latin: Hercules’s.',
  'Mizan Batil': 'It lights up the Running Man Nebula, just above the Orion Nebula.',
  Salm: '“Leather bucket” in Arabic.',
  Museida: '“Muzzle” in Latin: the Great Bear’s. It has a planet.',
  Alya: '“The fat tail” of a sheep in Arabic: the end of the Serpent’s tail. A small telescope shows two white stars.',
  Tegmine: '“Shell” in Latin: the Crab’s. It looks like one star and is at least four.',
  Alsafi: '“The cooking tripod” in Arabic. An orange dwarf, and one of the nearest stars you can see without a telescope.',
  Bunda: 'A name from Persia, for one of the Moon’s stopping places.',
  Azelfafage: '“Tail of the hen” in Arabic: the Swan’s.',
  Terebellum: 'One of a little square of stars on the Archer’s horse.',
  Libertas: '“Freedom” in Latin. Its planet is named Fortitudo, “courage”.',
  Angetenar: '“Bend of the river” in Arabic.',
  Alshat: '“The sheep” in Arabic: the one that Dabih, the butcher, is about to slaughter.',
  Zibal: '“The ostrich chicks” in Arabic, near their nest.',
  Elgafar: '“The cover” in Arabic: one of the Moon’s stopping places.',
  Fafnir: 'Named after a dragon of Norse myth. It has a planet.',
  Ainalrami: '“Eye of the archer” in Arabic.',
  Adhil: '“Train of a dress” in Arabic: Andromeda’s.',
  Jishui: '“Stored water” in Chinese.',
  'Acrab B': 'One of the six or more stars of Acrab, “the scorpion”.',
  Felis: 'All that is left of a forgotten constellation, the Cat.',
  Chalawan: 'A star much like the Sun with three known planets, the first found in 1996. Named after a crocodile king in a Thai folktale.',
  Situla: '“Water jar” in Latin: the Water Bearer’s.',
  Cervantes: 'Named after the author of Don Quixote. Its four known planets are named after his characters.',
  Nahn: 'A name from Persia, for one of the Moon’s stopping places.',
  Revati: 'Named after one of the Moon’s stopping places in Hindu astronomy, which measured the whole zodiac from here.',
  Veritate: '“Where there is truth” in Latin. Its planet is named Spe, “where there is hope”.',
  Taiyi: '“The Great One” in Chinese, a god who lived near the pole of the sky.',
  Tianyi: '“The Heavenly One” in Chinese, a god who lived near the pole of the sky.',
  Intercrus: '“Between the legs” in Latin: the Great Bear’s. It has a planet.',
  'La Superba': 'The Italian astronomer Angelo Secchi named it “the superb one” for its colors. It is one of the reddest stars you can see.',
  'Polaris Australis': 'The southern pole star. It is the closest thing the south has to a North Star, and just barely visible.',
  Helvetios:
    'In 1995 it became the first star like the Sun known to have a planet. The discovery won a Nobel Prize. It is named after a tribe who lived in what is now Switzerland.',
  Musica: '“Music” in Latin. Its planet is named Arion, after a poet whose song brought dolphins to his rescue.',
  'Cor Caroli B': 'The fainter partner of Cor Caroli, “Charles’s heart”.',
  '96 G. Psc': 'An orange dwarf, and a close neighbor. Its number is from a list made in Argentina in the 1870s.',
  '268 G. Cet': 'An orange dwarf with two small companions, and a close neighbor. Its number is from a list made in Argentina in the 1870s.',
  Alruba: '“The foal” in Arabic: a baby camel, which its mothers guard from two wolves.',
  'p Eridani': 'Two orange dwarfs that take nearly 500 years to circle each other.',
  Merga: '“Pitchfork” in Latin: the Herdsman’s.',
  Tonatiuh: 'Named after the Aztec god of the Sun. It has a planet.',
  Piautos: '“The eye” in Coptic, the language of ancient Egypt’s Christians.',
  Copernicus:
    'Five known planets circle it. The nearest goes around in 18 hours, so close to the star that its surface is probably molten rock.',
  Xihe: 'Named after the goddess of the Sun in Chinese myth. It has a planet.',
  Gumala: 'Named after a magic stone in Malay legend, by people in Brunei. It has a planet.',
  'Citalá': '“River of stars” in Nahuat, chosen by people in El Salvador. It has a planet.',
  Meleph: 'From the Arabic for “manger”. The brightest star of the Beehive cluster.',
  'Groombridge 1830': 'One of the fastest-moving stars in the sky. It is an old one, just passing through our part of the Galaxy.',
  Mago: 'Named after a national park in Ethiopia. It has a planet.',
  Chechia: 'Named after the red wool hat of Tunisia. It has a planet.',
  Formosa: 'Named after the old name of Taiwan. It has a planet.',
  Mira: '“Wonderful” in Latin. In 1596 it became the first star known to change: every eleven months it goes from easy to see to invisible without a telescope, and back.',
  'Alkalurops B': 'The fainter partner of Alkalurops: two stars like the Sun, close together.',
  Kamuy: 'Named after the gods of the Ainu people of Japan. It has a planet.',
  Inquill: 'Named after half of a pair of lovers in an Inca story, by people in Peru. It has a planet.',
  Bubup: '“Child” in the language of the Boonwurrung people of Australia. It has a planet.',
  Baekdu: 'Named after the highest mountain of Korea. Its planet is so close in that it should have been swallowed when the star swelled up.',
  Timir: '“Darkness” in Bengali. It has a planet.',
  'Tupã': 'Named after a god of the Guarani people of Paraguay. It has a planet.',
  'Bélénos': 'Named after the god of light of ancient Gaul. It has a planet.',
  Tupi: 'Named after a people of the coast of Brazil. It has a planet.',
  Dofida: '“Our star” in the language of Nias, an island of Indonesia. It has a planet.',
  Buna: '“Coffee” in Ethiopia, where it comes from. It has a planet.',
  Aiolos: 'Named after the Greek god of the winds. A young star, whose giant planet has been photographed.',
  Rapeto: 'Named after a giant of Malagasy stories. It has a planet.',
  Uklun: '“Us” in the language of the Pitcairn Islands. It has a planet.',
  Itonda: '“All that is beautiful” in the Myene language of Gabon. It has a planet.',

  // Without a name of their own.
  '61 Cyg':
    'The first star whose distance anyone measured, in 1838. Two orange dwarfs, which take about 700 years to circle each other.',
  'τ Cet': 'The nearest single star much like the Sun. In 1960 it was one of the first two that anyone listened to for signals from other civilizations.',
  'β Pic': 'A very young star with a disk of dust that we see from the side. Three giant planets circle in it.',
  'δ Cep':
    'It swells and shrinks every 5.4 days. The brighter such a star, the slower it beats, and that is how the distances to other galaxies were first measured.',
  'P Cyg': 'It appeared out of nowhere in 1600, faded, and came back. One of the brightest stars of our galaxy, and unstable.',
  'ε Ind': 'One of the nearest stars much like the Sun, with a cold giant planet that the Webb telescope has photographed.',
  '18 Sco': 'One of the closest matches to the Sun of all the stars you can see without a telescope.',
  'ρ Cas': 'One of the brightest stars you can see: hundreds of thousands of Suns. Every few decades it throws off some of its air and turns dim.',
  'ε1 Lyr': 'The Double Double. Binoculars show two stars, and a telescope shows that each of them is two.',
  'ε2 Lyr': 'The Double Double. Binoculars show two stars, and a telescope shows that each of them is two.',
  'μ Col': 'A runaway. It was thrown out of Orion some 2.5 million years ago, and another star, AE Aurigae, went the opposite way.',
  '24 Com': 'A small telescope shows an orange star beside a blue one.',
  // Neighbors of the Sun that are too faint to see from here. They are only there among the stars.
  'Proxima Centauri':
    'The nearest star of all after the Sun, and still much too faint to see without a telescope. It was only found in 1915. It circles Alpha Centauri once in about half a million years, with two small planets of its own. Now and then it flares: in 2016 it was 68 times as bright as usual for a moment.',
  'Barnard’s Star':
    'No star crosses our sky faster: in a lifetime it moves by about half the width of the Moon. Four planets lighter than the Earth circle it, each in less than a week.',
  'Wolf 359': 'A star only some 40% wider than Jupiter. It flares all the time: Hubble once counted 32 flares in two hours. In Star Trek, a great battle was fought here.',
  'Lalande 21185': 'In about 20,000 years it will be only 4.7 light-years away, little more than half as far as now. Two planets are known here.',
  'Lacaille 9352': 'The first red dwarf whose width was ever measured. It has several planets, a little heavier than the Earth.',
  'Lacaille 8760': 'The brightest red dwarf in our sky. Even so, only the best eyes can just make it out, from the darkest places.',
  'Ross 248':
    'From about 33,000 years from now it will be the nearest star to the Sun, for some 9,000 years. Voyager 2 is going its way, and will pass it at 1.7 light-years in about 40,000 years.',
  'Ross 128': 'A calm red dwarf with a planet about as heavy as the Earth, or a little more, that goes around it in ten days. In 2017 strange radio signals seemed to come from here. They came from satellites.',
  'UV Ceti': 'In 1952 it became 75 times as bright within 20 seconds. Stars that flare like this are named after it. It and its twin circle each other every 26 years.',
  'Luyten 726-8 A': 'One of two small twins that circle each other every 26 years. The other is UV Ceti, the most famous of all the stars that flare.',
  'EZ Aquarii': 'It looks like one star and is three, all of them small and red. Two of them circle each other in less than four days.',
  'Groombridge 34': 'It and a smaller red dwarf circle each other in about a thousand years. Two planets of its own are known.',
  'Groombridge 34 B': 'The smaller of two red dwarfs that circle each other in about a thousand years.',
  'Luyten’s Star':
    'In 2017 a radio message was sent here from Norway, with music in it. If anyone answers, we could hear it by 2042. Procyon is very bright in its sky, because it is hardly more than a light-year away.',
  'Teegarden’s Star': 'It was only found in 2003, although few stars are nearer. It is more than 8 billion years old, and has at least three planets.',
  'Kapteyn’s Star':
    'It goes around the Galaxy the wrong way. It is about 11 billion years old, and may come from a small galaxy that ours has swallowed. About 10,900 years ago it passed us at 7 light-years.',
  'Kruger 60': 'Two red dwarfs circle each other here every 45 years. This is the larger one.',
  'Kruger 60 B': 'The smaller of two red dwarfs that circle each other every 45 years. It flares, sometimes for as long as an hour.',
  'Wolf 1061': 'Three planets are known here, all of them heavier than the Earth. On the middle one it might just be cool enough for water.',
  'Van Maanen’s Star':
    'The nearest dead star that is all alone. It is two thirds as heavy as the Sun, and little wider than the Earth. A photograph of its light from 1917 held the first sign that other stars have planets, but nobody noticed until 2016.',
  'AD Leonis': 'One of the most restless stars near us. It flares again and again, in everything from radio waves to X-rays.',
  'EV Lacertae': 'On April 25, 2008 it let go of the brightest flare that had ever been seen from another star, thousands of times as powerful as the largest known from the Sun.',
  'AU Microscopii': 'A newborn: it is only some 22 million years old. It still has the wide disk of dust that its planets were made from. Two are known for certain.',
  'VB 10': 'When it was found in 1944, it was the faintest and the lightest star known. It is only just heavy enough to burn at all.',
  Orkaria:
    'Its planet, Enaiposha, is of a kind that our solar system doesn’t have: larger than the Earth and smaller than Neptune, under a deep and hazy atmosphere. The names are Maa, from Kenya, for red ochre and a great water.',
  'TRAPPIST-1': 'Seven planets about as large as the Earth circle this star, all of them closer to it than Mercury is to the Sun. The star itself is only a little wider than Jupiter.',
  'L 98-59': 'A red dwarf with five known planets.',
  'LHS 3844': 'It is also called Batsũ̀, “hummingbird” in the Bribri language of Costa Rica. Its planet is Kua’kua, “butterfly”.',
  Gar: '“Flame” in Basque.',
  Noquisi: '“Star” in Cherokee. Its planet is called Awohali, “eagle”.',
  Añañuca: 'Named after a wildflower of Chile. Its planet, Tahay, is called after a flower that blooms for only about eight hours a year.',
  Maru: '“Sky” in Korean.',
  'Luhman 16':
    'Two brown dwarfs, the nearest of their kind: too heavy for planets, and never heavy enough to catch fire like stars. Nobody knew of them until 2013, although only Alpha Centauri and Barnard’s Star are nearer.',
  'WISE 0855-0714':
    'The coldest thing of its kind that is known: about as cold as the inside of a refrigerator. It is only a few times as heavy as Jupiter, and belongs to no star. It was found in 2013 by its faint warmth. It gives off no light that an eye could see, so it is drawn far too bright here.',
  'SCR 1845-6357': 'One of the smallest stars there are, with a brown dwarf beside it.',
  'DENIS 1048-3956': 'One of the smallest and coolest stars there are.',
  'Scholz’s Star':
    'About 80,000 years ago it flew past us at about one light-year, through the farthest comets that belong to the Sun. It is really two: a tiny red star, and a brown dwarf beside it.',
  'Gliese 710':
    'It is coming straight for us. In about 1.3 million years it will pass at a sixth of a light-year, nearer than any other star we know of, and shine as bright as the brightest planets. It will plow through the cloud of comets around the Sun and send some of them our way.',
  'Sirius B': 'What is left of a star that died long ago: as heavy as the Sun, and smaller than the Earth. It circles Sirius every 50 years.',
  'Procyon B': 'What is left of a star that died long ago. It circles Procyon every 41 years.',
  'Keid B': 'The first white dwarf that anyone recognized, in 1910. It and faint Keid C circle each other, far from Keid itself.',
  'Keid C': 'It and a white dwarf, Keid B, circle each other, far from Keid itself.',
  'HIP 24575': 'AE Aurigae, a runaway. It was thrown out of Orion some 2.5 million years ago, and now lights up the Flaming Star Nebula in passing.',
  'HIP 77442': 'R Coronae Borealis. Every few years it all but vanishes behind clouds of its own soot, and takes months to come back.',
  'HIP 114189': 'HR 8799. In 2008 its planets became the first of any other star to be photographed as a family. Four are known.',
  'HIP 76976': 'The Methuselah star: one of the oldest known, almost as old as the universe.',
  'HIP 87382': 'It may be a lost sibling of the Sun, born from the same cloud 4.6 billion years ago.',
};

const CLASS = [...'OBAFGKMCSWDLTY'];
/** Roughly how hot a star's surface is, in kelvins, at the start of each class, for dwarfs and for giants. */
const HEAT = {
  O: [48000, 45000],
  B: [31000, 29000],
  A: [9900, 9800],
  F: [7250, 7150],
  G: [5950, 5600],
  K: [5280, 4800],
  M: [3850, 3820],
  end: [2300, 2900],
};
/** What bigger and smaller stars of each color are called. The Sun counts as yellow, although it is really white. */
const COLOR = { O: 'blue', B: 'blue-white', A: 'white', F: 'yellow-white', G: 'yellow', K: 'orange', M: 'red' };
const SIZE = { 1: 'supergiant', 2: 'bright giant', 3: 'giant', 6: 'giant that pulses' };
const PULSES = 6;

/** How much less of a star's light is visible than of the Sun's, in magnitudes, by temperature (after Reed 1998). */
function hidden(kelvin) {
  const x = Math.log10(kelvin) - 4;
  return -8.499 * x ** 4 + 13.421 * x ** 3 - 8.131 * x ** 2 - 3.901 * x - 0.438;
}
/**
 * Small stars give off so little of their light where we can see it that their brightness says little about their size, so they come with a
 * list. By class and tenth: how hot, in kelvins, and how wide, in Suns. From Eric Mamajek's table of dwarfs. The last three never caught fire.
 */
const SMALL = {
  M: [[3850, 0.588], [3660, 0.501], [3560, 0.446], [3430, 0.361], [3210, 0.274], [3060, 0.196], [2810, 0.137], [2680, 0.12], [2570, 0.114], [2380, 0.102]],
  L: [[2270, 0.102], [2160, 0.099], [2060, 0.097], [1920, 0.095], [1810, 0.093], [1710, 0.091], [1550, 0.09], [1530, 0.089], [1420, 0.088], [1370, 0.09]],
  T: [[1255, 0.098], [1235, 0.099], [1200, 0.1], [1180, 0.1], [1170, 0.1], [1160, 0.101], [1040, 0.099], [825, 0.097], [680, 0.095], [560, 0.098]],
  Y: [[450, 0.104], [360, 0.103], [320, 0.102], [285, 0.102], [250, 0.101]],
};
/** What has been measured better than any table can tell: how hot, how wide at its waist, and how much of its height its spin takes off. */
export const KNOWN = {
  Betelgeuse: [3600, 764],
  Antares: [3660, 680],
  'The Garnet Star': [3750, 762],
  Mira: [3000, 370],
  Rigel: [12100, 74],
  Deneb: [8900, 138],
  Canopus: [7400, 73],
  Aldebaran: [3900, 45],
  Polaris: [6015, 46],
  Arcturus: [4286, 25.4],
  Capella: [4970, 12],
  Pollux: [4810, 9],
  Sirius: [9845, 1.71],
  Procyon: [6582, 2.04],
  Vega: [9500, 2.73, 0.11],
  Altair: [7700, 2.01, 0.22],
  Regulus: [12700, 4.21, 0.24],
  Achernar: [14900, 9.16, 0.26],
  'Rigil Kentaurus': [5748, 1.22],
  Toliman: [5154, 0.86],
  Ran: [5085, 0.74],
  'Proxima Centauri': [2992, 0.154],
  'Barnard’s Star': [3195, 0.187],
  'Lalande 21185': [3600, 0.39],
  'Lacaille 9352': [3690, 0.47],
  'Wolf 359': [2750, 0.144],
  'AU Microscopii': [3665, 0.82],
  'VB 10': [2510, 0.118],
  'Teegarden’s Star': [3034, 0.12],
  'TRAPPIST-1': [2566, 0.119],
  'L 98-59': [3415, 0.316],
  'DENIS 1048-3956': [2330, 0.108],
  'Sirius B': [25000, 0.0081],
  'Procyon B': [7740, 0.0123],
  'Van Maanen’s Star': [6130, 0.0113],
  'WISE 0855-0714': [276, 0.1],
};
/** What can be worked out about a star from its brightness, its distance in light-years and its spectral type. */
export function measure({ name, mag, ly, kind, size }) {
  const letter = kind < 255 ? CLASS[Math.floor(kind / 10)] : null,
    big = (size && size < 4) || size === PULSES ? 1 : 0,
    out = { letter, size, ly, color: COLOR[letter] };
  if (HEAT[letter]) {
    const next = HEAT['OBAFGKM'['OBAFGKM'.indexOf(letter) + 1] ?? 'end'][big],
      from = HEAT[letter][big];
    out.kelvin = from * (next / from) ** ((kind % 10) / 10);
  }
  // One that comes and goes has no brightness of its own to reckon with.
  if (ly && size !== PULSES) {
    const absolute = mag - 5 * Math.log10(ly / 32.6156);
    out.suns = 10 ** (0.4 * (4.83 - absolute)); // in visible light
    if (out.kelvin) {
      out.power = 10 ** (0.4 * (4.74 - absolute - hidden(out.kelvin))); // in all its light. The Sun is 1
      if (letter !== 'M' || big) out.wide = Math.sqrt(out.power) / (out.kelvin / 5772) ** 2;
    }
  }
  const small = !big && SMALL[letter]?.[kind % 10];
  if (small) [out.kelvin, out.wide] = small;
  if (letter === 'D') out.wide = 0.012; // a little wider than the Earth, all of them
  if (KNOWN[name]) [out.kelvin, out.wide, out.flat = 0] = KNOWN[name];
  return out;
}

const article = word => (/^[aeiou]/.test(word) ? 'An' : 'A');
/** "An orange giant", "A red dwarf", "A yellow star much like the Sun". */
export function kindOfStar({ letter, size, color }) {
  if (letter === 'W') return 'A star that has blown off its outer layers';
  if (letter === 'C') return size === PULSES ? 'A carbon star that pulses' : 'A carbon star';
  if (letter === 'S') return size === PULSES ? 'A red giant that pulses' : 'A red giant with odd metals in its air';
  if (letter === 'D') return 'A white dwarf';
  if ('LTY'.includes(letter ?? '-')) return 'A brown dwarf';
  if (!color) return 'A star';
  if (SIZE[size]) return `${article(color)} ${color} ${SIZE[size]}`;
  if (letter === 'K' && size === 5) return 'An orange dwarf';
  if (letter === 'M') return size === 5 ? 'A red dwarf' : 'A red giant';
  return `${article(color)} ${color} star`;
}
/** What it means to be a star of this kind. */
function life({ letter, size, wide, power }) {
  if (size === PULSES) return 'It is near the end of its life. Over many months it swells and shrinks, and its light comes and goes.';
  if (letter === 'W') return 'Such stars are heavy, very hot, and close to exploding.';
  if (letter === 'C') return 'It has dredged up so much carbon that soot reddens its light.';
  if (letter === 'D') return 'That is what a star like the Sun leaves behind when it dies: a core about as small as the Earth, which burns nothing any more and only cools.';
  if ('LTY'.includes(letter ?? '-')) return 'It never became heavy enough to catch fire the way a star does, and has been cooling since the day it was born.';
  if (size === 1 && power < 2e4) return 'It is several times heavier than the Sun, and has swollen enormously.';
  if (size === 1)
    return 'OBA'.includes(letter)
      ? 'It is far heavier than the Sun, burns its fuel thousands of times faster, and will end in an explosion.'
      : 'It is far heavier than the Sun, has swollen enormously, and will probably end in an explosion.';
  if (size === 2 || size === 3)
    return {
      O: 'It is far heavier than the Sun, and will explode within a few million years.',
      B: 'It is several times heavier than the Sun, and has begun to run out of fuel.',
      A: 'It is about twice as heavy as the Sun, and has begun to swell as its fuel runs out.',
      F: 'The fuel at its center has run out, and it is swelling and cooling.',
      G: 'The fuel at its center has run out, and it has swollen and cooled.',
      K: 'The Sun will look much like this in some five to seven billion years, when it has used up the fuel at its center.',
      M: 'It is near the end of its life, swollen and cool, and is blowing its outer layers into space.',
    }[letter];
  if (size === 4) return 'It is about to swell into a giant.';
  return {
    O: 'Stars this hot are rare, and last only a few million years.',
    B: 'It is several times heavier than the Sun, and will last only a few hundred million years at most.',
    A: 'It is about twice as heavy as the Sun, hotter, and will last a tenth as long or a little more.',
    F: 'It is a little heavier, hotter and brighter than the Sun.',
    G: wide > 1.7 ? 'It is about as hot as the Sun, but bigger.' : 'It is much like the Sun.',
    K: 'It is smaller and cooler than the Sun, and will outlive it by far.',
    M: 'Three out of four stars are like this: small, cool and so sparing with their fuel that not one has ever burned out.',
  }[letter];
}

/** What it takes to see something of this brightness from a dark place. */
export const toSee = mag =>
  mag < 1.6
    ? 'Easily, even from a city'
    : mag < 3.4
      ? 'With the naked eye, even from a town'
      : mag < 5
        ? 'With the naked eye, away from city lights'
        : mag < 6.3
          ? 'Just barely with the naked eye, somewhere really dark'
          : mag < 9.5
            ? 'With binoculars'
            : mag < 13
              ? 'With a small telescope'
              : mag < 17
                ? 'With a large telescope'
                : 'Only with the great telescopes of observatories';

/** For those that hide in the glare of another star. */
export const GLARE = { 'Sirius B': 'With a good telescope, right beside Sirius', 'Procyon B': 'With a very good telescope, right beside Procyon' };
/** What it takes to see one. A brown dwarf glows, but almost only in infrared, which no eye can see. */
const seeing = ({ name, size, mag }, { letter }) =>
  size === PULSES ? 'Now and then, when it is at its brightest' : 'LTY'.includes(letter ?? '-') ? 'Not with our eyes. It glows in infrared' : (GLARE[name] ?? toSee(mag));
/** How much light we see of it, next to the Sun. */
const shines = suns =>
  suns < 1e-3
    ? `One part in ${num(+(1 / suns).toPrecision(2))} of the Sun, to our eyes`
    : suns < 0.95
      ? `${roughly(suns * 100)}% of the Sun, to our eyes`
      : suns < 1.05
        ? 'The Sun'
        : `${roughly(suns)} Suns, to our eyes`;
/** How wide it is, next to a world that we know. */
function widthOf(wide) {
  const than = (x, name) => (x > 0.93 && x < 1.07 ? `About the same as ${name}` : `About ${roughly(x)} times ${name}`);
  if (wide < 0.03) return than(wide * 109.2, 'the Earth');
  return wide < 0.16 ? than(wide * 9.951, 'Jupiter') : than(wide, 'the Sun') + orbits(wide);
}
const celsius = kelvin => num(kelvin < 400 ? Math.round(kelvin - 273) : Math.round((kelvin - 273) / 100) * 100);

/** `star`: { name, code, hip, mag, ly, kind, size, planets }. */
export function describe(star) {
  const m = measure(star),
    told = STORY[star.name] ?? STORY[star.code] ?? STORY[`HIP ${star.hip}`],
    kind = kindOfStar(m),
    means = life(m);
  return {
    text: [told, `${kind}.${means ? ` ${means}` : ''}`].filter(Boolean),
    facts: [
      ['Distance', star.ly ? lightYears(star.ly) : 'Not measured well enough to say'],
      star.ly && ['Light left it', lightLeft(star.ly)],
      m.suns && !'LTY'.includes(m.letter ?? '-') && ['Shines like', shines(m.suns)],
      m.wide && ['Width', widthOf(m.wide)],
      m.kelvin && ['Surface', `About ${celsius(m.kelvin)} °C`],
      star.planets && ['Known planets', num(star.planets)],
      ['To see it', seeing(star, m)],
    ],
  };
}
/** The Sun's width is 0.0093 of Earth's distance from it, so a big enough star would swallow planets. */
const orbits = wide => {
  const reach = [
    [1200, 'Jupiter'],
    [360, 'Mars'],
    [236, 'Earth'],
    [171, 'Venus'],
    [92, 'Mercury'],
  ].find(o => wide > o[0]);
  return reach ? `, enough to swallow ${reach[1]}` : '';
};
