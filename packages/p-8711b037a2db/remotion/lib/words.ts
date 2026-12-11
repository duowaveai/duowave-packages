// Words drawn on the video, by the episode's language (lang/<code>/ of the package): the end card, the silent draft's
// mark, the episode card's head, the comment plaque. A language not here draws English.

export type Words = { end: string; draft: string; episode: string; comment: string; or: string };

export const WORDS: Record<string, Words> = {
  "ru": {
    "end": "КОНЕЦ",
    "draft": "черновик без звука",
    "episode": "«{title}» · серия {n}",
    "comment": "Пиши в комментариях:",
    "or": "или"
  },
  "en": {
    "end": "THE END",
    "draft": "draft, no sound",
    "episode": "“{title}” · episode {n}",
    "comment": "Comment:",
    "or": "or"
  },
  "de": {
    "end": "ENDE",
    "draft": "Entwurf, ohne Ton",
    "episode": "„{title}“ · Folge {n}",
    "comment": "Schreib in die Kommentare:",
    "or": "oder"
  },
  "es": {
    "end": "FIN",
    "draft": "borrador, sin sonido",
    "episode": "«{title}» · episodio {n}",
    "comment": "Comenta:",
    "or": "o"
  },
  "fr": {
    "end": "FIN",
    "draft": "brouillon, sans son",
    "episode": "« {title} » · épisode {n}",
    "comment": "En commentaire :",
    "or": "ou"
  },
  "pt": {
    "end": "FIM",
    "draft": "rascunho, sem som",
    "episode": "“{title}” · episódio {n}",
    "comment": "Comente:",
    "or": "ou"
  },
  "uk": {
    "end": "КІНЕЦЬ",
    "draft": "чернетка без звуку",
    "episode": "«{title}» · серія {n}",
    "comment": "Пиши в коментарях:",
    "or": "чи"
  },
  "tr": {
    "end": "SON",
    "draft": "taslak, sessiz",
    "episode": "“{title}” · {n}. bölüm",
    "comment": "Yorum:",
    "or": "ya da"
  },
  "bn": {
    "end": "সমাপ্ত",
    "draft": "খসড়া, শব্দ নেই",
    "episode": "“{title}” · এপিসোড {n}",
    "comment": "মন্তব্য:",
    "or": "নাকি"
  },
  "hi": {
    "end": "समाप्त",
    "draft": "ड्राफ़्ट, बिना आवाज़",
    "episode": "“{title}” · एपिसोड {n}",
    "comment": "कमेंट:",
    "or": "या"
  },
  "id": {
    "end": "TAMAT",
    "draft": "draf, tanpa suara",
    "episode": "“{title}” · episode {n}",
    "comment": "Tulis di komentar:",
    "or": "atau"
  },
  "tl": {
    "end": "WAKAS",
    "draft": "draft, walang tunog",
    "episode": "“{title}” · episode {n}",
    "comment": "Mag-comment:",
    "or": "o"
  },
  "ur": {
    "end": "ختم شد",
    "draft": "مسودہ، آواز کے بغیر",
    "episode": "“{title}” · قسط {n}",
    "comment": "کمنٹ:",
    "or": "یا"
  },
  "vi": {
    "end": "HẾT",
    "draft": "bản nháp, không tiếng",
    "episode": "“{title}” · tập {n}",
    "comment": "Bình luận:",
    "or": "hay"
  }
};

export const words = (lang?: string): Words => WORDS[lang ?? 'ru'] ?? WORDS.en;

/** The episode card's head: “title” · episode n. */
export const episodeHead = (lang: string | undefined, title: string, n: number) => words(lang).episode.replace('{title}', title).replace('{n}', String(n));
