import { normalizeBilingualSearch } from "@/lib/catalog/study-programs";

export interface Airport {
  /** Canonical 3-letter IATA code (same as `iata`) */
  code: string;
  /** Legacy alias for `code` */
  iata: string;
  cityEn: string;
  cityAr: string;
  airportEn: string;
  airportAr: string;
  countryEn: string;
  countryAr: string;
  aliases?: readonly string[];
  /** Legacy fields kept for full backward compatibility */
  name: string;
  city: string;
  country: string;
  country_ar: string;
}

type AirportSeed = [
  code: string,
  cityEn: string,
  cityAr: string,
  airportEn: string,
  airportAr: string,
  countryEn: string,
  countryAr: string,
  aliases?: readonly string[],
];

function makeAirport([
  code,
  cityEn,
  cityAr,
  airportEn,
  airportAr,
  countryEn,
  countryAr,
  aliases,
]: AirportSeed): Airport {
  return {
    code,
    iata: code,
    cityEn,
    cityAr,
    airportEn,
    airportAr,
    countryEn,
    countryAr,
    ...(aliases && aliases.length > 0 ? { aliases } : {}),
    name: airportEn,
    city: cityEn,
    country: countryEn,
    country_ar: countryAr,
  };
}

const AIRPORT_SEEDS: readonly AirportSeed[] = [
  // ─── Saudi Arabia Hubs ────────────────────────────────────────────────────
  ["HAS", "Ha'il", "حائل", "Ha'il Regional Airport", "مطار حائل الإقليمي", "Saudi Arabia", "المملكة العربية السعودية", ["Hail"]],
  ["RUH", "Riyadh", "الرياض", "King Khalid International Airport", "مطار الملك خالد الدولي", "Saudi Arabia", "المملكة العربية السعودية"],
  ["JED", "Jeddah", "جدة", "King Abdulaziz International Airport", "مطار الملك عبدالعزيز الدولي", "Saudi Arabia", "المملكة العربية السعودية"],
  ["MED", "Madinah", "المدينة المنورة", "Prince Mohammad bin Abdulaziz International Airport", "مطار الأمير محمد بن عبدالعزيز الدولي", "Saudi Arabia", "المملكة العربية السعودية", ["Medina"]],
  ["DMM", "Dammam", "الدمام", "King Fahd International Airport", "مطار الملك فهد الدولي", "Saudi Arabia", "المملكة العربية السعودية"],
  ["ELQ", "Qassim", "القصيم", "Prince Naif bin Abdulaziz International Airport", "مطار الأمير نايف بن عبدالعزيز الدولي", "Saudi Arabia", "المملكة العربية السعودية", ["Buraidah", "بريدة"]],
  ["AHB", "Abha", "أبها", "Abha International Airport", "مطار أبها الدولي", "Saudi Arabia", "المملكة العربية السعودية"],

  // ─── Indonesia ────────────────────────────────────────────────────────────
  ["CGK", "Jakarta", "جاكرتا", "Soekarno-Hatta International Airport", "مطار سوكارنو هاتا الدولي", "Indonesia", "إندونيسيا"],
  ["KNO", "Medan", "ميدان", "Kualanamu International Airport", "مطار كوالانامو الدولي", "Indonesia", "إندونيسيا"],
  ["PDG", "Padang", "بادانغ", "Minangkabau International Airport", "مطار مينانغكاباو الدولي", "Indonesia", "إندونيسيا"],
  ["SUB", "Surabaya", "سورابايا", "Juanda International Airport", "مطار جواندا الدولي", "Indonesia", "إندونيسيا"],
  ["PKU", "Pekanbaru", "بيكانبارو", "Sultan Syarif Kasim II International Airport", "مطار السلطان شريف قاسم الثاني الدولي", "Indonesia", "إندونيسيا"],
  ["BTJ", "Banda Aceh", "باندا آتشيه", "Sultan Iskandar Muda International Airport", "مطار السلطان إسكندر مودا الدولي", "Indonesia", "إندونيسيا", ["Aceh"]],
  ["PLM", "Palembang", "باليمبانغ", "Sultan Mahmud Badaruddin II International Airport", "مطار السلطان محمود بدر الدين الثاني الدولي", "Indonesia", "إندونيسيا"],
  ["UPG", "Makassar", "ماكاسار", "Sultan Hasanuddin International Airport", "مطار السلطان حسن الدين الدولي", "Indonesia", "إندونيسيا"],
  ["DPS", "Denpasar (Bali)", "بالي - دينباسار", "I Gusti Ngurah Rai International Airport", "مطار نغوراه راي الدولي", "Indonesia", "إندونيسيا", ["Bali", "بالي"]],
  ["BPN", "Balikpapan", "باليكبابان", "Sultan Aji Muhammad Sulaiman Sepinggan Airport", "مطار السلطان آجي محمد سليمان سيبينغان", "Indonesia", "إندونيسيا"],
  ["YIA", "Yogyakarta", "يوجياكارتا", "Yogyakarta International Airport", "مطار يوجياكارتا الدولي", "Indonesia", "إندونيسيا", ["Jogja", "JOG"]],
  ["SOC", "Solo / Surakarta", "سولو", "Adi Soemarmo International Airport", "مطار أدي سومارمو الدولي", "Indonesia", "إندونيسيا"],
  ["SRG", "Semarang", "سمارانغ", "Jenderal Ahmad Yani International Airport", "مطار أحمد ياني الدولي", "Indonesia", "إندونيسيا"],
  ["BTH", "Batam", "باتام", "Hang Nadim International Airport", "مطار هانغ نديم الدولي", "Indonesia", "إندونيسيا"],
  ["BDJ", "Banjarmasin", "بنجرماسين", "Syamsudin Noor International Airport", "مطار شمس الدين نور الدولي", "Indonesia", "إندونيسيا"],

  // ─── Thailand ─────────────────────────────────────────────────────────────
  ["BKK", "Bangkok", "بانكوك", "Suvarnabhumi Airport", "مطار سوفارنابومي الدولي", "Thailand", "تايلاند"],
  ["DMK", "Bangkok Don Mueang", "بانكوك دون موينغ", "Don Mueang International Airport", "مطار دون موينغ الدولي", "Thailand", "تايلاند"],
  ["HDY", "Hat Yai", "هات ياي", "Hat Yai International Airport", "مطار هات ياي الدولي", "Thailand", "تايلاند"],
  ["HKT", "Phuket", "بوكيت", "Phuket International Airport", "مطار بوكيت الدولي", "Thailand", "تايلاند"],
  ["CNX", "Chiang Mai", "شيانغ ماي", "Chiang Mai International Airport", "مطار شيانغ ماي الدولي", "Thailand", "تايلاند"],
  ["NAW", "Narathiwat", "ناراثيوات", "Narathiwat Airport", "مطار ناراثيوات", "Thailand", "تايلاند"],

  // ─── Philippines ──────────────────────────────────────────────────────────
  ["MNL", "Manila", "مانيلا", "Ninoy Aquino International Airport", "مطار نينوي أكينو الدولي", "Philippines", "الفلبين"],
  ["CEB", "Cebu", "سيبو", "Mactan-Cebu International Airport", "مطار ماكتان سيبو الدولي", "Philippines", "الفلبين"],
  ["DVO", "Davao", "دافاو", "Francisco Bangoy International Airport", "مطار فرانسيسكو بانغوي الدولي", "Philippines", "الفلبين"],
  ["ZAM", "Zamboanga", "زامبوانغا", "Zamboanga International Airport", "مطار زامبوانغا الدولي", "Philippines", "الفلبين"],
  ["CRK", "Clark", "كلارك", "Clark International Airport", "مطار كلارك الدولي", "Philippines", "الفلبين"],
  ["CGY", "Cagayan de Oro", "كاجايان دي أورو", "Laguindingan International Airport", "مطار لاغويندينغان الدولي", "Philippines", "الفلبين"],

  // ─── Singapore & Malaysia ─────────────────────────────────────────────────
  ["SIN", "Singapore", "سنغافورة", "Singapore Changi Airport", "مطار شانغي سنغافورة", "Singapore", "سنغافورة", ["Changi"]],
  ["KUL", "Kuala Lumpur", "كوالالمبور", "Kuala Lumpur International Airport", "مطار كوالالمبور الدولي", "Malaysia", "ماليزيا"],
  ["PEN", "Penang", "بينانغ", "Penang International Airport", "مطار بينانغ الدولي", "Malaysia", "ماليزيا"],
  ["BKI", "Kota Kinabalu", "كوتا كينابالو", "Kota Kinabalu International Airport", "مطار كوتا كينابالو الدولي", "Malaysia", "ماليزيا", ["Sabah"]],

  // ─── Bangladesh ───────────────────────────────────────────────────────────
  ["DAC", "Dhaka", "دكا", "Hazrat Shahjalal International Airport", "مطار حضرة شاه جلال الدولي", "Bangladesh", "بنغلاديش"],
  ["CGP", "Chattogram", "شيتاغونغ", "Shah Amanat International Airport", "مطار شاه أمانات الدولي", "Bangladesh", "بنغلاديش", ["Chittagong"]],
  ["ZYL", "Sylhet", "سيلهيت", "Osmani International Airport", "مطار عثماني الدولي", "Bangladesh", "بنغلاديش"],

  // ─── India ────────────────────────────────────────────────────────────────
  ["DEL", "New Delhi", "نيودلهي", "Indira Gandhi International Airport", "مطار إنديرا غاندي الدولي", "India", "الهند", ["Delhi"]],
  ["BOM", "Mumbai", "مومباي", "Chhatrapati Shivaji Maharaj International Airport", "مطار تشاتراباتي شيفاجي الدولي", "India", "الهند", ["Bombay"]],
  ["HYD", "Hyderabad", "حيدر أباد", "Rajiv Gandhi International Airport", "مطار راجيف غاندي الدولي", "India", "الهند"],
  ["COK", "Kochi", "كوتشي", "Cochin International Airport", "مطار كوتشين الدولي", "India", "الهند", ["Cochin"]],
  ["CCJ", "Kozhikode", "كاليكوت", "Calicut International Airport", "مطار كاليكوت الدولي", "India", "الهند", ["Calicut"]],
  ["BLR", "Bengaluru", "بنغالور", "Kempegowda International Airport", "مطار كيمبيغودا الدولي", "India", "الهند", ["Bangalore"]],
  ["MAA", "Chennai", "تشيناي", "Chennai International Airport", "مطار تشيناي الدولي", "India", "الهند", ["Madras"]],
  ["LKO", "Lucknow", "لكناو", "Chaudhary Charan Singh International Airport", "مطار شودري تشاران سينغ الدولي", "India", "الهند"],
  ["CCU", "Kolkata", "كولكاتا", "Netaji Subhas Chandra Bose International Airport", "مطار نيتاجي سوبهاس شاندرا بوس الدولي", "India", "الهند", ["Calcutta"]],
  ["AMD", "Ahmedabad", "أحمد أباد", "Sardar Vallabhbhai Patel International Airport", "مطار سردار فالاباي باتيل الدولي", "India", "الهند"],

  // ─── Pakistan ─────────────────────────────────────────────────────────────
  ["ISB", "Islamabad", "إسلام أباد", "Islamabad International Airport", "مطار إسلام أباد الدولي", "Pakistan", "باكستان"],
  ["KHI", "Karachi", "كراتشي", "Jinnah International Airport", "مطار جناح الدولي", "Pakistan", "باكستان"],
  ["LHE", "Lahore", "لاهور", "Allama Iqbal International Airport", "مطار علامة إقبال الدولي", "Pakistan", "باكستان"],
  ["PEW", "Peshawar", "بيشاور", "Bacha Khan International Airport", "مطار باچا خان الدولي", "Pakistan", "باكستان"],
  ["MUX", "Multan", "ملتان", "Multan International Airport", "مطار ملتان الدولي", "Pakistan", "باكستان"],
  ["SKT", "Sialkot", "سيالكوت", "Sialkot International Airport", "مطار سيالكوت الدولي", "Pakistan", "باكستان"],
  ["UET", "Quetta", "كويتا", "Quetta International Airport", "مطار كويتا الدولي", "Pakistan", "باكستان"],

  // ─── Sri Lanka, Nepal & Afghanistan ───────────────────────────────────────
  ["CMB", "Colombo", "كولومبو", "Bandaranaike International Airport", "مطار باندارانايكه الدولي", "Sri Lanka", "سريلانكا"],
  ["KTM", "Kathmandu", "كاتماندو", "Tribhuvan International Airport", "مطار تريبهوفان الدولي", "Nepal", "نيبال"],
  ["KBL", "Kabul", "كابول", "Kabul International Airport", "مطار كابول الدولي", "Afghanistan", "أفغانستان"],
  ["KDH", "Kandahar", "قندهار", "Ahmad Shah Baba International Airport", "مطار قندهار الدولي", "Afghanistan", "أفغانستان"],
  ["MZR", "Mazar-i-Sharif", "مزار شريف", "Mawlana Jalaluddin Muhammad Balkhi International Airport", "مطار مزار شريف الدولي", "Afghanistan", "أفغانستان"],
  ["HEA", "Herat", "هرات", "Khwaja Abdullah Ansari International Airport", "مطار هرات الدولي", "Afghanistan", "أفغانستان"],

  // ─── China ────────────────────────────────────────────────────────────────
  ["PEK", "Beijing Capital", "بكين", "Beijing Capital International Airport", "مطار بكين العاصمة الدولي", "China", "الصين"],
  ["PKX", "Beijing Daxing", "بكين داشينغ", "Beijing Daxing International Airport", "مطار بكين داشينغ الدولي", "China", "الصين"],
  ["PVG", "Shanghai Pudong", "شنغهاي", "Shanghai Pudong International Airport", "مطار شنغهاي بودونغ الدولي", "China", "الصين"],
  ["CAN", "Guangzhou", "قوانغتشو", "Guangzhou Baiyun International Airport", "مطار قوانغتشو باييون الدولي", "China", "الصين"],
  ["URC", "Urumqi", "أورومتشي", "Ürümqi Diwopu International Airport", "مطار أورومتشي ديوبو الدولي", "China", "الصين"],
  ["KMG", "Kunming", "كونمينغ", "Kunming Changshui International Airport", "مطار كونمينغ تشانغشوي الدولي", "China", "الصين"],
  ["XIY", "Xi'an", "شيآن", "Xi'an Xianyang International Airport", "مطار شيآن شيانيانغ الدولي", "China", "الصين"],
  ["LHW", "Lanzhou", "لانتشو", "Lanzhou Zhongchuan International Airport", "مطار لانتشو تشونغتشوان الدولي", "China", "الصين"],

  // ─── Central Asia (Kyrgyzstan & Uzbekistan) ───────────────────────────────
  ["BSZ", "Bishkek", "بيشكيك", "Manas International Airport", "مطار مناس الدولي", "Kyrgyzstan", "قيرغيزستان", ["FRU", "Manas"]],
  ["OSS", "Osh", "أوش", "Osh International Airport", "مطار أوش الدولي", "Kyrgyzstan", "قيرغيزستان"],
  ["TAS", "Tashkent", "طشقند", "Islam Karimov Tashkent International Airport", "مطار طشقند الدولي", "Uzbekistan", "أوزبكستان"],
  ["SKD", "Samarkand", "سمرقند", "Samarkand International Airport", "مطار سمرقند الدولي", "Uzbekistan", "أوزبكستان"],
  ["BHK", "Bukhara", "بخارى", "Bukhara International Airport", "مطار بخارى الدولي", "Uzbekistan", "أوزبكستان"],
  ["NMA", "Namangan", "نمنغان", "Namangan International Airport", "مطار نمنغان الدولي", "Uzbekistan", "أوزبكستان"],
  ["FEG", "Fergana", "فرغانة", "Fergana International Airport", "مطار فرغانة الدولي", "Uzbekistan", "أوزبكستان"],

  // ─── Yemen & MENA ─────────────────────────────────────────────────────────
  ["ADE", "Aden", "عدن", "Aden International Airport", "مطار عدن الدولي", "Yemen", "اليمن"],
  ["GXF", "Seiyun", "سيئون", "Seiyun International Airport", "مطار سيئون الدولي", "Yemen", "اليمن", ["Sayun"]],
  ["RIY", "Mukalla", "المكلا", "Riyan International Airport", "مطار الريان الدولي", "Yemen", "اليمن", ["Riyan"]],
  ["SAH", "Sana'a", "صنعاء", "Sana'a International Airport", "مطار صنعاء الدولي", "Yemen", "اليمن", ["Sanaa"]],
  ["CAI", "Cairo", "القاهرة", "Cairo International Airport", "مطار القاهرة الدولي", "Egypt", "مصر"],
  ["HBE", "Alexandria", "الإسكندرية", "Borg El Arab International Airport", "مطار برج العرب الدولي", "Egypt", "مصر"],
  ["ATZ", "Assiut", "أسيوط", "Assiut International Airport", "مطار أسيوط الدولي", "Egypt", "مصر"],
  ["KRT", "Khartoum", "الخرطوم", "Khartoum International Airport", "مطار الخرطوم الدولي", "Sudan", "السودان"],
  ["PZU", "Port Sudan", "بورتسودان", "Port Sudan New International Airport", "مطار بورتسودان الدولي الجديد", "Sudan", "السودان"],
  ["AMM", "Amman", "عمّان", "Queen Alia International Airport", "مطار الملكة علياء الدولي", "Jordan", "الأردن"],
  ["CMN", "Casablanca", "الدار البيضاء", "Mohammed V International Airport", "مطار محمد الخامس الدولي", "Morocco", "المغرب"],
  ["TUN", "Tunis", "تونس", "Tunis-Carthage International Airport", "مطار تونس قرطاج الدولي", "Tunisia", "تونس"],
  ["ALG", "Algiers", "الجزائر", "Houari Boumediene Airport", "مطار هواري بومدين الدولي", "Algeria", "الجزائر"],
  ["IST", "Istanbul", "إسطنبول", "Istanbul Airport", "مطار إسطنبول الدولي", "Turkey", "تركيا"],
  ["SAW", "Istanbul Sabiha", "إسطنبول صبيحة", "Sabiha Gökçen International Airport", "مطار صبيحة كوكجن الدولي", "Turkey", "تركيا"],

  // ─── West Africa ──────────────────────────────────────────────────────────
  ["LOS", "Lagos", "لاغوس", "Murtala Muhammed International Airport", "مطار مورتالا محمد الدولي", "Nigeria", "نيجيريا"],
  ["ABV", "Abuja", "أبوجا", "Nnamdi Azikiwe International Airport", "مطار نامدي أزيكيوي الدولي", "Nigeria", "نيجيريا"],
  ["KAN", "Kano", "كانو", "Mallam Aminu Kano International Airport", "مطار مالام أمينو كانو الدولي", "Nigeria", "نيجيريا"],
  ["PHC", "Port Harcourt", "بورت هاركورت", "Port Harcourt International Airport", "مطار بورت هاركورت الدولي", "Nigeria", "نيجيريا"],
  ["SKO", "Sokoto", "سوكوتو", "Sadiq Abubakar III International Airport", "مطار سوكوتو الدولي", "Nigeria", "نيجيريا"],
  ["NIM", "Niamey", "نيامي", "Diori Hamani International Airport", "مطار ديوري حماني الدولي", "Niger", "النيجر"],
  ["ACC", "Accra", "أكرا", "Kotoka International Airport", "مطار كوتوكا الدولي", "Ghana", "غانا"],
  ["KMS", "Kumasi", "كوماسي", "Prempeh I International Airport", "مطار كوماسي الدولي", "Ghana", "غانا"],
  ["TML", "Tamale", "تامالي", "Tamale International Airport", "مطار تامالي الدولي", "Ghana", "غانا"],
  ["COO", "Cotonou", "كوتونو", "Cadjehoun International Airport", "مطار كوتونو الدولي", "Benin", "بنين"],
  ["ABJ", "Abidjan", "أبيدجان", "Félix-Houphouët-Boigny International Airport", "مطار فيليكس هوفويت بواني الدولي", "Ivory Coast", "ساحل العاج", ["Cote d'Ivoire", "Côte d'Ivoire"]],
  ["BJL", "Banjul", "بانجول", "Banjul International Airport", "مطار بانجول الدولي", "Gambia", "غامبيا"],
  ["DSS", "Dakar", "داكار", "Blaise Diagne International Airport", "مطار بليز دياغني الدولي", "Senegal", "السنغال", ["DKR"]],
  ["BKO", "Bamako", "باماكو", "Modibo Keita International Airport", "مطار موديبو كيتا الدولي", "Mali", "مالي"],
  ["OUA", "Ouagadougou", "واغادوغو", "Thomas Sankara International Airport", "مطار واغادوغو الدولي", "Burkina Faso", "بوركينا فاسو"],
  ["CKY", "Conakry", "كوناكري", "Ahmed Sékou Touré International Airport", "مطار كوناكري الدولي", "Guinea", "غينيا"],
  ["FNA", "Freetown", "فريتاون", "Lungi International Airport", "مطار لونغي الدولي", "Sierra Leone", "سيراليون"],

  // ─── Central & East Africa ────────────────────────────────────────────────
  ["DLA", "Douala", "دوالا", "Douala International Airport", "مطار دوالا الدولي", "Cameroon", "الكاميرون"],
  ["NSI", "Yaoundé", "ياوندي", "Yaoundé Nsimalen International Airport", "مطار ياوندي نسيمالين الدولي", "Cameroon", "الكاميرون", ["Yaounde"]],
  ["GOU", "Garoua", "غاروا", "Garoua International Airport", "مطار غاروا الدولي", "Cameroon", "الكاميرون"],
  ["NDJ", "N'Djamena", "نجامينا", "Hassan Djamous International Airport", "مطار نجامينا الدولي", "Chad", "تشاد", ["Ndjamena"]],
  ["MGQ", "Mogadishu", "مقديشو", "Aden Adde International Airport", "مطار آدم عدي الدولي", "Somalia", "الصومال"],
  ["HGA", "Hargeisa", "هرجيسا", "Egal International Airport", "مطار هرجيسا الدولي", "Somalia", "الصومال"],
  ["BSA", "Bosaso", "بوصاصو", "Bosaso International Airport", "مطار بوصاصو الدولي", "Somalia", "الصومال"],
  ["EBB", "Entebbe", "عنتيبي", "Entebbe International Airport", "مطار عنتيبي الدولي", "Uganda", "أوغندا", ["Kampala", "كمبالا"]],
  ["DAR", "Dar es Salaam", "دار السلام", "Julius Nyerere International Airport", "مطار جوليوس نيريري الدولي", "Tanzania", "تنزانيا"],
  ["ZNZ", "Zanzibar", "زنجبار", "Abeid Amani Karume International Airport", "مطار زنجبار الدولي", "Tanzania", "تنزانيا"],
  ["JRO", "Kilimanjaro", "كليمنجارو", "Kilimanjaro International Airport", "مطار كليمنجارو الدولي", "Tanzania", "تنزانيا"],
  ["TNR", "Antananarivo", "أنتاناناريفو", "Ivato International Airport", "مطار إيفاتو الدولي", "Madagascar", "مدغشقر"],

  // ─── Europe ───────────────────────────────────────────────────────────────
  ["LHR", "London Heathrow", "لندن هيثرو", "London Heathrow Airport", "مطار لندن هيثرو", "United Kingdom", "بريطانيا", ["UK", "المملكة المتحدة"]],
  ["LGW", "London Gatwick", "لندن غاتويك", "London Gatwick Airport", "مطار لندن غاتويك", "United Kingdom", "بريطانيا", ["UK", "المملكة المتحدة"]],
  ["MAN", "Manchester", "مانشستر", "Manchester Airport", "مطار مانشستر", "United Kingdom", "بريطانيا", ["UK"]],
  ["BHX", "Birmingham", "برمنغهام", "Birmingham Airport", "مطار برمنغهام", "United Kingdom", "بريطانيا", ["UK"]],
  ["EDI", "Edinburgh", "إدنبرة", "Edinburgh Airport", "مطار إدنبرة", "United Kingdom", "بريطانيا", ["UK"]],
  ["AMS", "Amsterdam", "أمستردام", "Amsterdam Airport Schiphol", "مطار أمستردام سخيبول", "Netherlands", "هولندا", ["Schiphol", "Holland"]],
  ["CDG", "Paris Charles de Gaulle", "باريس شارل ديغول", "Paris Charles de Gaulle Airport", "مطار باريس شارل ديغول", "France", "فرنسا"],
  ["ORY", "Paris Orly", "باريس أورلي", "Paris Orly Airport", "مطار باريس أورلي", "France", "فرنسا"],
  ["LYS", "Lyon", "ليون", "Lyon-Saint Exupéry Airport", "مطار ليون سانت إكزوبيري", "France", "فرنسا"],
  ["MRS", "Marseille", "مرسيليا", "Marseille Provence Airport", "مطار مرسيليا بروفانس", "France", "فرنسا"],
  ["NCE", "Nice", "نيس", "Nice Côte d'Azur Airport", "مطار نيس كوت دازور", "France", "فرنسا"],
  ["FRA", "Frankfurt", "فرانكفورت", "Frankfurt Airport", "مطار فرانكفورت الدولي", "Germany", "ألمانيا"],
  ["MUC", "Munich", "ميونخ", "Munich Airport", "مطار ميونخ الدولي", "Germany", "ألمانيا"],
  ["BER", "Berlin", "برلين", "Berlin Brandenburg Airport", "مطار برلين براندنبورغ", "Germany", "ألمانيا"],
  ["DUS", "Düsseldorf", "دوسلدورف", "Düsseldorf Airport", "مطار دوسلدورف الدولي", "Germany", "ألمانيا", ["Dusseldorf"]],
  ["HAM", "Hamburg", "هامبورغ", "Hamburg Airport", "مطار هامبورغ", "Germany", "ألمانيا"],
  ["FCO", "Rome Fiumicino", "روما", "Leonardo da Vinci Rome Fiumicino Airport", "مطار روما فيوميتشينو", "Italy", "إيطاليا"],
  ["MXP", "Milan Malpensa", "ميلانو", "Milan Malpensa Airport", "مطار ميلانو مالبينسا", "Italy", "إيطاليا"],
  ["VCE", "Venice", "البندقية", "Venice Marco Polo Airport", "مطار البندقية ماركو بولو", "Italy", "إيطاليا"],
  ["BLQ", "Bologna", "بولونيا", "Bologna Guglielmo Marconi Airport", "مطار بولونيا غولييلمو ماركوني", "Italy", "إيطاليا"],
  ["MAD", "Madrid", "مدريد", "Adolfo Suárez Madrid-Barajas Airport", "مطار مدريد باراخاس الدولي", "Spain", "إسبانيا"],
  ["BCN", "Barcelona", "برشلونة", "Josep Tarradellas Barcelona-El Prat Airport", "مطار برشلونة الدولي", "Spain", "إسبانيا"],
  ["AGP", "Málaga", "مالقة", "Málaga-Costa del Sol Airport", "مطار مالقة كوستا ديل سول", "Spain", "إسبانيا", ["Malaga"]],
  ["TIA", "Tirana", "تيرانا", "Tirana International Airport Nënë Tereza", "مطار تيرانا الدولي", "Albania", "ألبانيا"],

  // ─── Russia ───────────────────────────────────────────────────────────────
  ["SVO", "Moscow Sheremetyevo", "موسكو شيريميتيفو", "Sheremetyevo International Airport", "مطار شيريميتيفو الدولي", "Russia", "روسيا"],
  ["DME", "Moscow Domodedovo", "موسكو دوموديدوفو", "Domodedovo International Airport", "مطار دوموديدوفو الدولي", "Russia", "روسيا"],
  ["VKO", "Moscow Vnukovo", "موسكو فنوكوفو", "Vnukovo International Airport", "مطار فنوكوفو الدولي", "Russia", "روسيا"],
  ["KZN", "Kazan", "قازان", "Kazan International Airport", "مطار قازان الدولي", "Russia", "روسيا"],
  ["LED", "Saint Petersburg", "سانت بطرسبرغ", "Pulkovo Airport", "مطار بولكوفو الدولي", "Russia", "روسيا", ["St Petersburg"]],
  ["MCX", "Makhachkala", "محج قلعة", "Uytash Airport", "مطار محج قلعة أويتاش", "Russia", "روسيا", ["Dagestan"]],
  ["GRV", "Grozny", "غروزني", "Grozny Airport", "مطار غروزني الدولي", "Russia", "روسيا", ["Chechnya"]],
  ["UFA", "Ufa", "أوفا", "Ufa International Airport", "مطار أوفا الدولي", "Russia", "روسيا"],

  // ─── United States ────────────────────────────────────────────────────────
  ["JFK", "New York JFK", "نيويورك", "John F. Kennedy International Airport", "مطار جون إف كينيدي الدولي", "United States", "الولايات المتحدة", ["USA", "US", "أمريكا"]],
  ["IAD", "Washington Dulles", "واشنطن", "Washington Dulles International Airport", "مطار واشنطن دولس الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["ORD", "Chicago O'Hare", "شيكاغو", "O'Hare International Airport", "مطار أوهير الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["LAX", "Los Angeles", "لوس أنجلوس", "Los Angeles International Airport", "مطار لوس أنجلوس الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["IAH", "Houston", "هيوستن", "George Bush Intercontinental Airport", "مطار جورج بوش الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["ATL", "Atlanta", "أتلانتا", "Hartsfield-Jackson Atlanta International Airport", "مطار هارتسفيلد جاكسون أتلانتا الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["DFW", "Dallas", "دالاس", "Dallas/Fort Worth International Airport", "مطار دالاس فورت وورث الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["DTW", "Detroit", "ديترويت", "Detroit Metropolitan Wayne County Airport", "مطار ديترويت ميتروبوليتان", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["SFO", "San Francisco", "سان فرانسيسكو", "San Francisco International Airport", "مطار سان فرانسيسكو الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],
  ["BOS", "Boston", "بوسطن", "Boston Logan International Airport", "مطار بوسطن لوغان الدولي", "United States", "الولايات المتحدة", ["USA", "US"]],

  // ─── Australia ────────────────────────────────────────────────────────────
  ["SYD", "Sydney", "سيدني", "Sydney Kingsford Smith Airport", "مطار سيدني الدولي", "Australia", "أستراليا"],
  ["MEL", "Melbourne", "ملبورن", "Melbourne Airport", "مطار ملبورن الدولي", "Australia", "أستراليا"],
  ["PER", "Perth", "بيرث", "Perth Airport", "مطار بيرث الدولي", "Australia", "أستراليا"],
  ["BNE", "Brisbane", "بريزبن", "Brisbane Airport", "مطار بريزبن الدولي", "Australia", "أستراليا"],
  ["ADL", "Adelaide", "أديلايد", "Adelaide Airport", "مطار أديلايد الدولي", "Australia", "أستراليا"],
];

export const AIRPORTS: readonly Airport[] = AIRPORT_SEEDS.map(makeAirport);

export function searchAirports(query: string, limit = 60): Airport[] {
  const q = normalizeBilingualSearch(query);
  if (!q) return AIRPORTS.slice(0, limit);

  const exactCode: Airport[] = [];
  const startsWith: Airport[] = [];
  const contains: Airport[] = [];

  for (const airport of AIRPORTS) {
    const codeNorm = airport.code.toLowerCase();
    const aliasNorms = (airport.aliases ?? []).map((a) => normalizeBilingualSearch(a));

    if (codeNorm === q || aliasNorms.includes(q)) {
      exactCode.push(airport);
      continue;
    }

    const haystack = normalizeBilingualSearch(
      `${airport.code} ${airport.cityEn} ${airport.cityAr} ${airport.airportEn} ${airport.airportAr} ${airport.countryEn} ${airport.countryAr} ${(airport.aliases ?? []).join(" ")}`,
    );

    if (codeNorm.startsWith(q) || normalizeBilingualSearch(airport.cityEn).startsWith(q) || normalizeBilingualSearch(airport.cityAr).startsWith(q)) {
      startsWith.push(airport);
    } else if (haystack.includes(q)) {
      contains.push(airport);
    }
  }

  return [...exactCode, ...startsWith, ...contains].slice(0, limit);
}

export function formatAirportLabel(airport: Airport, lang: "ar" | "en" = "en"): string {
  const cityName = lang === "ar" ? airport.cityAr : airport.cityEn;
  const countryName = lang === "ar" ? airport.countryAr : airport.countryEn;
  const airportName = lang === "ar" ? airport.airportAr : airport.airportEn;
  return `${airport.code} - ${cityName}, ${countryName} (${airportName})`;
}
