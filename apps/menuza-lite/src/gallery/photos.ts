export const KINDS = {
  tiffin: 'Tiffin', rice: 'Rice, biryani and meals', starters: 'Starters', gravies: 'Gravies', breads: 'Parotta and breads',
  chinese: 'Fried rice and noodles', snacks: 'Snacks', sweets: 'Sweets and ice cream', drinks: 'Drinks',
} as const;
export type PhotoKind = keyof typeof KINDS;

type Version = '2.0' | '2.5' | '3.0' | '4.0';
/** Only licences that allow use in a paid product and allow cropping. */
export type Licence = 'CC0' | 'Public domain' | `CC BY ${Version}` | `CC BY-SA ${Version}`;

interface LibraryPicture {
  id: string;
  nameEn: string;
  nameTa: string;
  kind: PhotoKind;
  /** Other names and spellings an owner may type, in either language. */
  otherNames: readonly string[];
  /** A file in ./photos */
  file: string;
}
/** A photograph of the real dish, with its credits. */
export interface CreditedPhoto extends LibraryPicture {
  illustration?: false;
  author: string;
  licence: Licence;
  licenceUrl: string;
  sourceUrl: string;
}
/** A made picture of how the dish usually looks. Nobody photographed it, so it has no credits, and the picker says so. */
export interface Illustration extends LibraryPicture { illustration: true }
export type LibraryPhoto = CreditedPhoto | Illustration;

/** Nothing that looks drawn. While this is empty, the dish form offers uploading alone. */
export const PHOTOS: readonly LibraryPhoto[] = [
  { id: 'idli', nameEn: 'Idli', nameTa: 'இட்லி', kind: 'tiffin', otherNames: ['idly', 'இட்டிலி'], file: 'idli.webp', author: 'PrasanthR', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Breakfast_idli_sambar.jpg' },
  { id: 'podi-idli', nameEn: 'Podi Idli', nameTa: 'பொடி இட்லி', kind: 'tiffin', otherNames: ['gunpowder idli', 'mini idli'], file: 'podi-idli.webp', author: 'Andy Li', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:FRIED_PODI_IDLY_-_Mini_Madras_2026-03-13.jpg' },
  { id: 'plain-dosa', nameEn: 'Plain Dosa', nameTa: 'சாதா தோசை', kind: 'tiffin', otherNames: ['sada dosa', 'dosai', 'paper roast'], file: 'plain-dosa.webp', author: 'Andy Li', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:PLAIN_DOSA_-_Mini_Madras_2026-03-13.jpg' },
  { id: 'masala-dosa', nameEn: 'Masala Dosa', nameTa: 'மசாலா தோசை', kind: 'tiffin', otherNames: ['masal dosai'], file: 'masala-dosa.webp', author: 'Billjones94', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Masala_Dosa_served_as_lunch_in_Howrah_Maidan,_West_Bengal.jpg' },
  { id: 'ghee-roast', nameEn: 'Ghee Roast', nameTa: 'நெய் ரோஸ்ட்', kind: 'tiffin', otherNames: ['ghee dosa', 'nei roast', 'cone dosa'], file: 'ghee-roast.webp', author: 'Pravega', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Dosa_with_Chutney_and_Sambhar.jpg' },
  { id: 'rava-dosa', nameEn: 'Rava Dosa', nameTa: 'ரவா தோசை', kind: 'tiffin', otherNames: ['onion rava dosa', 'rava roast'], file: 'rava-dosa.webp', author: 'Chaitanya.lala', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Rava_dosa.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Rava_dosa.JPG' },
  { id: 'parotta', nameEn: 'Parotta', nameTa: 'பரோட்டா', kind: 'breads', otherNames: ['porotta', 'barotta'], file: 'parotta.webp', author: 'Prof tpms', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Parotta_at_Shahi_Taj_Restaurant,_Dasarahalli,_Bangalore,_India.jpg' },
  { id: 'kothu-parotta', nameEn: 'Chicken Kothu Parotta', nameTa: 'சிக்கன் கொத்து பரோட்டா', kind: 'breads', otherNames: ['kothu porotta', 'kottu', 'கொத்து பரோட்டா'], file: 'kothu-parotta.webp', author: 'Sayaanakmalaysia92', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Chicken_Kottu_at_KL.jpg' },
  { id: 'naan', nameEn: 'Naan', nameTa: 'நான்', kind: 'breads', otherNames: ['butter naan', 'plain naan', 'tandoori naan', 'பட்டர் நான்'], file: 'naan.webp', author: 'Andy Li', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Plain_Naan_-_Gurkha_Kitchen_2025-10-17.jpg' },
  { id: 'garlic-naan', nameEn: 'Garlic Naan', nameTa: 'பூண்டு நான்', kind: 'breads', otherNames: ['butter garlic naan', 'கார்லிக் நான்'], file: 'garlic-naan.webp', author: 'Benoît Prieur', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Restaurant_Rajasthan_(Paris)_-_Garlic_Naan_(2).jpg' },
  { id: 'chicken-biryani', nameEn: 'Chicken Biryani', nameTa: 'சிக்கன் பிரியாணி', kind: 'rice', otherNames: ['briyani', 'dum biryani'], file: 'chicken-biryani.webp', author: 'Apurv013', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Chicken_Biryani_3.jpg' },
  { id: 'mutton-biryani', nameEn: 'Mutton Biryani', nameTa: 'மட்டன் பிரியாணி', kind: 'rice', otherNames: ['briyani', 'goat biryani'], file: 'mutton-biryani.webp', author: 'Miansari66', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Mutton_Biryani..JPG' },
  { id: 'veg-biryani', nameEn: 'Vegetable Biryani', nameTa: 'வெஜிடபிள் பிரியாணி', kind: 'rice', otherNames: ['veg briyani', 'pulao'], file: 'veg-biryani.webp', author: 'ShimaP', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Vegetablebiryani.jpg' },
  { id: 'chicken-fried-rice', nameEn: 'Chicken Fried Rice', nameTa: 'சிக்கன் ஃப்ரைட் ரைஸ்', kind: 'chinese', otherNames: ['fried rice'], file: 'chicken-fried-rice.webp', author: 'Andy Li', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Chicken_fried_rice_-_Stir_Fry_by_CK_2023-12-02.jpg' },
  { id: 'chicken-65', nameEn: 'Chicken 65', nameTa: 'சிக்கன் 65', kind: 'starters', otherNames: ['chilli chicken'], file: 'chicken-65.webp', author: 'Andy Li', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:CHICKEN_65_-_Mini_Madras_2026-05-14.jpg' },
  { id: 'chilli-chicken', nameEn: 'Chilli Chicken', nameTa: 'சில்லி சிக்கன்', kind: 'starters', otherNames: ['chili chicken'], file: 'chilli-chicken.webp', author: 'Netha Hussain', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Chinese_Chilli_chicken.jpg' },
  { id: 'tandoori-chicken', nameEn: 'Tandoori Chicken', nameTa: 'தந்தூரி சிக்கன்', kind: 'starters', otherNames: ['tandoori'], file: 'tandoori-chicken.webp', author: 'Miansari66', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tandoori_Chicken_1.JPG' },
  { id: 'fish-fry', nameEn: 'Fish Fry', nameTa: 'மீன் வறுவல்', kind: 'starters', otherNames: ['meen varuval', 'vanjaram fry'], file: 'fish-fry.webp', author: 'SerChevalerie', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pomfret_Rawa_Fry.jpg' },
  { id: 'paneer-butter-masala', nameEn: 'Paneer Butter Masala', nameTa: 'பன்னீர் பட்டர் மசாலா', kind: 'gravies', otherNames: ['paneer makhani', 'butter paneer'], file: 'paneer-butter-masala.webp', author: 'K.Sreeram Wiki', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Butter_Naan_With_Paneer_Butter_Masala.jpg' },
  { id: 'palak-paneer', nameEn: 'Palak Paneer', nameTa: 'பாலக் பன்னீர்', kind: 'gravies', otherNames: ['spinach paneer'], file: 'palak-paneer.webp', author: 'Miansari66', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Palak_Paneer.JPG' },
  { id: 'chicken-curry', nameEn: 'Chicken Curry', nameTa: 'சிக்கன் குழம்பு', kind: 'gravies', otherNames: ['chicken gravy', 'chicken kuzhambu', 'chettinad chicken'], file: 'chicken-curry.webp', author: 'Abhilashsnair', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Chicken_curry_Trivandrum.jpg' },
  { id: 'egg-curry', nameEn: 'Egg Curry', nameTa: 'முட்டை மசாலா', kind: 'gravies', otherNames: ['egg masala', 'muttai kuzhambu'], file: 'egg-curry.webp', author: 'Miansari66', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Aaloo_Anda_Curry_(Potato_with_Eggs).JPG' },
  { id: 'sambar', nameEn: 'Sambar', nameTa: 'சாம்பார்', kind: 'gravies', otherNames: ['sambhar'], file: 'sambar.webp', author: 'Miansari66', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Sambar.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sambar.JPG' },
  { id: 'rasam', nameEn: 'Rasam', nameTa: 'ரசம்', kind: 'gravies', otherNames: ['pepper rasam', 'saaru'], file: 'rasam.webp', author: 'Miansari66', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Rasam.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Rasam.JPG' },
  { id: 'samosa', nameEn: 'Samosa', nameTa: 'சமோசா', kind: 'snacks', otherNames: ['samoosa'], file: 'samosa.webp', author: 'आशीष भटनागर at Hindi Wikipedia', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Samosa01.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Samosa01.JPG' },
  { id: 'pakoda', nameEn: 'Pakoda', nameTa: 'பக்கோடா', kind: 'snacks', otherNames: ['pakora', 'onion pakoda', 'pakkoda', 'வெங்காய பக்கோடா'], file: 'pakoda.webp', author: 'Bhaskaranaidu', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Pakodi_1.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Pakodi_1.JPG' },
  { id: 'filter-coffee', nameEn: 'Filter Coffee', nameTa: 'ஃபில்டர் காபி', kind: 'drinks', otherNames: ['kaapi', 'degree coffee'], file: 'filter-coffee.webp', author: 'K.Sreeram 2603', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Memorable_Coffee.jpg' },
  { id: 'tea', nameEn: 'Tea', nameTa: 'டீ', kind: 'drinks', otherNames: ['chai', 'masala tea'], file: 'tea.webp', author: 'Miansari66', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Masala_Chai.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Masala_Chai.JPG' },
  { id: 'lemon-juice', nameEn: 'Lemon Juice', nameTa: 'எலுமிச்சை ஜூஸ்', kind: 'drinks', otherNames: ['fresh lime', 'lime juice', 'nimbu pani', 'lime soda'], file: 'lemon-juice.webp', author: 'Miansari66', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Shakanjbeen.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Shakanjbeen.JPG' },
  { id: 'lassi', nameEn: 'Lassi', nameTa: 'லஸ்ஸி', kind: 'drinks', otherNames: ['sweet lassi'], file: 'lassi.webp', author: 'Miansari66', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Punjabi_Lassi.JPG#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Punjabi_Lassi.JPG' },
  { id: 'falooda', nameEn: 'Falooda', nameTa: 'ஃபலூடா', kind: 'sweets', otherNames: ['faluda'], file: 'falooda.webp', author: 'Gkm563', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Falooda_dessert_topped_with_vermicelli_and_tutti_frutti_in_cup.jpg' },
  { id: 'gulab-jamun', nameEn: 'Gulab Jamun', nameTa: 'குலாப் ஜாமூன்', kind: 'sweets', otherNames: ['jamoon'], file: 'gulab-jamun.webp', author: 'Miansari66', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gulab_Jaman.JPG' },
  { id: 'kesari', nameEn: 'Kesari', nameTa: 'கேசரி', kind: 'sweets', otherNames: ['rava kesari', 'sheera', 'kesari bath'], file: 'kesari.webp', author: 'Saral Shots', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kesari_sweet.jpg' },
  { id: 'badam-kheer', nameEn: 'Badam Kheer', nameTa: 'பாதாம் கீர்', kind: 'drinks', otherNames: ['badam milk', 'almond milk', 'பாதாம் பால்'], file: 'badam-kheer.webp', author: 'Swathi sri srinivasa raghavan', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Badham_kheer.jpg' },
  { id: 'jalebi', nameEn: 'Jalebi', nameTa: 'ஜிலேபி', kind: 'sweets', otherNames: ['jangiri', 'jilebi'], file: 'jalebi.webp', author: 'Haroldandkumar at English Wikipedia', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:Jalebi_2.jpg#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Jalebi_2.jpg' },
  { id: 'kambu-dosa', nameEn: 'Kambu Dosa', nameTa: 'கம்பு தோசை', kind: 'tiffin', otherNames: ['millet dosa', 'bajra dosa'], file: 'kambu-dosa.webp', author: 'Jayaprakash smm', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kambu_Dosa.jpg' },
  { id: 'modak', nameEn: 'Modak', nameTa: 'மோதகம்', kind: 'sweets', otherNames: ['kozhukattai', 'modakam', 'கொழுக்கட்டை'], file: 'modak.webp', author: 'Dhondudagde', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:%E0%A4%89%E0%A4%95%E0%A4%A1%E0%A5%80%E0%A4%9A%E0%A5%87_%E0%A4%AE%E0%A5%8B%E0%A4%A6%E0%A4%95%E0%A5%A8.jpg' },
  { id: 'raita', nameEn: 'Raita', nameTa: 'ரைத்தா', kind: 'gravies', otherNames: ['thayir pachadi', 'தயிர் பச்சடி'], file: 'raita.webp', author: 'Olexdj', licence: 'Public domain', licenceUrl: 'https://commons.wikimedia.org/wiki/File:%D0%A0%D0%B0%D1%97%D1%82%D0%B0.jpg#Licensing', sourceUrl: 'https://commons.wikimedia.org/wiki/File:%D0%A0%D0%B0%D1%97%D1%82%D0%B0.jpg' },
  { id: 'french-fries', nameEn: 'French Fries', nameTa: 'பிரெஞ்ச் ஃப்ரைஸ்', kind: 'snacks', otherNames: ['finger chips', 'potato fries'], file: 'french-fries.webp', author: 'Santhosh annakili', licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en', sourceUrl: 'https://commons.wikimedia.org/wiki/File:Food_photography_fries.jpg' },
  { id: 'ven-pongal', nameEn: 'Ven Pongal', nameTa: 'வெண் பொங்கல்', kind: 'tiffin', otherNames: ['khara pongal', 'pongal', 'பொங்கல்'], file: 'ven-pongal.webp', illustration: true },
  { id: 'medu-vada', nameEn: 'Medu Vada', nameTa: 'மெது வடை', kind: 'tiffin', otherNames: ['ulundu vadai', 'vadai', 'உளுந்து வடை'], file: 'medu-vada.webp', illustration: true },
  { id: 'nethili-fry', nameEn: 'Nethili Fry', nameTa: 'நெத்திலி வறுவல்', kind: 'starters', otherNames: ['anchovy fry', 'nethili varuval'], file: 'nethili-fry.webp', illustration: true },
  { id: 'jigarthanda', nameEn: 'Jigarthanda', nameTa: 'ஜிகர்தண்டா', kind: 'drinks', otherNames: ['jil jil jigarthanda'], file: 'jigarthanda.webp', illustration: true },
  { id: 'paneer-tikka', nameEn: 'Paneer Tikka', nameTa: 'பன்னீர் டிக்கா', kind: 'starters', otherNames: ['grilled paneer'], file: 'paneer-tikka.webp', illustration: true },
  { id: 'egg-biryani', nameEn: 'Egg Biryani', nameTa: 'முட்டை பிரியாணி', kind: 'rice', otherNames: ['muttai biryani'], file: 'egg-biryani.webp', illustration: true },
];

const FILES = import.meta.glob<string>('./photos/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });

export const photoUrl = (photo: LibraryPhoto): string | undefined => FILES[`./photos/${photo.file}`];
