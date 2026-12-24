// Made by panel/build.mjs out of panel/: change it there.
import { h } from "preact";
import sdk, { Switch, ask, askRights, definePlugin, icons, mediaUrl, record, rights, saveSettings, share, t, useApi, useLocale, usePanelState, useSettings, useTask } from "@duowave/panel-sdk";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

const WORDS = {
  "bn": {"appTitle":"ফিড","forYou":"আপনার জন্য","forYouSub":"নতুন পাইলট আর আপনার সিরিজগুলো একের পর এক","whatToWatch":"কী দেখবেন","more":"আরও","back":"পেছনে","close":"বন্ধ করুন","noAnswer":"“ফিড” সাড়া দিচ্ছে না: {problem}","allowTitle":"“ফিড”-এর আপনার অনুমতি দরকার","allowText":"অনুমতি পেলে “ফিড” গল্প লেখে, তাতে কণ্ঠ দেয় আর এপিসোড তৈরি হলে জানায়।","allow":"অনুমতি দিন","afterAllow":"অনুমতি দিলে দেখা যাবে","connect":"যুক্ত করুন","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"চালান","playerPause":"থামান","playerSeek":"ভিডিওর অবস্থান","playerMute":"মিউট করুন","playerUnmute":"আনমিউট করুন","playerMine":"আপনার পছন্দ","playerArchived":"জায়গা বাঁচাতে ভিডিওটি মুছে ফেলা হয়েছে। গল্প এই এপিসোড মনে রেখেছে।","playerBroken":"ভিডিওটি খোলেনি","reelUp":"আগের ভিডিও","reelDown":"পরের ভিডিও","like":"ভালো লেগেছে","dislike":"আমার জন্য নয়","share":"শেয়ার করুন","whyNot":"কী ভালো লাগেনি?","recall":"আপনি বেছেছেন {mark} {title}","youChose":"আপনি “{title}” বেছেছেন","votes":"লিংক থেকে বাছাই: ① {a}, ② {b}","episodeN":"এপিসোড {n}","episodeOf":"এপিসোড {n}, মোট {of}","lookFlat":"লুক “{name}”","lookDeep":"গভীরতার লুক “{name}”","readBy":"পড়ছেন {name}","readNobody":"কণ্ঠ ছাড়া","pickUnlike":"এমনিই বাছা, পাশেরগুলোর থেকে আলাদা","pickNear":"আপনার ভালো লাগার কাছাকাছি","pickBeside":"আপনার রুচির কাছে, কিন্তু নতুন ধারায়","pickFar":"একদম অন্য কিছু, একটু বদলের জন্য","toSeries":"সিরিজ খুলুন","wishLabel":"পরের এপিসোডের জন্য ইচ্ছা","wishFor":"এপিসোড {n}-এর জন্য ইচ্ছা","wishHint":"কোনো ইচ্ছা থাকলে লিখুন","wishSend":"ইচ্ছা পাঠান","wishTaken":"মনে রাখলাম: “{text}”","setTitle":"আপনার জন্য বাছছি","setOther":"অন্য গল্প","fiveMore":"আরও পাঁচটি পাইলট","rowShooting":"শুট হচ্ছে","rowFirst":"এর পরে","rowLiked":"ভালো লেগেছে","rowDisliked":"আমার জন্য নয়","rowDropped":"সরানো হয়েছে","rowOpen":"পাইলট {n}","rowPicking":"বাছাই চলছে","tapFirst":"এটি আগে শুট করুন","pathTitle":"আপনার পথ","rowChoice":"আপনার বাছাই সামনে","rowAfterChoice":"আপনার বাছাইয়ের পরে","rowQueued":"সারিতে","rowNight":"সকালের মধ্যে","rowFailed":"হয়নি","rowModel":"মডেল দরকার","rowAsk":"শুট করা যায়","rowFinale":"শেষ পর্ব","guessed":"{total}টির মধ্যে {right}টি ঠিক আন্দাজ","nextShooting":"এপিসোড {n} শুট হচ্ছে","nextQueued":"এপিসোড {n} সারিতে আছে","nextNight":"এপিসোড {n} সকালের মধ্যে আসবে","nextNightText":"আপনার কম্পিউটার রাতে এটি শুট করবে।","nextFailed":"এপিসোড {n} হয়নি","nextBusy":"আগে “{what}” শেষ হবে।","nextAfterChoice":"এপিসোড {n}-এ আপনার বাছাই থেকে এটি শুরু হবে।","nextNeedsModel":"পরের গল্প একটি মডেল লেখে। সেটি এখনও যুক্ত নয়।","nextPicked":"আপনি “{title}” বেছেছেন। তাতে কী হয়, এপিসোডে দেখা যাবে।","toFork":"মোড়ে যান","shootNext":"এপিসোড {n} শুট করুন","shootNow":"এখনই শুট করুন","again":"আবার চেষ্টা করুন","paceTick":"পরেরটি সঙ্গে সঙ্গে শুট করুন","choicePast":"গল্প এগিয়ে গেছে, বাছাই আগের মতোই থাকছে।","seasonOver":"সিজন শেষ","seasonText":"এরপর একই জগৎ আর নতুন রহস্য।","seasonNext":"পরের সিজন","stepScript":"স্ক্রিপ্ট লেখা হচ্ছে","stepVoice":"কণ্ঠ দেওয়া হচ্ছে","stepPicture":"ফ্রেম আঁকা হচ্ছে","stepCheck":"যাচাই চলছে","makingNext":"“{title}”, এপিসোড {n}","makingVoice":"এপিসোডে নতুন করে কণ্ঠ দেওয়া হচ্ছে","makingLeave":"আপনি চলে যেতে পারেন, এপিসোড নিজেই এখানে আসবে।","stop":"থামান","stopping":"থামানো হচ্ছে…","following":"তারপর","choosing":"পরের গল্প বাছা হচ্ছে","haltedFailed":"শুট করা যায়নি","haltedStopped":"শুটিং থামানো হয়েছে","goOn":"শুটিং চালিয়ে যান","dry":"তৈরি গল্প শেষ","dryNoModel":"নতুন গল্প একটি মডেল ভাবে। সেটি এখনও যুক্ত নয়।","dryLater":"এখনও নতুন কিছু মাথায় আসেনি। একটু পরে আবার চেষ্টা করুন।","pickTitle":"আপনার জন্য গল্প বেছে দেব?","pickText":"আলাদা আলাদা ধারার পাঁচটি ছোট পাইলট শুট হবে। তাতে বোঝা যাবে আপনার কী ভালো লাগে।","pickStart":"শুরু করুন","unseenTitle":"ওপরে না-দেখা কিছু আছে","unseenText":"এগুলো দেখা হলে পরের পাইলট শুরু হবে।","unseenWatch":"দেখুন","overTitle":"কোনটা এগিয়ে নেব?","overText":"এই গল্পগুলো আপনার মনে ধরেছে। যেকোনোটা খুলুন, সেটা এগিয়ে চলবে।","overNone":"এখনও কিছু মনে ধরেনি","overNoneText":"এবার অন্য ধারা আর লুক আসবে। কিংবা আপনার ভাবনা নিয়ে শুট করি।","ownIdea":"নিজের ভাবনা","ownIdeaHint":"আপনার ভাবনা: একটা বাতিঘর, যেখানে ঘড়ি উল্টো চলে","ownShoot":"নিজের ভাবনা নিয়ে শুট করুন","mine":"আমার সিরিজ","mineEmpty":"যেসব সিরিজে আপনি বেছেছেন বা নিজের ভাবনা দিয়েছেন, সেগুলো এখানে দেখা যাবে।","mineTrials":"পাইলট","stateFresh":"নতুন এপিসোড","stateAt":"এপিসোড {n}, মোট {of}","stateNone":"এখনও এপিসোড নেই","stateShooting":"এপিসোড {n} শুট হচ্ছে","stateQueued":"এপিসোড {n} সারিতে","stateNight":"এপিসোড {n} সকালের মধ্যে","stateFailed":"এপিসোড {n} হয়নি","stateSeason":"সিজন শেষ","stateChoice":"আপনার বাছাইয়ের অপেক্ষায়","drop":"সরান","dropSeries":"সিরিজ সরান","dropOne":"“{title}” সরান","dropAsk":"“{title}” সরাবেন?","dropText":"এপিসোডগুলো ডিস্ক থেকে চিরতরে মুছে যাবে। আপনার কী ভালো লাগে, “ফিড” তা মনে রাখবে।","whoTitle":"কে পড়ে","whoLoading":"কণ্ঠগুলো শুনছি…","whoHear":"শুনুন: {name}","whoOther":"অন্য কণ্ঠ","whoPick":"বেছে নিন","whoNarrator":"কথকের কণ্ঠে","whoAuto":"নিজে থেকে বেছে নিক","whoAgain":"এপিসোডে নতুন করে কণ্ঠ দিন","whoVoiceIt":"এপিসোডে কণ্ঠ দিন","whoAgainText":"নতুন কণ্ঠ পরের এপিসোড থেকে শুরু হবে। এটিতেও নতুন করে কণ্ঠ দেওয়া যায়।","whoPaid":"ElevenLabs-এর অক্ষর: {n}।","whoUndo":"আগের মতো করুন","whoFew":"এই কম্পিউটারে একটাই কণ্ঠ, তাই চরিত্রগুলো সে চিকন আর ভারী গলায় পড়ে। আরও একটা কণ্ঠ থাকলে তাদের আলাদা করা সহজ হবে।","whoOwn":"এই এপিসোডে আপনার রেকর্ডিং আছে। নিচের কণ্ঠগুলো পরের এপিসোড থেকে শোনা যাবে।","whoSingle":"এখন সব চরিত্র কথক পড়ছে।","whoRoles":"চরিত্রদের কণ্ঠ দিন","voicingAgain":"নতুন করে কণ্ঠ দেওয়া হচ্ছে। ততক্ষণ আগের ভিডিওটি এখানেই আছে।","voiceHere":"এই কম্পিউটারে","cloud":"ক্লাউড থেকে","voiceSelfOnly":"শুধু নিজের জন্য","voiceNone":"এই কম্পিউটারে এখনও কোনো কণ্ঠ নেই","voiceNoneLang":"গল্পের ভাষার জন্য এখনও কোনো কণ্ঠ নেই। এপিসোডে সাবটাইটেল থাকবে, কণ্ঠ থাকবে না।","voiceAdd":"কণ্ঠ যোগ করুন","voiceGone":"“{name}” এই কম্পিউটারে আর নেই। অন্য কণ্ঠ বেছে নিন।","voiceMore":{"one":"আরও {count}টি কণ্ঠ","other":"আরও {count}টি কণ্ঠ"},"narrator":"কথক","narratorSub":"কোনো কণ্ঠ বাছতে ও শুনতে সেটিতে ট্যাপ করুন।","elevenTitle":"ElevenLabs-এর ক্লাউড কণ্ঠ","elevenAbout":"আপনার নিজের কী দিয়ে। একটি এপিসোডে প্ল্যানের প্রায় 650 অক্ষর খরচ হয়।","elevenKey":"কী যোগ করুন","elevenCheck":"যাচাই করুন","elevenChecking":"যাচাই হচ্ছে…","elevenNoKey":"এখনও কী নেই। কণ্ঠের সেটিংসে এটি যোগ করা যায়।","elevenOn":"যুক্ত আছে","elevenLeft":"বাকি অক্ষর: {limit}-এর মধ্যে {left}","settings":"“ফিড” সেটিংস","where":"কোথায় দেখাবে","whereMenu":"মেনুতে জায়গা","whereMenuSub":"বাঁ দিকে, নিচে বা শুধু ডেস্কে","newEpisodes":"নতুন এপিসোড","pace":"পরেরটি শুট করুন","paceNow":"সঙ্গে সঙ্গে","paceNight":"সকালের মধ্যে","paceAsk":"বোতাম চাপলে","paceNowSub":"আপনার বাছাইয়ের পরপরই শুটিং শুরু হয়","paceNightSub":"আপনার কম্পিউটার রাতে শুট করে","paceAskSub":"আপনি “শুট করুন” চাপলে শুটিং শুরু হয়","how":"কীভাবে শুট হবে","howUsual":"সাধারণ","howDirector":"ডিরেক্টর","howUsualSub":"তৈরি লুক আর দৃশ্য, এক এপিসোডে কয়েক মিনিট","howDirectorSub":"প্রতিটি এপিসোডের নিজস্ব ছবি থাকে। 10 থেকে 25 মিনিট লাগে, শক্তিশালী মডেল দরকার।","directorPerDay":"দিনে ডিরেক্টরের এপিসোড, সর্বোচ্চ","writer":"স্ক্রিপ্ট কে লিখবে","writerSub":"আপনার বাড়ির সেটিংসের একটি মডেল","writerSmart":"“স্মার্ট”","writerFast":"“দ্রুত”","writerNone":"এখনও কোনো মডেল যুক্ত নয়","writerGone":"“{model}” আর যুক্ত নেই","writerCloud":"মডেলটি ক্লাউডে: আপনার বাছাই আর ইচ্ছা সেখানে যায়","stories":"গল্প","language":"গল্পের ভাষা","languageSub":"লেখা, পড়া আর ছবির ওপরের লেখা এই ভাষায় হয়","picture":"ছবি","pictureAny":"যেকোনো","pictureFlat":"সমতল","pictureDeep":"গভীরতা সহ","pictureAnySub":"সমতল আর গভীরতার লুক পালা করে","pictureFlatSub":"তাড়াতাড়ি শুট হয়","pictureDeepSub":"ক্যামেরা দৃশ্যের ভেতরে ঘোরে, শুটিংয়ে বেশি সময় লাগে","pictureNoDeep":"এই কম্পিউটার গভীরতার লুক আঁকতে পারে না","looks":"লুক","looksSub":"যে লুক দেখতে চান না, সেটিতে ট্যাপ করুন","renew":"নতুন গল্প নিজে থেকেই আসে","renewSub":"এখন {n}টি আছে, সংস্করণ {version}। এপিসোড লেখার নিয়মও এদের সঙ্গে আপডেট হয়।","renewOff":"এখনকার {n}টিই থাকবে, সংস্করণ {version}। নতুনগুলো অ্যাপের আপডেটের সঙ্গে আসবে।","renewNone":"তৈরি গল্প","roles":"চরিত্রদের কণ্ঠ","rolesEach":"প্রত্যেকের নিজের কণ্ঠ","rolesEachSub":"চরিত্রের বয়স আর স্বভাব দেখে “ফিড” কণ্ঠ বাছে","rolesOneSub":"সব চরিত্র কথক পড়ে","rolesWho":"চরিত্রগুলো কে পড়তে পারে","rolesWhere":"তৈরি এপিসোডে ভিডিওর পাশেই “কে পড়ে” থেকে কণ্ঠ বদলানো যায়।","knowsTitle":"“ফিড” আপনার সম্পর্কে কী জানে","knowsWhere":"আপনার বাড়িতেই থাকে, “ফিড”-এর ফোল্ডারে।","knowsNothing":"এখনও কিছু না। দেখতে দেখতে আপনার রুচি বোঝা যায়।","knowsWishes":"আপনি চেয়েছিলেন","knowsSaid":"আপনি বলেছিলেন","knowsOf":"“{title}”: {text}","memory":"বাড়ির স্মৃতি ব্যবহার করুন","memorySub":"যেমন, আপনি সমুদ্র ভালোবাসেন","memoryCloud":"মডেলটি ক্লাউডে: অনুরোধের সঙ্গে আপনার আগ্রহগুলোও সেখানে যাবে","forget":"ভুলে যান","forgetOne":"ভুলে যান: {what}","forgetAll":"সব ভুলে যান","forgetAllAsk":"আপনার রুচি সম্পর্কে সব ভুলে যাবে?","forgetAllText":"এটি ফেরানো যায় না। “ফিড” আপনাকে আবার গোড়া থেকে চিনবে।","ready":"এপিসোড তৈরি হলে","announce":"মুখে বলুন আর নোটিফিকেশন পাঠান","announceSub":"“ফিড”-এর পাতা খোলা থাকলে এপিসোড সেখানেই দেখা দেয়","keep":"কতগুলো এপিসোড রাখবে","keepSub":"এখন {size} জায়গা নিচ্ছে। পুরোনো ভিডিও মুছে যায়, গল্প থাকে।","spent":"খরচ হয়েছে: ElevenLabs-এর {credits} ক্রেডিট, মডেলের {tokens} টোকেন","shareWhat":"কী পাঠাবেন","shareVideo":"ভিডিও","shareCard":"কার্ড","shareVideoSub":"পাঠানোর জন্য একটি কপি, মেসেজিং অ্যাপেও চলে","shareCardSub":"একটি ছবি: মোড়ের ফ্রেম আর শিরোনাম","shareSelfOnly":"“{name}” কণ্ঠটি শুধু আপনার নিজের জন্য। ভিডিও পাঠানোর আগে বদলে নেওয়া ভালো।","shareRevoice":"{name} পড়ুক","shareOwnVoice":"নিজের কণ্ঠে","shareAsIs":"যেমন আছে পাঠান","shareLine":"{total}টির মধ্যে {n} নম্বর লাইন","shareSend":"পাঠান","shareTelegram":"Telegram চ্যানেলে","shareWatch":"“দেখুন আর বেছে নিন” পাতা","shareWatchSub":"30 দিনের একটি লিংক। দর্শকদের বাছাই এখানে আসবে।","sentTelegram":"Telegram-এ প্রকাশ হয়েছে: {to}","busyNow":"এখন অন্য কাজ চলছে: {what}। একটু পরে আবার চেষ্টা করুন।","failedWork":"হয়নি","tileStart":"ছোট সিরিজ, যার গল্প আপনি এগিয়ে নেন","tileTrial":"নতুন পাইলট","tileEpisode":"নতুন এপিসোড {n}","tileShooting":"শুট হচ্ছে","tileFork":"আপনার বাছাইয়ের অপেক্ষায়","tileLast":"এপিসোড {n}"},
  "de": {"appTitle":"Feed","forYou":"Für Sie","forYouSub":"Neue Pilotfolgen und Ihre Serien nacheinander","whatToWatch":"Zum Ansehen","more":"Mehr","back":"Zurück","close":"Schließen","noAnswer":"„Feed“ antwortet nicht: {problem}","allowTitle":"„Feed“ braucht Ihre Erlaubnis","allowText":"Damit schreibt „Feed“ Geschichten, vertont sie und sagt Bescheid, wenn eine Folge fertig ist.","allow":"Erlauben","afterAllow":"Erscheint, sobald Sie es erlauben","connect":"Verbinden","percent":"{n} %","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Abspielen","playerPause":"Pause","playerSeek":"Position im Video","playerMute":"Ton aus","playerUnmute":"Ton an","playerMine":"IHRE WAHL","playerArchived":"Das Video wurde gelöscht, um Platz zu sparen. Die Geschichte erinnert sich an diese Folge.","playerBroken":"Das Video ließ sich nicht öffnen","reelUp":"Vorheriges Video","reelDown":"Nächstes Video","like":"Gefällt mir","dislike":"Nicht meins","share":"Teilen","whyNot":"Was passt nicht?","recall":"Sie haben {mark} {title} gewählt","youChose":"Sie haben „{title}“ gewählt","votes":"Über den Link gewählt: ① {a}, ② {b}","episodeN":"Folge {n}","episodeOf":"Folge {n} von {of}","lookFlat":"Look „{name}“","lookDeep":"Look mit Tiefe „{name}“","readBy":"Gelesen von {name}","readNobody":"Ohne Stimme","pickUnlike":"Zufällig gewählt, anders als die daneben","pickNear":"Ähnlich wie das, was Ihnen gefiel","pickBeside":"Nah an Ihrem Geschmack, aber ein neues Genre","pickFar":"Etwas ganz anderes, zur Abwechslung","toSeries":"Serie öffnen","wishLabel":"Wunsch für die nächste Folge","wishFor":"Wunsch für Folge {n}","wishHint":"Ein Wunsch, falls Sie einen haben","wishSend":"Wunsch senden","wishTaken":"Notiert: „{text}“","setTitle":"Auswahl für Sie","setOther":"Andere Geschichten","fiveMore":"Fünf weitere Pilotfolgen","rowShooting":"wird gedreht","rowFirst":"als Nächstes","rowLiked":"gefällt","rowDisliked":"nicht meins","rowDropped":"entfernt","rowOpen":"Pilotfolge {n}","rowPicking":"wird ausgesucht","tapFirst":"Als Nächste drehen","pathTitle":"Ihr Weg","rowChoice":"Ihre Wahl steht bevor","rowAfterChoice":"nach Ihrer Wahl","rowQueued":"in der Warteschlange","rowNight":"bis zum Morgen","rowFailed":"hat nicht geklappt","rowModel":"braucht ein Modell","rowAsk":"kann gedreht werden","rowFinale":"Finale","guessed":"{right} von {total} erraten","nextShooting":"Folge {n} wird gedreht","nextQueued":"Folge {n} ist in der Warteschlange","nextNight":"Folge {n} ist bis zum Morgen da","nextNightText":"Ihr Computer dreht sie in der Nacht.","nextFailed":"Folge {n} hat nicht geklappt","nextBusy":"Zuerst wird „{what}“ fertig.","nextAfterChoice":"Sie beginnt mit Ihrer Wahl in Folge {n}.","nextNeedsModel":"Die Fortsetzung schreibt ein Modell. Es ist noch nicht verbunden.","nextPicked":"Sie haben „{title}“ gewählt. Was daraus wird, zeigt die Folge.","toFork":"Zur Gabelung","shootNext":"Folge {n} drehen","shootNow":"Jetzt drehen","again":"Noch einmal versuchen","paceTick":"Die nächste sofort drehen","choicePast":"Die Geschichte ist schon weitergegangen, die Wahl bleibt, wie sie war.","seasonOver":"Staffel zu Ende","seasonText":"Weiter geht es in derselben Welt mit einem neuen Rätsel.","seasonNext":"Nächste Staffel","stepScript":"Drehbuch wird geschrieben","stepVoice":"Wird vertont","stepPicture":"Bilder werden gezeichnet","stepCheck":"Wird geprüft","makingNext":"„{title}“, Folge {n}","makingVoice":"Folge wird neu vertont","makingLeave":"Sie können gehen, die Folge erscheint von selbst hier.","stop":"Stoppen","stopping":"Wird gestoppt…","following":"Danach","choosing":"Die nächste Geschichte wird ausgesucht","haltedFailed":"Der Dreh hat nicht geklappt","haltedStopped":"Der Dreh ist gestoppt","goOn":"Weiterdrehen","dry":"Die fertigen Geschichten sind aufgebraucht","dryNoModel":"Neue denkt sich ein Modell aus. Es ist noch nicht verbunden.","dryLater":"Bisher ist keine neue eingefallen. Versuchen Sie es etwas später.","pickTitle":"Geschichten für Sie aussuchen?","pickText":"Zuerst kommen fünf kurze Pilotfolgen aus verschiedenen Genres. Sie zeigen, was Ihnen gefällt.","pickStart":"Auswahl starten","unseenTitle":"Weiter oben gibt es Neues","unseenText":"Die nächste Pilotfolge beginnt, wenn Sie diese angesehen haben.","unseenWatch":"Ansehen","overTitle":"Was setzen wir fort?","overText":"Diese Geschichten haben Sie gepackt. Öffnen Sie eine davon, und sie geht weiter.","overNone":"Noch nichts dabei","overNoneText":"Als Nächstes kommen andere Genres und Looks. Oder wir drehen nach Ihrer Idee.","ownIdea":"Eigene Idee","ownIdeaHint":"Ihre Idee: ein Leuchtturm, in dem die Uhren rückwärts gehen","ownShoot":"Nach Ihrer Idee drehen","mine":"Meine Serien","mineEmpty":"Hier erscheinen Serien, in denen Sie gewählt oder eine eigene Idee vorgegeben haben.","mineTrials":"Pilotfolgen","stateFresh":"neue Folge","stateAt":"Folge {n} von {of}","stateNone":"noch keine Folgen","stateShooting":"Folge {n} wird gedreht","stateQueued":"Folge {n} in der Warteschlange","stateNight":"Folge {n} bis zum Morgen","stateFailed":"Folge {n} hat nicht geklappt","stateSeason":"Staffel zu Ende","stateChoice":"wartet auf Ihre Wahl","drop":"Entfernen","dropSeries":"Serie entfernen","dropOne":"„{title}“ entfernen","dropAsk":"„{title}“ entfernen?","dropText":"Die Folgen werden endgültig von der Festplatte gelöscht. Was Ihnen gefällt, merkt sich „Feed“.","whoTitle":"Wer liest","whoLoading":"Ich höre mir die Stimmen an…","whoHear":"Anhören: {name}","whoOther":"Andere Stimme","whoPick":"Auswählen","whoNarrator":"Mit der Stimme des Erzählers","whoAuto":"Automatisch auswählen","whoAgain":"Folge neu vertonen","whoVoiceIt":"Folge vertonen","whoAgainText":"Die neuen Stimmen gelten ab der nächsten Folge. Auch diese lässt sich neu vertonen.","whoPaid":"Zeichen bei ElevenLabs: {n}.","whoUndo":"Rückgängig machen","whoFew":"Auf diesem Computer gibt es nur eine Stimme, deshalb liest sie die Figuren höher und tiefer. Mit einer weiteren Stimme klingen sie unterschiedlicher.","whoOwn":"In dieser Folge ist Ihre eigene Aufnahme zu hören. Die Stimmen unten gelten ab der nächsten.","whoSingle":"Zurzeit liest der Erzähler alle Rollen.","whoRoles":"Den Figuren Stimmen geben","voicingAgain":"Wird neu vertont. Das bisherige Video bleibt solange da.","voiceHere":"auf diesem Computer","cloud":"aus der Cloud","voiceSelfOnly":"nur für Sie selbst","voiceNone":"Noch keine Stimmen auf diesem Computer","voiceNoneLang":"Für die Sprache der Geschichten gibt es noch keine Stimme. Die Folgen haben dann Untertitel, aber keine Stimme.","voiceAdd":"Stimme hinzufügen","voiceGone":"„{name}“ gibt es auf diesem Computer nicht mehr. Wählen Sie eine andere Stimme.","voiceMore":{"one":"{count} weitere Stimme","other":"{count} weitere Stimmen"},"narrator":"Erzähler","narratorSub":"Tippen Sie auf eine Stimme, um sie zu wählen und zu hören.","elevenTitle":"Cloud-Stimmen von ElevenLabs","elevenAbout":"Mit Ihrem eigenen Schlüssel. Eine Folge verbraucht etwa 650 Zeichen Ihres Tarifs.","elevenKey":"Schlüssel hinzufügen","elevenCheck":"Prüfen","elevenChecking":"Wird geprüft…","elevenNoKey":"Es gibt noch keinen Schlüssel. Er wird in den Stimmeinstellungen hinzugefügt.","elevenOn":"Verbunden","elevenLeft":"Zeichen übrig: {left} von {limit}","settings":"Einstellungen von „Feed“","where":"Wo anzeigen","whereMenu":"Platz im Menü","whereMenuSub":"Links, unten oder nur auf dem Startbildschirm","newEpisodes":"Neue Folgen","pace":"Die nächste drehen","paceNow":"Sofort","paceNight":"Bis zum Morgen","paceAsk":"Auf Knopfdruck","paceNowSub":"Der Dreh beginnt gleich nach Ihrer Wahl","paceNightSub":"Ihr Computer dreht in der Nacht","paceAskSub":"Der Dreh beginnt, wenn Sie „Drehen“ drücken","how":"Wie gedreht wird","howUsual":"Normal","howDirector":"Regie","howUsualSub":"Fertige Looks und Szenen, ein paar Minuten pro Folge","howDirectorSub":"Jede Folge bekommt eigene Bilder. Das dauert 10 bis 25 Minuten und braucht ein starkes Modell.","directorPerDay":"Regie-Folgen pro Tag, höchstens","writer":"Wer das Drehbuch schreibt","writerSub":"Ein Modell aus den Einstellungen Ihres Zuhauses","writerSmart":"„Schlau“","writerFast":"„Schnell“","writerNone":"Noch kein Modell verbunden","writerGone":"„{model}“ ist nicht mehr verbunden","writerCloud":"Das Modell ist in der Cloud: Ihre Wahl und Ihre Wünsche gehen dorthin","stories":"Geschichten","language":"Sprache der Geschichten","languageSub":"In ihr wird geschrieben, gelesen und beschriftet","picture":"Bild","pictureAny":"Beliebig","pictureFlat":"Flach","pictureDeep":"Mit Tiefe","pictureAnySub":"Flache Looks und Looks mit Tiefe im Wechsel","pictureFlatSub":"Schneller gedreht","pictureDeepSub":"Die Kamera geht durch die Szene, der Dreh dauert länger","pictureNoDeep":"Looks mit Tiefe kann dieser Computer nicht zeichnen","looks":"Looks","looksSub":"Tippen Sie auf einen Look, den Sie nicht sehen möchten","renew":"Neue Geschichten kommen von selbst","renewSub":"Jetzt sind es {n}, Version {version}. Mit ihnen werden auch die Regeln erneuert, nach denen die Folgen geschrieben werden.","renewOff":"Es bleibt bei den {n} von jetzt, Version {version}. Neue kommen mit einem Update der App.","renewNone":"Fertige Geschichten","roles":"Stimmen der Figuren","rolesEach":"Jede Figur hat ihre eigene Stimme","rolesEachSub":"„Feed“ wählt sie nach Alter und Charakter der Figur","rolesOneSub":"Der Erzähler liest alle Rollen","rolesWho":"Wer die Figuren lesen darf","rolesWhere":"In einer fertigen Folge ändern Sie die Stimmen direkt am Video, unter „Wer liest“.","knowsTitle":"Was „Feed“ über Sie weiß","knowsWhere":"Bleibt bei Ihnen zu Hause, im Ordner von „Feed“.","knowsNothing":"Noch nichts. Ihr Geschmack zeigt sich beim Ansehen.","knowsWishes":"Sie wünschten sich","knowsSaid":"Sie sagten","knowsOf":"„{title}“: {text}","memory":"Gedächtnis des Zuhauses nutzen","memorySub":"Zum Beispiel, dass Sie das Meer lieben","memoryCloud":"Das Modell ist in der Cloud: Ihre Interessen gehen mit der Anfrage dorthin","forget":"Vergessen","forgetOne":"Vergessen: {what}","forgetAll":"Alles vergessen","forgetAllAsk":"Alles über Ihren Geschmack vergessen?","forgetAllText":"Das lässt sich nicht rückgängig machen. „Feed“ lernt Sie dann von vorn kennen.","ready":"Wenn eine Folge fertig ist","announce":"Laut sagen und benachrichtigen","announceSub":"Ist die Seite von „Feed“ offen, erscheint die Folge einfach dort","keep":"Wie viele Folgen aufheben","keepSub":"Belegt gerade {size}. Alte Videos werden gelöscht, die Geschichte bleibt.","spent":"Verbraucht: {credits} ElevenLabs-Credits, {tokens} Modell-Token","shareWhat":"Was gesendet wird","shareVideo":"Video","shareCard":"Karte","shareVideoSub":"Eine Kopie zum Senden, passt auch für Messenger","shareCardSub":"Ein Bild mit der Gabelung und dem Titel","shareSelfOnly":"Die Stimme „{name}“ ist nur für Sie selbst erlaubt. Ersetzen Sie sie am besten, bevor Sie das Video senden.","shareRevoice":"{name} lesen lassen","shareOwnVoice":"Mit eigener Stimme","shareAsIs":"So senden","shareLine":"Satz {n} von {total}","shareSend":"Senden","shareTelegram":"In den Telegram-Kanal","shareWatch":"Seite „Schauen und wählen“","shareWatchSub":"Ein Link für 30 Tage. Was die Zuschauer wählen, kommt hier an.","sentTelegram":"In Telegram veröffentlicht: {to}","busyNow":"Gerade läuft etwas anderes: {what}. Versuchen Sie es etwas später.","failedWork":"Das hat nicht geklappt","tileStart":"Kurze Serien, in denen Sie die Handlung lenken","tileTrial":"Neue Pilotfolge","tileEpisode":"Neue Folge {n}","tileShooting":"Wird gedreht","tileFork":"Wartet auf Ihre Wahl","tileLast":"Folge {n}"},
  "en": {"appTitle":"Feed","forYou":"For you","forYouSub":"New pilots and your series in a row","whatToWatch":"What to watch","more":"More","back":"Back","close":"Close","noAnswer":"Feed is not answering: {problem}","allowTitle":"Feed needs your permission","allowText":"With it Feed writes stories, voices them and tells you when an episode is ready.","allow":"Allow","afterAllow":"Appears once you allow it","connect":"Connect","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Play","playerPause":"Pause","playerSeek":"Position in the video","playerMute":"Turn the sound off","playerUnmute":"Turn the sound on","playerMine":"YOUR CHOICE","playerArchived":"The video was removed to save space. The story remembers this episode.","playerBroken":"The video did not open","reelUp":"Previous video","reelDown":"Next video","like":"Like","dislike":"Not for me","share":"Share","whyNot":"What is wrong with it?","recall":"You chose {mark} {title}","youChose":"You chose “{title}”","votes":"Chosen by the link: ① {a}, ② {b}","episodeN":"Episode {n}","episodeOf":"Episode {n} of {of}","lookFlat":"Look “{name}”","lookDeep":"Look with depth “{name}”","readBy":"Read by {name}","readNobody":"No voice","pickUnlike":"Picked at random, unlike the ones beside it","pickNear":"Close to what you liked","pickBeside":"Near your taste, but in a new genre","pickFar":"About something quite different, for a change","toSeries":"Open the series","wishLabel":"A wish for the next episode","wishFor":"A wish for episode {n}","wishHint":"A wish, if you have one","wishSend":"Send the wish","wishTaken":"Noted: “{text}”","setTitle":"Picking for you","setOther":"Other stories","fiveMore":"Five more pilots","rowShooting":"shooting","rowFirst":"next","rowLiked":"liked","rowDisliked":"not for me","rowDropped":"removed","rowOpen":"Pilot {n}","rowPicking":"picking","tapFirst":"Shoot it next","pathTitle":"Your path","rowChoice":"your choice is ahead","rowAfterChoice":"after your choice","rowQueued":"in the queue","rowNight":"by morning","rowFailed":"did not work out","rowModel":"needs a model","rowAsk":"ready to shoot","rowFinale":"Finale","guessed":"{right} of {total} guessed","nextShooting":"Shooting episode {n}","nextQueued":"Episode {n} is in the queue","nextNight":"Episode {n} will be here by morning","nextNightText":"Your computer will shoot it at night.","nextFailed":"Episode {n} did not work out","nextBusy":"First I will finish “{what}”.","nextAfterChoice":"It begins with your choice in episode {n}.","nextNeedsModel":"A model writes what comes next. It is not connected yet.","nextPicked":"You chose “{title}”. The episode will show what comes of it.","toFork":"To the fork","shootNext":"Shoot episode {n}","shootNow":"Shoot it now","again":"Try again","paceTick":"Shoot the next one right away","choicePast":"The story has already gone on, the choice stays as it was.","seasonOver":"The season is over","seasonText":"Next comes the same world with a new mystery.","seasonNext":"Next season","stepScript":"Writing the script","stepVoice":"Voicing it","stepPicture":"Drawing the frames","stepCheck":"Checking it","makingNext":"“{title}”, episode {n}","makingVoice":"Voicing the episode again","makingLeave":"You can leave, the episode will come here by itself.","stop":"Stop","stopping":"Stopping…","following":"Up next","choosing":"Picking the next story","haltedFailed":"The shooting did not work out","haltedStopped":"The shooting is stopped","goOn":"Go on shooting","dry":"The ready stories have run out","dryNoModel":"A model makes up new ones. It is not connected yet.","dryLater":"No new ones have come up yet. Try a little later.","pickTitle":"Shall I pick stories for you?","pickText":"I will shoot five short pilots of different genres. They will show what you like.","pickStart":"Start picking","unseenTitle":"There is something new above","unseenText":"The next pilot begins once you have watched these.","unseenWatch":"Watch","overTitle":"What shall we go on with?","overText":"These stories have caught you. Open any of them and it goes on.","overNone":"Nothing has caught you yet","overNoneText":"I will take other genres and looks. Or we can shoot your own idea.","ownIdea":"Your own idea","ownIdeaHint":"Your idea: a lighthouse where clocks run backwards","ownShoot":"Shoot your idea","mine":"My series","mineEmpty":"Series where you made a choice or gave your own idea will appear here.","mineTrials":"Pilots","stateFresh":"new episode","stateAt":"episode {n} of {of}","stateNone":"no episodes yet","stateShooting":"shooting episode {n}","stateQueued":"episode {n} in the queue","stateNight":"episode {n} by morning","stateFailed":"episode {n} did not work out","stateSeason":"season over","stateChoice":"waits for your choice","drop":"Remove","dropSeries":"Remove the series","dropOne":"Remove “{title}”","dropAsk":"Remove “{title}”?","dropText":"The episodes are deleted from the disk for good. Feed keeps what it has learned about your taste.","whoTitle":"Who reads","whoLoading":"Listening to the voices…","whoHear":"Listen: {name}","whoOther":"Another voice","whoPick":"Choose","whoNarrator":"In the narrator’s voice","whoAuto":"Choose automatically","whoAgain":"Voice the episode again","whoVoiceIt":"Voice the episode","whoAgainText":"The new voices start with the next episode. This one can be voiced again too.","whoPaid":"ElevenLabs characters: {n}.","whoUndo":"Put it back","whoFew":"There is one voice on this computer, so it reads the characters higher and lower. With one more voice they will differ more.","whoOwn":"This episode has your own recording. The voices below start with the next one.","whoSingle":"The narrator reads all the parts now.","whoRoles":"Give the characters voices","voicingAgain":"Voicing it again. The former video stays meanwhile.","voiceHere":"on this computer","cloud":"from the cloud","voiceSelfOnly":"for yourself only","voiceNone":"There are no voices on this computer yet","voiceNoneLang":"There is no voice for the language of the stories yet. Episodes will have subtitles and no voice.","voiceAdd":"Add a voice","voiceGone":"“{name}” is not on this computer any more. Choose another voice.","voiceMore":{"one":"{count} more voice","other":"{count} more voices"},"narrator":"Narrator","narratorSub":"Press a voice to choose it and hear it.","elevenTitle":"ElevenLabs cloud voices","elevenAbout":"On your own key. One episode spends about 650 characters of your plan.","elevenKey":"Add a key","elevenCheck":"Check","elevenChecking":"Checking…","elevenNoKey":"There is no key yet. It is added in the voice settings.","elevenOn":"Connected","elevenLeft":"Characters left: {left} of {limit}","settings":"Feed settings","where":"Where to show","whereMenu":"Place in the menu","whereMenuSub":"At the side, at the bottom or only on the desk","newEpisodes":"New episodes","pace":"Shoot the next one","paceNow":"Right away","paceNight":"By morning","paceAsk":"When asked","paceNowSub":"The shooting begins right after your choice","paceNightSub":"Your computer shoots at night","paceAskSub":"The shooting begins when you press “Shoot”","how":"How to shoot","howUsual":"Usual","howDirector":"Director","howUsualSub":"Ready looks and scenes, a couple of minutes for an episode","howDirectorSub":"Every episode has a picture of its own. From 10 to 25 minutes, needs a strong model.","directorPerDay":"Director’s episodes a day, at most","writer":"Who writes the script","writerSub":"A model from your home’s settings","writerSmart":"“Smart”","writerFast":"“Fast”","writerNone":"No model is connected yet","writerGone":"“{model}” is not connected any more","writerCloud":"The model is in the cloud: your choices and wishes go there","stories":"Stories","language":"Language of the stories","languageSub":"Stories are written, read and captioned in it","picture":"Picture","pictureAny":"Any","pictureFlat":"Flat","pictureDeep":"With depth","pictureAnySub":"Flat looks and looks with depth in turn","pictureFlatSub":"Shot faster","pictureDeepSub":"The camera walks through the scene, the shooting takes longer","pictureNoDeep":"This computer does not draw looks with depth","looks":"Looks","looksSub":"Press a look you do not want to see","renew":"New stories come by themselves","renewSub":"There are {n} now, version {version}. The rules the episodes are written by are renewed along with them.","renewOff":"The {n} there are now stay, version {version}. New ones will come with an update of the app.","renewNone":"Stories ready to tell","roles":"Characters’ voices","rolesEach":"Everyone has a voice of their own","rolesEachSub":"Feed picks them by a character’s age and temper","rolesOneSub":"The narrator reads all the parts","rolesWho":"Who may read the characters","rolesWhere":"In a finished episode voices are changed right at the video, in “Who reads”.","knowsTitle":"What Feed knows about you","knowsWhere":"Kept at your home, in Feed’s own folder.","knowsNothing":"Nothing yet. It gets to know your taste while you watch.","knowsWishes":"You asked for","knowsSaid":"You said","knowsOf":"“{title}”: {text}","memory":"Use the home’s memory","memorySub":"For example, that you love the sea","memoryCloud":"The model is in the cloud: your interests go there with the request","forget":"Forget","forgetOne":"Forget: {what}","forgetAll":"Forget everything","forgetAllAsk":"Forget everything about your taste?","forgetAllText":"This cannot be undone. Feed will get to know you from scratch.","ready":"When an episode is ready","announce":"Say it aloud and send a notification","announceSub":"While the Feed page is open, the episode simply appears there","keep":"How many episodes to keep","keepSub":"{size} used now. Old videos are removed, the story stays.","spent":"Spent: {credits} ElevenLabs credits, {tokens} model tokens","shareWhat":"What to send","shareVideo":"Video","shareCard":"Card","shareVideoSub":"A copy to send, fits messengers too","shareCardSub":"One picture: the frame with the fork and the title","shareSelfOnly":"The voice “{name}” is allowed for yourself only. Better replace it before you send the video.","shareRevoice":"Let {name} read it","shareOwnVoice":"In my own voice","shareAsIs":"Send it as it is","shareLine":"Line {n} of {total}","shareSend":"Send","shareTelegram":"To a Telegram channel","shareWatch":"“Watch and choose” page","shareWatchSub":"A link for 30 days. What viewers choose comes here.","sentTelegram":"Published to Telegram: {to}","busyNow":"Another work is going on: {what}. Try a little later.","failedWork":"It did not work out","tileStart":"Short series where you lead the story","tileTrial":"New pilot","tileEpisode":"New episode {n}","tileShooting":"Shooting","tileFork":"Waits for your choice","tileLast":"Episode {n}"},
  "es": {"appTitle":"Feed","forYou":"Para ti","forYouSub":"Pilotos nuevos y tus series, uno tras otro","whatToWatch":"Qué ver","more":"Más","back":"Atrás","close":"Cerrar","noAnswer":"El «Feed» no responde: {problem}","allowTitle":"El «Feed» necesita tu permiso","allowText":"Con él, el «Feed» escribe historias, les pone voz y te avisa cuando un episodio está listo.","allow":"Permitir","afterAllow":"Aparecerá cuando lo permitas","connect":"Conectar","percent":"{n} %","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Reproducir","playerPause":"Pausar","playerSeek":"Posición en el video","playerMute":"Quitar el sonido","playerUnmute":"Activar el sonido","playerMine":"TU ELECCIÓN","playerArchived":"El video se borró para no ocupar espacio. La historia recuerda este episodio.","playerBroken":"El video no se abrió","reelUp":"Video anterior","reelDown":"Video siguiente","like":"Me gusta","dislike":"No es lo mío","share":"Compartir","whyNot":"¿Qué no te gustó?","recall":"Elegiste {mark} {title}","youChose":"Elegiste «{title}»","votes":"Por el enlace eligieron: ① {a}, ② {b}","episodeN":"Episodio {n}","episodeOf":"Episodio {n} de {of}","lookFlat":"Estilo «{name}»","lookDeep":"Estilo con profundidad «{name}»","readBy":"Lo lee {name}","readNobody":"Sin voz","pickUnlike":"Al azar, distinto de los de al lado","pickNear":"Parecido a lo que te gustó","pickBeside":"Cerca de tus gustos, pero de otro género","pickFar":"Algo muy distinto, para variar","toSeries":"Abrir la serie","wishLabel":"Un deseo para el siguiente episodio","wishFor":"Un deseo para el episodio {n}","wishHint":"Un deseo, si tienes alguno","wishSend":"Enviar el deseo","wishTaken":"Anotado: «{text}»","setTitle":"Elijo para ti","setOther":"Otras historias","fiveMore":"Cinco pilotos más","rowShooting":"rodando","rowFirst":"siguiente","rowLiked":"te gustó","rowDisliked":"no es lo mío","rowDropped":"quitado","rowOpen":"Piloto {n}","rowPicking":"eligiendo","tapFirst":"Rodar este primero","pathTitle":"Tu camino","rowChoice":"tu elección está por venir","rowAfterChoice":"después de tu elección","rowQueued":"en la cola","rowNight":"para la mañana","rowFailed":"no salió","rowModel":"necesita un modelo","rowAsk":"listo para rodar","rowFinale":"Final","guessed":"Acertaste {right} de {total}","nextShooting":"Rodando el episodio {n}","nextQueued":"El episodio {n} está en la cola","nextNight":"El episodio {n} estará por la mañana","nextNightText":"Tu computadora lo rodará de noche.","nextFailed":"El episodio {n} no salió","nextBusy":"Primero termino «{what}».","nextAfterChoice":"Empieza con tu elección en el episodio {n}.","nextNeedsModel":"La continuación la escribe un modelo. Aún no está conectado.","nextPicked":"Elegiste «{title}». El episodio mostrará qué sale de ahí.","toFork":"Ir a la encrucijada","shootNext":"Rodar el episodio {n}","shootNow":"Rodar ahora","again":"Probar otra vez","paceTick":"Rodar el siguiente enseguida","choicePast":"La historia ya siguió adelante, la elección queda como estaba.","seasonOver":"Fin de la temporada","seasonText":"Sigue el mismo mundo con un misterio nuevo.","seasonNext":"Siguiente temporada","stepScript":"Escribiendo el guion","stepVoice":"Poniendo la voz","stepPicture":"Dibujando los fotogramas","stepCheck":"Comprobando","makingNext":"«{title}», episodio {n}","makingVoice":"Poniendo la voz de nuevo","makingLeave":"Puedes salir, el episodio llegará aquí solo.","stop":"Detener","stopping":"Deteniendo…","following":"Después","choosing":"Eligiendo la siguiente historia","haltedFailed":"El rodaje no salió","haltedStopped":"El rodaje está detenido","goOn":"Seguir rodando","dry":"Se acabaron las historias listas","dryNoModel":"Las nuevas las inventa un modelo. Aún no está conectado.","dryLater":"Todavía no se me ocurrió ninguna nueva. Prueba un poco más tarde.","pickTitle":"¿Elijo historias para ti?","pickText":"Rodaré cinco pilotos cortos de distintos géneros. Con ellos se verá qué te gusta.","pickStart":"Empezar","unseenTitle":"Más arriba hay algo nuevo","unseenText":"El siguiente piloto empezará cuando veas estos.","unseenWatch":"Ver","overTitle":"¿Con cuál seguimos?","overText":"Estas historias te engancharon. Abre cualquiera y seguirá adelante.","overNone":"Nada te enganchó todavía","overNoneText":"Probaré otros géneros y estilos. O rodamos tu propia idea.","ownIdea":"Tu propia idea","ownIdeaHint":"Tu idea: un faro donde los relojes van hacia atrás","ownShoot":"Rodar tu idea","mine":"Mis series","mineEmpty":"Aquí aparecerán las series en las que elegiste algo o diste tu propia idea.","mineTrials":"Pilotos","stateFresh":"episodio nuevo","stateAt":"episodio {n} de {of}","stateNone":"aún sin episodios","stateShooting":"rodando el episodio {n}","stateQueued":"episodio {n} en la cola","stateNight":"episodio {n} para la mañana","stateFailed":"el episodio {n} no salió","stateSeason":"fin de la temporada","stateChoice":"espera tu elección","drop":"Quitar","dropSeries":"Quitar la serie","dropOne":"Quitar «{title}»","dropAsk":"¿Quitar «{title}»?","dropText":"Los episodios se borran del disco para siempre. Lo que te gusta, el «Feed» lo recordará.","whoTitle":"Quién lee","whoLoading":"Escuchando las voces…","whoHear":"Escuchar: {name}","whoOther":"Otra voz","whoPick":"Elegir","whoNarrator":"Con la voz del narrador","whoAuto":"Elegir automáticamente","whoAgain":"Volver a poner voz","whoVoiceIt":"Poner voz al episodio","whoAgainText":"Las voces nuevas sonarán desde el siguiente episodio. A este también se le puede volver a poner voz.","whoPaid":"Caracteres de ElevenLabs: {n}.","whoUndo":"Dejarlo como estaba","whoFew":"En esta computadora hay una sola voz, así que lee a los personajes más aguda o más grave. Con otra voz más se distinguirán mejor.","whoOwn":"En este episodio suena tu grabación. Las voces de abajo sonarán desde el siguiente.","whoSingle":"Ahora el narrador lee todos los papeles.","whoRoles":"Dar voz a los personajes","voicingAgain":"Poniendo la voz de nuevo. El video anterior sigue aquí mientras tanto.","voiceHere":"en esta computadora","cloud":"de la nube","voiceSelfOnly":"solo para ti","voiceNone":"Aún no hay voces en esta computadora","voiceNoneLang":"Aún no hay una voz para el idioma de las historias. Los episodios tendrán subtítulos, sin voz.","voiceAdd":"Añadir una voz","voiceGone":"«{name}» ya no está en esta computadora. Elige otra voz.","voiceMore":{"one":"{count} voz más","other":"{count} voces más"},"narrator":"Narrador","narratorSub":"Toca una voz para elegirla y escucharla.","elevenTitle":"Voces en la nube de ElevenLabs","elevenAbout":"Con tu propia clave. Un episodio gasta unos 650 caracteres de tu plan.","elevenKey":"Añadir una clave","elevenCheck":"Comprobar","elevenChecking":"Comprobando…","elevenNoKey":"Aún no hay clave. Se añade en los ajustes de voz.","elevenOn":"Conectadas","elevenLeft":"Caracteres restantes: {left} de {limit}","settings":"Ajustes del «Feed»","where":"Dónde mostrarlo","whereMenu":"Lugar en el menú","whereMenuSub":"A la izquierda, abajo o solo en Inicio","newEpisodes":"Episodios nuevos","pace":"Rodar el siguiente","paceNow":"Enseguida","paceNight":"Para la mañana","paceAsk":"Con un botón","paceNowSub":"El rodaje empieza justo después de tu elección","paceNightSub":"Tu computadora rueda de noche","paceAskSub":"El rodaje empieza cuando pulsas «Rodar»","how":"Cómo rodar","howUsual":"Normal","howDirector":"Director","howUsualSub":"Estilos y escenas ya hechos, un par de minutos por episodio","howDirectorSub":"Cada episodio tiene su propia imagen. De 10 a 25 minutos, necesita un modelo potente.","directorPerDay":"Episodios del director al día, como máximo","writer":"Quién escribe el guion","writerSub":"Un modelo de los ajustes de tu casa","writerSmart":"«Inteligente»","writerFast":"«Rápido»","writerNone":"Aún no hay un modelo conectado","writerGone":"«{model}» ya no está conectado","writerCloud":"El modelo está en la nube: tu elección y tus deseos van allí","stories":"Historias","language":"Idioma de las historias","languageSub":"En él se escriben, se leen y se rotulan","picture":"Imagen","pictureAny":"Cualquiera","pictureFlat":"Plana","pictureDeep":"Con profundidad","pictureAnySub":"Estilos planos y con profundidad, alternados","pictureFlatSub":"Se rueda más rápido","pictureDeepSub":"La cámara recorre la escena, el rodaje tarda más","pictureNoDeep":"Esta computadora no dibuja estilos con profundidad","looks":"Estilos","looksSub":"Toca un estilo que no quieras ver","renew":"Las historias nuevas llegan solas","renewSub":"Ahora hay {n}, versión {version}. Con ellas se renuevan también las reglas con las que se escriben los episodios.","renewOff":"Se quedan las {n} que hay, versión {version}. Las nuevas llegarán con una actualización de la app.","renewNone":"Historias listas","roles":"Voces de los personajes","rolesEach":"Cada uno tiene su propia voz","rolesEachSub":"El «Feed» las elige por la edad y el carácter del personaje","rolesOneSub":"El narrador lee todos los papeles","rolesWho":"Quién puede leer a los personajes","rolesWhere":"En un episodio terminado, las voces se cambian junto al video, en «Quién lee».","knowsTitle":"Qué sabe el «Feed» de ti","knowsWhere":"Se guarda en tu casa, en la carpeta del «Feed».","knowsNothing":"Nada todavía. Tus gustos se van viendo mientras miras.","knowsWishes":"Pediste","knowsSaid":"Dijiste","knowsOf":"«{title}»: {text}","memory":"Usar la memoria de la casa","memorySub":"Por ejemplo, que te encanta el mar","memoryCloud":"El modelo está en la nube: tus intereses irán allí con la petición","forget":"Olvidar","forgetOne":"Olvidar: {what}","forgetAll":"Olvidar todo","forgetAllAsk":"¿Olvidar todo sobre tus gustos?","forgetAllText":"No se puede deshacer. El «Feed» empezará a conocerte desde cero.","ready":"Cuando un episodio esté listo","announce":"Decirlo en voz alta y enviar un aviso","announceSub":"Con la página del «Feed» abierta, el episodio simplemente aparece en ella","keep":"Cuántos episodios guardar","keepSub":"Ahora ocupan {size}. Los videos viejos se borran, la historia queda.","spent":"Gastado: {credits} créditos de ElevenLabs, {tokens} tokens del modelo","shareWhat":"Qué enviar","shareVideo":"Video","shareCard":"Tarjeta","shareVideoSub":"Una copia para enviar, sirve también para mensajería","shareCardSub":"Una imagen con la encrucijada y el título","shareSelfOnly":"La voz «{name}» solo está permitida para ti. Es mejor cambiarla antes de enviar el video.","shareRevoice":"Que lo lea {name}","shareOwnVoice":"Con tu propia voz","shareAsIs":"Enviar tal cual","shareLine":"Línea {n} de {total}","shareSend":"Enviar","shareTelegram":"Al canal de Telegram","shareWatch":"Página «Mira y elige»","shareWatchSub":"Un enlace por 30 días. Lo que elijan los espectadores llegará aquí.","sentTelegram":"Publicado en Telegram: {to}","busyNow":"Ahora hay otro trabajo en marcha: {what}. Prueba un poco más tarde.","failedWork":"No salió","tileStart":"Series cortas en las que tú llevas la historia","tileTrial":"Piloto nuevo","tileEpisode":"Episodio {n}, nuevo","tileShooting":"Rodando","tileFork":"Espera tu elección","tileLast":"Episodio {n}"},
  "fr": {"appTitle":"Fil","forYou":"Pour vous","forYouSub":"Les nouveaux pilotes et vos séries à la suite","whatToWatch":"À regarder","more":"Plus","back":"Retour","close":"Fermer","noAnswer":"Le « Fil » ne répond pas : {problem}","allowTitle":"Le « Fil » a besoin de votre autorisation","allowText":"Avec elle, le « Fil » écrit des histoires, leur donne une voix et vous prévient quand un épisode est prêt.","allow":"Autoriser","afterAllow":"Apparaîtra après votre autorisation","connect":"Connecter","percent":"{n} %","sizeMb":"{n} Mo","sizeGb":"{n} Go","playerPlay":"Lire","playerPause":"Mettre en pause","playerSeek":"Position dans la vidéo","playerMute":"Couper le son","playerUnmute":"Remettre le son","playerMine":"VOTRE CHOIX","playerArchived":"La vidéo a été supprimée pour libérer de la place. L’histoire se souvient de cet épisode.","playerBroken":"La vidéo ne s’est pas ouverte","reelUp":"Vidéo précédente","reelDown":"Vidéo suivante","like":"J’aime","dislike":"Pas pour moi","share":"Partager","whyNot":"Qu’est-ce qui ne va pas ?","recall":"Vous avez choisi {mark} {title}","youChose":"Vous avez choisi « {title} »","votes":"Choix faits par le lien : ① {a}, ② {b}","episodeN":"Épisode {n}","episodeOf":"Épisode {n} sur {of}","lookFlat":"Style « {name} »","lookDeep":"Style en relief « {name} »","readBy":"Lu par {name}","readNobody":"Sans voix","pickUnlike":"Pris au hasard, différent de ses voisins","pickNear":"Proche de ce qui vous a plu","pickBeside":"Près de vos goûts, mais dans un autre genre","pickFar":"Tout autre chose, pour changer","toSeries":"Ouvrir la série","wishLabel":"Un souhait pour l’épisode suivant","wishFor":"Un souhait pour l’épisode {n}","wishHint":"Un souhait, si vous en avez un","wishSend":"Envoyer le souhait","wishTaken":"C’est noté : « {text} »","setTitle":"Je choisis pour vous","setOther":"Autres histoires","fiveMore":"Cinq pilotes de plus","rowShooting":"tournage en cours","rowFirst":"le prochain","rowLiked":"aimé","rowDisliked":"pas pour moi","rowDropped":"retiré","rowOpen":"Pilote {n}","rowPicking":"je choisis","tapFirst":"Tourner celui-ci en premier","pathTitle":"Votre chemin","rowChoice":"votre choix est à venir","rowAfterChoice":"après votre choix","rowQueued":"dans la file","rowNight":"pour le matin","rowFailed":"n’a pas abouti","rowModel":"il faut un modèle","rowAsk":"prêt à tourner","rowFinale":"Final","guessed":"{right} sur {total} devinés","nextShooting":"Tournage de l’épisode {n}","nextQueued":"L’épisode {n} est dans la file","nextNight":"L’épisode {n} sera là demain matin","nextNightText":"Votre ordinateur le tournera cette nuit.","nextFailed":"L’épisode {n} n’a pas abouti","nextBusy":"Je termine d’abord « {what} ».","nextAfterChoice":"Il commence par votre choix dans l’épisode {n}.","nextNeedsModel":"La suite est écrite par un modèle. Il n’est pas encore connecté.","nextPicked":"Vous avez choisi « {title} ». L’épisode montrera ce qui en sort.","toFork":"À l’embranchement","shootNext":"Tourner l’épisode {n}","shootNow":"Tourner maintenant","again":"Réessayer","paceTick":"Tourner le suivant aussitôt","choicePast":"L’histoire a déjà continué, le choix reste le même.","seasonOver":"Fin de la saison","seasonText":"Ensuite, le même monde et un nouveau mystère.","seasonNext":"Saison suivante","stepScript":"Écriture du scénario","stepVoice":"Enregistrement des voix","stepPicture":"Dessin des images","stepCheck":"Vérification","makingNext":"« {title} », épisode {n}","makingVoice":"Nouvelles voix pour l’épisode","makingLeave":"Vous pouvez partir, l’épisode arrivera ici tout seul.","stop":"Arrêter","stopping":"Arrêt en cours…","following":"Ensuite","choosing":"Je choisis l’histoire suivante","haltedFailed":"Le tournage n’a pas abouti","haltedStopped":"Le tournage est arrêté","goOn":"Reprendre le tournage","dry":"Il n’y a plus d’histoires prêtes","dryNoModel":"Les nouvelles sont imaginées par un modèle. Il n’est pas encore connecté.","dryLater":"Rien de nouveau n’est venu pour l’instant. Réessayez un peu plus tard.","pickTitle":"Je vous choisis des histoires ?","pickText":"Je tournerai cinq pilotes courts de genres différents. Ils montreront ce qui vous plaît.","pickStart":"Commencer","unseenTitle":"Il y a du nouveau plus haut","unseenText":"Le prochain pilote commencera quand vous aurez regardé ceux-ci.","unseenWatch":"Regarder","overTitle":"On continue laquelle ?","overText":"Ces histoires vous ont accroché. Ouvrez-en une, et elle continue.","overNone":"Rien ne vous a encore accroché","overNoneText":"Je prendrai d’autres genres et d’autres styles. Ou tournons votre propre idée.","ownIdea":"Votre idée","ownIdeaHint":"Votre idée : un phare où les horloges vont à l’envers","ownShoot":"Tourner votre idée","mine":"Mes séries","mineEmpty":"Ici apparaîtront les séries où vous avez fait un choix ou donné votre idée.","mineTrials":"Pilotes","stateFresh":"nouvel épisode","stateAt":"épisode {n} sur {of}","stateNone":"pas encore d’épisodes","stateShooting":"tournage de l’épisode {n}","stateQueued":"épisode {n} dans la file","stateNight":"épisode {n} pour le matin","stateFailed":"l’épisode {n} n’a pas abouti","stateSeason":"fin de la saison","stateChoice":"attend votre choix","drop":"Retirer","dropSeries":"Retirer la série","dropOne":"Retirer « {title} »","dropAsk":"Retirer « {title} » ?","dropText":"Les épisodes seront supprimés du disque pour de bon. Le « Fil » gardera en mémoire ce qui vous plaît.","whoTitle":"Qui lit","whoLoading":"J’écoute les voix…","whoHear":"Écouter : {name}","whoOther":"Autre voix","whoPick":"Choisir","whoNarrator":"Avec la voix du narrateur","whoAuto":"Choisir automatiquement","whoAgain":"Redoubler l’épisode","whoVoiceIt":"Donner une voix à l’épisode","whoAgainText":"Les nouvelles voix commencent à l’épisode suivant. Celui-ci peut aussi être redoublé.","whoPaid":"Caractères ElevenLabs : {n}.","whoUndo":"Remettre comme avant","whoFew":"Cet ordinateur n’a qu’une voix, elle lit donc les personnages plus haut ou plus bas. Avec une voix de plus, ils seront plus différents.","whoOwn":"Cet épisode contient votre enregistrement. Les voix ci-dessous commencent à l’épisode suivant.","whoSingle":"Pour l’instant, le narrateur lit tous les rôles.","whoRoles":"Donner une voix aux personnages","voicingAgain":"Nouvelles voix en cours. L’ancienne vidéo reste là en attendant.","voiceHere":"sur cet ordinateur","cloud":"du cloud","voiceSelfOnly":"pour vous seulement","voiceNone":"Aucune voix sur cet ordinateur pour l’instant","voiceNoneLang":"Il n’y a pas encore de voix pour la langue des histoires. Les épisodes auront des sous-titres, sans voix.","voiceAdd":"Ajouter une voix","voiceGone":"« {name} » n’est plus sur cet ordinateur. Choisissez une autre voix.","voiceMore":{"one":"{count} autre voix","other":"{count} autres voix"},"narrator":"Narrateur","narratorSub":"Touchez une voix pour la choisir et l’entendre.","elevenTitle":"Voix cloud d’ElevenLabs","elevenAbout":"Avec votre propre clé. Un épisode consomme environ 650 caractères de votre forfait.","elevenKey":"Ajouter une clé","elevenCheck":"Vérifier","elevenChecking":"Vérification…","elevenNoKey":"Il n’y a pas encore de clé. Elle s’ajoute dans les paramètres de la voix.","elevenOn":"Connectées","elevenLeft":"Caractères restants : {left} sur {limit}","settings":"Réglages du « Fil »","where":"Où l’afficher","whereMenu":"Place dans le menu","whereMenuSub":"À gauche, en bas ou seulement sur le Desk","newEpisodes":"Nouveaux épisodes","pace":"Tourner le suivant","paceNow":"Aussitôt","paceNight":"Pour le matin","paceAsk":"Sur demande","paceNowSub":"Le tournage commence juste après votre choix","paceNightSub":"Votre ordinateur tourne la nuit","paceAskSub":"Le tournage commence quand vous appuyez sur « Tourner »","how":"Comment tourner","howUsual":"Normal","howDirector":"Réalisateur","howUsualSub":"Styles et scènes tout prêts, quelques minutes par épisode","howDirectorSub":"Chaque épisode a ses propres images. De 10 à 25 minutes, il faut un modèle puissant.","directorPerDay":"Épisodes du réalisateur par jour, au maximum","writer":"Qui écrit le scénario","writerSub":"Un modèle des paramètres de votre maison","writerSmart":"« Intelligent »","writerFast":"« Rapide »","writerNone":"Aucun modèle n’est encore connecté","writerGone":"« {model} » n’est plus connecté","writerCloud":"Le modèle est dans le cloud : votre choix et vos souhaits y sont envoyés","stories":"Histoires","language":"Langue des histoires","languageSub":"Le texte, la voix et les inscriptions sont dans cette langue","picture":"Image","pictureAny":"Peu importe","pictureFlat":"Plate","pictureDeep":"En relief","pictureAnySub":"Styles plats et styles en relief en alternance","pictureFlatSub":"Tournage plus rapide","pictureDeepSub":"La caméra avance dans la scène, le tournage est plus long","pictureNoDeep":"Cet ordinateur ne dessine pas les styles en relief","looks":"Styles","looksSub":"Touchez un style que vous ne voulez pas voir","renew":"Les nouvelles histoires arrivent toutes seules","renewSub":"Il y en a {n} pour l’instant, version {version}. Les règles d’écriture des épisodes se mettent à jour avec elles.","renewOff":"Les {n} actuelles restent, version {version}. De nouvelles viendront avec une mise à jour de l’application.","renewNone":"Histoires prêtes","roles":"Voix des personnages","rolesEach":"À chacun sa voix","rolesEachSub":"Le « Fil » les choisit selon l’âge et le caractère du personnage","rolesOneSub":"Le narrateur lit tous les rôles","rolesWho":"Qui peut lire les personnages","rolesWhere":"Dans un épisode terminé, les voix se changent à côté de la vidéo, dans « Qui lit ».","knowsTitle":"Ce que le « Fil » sait de vous","knowsWhere":"Gardé chez vous, dans le dossier du « Fil ».","knowsNothing":"Rien pour l’instant. Vos goûts se dessinent au fil des vidéos.","knowsWishes":"Vous avez demandé","knowsSaid":"Vous avez dit","knowsOf":"« {title} » : {text}","memory":"Tenir compte de la mémoire de la maison","memorySub":"Par exemple, que vous aimez la mer","memoryCloud":"Le modèle est dans le cloud : vos centres d’intérêt y partiront avec la demande","forget":"Oublier","forgetOne":"Oublier : {what}","forgetAll":"Tout oublier","forgetAllAsk":"Oublier tout ce qui concerne vos goûts ?","forgetAllText":"C’est sans retour. Le « Fil » apprendra à vous connaître depuis le début.","ready":"Quand un épisode est prêt","announce":"Le dire à voix haute et envoyer une notification","announceSub":"Tant que la page du « Fil » est ouverte, l’épisode y apparaît simplement","keep":"Combien d’épisodes garder","keepSub":"Ils occupent {size}. Les anciennes vidéos sont supprimées, l’histoire reste.","spent":"Dépensé : {credits} crédits ElevenLabs, {tokens} jetons du modèle","shareWhat":"Quoi envoyer","shareVideo":"Vidéo","shareCard":"Carte","shareVideoSub":"Une copie à envoyer, convient aussi aux messageries","shareCardSub":"Une image avec l’embranchement et le titre","shareSelfOnly":"La voix « {name} » n’est permise que pour vous. Mieux vaut la remplacer avant d’envoyer la vidéo.","shareRevoice":"Faire lire {name}","shareOwnVoice":"Avec votre propre voix","shareAsIs":"Envoyer tel quel","shareLine":"Réplique {n} sur {total}","shareSend":"Envoyer","shareTelegram":"Vers la chaîne Telegram","shareWatch":"Page « Regarde et choisis »","shareWatchSub":"Un lien pour 30 jours. Les choix des spectateurs arriveront ici.","sentTelegram":"Publié sur Telegram : {to}","busyNow":"Un autre travail est en cours : {what}. Réessayez un peu plus tard.","failedWork":"Cela n’a pas abouti","tileStart":"De courtes séries dont vous menez l’histoire","tileTrial":"Nouveau pilote","tileEpisode":"Nouvel épisode {n}","tileShooting":"En tournage","tileFork":"Attend votre choix","tileLast":"Épisode {n}"},
  "hi": {"appTitle":"फ़ीड","forYou":"आपके लिए","forYouSub":"नए पायलट और आपकी सीरीज़ एक के बाद एक","whatToWatch":"क्या देखें","more":"और","back":"वापस","close":"बंद करें","noAnswer":"“फ़ीड” जवाब नहीं दे रहा: {problem}","allowTitle":"“फ़ीड” को आपकी इजाज़त चाहिए","allowText":"इजाज़त मिलने पर “फ़ीड” कहानियाँ लिखता है, उन्हें आवाज़ देता है और एपिसोड तैयार होने पर बताता है।","allow":"इजाज़त दें","afterAllow":"इजाज़त देने के बाद दिखेगा","connect":"जोड़ें","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"चलाएँ","playerPause":"रोकें","playerSeek":"वीडियो में जगह","playerMute":"म्यूट करें","playerUnmute":"अनम्यूट करें","playerMine":"आपका चुनाव","playerArchived":"जगह बचाने के लिए वीडियो हटा दिया गया। कहानी को यह एपिसोड याद है।","playerBroken":"वीडियो नहीं खुला","reelUp":"पिछला वीडियो","reelDown":"अगला वीडियो","like":"पसंद आया","dislike":"मेरे लिए नहीं","share":"शेयर करें","whyNot":"क्या ठीक नहीं लगा?","recall":"आपने चुना {mark} {title}","youChose":"आपने “{title}” चुना","votes":"लिंक से चुना गया: ① {a}, ② {b}","episodeN":"एपिसोड {n}","episodeOf":"एपिसोड {n}, कुल {of}","lookFlat":"लुक “{name}”","lookDeep":"गहराई वाला लुक “{name}”","readBy":"{name} की आवाज़ में","readNobody":"बिना आवाज़","pickUnlike":"यूँ ही चुना गया, आसपास वालों से अलग","pickNear":"आपकी पसंद से मिलता-जुलता","pickBeside":"आपकी पसंद के क़रीब, पर नई शैली में","pickFar":"बिल्कुल अलग चीज़, बदलाव के लिए","toSeries":"सीरीज़ खोलें","wishLabel":"अगले एपिसोड के लिए इच्छा","wishFor":"एपिसोड {n} के लिए इच्छा","wishHint":"कोई इच्छा हो तो लिखें","wishSend":"इच्छा भेजें","wishTaken":"ध्यान रखा जाएगा: “{text}”","setTitle":"आपके लिए चुन रहे हैं","setOther":"दूसरी कहानियाँ","fiveMore":"पाँच और पायलट","rowShooting":"शूट हो रहा है","rowFirst":"अगला","rowLiked":"पसंद आया","rowDisliked":"मेरे लिए नहीं","rowDropped":"हटाया गया","rowOpen":"पायलट {n}","rowPicking":"चुना जा रहा है","tapFirst":"इसे पहले शूट करें","pathTitle":"आपकी राह","rowChoice":"आपका चुनाव आगे है","rowAfterChoice":"आपके चुनाव के बाद","rowQueued":"कतार में","rowNight":"सुबह तक","rowFailed":"नहीं बन पाया","rowModel":"मॉडल चाहिए","rowAsk":"शूट के लिए तैयार","rowFinale":"फ़िनाले","guessed":"{total} में से {right} सही","nextShooting":"एपिसोड {n} शूट हो रहा है","nextQueued":"एपिसोड {n} कतार में है","nextNight":"एपिसोड {n} सुबह तक आ जाएगा","nextNightText":"आपका कंप्यूटर इसे रात में शूट करेगा।","nextFailed":"एपिसोड {n} नहीं बन पाया","nextBusy":"पहले “{what}” पूरा होगा।","nextAfterChoice":"यह एपिसोड {n} में आपके चुनाव से शुरू होगा।","nextNeedsModel":"आगे की कहानी मॉडल लिखता है। वह अभी जुड़ा नहीं है।","nextPicked":"आपने “{title}” चुना। इसका नतीजा एपिसोड दिखाएगा।","toFork":"दोराहे पर जाएँ","shootNext":"एपिसोड {n} शूट करें","shootNow":"अभी शूट करें","again":"फिर से कोशिश करें","paceTick":"अगला तुरंत शूट करें","choicePast":"कहानी आगे बढ़ चुकी है, चुनाव वही रहेगा।","seasonOver":"सीज़न ख़त्म","seasonText":"आगे वही दुनिया और एक नया रहस्य है।","seasonNext":"अगला सीज़न","stepScript":"स्क्रिप्ट लिखी जा रही है","stepVoice":"आवाज़ दी जा रही है","stepPicture":"फ़्रेम बन रहे हैं","stepCheck":"जाँच हो रही है","makingNext":"“{title}”, एपिसोड {n}","makingVoice":"एपिसोड को दोबारा आवाज़ दी जा रही है","makingLeave":"आप जा सकते हैं, एपिसोड यहाँ अपने आप आ जाएगा।","stop":"रोकें","stopping":"रोका जा रहा है…","following":"इसके बाद","choosing":"अगली कहानी चुनी जा रही है","haltedFailed":"शूट नहीं हो पाया","haltedStopped":"शूटिंग रोक दी गई है","goOn":"शूटिंग जारी रखें","dry":"तैयार कहानियाँ ख़त्म हो गईं","dryNoModel":"नई कहानियाँ मॉडल सोचता है। वह अभी जुड़ा नहीं है।","dryLater":"अभी कोई नई कहानी नहीं सूझी। थोड़ी देर बाद कोशिश करें।","pickTitle":"आपके लिए कहानियाँ चुनें?","pickText":"अलग-अलग शैलियों के पाँच छोटे पायलट शूट होंगे। उनसे पता चलेगा कि आपको क्या पसंद है।","pickStart":"शुरू करें","unseenTitle":"ऊपर कुछ बिना देखा है","unseenText":"इन्हें देखने के बाद अगला पायलट शुरू होगा।","unseenWatch":"देखें","overTitle":"किसे आगे बढ़ाएँ?","overText":"ये कहानियाँ आपको भा गईं। कोई भी खोलें, और वह आगे बढ़ेगी।","overNone":"अभी कुछ जमा नहीं","overNoneText":"अब दूसरी शैलियाँ और लुक आएँगे। या आपके आइडिया पर शूट करें।","ownIdea":"अपना आइडिया","ownIdeaHint":"आपका आइडिया: एक लाइटहाउस जहाँ घड़ियाँ उलटी चलती हैं","ownShoot":"अपने आइडिया पर शूट करें","mine":"मेरी सीरीज़","mineEmpty":"यहाँ वे सीरीज़ दिखेंगी जिनमें आपने कोई चुनाव किया या अपना आइडिया दिया।","mineTrials":"पायलट","stateFresh":"नया एपिसोड","stateAt":"एपिसोड {n}, कुल {of}","stateNone":"अभी कोई एपिसोड नहीं","stateShooting":"एपिसोड {n} शूट हो रहा है","stateQueued":"एपिसोड {n} कतार में","stateNight":"एपिसोड {n} सुबह तक","stateFailed":"एपिसोड {n} नहीं बन पाया","stateSeason":"सीज़न ख़त्म","stateChoice":"आपके चुनाव का इंतज़ार","drop":"हटाएँ","dropSeries":"सीरीज़ हटाएँ","dropOne":"“{title}” हटाएँ","dropAsk":"“{title}” हटाएँ?","dropText":"एपिसोड डिस्क से हमेशा के लिए हट जाएँगे। आपको क्या पसंद है, यह “फ़ीड” याद रखेगा।","whoTitle":"कौन पढ़ता है","whoLoading":"आवाज़ें सुनी जा रही हैं…","whoHear":"सुनें: {name}","whoOther":"दूसरी आवाज़","whoPick":"चुनें","whoNarrator":"सूत्रधार की आवाज़ में","whoAuto":"अपने आप चुनें","whoAgain":"एपिसोड दोबारा डब करें","whoVoiceIt":"एपिसोड को आवाज़ दें","whoAgainText":"नई आवाज़ें अगले एपिसोड से शुरू होंगी। इसे भी दोबारा आवाज़ दी जा सकती है।","whoPaid":"ElevenLabs के अक्षर: {n}।","whoUndo":"पहले जैसा करें","whoFew":"इस कंप्यूटर पर एक ही आवाज़ है, इसलिए वह किरदारों को पतली और भारी आवाज़ में पढ़ती है। एक और आवाज़ होने पर वे ज़्यादा अलग लगेंगे।","whoOwn":"इस एपिसोड में आपकी रिकॉर्डिंग है। नीचे की आवाज़ें अगले एपिसोड से सुनाई देंगी।","whoSingle":"अभी सारे किरदार सूत्रधार पढ़ता है।","whoRoles":"किरदारों को आवाज़ दें","voicingAgain":"दोबारा आवाज़ दी जा रही है। तब तक पुराना वीडियो यहीं है।","voiceHere":"इस कंप्यूटर पर","cloud":"क्लाउड से","voiceSelfOnly":"सिर्फ़ अपने लिए","voiceNone":"इस कंप्यूटर पर अभी कोई आवाज़ नहीं","voiceNoneLang":"कहानियों की भाषा के लिए अभी कोई आवाज़ नहीं है। एपिसोड में सबटाइटल होंगे, आवाज़ नहीं।","voiceAdd":"आवाज़ जोड़ें","voiceGone":"“{name}” अब इस कंप्यूटर पर नहीं है। कोई दूसरी आवाज़ चुनें।","voiceMore":{"one":"{count} और आवाज़","other":"{count} और आवाज़ें"},"narrator":"सूत्रधार","narratorSub":"किसी आवाज़ को चुनने और सुनने के लिए उस पर टैप करें।","elevenTitle":"ElevenLabs की क्लाउड आवाज़ें","elevenAbout":"आपकी अपनी key से। एक एपिसोड में आपके प्लान के लगभग 650 अक्षर लगते हैं।","elevenKey":"key जोड़ें","elevenCheck":"जाँचें","elevenChecking":"जाँच हो रही है…","elevenNoKey":"अभी key नहीं है। इसे आवाज़ की सेटिंग्स में जोड़ा जाता है।","elevenOn":"जुड़ा है","elevenLeft":"बचे अक्षर: {limit} में से {left}","settings":"“फ़ीड” की सेटिंग्स","where":"कहाँ दिखाएँ","whereMenu":"मेनू में जगह","whereMenuSub":"बाईं ओर, नीचे या सिर्फ़ होम स्क्रीन पर","newEpisodes":"नए एपिसोड","pace":"अगला शूट करें","paceNow":"तुरंत","paceNight":"सुबह तक","paceAsk":"बटन दबाने पर","paceNowSub":"आपके चुनाव के तुरंत बाद शूटिंग शुरू होती है","paceNightSub":"आपका कंप्यूटर रात में शूट करता है","paceAskSub":"जब आप “शूट करें” दबाते हैं, तब शूटिंग शुरू होती है","how":"कैसे शूट करें","howUsual":"सामान्य","howDirector":"डायरेक्टर","howUsualSub":"तैयार लुक और सीन, एक एपिसोड कुछ ही मिनट में","howDirectorSub":"हर एपिसोड की अपनी तस्वीर होती है। 10 से 25 मिनट लगते हैं, दमदार मॉडल चाहिए।","directorPerDay":"रोज़ डायरेक्टर के एपिसोड, ज़्यादा से ज़्यादा","writer":"स्क्रिप्ट कौन लिखेगा","writerSub":"आपके घर की सेटिंग्स का एक मॉडल","writerSmart":"“स्मार्ट”","writerFast":"“फ़ास्ट”","writerNone":"अभी कोई मॉडल जुड़ा नहीं है","writerGone":"“{model}” अब जुड़ा नहीं है","writerCloud":"मॉडल क्लाउड में है: आपका चुनाव और इच्छाएँ वहाँ जाती हैं","stories":"कहानियाँ","language":"कहानियों की भाषा","languageSub":"लिखना, पढ़ना और तस्वीर पर लिखावट इसी भाषा में होती है","picture":"तस्वीर","pictureAny":"कोई भी","pictureFlat":"सपाट","pictureDeep":"गहराई वाली","pictureAnySub":"सपाट और गहराई वाले लुक बारी-बारी से","pictureFlatSub":"जल्दी शूट होता है","pictureDeepSub":"कैमरा सीन में घूमता है, शूटिंग में ज़्यादा समय लगता है","pictureNoDeep":"यह कंप्यूटर गहराई वाले लुक नहीं बना सकता","looks":"लुक","looksSub":"जो लुक नहीं देखना चाहते, उस पर टैप करें","renew":"नई कहानियाँ अपने आप आती हैं","renewSub":"अभी {n} हैं, संस्करण {version}। इनके साथ एपिसोड लिखने के नियम भी अपडेट होते हैं।","renewOff":"अभी की {n} ही रहेंगी, संस्करण {version}। नई कहानियाँ ऐप के अपडेट के साथ आएँगी।","renewNone":"तैयार कहानियाँ","roles":"किरदारों की आवाज़ें","rolesEach":"हर किसी की अपनी आवाज़","rolesEachSub":"“फ़ीड” किरदार की उम्र और स्वभाव देखकर आवाज़ चुनता है","rolesOneSub":"सारे किरदार सूत्रधार पढ़ता है","rolesWho":"किरदारों को कौन पढ़ सकता है","rolesWhere":"तैयार एपिसोड में आवाज़ें वीडियो के पास ही बदलती हैं, “कौन पढ़ता है” में।","knowsTitle":"“फ़ीड” आपके बारे में क्या जानता है","knowsWhere":"यह आपके घर पर, “फ़ीड” के फ़ोल्डर में रहता है।","knowsNothing":"अभी कुछ नहीं। देखते-देखते आपकी पसंद पता चलती है।","knowsWishes":"आपने कहा था कि हो","knowsSaid":"आपने कहा","knowsOf":"“{title}”: {text}","memory":"घर की याददाश्त का इस्तेमाल करें","memorySub":"जैसे, कि आपको समुद्र पसंद है","memoryCloud":"मॉडल क्लाउड में है: आपकी रुचियाँ अनुरोध के साथ वहाँ जाएँगी","forget":"भूल जाएँ","forgetOne":"भूल जाएँ: {what}","forgetAll":"सब भूल जाएँ","forgetAllAsk":"आपकी पसंद के बारे में सब भूल जाएँ?","forgetAllText":"इसे वापस नहीं लाया जा सकता। “फ़ीड” आपको शुरू से जानेगा।","ready":"जब एपिसोड तैयार हो","announce":"बोलकर बताएँ और सूचना भेजें","announceSub":"“फ़ीड” का पेज खुला हो तो एपिसोड बस वहीं आ जाता है","keep":"कितने एपिसोड रखें","keepSub":"अभी {size} जगह लगी है। पुराने वीडियो हटते हैं, कहानी रहती है।","spent":"ख़र्च हुआ: ElevenLabs के {credits} क्रेडिट, मॉडल के {tokens} टोकन","shareWhat":"क्या भेजना है","shareVideo":"वीडियो","shareCard":"कार्ड","shareVideoSub":"भेजने के लिए एक कॉपी, मैसेजिंग ऐप के लिए भी ठीक","shareCardSub":"एक तस्वीर: दोराहे का फ़्रेम और नाम","shareSelfOnly":"आवाज़ “{name}” सिर्फ़ आपके अपने लिए है। वीडियो भेजने से पहले इसे बदलना बेहतर है।","shareRevoice":"{name} से पढ़वाएँ","shareOwnVoice":"अपनी आवाज़ में","shareAsIs":"जैसा है वैसा भेजें","shareLine":"डायलॉग {n}, कुल {total}","shareSend":"भेजें","shareTelegram":"Telegram चैनल पर","shareWatch":"“देखो और चुनो” पेज","shareWatchSub":"30 दिन के लिए एक लिंक। देखने वालों का चुनाव यहीं आएगा।","sentTelegram":"Telegram पर पब्लिश हुआ: {to}","busyNow":"अभी दूसरा काम चल रहा है: {what}। थोड़ी देर बाद कोशिश करें।","failedWork":"नहीं हो पाया","tileStart":"छोटी सीरीज़ जिनकी कहानी आप चलाते हैं","tileTrial":"नया पायलट","tileEpisode":"नया एपिसोड {n}","tileShooting":"शूट हो रहा है","tileFork":"आपके चुनाव का इंतज़ार","tileLast":"एपिसोड {n}"},
  "id": {"appTitle":"Feed","forYou":"Untukmu","forYouSub":"Episode pilot baru dan serialmu berurutan","whatToWatch":"Mau nonton apa","more":"Lainnya","back":"Kembali","close":"Tutup","noAnswer":"“Feed” tidak menjawab: {problem}","allowTitle":"“Feed” butuh izinmu","allowText":"Dengan izin itu “Feed” menulis cerita, mengisi suaranya, dan memberi tahu saat episode siap.","allow":"Izinkan","afterAllow":"Muncul setelah kamu mengizinkan","connect":"Hubungkan","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Putar","playerPause":"Jeda","playerSeek":"Posisi di video","playerMute":"Matikan suara","playerUnmute":"Nyalakan suara","playerMine":"PILIHANMU","playerArchived":"Videonya dihapus supaya tidak memakan tempat. Ceritanya tetap ingat episode ini.","playerBroken":"Videonya tidak terbuka","reelUp":"Video sebelumnya","reelDown":"Video berikutnya","like":"Suka","dislike":"Bukan seleraku","share":"Bagikan","whyNot":"Apa yang kurang pas?","recall":"Kamu memilih {mark} {title}","youChose":"Kamu memilih “{title}”","votes":"Pilihan lewat tautan: ① {a}, ② {b}","episodeN":"Episode {n}","episodeOf":"Episode {n} dari {of}","lookFlat":"Gaya “{name}”","lookDeep":"Gaya berdimensi “{name}”","readBy":"Dibacakan oleh {name}","readNobody":"Tanpa suara","pickUnlike":"Diambil acak, berbeda dari yang di sebelahnya","pickNear":"Mirip dengan yang kamu suka","pickBeside":"Dekat dengan seleramu, tapi genrenya baru","pickFar":"Tentang hal lain sama sekali, biar tidak itu-itu saja","toSeries":"Buka serial","wishLabel":"Keinginan untuk episode berikutnya","wishFor":"Keinginan untuk episode {n}","wishHint":"Keinginanmu, kalau ada","wishSend":"Kirim keinginan","wishTaken":"Dicatat: “{text}”","setTitle":"Memilihkan untukmu","setOther":"Cerita lain","fiveMore":"Lima episode pilot lagi","rowShooting":"sedang dibuat","rowFirst":"berikutnya","rowLiked":"disukai","rowDisliked":"bukan seleraku","rowDropped":"dihapus","rowOpen":"Pilot {n}","rowPicking":"sedang dipilih","tapFirst":"Buat ini dulu","pathTitle":"Jalanmu","rowChoice":"pilihanmu masih di depan","rowAfterChoice":"setelah pilihanmu","rowQueued":"dalam antrean","rowNight":"sebelum pagi","rowFailed":"tidak berhasil","rowModel":"butuh model","rowAsk":"siap dibuat","rowFinale":"Final","guessed":"{right} dari {total} tertebak","nextShooting":"Sedang membuat episode {n}","nextQueued":"Episode {n} dalam antrean","nextNight":"Episode {n} siap sebelum pagi","nextNightText":"Komputermu membuatnya malam ini.","nextFailed":"Episode {n} tidak berhasil","nextBusy":"“{what}” diselesaikan dulu.","nextAfterChoice":"Dimulai dari pilihanmu di episode {n}.","nextNeedsModel":"Lanjutannya ditulis oleh model. Modelnya belum terhubung.","nextPicked":"Kamu memilih “{title}”. Apa jadinya nanti terlihat di episode ini.","toFork":"Ke percabangan","shootNext":"Buat episode {n}","shootNow":"Buat sekarang","again":"Coba lagi","paceTick":"Langsung buat yang berikutnya","choicePast":"Ceritanya sudah berjalan, pilihannya tetap seperti semula.","seasonOver":"Musim selesai","seasonText":"Berikutnya dunia yang sama dengan misteri baru.","seasonNext":"Musim berikutnya","stepScript":"Menulis naskah","stepVoice":"Mengisi suara","stepPicture":"Menggambar bingkai","stepCheck":"Memeriksa","makingNext":"“{title}”, episode {n}","makingVoice":"Mengisi ulang suara episode","makingLeave":"Kamu boleh pergi, episodenya datang sendiri ke sini.","stop":"Hentikan","stopping":"Menghentikan…","following":"Setelah itu","choosing":"Memilih cerita berikutnya","haltedFailed":"Pembuatannya tidak berhasil","haltedStopped":"Pembuatannya dihentikan","goOn":"Lanjutkan pembuatan","dry":"Cerita yang sudah jadi habis","dryNoModel":"Cerita baru dikarang oleh model. Modelnya belum terhubung.","dryLater":"Belum ada yang baru. Coba lagi sebentar lagi.","pickTitle":"Mau dipilihkan cerita?","pickText":"Akan dibuat lima episode pilot pendek dengan genre berbeda. Dari situ terlihat apa yang kamu suka.","pickStart":"Mulai","unseenTitle":"Di atas ada yang belum ditonton","unseenText":"Episode pilot berikutnya dimulai setelah kamu menonton yang ini.","unseenWatch":"Tonton","overTitle":"Mau lanjut yang mana?","overText":"Cerita-cerita ini menarik buatmu. Buka salah satu, dan ceritanya berlanjut.","overNone":"Belum ada yang kena","overNoneText":"Nanti diambil genre dan gaya lain. Atau buat dari idemu sendiri.","ownIdea":"Idemu sendiri","ownIdeaHint":"Idemu: mercusuar yang jamnya berjalan mundur","ownShoot":"Buat dari idemu","mine":"Serialku","mineEmpty":"Di sini akan muncul serial tempat kamu memilih atau memberi ide sendiri.","mineTrials":"Episode pilot","stateFresh":"episode baru","stateAt":"episode {n} dari {of}","stateNone":"belum ada episode","stateShooting":"sedang membuat episode {n}","stateQueued":"episode {n} dalam antrean","stateNight":"episode {n} sebelum pagi","stateFailed":"episode {n} tidak berhasil","stateSeason":"musim selesai","stateChoice":"menunggu pilihanmu","drop":"Hapus","dropSeries":"Hapus serial","dropOne":"Hapus “{title}”","dropAsk":"Hapus “{title}”?","dropText":"Episodenya dihapus dari disk dan tidak bisa dikembalikan. “Feed” tetap ingat apa yang kamu suka.","whoTitle":"Siapa yang membaca","whoLoading":"Mendengarkan suara…","whoHear":"Dengarkan: {name}","whoOther":"Suara lain","whoPick":"Pilih","whoNarrator":"Dengan suara narator","whoAuto":"Pilih otomatis","whoAgain":"Isi ulang suara episode","whoVoiceIt":"Isi suara episode","whoAgainText":"Suara baru mulai dari episode berikutnya. Episode ini juga bisa diisi ulang suaranya.","whoPaid":"Karakter ElevenLabs: {n}.","whoUndo":"Kembalikan seperti semula","whoFew":"Di komputer ini hanya ada satu suara, jadi ia membaca para tokoh lebih tinggi dan lebih rendah. Dengan satu suara lagi, bedanya lebih terasa.","whoOwn":"Episode ini memakai rekamanmu. Suara di bawah terdengar mulai episode berikutnya.","whoSingle":"Sekarang semua peran dibaca narator.","whoRoles":"Beri suara untuk para tokoh","voicingAgain":"Suaranya sedang diisi ulang. Video lama tetap ada sementara ini.","voiceHere":"di komputer ini","cloud":"dari cloud","voiceSelfOnly":"hanya untuk diri sendiri","voiceNone":"Belum ada suara di komputer ini","voiceNoneLang":"Belum ada suara untuk bahasa ceritanya. Episodenya akan memakai subtitle, tanpa suara.","voiceAdd":"Tambah suara","voiceGone":"“{name}” sudah tidak ada di komputer ini. Pilih suara lain.","voiceMore":{"other":"{count} suara lagi"},"narrator":"Narator","narratorSub":"Ketuk sebuah suara untuk memilih dan mendengarnya.","elevenTitle":"Suara cloud ElevenLabs","elevenAbout":"Dengan kuncimu sendiri. Satu episode memakai sekitar 650 karakter paketmu.","elevenKey":"Tambahkan kunci","elevenCheck":"Periksa","elevenChecking":"Memeriksa…","elevenNoKey":"Belum ada kunci. Kuncinya ditambahkan di pengaturan suara.","elevenOn":"Terhubung","elevenLeft":"Sisa karakter: {left} dari {limit}","settings":"Pengaturan “Feed”","where":"Tampilkan di mana","whereMenu":"Tempat di menu","whereMenuSub":"Di kiri, di bawah, atau hanya di layar utama","newEpisodes":"Episode baru","pace":"Buat yang berikutnya","paceNow":"Langsung","paceNight":"Sebelum pagi","paceAsk":"Lewat tombol","paceNowSub":"Pembuatan dimulai begitu kamu memilih","paceNightSub":"Komputermu membuatnya di malam hari","paceAskSub":"Pembuatan dimulai saat kamu menekan “Buat”","how":"Cara membuat","howUsual":"Biasa","howDirector":"Sutradara","howUsualSub":"Gaya dan adegan siap pakai, beberapa menit per episode","howDirectorSub":"Setiap episode punya gambarnya sendiri. Butuh 10 sampai 25 menit dan model yang kuat.","directorPerDay":"Episode sutradara per hari, paling banyak","writer":"Siapa yang menulis naskah","writerSub":"Model dari pengaturan rumahmu","writerSmart":"“Pintar”","writerFast":"“Cepat”","writerNone":"Belum ada model yang terhubung","writerGone":"“{model}” sudah tidak terhubung","writerCloud":"Modelnya ada di cloud: pilihan dan keinginanmu dikirim ke sana","stories":"Cerita","language":"Bahasa cerita","languageSub":"Dipakai untuk naskah, suara, dan tulisan di gambar","picture":"Gambar","pictureAny":"Apa saja","pictureFlat":"Datar","pictureDeep":"Berdimensi","pictureAnySub":"Gaya datar dan gaya berdimensi bergantian","pictureFlatSub":"Lebih cepat dibuat","pictureDeepSub":"Kamera bergerak di dalam adegan, pembuatannya lebih lama","pictureNoDeep":"Komputer ini tidak bisa menggambar gaya berdimensi","looks":"Gaya","looksSub":"Ketuk gaya yang tidak ingin kamu lihat","renew":"Cerita baru datang sendiri","renewSub":"Sekarang ada {n}, versi {version}. Aturan penulisan episode ikut diperbarui.","renewOff":"Tetap {n} yang ada sekarang, versi {version}. Yang baru datang bersama pembaruan aplikasi.","renewNone":"Cerita siap pakai","roles":"Suara para tokoh","rolesEach":"Setiap tokoh punya suaranya sendiri","rolesEachSub":"“Feed” memilihnya menurut umur dan sifat tokoh","rolesOneSub":"Semua peran dibaca narator","rolesWho":"Siapa yang boleh membaca para tokoh","rolesWhere":"Di episode yang sudah jadi, suara diganti langsung di samping video, di “Siapa yang membaca”.","knowsTitle":"Yang “Feed” tahu tentangmu","knowsWhere":"Disimpan di rumahmu, di folder “Feed”.","knowsNothing":"Belum ada. Seleramu terbaca sambil kamu menonton.","knowsWishes":"Permintaanmu","knowsSaid":"Kata-katamu","knowsOf":"“{title}”: {text}","memory":"Pakai memori rumah","memorySub":"Misalnya, bahwa kamu suka laut","memoryCloud":"Modelnya ada di cloud: minatmu ikut terkirim bersama permintaan","forget":"Lupakan","forgetOne":"Lupakan: {what}","forgetAll":"Lupakan semuanya","forgetAllAsk":"Lupakan semua tentang seleramu?","forgetAllText":"Tidak bisa dibatalkan. “Feed” akan mengenalmu dari awal lagi.","ready":"Saat episode siap","announce":"Ucapkan dan kirim notifikasi","announceSub":"Selama halaman “Feed” terbuka, episodenya langsung muncul di sana","keep":"Berapa episode yang disimpan","keepSub":"Sekarang memakai {size}. Video lama dihapus, ceritanya tetap ada.","spent":"Terpakai: {credits} kredit ElevenLabs, {tokens} token model","shareWhat":"Apa yang dikirim","shareVideo":"Video","shareCard":"Kartu","shareVideoSub":"Salinan untuk dikirim, cocok juga untuk aplikasi pesan","shareCardSub":"Satu gambar: bingkai percabangan dan judul","shareSelfOnly":"Suara “{name}” hanya boleh untuk dirimu sendiri. Sebaiknya ganti sebelum mengirim video.","shareRevoice":"Biar {name} yang membaca","shareOwnVoice":"Dengan suaramu sendiri","shareAsIs":"Kirim apa adanya","shareLine":"Baris {n} dari {total}","shareSend":"Kirim","shareTelegram":"Ke kanal Telegram","shareWatch":"Halaman “Tonton dan pilih”","shareWatchSub":"Tautan untuk 30 hari. Pilihan penonton masuk ke sini.","sentTelegram":"Dipublikasikan ke Telegram: {to}","busyNow":"Sedang ada pekerjaan lain: {what}. Coba lagi sebentar lagi.","failedWork":"Tidak berhasil","tileStart":"Serial pendek yang jalan ceritanya kamu tentukan","tileTrial":"Episode pilot baru","tileEpisode":"Episode {n}, baru","tileShooting":"Sedang dibuat","tileFork":"Menunggu pilihanmu","tileLast":"Episode {n}"},
  "pt": {"appTitle":"Feed","forYou":"Para você","forYouSub":"Pilotos novos e as suas séries em sequência","whatToWatch":"O que assistir","more":"Mais","back":"Voltar","close":"Fechar","noAnswer":"O “Feed” não está respondendo: {problem}","allowTitle":"O “Feed” precisa da sua permissão","allowText":"Com ela, o “Feed” escreve histórias, dá voz a elas e avisa quando um episódio está pronto.","allow":"Permitir","afterAllow":"Aparece depois que você permitir","connect":"Conectar","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Reproduzir","playerPause":"Pausar","playerSeek":"Posição no vídeo","playerMute":"Desativar o som","playerUnmute":"Ativar o som","playerMine":"SUA ESCOLHA","playerArchived":"O vídeo foi apagado para não ocupar espaço. A história se lembra deste episódio.","playerBroken":"O vídeo não abriu","reelUp":"Vídeo anterior","reelDown":"Próximo vídeo","like":"Gostei","dislike":"Não é para mim","share":"Compartilhar","whyNot":"O que não agradou?","recall":"Você escolheu {mark} {title}","youChose":"Você escolheu “{title}”","votes":"Pelo link escolheram: ① {a}, ② {b}","episodeN":"Episódio {n}","episodeOf":"Episódio {n} de {of}","lookFlat":"Estilo “{name}”","lookDeep":"Estilo com profundidade “{name}”","readBy":"Narrado por {name}","readNobody":"Sem voz","pickUnlike":"Ao acaso, diferente dos vizinhos","pickNear":"Parecido com o que você gostou","pickBeside":"Perto do seu gosto, mas em outro gênero","pickFar":"Algo bem diferente, para variar","toSeries":"Abrir a série","wishLabel":"Um pedido para o próximo episódio","wishFor":"Um pedido para o episódio {n}","wishHint":"Um pedido, se tiver","wishSend":"Enviar o pedido","wishTaken":"Anotado: “{text}”","setTitle":"Escolhendo para você","setOther":"Outras histórias","fiveMore":"Mais cinco pilotos","rowShooting":"gravando","rowFirst":"o próximo","rowLiked":"gostou","rowDisliked":"não é para mim","rowDropped":"removido","rowOpen":"Piloto {n}","rowPicking":"escolhendo","tapFirst":"Gravar este primeiro","pathTitle":"O seu caminho","rowChoice":"a sua escolha vem aí","rowAfterChoice":"depois da sua escolha","rowQueued":"na fila","rowNight":"até de manhã","rowFailed":"não deu certo","rowModel":"precisa de um modelo","rowAsk":"pronto para gravar","rowFinale":"Final","guessed":"{right} de {total} acertos","nextShooting":"Gravando o episódio {n}","nextQueued":"O episódio {n} está na fila","nextNight":"O episódio {n} fica pronto até de manhã","nextNightText":"O seu computador vai gravar à noite.","nextFailed":"O episódio {n} não deu certo","nextBusy":"Primeiro termino “{what}”.","nextAfterChoice":"Ele começa com a sua escolha no episódio {n}.","nextNeedsModel":"Quem escreve a continuação é um modelo. Ele ainda não está conectado.","nextPicked":"Você escolheu “{title}”. O episódio vai mostrar no que deu.","toFork":"Ir para a encruzilhada","shootNext":"Gravar o episódio {n}","shootNow":"Gravar agora","again":"Tentar de novo","paceTick":"Gravar o próximo em seguida","choicePast":"A história já seguiu em frente, a escolha continua a mesma.","seasonOver":"Fim da temporada","seasonText":"Depois vem o mesmo mundo com um novo mistério.","seasonNext":"Próxima temporada","stepScript":"Escrevendo o roteiro","stepVoice":"Gravando as vozes","stepPicture":"Desenhando os quadros","stepCheck":"Conferindo","makingNext":"“{title}”, episódio {n}","makingVoice":"Dublando o episódio de novo","makingLeave":"Pode sair, o episódio chega aqui sozinho.","stop":"Parar","stopping":"Parando…","following":"Em seguida","choosing":"Escolhendo a próxima história","haltedFailed":"A gravação não deu certo","haltedStopped":"A gravação está parada","goOn":"Continuar gravando","dry":"As histórias prontas acabaram","dryNoModel":"Quem inventa as novas é um modelo. Ele ainda não está conectado.","dryLater":"Ainda não surgiu nenhuma nova. Tente um pouco mais tarde.","pickTitle":"Quer que eu escolha histórias para você?","pickText":"Vou gravar cinco pilotos curtos de gêneros diferentes. Eles vão mostrar do que você gosta.","pickStart":"Começar","unseenTitle":"Tem novidade mais acima","unseenText":"O próximo piloto começa quando você assistir a estes.","unseenWatch":"Assistir","overTitle":"Qual a gente continua?","overText":"Estas histórias prenderam você. Abra qualquer uma e ela continua.","overNone":"Nada prendeu você ainda","overNoneText":"Vou tentar outros gêneros e estilos. Ou gravamos uma ideia sua.","ownIdea":"Uma ideia sua","ownIdeaHint":"Sua ideia: um farol onde os relógios andam para trás","ownShoot":"Gravar a sua ideia","mine":"Minhas séries","mineEmpty":"Aqui aparecem as séries em que você fez uma escolha ou deu a sua ideia.","mineTrials":"Pilotos","stateFresh":"episódio novo","stateAt":"episódio {n} de {of}","stateNone":"ainda sem episódios","stateShooting":"gravando o episódio {n}","stateQueued":"episódio {n} na fila","stateNight":"episódio {n} até de manhã","stateFailed":"o episódio {n} não deu certo","stateSeason":"fim da temporada","stateChoice":"espera a sua escolha","drop":"Remover","dropSeries":"Remover a série","dropOne":"Remover “{title}”","dropAsk":"Remover “{title}”?","dropText":"Os episódios são apagados do disco para sempre. O “Feed” guarda o que aprendeu sobre o seu gosto.","whoTitle":"Quem lê","whoLoading":"Ouvindo as vozes…","whoHear":"Ouvir: {name}","whoOther":"Outra voz","whoPick":"Escolher","whoNarrator":"Com a voz do narrador","whoAuto":"Escolher automaticamente","whoAgain":"Dublar o episódio de novo","whoVoiceIt":"Dar voz ao episódio","whoAgainText":"As vozes novas começam no próximo episódio. Este também pode ser dublado de novo.","whoPaid":"Caracteres da ElevenLabs: {n}.","whoUndo":"Voltar como era","whoFew":"Este computador tem uma só voz, então ela lê os personagens mais aguda ou mais grave. Com mais uma voz, eles vão ficar mais diferentes.","whoOwn":"Este episódio usa a sua gravação. As vozes abaixo começam no próximo.","whoSingle":"Agora o narrador lê todos os papéis.","whoRoles":"Dar voz aos personagens","voicingAgain":"Dublando de novo. O vídeo anterior continua aqui enquanto isso.","voiceHere":"neste computador","cloud":"da nuvem","voiceSelfOnly":"só para você","voiceNone":"Ainda não há vozes neste computador","voiceNoneLang":"Ainda não há voz para o idioma das histórias. Os episódios terão legendas, sem voz.","voiceAdd":"Adicionar uma voz","voiceGone":"“{name}” não está mais neste computador. Escolha outra voz.","voiceMore":{"one":"mais {count} voz","other":"mais {count} vozes"},"narrator":"Narrador","narratorSub":"Toque em uma voz para escolher e ouvir.","elevenTitle":"Vozes na nuvem da ElevenLabs","elevenAbout":"Com a sua própria chave. Um episódio gasta cerca de 650 caracteres do seu plano.","elevenKey":"Adicionar uma chave","elevenCheck":"Verificar","elevenChecking":"Verificando…","elevenNoKey":"Ainda não há chave. Ela é adicionada nas configurações de voz.","elevenOn":"Conectadas","elevenLeft":"Caracteres restantes: {left} de {limit}","settings":"Configurações do “Feed”","where":"Onde mostrar","whereMenu":"Lugar no menu","whereMenuSub":"À esquerda, embaixo ou só no Início","newEpisodes":"Episódios novos","pace":"Gravar o próximo","paceNow":"Em seguida","paceNight":"Até de manhã","paceAsk":"Pelo botão","paceNowSub":"A gravação começa logo depois da sua escolha","paceNightSub":"O seu computador grava à noite","paceAskSub":"A gravação começa quando você toca em “Gravar”","how":"Como gravar","howUsual":"Normal","howDirector":"Diretor","howUsualSub":"Estilos e cenas prontos, poucos minutos por episódio","howDirectorSub":"Cada episódio tem imagens próprias. De 10 a 25 minutos, precisa de um modelo forte.","directorPerDay":"Episódios do diretor por dia, no máximo","writer":"Quem escreve o roteiro","writerSub":"Um modelo das configurações da sua casa","writerSmart":"“Inteligente”","writerFast":"“Rápido”","writerNone":"Nenhum modelo conectado ainda","writerGone":"“{model}” não está mais conectado","writerCloud":"O modelo está na nuvem: a sua escolha e os seus pedidos vão para lá","stories":"Histórias","language":"Idioma das histórias","languageSub":"Nele são escritos o texto, a narração e os letreiros","picture":"Imagem","pictureAny":"Qualquer","pictureFlat":"Plana","pictureDeep":"Com profundidade","pictureAnySub":"Estilos planos e com profundidade, alternados","pictureFlatSub":"A gravação é mais rápida","pictureDeepSub":"A câmera anda pela cena, a gravação demora mais","pictureNoDeep":"Este computador não desenha estilos com profundidade","looks":"Estilos","looksSub":"Toque em um estilo que você não quer ver","renew":"As histórias novas chegam sozinhas","renewSub":"Agora são {n}, versão {version}. Com elas se atualizam também as regras com que os episódios são escritos.","renewOff":"Ficam as {n} de agora, versão {version}. As novas virão com uma atualização do app.","renewNone":"Histórias prontas","roles":"Vozes dos personagens","rolesEach":"Cada um tem a sua voz","rolesEachSub":"O “Feed” escolhe pela idade e pelo jeito do personagem","rolesOneSub":"O narrador lê todos os papéis","rolesWho":"Quem pode ler os personagens","rolesWhere":"Em um episódio pronto, as vozes são trocadas ao lado do vídeo, em “Quem lê”.","knowsTitle":"O que o “Feed” sabe sobre você","knowsWhere":"Fica na sua casa, na pasta do “Feed”.","knowsNothing":"Nada ainda. O seu gosto aparece enquanto você assiste.","knowsWishes":"Você pediu","knowsSaid":"Você disse","knowsOf":"“{title}”: {text}","memory":"Usar a memória da casa","memorySub":"Por exemplo, que você ama o mar","memoryCloud":"O modelo está na nuvem: os seus interesses vão junto com o pedido","forget":"Esquecer","forgetOne":"Esquecer: {what}","forgetAll":"Esquecer tudo","forgetAllAsk":"Esquecer tudo sobre o seu gosto?","forgetAllText":"Não dá para desfazer. O “Feed” vai conhecer você do zero.","ready":"Quando um episódio fica pronto","announce":"Dizer em voz alta e enviar uma notificação","announceSub":"Com a página do “Feed” aberta, o episódio simplesmente aparece nela","keep":"Quantos episódios guardar","keepSub":"Ocupam agora {size}. Os vídeos antigos são apagados, a história fica.","spent":"Gasto: {credits} créditos da ElevenLabs, {tokens} tokens do modelo","shareWhat":"O que enviar","shareVideo":"Vídeo","shareCard":"Cartão","shareVideoSub":"Uma cópia para enviar, serve também para mensageiros","shareCardSub":"Uma imagem com a encruzilhada e o título","shareSelfOnly":"A voz “{name}” só é permitida para uso próprio. É melhor trocá-la antes de enviar o vídeo.","shareRevoice":"Deixar {name} ler","shareOwnVoice":"Com a sua própria voz","shareAsIs":"Enviar como está","shareLine":"Fala {n} de {total}","shareSend":"Enviar","shareTelegram":"Para o canal do Telegram","shareWatch":"Página “Assista e escolha”","shareWatchSub":"Um link por 30 dias. O que os espectadores escolherem chega aqui.","sentTelegram":"Publicado no Telegram: {to}","busyNow":"Outro trabalho está em andamento: {what}. Tente um pouco mais tarde.","failedWork":"Não deu certo","tileStart":"Séries curtas em que você conduz a história","tileTrial":"Piloto novo","tileEpisode":"Episódio {n}, novo","tileShooting":"Gravando","tileFork":"Espera a sua escolha","tileLast":"Episódio {n}"},
  "ru": {"appTitle":"Лента","forYou":"Для вас","forYouSub":"Новые пробы и ваши сериалы подряд","whatToWatch":"Что смотреть","more":"Ещё","back":"Назад","close":"Закрыть","noAnswer":"«Лента» не отвечает: {problem}","allowTitle":"«Ленте» нужно ваше разрешение","allowText":"С ним она пишет истории, озвучивает их и сообщает, что серия готова.","allow":"Разрешить","afterAllow":"Появится после разрешения","connect":"Подключить","percent":"{n} %","sizeMb":"{n} МБ","sizeGb":"{n} ГБ","playerPlay":"Смотреть","playerPause":"Пауза","playerSeek":"Перемотка","playerMute":"Выключить звук","playerUnmute":"Включить звук","playerMine":"ВАШ ВЫБОР","playerArchived":"Ролик удалён, чтобы не занимать место. История эту серию помнит.","playerBroken":"Ролик не открылся","reelUp":"Предыдущий ролик","reelDown":"Следующий ролик","like":"Нравится","dislike":"Не то","share":"Поделиться","whyNot":"Что не то?","recall":"Вы выбрали {mark} {title}","youChose":"Вы выбрали «{title}»","votes":"По ссылке выбрали: ① {a}, ② {b}","episodeN":"Серия {n}","episodeOf":"Серия {n} из {of}","lookFlat":"Облик «{name}»","lookDeep":"Объёмный облик «{name}»","readBy":"Читает {name}","readNobody":"Без озвучки","pickUnlike":"Взята наугад, непохожая на соседние","pickNear":"Похожа на то, что вам понравилось","pickBeside":"Рядом с вашим вкусом, но в новом жанре","pickFar":"Совсем о другом, чтобы не застрять на одном","toSeries":"Открыть сериал","wishLabel":"Пожелание к следующей серии","wishFor":"Пожелание к серии {n}","wishHint":"Пожелание, если есть","wishSend":"Отправить пожелание","wishTaken":"Учту: «{text}»","setTitle":"Подбираю под вас","setOther":"Другие истории","fiveMore":"Ещё пять проб","rowShooting":"снимается","rowFirst":"следующая","rowLiked":"нравится","rowDisliked":"не то","rowDropped":"убрана","rowOpen":"Проба {n}","rowPicking":"подбираю","tapFirst":"Снять следующей","pathTitle":"Ваш путь","rowChoice":"выбор впереди","rowAfterChoice":"после выбора","rowQueued":"в очереди","rowNight":"к утру","rowFailed":"не получилась","rowModel":"нужна модель","rowAsk":"можно снимать","rowFinale":"Финал","guessed":"Угадано {right} из {total}","nextShooting":"Снимаю серию {n}","nextQueued":"Серия {n} в очереди","nextNight":"Серия {n} будет к утру","nextNightText":"Компьютер снимет её ночью.","nextFailed":"Серия {n} не получилась","nextBusy":"Сначала закончу «{what}».","nextAfterChoice":"Она начнётся с вашего выбора в серии {n}.","nextNeedsModel":"Продолжение пишет модель. Она ещё не подключена.","nextPicked":"Вы выбрали «{title}». Что из этого выйдет, покажет серия.","toFork":"К развилке","shootNext":"Снять серию {n}","shootNow":"Снять сейчас","again":"Попробовать ещё раз","paceTick":"Снимать следующую сразу","choicePast":"История уже пошла дальше, выбор остаётся прежним.","seasonOver":"Сезон окончен","seasonText":"Дальше тот же мир и новая загадка.","seasonNext":"Следующий сезон","stepScript":"Пишу сценарий","stepVoice":"Озвучиваю","stepPicture":"Рисую кадры","stepCheck":"Проверяю","makingNext":"«{title}», серия {n}","makingVoice":"Озвучиваю серию заново","makingLeave":"Можно уйти, серия придёт сюда сама.","stop":"Остановить","stopping":"Останавливаю…","following":"Следом","choosing":"Подбираю следующую историю","haltedFailed":"Снять не получилось","haltedStopped":"Съёмка остановлена","goOn":"Снимать дальше","dry":"Готовые истории закончились","dryNoModel":"Новые придумывает модель. Она ещё не подключена.","dryLater":"Новых пока не придумалось. Попробуйте чуть позже.","pickTitle":"Подобрать истории под вас?","pickText":"Сниму пять коротких проб в разных жанрах. По ним станет видно, что вам нравится.","pickStart":"Начать подбор","unseenTitle":"Выше есть непросмотренное","unseenText":"Следующая проба начнётся, когда вы посмотрите эти.","unseenWatch":"Смотреть","overTitle":"Что продолжим?","overText":"Эти истории вас зацепили. Откройте любую, и она пойдёт дальше.","overNone":"Пока мимо","overNoneText":"Возьму другие жанры и облики. Или снимем по вашей идее.","ownIdea":"Своя идея","ownIdeaHint":"Своя идея: маяк, где часы идут назад","ownShoot":"Снять по своей идее","mine":"Мои серии","mineEmpty":"Здесь появятся сериалы, где вы сделали выбор или дали свою идею.","mineTrials":"Пробы","stateFresh":"новая серия","stateAt":"серия {n} из {of}","stateNone":"серий ещё нет","stateShooting":"снимается серия {n}","stateQueued":"серия {n} в очереди","stateNight":"серия {n} к утру","stateFailed":"серия {n} не получилась","stateSeason":"сезон окончен","stateChoice":"ждёт вашего выбора","drop":"Убрать","dropSeries":"Убрать сериал","dropOne":"Убрать «{title}»","dropAsk":"Убрать «{title}»?","dropText":"Серии удалятся с диска, вернуть их нельзя. Что вам нравится, «Лента» запомнит.","whoTitle":"Кто читает","whoLoading":"Слушаю голоса…","whoHear":"Послушать: {name}","whoOther":"Другой голос","whoPick":"Выбрать","whoNarrator":"Голосом рассказчика","whoAuto":"Подобрать автоматически","whoAgain":"Озвучить серию заново","whoVoiceIt":"Озвучить серию","whoAgainText":"Новые голоса зазвучат со следующей серии. Эту тоже можно озвучить заново.","whoPaid":"Знаков ElevenLabs: {n}.","whoUndo":"Вернуть как было","whoFew":"На компьютере один голос, поэтому героев он читает выше и ниже. С ещё одним голосом они будут различаться сильнее.","whoOwn":"В этой серии звучит ваша запись. Голоса ниже зазвучат со следующей.","whoSingle":"Сейчас все роли читает рассказчик.","whoRoles":"Дать героям голоса","voicingAgain":"Озвучиваю заново. Прежний ролик пока на месте.","voiceHere":"на этом компьютере","cloud":"из облака","voiceSelfOnly":"только для себя","voiceNone":"Голосов на компьютере пока нет","voiceNoneLang":"Голоса на языке историй пока нет. Серии будут с субтитрами, без озвучки.","voiceAdd":"Установить голос","voiceGone":"«{name}» на этом компьютере больше нет. Выберите другой голос.","voiceMore":{"one":"Ещё {count} голос","few":"Ещё {count} голоса","many":"Ещё {count} голосов"},"narrator":"Рассказчик","narratorSub":"Нажмите на голос, чтобы выбрать его и услышать.","elevenTitle":"Облачные голоса ElevenLabs","elevenAbout":"По вашему ключу. Одна серия тратит около 650 знаков тарифа.","elevenKey":"Добавить ключ","elevenCheck":"Проверить","elevenChecking":"Проверяю…","elevenNoKey":"Ключа пока нет. Он добавляется в настройках голоса.","elevenOn":"Подключены","elevenLeft":"Осталось знаков: {left} из {limit}","settings":"Настройки «Ленты»","where":"Где показывать","whereMenu":"Место в меню","whereMenuSub":"Слева, внизу или только на столе","newEpisodes":"Новые серии","pace":"Снимать следующую","paceNow":"Сразу","paceNight":"К утру","paceAsk":"По кнопке","paceNowSub":"Съёмка начинается сразу после вашего выбора","paceNightSub":"Компьютер снимает ночью","paceAskSub":"Съёмка начинается, когда вы нажмёте «Снять»","how":"Как снимать","howUsual":"Обычно","howDirector":"Режиссёр","howUsualSub":"Готовые облики и сцены, пара минут на серию","howDirectorSub":"Своя картинка в каждой серии. От 10 до 25 минут, нужна сильная модель.","directorPerDay":"Серий режиссёра в день, не больше","writer":"Сценарий пишет","writerSub":"Модель из настроек дома","writerSmart":"«Умная»","writerFast":"«Быстрая»","writerNone":"Модель ещё не подключена","writerGone":"«{model}» больше не подключена","writerCloud":"Модель в облаке: туда уходят ваш выбор и пожелания","stories":"Истории","language":"Язык историй","languageSub":"На нём пишут, читают и рисуют надписи","picture":"Картинка","pictureAny":"Любая","pictureFlat":"Плоская","pictureDeep":"Объёмная","pictureAnySub":"Плоские и объёмные облики вперемешку","pictureFlatSub":"Снимается быстрее","pictureDeepSub":"Камера ходит по сцене, съёмка дольше","pictureNoDeep":"Объёмные облики этот компьютер не рисует","looks":"Облики","looksSub":"Нажмите на облик, который не хотите видеть","renew":"Новые истории приходят сами","renewSub":"Сейчас их {n}, версия {version}. Вместе с ними обновляются правила, по которым пишутся серии.","renewOff":"Остаются те {n}, что есть, версия {version}. Новые придут с обновлением приложения.","renewNone":"Готовые истории","roles":"Голоса героев","rolesEach":"У каждого свой голос","rolesEachSub":"«Лента» подбирает их по возрасту и характеру героя","rolesOneSub":"Все роли читает рассказчик","rolesWho":"Кто может читать героев","rolesWhere":"В готовой серии голоса меняются прямо у ролика, в «Кто читает».","knowsTitle":"Что «Лента» о вас знает","knowsWhere":"Хранится у вас дома, в папке «Ленты».","knowsNothing":"Пока ничего. Вкус складывается, пока вы смотрите.","knowsWishes":"Вы просили","knowsSaid":"Вы говорили","knowsOf":"«{title}»: {text}","memory":"Учитывать память дома","memorySub":"Например, что вы любите море","memoryCloud":"Модель в облаке: ваши интересы уйдут туда вместе с просьбой","forget":"Забыть","forgetOne":"Забыть: {what}","forgetAll":"Забыть всё","forgetAllAsk":"Забыть всё о вашем вкусе?","forgetAllText":"Вернуть нельзя. «Лента» начнёт узнавать вас заново.","ready":"Когда серия готова","announce":"Сказать голосом и прислать уведомление","announceSub":"Пока открыта страница «Ленты», серия просто появляется на ней","keep":"Сколько серий хранить","keepSub":"Сейчас занято {size}. Старые ролики удаляются, история остаётся.","spent":"Потрачено: кредитов ElevenLabs {credits}, токенов модели {tokens}","shareWhat":"Что отправить","shareVideo":"Ролик","shareCard":"Карточка","shareVideoSub":"Копия для отправки, подходит и мессенджерам","shareCardSub":"Одна картинка: кадр с развилкой и название","shareSelfOnly":"Голос «{name}» разрешён только для себя. Перед отправкой его лучше заменить.","shareRevoice":"Пусть читает {name}","shareOwnVoice":"Своим голосом","shareAsIs":"Отправить как есть","shareLine":"Реплика {n} из {total}","shareSend":"Отправить","shareTelegram":"В Telegram-канал","shareWatch":"Страница «Смотри и выбирай»","shareWatchSub":"Ссылка на 30 дней. Выбор зрителей придёт сюда.","sentTelegram":"Опубликовано в Telegram: {to}","busyNow":"Сейчас идёт другая работа: {what}. Попробуйте чуть позже.","failedWork":"Не получилось","tileStart":"Короткие сериалы, где сюжет ведёте вы","tileTrial":"Новая проба","tileEpisode":"Новая серия {n}","tileShooting":"Снимается","tileFork":"Ждёт вашего выбора","tileLast":"Серия {n}"},
  "tl": {"appTitle":"Feed","forYou":"Para sa iyo","forYouSub":"Magkakasunod na bagong pilot at ang mga serye mo","whatToWatch":"Ano ang panonoorin","more":"Higit pa","back":"Bumalik","close":"Isara","noAnswer":"Hindi sumasagot ang “Feed”: {problem}","allowTitle":"Kailangan ng “Feed” ang pahintulot mo","allowText":"Kapag pumayag ka, magsusulat ang “Feed” ng mga kuwento, bibigyan ang mga ito ng boses, at sasabihan ka kapag handa na ang episode.","allow":"Payagan","afterAllow":"Lalabas kapag pumayag ka","connect":"Ikonekta","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"I-play","playerPause":"I-pause","playerSeek":"Posisyon sa video","playerMute":"I-mute","playerUnmute":"I-unmute","playerMine":"PINILI MO","playerArchived":"Binura ang video para hindi kumain ng espasyo. Naaalala ng kuwento ang episode na ito.","playerBroken":"Hindi nabuksan ang video","reelUp":"Naunang video","reelDown":"Susunod na video","like":"Gusto ko","dislike":"Hindi para sa akin","share":"Ibahagi","whyNot":"Ano ang hindi mo gusto?","recall":"Pinili mo ang {mark} {title}","youChose":"Pinili mo ang “{title}”","votes":"Pinili sa link: ① {a}, ② {b}","episodeN":"Episode {n}","episodeOf":"Episode {n} sa {of}","lookFlat":"Itsurang “{name}”","lookDeep":"Itsurang may lalim na “{name}”","readBy":"Binabasa ni {name}","readNobody":"Walang boses","pickUnlike":"Basta pinili, hindi katulad ng mga katabi nito","pickNear":"Katulad ng nagustuhan mo","pickBeside":"Malapit sa hilig mo, pero sa bagong genre","pickFar":"Tungkol sa ibang-iba, para maiba naman","toSeries":"Buksan ang serye","wishLabel":"Hiling para sa susunod na episode","wishFor":"Hiling para sa episode {n}","wishHint":"Hiling mo, kung mayroon","wishSend":"Ipadala ang hiling","wishTaken":"Tatandaan ko: “{text}”","setTitle":"Pinipili para sa iyo","setOther":"Ibang mga kuwento","fiveMore":"Lima pang pilot","rowShooting":"kinukunan","rowFirst":"susunod","rowLiked":"nagustuhan","rowDisliked":"hindi para sa akin","rowDropped":"inalis","rowOpen":"Pilot {n}","rowPicking":"pinipili","tapFirst":"Ito ang isunod","pathTitle":"Ang landas mo","rowChoice":"pipili ka pa","rowAfterChoice":"pagkatapos mong pumili","rowQueued":"nakapila","rowNight":"bago mag-umaga","rowFailed":"hindi natuloy","rowModel":"kailangan ng modelo","rowAsk":"puwede nang kunan","rowFinale":"Finale","guessed":"{right} sa {total} ang nahulaan","nextShooting":"Kinukunan ang episode {n}","nextQueued":"Nakapila ang episode {n}","nextNight":"Nandito na ang episode {n} bago mag-umaga","nextNightText":"Kukunan ito ng computer mo sa gabi.","nextFailed":"Hindi natuloy ang episode {n}","nextBusy":"Tatapusin ko muna ang “{what}”.","nextAfterChoice":"Magsisimula ito sa pipiliin mo sa episode {n}.","nextNeedsModel":"Modelo ang nagsusulat ng kasunod. Hindi pa ito nakakonekta.","nextPicked":"Pinili mo ang “{title}”. Ipapakita ng episode kung ano ang kahihinatnan.","toFork":"Sa sangandaan","shootNext":"Kunan ang episode {n}","shootNow":"Kunan ngayon","again":"Subukan ulit","paceTick":"Kunan agad ang susunod","choicePast":"Nauna na ang kuwento, mananatili ang napili mo.","seasonOver":"Tapos na ang season","seasonText":"Kasunod ang parehong mundo na may bagong misteryo.","seasonNext":"Susunod na season","stepScript":"Isinusulat ang script","stepVoice":"Nilalagyan ng boses","stepPicture":"Iginuguhit ang mga frame","stepCheck":"Sinusuri","makingNext":"“{title}”, episode {n}","makingVoice":"Nilalagyan ulit ng boses ang episode","makingLeave":"Puwede kang umalis, kusang darating dito ang episode.","stop":"Itigil","stopping":"Itinitigil…","following":"Kasunod","choosing":"Pinipili ang susunod na kuwento","haltedFailed":"Hindi natuloy ang pagkuha","haltedStopped":"Itinigil ang pagkuha","goOn":"Ituloy ang pagkuha","dry":"Ubos na ang mga handang kuwento","dryNoModel":"Modelo ang nag-iisip ng mga bago. Hindi pa ito nakakonekta.","dryLater":"Wala pang naiisip na bago. Subukan ulit mamaya.","pickTitle":"Pipili ba ako ng mga kuwento para sa iyo?","pickText":"Kukuha ako ng limang maikling pilot na iba-iba ang genre. Makikita sa mga ito kung ano ang gusto mo.","pickStart":"Simulan","unseenTitle":"May hindi ka pa napapanood sa itaas","unseenText":"Magsisimula ang susunod na pilot kapag napanood mo na ang mga ito.","unseenWatch":"Panoorin","overTitle":"Alin ang itutuloy natin?","overText":"Nakuha ng mga kuwentong ito ang loob mo. Buksan ang alinman, at tutuloy ito.","overNone":"Wala pang tumatak sa iyo","overNoneText":"Susubok ako ng ibang genre at itsura. O kunan natin ang sarili mong ideya.","ownIdea":"Sarili mong ideya","ownIdeaHint":"Ideya mo: isang parola kung saan paatras ang mga orasan","ownShoot":"Kunan ang ideya mo","mine":"Mga serye ko","mineEmpty":"Dito lalabas ang mga serye kung saan ka pumili o nagbigay ng sarili mong ideya.","mineTrials":"Mga pilot","stateFresh":"bagong episode","stateAt":"episode {n} sa {of}","stateNone":"wala pang episode","stateShooting":"kinukunan ang episode {n}","stateQueued":"nakapila ang episode {n}","stateNight":"episode {n} bago mag-umaga","stateFailed":"hindi natuloy ang episode {n}","stateSeason":"tapos na ang season","stateChoice":"hinihintay ang pipiliin mo","drop":"Alisin","dropSeries":"Alisin ang serye","dropOne":"Alisin ang “{title}”","dropAsk":"Alisin ang “{title}”?","dropText":"Buburahin sa disk ang mga episode at hindi na maibabalik. Tatandaan ng “Feed” kung ano ang gusto mo.","whoTitle":"Sino ang nagbabasa","whoLoading":"Pinakikinggan ang mga boses…","whoHear":"Pakinggan: {name}","whoOther":"Ibang boses","whoPick":"Piliin","whoNarrator":"Sa boses ng narrator","whoAuto":"Awtomatikong pumili","whoAgain":"Bosesan ulit ang episode","whoVoiceIt":"Lagyan ng boses ang episode","whoAgainText":"Magsisimula ang mga bagong boses sa susunod na episode. Puwede ring lagyan ulit ng boses ang isang ito.","whoPaid":"Mga character ng ElevenLabs: {n}.","whoUndo":"Ibalik sa dati","whoFew":"Iisa lang ang boses sa computer na ito, kaya mas mataas o mas mababa ang pagbasa nito sa mga karakter. Kapag may isa pang boses, mas mag-iiba sila.","whoOwn":"Sariling recording mo ang nasa episode na ito. Ang mga boses sa ibaba ay maririnig simula sa susunod.","whoSingle":"Sa ngayon, ang narrator ang nagbabasa ng lahat ng papel.","whoRoles":"Bigyan ng boses ang mga karakter","voicingAgain":"Nilalagyan ulit ng boses. Nandito pa rin muna ang dating video.","voiceHere":"sa computer na ito","cloud":"mula sa cloud","voiceSelfOnly":"para sa iyo lang","voiceNone":"Wala pang boses sa computer na ito","voiceNoneLang":"Wala pang boses para sa wika ng mga kuwento. Magkakaroon ng subtitle ang mga episode, walang boses.","voiceAdd":"Magdagdag ng boses","voiceGone":"Wala na sa computer na ito ang “{name}”. Pumili ng ibang boses.","voiceMore":{"one":"{count} pang boses","other":"{count} pang boses"},"narrator":"Narrator","narratorSub":"Pindutin ang isang boses para piliin at pakinggan ito.","elevenTitle":"Mga boses sa cloud ng ElevenLabs","elevenAbout":"Gamit ang sarili mong key. Mga 650 character ng plan mo ang nagagamit sa isang episode.","elevenKey":"Magdagdag ng key","elevenCheck":"Suriin","elevenChecking":"Sinusuri…","elevenNoKey":"Wala pang key. Idinadagdag ito sa mga setting ng boses.","elevenOn":"Nakakonekta","elevenLeft":"Natitirang character: {left} sa {limit}","settings":"Settings ng “Feed”","where":"Saan ipapakita","whereMenu":"Lugar sa menu","whereMenuSub":"Sa kaliwa, sa ibaba, o sa Desk lang","newEpisodes":"Mga bagong episode","pace":"Kunan ang susunod","paceNow":"Agad","paceNight":"Bago mag-umaga","paceAsk":"Kapag pinindot","paceNowSub":"Magsisimula ang pagkuha pagkapili mo","paceNightSub":"Sa gabi kumukuha ang computer mo","paceAskSub":"Magsisimula ang pagkuha kapag pinindot mo ang “Kunan”","how":"Paano kukunan","howUsual":"Normal","howDirector":"Direktor","howUsualSub":"Handang itsura at mga eksena, ilang minuto bawat episode","howDirectorSub":"May sariling larawan ang bawat episode. Inaabot ng 10 hanggang 25 minuto at kailangan ng malakas na modelo.","directorPerDay":"Mga episode ng direktor sa isang araw, hanggang","writer":"Sino ang susulat ng script","writerSub":"Modelo mula sa mga setting ng bahay mo","writerSmart":"“Matalino”","writerFast":"“Mabilis”","writerNone":"Wala pang nakakonektang modelo","writerGone":"Hindi na nakakonekta ang “{model}”","writerCloud":"Nasa cloud ang modelo: doon napupunta ang pinili at mga hiling mo","stories":"Mga kuwento","language":"Wika ng mga kuwento","languageSub":"Dito isinusulat, binabasa, at nilalagyan ng titik ang mga kuwento","picture":"Larawan","pictureAny":"Kahit ano","pictureFlat":"Patag","pictureDeep":"May lalim","pictureAnySub":"Salitan ang patag na itsura at ang may lalim","pictureFlatSub":"Mas mabilis kunan","pictureDeepSub":"Lumalakad ang camera sa eksena, mas matagal ang pagkuha","pictureNoDeep":"Hindi gumuguhit ang computer na ito ng itsurang may lalim","looks":"Mga itsura","looksSub":"Pindutin ang itsurang ayaw mong makita","renew":"Kusang dumarating ang mga bagong kuwento","renewSub":"{n} ang mayroon ngayon, bersyon {version}. Kasabay nilang ina-update ang mga tuntunin sa pagsulat ng episode.","renewOff":"Mananatili ang {n} na narito ngayon, bersyon {version}. Darating ang mga bago kasabay ng update ng app.","renewNone":"Mga handang kuwento","roles":"Boses ng mga karakter","rolesEach":"May sariling boses ang bawat isa","rolesEachSub":"Pinipili ng “Feed” ang mga ito ayon sa edad at ugali ng karakter","rolesOneSub":"Ang narrator ang nagbabasa ng lahat ng papel","rolesWho":"Sino ang puwedeng magbasa ng mga karakter","rolesWhere":"Sa tapos nang episode, pinapalitan ang mga boses sa tabi mismo ng video, sa “Sino ang nagbabasa”.","knowsTitle":"Ano ang alam ng “Feed” tungkol sa iyo","knowsWhere":"Nakatago sa bahay mo, sa folder ng “Feed”.","knowsNothing":"Wala pa. Nakikilala ang hilig mo habang nanonood ka.","knowsWishes":"Hiniling mo","knowsSaid":"Sinabi mo","knowsOf":"“{title}”: {text}","memory":"Gamitin ang memorya ng bahay","memorySub":"Halimbawa, na mahal mo ang dagat","memoryCloud":"Nasa cloud ang modelo: kasama sa hiling na ipapadala roon ang mga hilig mo","forget":"Kalimutan","forgetOne":"Kalimutan: {what}","forgetAll":"Kalimutan lahat","forgetAllAsk":"Kalimutan ang lahat tungkol sa panlasa mo?","forgetAllText":"Hindi na ito maibabalik. Kikilalanin ka ulit ng “Feed” mula sa simula.","ready":"Kapag handa na ang episode","announce":"Sabihin nang malakas at magpadala ng notification","announceSub":"Habang bukas ang page ng “Feed”, lalabas lang doon ang episode","keep":"Ilang episode ang itatago","keepSub":"{size} ang nagagamit ngayon. Binubura ang mga lumang video, naiiwan ang kuwento.","spent":"Nagamit: {credits} credit ng ElevenLabs, {tokens} token ng modelo","shareWhat":"Ano ang ipapadala","shareVideo":"Video","shareCard":"Card","shareVideoSub":"Kopyang ipapadala, puwede rin sa mga messaging app","shareCardSub":"Isang larawan: ang frame ng sangandaan at ang pamagat","shareSelfOnly":"Para sa iyo lang ang boses na “{name}”. Mas mabuting palitan ito bago ipadala ang video.","shareRevoice":"Si {name} ang magbasa","shareOwnVoice":"Sa sarili mong boses","shareAsIs":"Ipadala nang ganito","shareLine":"Linya {n} sa {total}","shareSend":"Ipadala","shareTelegram":"Sa Telegram channel","shareWatch":"Page na “Manood at pumili”","shareWatchSub":"Link na tatagal nang 30 araw. Dito darating ang pinili ng mga manonood.","sentTelegram":"Na-publish sa Telegram: {to}","busyNow":"May iba pang ginagawa ngayon: {what}. Subukan ulit mamaya.","failedWork":"Hindi natuloy","tileStart":"Maiikling serye na ikaw ang nagdadala ng kuwento","tileTrial":"Bagong pilot","tileEpisode":"Bagong episode {n}","tileShooting":"Kinukunan","tileFork":"Hinihintay ang pipiliin mo","tileLast":"Episode {n}"},
  "tr": {"appTitle":"Akış","forYou":"Senin için","forYouSub":"Yeni pilot bölümler ve senin dizilerin arka arkaya","whatToWatch":"Ne izlesem","more":"Daha fazla","back":"Geri","close":"Kapat","noAnswer":"“Akış” yanıt vermiyor: {problem}","allowTitle":"“Akış” için iznin gerekiyor","allowText":"İzin verirsen “Akış” hikâyeler yazar, seslendirir ve bölüm hazır olunca haber verir.","allow":"İzin ver","afterAllow":"İzin verince görünür","connect":"Bağla","percent":"%{n}","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Oynat","playerPause":"Duraklat","playerSeek":"Videodaki konum","playerMute":"Sesi kapat","playerUnmute":"Sesi aç","playerMine":"SENİN SEÇİMİN","playerArchived":"Yer kaplamasın diye video silindi. Hikâye bu bölümü hatırlıyor.","playerBroken":"Video açılmadı","reelUp":"Önceki video","reelDown":"Sonraki video","like":"Beğendim","dislike":"Bana göre değil","share":"Paylaş","whyNot":"Neyi beğenmedin?","recall":"Seçimin: {mark} {title}","youChose":"“{title}” seçtin","votes":"Bağlantıdan seçilenler: ① {a}, ② {b}","episodeN":"{n}. bölüm","episodeOf":"{n}. bölüm, toplam {of}","lookFlat":"Görünüm “{name}”","lookDeep":"Derinlikli görünüm “{name}”","readBy":"Okuyan: {name}","readNobody":"Sessiz","pickUnlike":"Rastgele seçildi, yanındakilere benzemiyor","pickNear":"Beğendiklerine benziyor","pickBeside":"Zevkine yakın ama yeni bir türde","pickFar":"Değişiklik olsun diye bambaşka bir şey","toSeries":"Diziyi aç","wishLabel":"Sonraki bölüm için dilek","wishFor":"{n}. bölüm için dilek","wishHint":"Varsa bir dileğin","wishSend":"Dileği gönder","wishTaken":"Not aldım: “{text}”","setTitle":"Sana göre seçiyorum","setOther":"Diğer hikâyeler","fiveMore":"Beş pilot bölüm daha","rowShooting":"çekiliyor","rowFirst":"sıradaki","rowLiked":"beğenildi","rowDisliked":"bana göre değil","rowDropped":"kaldırıldı","rowOpen":"Pilot {n}","rowPicking":"seçiliyor","tapFirst":"Sıradaki bu olsun","pathTitle":"Senin yolun","rowChoice":"seçim ileride","rowAfterChoice":"seçiminden sonra","rowQueued":"sırada","rowNight":"sabaha","rowFailed":"olmadı","rowModel":"model gerekiyor","rowAsk":"çekime hazır","rowFinale":"Final","guessed":"{total} tahminden {right} doğru","nextShooting":"{n}. bölüm çekiliyor","nextQueued":"{n}. bölüm sırada","nextNight":"{n}. bölüm sabaha hazır olur","nextNightText":"Bilgisayarın onu gece çeker.","nextFailed":"{n}. bölüm olmadı","nextBusy":"Önce “{what}” bitecek.","nextAfterChoice":"{n}. bölümdeki seçiminle başlar.","nextNeedsModel":"Devamını bir model yazar. Henüz bağlı değil.","nextPicked":"“{title}” seçtin. Bundan ne çıkacağını bölüm gösterecek.","toFork":"Yol ayrımına git","shootNext":"{n}. bölümü çek","shootNow":"Şimdi çek","again":"Tekrar dene","paceTick":"Sonrakini hemen çek","choicePast":"Hikâye çoktan ilerledi, seçim olduğu gibi kalıyor.","seasonOver":"Sezon bitti","seasonText":"Sırada aynı dünya ve yeni bir gizem var.","seasonNext":"Sonraki sezon","stepScript":"Senaryo yazılıyor","stepVoice":"Seslendiriliyor","stepPicture":"Kareler çiziliyor","stepCheck":"Kontrol ediliyor","makingNext":"“{title}”, {n}. bölüm","makingVoice":"Bölüm yeniden seslendiriliyor","makingLeave":"Çıkabilirsin, bölüm kendiliğinden buraya gelir.","stop":"Durdur","stopping":"Durduruluyor…","following":"Ardından","choosing":"Sonraki hikâye seçiliyor","haltedFailed":"Çekim olmadı","haltedStopped":"Çekim durduruldu","goOn":"Çekime devam et","dry":"Hazır hikâyeler bitti","dryNoModel":"Yenilerini bir model uydurur. Henüz bağlı değil.","dryLater":"Şimdilik yeni bir şey çıkmadı. Biraz sonra tekrar dene.","pickTitle":"Sana göre hikâyeler seçeyim mi?","pickText":"Farklı türlerde beş kısa pilot bölüm çekeceğim. Neyi sevdiğin onlardan anlaşılacak.","pickStart":"Başla","unseenTitle":"Yukarıda izlemediklerin var","unseenText":"Bunları izleyince sonraki pilot bölüm başlar.","unseenWatch":"İzle","overTitle":"Hangisiyle devam edelim?","overText":"Bu hikâyeler seni sardı. Birini aç, devam etsin.","overNone":"Henüz saran olmadı","overNoneText":"Başka türler ve görünümler denerim. Ya da senin fikrini çekeriz.","ownIdea":"Kendi fikrin","ownIdeaHint":"Fikrin: saatlerin geriye işlediği bir deniz feneri","ownShoot":"Kendi fikrini çek","mine":"Dizilerim","mineEmpty":"Seçim yaptığın ya da kendi fikrini verdiğin diziler burada görünür.","mineTrials":"Pilot bölümler","stateFresh":"yeni bölüm","stateAt":"{n}. bölüm, toplam {of}","stateNone":"henüz bölüm yok","stateShooting":"{n}. bölüm çekiliyor","stateQueued":"{n}. bölüm sırada","stateNight":"{n}. bölüm sabaha","stateFailed":"{n}. bölüm olmadı","stateSeason":"sezon bitti","stateChoice":"seçimini bekliyor","drop":"Kaldır","dropSeries":"Diziyi kaldır","dropOne":"“{title}” dizisini kaldır","dropAsk":"“{title}” kaldırılsın mı?","dropText":"Bölümler diskten kalıcı olarak silinir. Neyi sevdiğini “Akış” unutmaz.","whoTitle":"Kim okuyor","whoLoading":"Sesleri dinliyorum…","whoHear":"Dinle: {name}","whoOther":"Başka ses","whoPick":"Seç","whoNarrator":"Anlatıcının sesiyle","whoAuto":"Otomatik seç","whoAgain":"Bölümü yeniden seslendir","whoVoiceIt":"Bölümü seslendir","whoAgainText":"Yeni sesler sonraki bölümden başlar. Bu bölüm de yeniden seslendirilebilir.","whoPaid":"ElevenLabs karakteri: {n}.","whoUndo":"Eski hâline getir","whoFew":"Bu bilgisayarda tek ses var, bu yüzden karakterleri daha ince ve daha kalın okuyor. Bir ses daha olursa birbirlerinden daha çok ayrılırlar.","whoOwn":"Bu bölümde senin kaydın var. Aşağıdaki sesler sonraki bölümden başlar.","whoSingle":"Şu anda bütün rolleri anlatıcı okuyor.","whoRoles":"Karakterlere ses ver","voicingAgain":"Yeniden seslendiriliyor. Önceki video bu sırada yerinde.","voiceHere":"bu bilgisayarda","cloud":"buluttan","voiceSelfOnly":"yalnızca kişisel kullanım","voiceNone":"Bu bilgisayarda henüz ses yok","voiceNoneLang":"Hikâyelerin dilinde henüz ses yok. Bölümler altyazılı ve sessiz olur.","voiceAdd":"Ses ekle","voiceGone":"“{name}” artık bu bilgisayarda yok. Başka bir ses seç.","voiceMore":{"one":"{count} ses daha","other":"{count} ses daha"},"narrator":"Anlatıcı","narratorSub":"Seçmek ve dinlemek için bir sese dokun.","elevenTitle":"ElevenLabs bulut sesleri","elevenAbout":"Kendi anahtarınla. Bir bölüm planından yaklaşık 650 karakter harcar.","elevenKey":"Anahtar ekle","elevenCheck":"Kontrol et","elevenChecking":"Kontrol ediliyor…","elevenNoKey":"Henüz anahtar yok. Ses ayarlarından eklenir.","elevenOn":"Bağlı","elevenLeft":"Kalan karakter: {left} / {limit}","settings":"“Akış” ayarları","where":"Nerede görünsün","whereMenu":"Menüdeki yeri","whereMenuSub":"Solda, altta ya da yalnızca ana ekranda","newEpisodes":"Yeni bölümler","pace":"Sonrakini çek","paceNow":"Hemen","paceNight":"Sabaha","paceAsk":"Düğmeyle","paceNowSub":"Çekim seçiminden hemen sonra başlar","paceNightSub":"Bilgisayarın gece çeker","paceAskSub":"Çekim “Çek” düğmesine basınca başlar","how":"Nasıl çekilsin","howUsual":"Normal","howDirector":"Yönetmen","howUsualSub":"Hazır görünümler ve sahneler, bölüm başına birkaç dakika","howDirectorSub":"Her bölümün kendi görüntüsü olur. 10 ile 25 dakika sürer, güçlü bir model ister.","directorPerDay":"Günde en fazla yönetmen bölümü","writer":"Senaryoyu kim yazsın","writerSub":"Evinin ayarlarındaki bir model","writerSmart":"“Akıllı”","writerFast":"“Hızlı”","writerNone":"Henüz bağlı model yok","writerGone":"“{model}” artık bağlı değil","writerCloud":"Model bulutta: seçimin ve dileklerin oraya gider","stories":"Hikâyeler","language":"Hikâyelerin dili","languageSub":"Metin, seslendirme ve yazılar bu dilde olur","picture":"Görüntü","pictureAny":"Fark etmez","pictureFlat":"Düz","pictureDeep":"Derinlikli","pictureAnySub":"Düz ve derinlikli görünümler karışık","pictureFlatSub":"Daha çabuk çekilir","pictureDeepSub":"Kamera sahnede dolaşır, çekim daha uzun sürer","pictureNoDeep":"Bu bilgisayar derinlikli görünümleri çizmiyor","looks":"Görünümler","looksSub":"Görmek istemediğin görünüme dokun","renew":"Yeni hikâyeler kendiliğinden gelir","renewSub":"Şu an {n} hikâye var, sürüm {version}. Onlarla birlikte bölümlerin yazıldığı kurallar da yenilenir.","renewOff":"Şu anki {n} hikâye kalır, sürüm {version}. Yenileri uygulama güncellemesiyle gelir.","renewNone":"Hazır hikâyeler","roles":"Karakterlerin sesleri","rolesEach":"Herkesin kendi sesi var","rolesEachSub":"“Akış” onları karakterin yaşına ve huyuna göre seçer","rolesOneSub":"Bütün rolleri anlatıcı okur","rolesWho":"Karakterleri kim okuyabilir","rolesWhere":"Biten bir bölümde sesler videonun yanındaki “Kim okuyor” bölümünden değişir.","knowsTitle":"“Akış” senin hakkında ne biliyor","knowsWhere":"Evinde, “Akış” klasöründe durur.","knowsNothing":"Henüz hiçbir şey. Zevkin sen izledikçe ortaya çıkar.","knowsWishes":"İstediklerin","knowsSaid":"Söylediklerin","knowsOf":"“{title}”: {text}","memory":"Evin belleğini kullan","memorySub":"Örneğin denizi sevdiğini","memoryCloud":"Model bulutta: ilgi alanların istekle birlikte oraya gider","forget":"Unut","forgetOne":"Unut: {what}","forgetAll":"Her şeyi unut","forgetAllAsk":"Zevkinle ilgili her şey unutulsun mu?","forgetAllText":"Geri alınamaz. “Akış” seni baştan tanımaya başlar.","ready":"Bölüm hazır olunca","announce":"Sesli söyle ve bildirim gönder","announceSub":"“Akış” sayfası açıkken bölüm orada kendiliğinden görünür","keep":"Kaç bölüm saklansın","keepSub":"Şu an {size} yer kaplıyor. Eski videolar silinir, hikâye kalır.","spent":"Harcanan: {credits} ElevenLabs kredisi, {tokens} model jetonu","shareWhat":"Ne gönderilsin","shareVideo":"Video","shareCard":"Kart","shareVideoSub":"Göndermek için bir kopya, mesajlaşma uygulamalarına da uyar","shareCardSub":"Tek resim: yol ayrımı karesi ve başlık","shareSelfOnly":"“{name}” sesi yalnızca kişisel kullanım için. Videoyu göndermeden önce değiştirmek daha iyi.","shareRevoice":"{name} okusun","shareOwnVoice":"Kendi sesinle","shareAsIs":"Olduğu gibi gönder","shareLine":"Replik {n}/{total}","shareSend":"Gönder","shareTelegram":"Telegram kanalına","shareWatch":"“İzle ve seç” sayfası","shareWatchSub":"30 günlük bir bağlantı. İzleyenlerin seçimi buraya gelir.","sentTelegram":"Telegram’da yayımlandı: {to}","busyNow":"Şu an başka bir iş sürüyor: {what}. Biraz sonra tekrar dene.","failedWork":"Olmadı","tileStart":"Hikâyeyi senin yönettiğin kısa diziler","tileTrial":"Yeni pilot bölüm","tileEpisode":"Yeni: {n}. bölüm","tileShooting":"Çekiliyor","tileFork":"Seçimini bekliyor","tileLast":"{n}. bölüm"},
  "uk": {"appTitle":"Стрічка","forYou":"Для вас","forYouSub":"Нові проби й ваші серіали поспіль","whatToWatch":"Що подивитися","more":"Ще","back":"Назад","close":"Закрити","noAnswer":"«Стрічка» не відповідає: {problem}","allowTitle":"«Стрічці» потрібен ваш дозвіл","allowText":"З ним вона пише історії, озвучує їх і повідомляє, що серія готова.","allow":"Дозволити","afterAllow":"З’явиться після дозволу","connect":"Підключити","percent":"{n}%","sizeMb":"{n} МБ","sizeGb":"{n} ГБ","playerPlay":"Дивитися","playerPause":"Пауза","playerSeek":"Перемотування","playerMute":"Вимкнути звук","playerUnmute":"Увімкнути звук","playerMine":"ВАШ ВИБІР","playerArchived":"Ролик видалено, щоб не займати місце. Історія цю серію пам’ятає.","playerBroken":"Ролик не відкрився","reelUp":"Попередній ролик","reelDown":"Наступний ролик","like":"Подобається","dislike":"Не те","share":"Поділитися","whyNot":"Що не те?","recall":"Ви обрали {mark} {title}","youChose":"Ви обрали «{title}»","votes":"За посиланням обрали: ① {a}, ② {b}","episodeN":"Серія {n}","episodeOf":"Серія {n} з {of}","lookFlat":"Стиль «{name}»","lookDeep":"Об’ємний стиль «{name}»","readBy":"Читає {name}","readNobody":"Без озвучення","pickUnlike":"Взято навмання, несхожа на сусідні","pickNear":"Схожа на те, що вам сподобалося","pickBeside":"Поруч із вашим смаком, але в новому жанрі","pickFar":"Зовсім про інше, для різноманіття","toSeries":"Відкрити серіал","wishLabel":"Побажання до наступної серії","wishFor":"Побажання до серії {n}","wishHint":"Побажання, якщо є","wishSend":"Надіслати побажання","wishTaken":"Врахую: «{text}»","setTitle":"Добираю для вас","setOther":"Інші історії","fiveMore":"Ще п’ять проб","rowShooting":"знімається","rowFirst":"наступна","rowLiked":"сподобалася","rowDisliked":"не те","rowDropped":"прибрано","rowOpen":"Проба {n}","rowPicking":"добираю","tapFirst":"Зняти наступною","pathTitle":"Ваш шлях","rowChoice":"вибір попереду","rowAfterChoice":"після вибору","rowQueued":"у черзі","rowNight":"до ранку","rowFailed":"не вийшла","rowModel":"потрібна модель","rowAsk":"можна знімати","rowFinale":"Фінал","guessed":"Вгадано {right} з {total}","nextShooting":"Знімаю серію {n}","nextQueued":"Серія {n} у черзі","nextNight":"Серія {n} буде до ранку","nextNightText":"Комп’ютер зніме її вночі.","nextFailed":"Серія {n} не вийшла","nextBusy":"Спершу закінчу «{what}».","nextAfterChoice":"Вона почнеться з вашого вибору в серії {n}.","nextNeedsModel":"Продовження пише модель. Її ще не підключено.","nextPicked":"Ви обрали «{title}». Що з цього вийде, покаже серія.","toFork":"До розвилки","shootNext":"Зняти серію {n}","shootNow":"Зняти зараз","again":"Спробувати ще раз","paceTick":"Знімати наступну одразу","choicePast":"Історія вже пішла далі, вибір лишається той самий.","seasonOver":"Сезон завершено","seasonText":"Далі той самий світ і нова загадка.","seasonNext":"Наступний сезон","stepScript":"Пишу сценарій","stepVoice":"Озвучую","stepPicture":"Малюю кадри","stepCheck":"Перевіряю","makingNext":"«{title}», серія {n}","makingVoice":"Озвучую серію заново","makingLeave":"Можна піти, серія прийде сюди сама.","stop":"Зупинити","stopping":"Зупиняю…","following":"Далі","choosing":"Добираю наступну історію","haltedFailed":"Зняти не вийшло","haltedStopped":"Знімання зупинено","goOn":"Знімати далі","dry":"Готові історії закінчилися","dryNoModel":"Нові вигадує модель. Її ще не підключено.","dryLater":"Нових поки не вигадалося. Спробуйте трохи пізніше.","pickTitle":"Дібрати історії для вас?","pickText":"Зніму п’ять коротких проб у різних жанрах. З них стане видно, що вам подобається.","pickStart":"Почати добір","unseenTitle":"Вище є непереглянуте","unseenText":"Наступна проба почнеться, коли ви подивитеся ці.","unseenWatch":"Дивитися","overTitle":"Що продовжимо?","overText":"Ці історії вас зачепили. Відкрийте будь-яку, і вона піде далі.","overNone":"Поки повз","overNoneText":"Візьму інші жанри й стилі. Або знімемо за вашою ідеєю.","ownIdea":"Своя ідея","ownIdeaHint":"Своя ідея: маяк, де годинники йдуть назад","ownShoot":"Зняти за своєю ідеєю","mine":"Мої серіали","mineEmpty":"Тут з’являться серіали, де ви зробили вибір або дали свою ідею.","mineTrials":"Проби","stateFresh":"нова серія","stateAt":"серія {n} з {of}","stateNone":"серій ще немає","stateShooting":"знімається серія {n}","stateQueued":"серія {n} у черзі","stateNight":"серія {n} до ранку","stateFailed":"серія {n} не вийшла","stateSeason":"сезон завершено","stateChoice":"чекає на ваш вибір","drop":"Прибрати","dropSeries":"Прибрати серіал","dropOne":"Прибрати «{title}»","dropAsk":"Прибрати «{title}»?","dropText":"Серії видаляться з диска, повернути їх не можна. Що вам подобається, «Стрічка» запам’ятає.","whoTitle":"Хто читає","whoLoading":"Слухаю голоси…","whoHear":"Послухати: {name}","whoOther":"Інший голос","whoPick":"Вибрати","whoNarrator":"Голосом оповідача","whoAuto":"Підібрати автоматично","whoAgain":"Озвучити серію заново","whoVoiceIt":"Озвучити серію","whoAgainText":"Нові голоси зазвучать із наступної серії. Цю теж можна озвучити заново.","whoPaid":"Символів ElevenLabs: {n}.","whoUndo":"Повернути як було","whoFew":"На комп’ютері один голос, тому героїв він читає вище й нижче. Ще з одним голосом вони різнитимуться сильніше.","whoOwn":"У цій серії звучить ваш запис. Голоси нижче зазвучать із наступної.","whoSingle":"Зараз усі ролі читає оповідач.","whoRoles":"Дати героям голоси","voicingAgain":"Озвучую заново. Попередній ролик поки на місці.","voiceHere":"на цьому комп’ютері","cloud":"із хмари","voiceSelfOnly":"лише для себе","voiceNone":"На цьому комп’ютері ще немає голосів","voiceNoneLang":"Голосу мовою історій поки немає. Серії будуть із субтитрами, без озвучення.","voiceAdd":"Додати голос","voiceGone":"«{name}» на цьому комп’ютері більше немає. Виберіть інший голос.","voiceMore":{"one":"ще {count} голос","few":"ще {count} голоси","many":"ще {count} голосів"},"narrator":"Оповідач","narratorSub":"Натисніть на голос, щоб вибрати його й почути.","elevenTitle":"Хмарні голоси ElevenLabs","elevenAbout":"За вашим ключем. Одна серія витрачає близько 650 символів тарифу.","elevenKey":"Додати ключ","elevenCheck":"Перевірити","elevenChecking":"Перевіряю…","elevenNoKey":"Ключа поки немає. Він додається в налаштуваннях голосу.","elevenOn":"Підключено","elevenLeft":"Лишилося символів: {left} з {limit}","settings":"Налаштування «Стрічки»","where":"Де показувати","whereMenu":"Місце в меню","whereMenuSub":"Ліворуч, унизу або лише на головному екрані","newEpisodes":"Нові серії","pace":"Знімати наступну","paceNow":"Одразу","paceNight":"До ранку","paceAsk":"За кнопкою","paceNowSub":"Знімання починається одразу після вашого вибору","paceNightSub":"Комп’ютер знімає вночі","paceAskSub":"Знімання починається, коли ви натиснете «Зняти»","how":"Як знімати","howUsual":"Звичайний","howDirector":"Режисер","howUsualSub":"Готові стилі й сцени, кілька хвилин на серію","howDirectorSub":"Своя картинка в кожній серії. Від 10 до 25 хвилин, потрібна сильна модель.","directorPerDay":"Серій режисера на день, не більше","writer":"Хто пише сценарій","writerSub":"Модель із налаштувань дому","writerSmart":"«Розумна»","writerFast":"«Швидка»","writerNone":"Модель ще не підключено","writerGone":"«{model}» більше не підключена","writerCloud":"Модель у хмарі: туди йдуть ваш вибір і побажання","stories":"Історії","language":"Мова історій","languageSub":"Нею пишуть, читають і малюють написи","picture":"Картинка","pictureAny":"Будь-яка","pictureFlat":"Пласка","pictureDeep":"Об’ємна","pictureAnySub":"Пласкі й об’ємні стилі впереміш","pictureFlatSub":"Знімається швидше","pictureDeepSub":"Камера ходить сценою, знімання довше","pictureNoDeep":"Об’ємні стилі цей комп’ютер не малює","looks":"Стилі","looksSub":"Натисніть на стиль, який не хочете бачити","renew":"Нові історії приходять самі","renewSub":"Зараз їх {n}, версія {version}. Разом із ними оновлюються правила, за якими пишуться серії.","renewOff":"Лишаються ті {n}, що є, версія {version}. Нові прийдуть з оновленням додатка.","renewNone":"Готові історії","roles":"Голоси героїв","rolesEach":"У кожного свій голос","rolesEachSub":"«Стрічка» добирає їх за віком і характером героя","rolesOneSub":"Усі ролі читає оповідач","rolesWho":"Хто може читати героїв","rolesWhere":"У готовій серії голоси змінюються просто біля ролика, у «Хто читає».","knowsTitle":"Що «Стрічка» про вас знає","knowsWhere":"Зберігається у вас удома, у теці «Стрічки».","knowsNothing":"Поки нічого. Смак складається, поки ви дивитеся.","knowsWishes":"Ви просили","knowsSaid":"Ви казали","knowsOf":"«{title}»: {text}","memory":"Зважати на пам’ять дому","memorySub":"Наприклад, що ви любите море","memoryCloud":"Модель у хмарі: ваші інтереси підуть туди разом із запитом","forget":"Забути","forgetOne":"Забути: {what}","forgetAll":"Забути все","forgetAllAsk":"Забути все про ваш смак?","forgetAllText":"Повернути не можна. «Стрічка» почне пізнавати вас заново.","ready":"Коли серія готова","announce":"Сказати голосом і надіслати сповіщення","announceSub":"Поки сторінка «Стрічки» відкрита, серія просто з’являється на ній","keep":"Скільки серій зберігати","keepSub":"Зараз зайнято {size}. Старі ролики видаляються, історія лишається.","spent":"Витрачено: кредитів ElevenLabs {credits}, токенів моделі {tokens}","shareWhat":"Що надіслати","shareVideo":"Відео","shareCard":"Картка","shareVideoSub":"Копія для надсилання, підходить і месенджерам","shareCardSub":"Одна картинка: кадр із розвилкою й назва","shareSelfOnly":"Голос «{name}» дозволений лише для себе. Перед надсиланням його краще замінити.","shareRevoice":"Нехай читає {name}","shareOwnVoice":"Своїм голосом","shareAsIs":"Надіслати як є","shareLine":"Репліка {n} з {total}","shareSend":"Надіслати","shareTelegram":"У Telegram-канал","shareWatch":"Сторінка «Дивись і обирай»","shareWatchSub":"Посилання на 30 днів. Вибір глядачів прийде сюди.","sentTelegram":"Опубліковано в Telegram: {to}","busyNow":"Зараз триває інша робота: {what}. Спробуйте трохи пізніше.","failedWork":"Не вийшло","tileStart":"Короткі серіали, де сюжет ведете ви","tileTrial":"Нова проба","tileEpisode":"Нова серія {n}","tileShooting":"Знімається","tileFork":"Чекає на ваш вибір","tileLast":"Серія {n}"},
  "ur": {"appTitle":"فیڈ","forYou":"آپ کے لیے","forYouSub":"نئی پائلٹ قسطیں اور آپ کی سیریز ایک کے بعد ایک","whatToWatch":"کیا دیکھیں","more":"مزید","back":"واپس","close":"بند کریں","noAnswer":"”فیڈ“ جواب نہیں دے رہی: {problem}","allowTitle":"”فیڈ“ کو آپ کی اجازت چاہیے","allowText":"اجازت ملنے پر ”فیڈ“ کہانیاں لکھتی ہے، انہیں آواز دیتی ہے اور قسط تیار ہونے پر بتاتی ہے۔","allow":"اجازت دیں","afterAllow":"اجازت دینے کے بعد نظر آئے گا","connect":"جوڑیں","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"چلائیں","playerPause":"روکیں","playerSeek":"ویڈیو میں مقام","playerMute":"آواز بند کریں","playerUnmute":"آواز چالو کریں","playerMine":"آپ کا انتخاب","playerArchived":"جگہ بچانے کے لیے ویڈیو ہٹا دی گئی۔ کہانی کو یہ قسط یاد ہے۔","playerBroken":"ویڈیو نہیں کھلی","reelUp":"پچھلی ویڈیو","reelDown":"اگلی ویڈیو","like":"پسند","dislike":"میرے لیے نہیں","share":"شیئر کریں","whyNot":"کیا اچھا نہیں لگا؟","recall":"آپ نے چنا {mark} {title}","youChose":"آپ نے ”{title}“ چنا","votes":"لنک سے چنا گیا: ① {a}، ② {b}","episodeN":"قسط {n}","episodeOf":"قسط {n} از {of}","lookFlat":"انداز ”{name}“","lookDeep":"گہرائی والا انداز ”{name}“","readBy":"{name} پڑھ رہا ہے","readNobody":"بغیر آواز","pickUnlike":"یوں ہی چنی گئی، آس پاس والیوں سے الگ","pickNear":"آپ کی پسند سے ملتی جلتی","pickBeside":"آپ کی پسند کے قریب، مگر نئی صنف میں","pickFar":"بالکل الگ چیز، تبدیلی کے لیے","toSeries":"سیریز کھولیں","wishLabel":"اگلی قسط کے لیے خواہش","wishFor":"قسط {n} کے لیے خواہش","wishHint":"کوئی خواہش ہو تو لکھیں","wishSend":"خواہش بھیجیں","wishTaken":"نوٹ کر لیا: ”{text}“","setTitle":"آپ کے لیے چنا جا رہا ہے","setOther":"دوسری کہانیاں","fiveMore":"پانچ اور پائلٹ قسطیں","rowShooting":"بن رہی ہے","rowFirst":"اگلی","rowLiked":"پسند آئی","rowDisliked":"میرے لیے نہیں","rowDropped":"ہٹا دی گئی","rowOpen":"پائلٹ {n}","rowPicking":"چنی جا رہی ہے","tapFirst":"پہلے یہ بنائیں","pathTitle":"آپ کی راہ","rowChoice":"آپ کا انتخاب آگے ہے","rowAfterChoice":"آپ کے انتخاب کے بعد","rowQueued":"قطار میں","rowNight":"صبح تک","rowFailed":"نہیں بن سکی","rowModel":"ماڈل چاہیے","rowAsk":"بنانے کے لیے تیار","rowFinale":"آخری قسط","guessed":"{total} میں سے {right} صحیح اندازے","nextShooting":"قسط {n} بن رہی ہے","nextQueued":"قسط {n} قطار میں ہے","nextNight":"قسط {n} صبح تک آ جائے گی","nextNightText":"آپ کا کمپیوٹر اسے رات کو بنائے گا۔","nextFailed":"قسط {n} نہیں بن سکی","nextBusy":"پہلے ”{what}“ مکمل ہو گی۔","nextAfterChoice":"یہ قسط {n} میں آپ کے انتخاب سے شروع ہو گی۔","nextNeedsModel":"آگے کی کہانی ماڈل لکھتا ہے۔ وہ ابھی جڑا نہیں ہے۔","nextPicked":"آپ نے ”{title}“ چنا۔ اس کا نتیجہ قسط دکھائے گی۔","toFork":"دوراہے پر جائیں","shootNext":"قسط {n} بنائیں","shootNow":"ابھی بنائیں","again":"دوبارہ کوشش کریں","paceTick":"اگلی فوراً بنائیں","choicePast":"کہانی آگے بڑھ چکی ہے، انتخاب وہی رہے گا۔","seasonOver":"سیزن ختم","seasonText":"آگے وہی دنیا اور ایک نیا راز ہے۔","seasonNext":"اگلا سیزن","stepScript":"اسکرپٹ لکھا جا رہا ہے","stepVoice":"آواز دی جا رہی ہے","stepPicture":"فریم بن رہے ہیں","stepCheck":"جانچ ہو رہی ہے","makingNext":"”{title}“، قسط {n}","makingVoice":"قسط کو دوبارہ آواز دی جا رہی ہے","makingLeave":"آپ جا سکتے ہیں، قسط خود یہاں آ جائے گی۔","stop":"روکیں","stopping":"روکا جا رہا ہے…","following":"اس کے بعد","choosing":"اگلی کہانی چنی جا رہی ہے","haltedFailed":"قسط نہیں بن سکی","haltedStopped":"کام روک دیا گیا ہے","goOn":"کام جاری رکھیں","dry":"تیار کہانیاں ختم ہو گئیں","dryNoModel":"نئی کہانیاں ماڈل سوچتا ہے۔ وہ ابھی جڑا نہیں ہے۔","dryLater":"ابھی کوئی نئی کہانی نہیں سوجھی۔ تھوڑی دیر بعد کوشش کریں۔","pickTitle":"آپ کے لیے کہانیاں چنیں؟","pickText":"الگ الگ صنفوں کی پانچ چھوٹی پائلٹ قسطیں بنیں گی۔ ان سے پتا چلے گا کہ آپ کو کیا پسند ہے۔","pickStart":"شروع کریں","unseenTitle":"اوپر کچھ ان دیکھا ہے","unseenText":"انہیں دیکھنے کے بعد اگلی پائلٹ قسط شروع ہو گی۔","unseenWatch":"دیکھیں","overTitle":"کسے آگے بڑھائیں؟","overText":"یہ کہانیاں آپ کو بھا گئیں۔ کوئی بھی کھولیں، وہ آگے بڑھے گی۔","overNone":"ابھی کچھ جچا نہیں","overNoneText":"اب دوسری صنفیں اور انداز آئیں گے۔ یا آپ کے خیال پر قسط بنائیں۔","ownIdea":"اپنا خیال","ownIdeaHint":"آپ کا خیال: ایک لائٹ ہاؤس جہاں گھڑیاں الٹی چلتی ہیں","ownShoot":"اپنے خیال پر بنائیں","mine":"میری سیریز","mineEmpty":"یہاں وہ سیریز نظر آئیں گی جن میں آپ نے انتخاب کیا یا اپنا خیال دیا۔","mineTrials":"پائلٹ قسطیں","stateFresh":"نئی قسط","stateAt":"قسط {n} از {of}","stateNone":"ابھی کوئی قسط نہیں","stateShooting":"قسط {n} بن رہی ہے","stateQueued":"قسط {n} قطار میں","stateNight":"قسط {n} صبح تک","stateFailed":"قسط {n} نہیں بن سکی","stateSeason":"سیزن ختم","stateChoice":"آپ کے انتخاب کا انتظار","drop":"ہٹائیں","dropSeries":"سیریز ہٹائیں","dropOne":"”{title}“ ہٹائیں","dropAsk":"”{title}“ ہٹائیں؟","dropText":"قسطیں ڈسک سے ہمیشہ کے لیے ہٹ جائیں گی۔ آپ کو کیا پسند ہے، ”فیڈ“ یاد رکھے گی۔","whoTitle":"کون پڑھتا ہے","whoLoading":"آوازیں سنی جا رہی ہیں…","whoHear":"سنیں: {name}","whoOther":"دوسری آواز","whoPick":"چنیں","whoNarrator":"راوی کی آواز میں","whoAuto":"خود بخود چنیں","whoAgain":"قسط کو دوبارہ آواز دیں","whoVoiceIt":"قسط کو آواز دیں","whoAgainText":"نئی آوازیں اگلی قسط سے شروع ہوں گی۔ اسے بھی دوبارہ آواز دی جا سکتی ہے۔","whoPaid":"ElevenLabs کے حروف: {n}۔","whoUndo":"پہلے جیسا کریں","whoFew":"اس کمپیوٹر پر ایک ہی آواز ہے، اس لیے وہ کرداروں کو باریک اور بھاری آواز میں پڑھتی ہے۔ ایک اور آواز ہو تو وہ زیادہ الگ لگیں گے۔","whoOwn":"اس قسط میں آپ کی ریکارڈنگ ہے۔ نیچے کی آوازیں اگلی قسط سے سنائی دیں گی۔","whoSingle":"ابھی سارے کردار راوی پڑھتا ہے۔","whoRoles":"کرداروں کو آواز دیں","voicingAgain":"دوبارہ آواز دی جا رہی ہے۔ تب تک پرانی ویڈیو یہیں ہے۔","voiceHere":"اس کمپیوٹر پر","cloud":"کلاؤڈ سے","voiceSelfOnly":"صرف اپنے لیے","voiceNone":"اس کمپیوٹر پر ابھی کوئی آواز نہیں","voiceNoneLang":"کہانیوں کی زبان کے لیے ابھی کوئی آواز نہیں۔ قسطوں میں سب ٹائٹل ہوں گے، آواز نہیں۔","voiceAdd":"آواز شامل کریں","voiceGone":"”{name}“ اب اس کمپیوٹر پر نہیں ہے۔ کوئی اور آواز چنیں۔","voiceMore":{"one":"{count} اور آواز","other":"{count} اور آوازیں"},"narrator":"راوی","narratorSub":"کسی آواز کو چننے اور سننے کے لیے اس پر ٹیپ کریں۔","elevenTitle":"ElevenLabs کی کلاؤڈ آوازیں","elevenAbout":"آپ کی اپنی کلید سے۔ ایک قسط میں پلان کے تقریباً 650 حروف لگتے ہیں۔","elevenKey":"کلید شامل کریں","elevenCheck":"جانچیں","elevenChecking":"جانچ ہو رہی ہے…","elevenNoKey":"ابھی کلید نہیں ہے۔ اسے آواز کی ترتیبات میں شامل کیا جاتا ہے۔","elevenOn":"جڑی ہوئی ہیں","elevenLeft":"باقی حروف: {limit} میں سے {left}","settings":"”فیڈ“ کی ترتیبات","where":"کہاں دکھائیں","whereMenu":"مینو میں جگہ","whereMenuSub":"ایک طرف، نیچے یا صرف ڈیسک پر","newEpisodes":"نئی قسطیں","pace":"اگلی بنائیں","paceNow":"فوراً","paceNight":"صبح تک","paceAsk":"بٹن دبانے پر","paceNowSub":"آپ کے انتخاب کے فوراً بعد کام شروع ہوتا ہے","paceNightSub":"آپ کا کمپیوٹر رات کو بناتا ہے","paceAskSub":"جب آپ ”بنائیں“ دباتے ہیں تب کام شروع ہوتا ہے","how":"کیسے بنائیں","howUsual":"عام","howDirector":"ڈائریکٹر","howUsualSub":"تیار انداز اور مناظر، ایک قسط چند منٹ میں","howDirectorSub":"ہر قسط کی اپنی تصویر ہوتی ہے۔ 10 سے 25 منٹ لگتے ہیں، مضبوط ماڈل چاہیے۔","directorPerDay":"روزانہ ڈائریکٹر کی قسطیں، زیادہ سے زیادہ","writer":"اسکرپٹ کون لکھے","writerSub":"آپ کے گھر کی ترتیبات کا ایک ماڈل","writerSmart":"”سمجھدار“","writerFast":"”تیز“","writerNone":"ابھی کوئی ماڈل جڑا نہیں ہے","writerGone":"”{model}“ اب جڑا نہیں ہے","writerCloud":"ماڈل کلاؤڈ میں ہے: آپ کا انتخاب اور خواہشیں وہاں جاتی ہیں","stories":"کہانیاں","language":"کہانیوں کی زبان","languageSub":"لکھائی، آواز اور تصویر پر تحریر اسی زبان میں ہوتی ہے","picture":"تصویر","pictureAny":"کوئی بھی","pictureFlat":"سپاٹ","pictureDeep":"گہرائی والی","pictureAnySub":"سپاٹ اور گہرائی والے انداز باری باری","pictureFlatSub":"جلدی بنتی ہے","pictureDeepSub":"کیمرا منظر میں چلتا ہے، بنانے میں زیادہ وقت لگتا ہے","pictureNoDeep":"یہ کمپیوٹر گہرائی والے انداز نہیں بنا سکتا","looks":"انداز","looksSub":"جو انداز نہیں دیکھنا چاہتے، اس پر ٹیپ کریں","renew":"نئی کہانیاں خود آ جاتی ہیں","renewSub":"اس وقت {n} ہیں، ورژن {version}۔ ان کے ساتھ قسطیں لکھنے کے اصول بھی اپ ڈیٹ ہوتے ہیں۔","renewOff":"ابھی کی {n} ہی رہیں گی، ورژن {version}۔ نئی ایپ کے اپ ڈیٹ کے ساتھ آئیں گی۔","renewNone":"تیار کہانیاں","roles":"کرداروں کی آوازیں","rolesEach":"ہر ایک کی اپنی آواز","rolesEachSub":"”فیڈ“ کردار کی عمر اور مزاج دیکھ کر آواز چنتی ہے","rolesOneSub":"سارے کردار راوی پڑھتا ہے","rolesWho":"کرداروں کو کون پڑھ سکتا ہے","rolesWhere":"تیار قسط میں آوازیں ویڈیو کے پاس ہی بدلتی ہیں، ”کون پڑھتا ہے“ میں۔","knowsTitle":"”فیڈ“ آپ کے بارے میں کیا جانتی ہے","knowsWhere":"یہ آپ کے گھر پر، ”فیڈ“ کے فولڈر میں رہتا ہے۔","knowsNothing":"ابھی کچھ نہیں۔ دیکھتے دیکھتے آپ کی پسند کا پتا چلتا ہے۔","knowsWishes":"آپ نے چاہا تھا","knowsSaid":"آپ نے کہا تھا","knowsOf":"”{title}“: {text}","memory":"گھر کی یادداشت استعمال کریں","memorySub":"مثلاً یہ کہ آپ کو سمندر پسند ہے","memoryCloud":"ماڈل کلاؤڈ میں ہے: آپ کی دلچسپیاں درخواست کے ساتھ وہاں جائیں گی","forget":"بھلا دیں","forgetOne":"بھول جائیں: {what}","forgetAll":"سب بھلا دیں","forgetAllAsk":"آپ کی پسند کے بارے میں سب کچھ بھلا دیں؟","forgetAllText":"اسے واپس نہیں لایا جا سکتا۔ ”فیڈ“ آپ کو نئے سرے سے جانے گی۔","ready":"جب قسط تیار ہو","announce":"بول کر بتائیں اور اطلاع بھیجیں","announceSub":"”فیڈ“ کا صفحہ کھلا ہو تو قسط بس وہیں نظر آ جاتی ہے","keep":"کتنی قسطیں رکھیں","keepSub":"ابھی {size} جگہ لگی ہے۔ پرانی ویڈیوز ہٹتی ہیں، کہانی رہتی ہے۔","spent":"خرچ ہوا: ElevenLabs کے {credits} کریڈٹ، ماڈل کے {tokens} ٹوکن","shareWhat":"کیا بھیجنا ہے","shareVideo":"ویڈیو","shareCard":"کارڈ","shareVideoSub":"بھیجنے کے لیے ایک کاپی، میسجنگ ایپس کے لیے بھی ٹھیک","shareCardSub":"ایک تصویر: دوراہے کا فریم اور عنوان","shareSelfOnly":"آواز ”{name}“ صرف آپ کے اپنے لیے ہے۔ ویڈیو بھیجنے سے پہلے اسے بدلنا بہتر ہے۔","shareRevoice":"{name} سے پڑھوائیں","shareOwnVoice":"اپنی آواز میں","shareAsIs":"جیسی ہے ویسی بھیجیں","shareLine":"مکالمہ {n} از {total}","shareSend":"بھیجیں","shareTelegram":"ٹیلی گرام چینل پر","shareWatch":"”دیکھو اور چنو“ صفحہ","shareWatchSub":"30 دن کے لیے ایک لنک۔ دیکھنے والوں کا انتخاب یہیں آئے گا۔","sentTelegram":"ٹیلی گرام پر شائع ہو گئی: {to}","busyNow":"ابھی دوسرا کام چل رہا ہے: {what}۔ تھوڑی دیر بعد کوشش کریں۔","failedWork":"نہیں ہو سکا","tileStart":"چھوٹی سیریز جن کی کہانی آپ چلاتے ہیں","tileTrial":"نئی پائلٹ قسط","tileEpisode":"نئی قسط {n}","tileShooting":"بن رہی ہے","tileFork":"آپ کے انتخاب کا انتظار","tileLast":"قسط {n}"},
  "vi": {"appTitle":"Bảng tin","forYou":"Dành cho bạn","forYouSub":"Tập thử mới và loạt phim của bạn nối tiếp nhau","whatToWatch":"Xem gì","more":"Thêm","back":"Quay lại","close":"Đóng","noAnswer":"“Bảng tin” không trả lời: {problem}","allowTitle":"“Bảng tin” cần bạn cho phép","allowText":"Khi được phép, “Bảng tin” viết truyện, lồng tiếng và báo cho bạn khi tập phim đã xong.","allow":"Cho phép","afterAllow":"Sẽ hiện ra sau khi bạn cho phép","connect":"Kết nối","percent":"{n}%","sizeMb":"{n} MB","sizeGb":"{n} GB","playerPlay":"Phát","playerPause":"Tạm dừng","playerSeek":"Vị trí trong video","playerMute":"Tắt tiếng","playerUnmute":"Bật tiếng","playerMine":"LỰA CHỌN CỦA BẠN","playerArchived":"Video đã được xóa để đỡ tốn chỗ. Câu chuyện vẫn nhớ tập này.","playerBroken":"Không mở được video","reelUp":"Video trước","reelDown":"Video tiếp theo","like":"Thích","dislike":"Không hợp","share":"Chia sẻ","whyNot":"Chỗ nào không hợp?","recall":"Bạn đã chọn {mark} {title}","youChose":"Bạn đã chọn “{title}”","votes":"Chọn qua liên kết: ① {a}, ② {b}","episodeN":"Tập {n}","episodeOf":"Tập {n} trên {of}","lookFlat":"Phong cách “{name}”","lookDeep":"Phong cách có chiều sâu “{name}”","readBy":"{name} đọc","readNobody":"Không có giọng đọc","pickUnlike":"Chọn ngẫu nhiên, khác hẳn các tập bên cạnh","pickNear":"Giống những gì bạn đã thích","pickBeside":"Gần gu của bạn, nhưng thể loại mới","pickFar":"Một chuyện khác hẳn, để đổi gió","toSeries":"Mở loạt phim","wishLabel":"Mong muốn cho tập tiếp theo","wishFor":"Mong muốn cho tập {n}","wishHint":"Mong muốn của bạn, nếu có","wishSend":"Gửi mong muốn","wishTaken":"Đã ghi nhận: “{text}”","setTitle":"Đang chọn cho bạn","setOther":"Truyện khác","fiveMore":"Thêm năm tập thử","rowShooting":"đang quay","rowFirst":"tiếp theo","rowLiked":"đã thích","rowDisliked":"không hợp","rowDropped":"đã bỏ","rowOpen":"Tập thử {n}","rowPicking":"đang chọn","tapFirst":"Quay tập này trước","pathTitle":"Con đường của bạn","rowChoice":"sắp đến lượt bạn chọn","rowAfterChoice":"sau khi bạn chọn","rowQueued":"đang chờ","rowNight":"trước sáng mai","rowFailed":"không thành công","rowModel":"cần một mô hình","rowAsk":"có thể quay","rowFinale":"Tập cuối","guessed":"Đoán đúng {right} trên {total}","nextShooting":"Đang quay tập {n}","nextQueued":"Tập {n} đang chờ","nextNight":"Tập {n} sẽ xong trước sáng mai","nextNightText":"Máy tính của bạn sẽ quay vào ban đêm.","nextFailed":"Tập {n} không thành công","nextBusy":"Làm xong “{what}” trước đã.","nextAfterChoice":"Tập này bắt đầu từ lựa chọn của bạn ở tập {n}.","nextNeedsModel":"Phần tiếp theo do một mô hình viết. Hiện chưa kết nối mô hình nào.","nextPicked":"Bạn đã chọn “{title}”. Tập phim sẽ cho thấy chuyện gì xảy ra.","toFork":"Đến ngã rẽ","shootNext":"Quay tập {n}","shootNow":"Quay ngay","again":"Thử lại","paceTick":"Quay luôn tập tiếp theo","choicePast":"Câu chuyện đã đi tiếp, lựa chọn vẫn giữ nguyên.","seasonOver":"Hết mùa","seasonText":"Tiếp theo vẫn là thế giới ấy, với một bí ẩn mới.","seasonNext":"Mùa tiếp theo","stepScript":"Đang viết kịch bản","stepVoice":"Đang lồng tiếng","stepPicture":"Đang vẽ khung hình","stepCheck":"Đang kiểm tra","makingNext":"“{title}”, tập {n}","makingVoice":"Đang lồng tiếng lại tập phim","makingLeave":"Bạn cứ rời đi, tập phim sẽ tự hiện ra ở đây.","stop":"Dừng","stopping":"Đang dừng…","following":"Tiếp theo","choosing":"Đang chọn truyện tiếp theo","haltedFailed":"Quay không thành công","haltedStopped":"Đã dừng quay","goOn":"Quay tiếp","dry":"Đã hết truyện có sẵn","dryNoModel":"Truyện mới do một mô hình nghĩ ra. Hiện chưa kết nối mô hình nào.","dryLater":"Chưa nghĩ ra truyện mới. Hãy thử lại sau ít phút.","pickTitle":"Chọn truyện cho bạn nhé?","pickText":"Sẽ có năm tập thử ngắn thuộc nhiều thể loại. Qua đó sẽ thấy bạn thích gì.","pickStart":"Bắt đầu","unseenTitle":"Phía trên còn tập chưa xem","unseenText":"Tập thử tiếp theo sẽ bắt đầu khi bạn xem xong những tập này.","unseenWatch":"Xem","overTitle":"Mình xem tiếp truyện nào?","overText":"Những truyện này đã cuốn hút bạn. Mở một truyện bất kỳ để xem tiếp.","overNone":"Chưa có truyện nào hợp","overNoneText":"Lần tới sẽ là thể loại và phong cách khác. Hoặc quay theo ý tưởng của bạn.","ownIdea":"Ý tưởng của bạn","ownIdeaHint":"Ý tưởng của bạn: ngọn hải đăng nơi đồng hồ chạy ngược","ownShoot":"Quay theo ý tưởng của bạn","mine":"Phim của tôi","mineEmpty":"Những loạt phim bạn đã chọn hướng đi hoặc đưa ra ý tưởng sẽ hiện ở đây.","mineTrials":"Tập thử","stateFresh":"tập mới","stateAt":"tập {n} trên {of}","stateNone":"chưa có tập nào","stateShooting":"đang quay tập {n}","stateQueued":"tập {n} đang chờ","stateNight":"tập {n} trước sáng mai","stateFailed":"tập {n} không thành công","stateSeason":"hết mùa","stateChoice":"chờ bạn chọn","drop":"Bỏ","dropSeries":"Bỏ loạt phim","dropOne":"Bỏ “{title}”","dropAsk":"Bỏ “{title}”?","dropText":"Các tập sẽ bị xóa hẳn khỏi ổ đĩa. “Bảng tin” vẫn nhớ bạn thích gì.","whoTitle":"Ai đọc","whoLoading":"Đang nghe các giọng…","whoHear":"Nghe: {name}","whoOther":"Giọng khác","whoPick":"Chọn","whoNarrator":"Bằng giọng người kể chuyện","whoAuto":"Tự động chọn","whoAgain":"Lồng tiếng lại tập này","whoVoiceIt":"Lồng tiếng tập này","whoAgainText":"Giọng mới bắt đầu từ tập sau. Tập này cũng có thể lồng tiếng lại.","whoPaid":"Số ký tự ElevenLabs: {n}.","whoUndo":"Trả lại như cũ","whoFew":"Máy tính này chỉ có một giọng, nên giọng ấy đọc các nhân vật cao hơn và trầm hơn. Có thêm một giọng, các nhân vật sẽ khác nhau rõ hơn.","whoOwn":"Tập này dùng bản thu của bạn. Các giọng bên dưới bắt đầu từ tập sau.","whoSingle":"Hiện người kể chuyện đọc mọi vai.","whoRoles":"Cho nhân vật giọng riêng","voicingAgain":"Đang lồng tiếng lại. Video cũ vẫn ở đây trong lúc chờ.","voiceHere":"trên máy tính này","cloud":"từ đám mây","voiceSelfOnly":"chỉ dùng riêng","voiceNone":"Máy tính này chưa có giọng nào","voiceNoneLang":"Chưa có giọng cho ngôn ngữ của truyện. Các tập sẽ có phụ đề, không có giọng đọc.","voiceAdd":"Thêm giọng","voiceGone":"“{name}” không còn trên máy tính này. Hãy chọn giọng khác.","voiceMore":{"other":"Thêm {count} giọng"},"narrator":"Người kể chuyện","narratorSub":"Chạm vào một giọng để chọn và nghe thử.","elevenTitle":"Giọng đám mây ElevenLabs","elevenAbout":"Dùng khóa của bạn. Mỗi tập tốn khoảng 650 ký tự trong gói.","elevenKey":"Thêm khóa","elevenCheck":"Kiểm tra","elevenChecking":"Đang kiểm tra…","elevenNoKey":"Chưa có khóa. Thêm khóa trong phần cài đặt giọng nói.","elevenOn":"Đã kết nối","elevenLeft":"Số ký tự còn lại: {left} trên {limit}","settings":"Cài đặt “Bảng tin”","where":"Hiển thị ở đâu","whereMenu":"Vị trí trong menu","whereMenuSub":"Bên trái, bên dưới hoặc chỉ ở màn hình chính","newEpisodes":"Tập mới","pace":"Quay tập tiếp theo","paceNow":"Ngay","paceNight":"Trước sáng mai","paceAsk":"Khi bấm nút","paceNowSub":"Bắt đầu quay ngay sau khi bạn chọn","paceNightSub":"Máy tính của bạn quay vào ban đêm","paceAskSub":"Bắt đầu quay khi bạn bấm “Quay”","how":"Cách quay","howUsual":"Thường","howDirector":"Đạo diễn","howUsualSub":"Phong cách và cảnh có sẵn, vài phút mỗi tập","howDirectorSub":"Mỗi tập có hình ảnh riêng. Mất 10 đến 25 phút, cần một mô hình mạnh.","directorPerDay":"Số tập của đạo diễn mỗi ngày, tối đa","writer":"Ai viết kịch bản","writerSub":"Một mô hình trong phần cài đặt của nhà bạn","writerSmart":"“Thông minh”","writerFast":"“Nhanh”","writerNone":"Chưa kết nối mô hình nào","writerGone":"“{model}” không còn kết nối","writerCloud":"Mô hình ở trên đám mây: lựa chọn và mong muốn của bạn được gửi lên đó","stories":"Truyện","language":"Ngôn ngữ của truyện","languageSub":"Dùng cho kịch bản, giọng đọc và chữ trên hình","picture":"Hình ảnh","pictureAny":"Bất kỳ","pictureFlat":"Phẳng","pictureDeep":"Có chiều sâu","pictureAnySub":"Xen kẽ phong cách phẳng và phong cách có chiều sâu","pictureFlatSub":"Quay nhanh hơn","pictureDeepSub":"Máy quay đi trong cảnh, quay lâu hơn","pictureNoDeep":"Máy tính này không vẽ được phong cách có chiều sâu","looks":"Phong cách","looksSub":"Chạm vào phong cách bạn không muốn xem","renew":"Truyện mới tự đến","renewSub":"Hiện có {n} truyện, phiên bản {version}. Quy tắc viết tập phim cũng được cập nhật cùng lúc.","renewOff":"Giữ nguyên {n} truyện hiện có, phiên bản {version}. Truyện mới sẽ đến cùng bản cập nhật ứng dụng.","renewNone":"Truyện có sẵn","roles":"Giọng nhân vật","rolesEach":"Mỗi người một giọng","rolesEachSub":"“Bảng tin” chọn theo tuổi và tính cách nhân vật","rolesOneSub":"Người kể chuyện đọc mọi vai","rolesWho":"Ai có thể đọc các nhân vật","rolesWhere":"Với tập đã xong, đổi giọng ngay cạnh video, ở mục “Ai đọc”.","knowsTitle":"“Bảng tin” biết gì về bạn","knowsWhere":"Lưu tại nhà bạn, trong thư mục của “Bảng tin”.","knowsNothing":"Chưa có gì. Gu của bạn lộ dần khi bạn xem.","knowsWishes":"Bạn đã yêu cầu","knowsSaid":"Bạn đã nói","knowsOf":"“{title}”: {text}","memory":"Dùng trí nhớ của nhà","memorySub":"Ví dụ, rằng bạn yêu biển","memoryCloud":"Mô hình ở trên đám mây: sở thích của bạn được gửi kèm yêu cầu","forget":"Quên","forgetOne":"Quên: {what}","forgetAll":"Quên tất cả","forgetAllAsk":"Quên mọi thứ về gu của bạn?","forgetAllText":"Không thể hoàn tác. “Bảng tin” sẽ tìm hiểu bạn lại từ đầu.","ready":"Khi tập phim đã xong","announce":"Nói thành tiếng và gửi thông báo","announceSub":"Khi trang “Bảng tin” đang mở, tập phim chỉ hiện ra ở đó","keep":"Giữ bao nhiêu tập","keepSub":"Đang dùng {size}. Video cũ sẽ bị xóa, câu chuyện vẫn còn.","spent":"Đã dùng: {credits} tín dụng ElevenLabs, {tokens} token của mô hình","shareWhat":"Gửi gì","shareVideo":"Video","shareCard":"Thẻ","shareVideoSub":"Một bản để gửi, hợp cả với ứng dụng nhắn tin","shareCardSub":"Một ảnh: khung hình ngã rẽ và tên phim","shareSelfOnly":"Giọng “{name}” chỉ được dùng cho riêng bạn. Nên đổi giọng trước khi gửi video.","shareRevoice":"Để {name} đọc","shareOwnVoice":"Bằng giọng của bạn","shareAsIs":"Gửi nguyên bản","shareLine":"Câu {n} trên {total}","shareSend":"Gửi","shareTelegram":"Lên kênh Telegram","shareWatch":"Trang “Xem và chọn”","shareWatchSub":"Liên kết dùng được 30 ngày. Lựa chọn của người xem sẽ về đây.","sentTelegram":"Đã đăng lên Telegram: {to}","busyNow":"Đang có việc khác: {what}. Hãy thử lại sau ít phút.","failedWork":"Không thành công","tileStart":"Phim ngắn nhiều tập, bạn dẫn dắt câu chuyện","tileTrial":"Tập thử mới","tileEpisode":"Tập {n} mới","tileShooting":"Đang quay","tileFork":"Chờ bạn chọn","tileLast":"Tập {n}"},
};
const STYLE = ".fd { position: relative; height: 100%; min-height: 0; overflow: hidden; container: fd / size; color: var(--k-text); font-family: var(--k-font); font-size: 14px; line-height: 20px; }\nhtml:not(.is-filled) .fd { height: 720px; }\n.fd [hidden] { display: none !important; }\n:where(.fd, .fd-tile) :where(button) { font: inherit; color: inherit; }\n:where(.fd) :where(h1, h2, h3, p, ul, ol) { margin: 0; }\n:where(.fd) :where(ul, ol) { padding: 0; list-style: none; }\n.fd i, .fd em, .fd-tile i { font-style: normal; }\n.fd :is(button, a):focus-visible { outline: 2px solid var(--k-text); outline-offset: 2px; }\n[dir='rtl'] .fd-chev { scale: -1 1; }\n.fd-back .fd-chev { rotate: 180deg; }\n.fd-watch { position: absolute; inset: 0; max-width: 1240px; margin: 0 auto; display: grid; grid-template-columns: 216px minmax(0, 1fr) 264px; gap: 20px; padding: 0 24px; }\n.fd-watch[inert] { visibility: hidden; }\n.is-middle .fd-watch { grid-template-columns: minmax(0, 1fr) 240px; padding: 0 20px 0 12px; }\n.is-narrow .fd-watch { display: block; max-width: none; padding: 0; }\n:is(.is-middle, .is-narrow) .fd-left, .is-narrow :is(.fd-right, .fd-steps-by) { display: none; }\n.fd-amb { position: absolute; inset: 0 -4%; opacity: 0.42; pointer-events: none; -webkit-mask-image: radial-gradient(closest-side, #000 12%, transparent 100%); mask-image: radial-gradient(closest-side, #000 12%, transparent 100%); }\n[data-theme='dark'] .fd-amb { opacity: 0.55; }\n.fd-amb > * { position: absolute; inset: 0; width: 100%; height: 100%; }\n.fd-amb canvas { filter: blur(44px) saturate(1.35); opacity: 0; transition: opacity 0.6s ease; }\n.fd-amb.is-film canvas { opacity: 1; }\n.fd-amb .fd-still { border-radius: 0; background: none; filter: blur(60px) saturate(1.2); animation: fd-in 0.6s ease both; }\n.fd-amb.is-film .fd-still { display: none; }\n.fd-amb svg { display: none; }\n.fd-top { position: absolute; z-index: 3; inset: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 6px 14px; pointer-events: none; }\n.fd-top > * { pointer-events: auto; }\n.fd-switch { display: inline-flex; align-items: center; gap: 6px; min-width: 0; height: 36px; padding: 0 10px; border: 0; border-radius: 10px; background: none; font-size: 15px; cursor: pointer; }\n.fd-switch b { min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fd-switch svg { flex: none; }\n.fd-switch:hover, .fd-switch[aria-expanded='true'] { background: var(--k-hover); }\n.fd-switch { max-width: 232px; }\n.fd-top .fd-dots { width: 36px; height: 36px; }\n.is-narrow .fd-top { inset-inline: 0; margin: 0 auto; width: min(100cqw, 100cqh * 9 / 16); box-sizing: border-box; padding: 8px 8px 0; color: #fff; }\n.is-narrow .fd-switch { max-width: 70%; font-size: 16px; text-shadow: 0 1px 8px rgb(0 0 0 / 0.6); }\n.is-narrow .fd-top :is(.fd-switch, .fd-switch[aria-expanded='true'], .fd-dots, .fd-dots:hover) { color: #fff; background: none; }\n.is-narrow .fd-top svg { filter: drop-shadow(0 1px 4px rgb(0 0 0 / 0.55)); }\n.is-narrow .fd-top .fd-dots { width: 44px; height: 44px; }\n.fd-left, .fd-right { position: relative; z-index: 1; min-height: 0; display: flex; flex-direction: column; justify-content: safe center; gap: 12px; padding: 48px 0 20px; overflow-y: auto; scrollbar-width: none; }\n.fd-mid { position: relative; z-index: 1; min-height: 0; container: mid / size; }\n.is-narrow .fd-mid { position: absolute; inset: 0; }\n.fd-reel { position: absolute; inset: 0; overflow-x: hidden; overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; scrollbar-width: none; }\n.fd-reel::-webkit-scrollbar, .fd-left::-webkit-scrollbar, .fd-right::-webkit-scrollbar, .fd-wait-in::-webkit-scrollbar { display: none; }\n.fd-stops > i { display: block; height: 100cqh; scroll-snap-align: start; scroll-snap-stop: always; }\n.fd-slot { position: absolute; left: 0; right: 0; height: 100cqh; display: grid; place-items: center; }\n.fd-steps-by { position: absolute; left: calc(50% + min(50cqw - 36px, (100cqh - 28px) * 9 / 32 + 14px)); top: 50%; translate: 0 -50%; display: grid; gap: 8px; }\n.fd-steps-by .fd-step { width: 40px; height: 40px; border-radius: 50%; background: var(--k-surface); box-shadow: var(--k-ring); }\n.fd-steps-by .fd-step:hover { background: var(--k-hover); }\n.fd-screen { position: relative; height: min(100cqh - 28px, 100cqw * 16 / 9); aspect-ratio: 9 / 16; border-radius: 22px; overflow: hidden; background: #101010; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.14), 0 3px 11px rgb(0 0 0 / 0.2); container: scr / size; --k-text: #fff; --k-sub: rgb(255 255 255 / 0.76); --k-hover: rgb(255 255 255 / 0.14); --k-chip: rgb(255 255 255 / 0.14); --k-surface: rgb(255 255 255 / 0.16); --k-ink: #fff; --k-on-ink: #111; --k-switch-off: rgb(255 255 255 / 0.32); color: #fff; }\n.is-narrow .fd-screen { height: min(100cqh, 100cqw * 16 / 9); border-radius: 14px; box-shadow: none; }\n.fd-film { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }\n.fd-film > video, .fd-film-cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }\n.fd-film:not(.is-empty)::after { content: ''; position: absolute; inset: auto 0 0; height: 84px; background: linear-gradient(transparent, rgb(0 0 0 / 0.5)); pointer-events: none; }\n.fd-film-hand { position: absolute; inset: 0; width: 100%; display: grid; place-items: center; margin: 0; padding: 0; border: 0; border-radius: inherit; background: none; color: #fff; cursor: pointer; touch-action: pan-y pinch-zoom; }\n.fd .fd-film-hand:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }\n.fd-film-sign { width: 64px; height: 64px; display: grid; place-items: center; border-radius: 50%; background: rgb(0 0 0 / 0.55); opacity: 0; transform: scale(1.25); transition: opacity 0.18s ease, transform 0.18s ease; pointer-events: none; }\n.fd-film.is-paused .fd-film-sign { opacity: 1; transform: none; }\n.fd-film.is-fork .fd-film-sign { display: none; }\n.fd-film-fast, .fd-film-time { position: absolute; z-index: 3; left: 50%; transform: translateX(-50%); white-space: nowrap; border-radius: 99px; background: rgb(0 0 0 / 0.6); font-weight: 600; font-variant-numeric: tabular-nums; pointer-events: none; opacity: 0; transition: opacity 0.12s ease; }\n.fd-film-fast { top: 14px; display: flex; align-items: center; gap: 5px; padding: 5px 10px 5px 12px; font-size: 14px; line-height: 18px; }\n.fd-film-fast span { display: flex; }\n.fd-film-fast svg + svg { margin-left: -4px; }\n.fd-film-time { bottom: 46px; padding: 4px 12px; font-size: clamp(15px, 7.5cqw, 24px); line-height: 1.35; }\n.fd-film.is-fast .fd-film-fast, .fd-film.is-seek .fd-film-time { opacity: 1; }\n.fd-film-line { position: absolute; z-index: 2; inset: auto 0 0; height: 32px; padding: 0 16px; display: flex; align-items: center; cursor: pointer; touch-action: none; }\n.fd-film-line:focus-visible { outline: none; }\n.fd-film-line:focus-visible .fd-film-track { outline: 2px solid #fff; outline-offset: 3px; }\n.fd-film-rail { position: relative; flex: 1; height: 14px; display: flex; align-items: center; }\n.fd-film-track { flex: 1; height: 3px; border-radius: 99px; background: rgb(255 255 255 / 0.35); overflow: hidden; transition: height 0.12s ease; }\n.fd-film-done { display: block; height: 100%; background: #fff; transform: scaleX(0); transform-origin: left center; }\n.fd-film-fork { position: absolute; top: 50%; width: 5px; height: 5px; margin: -2.5px 0 0 -2.5px; border-radius: 50%; background: #ffd400; }\n.fd-film-knob { position: absolute; top: 50%; left: 0; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; background: #fff; box-shadow: 0 1px 4px rgb(0 0 0 / 0.4); transform: scale(0); transition: transform 0.12s ease; }\n.fd-film.is-seek .fd-film-track { height: 6px; }\n.fd-film.is-seek .fd-film-knob { transform: none; }\n@media (hover: hover) {\n  .fd-film-line:hover .fd-film-track { height: 6px; }\n  .fd-film-line:hover .fd-film-knob { transform: none; }\n}\n@media (pointer: coarse) { .fd-film-line { height: 40px; } .fd-film-time { bottom: 54px; } }\n.fd-film-kept { position: absolute; z-index: 2; left: 50%; top: 16%; translate: -50% 0; display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 16px 0 13px; border: 0; border-radius: 99px; background: #fff; color: #111; font-size: 14px; font-weight: 600; white-space: nowrap; cursor: pointer; box-shadow: 0 2px 12px rgb(0 0 0 / 0.3); }\n.fd-film-broken { position: absolute; inset: auto 10% 45%; text-align: center; font-size: 15px; }\n.fd-mine { position: absolute; top: 8.4%; left: 50%; translate: -50% 0; padding: 4px 10px; border-radius: 6px; background: #ffd400; color: #000; font-weight: 800; font-size: 11px; line-height: 16px; letter-spacing: 0.05em; white-space: nowrap; pointer-events: none; }\n.fd-film-over { position: absolute; inset: 0; pointer-events: none; transition: opacity 0.12s ease; }\n.fd-film-over > :is(.fd-wait, .fd-corner, .fd-rail-in) { pointer-events: auto; }\n.fd-film:is(.is-fast, .is-seek) .fd-film-over { opacity: 0; }\n.fd .fd-round { width: 44px; height: 44px; border-radius: 50%; background: rgb(0 0 0 / 0.42); color: #fff; }\n.fd .fd-round:hover { background: rgb(0 0 0 / 0.66); }\n.fd .fd-round.is-on { background: #fff; color: #111; }\n.fd .fd-screen :is(.fd-round, .fd-card, .k-btn, .fd-quiet, .fd-story, .fd-line-row):focus-visible { outline: 2px solid #fff; outline-offset: 2px; }\n.fd-corner { position: absolute; top: 12px; inset-inline-end: 12px; }\n.fd-corner .fd-round { width: 36px; height: 36px; }\n.fd-rail, .fd-rail-in { display: flex; flex-direction: column; gap: 10px; }\n.fd-rail-in { position: absolute; inset-inline-end: 10px; bottom: 44px; }\n.is-fork .fd-rail-in { inset-inline: 0; bottom: 5%; justify-content: center; }\n.is-fork :is(.fd-rail, .fd-rail-in) { flex-direction: row; }\n.is-fork:has(.is-made) .fd-rail-in { display: none; }\n.fd-foot { position: absolute; inset: auto 0 0; padding: 70px 72px 40px 18px; background: linear-gradient(transparent, rgb(0 0 0 / 0.72)); }\n[dir='rtl'] .fd-foot { padding: 70px 18px 40px 72px; }\n.fd-foot h2 { font-size: 18px; line-height: 23px; font-weight: 700; text-wrap: balance; }\n.fd-foot p { font-size: 13px; line-height: 18px; opacity: 0.9; }\n.fd:not(.is-narrow) .fd-foot, .is-fork .fd-foot { display: none; }\n.fd-fork { position: absolute; inset: 0; animation: fd-in 0.3s ease both; }\n.fd-fork.has-view { background: rgb(10 10 12 / 0.72); }\n.fd-card { position: absolute; left: 3.7%; width: 92.6%; height: 27.6%; margin: 0; padding: 0; border: 0; border-radius: 6px; background: none; color: #fff; text-align: start; cursor: pointer; pointer-events: auto; transition: opacity 0.25s, box-shadow 0.2s, background-color 0.2s; }\n.fd-card.is-a { top: 13.02%; --c: #ff7a6b; }\n.fd-card.is-b { top: 45.83%; --c: #ffc233; }\n.fd-card:not(.is-chosen, .is-other, :disabled) { animation: fd-call 1.8s ease-in-out 0.6s infinite alternate; }\n@keyframes fd-call { to { box-shadow: 0 0 0 4px rgb(255 255 255 / 0.62); } }\n@media (hover: hover) { .fd .fd-card:not(:disabled):hover { box-shadow: 0 0 0 4px #fff; animation: none; } }\n.fd .fd-card:focus-visible { box-shadow: 0 0 0 4px #fff; outline: none; animation: none; }\n.fd-card.is-other { background: rgb(8 8 10 / 0.62); }\n.fd .fd-card.is-chosen { box-shadow: 0 0 0 5px #fff; }\n.fd-card:disabled { cursor: default; }\n.fd-card.has-view { background: rgb(28 28 32 / 0.9); box-shadow: inset 0 0 0 2px var(--c); }\n.fd-card.has-view.is-other { opacity: 0.4; }\n.fd-card.has-view > span { position: absolute; inset-inline: 5%; bottom: 9%; display: grid; gap: 0.25em; font-size: 4.2cqw; line-height: 1.25; }\n.fd-card em { font-weight: 700; font-size: 1.6em; line-height: 1; color: var(--c); }\n.fd-card b { font-weight: 800; font-size: 1.5em; line-height: 1.1; }\n.fd-card small { font-size: max(11px, 0.92em); font-weight: 600; opacity: 0.92; }\n.fd-fork > p { position: absolute; inset-inline: 3.7%; top: 40.7%; height: 5%; display: grid; place-items: center; text-align: center; font-weight: 800; font-size: 5cqw; line-height: 1.05; }\n.fd-after { position: absolute; inset-inline: 3.7%; top: 75%; bottom: 40px; display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 6px 14px; border-radius: 14px; background: rgb(14 14 17 / 0.86); pointer-events: auto; animation: fd-up 0.25s ease both; }\n.fd-after-row { display: flex; align-items: center; gap: 10px; min-height: 36px; font-size: 14px; line-height: 19px; }\n.fd-after-row > span { flex: 1 1 auto; min-width: 0; }\n.fd-after-row b { font-weight: 600; }\n.fd-after-row.is-tick { font-size: 13px; line-height: 18px; color: rgb(255 255 255 / 0.86); }\n.fd-after-row.is-tick > span { cursor: pointer; }\n.fd-after .k-toggle { height: 36px; }\n.fd-screen .k-toggle[aria-checked='true'] .k-toggle-knob { background: #111; }\n.fd .k-btn.fd-white { background: #fff; color: #111; font-weight: 600; }\n.fd .k-btn.fd-white:hover { background: rgb(255 255 255 / 0.86); }\n.fd-spin { flex: none; display: block; box-sizing: border-box; width: 16px; height: 16px; border-radius: 50%; border: 2px solid color-mix(in srgb, currentColor 28%, transparent); border-top-color: currentColor; animation: fd-turn 0.9s linear infinite; }\n.fd-spin.is-big { width: 28px; height: 28px; border-width: 3px; }\n@keyframes fd-turn { to { rotate: 1turn; } }\n@keyframes fd-in { from { opacity: 0; } }\n@keyframes fd-up { from { opacity: 0; translate: 0 10px; } }\n.fd-wait { position: absolute; inset: 0; overflow: hidden; background: #18181b; }\n.fd .fd-wait-back { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 0; object-fit: cover; filter: blur(22px) brightness(0.42); scale: 1.2; }\n.fd-wait-back svg { display: none; }\n.fd-wait-in { position: absolute; inset: 0; box-sizing: border-box; display: flex; flex-direction: column; justify-content: safe center; gap: 14px; padding: 52px 10% 28px; overflow-y: auto; scrollbar-width: none; }\n.fd-wait h2 { font-size: clamp(19px, 6.4cqw, 24px); line-height: 1.24; font-weight: 700; letter-spacing: -0.01em; text-wrap: balance; }\n.fd-wait p { font-size: 14px; line-height: 20px; opacity: 0.88; text-wrap: pretty; }\n.fd-wait p.is-soft { font-size: 13px; line-height: 19px; opacity: 0.72; }\n.fd-wait .k-btn { height: 46px; white-space: normal; line-height: 18px; }\n.fd-making { display: grid; gap: 11px; padding: 4px 0; }\n.fd-making li { display: flex; align-items: flex-start; gap: 10px; font-size: 15px; line-height: 20px; opacity: 0.52; }\n.fd-making li > :first-child { flex: none; margin-top: 2px; }\n.fd-making li > i { box-sizing: border-box; width: 15px; height: 15px; border-radius: 50%; border: 2px solid rgb(255 255 255 / 0.45); }\n.fd-making li small { display: block; font-size: 13px; line-height: 18px; font-weight: 400; opacity: 0.8; }\n.fd-making li.is-ok { opacity: 0.8; }\n.fd-making li.is-now { opacity: 1; font-weight: 600; }\n.fd-making li.is-now > i { border-color: rgb(255 255 255 / 0.3); border-top-color: #fff; animation: fd-turn 0.9s linear infinite; }\n.fd-quiet { align-self: flex-start; margin-inline-start: -10px; padding: 7px 10px; border: 0; border-radius: 10px; background: none; font-size: 13px; line-height: 18px; opacity: 0.8; cursor: pointer; }\n.fd-quiet:hover { background: var(--k-hover); opacity: 1; }\n.fd-following { display: grid; gap: 8px; margin-top: 4px; }\n.fd-following > small { font-size: 13px; line-height: 18px; opacity: 0.72; }\n.fd-following > div { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }\n.fd-story { position: relative; aspect-ratio: 3 / 4; padding: 0; border: 0; border-radius: 12px; overflow: hidden; background: #222; text-align: start; cursor: pointer; }\n.fd-story img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: scale 0.3s ease; }\n.fd-story > span { position: absolute; inset: auto 0 0; padding: 28px 8px 8px; background: linear-gradient(transparent, rgb(0 0 0 / 0.82)); }\n.fd-story b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-size: 12px; line-height: 15px; font-weight: 600; overflow-wrap: anywhere; }\n.fd-story small { display: block; font-size: 11px; line-height: 15px; opacity: 0.86; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fd-story.is-first { box-shadow: 0 0 0 2px #fff; }\n@media (hover: hover) { .fd-story:hover img { scale: 1.06; } }\n.fd-over-list { display: grid; gap: 6px; }\n.fd-wait .fd-line-row { background: var(--k-hover); }\n.fd-wait p.fd-score-big { font-size: 17px; line-height: 24px; font-weight: 600; opacity: 1; }\n.fd-wait textarea { box-sizing: border-box; width: 100%; resize: none; padding: 11px 13px; border: 0; border-radius: 12px; background: rgb(255 255 255 / 0.15); color: #fff; font: inherit; font-size: 15px; line-height: 21px; }\n.fd-wait :is(input, textarea)::placeholder { color: rgb(255 255 255 / 0.72); opacity: 1; }\n.fd-wait textarea:focus { outline: 2px solid #fff; }\n.fd-still { position: relative; flex: none; display: grid; place-items: center; width: 38px; height: 54px; border-radius: 8px; overflow: hidden; background: var(--k-hover); color: var(--k-sub); }\n.fd-still img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }\n.fd-left h3, .fd-pane-side h3 { padding-inline-start: 8px; font-size: 13px; line-height: 18px; font-weight: 600; color: var(--k-sub); }\n.fd-paths { display: grid; gap: 2px; }\n.fd-line-row { box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 10px; margin: 0; padding: 6px 8px; border: 0; border-radius: 12px; background: none; text-align: start; cursor: pointer; }\n.fd-line-row > span { flex: 1 1 auto; min-width: 0; }\n.fd-line-row :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fd-line-row b { font-size: 14px; line-height: 19px; font-weight: 500; }\n.fd-line-row small { font-size: 12px; line-height: 17px; color: var(--k-sub); }\n.fd-line-row > svg { flex: none; color: var(--k-sub); }\n.fd-line-row:not(.is-off):hover { background: var(--k-hover); }\n.fd-line-row.is-now { background: var(--k-surface); box-shadow: var(--k-ring); }\n.fd-line-row.is-off { cursor: default; }\n.fd-line-row.is-off:not(.is-now) { opacity: 0.62; }\n.fd-line-row.is-plain { min-height: 42px; }\n.fd-line-row.is-plain > svg { color: inherit; }\n.fd-new { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--k-mark-ok); }\n.fd-guess { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--k-hover); font-size: 12px; font-weight: 600; color: var(--k-sub); }\n.fd-guess.is-ok { background: var(--k-tint-ok); color: var(--k-mark-ok); }\n.fd-guess.is-bad { background: var(--k-tint-danger); color: var(--k-mark-danger); }\n.fd-score { padding-inline-start: 8px; font-size: 13px; line-height: 18px; color: var(--k-sub); }\n.fd-text { align-self: flex-start; display: inline-flex; align-items: center; gap: 8px; max-width: 100%; min-height: 34px; padding: 0 10px 0 8px; border: 0; border-radius: 10px; background: none; font-size: 13px; line-height: 18px; font-weight: 500; text-align: start; cursor: pointer; }\n.fd-text svg { flex: none; }\n.fd-text span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.fd-text:hover { background: var(--k-hover); }\n.fd-right h2 { font-size: 25px; line-height: 30px; font-weight: 700; letter-spacing: -0.015em; text-wrap: balance; overflow-wrap: break-word; }\n.fd-of { margin-top: -8px !important; font-size: 13px; line-height: 19px; color: var(--k-sub); }\n.fd-about { font-size: 15px; line-height: 22px; text-wrap: pretty; }\n.fd-right .fd-recall { font-size: 13px; line-height: 19px; }\n.fd-acts { display: flex; gap: 4px; margin: 2px -6px 0; }\n.fd-act { flex: 0 1 auto; min-width: 76px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 6px; border: 0; border-radius: 12px; background: none; font-size: 12px; line-height: 16px; text-align: center; cursor: pointer; }\n.fd-act:hover { background: var(--k-hover); }\n.fd-act.is-on { font-weight: 600; }\n.fd-act.is-on:nth-child(2) { background: var(--k-hover); }\n.fd-why { display: flex; flex-wrap: wrap; gap: 6px; }\n.fd-why > span { width: 100%; font-size: 13px; line-height: 18px; color: var(--k-sub); }\n.fd-chip { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; box-sizing: border-box; min-height: 32px; padding: 4px 12px; border: 0; border-radius: 16px; background: var(--k-chip); font-size: 13px; line-height: 18px; text-align: start; cursor: pointer; }\n.fd-chip > span { min-width: 0; overflow-wrap: anywhere; }\n.fd-chip svg { flex: none; }\n.fd-chip:hover { background: color-mix(in srgb, var(--k-chip) 88%, var(--k-text)); }\n.fd-chip[aria-pressed='true'] { background: var(--k-ink); color: var(--k-on-ink); }\n.fd-chip.is-less { color: var(--k-sub); }\n.fd-note { font-size: 13px; line-height: 19px; color: var(--k-sub); text-wrap: pretty; }\n.fd-note.is-warn { color: var(--k-text); }\n.fd-right > .fd-text { margin-inline: -8px 0; }\n.fd-right > .fd-text + .fd-text { margin-top: -8px; }\n.fd-read svg:last-child { color: var(--k-sub); }\n.fd-ask { box-sizing: border-box; width: 100%; display: flex; align-items: center; height: 44px; padding-inline: 14px 6px; border-radius: 12px; background: var(--k-surface); box-shadow: var(--k-ring); }\n.fd-ask:focus-within { box-shadow: var(--k-ring-strong); }\n.fd-ask input { flex: 1 1 0; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; outline: none; }\n.fd-ask input::placeholder { color: var(--k-sub); opacity: 1; }\n.fd-ask .k-icon-btn { width: 34px; height: 34px; border-radius: 9px; }\n.fd-ask.is-big { max-width: 560px; }\n.fd-wait .fd-ask { background: rgb(255 255 255 / 0.15); box-shadow: none; }\n.fd-wait .fd-ask:focus-within { box-shadow: 0 0 0 2px #fff; }\n.fd-veil { position: absolute; inset: 0; z-index: 20; }\n.fd-pane { position: absolute; top: 48px; box-sizing: border-box; width: 292px; max-height: calc(100% - 62px); display: flex; flex-direction: column; padding: 6px; border-radius: 16px; background: var(--k-ground); box-shadow: var(--k-shadow-window); outline: none; animation: fd-in 0.12s ease both; }\n.fd-veil { --side: max(14px, calc((100% - 1240px) / 2 + 14px)); }\n.is-start > .fd-pane { inset-inline-start: var(--side); }\n:is(.is-end, .is-right) > .fd-pane { inset-inline-end: var(--side); }\n.is-right > .fd-pane { top: 14px; width: 356px; max-height: calc(100% - 28px); }\n.fd-pane-head { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 40px; padding-inline: 10px 2px; }\n.fd-pane-head b { font-size: 16px; line-height: 22px; font-weight: 600; }\n.fd-pane-head .fd-pane-close { width: 36px; height: 36px; }\n.fd:not(.is-narrow) :is(.is-start, .is-end) > .fd-pane > .fd-pane-head { display: none; }\n.fd-pane-body { min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }\n.is-right .fd-pane-body { padding: 4px 8px 10px; }\n.fd-pane .fd-ask { margin: 6px 0 0; }\n.fd-pane-side { display: grid; gap: 8px; margin-top: 10px; padding-top: 12px; border-top: 1px solid var(--k-line-soft); }\n.is-narrow .fd-veil { background: rgb(0 0 0 / 0.42); animation: fd-in 0.18s ease both; }\n.is-narrow .fd-veil > .fd-pane { top: auto; bottom: 0; inset-inline: 0; margin: 0 auto; width: 100%; max-width: 560px; max-height: 86%; padding: 6px 8px 14px; border-radius: 22px 22px 0 0; animation: fd-sheet 0.26s cubic-bezier(0.22, 1, 0.36, 1) both; }\n@keyframes fd-sheet { from { transform: translateY(40%); opacity: 0; } }\n.fd-toast { position: absolute; z-index: 40; left: 50%; bottom: 72px; translate: -50% 0; box-sizing: border-box; width: max-content; max-width: min(440px, 88%); padding: 10px 16px; border-radius: 14px; background: var(--k-ink); color: var(--k-on-ink); font-size: 14px; line-height: 20px; text-align: center; overflow-wrap: anywhere; animation: fd-up 0.2s ease both; }\n.fd-first { position: absolute; inset: 0; display: grid; place-items: center; padding: 20px; text-align: center; color: var(--k-sub); }\n.fd-allow { max-width: 420px; display: grid; justify-items: center; gap: 14px; color: var(--k-text); }\n.fd-allow h2 { font-size: 22px; line-height: 28px; font-weight: 600; text-wrap: balance; }\n.fd-allow p { color: var(--k-sub); text-wrap: pretty; }\n.fd-allow ul { display: grid; gap: 8px; text-align: start; }\n.fd-allow li { display: flex; gap: 10px; }\n.fd-allow li svg { flex: none; margin-top: 2px; color: var(--k-mark-ok); }\n.fd-who, .fd-share { display: grid; gap: 12px; }\n.fd-readers { display: grid; }\n.fd-reader + .fd-reader { border-top: 1px solid var(--k-line-soft); }\n.fd-reader-row { display: flex; align-items: center; gap: 10px; min-height: 52px; }\n.fd-reader-row > span:not(.fd-hear) { flex: 1 1 auto; min-width: 0; }\n.fd-reader-row :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; }\n.fd-reader-row b { font-size: 14px; line-height: 19px; font-weight: 500; }\n.fd-reader-row small { font-size: 12px; line-height: 16px; color: var(--k-sub); }\n.fd-reader-row .k-btn-sm { padding: 0 10px; }\n.fd .fd-hear { flex: none; display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: var(--k-chip); }\n.fd .fd-hear:not(.is-still):hover { background: color-mix(in srgb, var(--k-chip) 86%, var(--k-text)); }\n.fd .fd-hear[aria-pressed='true'] { background: var(--k-ink); color: var(--k-on-ink); }\n.fd .fd-hear.is-still { background: none; color: var(--k-sub); }\n.fd-others { display: grid; gap: 4px; margin: 0 0 10px; padding: 4px 10px 8px; border-radius: 12px; background: var(--k-hover); }\n.fd-btns { display: flex; flex-wrap: wrap; gap: 6px; }\n.fd-again { display: grid; gap: 8px; }\n.fd-again small { font-size: 12px; line-height: 17px; color: var(--k-sub); text-wrap: pretty; }\n.fd-few { display: grid; justify-items: start; gap: 4px; }\n.fd-few .k-btn { margin-inline-start: -10px; padding-inline: 10px; }\n.fd-who .fd-set { padding-inline: 0; }\n.fd-voices { display: grid; padding: 6px; }\n.fd-voice { display: flex; align-items: center; padding-inline-end: 8px; border-radius: 11px; }\n.fd-voice:hover { background: var(--k-hover); }\n.fd-voice > button:first-child { position: relative; flex: 1 1 auto; min-width: 0; padding: 8px; padding-inline-start: 38px; border: 0; border-radius: 11px; background: none; text-align: start; cursor: pointer; }\n.fd-voice > button:first-child::before { content: ''; position: absolute; inset-inline-start: 11px; top: 50%; width: 16px; height: 16px; box-sizing: border-box; translate: 0 -50%; border-radius: 50%; border: 1.5px solid var(--k-sub); }\n.fd-voice.is-on > button:first-child::before { border: 5px solid var(--k-text); }\n.fd-voice b { display: block; font-size: 14px; line-height: 20px; font-weight: 500; }\n.fd-voice small { display: block; font-size: 12px; line-height: 17px; color: var(--k-sub); }\n.fd .k-group > .fd-text { margin: 4px 8px 8px; }\n.fd .k-group > .fd-note { padding: 10px 16px; }\n.fd-share-what { display: flex; gap: 14px; }\n.fd-share-what .fd-still { width: 76px; height: 135px; border-radius: 12px; }\n.fd-share-what > div { min-width: 0; display: grid; align-content: center; gap: 10px; }\n.fd-self { display: grid; gap: 10px; padding: 12px; border-radius: 14px; background: var(--k-hover); }\n.fd-sending { display: grid; gap: 8px; justify-items: start; }\n.fd-sending span { min-width: 0; }\n.fd-sending b { display: block; font-size: 14px; line-height: 20px; font-weight: 500; }\n.fd-sending small { font-size: 12px; line-height: 17px; color: var(--k-sub); }\n.fd-bar { width: 100%; height: 6px; border-radius: 99px; overflow: hidden; background: var(--k-tabs); }\n.fd-bar b { display: block; height: 100%; background: var(--k-ink); transform-origin: left; transition: transform 0.3s ease; }\n.fd-page { position: absolute; inset: 0; z-index: 10; overflow-y: auto; scrollbar-width: thin; }\n.fd-page-in { box-sizing: border-box; max-width: 720px; margin: 0 auto; padding: 10px 20px 48px; display: flex; flex-direction: column; gap: 24px; }\n.fd-page-in.is-wide { max-width: 920px; }\n.fd-page-head { display: flex; align-items: center; gap: 6px; margin-inline-start: -10px; }\n.fd-page-head .fd-back { width: 40px; height: 40px; }\n.fd-page .fd-note { padding-inline: 4px; }\n.fd-set { text-align: start; }\n.fd-set.is-wide { flex-wrap: wrap; }\n.fd-set.is-wide > .k-row-main { flex: 1 1 220px; }\n.fd-set.is-wide > .k-row-end { max-width: 100%; }\nbutton.fd-set { width: 100%; border: 0; background: none; cursor: pointer; }\n.is-narrow .fd-set.is-wide > .k-row-end:has(> .fd-seg) { width: 100%; }\n.is-narrow .fd-seg { width: 100%; }\n.is-narrow .k-seg.fd-seg .k-seg-item { flex: 1 1 auto; height: auto; min-height: 36px; min-width: 0; padding: 4px 6px; line-height: 16px; white-space: normal; text-align: center; text-wrap: balance; }\n.fd-set .k-row-end > svg { color: var(--k-sub); }\n.fd .fd-select { width: auto; max-width: 280px; text-overflow: ellipsis; }\n.fd .fd-select.is-short { min-width: 84px; }\n.fd-danger { color: var(--k-mark-danger); }\n.fd-group-head { padding: 12px 16px 6px; font-size: 13px; line-height: 18px; color: var(--k-sub); border-bottom: 0 !important; }\n.fd .fd-taste { flex-wrap: wrap; gap: 8px; min-height: 0; padding-block: 12px; }\n.fd-taste > small { width: 100%; font-size: 13px; line-height: 18px; color: var(--k-sub); }\n.fd-taste .fd-chip svg:last-child { opacity: 0.6; }\n.fd .fd-looks-row { display: grid; gap: 12px; padding-block: 14px 16px; }\n.fd-looks { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 10px; }\n.fd-look { position: relative; display: grid; gap: 6px; padding: 0; border: 0; border-radius: 12px; background: none; font-size: 12px; line-height: 15px; text-align: center; cursor: pointer; }\n.fd-look img { width: 100%; aspect-ratio: 3 / 4; object-fit: cover; border-radius: 12px; display: block; background: var(--k-chip); transition: opacity 0.15s ease, filter 0.15s ease; }\n.fd-look > span { hyphens: auto; overflow-wrap: anywhere; }\n.fd-look > i { position: absolute; top: 6px; inset-inline-end: 6px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: rgb(0 0 0 / 0.6); color: #fff; }\n.fd-look.is-off { color: var(--k-sub); }\n.fd-look.is-off img { opacity: 0.32; filter: grayscale(1); }\n.fd-posters { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 20px 16px; }\n.fd-posters.is-small { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 16px 12px; }\n.fd-poster { position: relative; }\n.fd-poster > button:first-child { width: 100%; display: block; padding: 0; border: 0; border-radius: 14px; background: none; text-align: start; cursor: pointer; }\n.fd-poster .fd-still { width: 100%; height: auto; aspect-ratio: 9 / 16; border-radius: 14px; }\n.fd-poster .fd-still + .fd-new { position: absolute; top: 10px; inset-inline-start: 10px; width: 10px; height: 10px; box-shadow: 0 0 0 3px rgb(0 0 0 / 0.35); }\n.fd-poster b { display: block; margin-top: 8px; font-size: 14px; line-height: 19px; font-weight: 500; }\n.fd-poster small { display: block; font-size: 12px; line-height: 17px; color: var(--k-sub); }\n.fd .fd-poster-drop { position: absolute; top: 6px; inset-inline-end: 6px; width: 34px; height: 34px; border-radius: 50%; background: rgb(0 0 0 / 0.5); color: #fff; }\n.fd .fd-poster-drop:hover { background: rgb(0 0 0 / 0.72); }\n@media (hover: hover) {\n  .fd .fd-poster-drop { opacity: 0; transition: opacity 0.12s ease; }\n  .fd-poster:is(:hover, :focus-within) .fd-poster-drop { opacity: 1; }\n}\n.fd-tile { position: relative; display: flex; gap: 14px; box-sizing: border-box; width: 100%; height: 100vh; margin: 0; padding: 0; border: 0; border-radius: 12px; overflow: hidden; background: none; color: var(--k-text); font-family: var(--k-font); text-align: start; cursor: pointer; }\n.fd-tile.is-free { height: auto; aspect-ratio: 9 / 16; max-height: 420px; }\n.fd-tile-pic { position: relative; flex: 1 1 auto; display: flex; overflow: hidden; border-radius: 12px; background: #18181b; color: #fff; }\n.fd-tile-pic > img, .fd-tile-pic > .fd-still { flex: 1 1 0; min-width: 0; width: 100%; height: 100%; border-radius: 0; object-fit: cover; background: none; }\n.fd-tile:is(.is-wide, .is-large) .fd-tile-pic { flex: none; height: 100%; aspect-ratio: 9 / 16; }\n.fd-tile.is-first:is(.is-wide, .is-large) .fd-tile-pic { aspect-ratio: 27 / 20; }\n.fd-tile.is-first:not(.is-wide, .is-large) .fd-tile-pic > img + img { display: none; }\n.fd-tile-play { position: absolute; inset: 0; margin: auto; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; background: rgb(0 0 0 / 0.5); }\n.fd-tile:is(.is-small, .is-wide) .fd-tile-play { width: 34px; height: 34px; }\n.fd-tile:is(.is-small, .is-tall, .is-free) .fd-tile-play { bottom: 30%; }\n.fd-tile-foot { position: absolute; inset: auto 0 0; padding: 34px 10px 9px; background: linear-gradient(transparent, rgb(0 0 0 / 0.82)); color: #fff; }\n.fd-tile:is(.is-wide, .is-large) .fd-tile-foot { position: static; flex: 1 1 0; min-width: 0; align-self: center; padding: 0; background: none; color: inherit; }\n.fd-tile-foot > * { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; }\n.fd-tile-foot b { font-size: 14px; line-height: 18px; font-weight: 600; }\n.fd-tile.is-large .fd-tile-foot b { font-size: 17px; line-height: 22px; -webkit-line-clamp: 3; }\n.fd-tile-foot small { margin-top: 2px; font-size: 12px; line-height: 16px; opacity: 0.9; }\n.fd-tile:is(.is-wide, .is-large) .fd-tile-foot small { color: var(--k-sub); opacity: 1; }\n.fd-tile-foot > span { display: none; margin-top: 10px; font-size: 13px; line-height: 18px; -webkit-line-clamp: 6; }\n.fd-tile.is-large .fd-tile-foot > span { display: -webkit-box; }\n.fd-tile.is-small .fd-tile-foot b { -webkit-line-clamp: 1; }\n.fd-tile.is-small .fd-tile-pic > * { object-position: 50% 30%; }\n.fd-tile:focus-visible { outline: 2px solid var(--k-text); outline-offset: -2px; }\n@media (prefers-reduced-motion: reduce) {\n  .fd *, .fd *::after { transition: none !important; }\n  .fd-pane, .fd-veil, .fd-after, .fd-toast, .fd-fork, .fd-amb .fd-still { animation: none !important; }\n  .fd-card:not(.is-chosen, .is-other, :disabled) { animation: none; box-shadow: 0 0 0 4px rgb(255 255 255 / 0.62); }\n}";

// ——— base.js ———

// What every part of the window leans on: its words, the signs drawn with lines, the small parts of a page.

const ID = "p-8711b037a2db";
/** The name the app gave its page: the panel leads there under whatever address the page stands. */
const PAGE = "feed";

/* global WORDS -- words/, by language: panel/build.mjs puts them in */
/** The words of the window in the language of the panel; the root draws them anew when it changes (useLocale). */
const tx = (key, params) => t(WORDS, key, params);

const LINES = {
  heart: "M12 19.5s-7.5-4.4-7.5-9.7A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.3-7.5 9.7-7.5 9.7z",
  nope: "M12 19.5s-7.5-4.4-7.5-9.7A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.3-7.5 9.7-7.5 9.7zM5 4.5l14 15",
  share: "M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  mute: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM16 9.5l5 5M21 9.5l-5 5",
  voice: "M9 5.5a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0v-5zM5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  next: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  send: "M12 19V5M6 11l6-6 6 6",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.26 13.42L21.63 14.69L20.71 16.91L18.14 16.13L16.13 18.14L16.91 20.71L14.69 21.63L13.42 19.26L10.58 19.26L9.31 21.63L7.09 20.71L7.87 18.14L5.86 16.13L3.29 16.91L2.37 14.69L4.74 13.42L4.74 10.58L2.37 9.31L3.29 7.09L5.86 7.87L7.87 5.86L7.09 3.29L9.31 2.37L10.58 4.74L13.42 4.74L14.69 2.37L16.91 3.29L16.13 5.86L18.14 7.87L20.71 7.09L21.63 9.31L19.26 10.58Z",
  tune: "M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  grid: "M5.5 4h4A1.5 1.5 0 0 1 11 5.5v4A1.5 1.5 0 0 1 9.5 11h-4A1.5 1.5 0 0 1 4 9.5v-4A1.5 1.5 0 0 1 5.5 4zM14.5 4h4A1.5 1.5 0 0 1 20 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 13 9.5v-4A1.5 1.5 0 0 1 14.5 4zM5.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5v-4A1.5 1.5 0 0 1 5.5 13zM14.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z",
  bin: "M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5",
  full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  menu: "M4 7h16M4 12h16M4 17h10",
  again: "M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5",
};
/** A sign drawn with a line; `full`, it is filled too. */
const icon = (name, size = 18, { full = false, width = 1.75 } = {}) =>
  h(
    "svg",
    { class: name === "next" ? "fd-chev" : undefined, width: size, height: size, viewBox: "0 0 24 24", fill: full ? "currentColor" : "none", stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    h("path", { d: LINES[name] }),
  );
/** The signs that are spots and not lines. */
const playSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round", "aria-hidden": "true" }, h("path", { d: "M8 5.500v13l10.500-6.500z" }));
const stopSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, h("rect", { x: 6.5, y: 6.5, width: 11, height: 11, rx: 2 }));
const spots = (list, r) => list.map(([x, y]) => h("circle", { key: `${x} ${y}`, cx: x, cy: y, r, fill: "currentColor", stroke: "none" }));
const dotsSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true" }, spots([[5, 12], [12, 12], [19, 12]], 1.6));
const diceSign = (size = 18) =>
  h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.75, "aria-hidden": "true" }, h("rect", { x: 4, y: 4, width: 16, height: 16, rx: 4 }), spots([[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]], 1.4));

const names = (...list) => list.filter(Boolean).join(" ");

/** A button of the kit: `kind` is dark, outline, ghost or danger, `small` the lower one. */
const btn = (label, onClick, { kind, small, icon: sign, ...rest } = {}) => h("button", { type: "button", class: names("k-btn", kind && `k-btn-${kind}`, small && "k-btn-sm"), onClick, ...rest }, sign, label);
/** A button that is only a sign: `label` says it aloud and in the tip. */
const signBtn = (sign, label, onClick, { class: more, ...rest } = {}) => h("button", { type: "button", class: names("k-icon-btn is-plain", more), "aria-label": label, title: label, onClick, ...rest }, sign);

/** Names of voices come as names of files: with a capital they look like names. */
const cap = (text) => (text ? String(text)[0].toUpperCase() + String(text).slice(1) : "");
const markOf = (side) => (side === "a" ? "①" : "②");

function bytes(n) {
  if (n > 1024 ** 3) return tx("sizeGb", { n: (n / 1024 ** 3).toFixed(1) });
  return tx("sizeMb", { n: Math.round((n ?? 0) / 1024 ** 2) });
}

/** A picture of a look lies in the package: the panel gives it without asking anybody. */
const lookPicture = (look) => `/media/packages/${ID}/looks/${look}.jpg`;

/** A still in 9:16: the poster of a film, else the picture of its look. */
function Still({ file, look, class: more }) {
  const src = useAddress(file) ?? (look ? lookPicture(look) : null);
  return h("i", { class: names("fd-still", more) }, src ? h("img", { src, alt: "", loading: "lazy", draggable: false }) : diceSign(18));
}

/** The address of a film or a picture from the app's folder. A place that shows another one now never shows the former. */
function useAddress(name) {
  const [known, setKnown] = useState(null);
  useEffect(() => {
    if (!name) return undefined;
    let here = true;
    mediaUrl(name).then((url) => here && setKnown({ name, url }), () => here && setKnown({ name, url: null }));
    return () => {
      here = false;
    };
  }, [name]);
  return known && known.name === name ? known.url : null;
}

/** The last value seen by whoever is called later than drawn. */
function useNow(value) {
  const now = useRef(value);
  now.current = value;
  return now;
}

/** The width and the height of a part, so that the page lays itself out by its own size and not by the screen's. */
function useSize(part) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    const measure = () => part.current && setSize((was) => (was?.width === part.current.clientWidth && was?.height === part.current.clientHeight ? was : { width: part.current.clientWidth, height: part.current.clientHeight }));
    const watch = new ResizeObserver(measure);
    watch.observe(part.current);
    measure();
    return () => watch.disconnect();
  }, []);
  return size;
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** When a person was last seen before the window: a touch, a move of the pointer, a film that was playing. */
let seenAt = Date.now();
const seen = () => void (seenAt = Date.now());
/** So long after that a film that comes does not start by itself in an empty room, and is told of by voice instead. */
const AWAY_MS = 5 * 60_000;
const atHand = () => !document.hidden && Date.now() - seenAt < AWAY_MS;
if (typeof document !== "undefined") for (const sign of ["pointerdown", "pointermove", "keydown", "wheel"]) document.addEventListener(sign, seen, { capture: true, passive: true });

/** The page is out of sight: another tab, a closed window, a screen put to sleep. */
function useHidden() {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const look = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return hidden;
}

// ——— feed.js ———

// What the window knows and does: the state of the feed from its program, the works that go on, and the calls.

/** The state of the feed. `page`: somebody has the page before them, and is not told by voice what they see here. */
function useFeed({ page = false } = {}) {
  const program = useApi(ID);
  // This device may speak another language than the home: the program answers in the window's.
  const tongue = useLocale();
  const api = { ...program, call: (name, input) => program.call(name, { ...input, tongue }) };
  const place = usePanelState();
  const { tasks } = useTask();
  const [status, setStatus] = useState(null);
  const [problem, setProblem] = useState(null);
  const turn = useRef(0);
  const take = (answer, mine) => {
    // The answers may come in another order than they were asked for: the last one asked is the one that counts.
    if (mine !== turn.current) return;
    setStatus(answer);
    setProblem(null);
  };
  const reload = () => {
    const mine = ++turn.current;
    return api.call("status", { page: page && atHand() }).then((answer) => take(answer, mine), (error) => mine === turn.current && setProblem(error.message));
  };
  // Every change of a work of the app is a reason to look: a film has come, a file is ready.
  const works = (tasks ?? []).map((one) => `${one.id}:${one.state}`).join();
  useEffect(() => void reload(), [place.version, works, tongue]);
  /** A call that changes something: its answer, and the state after it. A refusal goes to `failed`. */
  const act = async (call, input, failed = setProblem) => {
    try {
      const answer = await api.call(call, input);
      if (answer?.series && answer?.trials) take(answer, ++turn.current);
      else await reload();
      return answer;
    } catch (error) {
      failed(error.message);
      return null;
    }
  };
  /** What a person has just done is seen at once: the program says the same a moment later. */
  const mark = (id, change) => setStatus((now) => now && { ...now, episodes: now.episodes.map((one) => (one.id === id ? { ...one, ...change } : one)) });
  return { api, place, go: place.go, tasks: tasks ?? [], status, problem, setProblem, reload, act, mark };
}

/** What the app still has to be allowed, by the panel's own list. */
function useRights() {
  const [access, setAccess] = useState(null);
  const load = () => rights().then(setAccess, () => setAccess({ asked: [], pending: 0 }));
  useEffect(() => void load(), []);
  return [access, setAccess];
}
const waitsFor = (access, right) => !!access?.asked?.some((one) => one.right === right && !one.allowed);

/** Works begun from this window: what each gives when it is done. Returns the way to wait for one by its id. */
function useAwaited(tasks, failed) {
  const waited = useRef(new Map());
  const ends = tasks.filter((one) => waited.current.has(one.id) && one.state !== "running");
  const key = ends.map((one) => one.id).join();
  useEffect(() => {
    for (const one of ends) {
      const done = waited.current.get(one.id);
      waited.current.delete(one.id);
      if (one.state === "done") done(one.result ?? {});
      else if (one.state !== "cancelled") failed(one.error || tx("failedWork"));
    }
  }, [key]);
  return (id, done) => void waited.current.set(id, done);
}

// ——— What follows from the state ———

const seriesOf = (status, id) => status.series.find((one) => one.id === id) ?? null;
const episodesOf = (status, id) => status.episodes.filter((one) => one.series === id).sort((a, b) => a.n - b.n);
/** The episode before this one: whose fork it answers. */
const beforeOf = (status, episode) => status.episodes.find((one) => one.id === episode?.after?.id) ?? null;
/** Whether the way chosen at a fork was the right one: the next episode knows it. Null: nobody knows yet. */
function guessed(status, episode) {
  if (!episode?.choice || !episode.chosen) return null;
  const next = status.episodes.find((one) => one.after?.id === episode.id);
  return next?.wrong ? episode.chosen !== next.wrong : null;
}
function scoreOf(status, id) {
  const known = episodesOf(status, id).map((one) => guessed(status, one)).filter((one) => one !== null);
  return { right: known.filter(Boolean).length, total: known.length };
}

/**
 * What is with the episode after the last one of a series, `state`:
 * `choice`, it waits for a choice at the fork; `film`, it is there already; `shooting`; `queued`, the camera is busy with
 * another one; `night`, by morning; `failed`; `season`, the last one ended a season; `model`, nobody to write it; `ask`, it
 * is shot when it is asked for.
 */
function nextOf(status, id) {
  const own = seriesOf(status, id);
  const list = episodesOf(status, id);
  const last = list.at(-1) ?? null;
  const n = (last?.n ?? 0) + 1;
  const camera = status.lanes?.shoot;
  const wanted = status.queue.find((one) => one.series === id);
  if (camera?.kind === "shoot" && camera.series === id) return { state: "shooting", n, last, task: camera.task };
  if (own?.failed) return { state: "failed", n, last, text: own.failed.text };
  if (wanted) return { state: wanted.by === "night" ? "night" : "queued", n, last };
  if (last && last.n % status.season === 0) return { state: "season", n, last };
  if (last?.choice && !last.chosen) return { state: "choice", n, last };
  // The first episode of a story of ours is written already; whatever follows is written by a model.
  if (status.brain !== "ready" && (last || !own?.story)) return { state: "model", n, last };
  return { state: "ask", n, last };
}
/** Whether the story has gone on after an episode: its fork is behind then. */
const wentOn = (status, episode) => status.episodes.some((one) => one.series === episode.series && one.n > episode.n);

// ——— hands.js ———

// What hands do with a film. Nothing here knows of the page: tests/player.test.mjs leads a pretend film by it.

/** A press as long as this is a hold and not a tap; a finger trembles by so many points, and wanders by so many while it holds. */
const HOLD_MS = 300;
const TREMBLE = 8;
const WANDER = 24;
/** A hold at a side plays this fast. */
const FAST = 2;
/** What an arrow key leads by, in seconds. */
const STEP = 3;

const filmTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * What hands do with a film, the way people know it from short videos. A tap stops it and starts it. A press held at the
 * left or the right third plays it twice as fast until it is let go or led away. A finger led across the picture leads
 * through the film from where it was, a finger on the line below puts it where the finger is; the film waits meanwhile and
 * goes on after. A mouse does the same, and so do two fingers on a trackpad and the arrow keys. A finger led up or down
 * scrolls the page.
 *
 * `tell(mode, playing)` hears what goes on: "fast", "seek" or null. `used()` may take a tap for something else, a sound the
 * browser has kept back. The element may be given another film. Returns what takes the hands off.
 */
function hands({ film, hand, line, rail, paint, used }, tell) {
  let mode = null; // what goes on: "fast", "seek" or null
  let press = null; // the finger that is down
  let roll = null; // two fingers on a trackpad: they have no "up", only silence
  let target = null; // where the film is being led to
  let rough = null; // the last place it was sent to roughly
  let skip = false; // the click at the end of a hold or of a drag is not a tap
  let frame = 0;

  const show = (next, playing) => {
    mode = next;
    tell(next, playing);
  };
  const length = () => (Number.isFinite(film.duration) ? film.duration : 0);
  const inside = (seconds) => Math.min(Math.max(seconds, 0), Math.max(0, length() - 0.05));
  const draw = () => paint(target ?? film.currentTime, length());
  const run = () => {
    cancelAnimationFrame(frame); // a film stopped and started within one frame is not drawn twice
    draw();
    frame = film.paused ? 0 : requestAnimationFrame(run);
  };
  const play = () => film.play().catch(() => tell(mode, !film.paused));

  // One place at a time: a finger gives more of them than the browser can find, the last one is what counts. Safari finds
  // the nearest whole picture five times as fast as the very one, and on a long way that is enough: there is one a second.
  const off = () => (target === null ? 0 : Math.abs(film.currentTime - target));
  const go = () => {
    if (off() > 1 && film.fastSeek && rough !== target) film.fastSeek((rough = target));
    else film.currentTime = target;
  };
  const lead = (seconds) => {
    target = inside(seconds);
    if (!film.seeking) go();
    draw();
  };
  const found = () => {
    if (off() > 0.01) go();
    draw();
  };
  const take = () => {
    // A film that has come to its end goes on too when it is led back.
    const was = !film.paused || film.ended;
    film.pause();
    show("seek");
    return was;
  };
  const leave = (was) => {
    if (off() > 0.01) film.currentTime = target;
    target = rough = null;
    if (was) play();
    show(null, was);
    draw();
  };
  const settle = () => {
    const { on, was, timer } = roll ?? {};
    clearTimeout(timer);
    roll = null;
    if (on) leave(was);
  };

  const hold = () => {
    // At its end a film has nothing to speed up, and a finger may be about to lead it back.
    if (press?.mode !== "wait" || !press.side || film.ended) return;
    press.mode = "fast";
    skip = true;
    press.was = !film.paused;
    film.playbackRate = FAST;
    // A phone lets a film with a sound start by a tap only: then there is nothing to speed up.
    if (film.paused) film.play().catch(() => press?.mode === "fast" && end({ pointerId: press.id }));
    show("fast", true);
  };
  const down = (event) => {
    if (press || event.button) return;
    settle();
    skip = false;
    film.preload = "auto";
    const on = event.currentTarget;
    const box = (on === line ? rail : on).getBoundingClientRect();
    press = { id: event.pointerId, on, x: event.clientX, y: event.clientY, left: box.left, width: box.width, mode: "wait" };
    try {
      on.setPointerCapture(event.pointerId);
    } catch {
      // the pointer is gone already
    }
    if (on === line) {
      press.mode = "seek";
      press.was = take();
      lead(((press.x - press.left) / press.width) * length());
      return;
    }
    const at = (press.x - press.left) / press.width;
    press.side = at < 1 / 3 || at > 2 / 3;
    press.timer = setTimeout(hold, HOLD_MS);
  };
  const move = (event) => {
    if (event.pointerId !== press?.id) return;
    const x = event.clientX - press.x;
    const y = event.clientY - press.y;
    if (press.mode === "seek") {
      lead(press.on === line ? ((event.clientX - press.left) / press.width) * length() : press.from + (x / press.width) * length());
      return;
    }
    // A finger laid at a side and led slowly has sped the film up on the way: from here on it leads.
    if (press.mode === "none" || Math.hypot(x, y) < (press.mode === "fast" ? WANDER : TREMBLE)) return;
    const across = Math.abs(x) > Math.abs(y);
    if (press.mode === "fast" && !across) return;
    clearTimeout(press.timer);
    skip = true;
    // Up or down is the page's: the browser scrolls it and takes the finger away.
    if (!across) return void (press.mode = "none");
    film.playbackRate = 1;
    const was = take();
    Object.assign(press, { mode: "seek", x: event.clientX, from: film.currentTime, was: press.was ?? was });
  };
  const end = (event) => {
    if (event.pointerId !== press?.id) return;
    const { mode, was, timer } = press;
    clearTimeout(timer);
    press = null;
    if (mode === "seek") leave(was);
    if (mode === "fast") {
      film.playbackRate = 1;
      if (!was) film.pause();
      show(null, was);
    }
  };
  const tap = (event) => {
    // A key has no hold and no drag before it.
    if (skip && event.detail) return void (skip = false);
    // Not every browser gives a pressed button the keys, and the arrows are to work after a tap.
    hand.focus({ preventScroll: true });
    if (used?.()) return;
    if (film.paused) play();
    else film.pause();
  };
  // While the finger speeds the film up or leads it the page under it stays.
  const still = (event) => {
    if ((press?.mode === "fast" || press?.mode === "seek") && event.cancelable) event.preventDefault();
  };
  const menu = (event) => press && event.preventDefault();

  const wheel = (event) => {
    if (press || (!roll?.on && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
    // Or the browser goes a page back.
    event.preventDefault();
    roll ??= { on: false, far: 0 };
    const x = event.deltaMode ? event.deltaX * 16 : event.deltaX;
    roll.far += x;
    clearTimeout(roll.timer);
    roll.timer = setTimeout(settle, 200);
    if (!roll.on) {
      if (Math.abs(roll.far) < TREMBLE) return;
      Object.assign(roll, { on: true, was: take() });
      target = film.currentTime;
    }
    // Fingers to the right lead forward, as they do on the picture.
    lead(target - (x / hand.clientWidth) * length());
  };
  const key = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return; // the browser's own
    const by = { ArrowRight: STEP, ArrowLeft: -STEP }[event.key];
    const to = by ? film.currentTime + by : { Home: 0, End: length() }[event.key];
    if (event.key === " " && event.currentTarget === line) tap(event);
    else if (to === undefined) return;
    else film.currentTime = inside(to);
    event.preventDefault();
    draw();
  };

  const anew = () => {
    clearTimeout(press?.timer);
    clearTimeout(roll?.timer);
    press = roll = target = rough = null;
    skip = false;
    show(null, false);
    draw();
  };

  const own = [
    ...[hand, line].flatMap((on) => [
      [on, "pointerdown", down],
      [on, "pointermove", move],
      [on, "pointerup", end],
      [on, "pointercancel", end],
      [on, "lostpointercapture", end],
      [on, "touchmove", still, { passive: false }],
      [on, "contextmenu", menu],
      [on, "wheel", wheel, { passive: false }],
      [on, "keydown", key],
    ]),
    [hand, "click", tap],
    [film, "emptied", anew],
    [film, "seeked", found],
    [film, "play", run],
    [film, "timeupdate", draw],
    [film, "loadedmetadata", draw],
  ];
  for (const [on, name, act, options] of own) on.addEventListener(name, act, options);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(press?.timer);
    clearTimeout(roll?.timer);
    for (const [on, name, act, options] of own) on.removeEventListener(name, act, options);
  };
}

// ——— film.js ———

// The film: one element that plays, its hands, its line, its sound.

/** Without a sound in one film, without it in the next: the person's own word. */
let quiet = false;
/** The elements that play; they live as long as the page. */
const films = new Set();
let touched = false;
/**
 * A browser lets a film sound after a person has touched the page, and Safari asks for a touch of every element: being
 * loaded in the moment of a press is enough. Called at every press, it does its work once.
 */
function letThemSound() {
  if (touched) return;
  touched = true;
  for (const one of films) if (one.paused) one.load();
}

/** So long a film has to go before it counts as watched, and this share of the way to its fork before it is not «skipped». */
const SEEN_MS = 1200;
const WATCHED = 0.5;

/**
 * `episode` may be another one at any time, or none: the element stays. `current`: it is the one before the person;
 * `held`: something lies over it and it waits. `tell(what)` hears the signs: seen, ended, again, skipped. `glow(film)`
 * gets the element some four times a second while it plays. `lead`, a ref, holds what may be done with the film that is
 * current, by the names of engine/remote.mjs; `goes({ plays, ended })` hears how it goes. `children` is a function of
 * `{ time, length, playing, fork }`: what stands over the film.
 */
function Film({ episode, current, held, near, mine, tell, glow, lead, goes, children }) {
  const film = useRef(null);
  const hand = useRef(null);
  const line = useRef(null);
  const rail = useRef(null);
  const done = useRef(null);
  const knob = useRef(null);
  const told = useRef(null);
  const src = useAddress(episode?.file);
  const poster = useAddress(episode?.still);
  const [mode, setMode] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(quiet);
  const [length, setLength] = useState(0);
  const [time, setTime] = useState(0);
  const [kept, setKept] = useState(false); // the browser has kept the sound back
  const [broken, setBroken] = useState(false);
  const went = useRef(true); // whether it went on when it was held
  const over = useRef(false); // it has come to its end since it was put here
  const keptNow = useNow(kept);
  const say = useNow(tell);
  const how = useNow(goes);

  useEffect(() => {
    const one = film.current;
    films.add(one);
    // Sixty times a second and not through the state: the line goes evenly and nothing else is drawn anew.
    const paint = (at, all) => {
      const share = all ? Math.min(1, at / all) : 0;
      done.current.style.transform = `scaleX(${share})`;
      knob.current.style.left = `${share * 100}%`;
      const text = `${filmTime(at)} / ${filmTime(all)}`;
      if (told.current.textContent === text) return;
      told.current.textContent = text;
      line.current.setAttribute("aria-valuenow", String(Math.round(at)));
      line.current.setAttribute("aria-valuetext", text);
    };
    const off = hands({ film: one, hand: hand.current, line: line.current, rail: rail.current, paint, used: () => keptNow.current && (unmute(), true) }, (next, on) => {
      setMode(next);
      if (on !== undefined) setPlaying(on);
    });
    return () => {
      off();
      films.delete(one);
    };
  }, []);

  const start = () => {
    const one = film.current;
    if (one.ended) one.currentTime = 0;
    one.muted = quiet;
    one.play().catch((error) => {
      if (error.name !== "NotAllowedError" || one.muted) return;
      one.muted = true;
      setKept(true);
      one.play().catch(() => {});
    });
  };
  const unmute = () => {
    quiet = false;
    setKept(false);
    film.current.muted = false;
    if (film.current.paused) start();
  };
  const sound = () => {
    if (keptNow.current) return unmute();
    quiet = !film.current.muted;
    film.current.muted = quiet;
  };

  useEffect(() => {
    over.current = false;
    went.current = true;
    setTime(0);
    setLength(0);
    setKept(false);
    setBroken(false);
  }, [src]);
  useEffect(() => {
    if (!src || !current) return undefined;
    // A film that came by itself waits for a press when nobody has been here for a while.
    went.current = atHand();
    if (!held && went.current) start();
    return () => film.current?.pause();
  }, [src, current]);
  useEffect(() => {
    if (!src || !current) return;
    if (held) {
      went.current = !film.current.paused;
      film.current.pause();
    } else if (went.current) start();
  }, [held]);

  // What it was for the person. A film passed by before it has said anything was passed by.
  useEffect(() => {
    if (!current || !playing || !episode || episode.seen) return undefined;
    const timer = setTimeout(() => say.current("seen"), SEEN_MS);
    return () => clearTimeout(timer);
  }, [current, playing, episode?.id]);
  const far = useNow({ time, length, episode });
  useEffect(() => {
    if (!current || !episode) return undefined;
    return () => {
      const { time: at, length: all, episode: one } = far.current;
      if (one?.id !== episode.id || one.ended || one.chosen || over.current) return;
      if (at < (one.choiceAt ?? all ?? 0) * WATCHED || !all) say.current("skipped", episode);
    };
  }, [current, episode?.id]);

  // What is said aloud does with the film what a hand does.
  useEffect(() => {
    if (!current || !lead) return undefined;
    const one = film.current;
    const hands = !src
      ? null
      : {
          play: () => one.paused && start(),
          pause: () => one.pause(),
          again: () => ((one.currentTime = 0), start()),
          mute: () => (one.muted = quiet = true),
          sound: () => {
            const went = !one.paused;
            quiet = false;
            setKept(false);
            one.muted = false;
            // A browser that has not been touched stops a film that begins to sound: it goes on as it went before.
            setTimeout(() => went && one.paused && start(), 120);
          },
        };
    lead.current = hands;
    // The film that comes may have taken the place already.
    return () => {
      if (lead.current === hands) lead.current = null;
    };
  }, [current, src]);
  useEffect(() => {
    if (current) how.current?.({ plays: playing, ended: !playing && over.current });
  }, [current, playing, src]);

  const fork = !!episode?.choiceAt && time >= episode.choiceAt - 0.1;
  const name = tx(playing ? "playerPause" : "playerPlay");
  const cover = !episode || !src || (time === 0 && !playing);
  // A film goes from the left to the right in every language.
  return h(
    "div",
    { class: names("fd-screen fd-film", mode ? `is-${mode}` : playing || !src ? "" : "is-paused", fork && "is-fork", !episode && "is-empty"), dir: "ltr" },
    h("video", {
      ref: film,
      // A phone shows nothing of a film before it is started, unless it is asked for a moment of it.
      src: src ? `${src}#t=0.001` : undefined,
      playsInline: true,
      disablePictureInPicture: true,
      preload: near ? "auto" : "metadata",
      hidden: !episode,
      onPlay: (event) => {
        setPlaying(true);
        if (over.current && event.target.currentTime < 1) (over.current = false), say.current("again");
      },
      onPause: () => setPlaying(false),
      onEnded: () => {
        over.current = true;
        say.current("ended");
      },
      onVolumeChange: (event) => setMuted(event.target.muted),
      onLoadedMetadata: (event) => setLength(event.target.duration),
      onLoadedData: (event) => current && glow(event.target),
      onTimeUpdate: (event) => {
        setTime(event.target.currentTime);
        if (!current) return;
        glow(event.target);
        if (!event.target.paused) seen();
      },
      onError: () => src && setBroken(true),
    }),
    cover && poster && h("img", { class: "fd-film-cover", src: poster, alt: "" }),
    h("button", { type: "button", ref: hand, class: "fd-film-hand", "aria-label": name, hidden: !episode }, h("span", { class: "fd-film-sign" }, playSign(26))),
    broken && h("p", { class: "fd-film-broken" }, tx("playerBroken")),
    mine && time >= mine[0] && time <= mine[1] && h("div", { class: "fd-mine" }, tx("playerMine")),
    h("div", { class: "fd-film-fast", "aria-hidden": "true" }, `${FAST}×`, h("span", null, playSign(10), playSign(10))),
    h("div", { ref: told, class: "fd-film-time", "aria-hidden": "true" }),
    kept && h("button", { type: "button", class: "fd-film-kept", onClick: unmute }, icon("mute", 17), tx("playerUnmute")),
    h("div", { class: "fd-film-over", dir: document.documentElement.dir || "ltr" }, children({ time, length, playing, fork, sound, muted: muted || kept })),
    h(
      "div",
      { ref: line, class: "fd-film-line", role: "slider", tabIndex: episode ? 0 : -1, "aria-label": tx("playerSeek"), "aria-valuemin": 0, "aria-valuemax": Math.round(length), hidden: !episode },
      h(
        "div",
        { ref: rail, class: "fd-film-rail" },
        h("div", { class: "fd-film-track" }, h("i", { ref: done, class: "fd-film-done" })),
        episode?.choiceAt > 0 && length > episode.choiceAt && h("i", { class: "fd-film-fork", style: { left: `${(episode.choiceAt / length) * 100}%` } }),
        h("i", { ref: knob, class: "fd-film-knob" }),
      ),
    ),
  );
}

const soundBtn = (muted, onClick) => signBtn(icon(muted ? "mute" : "sound", 20), tx(muted ? "playerUnmute" : "playerMute"), onClick, { class: "fd-round fd-sound" });

// ——— said.js ———

// The page and what is said aloud: it tells the program what a person has before them, and hears what they said to it
// (engine/remote.mjs). «Первый» and «нравится» are then about the film on the screen, «пауза» and «дальше» are done by it.

/** The name of this window among the open ones: a word is for one of them. */
const NAME = `p${Math.random().toString(36).slice(2, 10)}`;
/** The program forgets a page that has been silent for 45 s. */
const TELL_MS = 20_000;
/** A film that gives way to the next one stops and starts within a moment: it is told of once. */
const SETTLE_MS = 150;
/** An older panel has no such word, and then nothing is said to the page. */
const useWord = sdk.useWord ?? (() => {});

/** `shows`: what is on the screen, as Remote.here takes it. `lead(what)` does what was said, a name of ORDERS there. */
function useSaid({ api, reload }, shows, hidden, lead) {
  const now = useNow(shows);
  const tell = useNow((gone) => api.call("here", gone ? { page: NAME, gone } : { page: NAME, ...now.current }).catch(() => {}));
  useEffect(() => {
    if (hidden) return void tell.current(true);
    const settled = setTimeout(() => atHand() && tell.current(), SETTLE_MS);
    const again = setInterval(() => atHand() && tell.current(), TELL_MS);
    return () => {
      clearTimeout(settled);
      clearInterval(again);
    };
  }, [hidden, JSON.stringify(shows)]);
  useEffect(() => () => void tell.current(true), []);
  useWord((word) => {
    const [what, page] = String(word).split(":");
    if (page !== NAME) return;
    // Something was changed by the words: a choice, a mark, a voice. It is seen at once.
    if (what === "look") reload();
    else lead(what);
  });
}

// ——— fork.js ———

// The fork at the end of a film: the cards the film itself draws are the buttons, and what comes of the choice stands
// under them.

/** So long the choice is looked at before the reel goes on by itself. */
const LOOK_MS = 1900;

/**
 * `shown`: the cards are on the picture now, `current`: before the person. `choose(side)` says the choice. `onward()` leads
 * to what comes next. A director's film draws its fork wherever it likes, so its cards are drawn here.
 */
function Fork({ feed, episode, shown, current, choose, onward }) {
  const { status, act } = feed;
  const { choice } = episode;
  const past = wentOn(status, episode);
  const own = episode.mode === "code";
  // Chosen just now, before these eyes: then the reel goes on by itself.
  const [fresh, setFresh] = useState(false);
  const stay = useRef(false);
  const next = nextOf(status, episode.series);
  const goes = ["shooting", "queued", "night"].includes(next.state);
  const go = useNow(onward);
  useEffect(() => setFresh(false), [episode.id]);
  // Chosen aloud: the same as by a press.
  const was = useRef(episode);
  useEffect(() => {
    const before = was.current;
    was.current = episode;
    if (before.id === episode.id && !before.chosen && episode.chosen && shown && current) setFresh(true);
  }, [episode.id, episode.chosen]);
  useEffect(() => {
    if (!fresh || !goes) return undefined;
    let timer = 0;
    const wait = () => (timer = setTimeout(() => (stay.current ? wait() : (setFresh(false), go.current())), LOOK_MS));
    wait();
    return () => clearTimeout(timer);
  }, [fresh, goes]);
  if (!shown && !own) return null;
  const pick = (side) => {
    if (past || episode.chosen === side) return;
    setFresh(true);
    choose(side);
  };
  const card = (side) => {
    const { title, price } = choice[side];
    return h(
      "button",
      {
        type: "button", key: side, disabled: past, "aria-pressed": episode.chosen === side, onClick: () => pick(side),
        class: names("fd-card", `is-${side}`, own && "has-view", episode.chosen && (episode.chosen === side ? "is-chosen" : "is-other")),
        "aria-label": [markOf(side), title, price].filter(Boolean).join(" "),
      },
      own && h("span", null, h("em", null, markOf(side)), h("b", null, title), price && h("small", null, price)),
    );
  };
  return h(
    "div",
    { class: names("fd-fork", own && "has-view", episode.chosen && "is-made"), hidden: !shown },
    card("a"),
    own && h("p", null, choice.q),
    card("b"),
    episode.chosen &&
      !past &&
      h("div", { class: "fd-after", onPointerEnter: () => (stay.current = true), onPointerLeave: () => (stay.current = false) }, h(After, { feed, next, series: episode.series, act })),
  );
}

/** What comes after a choice, in a line, and the tick that decides about it. */
function After({ feed, next, series }) {
  const { status, act, go } = feed;
  const { n } = next;
  const ask = (call, input) => () => act(call, input);
  if (next.state === "season") return h("div", { class: "fd-after-row" }, h("b", null, tx("seasonOver")));
  if (next.state === "model") return h("div", { class: "fd-after-row" }, h("span", null, tx("nextNeedsModel")), btn(tx("connect"), () => go("character", "brain"), { small: true, class: "k-btn k-btn-sm fd-white" }));
  const words = { shooting: "nextShooting", queued: "nextQueued", night: "nextNight", failed: "nextFailed", film: "nextShooting" }[next.state];
  return [
    h(
      "div",
      { class: "fd-after-row", key: "next" },
      next.state === "ask" || next.state === "failed" || next.state === "night"
        ? [words && h("span", { key: "words" }, tx(words, { n })), btn(tx(next.state === "ask" ? "shootNext" : next.state === "night" ? "shootNow" : "again", { n }), ask("next", { series }), { small: true, class: "k-btn k-btn-sm fd-white", key: "shoot" })]
        : [h("i", { class: "fd-spin", key: "spin" }), h("span", { key: "words" }, tx(words ?? "nextQueued", { n }))],
    ),
    h("div", { class: "fd-after-row is-tick", key: "tick" }, h("span", { onClick: ask("configure", { pace: status.pace === "now" ? "ask" : "now" }) }, tx("paceTick")), h(Switch, { on: status.pace === "now", label: tx("paceTick"), onChange: (on) => act("configure", { pace: on ? "now" : "ask" }) })),
  ];
}

/** The sign of a way chosen: right, wrong, or not known yet. */
const guessSign = (right, n) => h("em", { class: names("fd-guess", right === true && "is-ok", right === false && "is-bad") }, right === null ? n : icon(right ? "check" : "close", 13, { width: 2.4 }));

// ——— pane.js ———

// What opens over the page: a card at a side of a wide page, a sheet from below on a narrow one.

/** `at`: where the card stands on a wide page, "start", "end" or "right". Closed by Escape and by a press beside it. */
function Pane({ title, at = "end", wide, onClose, children }) {
  const card = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    card.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  const key = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  };
  return h(
    "div",
    { class: names("fd-veil", `is-${at}`), onClick: (event) => event.target === event.currentTarget && onClose(), onKeyDown: key },
    h(
      "div",
      { ref: card, class: names("fd-pane", wide && "is-wide"), role: "dialog", "aria-label": title, tabIndex: -1 },
      h("div", { class: "fd-pane-head" }, h("b", null, title), signBtn(icon("close", 17), tx("close"), onClose, { class: "fd-pane-close" })),
      h("div", { class: "fd-pane-body" }, children),
    ),
  );
}

/** A row of a list in a pane or in a column: a picture or a sign, a name, a word under it. */
function Line({ picture, name, sub, end, now, onClick, plain, title }) {
  const inner = [picture, h("span", { key: "text" }, h("b", null, name), sub && h("small", null, sub)), end];
  return onClick ? h("button", { type: "button", class: names("fd-line-row", now && "is-now", plain && "is-plain"), "aria-current": now ? "true" : undefined, title, onClick }, inner) : h("div", { class: names("fd-line-row is-off", now && "is-now", plain && "is-plain") }, inner);
}

/** A field of one line with a button to send it: a wish, an idea of one's own. There are no forms in an app's window. */
function Ask({ label, hint, sent, onSend, value, onInput, big }) {
  const send = () => value.trim() && onSend(value.trim());
  return h(
    "div",
    { class: names("fd-ask", big && "is-big") },
    h("input", {
      type: "text", value, placeholder: hint, "aria-label": label, maxLength: 600, enterkeyhint: "send",
      onInput: (event) => onInput(event.target.value),
      onKeyDown: (event) => event.key === "Enter" && !event.isComposing && (event.preventDefault(), send()),
    }),
    signBtn(icon("send", 17), sent, send, { disabled: !value.trim() }),
  );
}

// ——— wait.js ———

// The last place of a reel, where there is no film yet: what is being shot, what it waits for, what a person may do.

/** The steps of a film by the percent of its work (engine/build.mjs). */
const STEPS = [["stepScript", 24], ["stepVoice", 45], ["stepPicture", 93], ["stepCheck", 101]];

function Steps({ percent, text }) {
  const now = STEPS.findIndex(([, to]) => percent < to);
  return h(
    "ol",
    { class: "fd-making" },
    STEPS.map(([name], i) => h("li", { key: name, class: i < now ? "is-ok" : i === now ? "is-now" : "" }, i < now ? icon("check", 15, { width: 2.4 }) : h("i"), h("span", null, tx(name), i === now && text && h("small", null, text)))),
  );
}

/** A film being made: whose it is, how far it is, how to stop it. */
function Making({ feed, camera, children }) {
  const { status, act } = feed;
  const { task } = useTask(camera.task ?? "—");
  const own = seriesOf(status, camera.series);
  const again = camera.kind === "revoice";
  return [
    h("h2", { key: "title" }, again ? tx("makingVoice") : camera.n > 1 ? tx("makingNext", { title: own?.title ?? camera.title, n: camera.n }) : own?.title ?? camera.title),
    !again && camera.n === 1 && own?.pitch && h("p", { key: "pitch" }, own.pitch),
    h(Steps, { key: "steps", percent: again ? Math.max(24, task?.percent ?? 0) : (task?.percent ?? 0), text: task?.text }),
    h("p", { key: "leave", class: "is-soft" }, tx("makingLeave")),
    children,
    h("button", { key: "stop", type: "button", class: "fd-quiet", disabled: task?.cancelRequested, onClick: () => act("cancel", { lane: "shoot" }) }, tx(task?.cancelRequested ? "stopping" : "stop")),
  ];
}

/** Stories known already while the first one is shot: a tap puts another first. */
function Following({ feed }) {
  const { status, act } = feed;
  const cards = status.trials.rows.filter((row) => row.state === "card");
  if (!cards.length) return null;
  return h(
    "div",
    { class: "fd-following" },
    h("small", null, tx("following")),
    h(
      "div",
      null,
      cards.map((row) =>
        h(
          "button",
          { type: "button", key: row.story, class: names("fd-story", row.tapped && "is-first"), onClick: () => act("tap", { story: row.story }), title: tx("tapFirst") },
          h("img", { src: lookPicture(row.look), alt: "", draggable: false }),
          h("span", null, h("b", null, row.title), h("small", null, row.tapped ? tx("rowFirst") : row.genre)),
        ),
      ),
    ),
  );
}

/** The slot of «Для вас»: the trials and whatever else is on the camera. */
function WaitForYou({ feed, open }) {
  const { status, act, go } = feed;
  const { trials, halted, lanes } = status;
  const camera = lanes.shoot;
  const picture = camera ? seriesOf(status, camera.series)?.look : trials.rows.find((row) => row.look && row.state !== "film")?.look;
  const inside = () => {
    if (camera) return h(Making, { feed, camera }, h(Following, { key: "following", feed }));
    if (trials.over) return h(Over, { feed, open });
    if (halted?.why === "failed") return [h("h2", { key: "t" }, tx("haltedFailed")), h("p", { key: "p" }, halted.text), btn(tx("again"), () => act("resume"), { key: "b", class: "k-btn fd-white" })];
    if (halted?.why === "stopped") return [h("h2", { key: "t" }, tx("haltedStopped")), btn(tx("goOn"), () => act("resume"), { key: "b", class: "k-btn fd-white" }), h(Following, { key: "following", feed })];
    if (halted?.why === "dry" && status.brain !== "ready") return [h("h2", { key: "t" }, tx("dry")), h("p", { key: "p" }, tx("dryNoModel")), btn(tx("connect"), () => go("character", "brain"), { key: "b", class: "k-btn fd-white" })];
    if (halted) return [h("h2", { key: "t" }, tx("dry")), h("p", { key: "p" }, tx("dryLater")), btn(tx("again"), () => act("resume"), { key: "b", class: "k-btn fd-white" })];
    if (!trials.on) return [h("h2", { key: "t" }, tx("pickTitle")), h("p", { key: "p" }, tx("pickText")), btn(tx("pickStart"), () => act("more"), { key: "b", class: "k-btn fd-white", icon: diceSign(17) })];
    const unseen = status.episodes.find((one) => one.file && !one.seen);
    if (unseen) return [h("h2", { key: "t" }, tx("unseenTitle")), h("p", { key: "p" }, tx("unseenText")), btn(tx("unseenWatch"), () => open(unseen.id), { key: "b", class: "k-btn fd-white", icon: playSign(15) })];
    return [h("i", { key: "s", class: "fd-spin is-big" }), h("h2", { key: "t" }, tx("choosing")), h(Following, { key: "following", feed })];
  };
  return h("div", { class: "fd-wait" }, picture && h("img", { class: "fd-wait-back", src: lookPicture(picture), alt: "", draggable: false }), h("div", { class: "fd-wait-in" }, inside()));
}

/** All five were shown: what has caught goes on, or five more. */
function Over({ feed, open }) {
  const { status, act, go } = feed;
  const [idea, setIdea] = useState("");
  const caught = status.series.filter((one) => status.episodes.some((film) => film.series === one.id && (film.chosen || film.rating === "like")));
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) go("feed", "series", answer.series);
  };
  return [
    h("h2", { key: "t" }, tx(caught.length ? "overTitle" : "overNone")),
    h("p", { key: "p" }, tx(caught.length ? "overText" : "overNoneText")),
    caught.length > 0 && h("div", { key: "list", class: "fd-over-list" }, caught.slice(-3).reverse().map((one) => h(Line, { key: one.id, picture: h(Still, { file: episodesOf(status, one.id).at(-1)?.still, look: one.look }), name: one.title, sub: stateOf(status, one.id), end: icon("next", 16), onClick: () => go("feed", "series", one.id) }))),
    h(Ask, { key: "own", label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own }),
    btn(tx("fiveMore"), () => act("more"), { key: "more", class: "k-btn fd-white", icon: diceSign(17) }),
  ];
}

/** A series in a word: what is with its next episode. */
function stateOf(status, id) {
  const next = nextOf(status, id);
  const fresh = status.episodes.some((one) => one.series === id && one.file && !one.seen);
  if (fresh) return tx("stateFresh");
  if (next.state === "ask" || next.state === "model") return next.last ? tx("stateAt", { n: next.last.n, of: Math.ceil(next.last.n / status.season) * status.season }) : tx("stateNone");
  return tx({ shooting: "stateShooting", queued: "stateQueued", night: "stateNight", failed: "stateFailed", season: "stateSeason", choice: "stateChoice" }[next.state], { n: next.n });
}

/** The slot after the last episode of a series. */
function WaitNext({ feed, id, back }) {
  const { status, act, go } = feed;
  const [wish, setWish] = useState("");
  const own = seriesOf(status, id);
  const next = nextOf(status, id);
  const { n, last } = next;
  const camera = status.lanes.shoot;
  const shoot = () => act("next", { series: id, ...(wish.trim() ? { wish: wish.trim() } : {}) });
  const white = (label, onClick) => btn(label, onClick, { key: "b", class: "k-btn fd-white" });
  const title = (name) => h("h2", { key: "t" }, tx(name, { n }));
  const inside = () => {
    if (next.state === "shooting") return h(Making, { feed, camera });
    if (next.state === "choice") return [title("episodeN"), h("p", { key: "p" }, tx("nextAfterChoice", { n: last.n })), white(tx("toFork"), back)];
    if (next.state === "queued") return [h("i", { key: "s", class: "fd-spin is-big" }), title("nextQueued"), camera && h("p", { key: "p" }, tx("nextBusy", { what: seriesOf(status, camera.series)?.title ?? camera.title }))];
    if (next.state === "night") return [title("nextNight"), h("p", { key: "p" }, tx("nextNightText")), white(tx("shootNow"), shoot)];
    if (next.state === "failed") return [title("nextFailed"), next.text && h("p", { key: "p" }, next.text), white(tx("again"), shoot)];
    if (next.state === "model") return [title("episodeN"), h("p", { key: "p" }, tx("nextNeedsModel")), white(tx("connect"), () => go("character", "brain"))];
    if (next.state === "season") {
      const { right, total } = scoreOf(status, id);
      return [title("seasonOver"), total > 0 && h("p", { key: "g", class: "fd-score-big" }, tx("guessed", { right, total })), h("p", { key: "p" }, tx("seasonText")), white(tx("seasonNext"), shoot)];
    }
    const picked = last?.chosen && last.choice?.[last.chosen]?.title;
    return [
      title("episodeN"),
      h("p", { key: "p" }, picked ? tx("nextPicked", { title: picked }) : (own?.pitch ?? "")),
      h("textarea", { key: "w", rows: 2, value: wish, maxLength: 600, "aria-label": tx("wishLabel"), placeholder: own?.wish || tx("wishHint"), onInput: (event) => setWish(event.target.value) }),
      white(tx("shootNext", { n }), shoot),
    ];
  };
  return h("div", { class: "fd-wait" }, h(Still, { file: last?.still, look: own?.look, class: "fd-wait-back" }), h("div", { class: "fd-wait-in" }, inside()));
}

// ——— mine.js ———

// «Мои серии»: the series a person goes on with, and the trials that were only looked at.

/** A series is begun when a person had a word in it: a choice, an idea of their own, a second episode. */
const isBegun = (status, one) => !one.trial || one.episodes > 1 || status.episodes.some((film) => film.series === one.id && film.chosen);
/** The series, the last touched first. */
function begunOf(status) {
  const last = (one) => episodesOf(status, one.id).at(-1)?.builtAt ?? one.startedAt ?? "";
  return status.series.filter((one) => isBegun(status, one)).sort((a, b) => last(b).localeCompare(last(a)));
}

/** To remove a series is asked about first: its films go from the disk. */
const dropSeries = async ({ act }, one) => (await ask({ title: tx("dropAsk", { title: one.title }), text: tx("dropText"), ok: tx("drop"), danger: true })) && act("drop", { id: one.id });

function Poster({ feed, one, small }) {
  const { status, go } = feed;
  const films = episodesOf(status, one.id);
  const fresh = films.some((film) => film.file && !film.seen);
  return h(
    "li",
    { class: "fd-poster" },
    h("button", { type: "button", onClick: () => go("feed", "series", one.id) }, h(Still, { file: films.at(-1)?.still, look: one.look }), fresh && h("i", { class: "fd-new" }), h("b", null, one.title), h("small", null, small ? one.genre : stateOf(status, one.id))),
    signBtn(icon("bin", 16), tx("dropOne", { title: one.title }), () => dropSeries(feed, one), { class: "fd-poster-drop" }),
  );
}

function Mine({ feed, onBack }) {
  const { status, act, go } = feed;
  const [idea, setIdea] = useState("");
  const begun = begunOf(status);
  const trials = status.series.filter((one) => !isBegun(status, one) && one.episodes > 0);
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) go("feed", "series", answer.series);
  };
  return h(
    "div",
    { class: "fd-page" },
    h(
      "div",
      { class: "fd-page-in is-wide" },
      h("div", { class: "fd-page-head" }, h("button", { type: "button", class: "k-icon-btn is-plain fd-back", "aria-label": tx("back"), title: tx("back"), onClick: onBack }, icon("next", 20)), h("h1", { class: "k-h1" }, tx("mine"))),
      h(Ask, { label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own, big: true }),
      begun.length > 0 ? h("ul", { class: "fd-posters" }, begun.map((one) => h(Poster, { key: one.id, feed, one }))) : h("p", { class: "k-lead" }, tx("mineEmpty")),
      trials.length > 0 && h("h2", { class: "k-h3" }, tx("mineTrials")),
      trials.length > 0 && h("ul", { class: "fd-posters is-small" }, trials.map((one) => h(Poster, { key: one.id, feed, one, small: true }))),
    ),
  );
}

// ——— reel.js ———

// The reel: one thing on the screen, the next one a swipe, a turn of a wheel or an arrow away. The browser scrolls it and
// stops at every place itself. Three elements play for the whole reel, each goes from the place it has left to the one that
// comes, so a sound that was once allowed stays allowed.

/** After a step of a mouse wheel the next one waits so long: a wheel that is spun is one step. */
const REST_MS = 420;
/** A wheel falls silent for so long between two gestures. */
const SILENCE_MS = 160;

/** A wheel with steps of a mouse and not two fingers on a trackpad: the browser says it in lines, or in whole notches. */
const notched = (event) => event.deltaMode !== 0 || (event.wheelDeltaY !== undefined && event.wheelDeltaY !== 0 && event.wheelDeltaY % 120 === 0 && Math.abs(event.deltaY) >= 40);

/** Something under the pointer can still be scrolled that way: then the wheel is its own. */
function ownScroll(event, reel) {
  for (let part = event.target; part && part !== reel; part = part.parentElement) {
    const room = event.deltaY > 0 ? part.scrollHeight - part.clientHeight - part.scrollTop : part.scrollTop;
    if (room > 1 && part.scrollHeight > part.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(part).overflowY)) return true;
  }
  return false;
}

/**
 * `keys` name the places in their order, `at` is the one on the screen, `onAt(i)` hears of another one. `place(i, how)`
 * draws a place, `how` is `{ current, near }`; a place out of the reel is asked for with -1. `control` gets `{ step, to }`.
 */
function Reel({ keys, at, onAt, place, control }) {
  const reel = useRef(null);
  const now = useNow({ at, count: keys.length, onAt });
  const height = () => reel.current?.clientHeight ?? 0;
  const to = (i, smooth = true) => {
    const next = Math.min(Math.max(i, 0), now.current.count - 1);
    const far = Math.abs(next - now.current.at) > 1;
    reel.current?.scrollTo({ top: next * height(), behavior: smooth && !far && !calm() ? "smooth" : "instant" });
  };
  const step = (by) => to(now.current.at + by);
  if (control) control.current = { step, to };

  const scrolled = () => {
    const all = height();
    if (!all) return;
    const next = Math.min(Math.max(Math.round(reel.current.scrollTop / all), 0), now.current.count - 1);
    if (next !== now.current.at) now.current.onAt(next);
  };
  // Put to its place when the place was not come to by a scroll: another reel, a film more, another size of the window.
  useEffect(() => {
    const settle = () => {
      const all = height();
      if (all && Math.round(reel.current.scrollTop / all) !== now.current.at) reel.current.scrollTo({ top: now.current.at * all, behavior: "instant" });
    };
    settle();
    let size = height();
    const watch = new ResizeObserver(() => {
      if (height() === size) return;
      size = height();
      reel.current.scrollTo({ top: now.current.at * size, behavior: "instant" });
    });
    watch.observe(reel.current);
    return () => watch.disconnect();
  }, [keys.join("|"), at]);

  useEffect(() => {
    const on = reel.current;
    let rest = 0;
    let last = 0;
    let mouse = false;
    const wheel = (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || ownScroll(event, on)) return;
      // What a gesture is made with is said by its first word.
      if (event.timeStamp - last > SILENCE_MS) mouse = notched(event);
      last = event.timeStamp;
      if (!mouse) return;
      event.preventDefault();
      if (event.timeStamp < rest) return;
      rest = event.timeStamp + REST_MS;
      step(Math.sign(event.deltaY));
    };
    on.addEventListener("wheel", wheel, { passive: false });
    return () => on.removeEventListener("wheel", wheel);
  }, []);

  const seats = [0, 1, 2].map((seat) => {
    const i = [at - 1, at, at + 1].find((one) => ((one % 3) + 3) % 3 === seat);
    const there = i >= 0 && i < keys.length;
    return h("section", { key: seat, class: "fd-slot", style: { top: `${Math.max(i, 0) * 100}%` }, hidden: !there, inert: i !== at, "aria-hidden": i !== at }, place(there ? i : -1, { current: there && i === at, near: i === at + 1 }));
  });
  return [
    h("div", { key: "reel", ref: reel, class: "fd-reel", onScroll: scrolled }, h("div", { class: "fd-stops" }, keys.map((key) => h("i", { key }))), seats),
    h("div", { key: "steps", class: "fd-steps-by" }, signBtn(icon("up", 20), tx("reelUp"), () => step(-1), { class: "fd-step", disabled: at <= 0 }), signBtn(icon("down", 20), tx("reelDown"), () => step(1), { class: "fd-step", disabled: at >= keys.length - 1 })),
  ];
}

// ——— rows.js ———

// The rows of the settings, as the panel's own pages have them.

const Row = ({ name, sub, end, wide, onClick }) =>
  h(onClick ? "button" : "div", { class: names("k-row fd-set", wide && "is-wide", onClick && "k-row-link"), ...(onClick ? { type: "button", onClick } : {}) }, h("span", { class: "k-row-main" }, h("span", { class: "k-row-t" }, name), sub && h("span", { class: "k-row-s" }, sub)), end && h("span", { class: "k-row-end" }, end));

const Section = ({ title, note, children, plain }) =>
  h("section", { class: "k-section" }, h("div", { class: "k-section-head" }, h("h2", { class: "k-section-title" }, title)), plain ? children : h("div", { class: "k-group" }, children), note && h("p", { class: "fd-note" }, note));

/** One of a few, side by side. `list` is `[[value, name], …]`. */
const OneOf = ({ label, value, list, onPick }) =>
  h("div", { class: "k-seg is-sm fd-seg", role: "group", "aria-label": label }, list.map(([one, name]) => h("button", { type: "button", key: one, class: names("k-seg-item", one === value && "is-on"), "aria-pressed": one === value, onClick: () => one !== value && onPick(one) }, name)));

const Tick = ({ on, name, sub, onChange }) => h(Row, { name, sub, end: h(Switch, { on, label: name, onChange }) });

// ——— voices.js ———

// Voices: heard by a few words, chosen for the narrator, given to everybody in a story («Кто читает»).

/** Whether a voice can read a text in this language: the program says what each speaks, null is any (a voice of a cloud). */
const speaks = (voice, lang) => !voice.language || !lang || voice.language === lang;

/** The voices of the home, read again when `key` changes. */
function useVoices(api, key) {
  const [voices, setVoices] = useState(null);
  const load = () => api.call("voices").then(setVoices, (error) => setVoices([{ problem: error.message }]));
  useEffect(() => void load(), [key]);
  return { list: voices?.filter((one) => !one.problem) ?? null, problem: voices?.find((one) => one.problem)?.problem ?? null, load };
}

/**
 * A voice heard by a few words: one at a time, pressed again it falls silent. A voice of a cloud is not asked, it costs.
 * `play(key, { voice, text, lang })`, `key` is what sounds or is being made now, `sound` goes into the page.
 */
function useSample(api) {
  const [now, setNow] = useState(null);
  const [problem, setProblem] = useState(null);
  const turn = useRef(0);
  const src = useAddress(now?.file);
  const play = (key, what) => {
    const mine = ++turn.current;
    setProblem(null);
    if (now?.key === key) return setNow(null);
    setNow({ key, file: null });
    api
      .call("sample", what)
      .then((answer) => turn.current === mine && setNow(answer?.file ? { key, file: answer.file } : null))
      .catch((error) => turn.current === mine && (setNow(null), setProblem(error.message)));
  };
  return { key: now?.key ?? null, problem, play, sound: src && h("audio", { key: src, src, ref: (sound) => sound?.paused && sound.play().catch(() => setNow(null)), onEnded: () => setNow(null), hidden: true }) };
}

/** The button that lets a voice be heard; at one of a cloud there is a sign only. */
function Hear({ sample, id, name, voice, text, lang }) {
  if (voice.kind !== "computer") return h("span", { class: "fd-hear is-still", title: tx("cloud") }, icon("voice", 15));
  const on = sample.key === id;
  return signBtn(on ? stopSign(15) : playSign(13), tx("whoHear", { name }), () => sample.play(id, { voice, text, lang }), { class: "fd-hear", "aria-pressed": on });
}

/** What there is to know of a voice beside its name. */
const about = (voice) => [voice.kind === "computer" ? tx("voiceHere") : voice.kind === "cloud" ? tx("cloud") : "ElevenLabs", !voice.publish && tx("voiceSelfOnly")].filter(Boolean).join(", ");

/** No voice here, or none of this language, and where to get one. */
const NoVoice = ({ other, go, access }) =>
  waitsFor(access, "call:system/voice")
    ? h(Row, { name: tx("afterAllow") })
    : h(Row, { name: tx(other ? "voiceNoneLang" : "voiceNone"), end: btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "dark" }) });

/** The narrator's voice out of those that speak the language of the stories: a press chooses it and lets it be heard. */
function VoicePick({ voices, access, voice, onPick, lang, sample, go }) {
  const [more, setMore] = useState(false);
  if (!voices) return h(Row, { name: tx("whoLoading") });
  const able = voices.filter((one) => speaks(one, lang));
  if (!able.length) return h(NoVoice, { other: voices.length > 0, go, access });
  // Put in anew, the same voice may have a file of another name.
  const own = (one) => one.id === voice?.id || (one.kind === "computer" && voice?.kind === "computer" && one.shown === (voice.shown ?? voice.title));
  const current = able.find((one) => one.id === voice?.id) ?? able.find(own) ?? null;
  const gone = voice?.id && !voices.some(own);
  // The chosen one is always among the first.
  const first = !current || able.indexOf(current) < 4 ? able.slice(0, 4) : [current, ...able.slice(0, 3)];
  const shown = more || able.length <= 5 ? able : first;
  return [
    gone && h("p", { key: "gone", class: "fd-note is-warn" }, tx("voiceGone", { name: cap(voice.shown ?? voice.title ?? voice.id) })),
    h(
      "div",
      { key: "list", role: "radiogroup", "aria-label": tx("narrator"), class: "fd-voices" },
      shown.map((one) =>
        h(
          "div",
          { key: one.id, class: names("fd-voice", one === current && "is-on") },
          h("button", { type: "button", role: "radio", "aria-checked": one === current, onClick: () => (onPick(one), one.kind === "computer" && sample.key !== one.id && sample.play(one.id, { voice: one, lang })) }, h("b", null, one.shown ?? cap(one.title ?? one.id)), h("small", null, about(one))),
          h(Hear, { sample, id: one.id, name: one.shown, voice: one, lang }),
        ),
      ),
    ),
    shown.length < able.length && h("button", { key: "more", type: "button", class: "fd-text", onClick: () => setMore(true) }, icon("down", 16), tx("voiceMore", { count: able.length - shown.length })),
  ];
}

/** Which voices may read somebody of a story on their own: a tick at each. */
function MayRead({ voices, status, onChange }) {
  const [more, setMore] = useState(false);
  const list = (voices ?? []).filter((one) => speaks(one, status.lang));
  if (list.length < 2) return null;
  const shown = more || list.length <= 5 ? list : list.slice(0, 5);
  return [
    shown.map((one) => h(Row, { key: one.id, name: one.shown, sub: about(one), end: h(Switch, { on: status.readers?.[one.id] ?? !!one.reads, label: one.shown, onChange: (may) => onChange({ readers: { [one.id]: may } }) }) })),
    shown.length < list.length && h("button", { key: "more", type: "button", class: "fd-text", onClick: () => setMore(true) }, icon("down", 16), tx("voiceMore", { count: list.length - shown.length })),
  ];
}

/** ElevenLabs by the home's key: the gateway keeps it, the app does not see it. */
function Eleven({ api, connected, go, onConnected }) {
  const locale = useLocale();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (connected) api.call("eleven").then(setInfo, (error) => setProblem(error.message));
  }, [connected]);
  const check = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await api.call("eleven");
      setInfo(next);
      if (!next?.connected || next.problem) setProblem(next?.problem ?? tx("elevenNoKey"));
      else await onConnected(next.voices ?? []);
    } catch (error) {
      setProblem(error.message);
    }
    setBusy(false);
  };
  if (connected || info?.connected) {
    const balance = info?.balance;
    const left = balance?.limit ? Math.max(0, balance.limit - balance.used) : null;
    const sub = problem ?? info?.problem ?? (left === null ? tx("elevenOn") : tx("elevenLeft", { count: left, left: left.toLocaleString(locale), limit: balance.limit.toLocaleString(locale) }));
    return h(Row, { name: tx("elevenTitle"), sub });
  }
  return h(Row, { name: tx("elevenTitle"), sub: problem ?? tx("elevenAbout"), wide: true, end: [btn(tx("elevenKey"), () => go("character", "voice"), { key: "key", small: true, kind: "outline" }), btn(tx(busy ? "elevenChecking" : "elevenCheck"), check, { key: "check", small: true, kind: "ghost", disabled: busy })] });
}

/** Somebody of an episode with the voice they have; opened, there are others that would suit, each heard by their words. */
function Reader({ row, lang, narrator, sample, open, onOpen, onPick, go }) {
  const [more, setMore] = useState(false);
  const person = row.role !== "narrator";
  // One more is not worth a button.
  const shown = more || row.others.length <= 4 ? row.others : row.others.slice(0, 3);
  // The narrator may read somebody too, when the person wants it so.
  const asNarrator = person && narrator && row.voice.shown !== narrator.shown;
  const hear = (voice, name) => h(Hear, { sample, id: `${row.role}|${voice.shown}|${voice.id}`, name, voice, text: row.words, lang });
  return h(
    "li",
    { class: names("fd-reader", open && "is-open") },
    h(
      "div",
      { class: "fd-reader-row" },
      hear(row.voice, row.name),
      h("span", null, h("b", null, row.name), h("small", null, [row.voice.shown, row.who].filter(Boolean).join(", "))),
      btn(tx("whoOther"), () => onOpen(!open), { small: true, kind: "ghost", "aria-expanded": open }),
    ),
    open &&
      h(
        "div",
        { class: "fd-others" },
        shown.map((voice) => h("div", { class: "fd-reader-row", key: `${voice.id}${voice.shown}` }, hear(voice, voice.shown), h("span", null, h("b", null, voice.shown), h("small", null, about(voice))), btn(tx("whoPick"), () => onPick(voice), { small: true, kind: "outline" }))),
        !row.others.length && h("p", { class: "fd-note" }, tx("whoFew")),
        h(
          "div",
          { class: "fd-btns" },
          shown.length < row.others.length && btn(tx("voiceMore", { count: row.others.length - shown.length }), () => setMore(true), { small: true, kind: "ghost" }),
          asNarrator && btn(tx("whoNarrator"), () => onPick(narrator), { small: true, kind: "ghost" }),
          person && row.voice.by === "person" && btn(tx("whoAuto"), () => onPick(null), { small: true, kind: "ghost" }),
          !row.others.length && btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "outline" }),
        ),
      ),
  );
}

/**
 * «Кто читает»: everybody who is heard in an episode and their voices (the engine's `who`). A choice is for the next
 * episodes; this one is voiced again by the button, the film with the former voices plays meanwhile.
 */
function Readers({ feed, episode, onAgain }) {
  const { api, go, reload, status } = feed;
  const locale = useLocale();
  const [scene, setScene] = useState(null);
  const [open, setOpen] = useState(null);
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState(null);
  const sample = useSample(api);
  const failed = (error) => setProblem(error.message);
  const load = () => api.call("who", { id: episode.id }).then(setScene, failed);
  useEffect(() => void load(), [episode.id, episode.file]);
  const change = (call, input) => {
    setProblem(null);
    return api.call(call, input).then(() => Promise.all([load(), reload()])).catch(failed);
  };
  const pick = (role) => (voice) => {
    setOpen(null);
    setChanged(true);
    change("cast", { series: episode.series, role, voice });
  };
  const again = async () => {
    try {
      const answer = await api.call("revoice", { id: episode.id });
      if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
      else onAgain();
    } catch (error) {
      failed(error);
    }
  };
  const narrator = scene?.rows.find((row) => row.role === "narrator")?.voice ?? null;
  const camera = status.lanes.shoot;
  const lacks = scene?.lacks;
  return h(
    "div",
    { class: "fd-who" },
    !scene && !problem && h("p", { class: "fd-note" }, tx("whoLoading")),
    lacks && h(NoVoice, { other: lacks === "language", go }),
    scene && !lacks && h("ul", { class: "fd-readers" }, scene.rows.map((row) => h(Reader, { key: row.role, row, lang: scene.lang, narrator, sample, go, open: open === row.role, onOpen: (on) => setOpen(on ? row.role : null), onPick: pick(row.role) }))),
    scene && !lacks && !scene.roles && h(Row, { name: tx("whoSingle"), end: btn(tx("whoRoles"), () => change("configure", { roles: true }), { small: true, kind: "outline" }) }),
    scene?.own && h("p", { class: "fd-note" }, tx("whoOwn")),
    scene &&
      !lacks &&
      !scene.own &&
      !scene.fits &&
      scene.film &&
      h(
        "div",
        { class: "fd-again" },
        btn(tx(episode.silent ? "whoVoiceIt" : "whoAgain"), again, { kind: "dark", disabled: camera && !camera.trial }),
        h("small", null, [!episode.silent && tx("whoAgainText"), scene.paid > 0 && tx("whoPaid", { n: scene.paid.toLocaleString(locale) })].filter(Boolean).join(" ")),
      ),
    changed && scene?.undo && h("button", { type: "button", class: "fd-text", onClick: () => (setChanged(false), change("cast", { series: episode.series, undo: true })) }, icon("again", 16), tx("whoUndo")),
    scene?.few && !lacks && scene.roles && h("div", { class: "fd-few" }, h("p", { class: "fd-note" }, tx("whoFew")), btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "ghost" })),
    sample.sound,
    (problem ?? sample.problem) && h("p", { class: "fd-note is-warn" }, problem ?? sample.problem),
  );
}

// ——— settings.js ———

// The settings of the feed: a page of the window, with the rows the panel's own settings have.

/** How many films to keep; the ones watched long ago go first. */
const KEEP = [10, 20, 30, 50, 100];

/** Which model writes the stories: the home's clever one, the quick one, or one of those connected. */
function Writer({ feed, access }) {
  const { api, status, act, go } = feed;
  const [models, setModels] = useState(null);
  useEffect(() => void api.call("models").then(setModels, (error) => setModels({ models: [], problem: error.message })), [access?.pending]);
  if (!models) return h(Row, { name: tx("writer") });
  const list = models.models ?? [];
  if (!list.length && !models.ready) {
    if (waitsFor(access, "call:system/brain")) return h(Row, { name: tx("writer"), sub: tx("afterAllow") });
    return h(Row, { name: tx("writer"), sub: tx("writerNone"), end: btn(tx("connect"), () => go("character", "brain"), { small: true, kind: "dark" }) });
  }
  const { model } = status;
  const value = !model ? "" : model === "fast" ? "fast" : `${model.provider}|${model.model}`;
  const find = (one) => one && list.find((other) => other.provider === one.provider && other.model === one.model);
  const now = !model ? find(models.smart) : model === "fast" ? find(models.fast) : find(model);
  const named = (key, one) => (one ? `${tx(key)}: ${one.model}` : tx(key));
  const pick = (event) => {
    const [provider, ...rest] = event.target.value.split("|");
    act("configure", { model: !event.target.value ? null : event.target.value === "fast" ? "fast" : { provider, model: rest.join("|") } });
  };
  return h(Row, {
    name: tx("writer"), wide: true, sub: model && model !== "fast" && !now ? tx("writerGone", { model: model.model }) : now?.cloud ? tx("writerCloud") : tx("writerSub"),
    end: h("select", { class: "k-select fd-select", value, onChange: pick, "aria-label": tx("writer") }, h("option", { value: "" }, named("writerSmart", models.smart)), h("option", { value: "fast" }, named("writerFast", models.fast)), model && model !== "fast" && !now && h("option", { value }, model.model), list.map((one) => h("option", { key: `${one.provider}|${one.model}`, value: `${one.provider}|${one.model}` }, `${one.model}, ${one.title}`))),
  });
}

/** «Что «Лента» о вас знает»: every thing is shown and forgotten by itself. */
function Knows({ feed }) {
  const { status, act } = feed;
  const { drawn, away, wishes, said } = status.knows;
  const forget = (what) => () => act("forget", { what });
  const chip = (one, name, sign) => h("button", { type: "button", key: one.key, class: names("fd-chip", sign === "nope" && "is-less"), "aria-label": tx("forgetOne", { what: name }), title: tx("forgetOne", { what: name }), onClick: forget(one.key) }, sign && icon(sign, 14, { full: sign === "heart" }), h("span", null, name), icon("close", 12));
  const all = async () => (await ask({ title: tx("forgetAllAsk"), text: tx("forgetAllText"), ok: tx("forget"), danger: true })) && act("forget", { what: "all" });
  const any = drawn.length + away.length + wishes.length + said.length > 0;
  return h(
    Section,
    { title: tx("knowsTitle"), note: tx("knowsWhere") },
    !any && h(Row, { name: tx("knowsNothing") }),
    drawn.length + away.length > 0 && h("div", { class: "k-row fd-taste" }, drawn.map((one) => chip(one, one.title, "heart")), away.map((one) => chip(one, one.title, "nope"))),
    wishes.length > 0 && h("div", { class: "k-row fd-taste" }, h("small", null, tx("knowsWishes")), wishes.map((one) => chip(one, one.text))),
    said.length > 0 && h("div", { class: "k-row fd-taste" }, h("small", null, tx("knowsSaid")), said.map((one) => chip(one, tx("knowsOf", { title: one.title, text: one.text }), one.rating === "like" ? "heart" : "nope"))),
    h(Tick, { on: !!status.memory, name: tx("memory"), sub: status.memory && status.lastModel?.cloud ? tx("memoryCloud") : tx("memorySub"), onChange: (memory) => act("configure", { memory }) }),
    any && h(Row, { name: h("span", { class: "fd-danger" }, tx("forgetAll")), onClick: all }),
  );
}

/** The looks a story may have: a picture of each, pressed, it is not taken any more. */
function Looks({ feed }) {
  const { status, act } = feed;
  const { looks, picture } = status;
  const off = looks.filter((one) => one.off).map((one) => one.id);
  const flip = (one) => () => act("configure", { looksOff: one.off ? off.filter((id) => id !== one.id) : [...off, one.id] });
  const there = looks.filter((one) => (picture === "flat" ? !one.deep : picture === "deep" ? one.deep : status.deep || !one.deep));
  return h(
    "div",
    { class: "fd-looks", role: "group", "aria-label": tx("looks") },
    there.map((one) => h("button", { type: "button", key: one.id, class: names("fd-look", one.off && "is-off"), "aria-pressed": !one.off, onClick: flip(one) }, h("img", { src: lookPicture(one.id), alt: "", loading: "lazy", draggable: false }), h("span", null, one.title), h("i", null, icon(one.off ? "close" : "check", 13, { width: 2.4 })))),
  );
}

/** The stories told ahead and the rules of writing: new ones come by themselves, where the hub can bring them. */
function Stories({ texts, onChange }) {
  const { version, auto, stories: n } = texts;
  const sub = tx(auto ? "renewSub" : "renewOff", { n, version });
  return auto === null ? h(Row, { name: tx("renewNone"), sub }) : h(Tick, { on: auto, name: tx("renew"), sub, onChange });
}

function Settings({ feed, onBack }) {
  const { api, status, act, go, setProblem } = feed;
  const [access] = useRights();
  const own = useSettings(ID);
  const { list, problem, load } = useVoices(api, `${status.keys.elevenlabs}|${access?.pending}`);
  const sample = useSample(api);
  const change = (input) => act("configure", input);
  const keepOwn = (values) => saveSettings(values).catch((error) => setProblem(error.message));
  const pace = { now: "paceNowSub", night: "paceNightSub", ask: "paceAskSub" }[status.pace];
  const picture = { any: "pictureAnySub", flat: "pictureFlatSub", deep: "pictureDeepSub" }[status.picture];
  const eleven = async (voices) => {
    await load();
    // The voice chosen is not on this computer: the first one of the cloud reads from now on.
    if (!(list ?? []).some((one) => one.id === status.voice?.id) && voices[0]) await change({ voice: voices[0] });
  };
  return h(
    "div",
    { class: "fd-page" },
    h(
      "div",
      { class: "fd-page-in" },
      h("div", { class: "fd-page-head" }, h("button", { type: "button", class: "k-icon-btn is-plain fd-back", "aria-label": tx("back"), title: tx("back"), onClick: onBack }, icon("next", 20)), h("h1", { class: "k-h1" }, tx("settings"))),
      typeof sdk.openPlaces === "function" && h(Section, { title: tx("where") }, h(Row, { name: tx("whereMenu"), sub: tx("whereMenuSub"), onClick: () => sdk.openPlaces(), end: icon("next", 16) })),
      h(
        Section,
        { title: tx("newEpisodes") },
        h(Row, { name: tx("pace"), sub: tx(pace), wide: true, end: h(OneOf, { label: tx("pace"), value: status.pace, onPick: (value) => change({ pace: value }), list: [["now", tx("paceNow")], ["night", tx("paceNight")], ["ask", tx("paceAsk")]] }) }),
        h(Row, { name: tx("how"), sub: tx(status.mode === "director" ? "howDirectorSub" : "howUsualSub"), wide: true, end: h(OneOf, { label: tx("how"), value: status.mode === "director" ? "director" : "data", onPick: (mode) => change({ mode }), list: [["data", tx("howUsual")], ["director", tx("howDirector")]] }) }),
        status.mode === "director" && h(Row, { name: tx("directorPerDay"), end: h("select", { class: "k-select fd-select is-short", "aria-label": tx("directorPerDay"), value: String(own.directorPerDay ?? 5), onChange: (event) => keepOwn({ directorPerDay: Number(event.target.value) }) }, [1, 2, 3, 5, 10, 20].map((n) => h("option", { key: n, value: String(n) }, n))) }),
        h(Writer, { feed, access }),
      ),
      h(
        Section,
        { title: tx("stories") },
        h(Row, { name: tx("language"), sub: tx("languageSub"), wide: true, end: h("select", { class: "k-select fd-select", "aria-label": tx("language"), value: status.lang, onChange: (event) => change({ lang: event.target.value }) }, status.languages.map((one) => h("option", { key: one.code, value: one.code }, one.title))) }),
        h(Row, { name: tx("picture"), sub: status.deep ? tx(picture) : tx("pictureNoDeep"), wide: true, end: status.deep && h(OneOf, { label: tx("picture"), value: status.picture, onPick: (value) => change({ picture: value }), list: [["any", tx("pictureAny")], ["flat", tx("pictureFlat")], ["deep", tx("pictureDeep")]] }) }),
        h("div", { class: "k-row fd-looks-row" }, h("span", { class: "k-row-main" }, h("span", { class: "k-row-t" }, tx("looks")), h("span", { class: "k-row-s" }, tx("looksSub"))), h(Looks, { feed })),
        h(Stories, { texts: status.texts, onChange: (renew) => change({ renew }) }),
      ),
      h(Section, { title: tx("narrator"), note: tx("narratorSub") }, problem ? h(Row, { name: problem }) : h(VoicePick, { voices: list, access, voice: status.voice, lang: status.lang, sample, go, onPick: (voice) => change({ voice }) }), h(Eleven, { api, connected: status.keys.elevenlabs, go, onConnected: eleven })),
      h(
        Section,
        { title: tx("roles"), note: tx("rolesWhere") },
        h(Tick, { on: status.roles, name: tx("rolesEach"), sub: tx(status.roles ? "rolesEachSub" : "rolesOneSub"), onChange: (roles) => change({ roles }) }),
        status.roles && (list ?? []).filter((one) => speaks(one, status.lang)).length > 1 && [h("p", { key: "head", class: "fd-group-head" }, tx("rolesWho")), h(MayRead, { key: "who", voices: list, status, onChange: change })],
      ),
      sample.sound,
      h(Knows, { feed }),
      h(
        Section,
        { title: tx("ready") },
        h(Tick, { on: own.announce !== false, name: tx("announce"), sub: tx("announceSub"), onChange: (announce) => keepOwn({ announce }) }),
        h(Row, { name: tx("keep"), sub: tx("keepSub", { size: bytes(status.videoBytes) }), end: h("select", { class: "k-select fd-select is-short", "aria-label": tx("keep"), value: String(status.keep), onChange: (event) => change({ keep: Number(event.target.value) }) }, [...new Set([...KEEP, status.keep])].sort((a, b) => a - b).map((n) => h("option", { key: n, value: String(n) }, n))) }),
      ),
      (status.budget?.spentCredits > 0 || status.budget?.tokensOut > 0) && h("p", { class: "fd-note" }, tx("spent", { credits: Math.round(status.budget.spentCredits ?? 0), tokens: (status.budget.tokensIn ?? 0) + (status.budget.tokensOut ?? 0) })),
    ),
  );
}

// ——— share.js ———

// «Поделиться»: a copy of the film or a card, by the panel's own window, a channel in Telegram, a page to watch and choose.

/** A work of sending: how far it is and how to leave it. */
function Sending({ feed, lane }) {
  const { task } = useTask(lane.task ?? "—");
  const percent = Math.round(task?.percent ?? 0);
  return h(
    "div",
    { class: "fd-sending" },
    h("span", null, h("b", null, lane.title), h("small", null, task?.text ?? "")),
    h("i", { class: "fd-bar", role: "progressbar", "aria-label": lane.title, "aria-valuenow": percent }, h("b", { style: { transform: `scaleX(${Math.max(2, percent) / 100})` } })),
    btn(tx(task?.cancelRequested ? "stopping" : "stop"), () => feed.act("cancel", { lane: "share" }), { small: true, kind: "ghost", disabled: task?.cancelRequested }),
  );
}

/** `wait(id, done)` hears of the end of a work even when this window is closed by then. */
function Share({ feed, episode, wait, say, onAgain }) {
  const { api, status, setProblem } = feed;
  const [what, setWhat] = useState("video");
  const [asIs, setAsIs] = useState(!!episode.voice?.publish || !!episode.silent);
  const [recording, setRecording] = useState(null);
  const { list } = useVoices(api, episode.id);
  const lane = status.lanes.share;
  const sent = (answer, done) => {
    if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
    else if (answer?.task) wait(answer.task, done);
    feed.reload();
  };
  const run = (call, input, done) => api.call(call, input).then((answer) => sent(answer, done), (error) => setProblem(error.message));
  const send = () =>
    run("prepareShare", { id: episode.id, kind: what }, async ({ file }) => {
      const { text } = await api.call("shareText", { id: episode.id }).catch(() => ({}));
      share({ file, text }).catch((error) => setProblem(error.message));
    });
  const telegram = () => run("publishTelegram", { id: episode.id }, ({ to }) => say(tx("sentTelegram", { to: to ?? "" })));
  const link = () => run("watchLink", { id: episode.id }, ({ path }) => share({ text: path }).catch((error) => setProblem(error.message)));
  const own = async () => {
    try {
      const { lines } = await api.call("lines", { id: episode.id });
      const files = {};
      for (const [i, line] of lines.entries()) {
        const title = tx("shareLine", { n: i + 1, total: lines.length });
        setRecording(title);
        files[line.id] = (await record({ title, text: line.text, maxSeconds: 30 })).file;
      }
      const answer = await api.call("ownVoice", { id: episode.id, files });
      if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
      else onAgain();
    } catch (error) {
      setProblem(error.message);
    }
    setRecording(null);
  };
  const again = (voice) => () => api.call("revoice", { id: episode.id, voice }).then((answer) => (answer?.busy ? setProblem(tx("busyNow", { what: answer.busy })) : onAgain()), (error) => setProblem(error.message));
  const free = (list ?? []).filter((one) => one.publish && speaks(one, episode.lang)).slice(0, 2);
  return h(
    "div",
    { class: "fd-share" },
    h("div", { class: "fd-share-what" }, h(Still, { file: episode.still, look: episode.look }), h("div", null, h(OneOf, { label: tx("shareWhat"), value: what, onPick: setWhat, list: [["video", tx("shareVideo")], ["card", tx("shareCard")]] }), h("p", { class: "fd-note" }, tx(what === "video" ? "shareVideoSub" : "shareCardSub")))),
    !asIs &&
      h(
        "div",
        { class: "fd-self" },
        h("p", null, tx("shareSelfOnly", { name: episode.voice?.shown ?? "" })),
        h(
          "div",
          { class: "fd-btns" },
          free.map((one) => btn(tx("shareRevoice", { name: one.shown }), again(one), { key: one.id, small: true, kind: "outline" })),
          btn(recording ?? tx("shareOwnVoice"), own, { small: true, kind: "outline", disabled: !!recording }),
          btn(tx("shareAsIs"), () => (api.call("shareChoice", { id: episode.id, choice: "как есть" }).catch(() => {}), setAsIs(true)), { small: true, kind: "ghost" }),
        ),
      ),
    lane
      ? h(Sending, { feed, lane })
      : asIs && [
          btn(tx("shareSend"), send, { key: "send", kind: "dark", class: "k-btn k-btn-dark k-btn-wide", icon: icon("share", 17) }),
          h("div", { key: "ways", class: "k-group" }, h(Row, { name: tx("shareTelegram"), onClick: telegram, end: icon("next", 16) }), h(Row, { name: tx("shareWatch"), sub: tx("shareWatchSub"), onClick: link, end: icon("next", 16) })),
        ],
  );
}

// ——— sides.js ———

// What stands beside the film on a wide page: the set of trials or the way through a series at one side, what is known of
// the film and what may be done with it at the other. On a narrow page the first is in the list at the top.

const percentOf = (task) => (task?.percent ? tx("percent", { n: Math.round(task.percent) }) : null);

/** The set: films made, the one being shot, stories known, places still open. */
function Trials({ feed, now, open, wait }) {
  const { status, act } = feed;
  const { rows, over } = status.trials;
  const { task } = useTask(status.lanes.shoot?.task ?? "—");
  const line = (row) => {
    const film = status.episodes.find((one) => one.id === row.episode);
    if (row.state === "film") {
      const said = row.dropped ? tx("rowDropped") : film?.rating === "like" ? tx("rowLiked") : film?.rating === "dislike" ? tx("rowDisliked") : film?.chosen ? film.choice[film.chosen].title : row.genre;
      return h(Line, { picture: h(Still, { file: film?.still, look: row.look }), name: row.title, sub: said, now: row.episode === now, onClick: film?.file ? () => open(row.episode) : undefined, end: film && !film.seen ? h("i", { class: "fd-new", key: "new" }) : null });
    }
    if (row.state === "shooting") return h(Line, { picture: h(Still, { look: row.look }), name: row.title, sub: [tx("rowShooting"), percentOf(task)].filter(Boolean).join(" "), now: now === "wait", onClick: wait, end: h("i", { class: "fd-spin", key: "spin" }) });
    if (row.state === "card") return h(Line, { picture: h(Still, { look: row.look }), name: row.title, sub: row.tapped ? tx("rowFirst") : row.genre, title: tx("tapFirst"), onClick: () => act("tap", { story: row.story }) });
    return h(Line, { picture: h("i", { class: "fd-still", key: "dice" }, diceSign(18)), name: tx("rowOpen", { n: row.n }), sub: tx("rowPicking") });
  };
  return [
    h("h3", { key: "head" }, tx("setTitle")),
    h("ol", { key: "list", class: "fd-paths" }, rows.map((row) => h("li", { key: row.n }, line(row)))),
    over
      ? h("button", { key: "more", type: "button", class: "fd-text", onClick: () => act("more") }, diceSign(16), tx("fiveMore"))
      : rows.some((row) => row.state === "card") && h("button", { key: "other", type: "button", class: "fd-text", onClick: () => act("another") }, diceSign(16), tx("setOther")),
  ];
}

/** The way through a series: what was chosen, whether it was right, what comes. */
function Path({ feed, id, now, open, wait }) {
  const { status } = feed;
  const list = episodesOf(status, id);
  const next = nextOf(status, id);
  const { task } = useTask(next.task ?? "—");
  const { right, total } = scoreOf(status, id);
  const to = { shooting: [tx("rowShooting"), percentOf(task)].filter(Boolean).join(" "), queued: tx("rowQueued"), night: tx("rowNight"), failed: tx("rowFailed"), choice: tx("rowAfterChoice"), model: tx("rowModel"), ask: tx("rowAsk"), season: tx("seasonNext") }[next.state];
  return [
    h("h3", { key: "head" }, tx("pathTitle")),
    h(
      "ol",
      { key: "list", class: "fd-paths" },
      list.map((one) =>
        h(
          "li",
          { key: one.id },
          h(Line, { picture: guessSign(guessed(status, one), one.n), name: one.name ?? tx("episodeN", { n: one.n }), sub: one.chosen ? one.choice?.[one.chosen]?.title : one.choice ? tx("rowChoice") : null, now: one.id === now, onClick: () => open(one.id), end: one.file && !one.seen ? h("i", { class: "fd-new", key: "new" }) : null }),
        ),
      ),
      h("li", { key: "next" }, h(Line, { picture: h("em", { class: "fd-guess" }, next.n), name: tx("episodeN", { n: next.n }), sub: to, now: now === "wait", onClick: wait, end: next.state === "shooting" ? h("i", { class: "fd-spin", key: "spin" }) : null })),
      next.n % status.season !== 0 && next.state !== "season" && h("li", { key: "last" }, h(Line, { picture: h("em", { class: "fd-guess" }, Math.ceil(next.n / status.season) * status.season), name: tx("rowFinale") })),
    ),
    total > 0 && h("p", { key: "score", class: "fd-score" }, tx("guessed", { right, total })),
  ];
}

/** Why this trial is here, in a sentence. */
const PICKS = { unlike: "pickUnlike", near: "pickNear", beside: "pickBeside", far: "pickFar" };

/** Of the film on the screen. `pane` opens what has a window of its own. */
function About({ feed, episode, pane, inSeries }) {
  const { status, act, mark, go } = feed;
  const own = seriesOf(status, episode.series);
  const [wish, setWish] = useState("");
  const [taken, setTaken] = useState(null);
  useEffect(() => (setWish(""), setTaken(null)), [episode.id]);
  const look = status.looks.find((one) => one.id === episode.look);
  const first = episode.n === 1 && !inSeries;
  const next = nextOf(status, episode.series);
  const reader = episode.silent ? null : episode.voice?.shown;
  const send = async (text) => {
    const answer = await act("wish", { text, id: episode.id });
    if (answer?.ok) (setTaken(text), setWish(""));
  };
  return [
    h("h2", { key: "title" }, inSeries ? (episode.name ?? episode.title) : episode.title),
    h("p", { key: "of", class: "fd-of" }, first ? [own?.genre && cap(own.genre), look && tx(look.deep ? "lookDeep" : "lookFlat", { name: look.title })].filter(Boolean).join(". ") : tx("episodeOf", { n: episode.n, of: Math.ceil(episode.n / status.season) * status.season })),
    episode.logline && h("p", { key: "about", class: "fd-about" }, episode.logline),
    !first && h(Recall, { key: "recall", status, episode }),
    h(Acts, { key: "acts", feed, episode, pane }),
    episode.rating === "dislike" && h(Reasons, { key: "why", feed, episode, pane }),
    h("button", { key: "voice", type: "button", class: "fd-text fd-read", onClick: () => pane("who"), "aria-haspopup": "dialog" }, icon("voice", 17), h("span", null, reader ? tx("readBy", { name: reader }) : tx("readNobody")), icon("down", 14)),
    first && own?.kind && PICKS[own.kind] && h("p", { key: "pick", class: "fd-note" }, tx(PICKS[own.kind])),
    episode.note && h("p", { key: "note", class: "fd-note" }, episode.note),
    !first && next.last?.id === episode.id && ["choice", "ask", "queued", "night"].includes(next.state) && h(Ask, { key: "wish", label: tx("wishLabel"), hint: tx("wishFor", { n: next.n }), sent: tx("wishSend"), value: wish, onInput: setWish, onSend: send }),
    taken && h("p", { key: "taken", class: "fd-note" }, tx("wishTaken", { text: taken })),
    first && next.n > 1 && next.state !== "choice" && h("button", { key: "series", type: "button", class: "fd-text", onClick: () => go("feed", "series", episode.series) }, icon("next", 16), tx("toSeries")),
    episode.publicVotes && h("p", { key: "votes", class: "fd-note" }, tx("votes", { a: episode.publicVotes.a, b: episode.publicVotes.b })),
  ];
}

/** «Нравится», «Не то», «Поделиться»: with words beside the film, as round signs over it. */
function Acts({ feed, episode, pane, round }) {
  const { act, mark } = feed;
  const rate = (value) => () => {
    const next = episode.rating === value ? null : value;
    mark(episode.id, { rating: next, ...(next === "dislike" ? {} : { reasons: [] }) });
    act("rate", { id: episode.id, value: next, reasons: next === "dislike" ? episode.reasons : [] });
  };
  const one = (name, label, onClick, on) => h("button", { type: "button", key: name, class: names(round ? "k-icon-btn fd-round" : "fd-act", on && "is-on"), "aria-pressed": on ?? undefined, "aria-label": label, title: round ? label : undefined, onClick }, icon(name, round ? 22 : 20, { full: on && name === "heart" }), !round && h("span", null, label));
  return h("div", { class: round ? "fd-rail" : "fd-acts" }, one("heart", tx("like"), rate("like"), episode.rating === "like"), one("nope", tx("dislike"), rate("dislike"), episode.rating === "dislike"), one("share", tx("share"), () => pane("share")));
}

/** «Не то»: what exactly, so the next ones are chosen by it. */
function Reasons({ feed, episode, pane }) {
  const { status, act, mark } = feed;
  const has = episode.reasons ?? [];
  const press = (key) => () => {
    const reasons = has.includes(key) ? has.filter((one) => one !== key) : [...has, key];
    mark(episode.id, { reasons });
    act("rate", { id: episode.id, value: "dislike", reasons });
  };
  return h(
    "div",
    { class: "fd-why", role: "group", "aria-label": tx("whyNot") },
    h("span", null, tx("whyNot")),
    status.reasons.map(({ key, title }) => h("button", { type: "button", key, class: "fd-chip", "aria-pressed": has.includes(key), onClick: press(key) }, title)),
    has.includes("голос") && h("button", { type: "button", key: "voice", class: "fd-text", onClick: () => pane("who") }, icon("voice", 16), tx("whoOther")),
  );
}

/** What was chosen before: the line over a film of a series («Вы выбрали …»). */
function Recall({ status, episode }) {
  const before = beforeOf(status, episode);
  if (!before?.chosen || !before.choice) return null;
  return h("p", { class: "fd-recall" }, tx("recall", { mark: markOf(before.chosen), title: before.choice[before.chosen].title }));
}

// ——— page.js ———

// The page: the reel with what stands beside it and over it, the list of series, the settings.

/** The slot at the end of a reel, where there is no film yet. */
const WAIT = "wait";
/** The page as it was left, for as long as the window lives: the reel of «Для вас» and of each series. */
const left = new Map();

/** Where a reel opens: what was not watched to its end, else the first film nobody has seen, else what comes. */
function opens(status, films, id) {
  const watching = films.find((one) => one.id === status.watching);
  if (watching && !watching.ended && !watching.chosen) return watching.id;
  const fresh = films.find((one) => one.file && !one.seen);
  if (fresh) return fresh.id;
  const last = films.at(-1);
  const busy = status.lanes.shoot || (!id && !status.trials.over);
  return last?.choice && !last.chosen && !busy ? last.id : WAIT;
}

function Page() {
  const feed = useFeed({ page: true });
  const { status, problem, setProblem, place, go, act, mark, tasks } = feed;
  const [access, setAccess] = useRights();
  const root = useRef(null);
  const size = useSize(root);
  const layout = !size || size.width >= 940 ? "is-wide" : size.width >= 640 ? "is-middle" : "is-narrow";
  const [pane, setPane] = useState(null);
  const [said, setSaid] = useState(null);
  const wait = useAwaited(tasks, setProblem);
  const allowed = access && access.pending === 0;
  // The first time the feed begins by itself, once it may write and speak: no questions before the first film.
  const opened = useRef(false);
  useEffect(() => {
    if (!allowed || opened.current) return;
    opened.current = true;
    act("open");
  }, [allowed]);
  const text = problem ?? said;
  useEffect(() => {
    if (!text) return undefined;
    const timer = setTimeout(() => (setSaid(null), setProblem(null)), problem ? 7000 : 3200);
    return () => clearTimeout(timer);
  }, [text]);

  const inner = !status || !access ? h("div", { class: "fd-first" }, problem ? h("p", null, tx("noAnswer", { problem })) : h("i", { class: "fd-spin is-big" })) : !allowed ? h(Allow, { access, onAsked: setAccess, failed: setProblem }) : h(Screens, { feed, layout, pane, setPane, wait, say: setSaid });
  return h(
    "div",
    { ref: root, class: names("fd", layout), onClickCapture: letThemSound },
    inner,
    status && text && h("p", { class: names("fd-toast", problem && "is-warn"), role: "status" }, text),
  );
}

/** What the app asks for, by the panel's words, before it does anything. */
function Allow({ access, onAsked, failed }) {
  const words = access.asked.filter((one) => !one.allowed).map((one) => one.words);
  return h(
    "div",
    { class: "fd-first" },
    h("div", { class: "fd-allow" }, h("h2", null, tx("allowTitle")), h("p", null, tx("allowText")), h("ul", null, words.map((one) => h("li", { key: one }, icon("check", 16), one))), btn(tx("allow"), () => askRights().then(onAsked, (error) => failed(error.message)), { kind: "dark" })),
  );
}

function Screens({ feed, layout, pane, setPane, wait, say }) {
  const narrow = layout === "is-narrow";
  const { status, place, go, act, mark } = feed;
  const { tab, item } = place;
  // The settings and the list of series lie over the reel: its films stay where they were.
  const over = tab === "settings" || tab === "mine" ? tab : null;
  const was = useRef({ tab: null, item: null });
  if (!over) was.current = { tab, item };
  const now = was.current;
  const series = now.tab === "series" ? seriesOf(status, now.item) : null;
  const id = series?.id ?? null;
  const films = useMemo(() => (id ? episodesOf(status, id) : status.episodes.filter((one) => one.file)), [status, id]);
  const keys = [...films.map((one) => one.id), WAIT];
  const which = id ?? "";
  const [at, setAt] = useState(null); // { which, key, i }
  const reel = useRef(null);
  // The place on the screen goes by its film. Where a film was waited for, the film that has come stands now.
  const key = at?.which === which ? at.key : left.get(which) ?? null;
  let i = at?.which === which && key === WAIT ? Math.min(at.i, keys.length - 1) : keys.indexOf(key);
  if (at?.which === which && i < 0) i = Math.min(at.i, keys.length - 1);
  if (i < 0) i = keys.indexOf(opens(status, films, id));
  const put = (next) => {
    left.set(which, keys[next]);
    setAt({ which, key: keys[next], i: next });
  };
  useEffect(() => {
    if (at?.which !== which || at.key !== keys[i] || at.i !== i) put(i);
  }, [which, keys[i], i]);
  // An address of a film: «Серия готова» leads here, the tile too.
  useEffect(() => {
    if (now.tab !== "watch" || !now.item) return;
    const there = keys.indexOf(now.item);
    if (there >= 0) put(there);
  }, [now.tab, now.item]);

  const episode = films[i] ?? null;
  const open = (one) => {
    setPane(null);
    const there = keys.indexOf(one);
    if (there >= 0) put(there);
    else go(PAGE, "watch", one);
  };
  const toWait = () => put(keys.length - 1);
  const sign = (film) => (what, other = film) => {
    if (!other) return;
    if (what === "seen") mark(other.id, { seen: true });
    if (what === "ended") mark(other.id, { ended: true });
    feed.api.call("sign", { id: other.id, what }).catch(() => {});
  };
  const choose = (film) => async (side) => {
    mark(film.id, { chosen: side });
    const answer = await act("choose", { id: film.id, value: side });
    if (answer?.then === "past") say(tx("choicePast"));
  };
  const hidden = useHidden();
  const paused = !!over || ["who", "share"].includes(pane) || hidden;
  // What is said aloud is about the film on the screen, and does with it what a hand does.
  const lead = useRef(null);
  const [goes, setGoes] = useState(null);
  const shows = !over && episode?.file ? episode.id : null;
  useSaid(feed, { film: shows, series: id, first: i <= 0, last: i >= films.length - 1, plays: !!shows && !!goes?.plays, ended: !!shows && !!goes?.ended }, hidden, (what) => {
    if (over) return;
    setPane(null);
    if (what === "next" || what === "back") reel.current?.step(what === "next" ? 1 : -1);
    else lead.current?.[what]?.();
  });
  const again = () => (setPane(null), say(tx("voicingAgain")));

  // The light around the film is the film's own: its picture, a few points wide, spread over the page by the style.
  const light = useRef(null);
  const glow = (film) => {
    const paper = light.current?.getContext("2d");
    if (!paper || !film.videoWidth) return;
    const other = light.current.dataset.of !== film.src;
    light.current.dataset.of = film.src;
    paper.globalAlpha = other ? 0.5 : 0.14;
    paper.drawImage(film, 0, 0, light.current.width, light.current.height);
  };
  const slot = (n, { current, near }) => {
    const film = films[n] ?? null;
    const waiting = n === keys.length - 1;
    const before = film && beforeOf(status, film);
    const mine = before?.chosen && film.branchTimes && film.wrong ? film.branchTimes[before.chosen === film.wrong ? "wrong" : "right"] : null;
    return h(Film, { episode: film?.file ? film : null, current, held: paused, near, mine, glow, lead, goes: setGoes, tell: sign(film) }, ({ fork, sound, muted }) => [
      waiting && (id ? h(WaitNext, { key: "wait", feed, id, back: () => put(keys.length - 2) }) : h(WaitForYou, { key: "wait", feed, open })),
      film && !film.file && h("div", { key: "gone", class: "fd-wait" }, h(Still, { file: film.still, look: film.look, class: "fd-wait-back" }), h("div", { class: "fd-wait-in" }, h("h2", null, tx("episodeN", { n: film.n })), film.logline && h("p", null, film.logline), film.chosen && h("p", null, tx("youChose", { title: film.choice[film.chosen].title })), h("p", { class: "is-soft" }, tx("playerArchived")))),
      film?.file && h("div", { key: "foot", class: "fd-foot" }, h("h2", null, id ? (film.name ?? film.title) : film.title), h("p", null, film.n > 1 || id ? tx("episodeOf", { n: film.n, of: Math.ceil(film.n / status.season) * status.season }) : seriesOf(status, film.series)?.genre), id && current && h(Recall, { status, episode: film })),
      film?.file && film.choice && h(Fork, { key: "fork", feed, episode: film, shown: fork, current, choose: choose(film), onward: () => reel.current?.step(1) }),
      film?.file && narrow && h("div", { key: "rail", class: "fd-rail-in" }, h(Acts, { feed, episode: film, pane: setPane, round: true }), soundBtn(muted, sound)),
      film?.file && !narrow && h("div", { key: "corner", class: "fd-corner" }, soundBtn(muted, sound)),
    ]);
  };

  const title = series?.title ?? tx("forYou");
  const side = id ? h(Path, { feed, id, now: episode?.id ?? WAIT, open, wait: () => (setPane(null), toWait()) }) : h(Trials, { feed, now: episode?.id ?? WAIT, open, wait: () => (setPane(null), toWait()) });
  const panes = {
    list: () => h(Pane, { title: tx("whatToWatch"), at: "start", onClose: () => setPane(null) }, h(Watch, { feed, id, onDone: () => setPane(null) }), layout !== "is-wide" && h("div", { class: "fd-pane-side" }, side)),
    more: () => h(Pane, { title: tx("more"), at: "end", onClose: () => setPane(null) }, h(More, { feed, episode, series, setPane })),
    who: () => episode && h(Pane, { title: tx("whoTitle"), at: "right", wide: true, onClose: () => setPane(null) }, h(Readers, { feed, episode, onAgain: again })),
    share: () => episode && h(Pane, { title: tx("share"), at: "right", wide: true, onClose: () => setPane(null) }, h(Share, { feed, episode, wait, say, onAgain: again })),
  };
  // The keys are heard by the whole window: a film that has gone aside takes the focus away with it.
  const keyed = useNow((event) => {
    const on = event.target;
    if (over || pane || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || /^(input|textarea|select)$/i.test(on.tagName)) return;
    const by = { ArrowDown: 1, PageDown: 1, j: 1, ArrowUp: -1, PageUp: -1, k: -1 }[event.key];
    if (by) return event.preventDefault(), reel.current?.step(by);
    // The rest is for the film (hands.js), which hears it itself while it has the focus.
    const hand = on === document.body && document.querySelector(".fd-slot:not([inert]) .fd-film-hand:not([hidden])");
    if (!hand) return;
    if (event.key === " ") hand.click();
    else if (hand.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, cancelable: true }))) return;
    event.preventDefault();
  });
  useEffect(() => {
    const hear = (event) => keyed.current(event);
    document.addEventListener("keydown", hear);
    return () => document.removeEventListener("keydown", hear);
  }, []);
  return [
    h(
      "div",
      { key: "watch", class: "fd-watch", inert: !!over, "aria-hidden": !!over },
      h("div", { class: names("fd-amb", episode?.file && "is-film") }, h("canvas", { ref: light, width: 9, height: 16 }), h(Still, { key: episode?.id ?? WAIT, look: episode?.look ?? (series ?? seriesOf(status, status.lanes.shoot?.series))?.look })),
      h("div", { class: "fd-top" }, h("button", { type: "button", class: "fd-switch", "aria-expanded": pane === "list", onClick: () => setPane("list") }, h("b", null, title), icon("down", 16)), signBtn(dotsSign(20), tx("more"), () => setPane("more"), { class: "fd-dots", "aria-expanded": pane === "more" })),
      h("aside", { class: "fd-left" }, side),
      h("div", { class: "fd-mid" }, h(Reel, { keys: keys.map((one) => `${which}/${one}`), at: i, onAt: put, place: slot, control: reel })),
      h("aside", { class: "fd-right" }, episode?.file && !narrow && h(About, { key: episode.id, feed, episode, pane: setPane, inSeries: !!id })),
    ),
    over === "settings" && h(Settings, { key: "settings", feed, onBack: () => go(PAGE, now.tab ?? undefined, now.item ?? undefined) }),
    over === "mine" && h(Mine, { key: "mine", feed, onBack: () => go(PAGE, now.tab ?? undefined, now.item ?? undefined) }),
    pane && panes[pane]?.(),
  ];
}

/** «Для вас» and the series: what the reel shows. */
function Watch({ feed, id, onDone }) {
  const { status, go, act } = feed;
  const [idea, setIdea] = useState("");
  const begun = begunOf(status);
  const to = (...where) => (onDone(), go(PAGE, ...where));
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) to("series", answer.series);
  };
  return [
    h(Line, { key: "you", picture: h("i", { class: "fd-still" }, diceSign(20)), name: tx("forYou"), sub: tx("forYouSub"), now: !id, onClick: () => to() }),
    begun.slice(0, 5).map((one) => h(Line, { key: one.id, picture: h(Still, { file: episodesOf(status, one.id).at(-1)?.still, look: one.look }), name: one.title, sub: stateOf(status, one.id), now: one.id === id, onClick: () => to("series", one.id) })),
    h(Line, { key: "mine", plain: true, picture: icon("grid", 18), name: tx("mine"), onClick: () => to("mine") }),
    h(Ask, { key: "own", label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own }),
  ];
}

/** «···»: what is done with the film on the screen and where the rest of the page is. */
function More({ feed, episode, series, setPane }) {
  const { go } = feed;
  const one = (name, label, onClick) => h(Line, { key: name, plain: true, picture: icon(name, 18), name: label, onClick });
  const to = (...where) => () => (setPane(null), go(PAGE, ...where));
  return [
    episode?.file && one("voice", tx("whoTitle"), () => setPane("who")),
    episode?.file && one("share", tx("share"), () => setPane("share")),
    one("grid", tx("mine"), to("mine")),
    typeof sdk.openPlaces === "function" && one("menu", tx("whereMenu"), () => (setPane(null), sdk.openPlaces())),
    one("gear", tx("settings"), to("settings")),
    series && one("bin", tx("dropSeries"), async () => (setPane(null), (await dropSeries(feed, series)) && go(PAGE))),
  ];
}

// ——— tile.js ———

// «Лента» on the desk: a poster of what waits for the person, a press opens the page at it.

/** The tile's size on the desk. A panel before 0.43 has it without a name, and a named import of what it has not does not load at all. */
const useBox = sdk.useTileBox ?? (() => null);

/** The looks an empty tile is dressed in. */
const INVITES = ["toon", "night", "ink"];

/** What the tile is about now: a film nobody has watched, a fork that waits, a film being shot, else the last film. */
function newsOf(status) {
  const films = status.episodes.filter((one) => one.file);
  const film = (one, sub) => ({ kind: "film", film: one, title: one.title, about: one.logline, sub, to: ["watch", one.id] });
  const fresh = films.find((one) => !one.seen);
  if (fresh) return film(fresh, tx(fresh.n > 1 ? "tileEpisode" : "tileTrial", { n: fresh.n }));
  const camera = status.lanes.shoot;
  const own = camera && seriesOf(status, camera.series);
  if (own) return { kind: "shooting", look: own.look, title: own.title, about: own.pitch, sub: tx("tileShooting"), task: camera.task, to: camera.n > 1 ? ["series", own.id] : [] };
  const fork = [...films].reverse().find((one) => one.choice && !one.chosen && nextOf(status, one.series).state === "choice");
  if (fork) return film(fork, tx("tileFork"));
  const last = films.at(-1);
  return last ? film(last, tx("tileLast", { n: last.n })) : null;
}

function Tile() {
  const feed = useFeed();
  const box = useBox();
  const { status, go } = feed;
  const news = status?.introduced ? newsOf(status) : null;
  const { task } = useTask(news?.task ?? "—");
  const percent = news?.kind === "shooting" && task?.percent ? tx("percent", { n: Math.round(task.percent) }) : null;
  const name = news?.title ?? tx("tileStart");
  const sub = news && [news.sub, percent].filter(Boolean).join(" ");
  return h(
    "button",
    { type: "button", class: names("fd-tile", `is-${box?.size ?? "free"}`, !news && "is-first"), onClick: () => go("feed", ...(news?.to ?? [])), "aria-label": [name, sub].filter(Boolean).join(". ") },
    h(
      "span",
      { class: "fd-tile-pic" },
      news ? h(Still, { file: news.film?.still, look: news.look ?? news.film?.look }) : INVITES.map((look) => h("img", { key: look, src: lookPicture(look), alt: "", draggable: false })),
      news && h("span", { class: "fd-tile-play" }, news.kind === "film" ? playSign(18) : h("i", { class: "fd-spin" })),
    ),
    // Nothing is said before the program has answered: a tile that changes its mind blinks.
    status && h("span", { class: "fd-tile-foot" }, h("b", null, name), sub && h("small", null, sub), news?.about && h("span", null, news.about)),
  );
}

// ——— main.js ———

// «Лента» in the panel: its page in the menu (docs/plans/feed-2.md) and its tile on the desk. The parts are joined into
// panel.js by panel/build.mjs.
//
// The films and the pictures come from the app's folder through the panel, the works are tasks of the gateway, whatever is
// decided is decided by the app's program (engine/server.mjs): the window shows it and says what a person did.

/* global STYLE -- style.css: panel/build.mjs puts it in */
if (typeof document !== "undefined" && !document.getElementById("fd-style")) document.head.append(Object.assign(document.createElement("style"), { id: "fd-style", textContent: STYLE }));

/** Drawn anew when the person changes the language of the panel. */
const spoken = (Part) => () => (useLocale(), h(Part));

export default definePlugin({
  id: ID,
  // The names are read by the panel when it draws them: in its language of that minute.
  sections: [{ id: PAGE, get title() { return tx("appTitle"); }, icon: icons.sparkle, nav: "link", Screen: spoken(Page) }],
  slots: {
    "desk.widgets": [{ id: PAGE, get title() { return tx("appTitle"); }, icon: icons.sparkle, size: "tall", sizes: ["small", "wide", "tall", "large"], initial: true, Component: spoken(Tile) }],
  },
});
