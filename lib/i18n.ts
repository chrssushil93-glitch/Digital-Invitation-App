import type { Lang } from "./designs";

export type GuestStrings = {
  inv: string; h: string; name: string; reply: string; yes: string; maybe: string; no: string;
  guests: string; note: string; send: string; update: string; thanks: string; need: string;
  fail: string; foot: string; tap: string;
  /** The guest page around the card: details, the reply card's extras, the music control. */
  where: string; maps: string; replyTo: string; incl: string; less: string; more: string;
  sending: string; cancel: string; music: string;
  /** The details and functions the host added in the editor ({h}, {d} and {n} are filled in). */
  hosted: string; dress: string; programme: string; replyBy: string; ask: string; askHosts: string;
  /** What to bring, on the guest's page ({b} is filled in). */
  bring: string;
  /** The scenes of a story card (components/StoryCard.tsx); before takes the reply-by date as {d}, scene {i} and {n}. */
  st: {
    story: string; date: string; place: string; dress: string; bring: string; rsvp: string; before: string; scan: string;
    replyNow: string; soon: string; next: string; prev: string; pause: string; play: string; scene: string;
  };
};

export const G: Record<Lang, GuestStrings> = {
  en: {
    inv: "You are invited", h: "Will you join us?", name: "Your name", reply: "Your reply",
    yes: "Joyfully yes", maybe: "Maybe", no: "Sadly no", guests: "Guests",
    note: "A blessing or note for the hosts (optional)", send: "Send my reply", update: "Update my reply",
    thanks: "Thank you, {n}! Your reply has been sent.", need: "Please enter your name.",
    fail: "Your reply could not be saved. Please try again.", foot: "Made with Nimantran", tap: "Tap to open",
    where: "When and where", maps: "Open in Maps", replyTo: "Reply to {names}", incl: "Including you",
    less: "Remove a guest", more: "Add a guest", sending: "Sending…", cancel: "Cancel", music: "Music",
    hosted: "Hosted by {h}", dress: "Dress code: {d}", programme: "Programme", replyBy: "Please reply by {d}",
    ask: "Questions? Call {n}", askHosts: "Questions? Call the hosts",
    bring: "Please bring: {b}",
    st: {
      story: "Invitation", date: "Date & time", place: "Location", dress: "Attire", bring: "What to bring", rsvp: "Rsvp",
      before: "Before {d}", scan: "Scan QR code", replyNow: "Reply now", soon: "See you soon",
      next: "Next", prev: "Back", pause: "Pause", play: "Play", scene: "Scene {i} of {n}",
    },
  },
  hi: {
    inv: "आप आमंत्रित हैं", h: "क्या आप आएँगे?", name: "आपका नाम", reply: "आपका जवाब",
    yes: "खुशी से हाँ", maybe: "शायद", no: "खेद है, नहीं", guests: "मेहमान",
    note: "मेज़बान के लिए शुभकामना या संदेश (वैकल्पिक)", send: "जवाब भेजें", update: "जवाब बदलें",
    thanks: "धन्यवाद, {n}! आपका जवाब भेज दिया गया।", need: "कृपया अपना नाम लिखें।",
    fail: "आपका जवाब सहेजा नहीं जा सका। कृपया फिर कोशिश करें।", foot: "Nimantran से बना", tap: "खोलने के लिए टैप करें",
    where: "कब और कहाँ", maps: "मैप में खोलें", replyTo: "{names} को जवाब दें", incl: "आपको मिलाकर",
    less: "एक मेहमान कम करें", more: "एक मेहमान जोड़ें", sending: "भेजा जा रहा है…", cancel: "रद्द करें", music: "संगीत",
    hosted: "निमंत्रक: {h}", dress: "पहनावा: {d}", programme: "कार्यक्रम", replyBy: "कृपया {d} तक जवाब दें",
    ask: "कोई सवाल हो तो {n} को फ़ोन करें", askHosts: "कोई सवाल हो तो मेज़बान को फ़ोन करें",
    bring: "कृपया साथ लाएँ: {b}",
    st: {
      story: "निमंत्रण", date: "दिनांक और समय", place: "स्थान", dress: "पहनावा", bring: "साथ लाएँ", rsvp: "कृपया जवाब दें",
      before: "{d} से पहले", scan: "QR कोड स्कैन करें", replyNow: "अभी जवाब दें", soon: "जल्द मिलते हैं",
      next: "आगे", prev: "पीछे", pause: "रोकें", play: "चलाएँ", scene: "दृश्य {i} / {n}",
    },
  },
  mr: {
    inv: "तुम्हाला आमंत्रण आहे", h: "तुम्ही याल का?", name: "तुमचे नाव", reply: "तुमचे उत्तर",
    yes: "आनंदाने हो", maybe: "कदाचित", no: "क्षमस्व, नाही", guests: "पाहुणे",
    note: "यजमानांसाठी शुभेच्छा किंवा संदेश (ऐच्छिक)", send: "उत्तर पाठवा", update: "उत्तर बदला",
    thanks: "धन्यवाद, {n}! तुमचे उत्तर पाठवले गेले.", need: "कृपया तुमचे नाव लिहा.",
    fail: "तुमचे उत्तर जतन होऊ शकले नाही. कृपया पुन्हा प्रयत्न करा.", foot: "Nimantran ने बनवलेले", tap: "उघडण्यासाठी टॅप करा",
    where: "कधी आणि कुठे", maps: "नकाशात उघडा", replyTo: "{names} यांना उत्तर द्या", incl: "तुमच्यासह",
    less: "एक पाहुणा कमी करा", more: "एक पाहुणा जोडा", sending: "पाठवत आहे…", cancel: "रद्द करा", music: "संगीत",
    hosted: "निमंत्रक: {h}", dress: "पेहराव: {d}", programme: "कार्यक्रम", replyBy: "कृपया {d} पर्यंत उत्तर द्या",
    ask: "काही प्रश्न असल्यास {n} यांना फोन करा", askHosts: "काही प्रश्न असल्यास यजमानांना फोन करा",
    bring: "कृपया सोबत आणा: {b}",
    st: {
      story: "निमंत्रण", date: "दिनांक आणि वेळ", place: "स्थळ", dress: "पेहराव", bring: "सोबत आणा", rsvp: "कृपया उत्तर द्या",
      before: "{d} पूर्वी", scan: "QR कोड स्कॅन करा", replyNow: "आत्ता उत्तर द्या", soon: "लवकरच भेटू",
      next: "पुढे", prev: "मागे", pause: "थांबवा", play: "सुरू करा", scene: "दृश्य {i} / {n}",
    },
  },
};

export function asLang(v: string | null | undefined): Lang {
  return v === "hi" || v === "mr" ? v : "en";
}
