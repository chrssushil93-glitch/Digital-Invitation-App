"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Play, Square, Trash2 } from "lucide-react";
import { MAX_AUDIO_BYTES, SOUND_IDS, type SoundId } from "@/lib/club";
import { BUILT_IN, sound } from "../sound";
import { Group, Switch } from "./fields";
import { part, type Edit } from "./edit";

type Row = "music" | SoundId;

/** Each moment a host can give their own sound, named by what happens, and the built-in sound it replaces. */
const MOMENTS: Record<SoundId, { label: string; builtIn: string }> = {
  gate: { label: "The gate turns", builtIn: "a turnstile’s click and thud" },
  seal: { label: "The seal breaks", builtIn: "the crack of wax" },
  win: { label: "A prize is won", builtIn: "a rising chime" },
  miss: { label: "A throw misses", builtIn: "a falling pair of notes" },
  midnight: { label: "The clock strikes twelve", builtIn: "a deep bell" },
};

const ACCEPT = "audio/mpeg,audio/mp4,audio/x-m4a,audio/ogg,audio/wav,audio/x-wav,.mp3,.m4a,.ogg,.oga,.wav";
const TOO_BIG = "Please choose one under 4 MB (an MP3 at 128 kbps fits about four minutes).";

/** Sends a sound file to the host's folder; reports how much has gone; resolves to its address. */
function uploadSound(file: File, progress: (pct: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file, "sound");
    const x = new XMLHttpRequest();
    x.open("POST", "/api/media/audio");
    x.responseType = "json";
    x.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    x.onload = () => {
      const j = (x.response ?? {}) as { url?: string; error?: string };
      if (x.status >= 200 && x.status < 300 && j.url) resolve(j.url);
      else reject(new Error(j.error || (x.status === 413 ? `That file is too large. ${TOO_BIG}` : "The sound could not be added. Please try again.")));
    };
    x.onerror = () => reject(new Error("Could not reach the site. Check your connection and try again."));
    x.send(fd);
  });
}

/** How long a sound file plays, once the browser has read its header (null until then, or if it cannot). */
function useDuration(url: string): number | null {
  const [d, setD] = useState<number | null>(null);
  useEffect(() => {
    setD(null);
    if (!url) return;
    const a = new Audio();
    a.preload = "metadata";
    const got = () => setD(Number.isFinite(a.duration) && a.duration > 0 ? a.duration : null);
    a.addEventListener("loadedmetadata", got);
    a.src = url;
    return () => {
      a.removeEventListener("loadedmetadata", got);
      a.removeAttribute("src");
      a.load();
    };
  }, [url]);
  return d;
}

const clock = (s: number) => {
  const r = Math.round(s);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`;
};

type Player = { playing: Row | null; broken: Row | null; play: (row: Row, url: string) => void; stop: () => void };

/** One thing plays at a time: a host's file, the built-in tune, or a built-in effect (short, so no stop). */
function usePlayer(): Player {
  const el = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<Row | null>(null);
  const [broken, setBroken] = useState<Row | null>(null);
  const stop = useCallback(() => {
    el.current?.pause();
    sound.tune(false);
    setPlaying(null);
  }, []);
  useEffect(() => stop, [stop]);
  const play = (row: Row, url: string) => {
    stop();
    setBroken(null);
    if (!url) {
      if (row === "music") {
        sound.tune(true);
        setPlaying("music");
      } else sound.sample(BUILT_IN[row]);
      return;
    }
    const a = el.current ?? (el.current = new Audio());
    const mine = (p: Row | null) => (p === row ? null : p);
    a.onended = () => setPlaying(mine);
    a.onerror = () => {
      setPlaying(mine);
      setBroken(row);
    };
    a.src = url;
    setPlaying(row);
    void a.play().catch(() => setPlaying(mine));
  };
  return { playing, broken, play, stop };
}

/** One sound: play it, add or replace the file, or remove it (back to the built-in one). */
function SoundRow({ row, label, builtIn, value, onChange, canUpload, player }: {
  row: Row; label: string; builtIn: string; value: string; onChange: (url: string) => void; canUpload: boolean; player: Player;
}) {
  const id = useId();
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const dur = useDuration(value);
  const busy = pct !== null;
  const on = player.playing === row;
  const what = row === "music" ? "the music" : `the sound for ${label.charAt(0).toLowerCase()}${label.slice(1)}`;

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr("");
    if (f.size > MAX_AUDIO_BYTES) {
      setErr(`That file is ${(f.size / 1048576).toFixed(1)} MB. ${TOO_BIG}`);
      return;
    }
    setPct(0);
    try {
      const url = await uploadSound(f, setPct);
      player.stop();
      onChange(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The sound could not be added. Please try again.");
    } finally {
      setPct(null);
    }
  };

  return (
    <li className="cs-snd" data-row={row}>
      <button type="button" className={`cs-sndplay${on ? " on" : ""}`} onClick={() => (on ? player.stop() : player.play(row, value))}
        aria-label={`${on ? "Stop" : "Play"} ${value ? "" : "the built-in version of "}${what}`}>
        {on ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
      <div className="cs-sndtext">
        <span className="cs-label" id={`${id}l`}>{label}</span>
        <span className={`cs-sndsrc${value ? " mine" : ""}`}>
          {value ? `Your ${row === "music" ? "music" : "sound"}${dur ? `, ${clock(dur)}` : ""}` : `Built in: ${builtIn}`}
        </span>
      </div>
      <div className="cs-sndact">
        <label className={`btn ghost small cs-upload${!canUpload || busy ? " off" : ""}`}>
          <input
            type="file" className="sr-only" accept={ACCEPT} disabled={!canUpload || busy} aria-label={`${value ? "Replace" : "Add"} ${what}`}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {busy ? `Uploading ${pct}%` : value ? "Replace" : row === "music" ? "Add music" : "Add a sound"}
        </label>
        {value && !busy && (
          <button type="button" className="btn quiet small" aria-label={`Remove ${what}`}
            onClick={() => {
              if (on) player.stop();
              onChange("");
            }}>
            <Trash2 aria-hidden="true" />Remove
          </button>
        )}
      </div>
      {player.broken === row && <p className="hint cs-sndnote" role="status">This browser cannot play that file. MP3 plays on every phone.</p>}
      {err && <p className="err cs-ferr" role="alert">{err}</p>}
    </li>
  );
}

/**
 * Music and sound: on or off when guests arrive, the host's own music in place of the music box, and their
 * own sound for any of five moments. Every guest also has a speaker button to mute it.
 */
export default function SectionSound({ edit }: { edit: Edit }) {
  const a = part(edit, "audio");
  const audio = edit.exp.audio;
  const player = usePlayer();
  const setSound = (sid: SoundId, url: string) =>
    edit.setExp((e) => ({ ...e, audio: { ...e.audio, sounds: { ...e.audio.sounds, [sid]: url } } }));
  const noUpload = !edit.canUpload && <p className="hint">Adding sounds is not available on this account right now.</p>;
  return (
    <>
      <Group title="Sound" onEnter={() => edit.show({ scene: "gate" })}>
        <Switch label="Sound on when guests arrive" checked={audio.on} onChange={(v) => a("on", v)}
          hint="Music starts when a guest taps the enter button. A speaker button on every scene mutes it, and the choice is remembered." />
        <p className="cs-p">
          Built in: a music-box arrangement of Auld Lang Syne, and a sound for each moment below. They are made in the guest’s
          browser, so nothing extra downloads. Files you add replace them.
        </p>
      </Group>
      <Group title="Your music" lead="It loops softly while guests explore, in place of the music box. Use music you have the right to share.">
        <ul className="cs-snds">
          <SoundRow row="music" label="Background music" builtIn="a music box playing Auld Lang Syne" value={audio.music}
            onChange={(v) => a("music", v)} canUpload={edit.canUpload} player={player} />
        </ul>
        <p className="hint">MP3, M4A, OGG or WAV, up to 4 MB each. MP3 plays on every phone.</p>
        {noUpload}
      </Group>
      <Group title="Sounds for five moments" lead="Each replaces the built-in sound for its moment. Short clips of a second or two work best.">
        <ul className="cs-snds">
          {SOUND_IDS.map((sid) => (
            <SoundRow key={sid} row={sid} label={MOMENTS[sid].label} builtIn={MOMENTS[sid].builtIn} value={audio.sounds[sid]}
              onChange={(v) => setSound(sid, v)} canUpload={edit.canUpload} player={player} />
          ))}
        </ul>
        {noUpload}
      </Group>
    </>
  );
}
