/**
 * places.ts — what the Address box offers while it is being typed.
 *
 * Two lists in one: the main places of Kathmandu, Lalitpur and Bhaktapur
 * below, and every address already saved on a patient. An address typed once
 * is therefore offered the next time with nothing to set up, and one corrected
 * on the patient stops being offered.
 */

// prettier-ignore
export const PLACES: readonly string[] = [
  // Kathmandu
  "Kathmandu", "Aarubari", "Aloknagar", "Anamnagar", "Asan", "Attarkhel", "Babarmahal", "Bafal", "Bagbazar", "Balaju", "Balambu",
  "Balkhu", "Baluwatar", "Banasthali", "Bansbari", "Basantapur", "Basundhara", "Battisputali", "Besigaun", "Bhatbhateni",
  "Bhimsengola", "Bijeshwari", "Bishalnagar", "Boudha", "Buddhanagar", "Budhanilkantha", "Chabahil", "Chakrapath", "Chandol",
  "Chandragiri", "Chapali", "Chhauni", "Chhetrapati", "Chobhar", "Chuchepati", "Dakshindhoka", "Dakshinkali", "Dallu", "Danchhi",
  "Dhalko", "Dhapasi", "Dharmasthali", "Dhumbarahi", "Dhungedhara", "Dillibazar", "Durbarmarg", "Gairidhara", "Gaurighat",
  "Gaushala", "Ghattekulo", "Gokarna", "Gokarneshwor", "Goldhunga", "Golfutar", "Gongabu", "Gothatar", "Greenland", "Gyaneshwor",
  "Hadigaun", "Hattigauda", "Hattisar", "Hepali", "Ichangunarayan", "Indrachowk", "Jadibuti", "Jamal", "Jhochhen", "Jorpati",
  "Kadaghari", "Kageshwori Manohara", "Kalanki", "Kaldhara", "Kalikasthan", "Kalimati", "Kalopul", "Kamaladi", "Kamalpokhari",
  "Kantipath", "Kapan", "Kavresthali", "Kirtipur", "Koteshwor", "Kuleshwor", "Lagan", "Lainchaur", "Lazimpat", "Lolang",
  "Machhapokhari", "Maharajgunj", "Mahankal", "Maitidevi", "Maitighar", "Makalbari", "Manamaiju", "Mandikatar", "Manohara",
  "Matatirtha", "Mhepi", "Mid Baneshwor", "Minbhawan", "Mitrapark", "Mulpani", "Nagarjun", "Naikap", "Narayantar", "Narephant",
  "Naxal", "Naya Bazar", "Nayapati", "New Baneshwor", "New Buspark", "New Road", "Old Baneshwor", "Ombahal", "Panga",
  "Panipokhari", "Pashupati", "Pasikot", "Pepsicola", "Pharping", "Phutung", "Putalisadak", "Rabibhawan", "Ramkot", "Raniban",
  "Ratnapark", "Ratopul", "Samakhusi", "Sankhu", "Satungal", "Setopul", "Shankharapur", "Shantinagar", "Sifal", "Sinamangal",
  "Sitapaila", "Soalteemod", "Sorhakhutte", "Subidhanagar", "Sukedhara", "Sundarijal", "Sundhara", "Swayambhu", "Syuchatar",
  "Tahachal", "Tarkeshwar", "Teku", "Thahiti", "Thali", "Thamel", "Thankot", "Thapagaun", "Thapathali", "Tilganga", "Tinkune",
  "Tinthana", "Tokha", "Tripureshwor", "Tusal", "Tyanglaphat",
  // Lalitpur
  "Lalitpur", "Badikhel", "Bagdol", "Bajrabarahi", "Bakhundole", "Balkumari", "Bhaisepati", "Bhanimandal", "Bishankhunarayan",
  "Bungamati", "Chakupat", "Changathali", "Chapagaun", "Chhampi", "Chyasal", "Dhapakhel", "Dhobighat", "Dholahiti", "Dukuchhap",
  "Ekantakuna", "Gabahal", "Godawari", "Gotikhel", "Gwarko", "Harihar Bhawan", "Harisiddhi", "Hattiban", "Imadol", "Jawalakhel",
  "Jhamsikhel", "Jharuwarasi", "Jwagal", "Khokana", "Khumaltar", "Konjyosom", "Kumaripati", "Kumbheshwor", "Kupondole", "Kusunti",
  "Lagankhel", "Lamatar", "Lele", "Lubhu", "Mahalaxmi", "Mahalaxmisthan", "Manbhawan", "Mangalbazar", "Nakhipot", "Nakkhu",
  "Natole", "Patan", "Patan Dhoka", "Pulchowk", "Sainbu", "Sanagau", "Sanepa", "Sankhamul", "Satdobato", "Saugal", "Siddhipur",
  "Sunakothi", "Talchhikhel", "Taukhel", "Thaiba", "Thasikhel", "Thecho", "Tikabhairab", "Tikathali", "Tutepani",
  // Bhaktapur
  "Bhaktapur", "Bageshwori", "Balkot", "Bhelukhel", "Biruwa", "Bode", "Byasi", "Changunarayan", "Chhaling", "Chyamhasingh",
  "Dadhikot", "Dattatraya", "Dudhpati", "Duwakot", "Gatthaghar", "Golmadhi", "Gundu", "Itachhen", "Jagati", "Jhaukhel",
  "Kamalbinayak", "Katunje", "Kaushaltar", "Kharipati", "Libali", "Lokanthali", "Madhyapur Thimi", "Nagadesh", "Nagarkot",
  "Nalinchowk", "Naya Thimi", "Radhe Radhe", "Sallaghari", "Sanothimi", "Sipadol", "Sirutar", "Srijananagar", "Sudal",
  "Sukuldhoka", "Suryabinayak", "Tachapal", "Tathali", "Taumadhi", "Telkot", "Thimi", "Tigani",
];

const low = (s: string) => s.trim().toLowerCase();

/**
 * The addresses that begin with what was typed, or have a word that does.
 * `saved` is the clinic's own, most used first: those lead. After a comma only
 * the last part is matched ("Ward 4, Bal"). An address typed in full comes
 * first, so choosing the first row never turns it into a longer one. Somebody
 * typing in capitals is offered capitals.
 */
export function matchAddresses(typed: string, saved: readonly string[], limit = 8): string[] {
  const text = low(typed);
  if (!text) return [];

  const spelled = new Map(PLACES.map((p) => [low(p), p]));
  const all = new Map<string, string>();
  for (const s of saved) if (low(s) && !all.has(low(s))) all.set(low(s), spelled.get(low(s)) ?? s.trim());
  for (const p of [...PLACES].sort((a, b) => a.localeCompare(b))) if (!all.has(low(p))) all.set(low(p), p);

  const find = (q: string) => {
    const begins: string[] = [];
    const inside: string[] = [];
    for (const [key, shown] of all) {
      if (key === q) begins.unshift(shown);
      else if (key.startsWith(q)) begins.push(shown);
      else if (key.split(/[\s,/-]+/).some((_, i, words) => words.slice(i).join(" ").startsWith(q))) inside.push(shown);
    }
    return [...begins, ...inside];
  };

  let found = find(text);
  const comma = typed.lastIndexOf(",");
  const last = comma < 0 ? "" : low(typed.slice(comma + 1));
  if (last) found = [...found, ...find(last).filter((f) => !f.includes(",")).map((f) => `${typed.slice(0, comma).trim()}, ${f}`)];

  if (found.length === 1 && low(found[0]!) === text) return [];
  const letters = typed.replace(/[^\p{L}]/gu, "");
  const capitals = letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
  return [...new Set(found.map((f) => (capitals ? f.toUpperCase() : f)))].slice(0, limit);
}
