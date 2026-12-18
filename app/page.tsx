"use client";
import scenarios from "./scenarios.json";

import { useEffect, useRef, useState } from "react";
import { BookOpen, BrainCircuit, History, Home, Info, Mic, Pause, Play, Plus, Send, Square, Volume2, VolumeX } from "lucide-react";

function timestamp(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}

type Lang = "kk" | "ru" | "en";
type AvatarState = "idle" | "listening" | "thinking" | "speaking" | "smiling" | "writing" | "serious" | "surprised" | "agreeing";
type Message = { role: "user" | "assistant"; text: string; demo?: boolean };

const copy = {
  kk: { welcome: "Сәлеметсіз бе! Мен — Auezov AI. Университет немесе Мұхтар Әуезов мұрасы туралы сұраңыз.", placeholder: "Сұрағыңызды жазыңыз…", examples: "Ұсынылатын сұрақтар", q1: "«Абай жолы» туралы айтып беріңіз", q2: "Университетке қалай түсуге болады?", notice: "Білім беру мақсатындағы AI-реконструкция. Бұл шынайы бейне немесе дауыс емес.", listen: "Тыңдап тұрмын", think: "Ойланып жатырмын", speak: "Жауап беріп жатырмын", idle: "Сұрағыңызды күтемін", nav: ["Басты бет", "Жаңа диалог", "Тарих", "Білім базасы", "Жоба туралы"] },
  ru: { welcome: "Здравствуйте! Я — Auezov AI. Спросите об университете или наследии Мухтара Ауэзова.", placeholder: "Напишите ваш вопрос…", examples: "Популярные вопросы", q1: "Расскажите о романе «Путь Абая»", q2: "Как поступить в университет?", notice: "ИИ-реконструкция для образовательных целей. Это не подлинная видеозапись и не голос Мухтара Ауэзова.", listen: "Слушаю вас", think: "Обдумываю вопрос", speak: "Отвечаю", idle: "Готов к вашему вопросу", nav: ["Главная", "Новый диалог", "История", "База знаний", "О проекте"] },
  en: { welcome: "Hello! I’m Auezov AI. Ask about the university or Mukhtar Auezov’s legacy.", placeholder: "Type your question…", examples: "Suggested questions", q1: "Tell me about The Path of Abai", q2: "How can I apply to the university?", notice: "Educational AI reconstruction. This is not authentic footage or the real voice of Mukhtar Auezov.", listen: "I’m listening", think: "Thinking", speak: "Answering", idle: "Ready for your question", nav: ["Home", "New chat", "History", "Knowledge", "About"] },
};

const navIcons = [Home, Plus, History, BookOpen, Info];

function Avatar({ state, track }: { state: AvatarState; track: number | null }) {
  return <div className={`avatar avatar-seated state-${state}`}>
    <img className="seated-avatar" src="/avatars/auezov-full-desk.png" alt="Мұхтар Әуезов" />
    <div className="avatar-light" />
    {track !== null && state === "speaking" && (
      <video key={track} className="answer-video" autoPlay muted loop playsInline
        src="/media/auezov-videos/speaking.mp4"
        onPlaying={event => event.currentTarget.style.opacity = "1"}
        onError={event => event.currentTarget.style.opacity = "0"} />
    )}
    {state === "listening" && <div className="rings"><i /><i /><i /></div>}
    {state === "thinking" && <div className="thought"><BrainCircuit /> AI</div>}
  </div>;
}

function Bars({ track, position }: { track: number | null; position: number }) {
  const [peaks, setPeaks] = useState<Float32Array | null>(null);
  useEffect(() => {
    if (track === null) return;
    const controller = new AbortController();
    async function analyse(url: string) {
      const response = await fetch(url, { signal: controller.signal });
      const context = new OfflineAudioContext(1, 1, 16000);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      const samples = buffer.getChannelData(0);
      // Store one peak per 10 ms without routing playback through Web Audio.
      const peaks = new Float32Array(Math.ceil(samples.length / 160));
      for (let i = 0; i < samples.length; i++) {
        const bin = Math.floor(i / 160);
        peaks[bin] = Math.max(peaks[bin], Math.abs(samples[i]));
      }
      if (!controller.signal.aborted) setPeaks(peaks);
    }
    void analyse(`/media/scenario-${track + 1}.mp3`).catch(error => {
      if (!controller.signal.aborted) console.warn("Waveform", error);
    });
  }, [track]);
  const start = Math.floor(position * 100);
  return <div className="voice-meter" aria-hidden="true">
    {Array.from({ length: 53 }, (_, i) => {
      const offset = start + (i - 26) * 4;
      let peak = 0;
      for (let j = 0; j < 4; j++) peak = Math.max(peak, peaks?.[offset + j] ?? 0);
      return <i key={i} style={{ height: 4 + 44 * Math.sqrt(peak) }} />;
    })}
  </div>;
}

export default function HomePage() {
  const [lang, setLang] = useState<Lang>("kk");
  const [state, setState] = useState<AvatarState>("idle");
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", text: copy.kk.welcome, demo: true }]);
  const [input, setInput] = useState("");
  const [muted, setMuted] = useState(false);
  const [recording, setRecording] = useState(false);
  const [mediaActive, setMediaActive] = useState(false);
  const recognition = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const [listOpen, setListOpen] = useState(true);
  const [copyResult, setCopyResult] = useState<{ index: number; ok: boolean } | null>(null);
  const reading = messages.length > 1;
  const showList = !reading || listOpen;
  const labels = {
    ru: ["Копировать", "Скопировано", "Не удалось скопировать", "Сценарии"],
    kk: ["Көшіру", "Көшірілді", "Көшіру мүмкін болмады", "Сценарийлер"],
    en: ["Copy", "Copied", "Copy failed", "Scenarios"],
  }[lang];
  async function copyAnswer(value: string, index: number) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyResult({ index, ok: true });
    } catch {
      setCopyResult({ index, ok: false });
    }
  }
  useEffect(() => {
    const thread = threadRef.current;
    const last = thread?.lastElementChild;
    if (thread && last) thread.scrollTop += last.getBoundingClientRect().top - thread.getBoundingClientRect().top;
  }, [messages]);
  const t = copy[lang];

  useEffect(() => setMessages([{ role: "assistant", text: copy[lang].welcome, demo: true }]), [lang]);

  function startPresentationMedia() {
    const video = videoRef.current;
    const audio = audioRef.current;
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => setMediaActive(false));
    }
    if (audio && !muted) {
      audio.currentTime = 0;
      void audio.play().catch(() => undefined);
    }
  }

  const player = useRef<HTMLAudioElement>(null);
  const [track, setTrack] = useState<number | null>(null);
  const showPlayer = track !== null;
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const seconds = player.current?.duration;
    if (showPlayer && seconds && Number.isFinite(seconds)) setDuration(seconds);
  }, [showPlayer]);
  const [volume, setVolume] = useState(1);
  const controls = {
    kk: ["Ойнату", "Кідірту", "Тоқтату", "Ойнату орны", "Дыбыс деңгейі"],
    ru: ["Воспроизвести", "Пауза", "Стоп", "Перемотка", "Громкость"],
    en: ["Play", "Pause", "Stop", "Seek", "Volume"],
  }[lang];

  function resetAudio() {
    if (!player.current) return;
    player.current.pause();
    player.current.currentTime = 0;
    setPosition(0);
  }
  const playback = useRef(0);

  function stopPlayback() {
    playback.current++;
    window.speechSynthesis?.cancel();
    resetAudio();
    setTrack(null);
    setState("idle");
  }

  async function submit(value = input, passage?: string, index?: number) {
    const question = value.trim();
    if (!question || state === "thinking") return;
    stopPlayback();
    const session = playback.current;
    if (!passage) startPresentationMedia();
    setInput("");
    setListOpen(false);
    setCopyResult(null);
    setMessages((current) => [...current, { role: "user", text: question }]);
    if (index !== undefined && index < 4 && passage && player.current) {
      setMessages(current => [...current, { role: "assistant", text: passage }]);
      setTrack(index);
      const src = `/media/scenario-${index + 1}.mp3`;
      if (player.current.getAttribute("src") !== src) {
        setDuration(0);
        player.current.src = src;
      }
      if (!muted) void player.current?.play().catch(() => {
        if (session === playback.current) setState("idle");
      });
      return;
    }
    setState("thinking");
    try {
      const response = passage ? Response.json({ answer: passage }) : await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: question, language: lang }) });
      const data = await response.json() as { answer: string; demo?: boolean };
      if (session !== playback.current) return;
      if (!response.ok) throw new Error();
      setMessages((current) => [...current, { role: "assistant", text: data.answer, demo: data.demo }]);
      if (!muted && "speechSynthesis" in window) {
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(data.answer);
        utterance.onstart = () => { if (session === playback.current) setState("speaking"); };
        utterance.lang = passage || lang === "kk" ? "kk-KZ" : lang === "ru" ? "ru-RU" : "en-US";
        utterance.onerror = () => { if (session === playback.current) setState("idle"); };
        utterance.onend = () => { if (session === playback.current) setState("idle"); };
        speechSynthesis.speak(utterance);
      } else setState("idle");
    } catch {
      setMessages((current) => [...current, { role: "assistant", text: lang === "en" ? "Connection error. Please try again." : lang === "kk" ? "Қосылу қатесі. Қайталап көріңіз." : "Ошибка соединения. Попробуйте ещё раз." }]);
      setState("serious");
      setTimeout(() => setState("idle"), 1800);
    }
  }

  function toggleMic() {
    if (recording) { recognition.current?.stop(); return; }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { alert(lang === "ru" ? "Голосовой ввод не поддерживается этим браузером." : lang === "kk" ? "Бұл браузер дауыспен енгізуді қолдамайды." : "Speech recognition is unavailable."); return; }
    const instance = new SpeechRecognition();
    recognition.current = instance;
    instance.lang = lang === "kk" ? "kk-KZ" : lang === "ru" ? "ru-RU" : "en-US";
    instance.onstart = () => { setRecording(true); setState("listening"); };
    instance.onresult = (event: any) => { const value = event.results[0][0].transcript; setRecording(false); submit(value); };
    instance.onerror = () => { setRecording(false); setState("idle"); };
    instance.onend = () => setRecording(false);
    instance.start();
  }

  const status = state === "listening" ? t.listen : state === "thinking" ? t.think : state === "speaking" ? t.speak : t.idle;
  const paused = showPlayer && state === "idle" && position > 0 && position < duration;
  const statusPanel = <div className="voice-status" data-state={paused ? "paused" : state}>
    <span aria-hidden="true" />
    <div>
      <small>{lang === "kk" ? "ЖИ күйі" : lang === "ru" ? "Статус ИИ" : "AI status"}</small>
      <b role="status">{paused ? { kk: "Кідіртілді", ru: "Пауза", en: "Paused" }[lang] : status}</b>
    </div>
    <Bars key={track} track={track} position={position} />
  </div>;

  return <main className="shell top-shell">
    <header className="topbar">
      <div className="brand top-brand">
        <div className="university-mark"><img src="/images/auezov-university-logo.png" alt="Auezov University" /></div>
        <div><b>AUEZOV</b><span>UNIVERSITY · 1943</span></div>
      </div>
      <nav className="topnav" aria-label={({kk:"Негізгі мәзір",ru:"Основная навигация",en:"Main navigation"})[lang]}>
        {t.nav.map((label, index) => { const Icon = navIcons[index]; return <button key={label} className={index === 0 ? "active" : ""} onClick={() => index === 1 && (stopPlayback(), setMessages([{ role: "assistant", text: t.welcome, demo: true }]))}><Icon />{label}</button>; })}
      </nav>
      <div className="top-actions">
        <div className="top-language" aria-label={({kk:"Интерфейс тілі",ru:"Язык интерфейса",en:"Interface language"})[lang]}>{(["kk", "ru", "en"] as Lang[]).map((value) => <button key={value} onClick={() => { if (lang !== value) stopPlayback(); document.documentElement.lang = value; setLang(value); }} className={lang === value ? "selected" : ""}>{value === "kk" ? "ҚАЗ" : value === "ru" ? "РУС" : "ENG"}</button>)}</div>
        <div className="ai-badge"><span className="live" /> {lang === "kk" ? "ЖИ ДЕМО" : "AI DEMO"}</div>
      </div>
    </header>

    <div className={reading ? "workspace reading" : "workspace"}>
      <section className={`stage ${mediaActive ? "media-active" : ""}`}>
        <header className="stage-head"><div><span className="live" /> AUEZOV AI <small>{lang === "en" ? "DEMO" : "ДЕМО"}</small></div><button onClick={() => setMuted((value) => !value)} aria-label={({kk:"Дыбысты қосу немесе өшіру",ru:"Включить или выключить голос",en:"Toggle voice"})[lang]}>{muted ? <VolumeX /> : <Volume2 />}</button></header>
        <div className="library" />
        <video ref={videoRef} className="scene-video" playsInline preload="metadata" onPlay={() => setMediaActive(true)} onEnded={() => setMediaActive(false)} onError={() => setMediaActive(false)}>
          <source src="/media/auezov-background.mp4" type="video/mp4" />
        </video>
        <audio ref={audioRef} preload="metadata" muted={muted}>
          <source src="/media/auezov-voice.mp3" type="audio/mpeg" />
        </audio>
        <Avatar state={state} track={track} />
        <audio ref={player} preload="metadata" muted={muted}
          onDurationChange={event => {
            if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
          }}
          onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
          onPlaying={event => {
            if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);
            setState("speaking");
          }}
          onPause={() => { if (showPlayer && player.current?.paused) setState("idle"); }}
          onEnded={() => setState("idle")} />
        <div className="voice-panel">
        {statusPanel}
        {showPlayer && <div className="desk-player">
          <button aria-label={controls[state === "speaking" ? 1 : 0]} onClick={() => {
            const audio = player.current;
            if (!audio) return;
            if (audio.paused) {
              setMuted(false);
              void audio.play().catch(() => setState("idle"));
            } else audio.pause();
          }}>{state === "speaking" ? <Pause /> : <Play />}</button>
          <button aria-label={controls[2]} title={controls[2]} onClick={resetAudio}><Square /></button>
          <div className="timeline">
            <strong>{scenarios[track][lang]}</strong>
            <span><b>{timestamp(position)}</b> / {duration ? timestamp(duration) : "–:––"}</span>
            <input type="range" aria-label={controls[3]} max={duration} step="0.1" value={position}
              style={{ "--fill": (duration ? position / duration * 100 : 0) + "%" } as React.CSSProperties}
              onChange={event => {
                if (player.current) player.current.currentTime = event.target.valueAsNumber;
                setPosition(event.target.valueAsNumber);
              }} />
          </div>
          <button aria-label={controls[4]} aria-pressed={muted} onClick={() => {
            if (!volume && player.current) {
              player.current.volume = 1;
              setVolume(1);
            }
            setMuted(!muted && volume > 0);
          }}>{muted || !volume ? <VolumeX /> : <Volume2 />}</button>
          <input type="range" aria-label={controls[4]} max="1" step="0.01" value={muted ? 0 : volume}
            style={{ "--fill": (muted ? 0 : volume * 100) + "%" } as React.CSSProperties}
            onChange={event => {
              const level = event.target.valueAsNumber;
              if (player.current) player.current.volume = level;
              setVolume(level);
              setMuted(false);
            }} />
        </div>}
        </div>
      </section>

      <aside className="chat-panel">
        <div className="chat-head"><div><h2>{lang === "kk" ? "Сұхбат" : lang === "ru" ? "Диалог" : "Conversation"}</h2></div><span>● {lang === "kk" ? "Желіде" : lang === "ru" ? "Онлайн" : "Online"}</span></div>
        <div className="messages" ref={threadRef}>{messages.map((message, index) => <div className={`message ${message.role}`} key={index}><span>{message.role === "assistant" ? "A" : lang === "kk" ? "Сіз" : lang === "ru" ? "Вы" : "You"}</span><div>{message.demo && <small>{lang === "en" ? "DEMO" : "ДЕМО"}</small>}
          {message.role === "assistant" && index > 0 && <button className="copy-answer" aria-live="polite" onClick={() => copyAnswer(message.text, index)}>
            {copyResult?.index === index ? labels[copyResult.ok ? 1 : 2] : labels[0]}
          </button>}
          <p>{message.text}</p></div></div>)}</div>
        {reading && <button className="scenario-toggle" aria-expanded={showList} aria-controls="scenario-list" onClick={() => setListOpen(!listOpen)}>{labels[3]} {showList ? "▴" : "▾"}</button>}
        <div id="scenario-list" className="suggestions scenario-questions" hidden={!showList}>
          {!reading && <small>{labels[3]}</small>}
          {Array.from({ length: 10 }, (_, index) => {
            const item = scenarios[index];
            const pending = { ru: "Скоро", kk: "Жақында", en: "Coming soon" }[lang];
            return <button key={index} disabled={!item || state === "thinking"} onClick={() => item && submit(item[lang], item.answer, index)}>
              {index + 1}. {item ? item[lang] : pending}
            </button>;
          })}
        </div>
        <div className="composer"><textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder={t.placeholder} /><div><button className={recording ? "recording" : ""} onClick={toggleMic}>{recording ? <Square /> : <Mic />}</button>{!showPlayer && state === "speaking" && <button onClick={stopPlayback}><Square /></button>}<button className="send" onClick={() => submit()}><Send /></button></div></div>
        <p className="privacy">🔒 {lang === "ru" ? "Аудио не сохраняется" : lang === "kk" ? "Аудио сақталмайды" : "Audio is not stored"}</p>
      </aside>
    </div>
  </main>;
}
