// Words painted inside the scenes made of code (sets/kompas, sets/storozh), by their English text: a chart, a note on a
// door, a page of a log. Russian stands beside the English in the scene itself. tests/languages.test.mjs says when a
// scene has a word that is not here.

const ORDER = ['de', 'es', 'fr', 'pt', 'uk', 'tr', 'bn', 'hi', 'id', 'tl', 'ur', 'vi'] as const;

const TABLE: Record<string, readonly string[]> = {
  // the watchman's house
  'WATCHMAN’S RULES': ['WÄCHTERREGELN', 'REGLAS DEL GUARDA', 'RÈGLES DU GARDIEN', 'REGRAS DO VIGIA', 'ПРАВИЛА СТОРОЖА', 'BEKÇİ TALİMATI', 'পাহারাদারের নিয়ম', 'चौकीदार के नियम', 'ATURAN PENJAGA', 'TUNTUNIN NG BANTAY', 'چوکیدار کے اصول', 'NỘI QUY GÁC ĐÊM'],
  '1. Keep the stove burning.': ['1. Ofen bis früh heizen.', '1. Estufa siempre encendida.', '1. Poêle toujours allumé.', '1. Fogão sempre aceso.', '1. Піч топити до ранку.', '1. Soba sabaha dek yansın.', '1. চুলা জ্বালিয়ে রাখো।', '1. चूल्हा जलता रहे।', '1. Tungku harus menyala.', '1. Panatilihing may apoy.', '1. چولہا جلتا رہے۔', '1. Giữ bếp lò luôn cháy.'],
  '2. Generator: once a day.': ['2. Generator: 1× am Tag.', '2. Generador: 1 vez al día.', '2. Générateur : 1 fois/jour.', '2. Gerador: 1 vez por dia.', '2. Генератор: раз на добу.', '2. Jeneratör: günde bir.', '2. জেনারেটর: দিনে একবার।', '2. जनरेटर: दिन में एक बार।', '2. Genset: sekali sehari.', '2. Generator: araw-araw.', '2. جنریٹر: دن میں ایک بار۔', '2. Máy phát: ngày một lần.'],
  '3. Logbook: every hour.': ['3. Protokoll: jede Stunde.', '3. Diario: cada hora.', '3. Journal : chaque heure.', '3. Diário: a cada hora.', '3. Журнал: щогодини.', '3. Defter: her saat başı.', '3. খাতা: প্রতি ঘণ্টায়।', '3. रजिस्टर: हर घंटे।', '3. Jurnal: tiap jam.', '3. Talaan: bawat oras.', '3. رجسٹر: ہر گھنٹے۔', '3. Sổ trực: ghi mỗi giờ.'],
  '5. After midnight never': ['5. Nach Mitternacht', '5. Tras la medianoche', '5. Après minuit,', '5. Após a meia-noite', '5. Після півночі', '5. Gece yarısından sonra', '5. মাঝরাতের পরে', '5. आधी रात के बाद', '5. Lewat tengah malam', '5. Lampas hatinggabi,', '5. آدھی رات کے بعد', '5. Sau nửa đêm'],
  'open the door.': ['die Tür nie öffnen.', 'no abrir la puerta.', 'ne pas ouvrir la porte.', 'não abrir a porta.', 'двері не відчиняти.', 'kapıyı açma.', 'দরজা খুলবে না।', 'दरवाज़ा मत खोलना।', 'pintu jangan dibuka.', 'huwag buksan ang pinto.', 'دروازہ نہ کھولیں۔', 'không được mở cửa.'],
  'Never answer your own voice.': ['Antworte nie deiner Stimme.', 'No respondas a tu propia voz.', 'Ne réponds pas à ta voix.', 'Não responda à sua voz.', 'На свій голос не відповідати.', 'Kendi sesine cevap verme.', 'নিজের গলায় সাড়া দেবে না।', 'अपनी आवाज़ को जवाब मत देना।', 'Jangan jawab suaramu sendiri.', 'Huwag sagutin ang boses mo.', 'اپنی آواز کو جواب نہ دیں۔', 'Đừng đáp lại giọng của mình.'],
  WATCHMAN: ['WACHE', 'GUARDA', 'GARDIEN', 'VIGIA', 'СТОРОЖ', 'BEKÇİ', 'প্রহরী', 'चौकीदार', 'PENJAGA', 'BANTAY', 'چوکیدار', 'GÁC ĐÊM'],
  'NIGHT 2': ['NACHT 2', 'NOCHE 2', 'NUIT 2', 'NOITE 2', 'НІЧ 2', '2. GECE', 'রাত 2', 'रात 2', 'MALAM 2', 'GABI 2', 'رات 2', 'ĐÊM 2'],
  'Brought the wood.': ['Holz geholt.', 'Traje la leña.', 'Bois rentré.', 'Trouxe a lenha.', 'Дрова приніс.', 'Odunu getirdim.', 'কাঠ এনেছি।', 'लकड़ी ले आया।', 'Kayu sudah masuk.', 'May kahoy na.', 'لکڑیاں لے آیا۔', 'Đã lấy củi về.'],
  'In the yard now': ['Im Hof stehen', 'En el patio ya', 'Dans la cour,', 'No pátio agora', 'На подвір’ї тепер', 'Avluda artık', 'উঠোনে এখন', 'आँगन में अब', 'Di halaman kini', 'Sa bakuran ngayon', 'صحن میں اب', 'Ngoài sân giờ'],
  'there are two.': ['jetzt zwei.', 'son dos.', 'ils sont deux.', 'são dois.', 'двоє.', 'iki kişi var.', 'দুজন।', 'दो लोग हैं।', 'ada dua orang.', 'dalawa na sila.', 'دو لوگ ہیں۔', 'có hai người.'],
  // the compass: charts
  STEAMER: ['DAMPFER', 'VAPOR', 'VAPEUR', 'VAPOR', 'ПАРОПЛАВ', 'VAPUR', 'স্টিমার', 'स्टीमर', 'KAPAL UAP', 'BAPOR', 'اسٹیمر', 'TÀU HƠI NƯỚC'],
  REEFS: ['RIFFE', 'ARRECIFES', 'RÉCIFS', 'RECIFES', 'РИФИ', 'RESİFLER', 'প্রবালপ্রাচীর', 'चट्टानें', 'KARANG', 'BAHURA', 'چٹانیں', 'ĐÁ NGẦM'],
  ISLAND: ['INSEL', 'ISLA', 'ÎLE', 'ILHA', 'ОСТРІВ', 'ADA', 'দ্বীপ', 'द्वीप', 'PULAU', 'ISLA', 'جزیرہ', 'ĐẢO'],
  US: ['WIR', 'NOSOTROS', 'NOUS', 'NÓS', 'МИ', 'BİZ', 'আমরা', 'हम', 'KAMI', 'KAMI', 'ہم', 'CHÚNG TA'],
  TIDES: ['GEZEITEN', 'MAREAS', 'MARÉES', 'MARÉS', 'ПРИПЛИВИ', 'GELGİT', 'জোয়ার-ভাটা', 'ज्वार-भाटा', 'PASANG SURUT', 'TAOG AT KATI', 'مد و جزر', 'THỦY TRIỀU'],
  EBB: ['EBBE', 'BAJA', 'BASSE', 'BAIXA', 'ВІДПЛИВ', 'CEZİR', 'ভাটা', 'भाटा', 'SURUT', 'KATI', 'جزر', 'RÒNG'],
  FLOOD: ['FLUT', 'ALTA', 'HAUTE', 'ALTA', 'ПРИПЛИВ', 'MET', 'জোয়ার', 'ज्वार', 'PASANG', 'TAOG', 'مد', 'LỚN'],
  SCARLET: ['KARMIN', 'ESCARLATA', 'ÉCARLATE', 'ESCARLATE', 'БАГРЯНИЙ', 'KIZIL', 'সিঁদুর', 'सिंदूरी', 'MERAH', 'PULA', 'قرمزی', 'ĐỎ THẮM'],
  'SCARLET PORT': ['HAFEN KARMIN', 'PUERTO ESCARLATA', 'PORT ÉCARLATE', 'PORTO ESCARLATE', 'ПОРТ БАГРЯНИЙ', 'KIZIL LİMAN', 'সিঁদুর বন্দর', 'बंदरगाह सिंदूरी', 'PELABUHAN MERAH', 'DAUNGANG PULA', 'بندرگاہ قرمزی', 'CẢNG ĐỎ THẮM'],
  LIGHTHOUSE: ['LEUCHTTURM', 'FARO', 'PHARE', 'FAROL', 'МАЯК', 'FENER', 'বাতিঘর', 'प्रकाशस्तंभ', 'MERCUSUAR', 'PAROLA', 'لائٹ ہاؤس', 'HẢI ĐĂNG'],
  '1 day': ['1 Tag', '1 día', '1 jour', '1 dia', '1 день', '1 gün', '1 দিন', '1 दिन', '1 hari', '1 araw', '1 دن', '1 ngày'],
  '2 days': ['2 Tage', '2 días', '2 jours', '2 dias', '2 дні', '2 gün', '2 দিন', '2 दिन', '2 hari', '2 araw', '2 دن', '2 ngày'],
  // the ship, its log, the diver
  NORTHERNER: ['NORDMANN', 'NORTEÑO', 'NORDIQUE', 'NÓRDICO', 'ПІВНІЧНИК', 'KUZEYLİ', 'উত্তরবাসী', 'उत्तरवासी', 'UTARA', 'HILAGA', 'شمالی', 'BẮC ĐẨU'],
  'THE NORTHERNER’S LOG': ['LOGBUCH „NORDMANN“', 'DIARIO DEL «NORTEÑO»', 'JOURNAL DU « NORDIQUE »', 'DIÁRIO DO “NÓRDICO”', 'ЖУРНАЛ «ПІВНІЧНИКА»', '“KUZEYLİ” SEYİR DEFTERİ', '“উত্তরবাসী” জাহাজের খাতা', '“उत्तरवासी” की लॉगबुक', 'JURNAL KAPAL “UTARA”', 'TALAAN NG “HILAGA”', '”شمالی“ کا روزنامچہ', 'NHẬT KÝ TÀU “BẮC ĐẨU”'],
  'Compass is off.': ['Kompass spinnt.', 'La brújula falla.', 'Boussole faussée.', 'Bússola errada.', 'Компас збитий.', 'Pusula şaşmış.', 'কম্পাস ভুল দেখায়।', 'कम्पास ग़लत है।', 'Kompas meleset.', 'Sira ang kompas.', 'قطب نما غلط ہے۔', 'La bàn sai rồi.'],
  'No stars in sight.': ['Keine Sterne.', 'No se ven estrellas.', 'Pas une étoile.', 'Nenhuma estrela.', 'Зірок не видно.', 'Yıldız görünmüyor.', 'তারা দেখা যায় না।', 'तारे नहीं दिखते।', 'Bintang tak tampak.', 'Walang bituin.', 'تارے نظر نہیں آتے۔', 'Không thấy sao.'],
  'Heading for the reefs.': ['Kurs auf die Riffe.', 'Vamos a los arrecifes.', 'Cap sur les récifs.', 'Rumo aos recifes.', 'Ідемо на рифи.', 'Resiflere gidiyoruz.', 'প্রাচীরের দিকে যাচ্ছি।', 'चट्टानों की ओर।', 'Menuju karang.', 'Papunta sa bahura.', 'چٹانوں کی طرف۔', 'Đang lao vào đá ngầm.'],
  north: ['Norden', 'norte', 'nord', 'norte', 'північ', 'kuzey', 'উত্তর', 'उत्तर', 'utara', 'hilaga', 'شمال', 'bắc'],
  N: ['N', 'N', 'N', 'N', 'Пн', 'K', 'উ', 'उ', 'U', 'H', 'ش', 'B'],
  'DIVER’S RULES': ['TAUCHERREGELN', 'REGLAS DEL BUZO', 'RÈGLES DU PLONGEUR', 'REGRAS DO MERGULHADOR', 'ПРАВИЛА ВОДОЛАЗА', 'DALGIÇ KURALLARI', 'ডুবুরির নিয়ম', 'गोताखोर के नियम', 'ATURAN PENYELAM', 'TUNTUNIN SA PAGSISID', 'غوطہ خور کے اصول', 'NỘI QUY THỢ LẶN'],
  '1. One pull: all is well.': ['1. Ein Ruck: alles gut.', '1. Un tirón: todo bien.', '1. Un coup : tout va bien.', '1. Um puxão: tudo bem.', '1. Ривок: усе добре.', '1. Bir çekiş: sorun yok.', '1. এক টান: সব ঠিক।', '1. एक झटका: सब ठीक।', '1. Satu tarikan: aman.', '1. Isang hila: ayos lang.', '1. ایک جھٹکا: سب ٹھیک۔', '1. Giật một cái: ổn cả.'],
  '2. Two pulls: go up.': ['2. Zwei Rucke: hochholen.', '2. Dos tirones: arriba.', '2. Deux coups : on remonte.', '2. Dois puxões: subir.', '2. Два ривки: нагору.', '2. İki çekiş: yukarı.', '2. দুই টান: ওপরে তোলো।', '2. दो झटके: ऊपर खींचो।', '2. Dua tarikan: naik.', '2. Dalawang hila: iahon.', '2. دو جھٹکے: اوپر کھینچو۔', '2. Giật hai cái: kéo lên.'],
  '3. Between dives': ['3. Zwischen zwei Gängen', '3. Entre inmersiones,', '3. Entre deux plongées,', '3. Entre mergulhos,', '3. Між спусками', '3. Dalışlar arasında', '3. দুই ডুবের মাঝে', '3. दो ग़ोतों के बीच', '3. Jeda antar selam', '3. Sa pagitan ng sisid,', '3. دو غوطوں کے بیچ', '3. Giữa hai lần lặn'],
  '6 hours at least.': ['mindestens 6 Stunden.', '6 horas como mínimo.', 'au moins 6 heures.', 'no mínimo 6 horas.', 'не менш як 6 годин.', 'en az 6 saat.', 'অন্তত 6 ঘণ্টা।', 'कम से कम 6 घंटे।', 'minimal 6 jam.', '6 oras man lang.', 'کم از کم 6 گھنٹے۔', 'ít nhất 6 giờ.'],
};

/** A painted word in the language of the episode; a language or a word not here is painted in English. */
export function painted(en: string, lang: string) {
  const at = ORDER.indexOf(lang as (typeof ORDER)[number]);
  return (at >= 0 && TABLE[en]?.[at]) || en;
}
