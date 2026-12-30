import type { FoodType } from '../types';
import type { TemplateId } from './looks';

/**
 * The shops the templates are made for, with the dishes such a shop usually sells. Names only: a price is the owner's to give.
 * One template per block:  # id | English | Tamil | group
 * One category per line:   English=Tamil: dish; dish
 * A dish is English=Tamil, "-" in front for non-veg and "~" for egg. Once written, a name can be repeated without its Tamil.
 */
const TEXT = `
# tiffin-centre | Tiffin centre | டிபன் சென்டர் | south
Morning tiffin=காலை டிபன்: Idli=இட்லி; Ven Pongal=வெண் பொங்கல்; Medu Vada=மெது வடை; Poori Masala=பூரி மசாலா
Dosa=தோசை: Plain Dosa=சாதா தோசை; Masala Dosa=மசாலா தோசை; Ghee Roast=நெய் ரோஸ்ட்; Onion Uthappam=வெங்காய ஊத்தப்பம்
Hot drinks=சூடான பானங்கள்: Filter Coffee=ஃபில்டர் காபி; Tea=டீ
# dosa-corner | Dosa corner | தோசை கார்னர் | south
Classic dosas=பாரம்பரிய தோசைகள்: Plain Dosa; Masala Dosa; Podi Dosa=பொடி தோசை; Onion Rava Dosa=வெங்காய ரவா தோசை
Special dosas=ஸ்பெஷல் தோசைகள்: Mysore Masala Dosa=மைசூர் மசாலா தோசை; Paneer Dosa=பன்னீர் தோசை; Cheese Dosa=சீஸ் தோசை; ~Egg Dosa=முட்டை தோசை
Uthappam=ஊத்தப்பம்: Onion Uthappam; Tomato Uthappam=தக்காளி ஊத்தப்பம்; Set Dosa=செட் தோசை
# idli-shop | Idli shop | இட்லி கடை | south
Idli=இட்லி: Idli; Podi Idli=பொடி இட்லி; Sambar Idli=சாம்பார் இட்லி; Kanchipuram Idli=காஞ்சிபுரம் இட்லி; Rava Idli=ரவா இட்லி
With idli=இட்லியுடன்: Medu Vada; Sambar Vada=சாம்பார் வடை; Curd Vada=தயிர் வடை
Hot drinks: Filter Coffee; Tea; Sukku Coffee=சுக்கு காபி
# veg-meals | Vegetarian meals hotel | சைவ சாப்பாடு ஹோட்டல் | south
Meals=சாப்பாடு: Full Meals=முழு சாப்பாடு; Mini Meals=மினி மீல்ஸ்; Parcel Meals=பார்சல் சாப்பாடு
Rice=சாதம்: Sambar Rice=சாம்பார் சாதம்; Curd Rice=தயிர் சாதம்; Vegetable Biryani=வெஜிடபிள் பிரியாணி
Sides=கூட்டு, பொரியல்: Poriyal=பொரியல்; Kootu=கூட்டு; Appalam=அப்பளம்; Payasam=பாயசம்
# non-veg-mess | Non-veg mess | அசைவ மெஸ் | south
Meals: -Non-veg Meals=அசைவ சாப்பாடு; -Fish Curry Meals=மீன் குழம்பு சாப்பாடு; Full Meals
Gravies=குழம்பு வகைகள்: -Chicken Gravy=சிக்கன் கிரேவி; -Mutton Kuzhambu=மட்டன் குழம்பு; -Fish Kuzhambu=மீன் குழம்பு
Fry=வறுவல்: -Mutton Chukka=மட்டன் சுக்கா; -Chicken Fry=சிக்கன் வறுவல்; -Fish Fry=மீன் வறுவல்; ~Omelette=ஆம்லெட்
# chettinad | Chettinad restaurant | செட்டிநாடு உணவகம் | south
Starters=தொடக்க உணவுகள்: -Chettinad Pepper Chicken=செட்டிநாடு மிளகு சிக்கன்; -Mutton Chukka; -Quail Fry=காடை வறுவல்; Mushroom Pepper Fry=காளான் மிளகு வறுவல்
Gravies: -Chettinad Chicken Kuzhambu=செட்டிநாடு கோழிக் குழம்பு; -Nattu Kozhi Kuzhambu=நாட்டுக்கோழிக் குழம்பு; ~Egg Masala=முட்டை மசாலா; Ennai Kathirikai=எண்ணெய் கத்திரிக்காய்
Tiffin and sweets=டிபன், இனிப்பு: Idiyappam=இடியாப்பம்; Kuzhi Paniyaram=குழிப் பணியாரம்; Paal Paniyaram=பால் பணியாரம்
# parotta-stall | Parotta stall | பரோட்டா கடை | south
Parotta=பரோட்டா: Parotta=பரோட்டா; Bun Parotta=பன் பரோட்டா; Coin Parotta=காயின் பரோட்டா; Nool Parotta=நூல் பரோட்டா
Kothu=கொத்து: ~Egg Kothu Parotta=முட்டை கொத்து பரோட்டா; -Chicken Kothu Parotta=சிக்கன் கொத்து பரோட்டா; Veg Kothu Parotta=வெஜ் கொத்து பரோட்டா
Sides: -Chicken Salna=சிக்கன் சால்னா; Vegetable Kurma=வெஜிடபிள் குருமா; ~Kalaki=கலக்கி; ~Omelette
# seafood | Seafood restaurant | கடல் உணவகம் | south
Fry: -Vanjaram Fry=வஞ்சிரம் வறுவல்; -Prawn Fry=இறால் வறுவல்; -Nethili Fry=நெத்திலி வறுவல்; -Squid Fry=கணவாய் வறுவல்
Gravies: -Fish Kuzhambu; -Prawn Thokku=இறால் தொக்கு; -Crab Masala=நண்டு மசாலா
Meals: -Fish Curry Meals; -Prawn Biryani=இறால் பிரியாணி; Curd Rice
# kerala | Kerala restaurant | கேரள உணவகம் | south
Breakfast=காலை உணவு: Appam=ஆப்பம்; Puttu and Kadala Curry=புட்டு, கடலைக் கறி; Idiyappam; Vegetable Stew=வெஜிடபிள் ஸ்டூ
Main dishes=முக்கிய உணவுகள்: Kerala Meals=கேரள சாப்பாடு; -Meen Moilee=மீன் மோளி; -Kerala Chicken Curry=கேரள சிக்கன் கறி; -Chicken Roast=சிக்கன் ரோஸ்ட்
Snacks=சிற்றுண்டி: Pazham Pori=பழம் பொரி; Banana Chips=வாழைக்காய் சிப்ஸ்; Sulaimani Tea=சுலைமானி டீ
# andhra | Andhra mess | ஆந்திரா மெஸ் | south
Meals: Andhra Meals=ஆந்திரா சாப்பாடு; -Non-veg Meals; Pappu Rice=பருப்பு சாதம்
Gravies: -Gongura Mutton=கோங்குரா மட்டன்; -Andhra Chicken Curry=ஆந்திரா சிக்கன் கறி; Gutti Vankaya=குத்தி வங்காயா
Starters: -Chilli Chicken=சில்லி சிக்கன்; -Chicken 65=சிக்கன் 65; Mirchi Bajji=மிளகாய் பஜ்ஜி
# udupi | Udupi restaurant | உடுப்பி உணவகம் | south
Tiffin=டிபன்: Neer Dosa=நீர் தோசை; Mysore Masala Dosa; Bisi Bele Bath=பிசிபேளாபாத்; Goli Baje=கோலி பஜே
Meals: Udupi Meals=உடுப்பி சாப்பாடு; Mini Meals; Curd Rice
Sweets and drinks=இனிப்பு, பானங்கள்: Kesari Bath=கேசரி பாத்; Filter Coffee; Badam Milk=பாதாம் பால்
# kongu | Kongu kitchen | கொங்கு நாட்டு சமையல் | south
Tiffin: Santhagai=சந்தகை; Kambu Dosa=கம்பு தோசை; Arisi Paruppu Sadam=அரிசி பருப்பு சாதம்
Gravies: -Pallipalayam Chicken=பள்ளிபாளையம் சிக்கன்; -Nattu Kozhi Kuzhambu; -Mutton Kuzhambu; Kollu Kuzhambu=கொள்ளுக் குழம்பு
Sweets=இனிப்புகள்: Oppittu=ஒப்பிட்டு; Elaneer Payasam=இளநீர் பாயசம்

# biryani | Biryani shop | பிரியாணி கடை | rice
Biryani=பிரியாணி: -Chicken Biryani=சிக்கன் பிரியாணி; -Mutton Biryani=மட்டன் பிரியாணி; ~Egg Biryani=முட்டை பிரியாணி; Kuska=குஸ்கா
Starters: -Chicken 65; -Chicken Lollipop=சிக்கன் லாலிபாப்; Gobi 65=கோபி 65
Extras=கூடுதல்: Onion Raita=வெங்காய பச்சடி; Brinjal Gravy=கத்திரிக்காய் கிரேவி; ~Boiled Egg=வேகவைத்த முட்டை; Bread Halwa=பிரெட் அல்வா
# military-hotel | Military hotel | மிலிட்டரி ஹோட்டல் | rice
Rice and meals=சாதம், சாப்பாடு: -Mutton Biryani; -Donne Biryani=தொன்னை பிரியாணி; -Non-veg Meals; Ragi Mudde=ராகி களி
Fry: -Mutton Chops=மட்டன் சாப்ஸ்; -Kheema Balls=கைமா உருண்டை; -Liver Fry=ஈரல் வறுவல்; -Chicken Fry
Gravies: -Paya=பாயா; -Mutton Kuzhambu; ~Egg Masala
# variety-rice | Variety rice shop | கலவை சாதம் கடை | rice
Rice: Lemon Rice=எலுமிச்சை சாதம்; Tamarind Rice=புளி சாதம்; Tomato Rice=தக்காளி சாதம்; Coconut Rice=தேங்காய் சாதம்; Curd Rice; Sambar Rice
Sides: Potato Fry=உருளைக்கிழங்கு வறுவல்; Appalam; Masala Vada=மசாலா வடை; ~Boiled Egg
Drinks=பானங்கள்: Buttermilk=மோர்; Water Bottle=தண்ணீர் பாட்டில்
# millet-kitchen | Millet kitchen | சிறுதானிய உணவகம் | rice
Tiffin: Ragi Dosa=ராகி தோசை; Thinai Pongal=தினை பொங்கல்; Kambu Dosa; Samai Idli=சாமை இட்லி
Meals: Varagu Curd Rice=வரகு தயிர் சாதம்; Samai Sambar Rice=சாமை சாம்பார் சாதம்; Millet Meals=சிறுதானிய சாப்பாடு
Drinks and sweets=பானங்கள், இனிப்பு: Kambu Koozh=கம்பங்கூழ்; Ragi Malt=ராகி மால்ட்; Thinai Laddu=தினை லட்டு

# north-indian | North Indian restaurant | வட இந்திய உணவகம் | north
Starters: Paneer Tikka=பன்னீர் டிக்கா; Hara Bhara Kebab=ஹரா பரா கபாப்; -Tandoori Chicken=தந்தூரி சிக்கன்
Curries=கறி வகைகள்: Paneer Butter Masala=பன்னீர் பட்டர் மசாலா; Dal Makhani=தால் மக்கனி; -Butter Chicken=பட்டர் சிக்கன்; Aloo Gobi=ஆலு கோபி
Breads and rice=ரொட்டி, சாதம்: Butter Naan=பட்டர் நான்; Roti=ரொட்டி; Jeera Rice=சீரக சாதம்; Vegetable Pulao=வெஜிடபிள் புலாவ்
# punjabi-dhaba | Punjabi dhaba | பஞ்சாபி தாபா | north
Parathas=பராத்தா: Aloo Paratha=ஆலு பராத்தா; Gobi Paratha=கோபி பராத்தா; Paneer Paratha=பன்னீர் பராத்தா
Dhaba specials=தாபா ஸ்பெஷல்: Chole Bhature=சோளே பட்டூரே; Rajma Rice=ராஜ்மா சாதம்; Dal Tadka=தால் தட்கா; -Butter Chicken; ~Egg Bhurji=முட்டை புர்ஜி
Drinks: Lassi=லஸ்ஸி; Masala Chai=மசாலா டீ
# chaat | Chaat shop | சாட் கடை | north
Chaat=சாட்: Pani Puri=பானி பூரி; Bhel Puri=பேல் பூரி; Sev Puri=சேவ் பூரி; Dahi Puri=தஹி பூரி; Papdi Chaat=பாப்டி சாட்
Hot plates=சூடான சாட்: Samosa Chaat=சமோசா சாட்; Aloo Tikki=ஆலு டிக்கி; Masala Puri=மசாலா பூரி
Drinks: Jaljeera=ஜல்ஜீரா; Sweet Lassi=இனிப்பு லஸ்ஸி
# pav-bhaji | Pav bhaji and vada pav | பாவ் பாஜி, வடா பாவ் | north
Pav=பாவ்: Pav Bhaji=பாவ் பாஜி; Cheese Pav Bhaji=சீஸ் பாவ் பாஜி; Vada Pav=வடா பாவ்; Misal Pav=மிசல் பாவ்
Snacks: Samosa=சமோசா; Dabeli=தாபேலி; Kanda Bhaji=வெங்காய பஜ்ஜி
Drinks: Masala Chai; Buttermilk
# kathi-rolls | Kathi roll shop | காத்தி ரோல் கடை | north
Veg rolls=சைவ ரோல்: Paneer Roll=பன்னீர் ரோல்; Aloo Roll=ஆலு ரோல்; Mushroom Roll=காளான் ரோல்
Non-veg rolls=அசைவ ரோல்: ~Egg Roll=முட்டை ரோல்; -Chicken Roll=சிக்கன் ரோல்; -Chicken Tikka Roll=சிக்கன் டிக்கா ரோல்; -Mutton Roll=மட்டன் ரோல்
Extras: French Fries=பிரெஞ்சு ஃப்ரைஸ்; Mint Mayo=புதினா மயோ
# momo | Momo stall | மோமோ கடை | north
Steamed=ஆவியில் வேகவைத்தது: Veg Momo=வெஜ் மோமோ; Paneer Momo=பன்னீர் மோமோ; -Chicken Momo=சிக்கன் மோமோ
Fried and tandoori=பொரித்தது, தந்தூரி: Fried Veg Momo=பொரித்த வெஜ் மோமோ; -Fried Chicken Momo=பொரித்த சிக்கன் மோமோ; -Tandoori Chicken Momo=தந்தூரி சிக்கன் மோமோ
Soups=சூப்: Veg Thukpa=வெஜ் துக்பா; -Chicken Thukpa=சிக்கன் துக்பா
# tandoori-grill | Tandoori grill | தந்தூரி கிரில் | north
Tandoori=தந்தூரி: -Tandoori Chicken; -Grill Chicken=கிரில் சிக்கன்; -Tangdi Kebab=டங்டி கபாப்; Paneer Tikka
Kebabs=கபாப்: -Chicken Seekh Kebab=சிக்கன் சீக் கபாப்; -Mutton Seekh Kebab=மட்டன் சீக் கபாப்; Mushroom Tikka=காளான் டிக்கா
Breads=ரொட்டி வகைகள்: Butter Naan; Garlic Naan=பூண்டு நான்; Rumali Roti=ருமாலி ரொட்டி
# gujarati-thali | Gujarati and Rajasthani thali | குஜராத்தி, ராஜஸ்தானி தாலி | north
Thali=தாலி: Gujarati Thali=குஜராத்தி தாலி; Rajasthani Thali=ராஜஸ்தானி தாலி; Mini Thali=மினி தாலி
Snacks: Dhokla=டோக்ளா; Khandvi=காண்ட்வி; Pyaz Kachori=வெங்காய கச்சோரி; Dal Baati Churma=தால் பாட்டி சுர்மா
Sweets: Shrikhand=ஸ்ரீகண்ட்; Moong Dal Halwa=பாசிப்பருப்பு அல்வா
# evening-snacks | Bajji and evening snacks stall | பஜ்ஜி, மாலை சிற்றுண்டி கடை | north
Bajji and bonda=பஜ்ஜி, போண்டா: Banana Bajji=வாழைக்காய் பஜ்ஜி; Mirchi Bajji; Potato Bonda=உருளைக்கிழங்கு போண்டா; Onion Pakoda=வெங்காய பக்கோடா
Vada and sundal=வடை, சுண்டல்: Masala Vada; Medu Vada; Sundal=சுண்டல்
Hot drinks: Tea; Filter Coffee; Sukku Coffee

# chinese | Chinese and fried rice | சைனீஸ், ஃப்ரைட் ரைஸ் | world
Rice and noodles=ரைஸ், நூடுல்ஸ்: Veg Fried Rice=வெஜ் ஃப்ரைட் ரைஸ்; ~Egg Fried Rice=முட்டை ஃப்ரைட் ரைஸ்; -Chicken Fried Rice=சிக்கன் ஃப்ரைட் ரைஸ்; Veg Noodles=வெஜ் நூடுல்ஸ்; -Chicken Noodles=சிக்கன் நூடுல்ஸ்
Starters: Gobi Manchurian=கோபி மஞ்சூரியன்; Chilli Paneer=சில்லி பன்னீர்; -Chilli Chicken; -Chicken Lollipop
Soups: Sweet Corn Soup=ஸ்வீட் கார்ன் சூப்; -Hot and Sour Chicken Soup=ஹாட் அண்ட் சோர் சிக்கன் சூப்
# burger | Burger shop | பர்கர் கடை | world
Burgers=பர்கர்: Veg Burger=வெஜ் பர்கர்; Paneer Burger=பன்னீர் பர்கர்; -Chicken Burger=சிக்கன் பர்கர்; -Double Chicken Burger=டபுள் சிக்கன் பர்கர்
Sides: French Fries; Peri Peri Fries=பெரி பெரி ஃப்ரைஸ்; -Chicken Nuggets=சிக்கன் நகெட்ஸ்
Drinks: Cola=கோலா; Cold Coffee=கோல்டு காபி
# pizza | Pizza shop | பீட்சா கடை | world
Veg pizza=சைவ பீட்சா: Margherita Pizza=மார்கரிட்டா பீட்சா; Paneer Pizza=பன்னீர் பீட்சா; Farm Fresh Pizza=ஃபார்ம் ஃப்ரெஷ் பீட்சா; Corn and Cheese Pizza=கார்ன் சீஸ் பீட்சா
Non-veg pizza=அசைவ பீட்சா: -Chicken Tikka Pizza=சிக்கன் டிக்கா பீட்சா; -Barbecue Chicken Pizza=பார்பிக்யூ சிக்கன் பீட்சா
Sides: Garlic Bread=கார்லிக் பிரெட்; Cheese Garlic Bread=சீஸ் கார்லிக் பிரெட்; Choco Lava Cake=சாக்கோ லாவா கேக்
# shawarma | Shawarma stall | ஷவர்மா கடை | world
Shawarma=ஷவர்மா: -Chicken Shawarma=சிக்கன் ஷவர்மா; -Special Chicken Shawarma=ஸ்பெஷல் சிக்கன் ஷவர்மா; -Plate Shawarma=பிளேட் ஷவர்மா; Paneer Shawarma=பன்னீர் ஷவர்மா
Grill=கிரில்: -Grill Chicken; -Barbecue Chicken=பார்பிக்யூ சிக்கன்; Kuboos=குபூஸ்
Extras: ~Garlic Mayo=பூண்டு மயோ; Hummus=ஹம்மஸ்; French Fries
# fried-chicken | Fried chicken shop | ஃப்ரைடு சிக்கன் கடை | world
Fried chicken=ஃப்ரைடு சிக்கன்: -Fried Chicken=ஃப்ரைடு சிக்கன்; -Chicken Wings=சிக்கன் விங்ஸ்; -Chicken Popcorn=சிக்கன் பாப்கார்ன்; -Chicken Strips=சிக்கன் ஸ்ட்ரிப்ஸ்
Burgers and wraps=பர்கர், ராப்: -Chicken Burger; -Chicken Wrap=சிக்கன் ராப்; Veg Burger
Sides: French Fries; Coleslaw=கோல்ஸ்லா; Cola
# sandwich | Sandwich shop | சாண்ட்விச் கடை | world
Sandwiches=சாண்ட்விச்: Veg Sandwich=வெஜ் சாண்ட்விச்; Bombay Masala Sandwich=பாம்பே மசாலா சாண்ட்விச்; Cheese Corn Sandwich=சீஸ் கார்ன் சாண்ட்விச்; -Chicken Sandwich=சிக்கன் சாண்ட்விச்; ~Egg Sandwich=முட்டை சாண்ட்விச்
Toast=டோஸ்ட்: Bread Butter Jam=பிரெட் பட்டர் ஜாம்; Chilli Cheese Toast=சில்லி சீஸ் டோஸ்ட்
Drinks: Cold Coffee; Fresh Lime Soda=எலுமிச்சை சோடா
# italian | Italian and pasta | இத்தாலியன், பாஸ்தா | world
Pasta=பாஸ்தா: White Sauce Pasta=ஒயிட் சாஸ் பாஸ்தா; Red Sauce Pasta=ரெட் சாஸ் பாஸ்தா; -Chicken Alfredo Pasta=சிக்கன் ஆல்ஃபிரடோ பாஸ்தா; Lasagne=லசானியா
Starters: Bruschetta=புருஷெட்டா; Garlic Bread; Tomato Basil Soup=தக்காளி பேசில் சூப்
Desserts=டெசர்ட்: ~Tiramisu=டிராமிசு; Panna Cotta=பன்னா கோட்டா
# arabian-mandi | Arabian mandi | அரேபியன் மந்தி | world
Mandi=மந்தி: -Chicken Mandi=சிக்கன் மந்தி; -Mutton Mandi=மட்டன் மந்தி; -Alfaham Mandi=அல்ஃபஹாம் மந்தி; -Fish Mandi=மீன் மந்தி
Grill: -Alfaham Chicken=அல்ஃபஹாம் சிக்கன்; -Shish Tawook=ஷிஷ் தவூக்; Kuboos
Sides and sweets=கூடுதல், இனிப்பு: Hummus; Fattoush Salad=ஃபத்தூஷ் சாலட்; Kunafa=குனாஃபா; Umm Ali=உம் அலி
# ramen | Korean and ramen | கொரியன், ராமன் | world
Noodles=நூடுல்ஸ்: Veg Ramen=வெஜ் ராமன்; -Chicken Ramen=சிக்கன் ராமன்; Kimchi Ramen=கிம்சி ராமன்
Korean plates=கொரியன் உணவு: Tteokbokki=டொக்பொக்கி; -Korean Fried Chicken=கொரியன் ஃப்ரைடு சிக்கன்; ~Bibimbap=பிபிம்பாப்; Kimchi Fried Rice=கிம்சி ஃப்ரைட் ரைஸ்
Drinks: Iced Lemon Tea=ஐஸ் லெமன் டீ; Bubble Tea=பபிள் டீ
# barbecue | Barbecue house | பார்பிக்யூ ஹவுஸ் | world
From the grill=கிரில்லில் இருந்து: -Barbecue Chicken; -Barbecue Wings=பார்பிக்யூ விங்ஸ்; -Grilled Prawns=கிரில் இறால்; -Grilled Fish=கிரில் மீன்
Veg grill=சைவ கிரில்: Paneer Tikka; Grilled Pineapple=கிரில் அன்னாசி; Grilled Corn=சுட்ட சோளம்
Sides: Coleslaw; Garlic Bread; Mashed Potato=மசித்த உருளைக்கிழங்கு

# bakery | Bakery | பேக்கரி | sweet
Breads: Milk Bread=மில்க் பிரெட்; Wheat Bread=கோதுமை பிரெட்; Butter Bun=பட்டர் பன்; Coconut Bun=தேங்காய் பன்
Puffs and snacks=பஃப்ஸ், சிற்றுண்டி: Veg Puff=வெஜ் பஃப்ஸ்; ~Egg Puff=முட்டை பஃப்ஸ்; -Chicken Puff=சிக்கன் பஃப்ஸ்; Khara Biscuit=காரா பிஸ்கட்
Cakes=கேக்: ~Plum Cake=பிளம் கேக்; ~Sponge Cake=ஸ்பான்ஞ் கேக்; ~Cream Bun=கிரீம் பன்
# cake-shop | Cake shop | கேக் கடை | sweet
Birthday cakes=பிறந்தநாள் கேக்: ~Black Forest Cake=பிளாக் ஃபாரஸ்ட் கேக்; ~Chocolate Truffle Cake=சாக்லேட் ட்ரஃபிள் கேக்; ~Red Velvet Cake=ரெட் வெல்வெட் கேக்; Eggless Vanilla Cake=முட்டையில்லா வெண்ணிலா கேக்
Pastries=பேஸ்ட்ரி: ~Chocolate Pastry=சாக்லேட் பேஸ்ட்ரி; ~Pineapple Pastry=அன்னாசி பேஸ்ட்ரி; ~Butterscotch Pastry=பட்டர்ஸ்காட்ச் பேஸ்ட்ரி
Small treats=சிறிய இனிப்புகள்: ~Cupcake=கப்கேக்; ~Chocolate Brownie=சாக்லேட் பிரவுனி; ~Doughnut=டோனட்
# sweets | Sweet shop | இனிப்புக் கடை | sweet
Ghee sweets=நெய் இனிப்புகள்: Mysore Pak=மைசூர் பாக்; Laddu=லட்டு; Badusha=பாதுஷா; Jangiri=ஜாங்கிரி
Milk sweets=பால் இனிப்புகள்: Milk Peda=பால் பேடா; Rasgulla=ரசகுல்லா; Rasmalai=ரசமலாய்; Palkova=பால்கோவா
Special sweets=ஸ்பெஷல் இனிப்புகள்: Kaju Katli=காஜு கத்லி; Tirunelveli Halwa=திருநெல்வேலி அல்வா; Gulab Jamun=குலாப் ஜாமூன்
# savouries | Savouries shop | காரம், முறுக்கு கடை | sweet
Murukku=முறுக்கு: Kai Murukku=கை முறுக்கு; Thenkuzhal=தேன்குழல்; Butter Murukku=பட்டர் முறுக்கு; Achu Murukku=அச்சு முறுக்கு
Mixture=மிக்சர்: Madras Mixture=மெட்ராஸ் மிக்சர்; Kara Boondi=காராபூந்தி; Omapodi=ஓமப்பொடி; Ribbon Pakoda=ரிப்பன் பக்கோடா
Chips=சிப்ஸ்: Potato Chips=உருளைக்கிழங்கு சிப்ஸ்; Banana Chips; Thattai=தட்டை
# ice-cream | Ice cream parlour | ஐஸ்கிரீம் பார்லர் | sweet
Scoops=ஸ்கூப்: Vanilla Ice Cream=வெண்ணிலா ஐஸ்கிரீம்; Chocolate Ice Cream=சாக்லேட் ஐஸ்கிரீம்; Butterscotch Ice Cream=பட்டர்ஸ்காட்ச் ஐஸ்கிரீம்; Mango Ice Cream=மாம்பழ ஐஸ்கிரீம்; Tender Coconut Ice Cream=இளநீர் ஐஸ்கிரீம்
Sundaes=சண்டே: Hot Fudge Sundae=ஹாட் ஃபட்ஜ் சண்டே; Fruit Sundae=பழ சண்டே; Banana Split=பனானா ஸ்பிளிட்
Kulfi=குல்ஃபி: Malai Kulfi=மலாய் குல்ஃபி; Pista Kulfi=பிஸ்தா குல்ஃபி
# desserts | Waffles and desserts | வாஃபிள், டெசர்ட் | sweet
Waffles=வாஃபிள்: ~Chocolate Waffle=சாக்லேட் வாஃபிள்; ~Honey Butter Waffle=தேன் பட்டர் வாஃபிள்; ~Ice Cream Waffle=ஐஸ்கிரீம் வாஃபிள்
Pancakes=பேன்கேக்: ~Classic Pancake=கிளாசிக் பேன்கேக்; ~Banana Pancake=வாழைப்பழ பேன்கேக்; ~Mini Pancakes=மினி பேன்கேக்
Desserts: ~Brownie with Ice Cream=பிரவுனி வித் ஐஸ்கிரீம்; ~Cheesecake=சீஸ்கேக்; Fruit Custard=ஃப்ரூட் கஸ்டர்ட்
# cookies | Cookies and chocolates | குக்கீஸ், சாக்லேட் | sweet
Cookies=குக்கீஸ்: Butter Cookies=பட்டர் குக்கீஸ்; ~Choco Chip Cookies=சாக்கோ சிப் குக்கீஸ்; Oats Cookies=ஓட்ஸ் குக்கீஸ்; Ragi Cookies=ராகி குக்கீஸ்
Brownies=பிரவுனி: ~Chocolate Brownie; ~Walnut Brownie=வால்நட் பிரவுனி; Eggless Brownie=முட்டையில்லா பிரவுனி
Chocolates=சாக்லேட்: Homemade Chocolates=வீட்டுத் தயாரிப்பு சாக்லேட்; Nut Clusters=நட் கிளஸ்டர்ஸ்; Ooty Varkey=ஊட்டி வர்க்கி

# tea-stall | Tea stall | டீ கடை | drinks
Tea=டீ: Tea; Ginger Tea=இஞ்சி டீ; Masala Chai; Lemon Tea=லெமன் டீ; Black Tea=பிளாக் டீ
Coffee and milk=காபி, பால்: Filter Coffee; Milk=பால்; Boost=பூஸ்ட்; Horlicks=ஹார்லிக்ஸ்
Snacks: Samosa; Masala Vada; Butter Bun; Tea Biscuit=டீ பிஸ்கட்
# filter-coffee | Filter coffee house | ஃபில்டர் காபி ஹவுஸ் | drinks
Coffee=காபி: Filter Coffee; Degree Coffee=டிகிரி காபி; Strong Coffee=ஸ்ட்ராங் காபி; Sukku Coffee; Palm Jaggery Coffee=கருப்பட்டி காபி
Tea and milk=டீ, பால்: Tea; Ginger Tea; Turmeric Milk=மஞ்சள் பால்; Badam Milk
Snacks: Medu Vada; Mysore Bonda=மைசூர் போண்டா; Rava Kesari=ரவா கேசரி
# cafe | Café | கஃபே | drinks
Coffee: Espresso=எஸ்பிரெசோ; Cappuccino=கேப்பச்சினோ; Latte=லாத்தே; Cold Coffee; Mocha=மோக்கா
Bites=சிற்றுணவு: Veg Sandwich; ~Croissant=குரோசான்; Garlic Bread; French Fries
Cakes: ~Cheesecake; ~Chocolate Brownie; ~Banana Bread=பனானா பிரெட்
# juice-bar | Juice shop | ஜூஸ் கடை | drinks
Fresh juice=ஃப்ரெஷ் ஜூஸ்: Orange Juice=ஆரஞ்சு ஜூஸ்; Watermelon Juice=தர்பூசணி ஜூஸ்; Pomegranate Juice=மாதுளை ஜூஸ்; Mosambi Juice=சாத்துக்குடி ஜூஸ்; Pineapple Juice=அன்னாசி ஜூஸ்
Healthy juice=ஆரோக்கிய ஜூஸ்: Amla Juice=நெல்லிக்காய் ஜூஸ்; Beetroot Carrot Juice=பீட்ரூட் கேரட் ஜூஸ்; Aloe Vera Juice=கற்றாழை ஜூஸ்
Fruit bowls=பழ கிண்ணம்: Fruit Salad=ஃப்ரூட் சாலட்; Fruit Salad with Ice Cream=ஐஸ்கிரீம் ஃப்ரூட் சாலட்
# milkshakes | Milkshakes and falooda | மில்க் ஷேக், ஃபலூடா | drinks
Milkshakes=மில்க் ஷேக்: Chocolate Milkshake=சாக்லேட் மில்க் ஷேக்; Mango Milkshake=மாம்பழ மில்க் ஷேக்; Sharjah Shake=ஷார்ஜா ஷேக்; Oreo Shake=ஓரியோ ஷேக்
Falooda=ஃபலூடா: Royal Falooda=ராயல் ஃபலூடா; Mango Falooda=மாம்பழ ஃபலூடா; Kulfi Falooda=குல்ஃபி ஃபலூடா
Cool drinks=குளிர் பானங்கள்: Rose Milk=ரோஸ் மில்க்; Jigarthanda=ஜிகர்தண்டா; Badam Milk
# coconut-cane | Tender coconut and sugarcane | இளநீர், கரும்புச் சாறு கடை | drinks
Tender coconut=இளநீர்: Tender Coconut=இளநீர்; Tender Coconut Shake=இளநீர் ஷேக்; Elaneer Payasam
Sugarcane juice=கரும்புச் சாறு: Sugarcane Juice=கரும்புச் சாறு; Ginger Lemon Sugarcane Juice=இஞ்சி எலுமிச்சை கரும்புச் சாறு
Traditional drinks=பாரம்பரிய பானங்கள்: Nannari Sarbath=நன்னாரி சர்பத்; Buttermilk; Panakam=பானகம்; Paneer Soda=பன்னீர் சோடா

# salads | Salads and healthy food | சாலட், ஆரோக்கிய உணவு | more
Salads=சாலட்: Garden Salad=காய்கறி சாலட்; Sprouts Salad=முளைகட்டிய பயறு சாலட்; Paneer Salad=பன்னீர் சாலட்; -Grilled Chicken Salad=கிரில் சிக்கன் சாலட்
Bowls=கிண்ண உணவு: Oats Bowl=ஓட்ஸ் கிண்ணம்; Brown Rice Bowl=பழுப்பு அரிசி கிண்ணம்; ~Egg White Bowl=முட்டை வெள்ளைக்கரு கிண்ணம்
Drinks: Green Smoothie=பச்சை ஸ்மூத்தி; Lemon Water=எலுமிச்சை நீர்; Tender Coconut
# canteen | Office and college canteen | அலுவலக, கல்லூரி கேன்டீன் | more
Breakfast: Idli; Ven Pongal; Poori Masala; Plain Dosa
Lunch=மதிய உணவு: Mini Meals; Lemon Rice; Curd Rice; Vegetable Biryani; -Chicken Biryani
Snacks: Samosa; Veg Puff; Tea; Filter Coffee
`;

export const GROUPS = { south: 'South Indian', rice: 'Biryani and rice', north: 'North Indian and street food', world: 'Fast food and world', sweet: 'Bakery and sweets', drinks: 'Tea, coffee and juice', more: 'More' } as const;
export type Group = keyof typeof GROUPS;
export interface StarterDish { nameEn: string; nameTa: string; foodType: FoodType }
export interface StarterSection { nameEn: string; nameTa: string; dishes: StarterDish[] }
export interface Template { id: TemplateId; nameEn: string; nameTa: string; group: Group; sections: StarterSection[] }

function read(text: string): Template[] {
  // A section may be called the same as a dish, so each has its own list of known names.
  const tamil = { section: new Map<string, string>(), dish: new Map<string, string>() };
  const name = (kind: keyof typeof tamil, written: string) => {
    const [en = '', ta] = written.split('=').map((part) => part.trim());
    if (ta) tamil[kind].set(en, ta);
    return { nameEn: en, nameTa: ta ?? tamil[kind].get(en) ?? '' };
  };
  return text.split(/^# /m).slice(1).map((block) => {
    const [head = '', ...lines] = block.trim().split('\n');
    const [id, nameEn = '', nameTa = '', group] = head.split('|').map((part) => part.trim());
    return {
      id: id as TemplateId, nameEn, nameTa, group: group as Group,
      sections: lines.map((line) => {
        const [title = '', dishes = ''] = line.split(': ');
        return {
          ...name('section', title),
          dishes: dishes.split(';').map((entry) => {
            const written = entry.trim();
            const foodType = written.startsWith('-') ? 'non_veg' : written.startsWith('~') ? 'egg' : 'veg';
            return { ...name('dish', written.replace(/^[-~]/, '')), foodType } as const;
          }),
        };
      }),
    };
  });
}

export const TEMPLATES = read(TEXT);
const byId = new Map(TEMPLATES.map((template) => [template.id, template]));
export const templateName = (id: string) => byId.get(id as TemplateId)?.nameEn ?? id;
