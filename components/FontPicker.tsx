"use client";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/designs";
import { FONTS, SAMPLE_NAMES, fontCssUrl, fontFor, fontStack, type FontOption } from "@/lib/fonts";
import { asLang, langInfo, scriptOf } from "@/lib/langs";

/** Adds a font's stylesheet to the page once; the faces the site serves itself need none. */
function loadFont(f: FontOption) {
  const href = fontCssUrl(f);
  if (!href || document.querySelector(`link[data-font="${f.id}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  l.dataset.font = f.id;
  document.head.appendChild(l);
}

/**
 * The font for the names, as a row of choices that each show the host's own names in that font.
 * Only fonts for the invitation's language are offered; switching to a language the chosen font cannot
 * draw picks that language's nearest font of the same style. Fonts load when the row comes into view.
 * Every choice stays in the form (hidden when it does not apply), so a restored draft keeps its font.
 */
export default function FontPicker({ formId, initialFont, initialLang, initialNames }: {
  formId: string; initialFont: string; initialLang: Lang; initialNames: string;
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [names, setNames] = useState(initialNames);
  const [seen, setSeen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const f = fontFor(initialLang, initialFont);
    if (f) loadFont(f);
  }, [initialFont, initialLang]);

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const sync = () => {
      const fd = new FormData(form);
      const nl: Lang = asLang(String(fd.get("lang") ?? "en"));
      setLang(nl);
      const n1 = String(fd.get("n1") ?? "").trim();
      const n2 = String(fd.get("n2") ?? "").trim();
      setNames(n1 ? (n2 ? `${n1} & ${n2}` : n1) : "");
      const chosen = String(fd.get("font") ?? "");
      const f = fontFor(nl, chosen);
      if (f && f.id !== chosen) {
        // the nearest font of the same style in the new language
        const near = form.querySelector<HTMLInputElement>(`input[name="font"][value="${f.id}"]`);
        if (near) {
          near.checked = true;
          form.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
      if (f) loadFont(f);
      else if (chosen) {
        const own = form.querySelector<HTMLInputElement>('input[name="font"][value=""]');
        if (own) {
          own.checked = true;
          form.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    };
    sync();
    form.addEventListener("input", sync);
    form.addEventListener("change", sync);
    return () => {
      form.removeEventListener("input", sync);
      form.removeEventListener("change", sync);
    };
  }, [formId]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || seen) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    if (seen) FONTS.filter((f) => f.langs.includes(lang)).forEach(loadFont);
  }, [seen, lang]);

  const sample = names || SAMPLE_NAMES[lang];
  return (
    <div className="fontfield" ref={boxRef}>
      <p className="grouplabel" id="font-l">Font for the names</p>
      <div className="fontstrip" role="radiogroup" aria-labelledby="font-l">
        <label className="fopt">
          <input type="radio" name="font" value="" defaultChecked={!fontFor(initialLang, initialFont)} />
          <span className="fsample" style={{ fontFamily: "var(--legacy-display)" }}>{sample}</span>
          <span className="fname">As designed</span>
          <span className="ffam">The template&apos;s own font</span>
        </label>
        {FONTS.map((f) => (
          <label key={f.id} className="fopt" hidden={!f.langs.includes(lang)}>
            <input type="radio" name="font" value={f.id} defaultChecked={fontFor(initialLang, initialFont)?.id === f.id} />
            <span className="fsample" style={{ fontFamily: fontStack(f), fontWeight: f.weight }}>{sample}</span>
            <span className="fname">{f.style}</span>
            <span className="ffam">{f.name}</span>
          </label>
        ))}
      </div>
      <p className="hint">{scriptOf(lang) === "latn"
        ? "Fonts for English, Spanish and German. Pick an Indian language above to see fonts for its alphabet."
        : scriptOf(lang) === "deva"
          ? "Devanagari fonts for Hindi and Marathi. They write English letters too."
          : `Fonts for ${langInfo(lang).name}, from the ones the cards use for it.`}</p>
    </div>
  );
}
