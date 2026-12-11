// «3D-модели» — the window (docs/plans/models-3d.md, «The window»). On top the current model turning (the panel's
// shared 3D view, `Model3D` of the SDK — not code of this app), its four views and blueprint under it, size in mm,
// volume and plastic; buttons to download a file for a printer, to open it in Blender, the previous version; a field
// «Что изменить» that sends the words to the brain with this app's tools; the list of models. Files come through the
// panel (useMedia, share): the window itself reaches nothing.
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import sdk, { ask, definePlugin, icons, share, t, useApi, useLocale, useMedia, usePanelState, useTask } from "@duowave/panel-sdk";

const ID = "p-549df03648cf";
// A panel older than the shared 3D view has no Model3D: the window shows the four views instead.
const Model3D = sdk.Model3D;

const T = {
  ru: {
    title: "3D-модели",
    empty: "Моделей пока нет. Скажите колонке или напишите ниже: «Сделай подставку под телефон, 8 сантиметров».",
    views: "Четыре вида",
    blueprint: "Чертёж",
    size: "{x} × {y} × {z} мм",
    volume: "{v} см³ · пластика ≈ {g} г",
    version: "версия {n}",
    pieces: "{n} отдельные детали",
    holes: "сквозных отверстий: {n}",
    print: "Для печати (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "В Blender",
    blend: "Файл .blend",
    previous: "Прошлая версия",
    remove: "Удалить",
    removeAsk: "Удалить модель «{title}» со всеми версиями?",
    show: "На экран",
    change: "Что изменить",
    changeHint: "например: сделай повыше и добавь отверстие под провод",
    newHint: "например: сделай кружку на 300 мл",
    send: "Сделать",
    working: "Модель делается…",
    models: "Все модели",
    stale: "Скрипт этой модели не собирается новой версией движка. Скажите, что поправить, и модель пересоберётся.",
    old3d: "3D-просмотр появится, когда DuoWave обновится.",
    preparing: "Готовлю файл…",
    script: "Скрипт модели",
  },
  en: {
    title: "3D models",
    empty: "No models yet. Tell the speaker or write below: “Make a phone stand, 8 centimetres”.",
    views: "Four views",
    blueprint: "Blueprint",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastic ≈ {g} g",
    version: "version {n}",
    pieces: "{n} separate pieces",
    holes: "through-holes: {n}",
    print: "For printing (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "In Blender",
    blend: ".blend file",
    previous: "Previous version",
    remove: "Delete",
    removeAsk: "Delete the model “{title}” with all its versions?",
    show: "On screen",
    change: "What to change",
    changeHint: "for example: make it taller and add a hole for a cable",
    newHint: "for example: make a 300 ml mug",
    send: "Make",
    working: "The model is being made…",
    models: "All models",
    stale: "This model's script does not build with the new engine. Say what to fix and the model is built again.",
    old3d: "The 3D view comes with a DuoWave update.",
    preparing: "Preparing the file…",
    script: "The model's script",
  },
  de: {
    title: "3D-Modelle",
    empty: "Noch keine Modelle. Sagen Sie es dem Lautsprecher oder schreiben Sie unten: „Mach einen Handyständer, 8 Zentimeter“.",
    views: "Vier Ansichten",
    blueprint: "Zeichnung",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · Kunststoff ≈ {g} g",
    version: "Version {n}",
    pieces: "{n} einzelne Teile",
    holes: "Durchgangslöcher: {n}",
    print: "Zum Drucken (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "In Blender",
    blend: ".blend-Datei",
    previous: "Vorige Version",
    remove: "Löschen",
    removeAsk: "Das Modell „{title}“ mit allen Versionen löschen?",
    show: "Auf den Bildschirm",
    change: "Was ändern",
    changeHint: "zum Beispiel: mach es höher und füge ein Loch für ein Kabel hinzu",
    newHint: "zum Beispiel: mach eine Tasse für 300 ml",
    send: "Erstellen",
    working: "Das Modell entsteht…",
    models: "Alle Modelle",
    stale: "Das Skript dieses Modells lässt sich mit der neuen Engine nicht bauen. Sagen Sie, was geändert werden soll, dann wird das Modell neu gebaut.",
    old3d: "Die 3D-Ansicht kommt mit einem DuoWave-Update.",
    preparing: "Datei wird vorbereitet…",
    script: "Skript des Modells",
  },
  es: {
    title: "Modelos 3D",
    empty: "Aún no hay modelos. Díselo al altavoz o escribe abajo: «Haz un soporte para el teléfono de 8 centímetros».",
    views: "Cuatro vistas",
    blueprint: "Plano",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plástico ≈ {g} g",
    version: "versión {n}",
    pieces: "{n} piezas separadas",
    holes: "agujeros pasantes: {n}",
    print: "Para imprimir (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "En Blender",
    blend: "Archivo .blend",
    previous: "Versión anterior",
    remove: "Borrar",
    removeAsk: "¿Borrar el modelo «{title}» con todas sus versiones?",
    show: "En pantalla",
    change: "Qué cambiar",
    changeHint: "por ejemplo: hazlo más alto y añade un agujero para un cable",
    newHint: "por ejemplo: haz una taza de 300 ml",
    send: "Crear",
    working: "Creando el modelo…",
    models: "Todos los modelos",
    stale: "El script de este modelo no funciona con el motor nuevo. Di qué corregir y el modelo se vuelve a crear.",
    old3d: "La vista 3D llega con una actualización de DuoWave.",
    preparing: "Preparando el archivo…",
    script: "El script del modelo",
  },
  fr: {
    title: "Modèles 3D",
    empty: "Pas encore de modèle. Dites-le à l’enceinte ou écrivez ci-dessous : « Fais un support de téléphone de 8 centimètres ».",
    views: "Quatre vues",
    blueprint: "Plan",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastique ≈ {g} g",
    version: "version {n}",
    pieces: "{n} pièces séparées",
    holes: "trous traversants : {n}",
    print: "Pour l’impression (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Dans Blender",
    blend: "Fichier .blend",
    previous: "Version précédente",
    remove: "Supprimer",
    removeAsk: "Supprimer le modèle « {title} » avec toutes ses versions ?",
    show: "À l’écran",
    change: "Quoi modifier",
    changeHint: "par exemple : fais-le plus haut et ajoute un trou pour un câble",
    newHint: "par exemple : fais une tasse de 300 ml",
    send: "Créer",
    working: "Le modèle est en cours de fabrication…",
    models: "Tous les modèles",
    stale: "Le script de ce modèle ne se construit pas avec le nouveau moteur. Dites ce qu’il faut corriger et le modèle sera reconstruit.",
    old3d: "La vue 3D arrivera avec une mise à jour de DuoWave.",
    preparing: "Préparation du fichier…",
    script: "Le script du modèle",
  },
  pt: {
    title: "Modelos 3D",
    empty: "Ainda não há modelos. Diga à caixa de som ou escreva abaixo: “Faça um suporte para celular, 8 centímetros”.",
    views: "Quatro vistas",
    blueprint: "Planta",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plástico ≈ {g} g",
    version: "versão {n}",
    pieces: "{n} peças separadas",
    holes: "furos passantes: {n}",
    print: "Para imprimir (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "No Blender",
    blend: "Arquivo .blend",
    previous: "Versão anterior",
    remove: "Apagar",
    removeAsk: "Apagar o modelo “{title}” com todas as versões?",
    show: "Na tela",
    change: "O que mudar",
    changeHint: "por exemplo: deixe mais alto e faça um furo para o cabo",
    newHint: "por exemplo: faça uma caneca de 300 ml",
    send: "Fazer",
    working: "O modelo está sendo feito…",
    models: "Todos os modelos",
    stale: "O script deste modelo não monta com o novo motor. Diga o que corrigir e o modelo é montado de novo.",
    old3d: "A visualização 3D chega com uma atualização do DuoWave.",
    preparing: "Preparando o arquivo…",
    script: "O script do modelo",
  },
  uk: {
    title: "3D-моделі",
    empty: "Моделей ще немає. Скажіть колонці або напишіть нижче: «Зроби підставку для телефона, 8 сантиметрів».",
    views: "Чотири види",
    blueprint: "Креслення",
    size: "{x} × {y} × {z} мм",
    volume: "{v} см³ · пластику ≈ {g} г",
    version: "версія {n}",
    pieces: "окремих частин: {n}",
    holes: "наскрізних отворів: {n}",
    print: "Для друку (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "У Blender",
    blend: "Файл .blend",
    previous: "Попередня версія",
    remove: "Видалити",
    removeAsk: "Видалити модель «{title}» з усіма версіями?",
    show: "На екран",
    change: "Що змінити",
    changeHint: "наприклад: зроби вищою і додай отвір для кабелю",
    newHint: "наприклад: зроби кухоль на 300 мл",
    send: "Зробити",
    working: "Модель робиться…",
    models: "Усі моделі",
    stale: "Скрипт цієї моделі не збирається новим рушієм. Скажіть, що виправити, і модель збудується знову.",
    old3d: "3D-перегляд з’явиться з оновленням DuoWave.",
    preparing: "Готую файл…",
    script: "Скрипт моделі",
  },
  tr: {
    title: "3D modeller",
    empty: "Henüz model yok. Hoparlöre söyle ya da aşağıya yaz: “8 santimetrelik bir telefon standı yap”.",
    views: "Dört görünüş",
    blueprint: "Teknik çizim",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastik ≈ {g} g",
    version: "sürüm {n}",
    pieces: "{n} ayrı parça",
    holes: "boydan boya delik: {n}",
    print: "Baskı için (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Blender’da",
    blend: ".blend dosyası",
    previous: "Önceki sürüm",
    remove: "Sil",
    removeAsk: "“{title}” modeli tüm sürümleriyle silinsin mi?",
    show: "Ekranda",
    change: "Ne değişsin",
    changeHint: "örneğin: daha uzun yap ve kablo için bir delik ekle",
    newHint: "örneğin: 300 ml’lik bir kupa yap",
    send: "Yap",
    working: "Model yapılıyor…",
    models: "Tüm modeller",
    stale: "Bu modelin betiği yeni motorla oluşmuyor. Neyin düzeltileceğini söyle, model yeniden oluşturulsun.",
    old3d: "3D görünüm bir DuoWave güncellemesiyle gelecek.",
    preparing: "Dosya hazırlanıyor…",
    script: "Modelin betiği",
  },
  bn: {
    title: "3D মডেল",
    empty: "এখনও কোনো মডেল নেই। স্পিকারকে বলুন বা নিচে লিখুন: “8 সেন্টিমিটারের একটা ফোন স্ট্যান্ড বানাও”।",
    views: "চার দিক থেকে",
    blueprint: "নকশা",
    size: "{x} × {y} × {z} মিমি",
    volume: "{v} সেমি³ · প্লাস্টিক ≈ {g} গ্রাম",
    version: "সংস্করণ {n}",
    pieces: "{n}টি আলাদা অংশ",
    holes: "আরপার ছিদ্র: {n}",
    print: "প্রিন্টের জন্য (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Blender-এ",
    blend: ".blend ফাইল",
    previous: "আগের সংস্করণ",
    remove: "মুছুন",
    removeAsk: "“{title}” মডেলটি সব সংস্করণসহ মুছে ফেলবেন?",
    show: "স্ক্রিনে",
    change: "কী বদলাতে হবে",
    changeHint: "যেমন: আরও উঁচু করো আর তারের জন্য একটা ছিদ্র দাও",
    newHint: "যেমন: 300 মিলি-র একটা মগ বানাও",
    send: "বানান",
    working: "মডেল তৈরি হচ্ছে…",
    models: "সব মডেল",
    stale: "এই মডেলের স্ক্রিপ্ট নতুন ইঞ্জিনে চলে না। কী ঠিক করতে হবে বলুন, মডেলটি আবার তৈরি হবে।",
    old3d: "3D ভিউ DuoWave-এর আপডেটের সঙ্গে আসবে।",
    preparing: "ফাইল তৈরি হচ্ছে…",
    script: "মডেলের স্ক্রিপ্ট",
  },
  hi: {
    title: "3D मॉडल",
    empty: "अभी कोई मॉडल नहीं। स्पीकर से कहें या नीचे लिखें: “8 सेंटीमीटर का फ़ोन स्टैंड बनाओ”।",
    views: "चार व्यू",
    blueprint: "ब्लूप्रिंट",
    size: "{x} × {y} × {z} मिमी",
    volume: "{v} सेमी³ · प्लास्टिक ≈ {g} ग्राम",
    version: "वर्शन {n}",
    pieces: "{n} अलग हिस्से",
    holes: "आर-पार छेद: {n}",
    print: "प्रिंट के लिए (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Blender में",
    blend: ".blend फ़ाइल",
    previous: "पिछला वर्शन",
    remove: "हटाएँ",
    removeAsk: "मॉडल “{title}” उसके सभी वर्शन के साथ हटा दें?",
    show: "स्क्रीन पर",
    change: "क्या बदलना है",
    changeHint: "जैसे: इसे थोड़ा ऊँचा करो और केबल के लिए छेद बनाओ",
    newHint: "जैसे: 300 ml का मग बनाओ",
    send: "बनाएँ",
    working: "मॉडल बन रहा है…",
    models: "सभी मॉडल",
    stale: "इस मॉडल की स्क्रिप्ट नए इंजन पर नहीं बनती। बताइए क्या ठीक करना है, मॉडल फिर से बन जाएगा।",
    old3d: "3D व्यू DuoWave के अपडेट के साथ आएगा।",
    preparing: "फ़ाइल तैयार हो रही है…",
    script: "मॉडल की स्क्रिप्ट",
  },
  id: {
    title: "Model 3D",
    empty: "Belum ada model. Bilang ke speaker atau tulis di bawah: “Buat dudukan ponsel setinggi 8 sentimeter”.",
    views: "Empat sisi",
    blueprint: "Gambar teknik",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastik ≈ {g} g",
    version: "versi {n}",
    pieces: "{n} bagian terpisah",
    holes: "lubang tembus: {n}",
    print: "Untuk dicetak (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Di Blender",
    blend: "File .blend",
    previous: "Versi sebelumnya",
    remove: "Hapus",
    removeAsk: "Hapus model “{title}” beserta semua versinya?",
    show: "Di layar",
    change: "Apa yang diubah",
    changeHint: "misalnya: buat lebih tinggi dan tambahkan lubang untuk kabel",
    newHint: "misalnya: buat mug 300 ml",
    send: "Buat",
    working: "Model sedang dibuat…",
    models: "Semua model",
    stale: "Skrip model ini tidak bisa dibangun dengan mesin baru. Sebutkan apa yang perlu diperbaiki, dan model akan dibangun ulang.",
    old3d: "Tampilan 3D hadir bersama pembaruan DuoWave.",
    preparing: "Menyiapkan file…",
    script: "Skrip model",
  },
  tl: {
    title: "3D models",
    empty: "Wala pang modelo. Sabihin sa speaker o isulat sa ibaba: “Gumawa ng patungan ng phone, 8 sentimetro”.",
    views: "Apat na anggulo",
    blueprint: "Blueprint",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastik ≈ {g} g",
    version: "bersyon {n}",
    pieces: "{n} hiwalay na piraso",
    holes: "mga butas na tagusan: {n}",
    print: "Para sa pag-print (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Sa Blender",
    blend: "File na .blend",
    previous: "Nakaraang bersyon",
    remove: "Burahin",
    removeAsk: "Burahin ang modelong “{title}” kasama ang lahat ng bersyon nito?",
    show: "Sa screen",
    change: "Ano ang babaguhin",
    changeHint: "halimbawa: gawing mas mataas at lagyan ng butas para sa kable",
    newHint: "halimbawa: gumawa ng tasang 300 ml",
    send: "Gawin",
    working: "Ginagawa ang modelo…",
    models: "Lahat ng modelo",
    stale: "Hindi na nabubuo ng bagong engine ang script ng modelong ito. Sabihin kung ano ang aayusin at bubuuin ulit ang modelo.",
    old3d: "Darating ang 3D view sa isang update ng DuoWave.",
    preparing: "Inihahanda ang file…",
    script: "Script ng modelo",
  },
  ur: {
    title: "3D ماڈلز",
    empty: "ابھی کوئی ماڈل نہیں۔ اسپیکر سے کہیں یا نیچے لکھیں: “فون کا اسٹینڈ بناؤ، 8 سینٹی میٹر”۔",
    views: "چار رخ",
    blueprint: "خاکہ",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · پلاسٹک ≈ {g} g",
    version: "ورژن {n}",
    pieces: "{n} الگ حصے",
    holes: "آر پار سوراخ: {n}",
    print: "پرنٹ کے لیے (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Blender میں",
    blend: ".blend فائل",
    previous: "پچھلا ورژن",
    remove: "حذف کریں",
    removeAsk: "ماڈل “{title}” تمام ورژنز سمیت حذف کریں؟",
    show: "اسکرین پر",
    change: "کیا بدلنا ہے",
    changeHint: "مثلاً: اسے اونچا کرو اور تار کے لیے سوراخ بناؤ",
    newHint: "مثلاً: 300 ml کا مگ بناؤ",
    send: "بنائیں",
    working: "ماڈل بن رہا ہے…",
    models: "تمام ماڈلز",
    stale: "اس ماڈل کا اسکرپٹ نئے انجن کے ساتھ نہیں بنتا۔ بتائیں کیا درست کرنا ہے، ماڈل دوبارہ بن جائے گا۔",
    old3d: "3D منظر DuoWave کی اپ ڈیٹ کے ساتھ آئے گا۔",
    preparing: "فائل تیار ہو رہی ہے…",
    script: "ماڈل کا اسکرپٹ",
  },
  vi: {
    title: "Mô hình 3D",
    empty: "Chưa có mô hình nào. Hãy nói với loa hoặc gõ bên dưới: “Làm giá đỡ điện thoại, cao 8 xăng-ti-mét”.",
    views: "Bốn góc nhìn",
    blueprint: "Bản vẽ",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · nhựa ≈ {g} g",
    version: "phiên bản {n}",
    pieces: "{n} khối rời",
    holes: "lỗ xuyên: {n}",
    print: "Để in (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "Trong Blender",
    blend: "Tệp .blend",
    previous: "Phiên bản trước",
    remove: "Xóa",
    removeAsk: "Xóa mô hình “{title}” cùng mọi phiên bản của nó?",
    show: "Lên màn hình",
    change: "Cần sửa gì",
    changeHint: "ví dụ: làm cao hơn và thêm một lỗ luồn dây",
    newHint: "ví dụ: làm một chiếc cốc 300 ml",
    send: "Làm",
    working: "Đang làm mô hình…",
    models: "Tất cả mô hình",
    stale: "Kịch bản của mô hình này không dựng được với công cụ mới. Hãy nói cần sửa gì, mô hình sẽ được dựng lại.",
    old3d: "Khung xem 3D sẽ có trong bản cập nhật DuoWave.",
    preparing: "Đang chuẩn bị tệp…",
    script: "Kịch bản của mô hình",
  },};
const tx = (key, params) => t(T, key, params);

const css = {
  page: "display:flex;flex-direction:column;gap:14px;padding:4px 0;color:var(--text);",
  row: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;",
  title: "margin:0;font-size:20px;font-weight:600;",
  sub: "margin:0;color:var(--sub);font-size:14px;",
  button: "padding:8px 14px;border-radius:999px;border:1px solid color-mix(in srgb, var(--text) 18%, transparent);background:transparent;color:var(--text);font:inherit;cursor:pointer;",
  main: "padding:8px 16px;border-radius:999px;border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;cursor:pointer;",
  tabs: "display:flex;gap:6px;",
  picture: "width:100%;max-height:420px;object-fit:contain;border-radius:12px;background:color-mix(in srgb, var(--text) 5%, transparent);",
  field: "flex:1;min-width:200px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb, var(--text) 18%, transparent);background:var(--bg);color:var(--text);font:inherit;",
  list: "display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;",
  tile: "display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:12px;border:1px solid color-mix(in srgb, var(--text) 12%, transparent);background:transparent;color:var(--text);font:inherit;text-align:left;cursor:pointer;",
  tileOn: "border-color:var(--accent);",
  thumb: "width:100%;aspect-ratio:1/1;object-fit:contain;border-radius:8px;",
  note: "margin:0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb, var(--accent) 14%, transparent);font-size:14px;",
  error: "margin:0;color:#c0392b;font-size:14px;",
  code: "margin:0;padding:10px;border-radius:10px;background:color-mix(in srgb, var(--text) 6%, transparent);font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;max-height:220px;overflow:auto;",
};

function Tile({ model, on, pick }) {
  const src = useMedia(model.views);
  return h("button", { type: "button", style: css.tile + (on ? css.tileOn : ""), onClick: () => pick(model.slug) },
    src ? h("img", { src, alt: "", style: css.thumb, draggable: false }) : h("div", { style: css.thumb }),
    h("span", { style: "font-size:13px;font-weight:600;" }, model.title),
    h("span", { style: "font-size:12px;color:var(--sub);" }, tx("size", { x: model.size[0], y: model.size[1], z: model.size[2] })));
}

/** The four views (a PNG of its folder) and the blueprint: an SVG the media engine never serves (a browser runs SVG),
 *  so the program gives its text and the window draws it as a picture — an <img> runs nothing of it. */
function Pictures({ current, api }) {
  const [tab, setTab] = useState("views");
  const views = useMedia(current.views);
  const [blueprint, setBlueprint] = useState(null);
  useEffect(() => {
    if (tab !== "blueprint" || blueprint) return;
    api.call("blueprint", { slug: current.slug }).then((svg) => svg && setBlueprint(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)).catch(() => {});
  }, [tab]);
  const src = tab === "views" ? views : blueprint;
  return h("div", { style: "display:flex;flex-direction:column;gap:8px;" },
    h("div", { style: css.tabs },
      ["views", "blueprint"].map((id) => h("button", { type: "button", style: css.button + (tab === id ? "border-color:var(--accent);" : ""), onClick: () => setTab(id) }, tx(id)))),
    src && h("img", { src, alt: tx(tab), style: css.picture, draggable: false }));
}

function ModelsApp() {
  const locale = useLocale();
  // The decimal mark of the panel's language: «3,5» in ru, de, fr…, «3.5» in en.
  const mark = (() => {
    try {
      return new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? ".";
    } catch {
      return ".";
    }
  })();
  const number = (value) => String(value).replace(".", mark);
  const api = useApi(ID);
  const { version } = usePanelState();
  const [state, setState] = useState(null);
  const [problem, setProblem] = useState(null);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(null);
  const [taskId, setTaskId] = useState(null);
  const [blender, setBlender] = useState(false);
  const { task } = useTask(taskId ?? undefined);

  const load = () => api.call("state").then(setState).catch((error) => setProblem(String(error.message ?? error)));
  useEffect(() => { load(); }, [version]);
  useEffect(() => { api.call("blender").then((answer) => setBlender(!!answer?.found)).catch(() => {}); }, []);
  useEffect(() => {
    if (task && task.state !== "running") {
      setTaskId(null);
      if (task.state === "failed") setProblem(task.error ?? null);
      load();
    }
  }, [task?.state]);

  const act = async (what, work) => {
    setProblem(null);
    setBusy(what);
    try {
      const answer = await work();
      if (answer && answer.models) setState(answer);
      return answer;
    } catch (error) {
      setProblem(String(error.message ?? error));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const download = (format) => act(format, async () => {
    const made = await api.call("exportFile", { slug: state.current.slug, format });
    await share({ file: made.file, title: `${made.title}.${format}` });
    load();
  });
  const send = () => {
    const text = words.trim();
    if (!text) return;
    act("ask", async () => {
      const started = await api.call("ask", { text });
      setTaskId(started.task);
      setWords("");
    });
  };

  if (!state) return h("div", { style: css.page }, problem ? h("p", { style: css.error }, problem) : null);
  const current = state.current;
  const running = task && task.state === "running";

  return h("div", { style: css.page },
    !current && h("p", { style: css.note }, tx("empty")),
    current && h("div", { style: "display:flex;flex-direction:column;gap:6px;" },
      h("h2", { style: css.title }, current.title),
      h("p", { style: css.sub },
        `${tx("size", { x: number(current.size[0]), y: number(current.size[1]), z: number(current.size[2]) })} · ${tx("volume", { v: number(current.volumeCm3), g: current.grams })} · ${tx("version", { n: current.version })}`,
        current.pieces > 1 ? ` · ${tx("pieces", { n: current.pieces })}` : "",
        current.holes > 0 ? ` · ${tx("holes", { n: current.holes })}` : "")),
    current && current.stale && h("p", { style: css.note }, tx("stale")),
    current && current.glb && (Model3D
      ? h(Model3D, { name: current.glb, poster: current.views, caption: current.title, height: "min(60vh, 420px)", key: `${current.slug}-${current.version}` })
      : h("p", { style: css.sub }, tx("old3d"))),
    current && h(Pictures, { current, api, key: `${current.slug}-${current.version}-pictures` }),
    current && h("div", { style: css.row },
      h("button", { type: "button", style: css.main, disabled: !!busy, onClick: () => download("3mf") }, busy === "3mf" ? tx("preparing") : tx("print")),
      ["stl", "glb", "step"].map((format) => h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => download(format) }, busy === format ? tx("preparing") : tx(format))),
      blender && h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("blender", () => api.call("openBlender", { slug: current.slug })) }, tx("blender")),
      blender && h("button", { type: "button", style: css.button, disabled: !!busy || running, onClick: () => act("blend", async () => setTaskId((await api.call("saveBlend", { slug: current.slug })).task)) }, tx("blend")),
      current.exports?.blend && h("button", { type: "button", style: css.button, onClick: () => share({ file: current.exports.blend, title: `${current.title}.blend` }) }, `↓ .blend`),
      h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("screen", () => api.call("showScreen")) }, tx("show")),
      current.version > 1 && h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("undo", () => api.call("undo")) }, tx("previous")),
      h("button", { type: "button", style: css.button, disabled: !!busy, onClick: async () => {
        if (await ask({ title: tx("removeAsk", { title: current.title }), ok: tx("remove"), danger: true })) act("remove", () => api.call("remove", { slug: current.slug }));
      } }, tx("remove"))),
    h("div", { style: css.row },
      h("input", {
        style: css.field,
        value: words,
        placeholder: current ? tx("changeHint") : tx("newHint"),
        "aria-label": tx("change"),
        disabled: running,
        onInput: (event) => setWords(event.currentTarget.value),
        onKeyDown: (event) => { if (event.key === "Enter") send(); },
      }),
      h("button", { type: "button", style: css.main, disabled: running || !words.trim(), onClick: send }, tx("send"))),
    running && h("p", { style: css.note }, task.text || tx("working")),
    problem && h("p", { style: css.error, role: "status" }, problem),
    current && current.script && h("details", null, h("summary", { style: css.sub }, tx("script")), h("pre", { style: css.code }, current.script)),
    state.models.length > 1 && h("div", { style: "display:flex;flex-direction:column;gap:8px;" },
      h("h3", { style: "margin:0;font-size:16px;" }, tx("models")),
      h("div", { style: css.list }, state.models.map((model) => h(Tile, {
        key: model.slug,
        model,
        on: current && model.slug === current.slug,
        pick: (slug) => act("select", () => api.call("select", { slug })),
      })))));
}

export default definePlugin({
  id: ID,
  sections: [{ id: "models", get title() { return tx("title"); }, icon: icons.package, nav: "link", Screen: () => h(ModelsApp, {}) }],
});
