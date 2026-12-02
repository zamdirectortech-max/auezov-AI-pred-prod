"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, BrainCircuit, History, Home, Info, Mic, Plus, Send, Square, Volume2, VolumeX } from "lucide-react";

type Lang = "kk" | "ru" | "en";
type AvatarState = "idle" | "listening" | "thinking" | "speaking" | "smiling" | "writing" | "serious" | "surprised" | "agreeing";
type Message = { role: "user" | "assistant"; text: string; demo?: boolean };

const copy = {
  kk: { welcome: "Сәлеметсіз бе! Мен — Auezov AI. Университет немесе Мұхтар Әуезов мұрасы туралы сұраңыз.", placeholder: "Сұрағыңызды жазыңыз…", examples: "Ұсынылатын сұрақтар", q1: "«Абай жолы» туралы айтып беріңіз", q2: "Университетке қалай түсуге болады?", notice: "Білім беру мақсатындағы AI-реконструкция. Бұл шынайы бейне немесе дауыс емес.", listen: "Тыңдап тұрмын", think: "Ойланып жатырмын", speak: "Жауап беріп жатырмын", idle: "Сұрағыңызды күтемін", nav: ["Басты бет", "Жаңа диалог", "Тарих", "Білім базасы", "Жоба туралы"] },
  ru: { welcome: "Здравствуйте! Я — Auezov AI. Спросите об университете или наследии Мухтара Ауэзова.", placeholder: "Напишите ваш вопрос…", examples: "Популярные вопросы", q1: "Расскажите о романе «Путь Абая»", q2: "Как поступить в университет?", notice: "ИИ-реконструкция для образовательных целей. Это не подлинная видеозапись и не голос Мухтара Ауэзова.", listen: "Слушаю вас", think: "Обдумываю вопрос", speak: "Отвечаю", idle: "Готов к вашему вопросу", nav: ["Главная", "Новый диалог", "История", "База знаний", "О проекте"] },
  en: { welcome: "Hello! I’m Auezov AI. Ask about the university or Mukhtar Auezov’s legacy.", placeholder: "Type your question…", examples: "Suggested questions", q1: "Tell me about The Path of Abai", q2: "How can I apply to the university?", notice: "Educational AI reconstruction. This is not authentic footage or the real voice of Mukhtar Auezov.", listen: "I’m listening", think: "Thinking", speak: "Answering", idle: "Ready for your question", nav: ["Home", "New chat", "History", "Knowledge", "About"] },
};

const navIcons = [Home, Plus, History, BookOpen, Info];

function Avatar({ state }: { state: AvatarState }) {
  const frame = state === "listening" ? "idle" : state;
  return <div className={`avatar state-${state}`}>
    <img key={frame} src={`/avatars/${frame}.jpeg`} alt="Цифровая художественная реконструкция Мухтара Ауэзова" />
    <div className="avatar-light" />
    {state === "listening" && <div className="rings"><i /><i /><i /></div>}
    {state === "thinking" && <div className="thought"><BrainCircuit /> AI</div>}
  </div>;
}

function Bars({ on }: { on: boolean }) {
  return <div className={`bars ${on ? "on" : ""}`}>{[12, 25, 17, 36, 23, 42, 18, 31, 14, 27, 19, 38].map((height, index) => <i key={index} style={{ height, animationDelay: `${index * 45}ms` }} />)}</div>;
}

export default function HomePage() {
  const [lang, setLang] = useState<Lang>("ru");
  const [state, setState] = useState<AvatarState>("idle");
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", text: copy.ru.welcome, demo: true }]);
  const [input, setInput] = useState("");
  const [muted, setMuted] = useState(false);
  const [recording, setRecording] = useState(false);
  const recognition = useRef<any>(null);
  const t = copy[lang];

  useEffect(() => setMessages([{ role: "assistant", text: copy[lang].welcome, demo: true }]), [lang]);

  async function submit(value = input) {
    const question = value.trim();
    if (!question || state === "thinking") return;
    setInput("");
    setMessages((current) => [...current, { role: "user", text: question }]);
    setState("thinking");
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: question, language: lang }) });
      const data = await response.json();
      if (!response.ok) throw new Error();
      setMessages((current) => [...current, { role: "assistant", text: data.answer, demo: data.demo }]);
      setState("speaking");
      if (!muted && "speechSynthesis" in window) {
        speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(data.answer);
        utterance.lang = lang === "kk" ? "kk-KZ" : lang === "ru" ? "ru-RU" : "en-US";
        utterance.onend = () => setState("idle");
        speechSynthesis.speak(utterance);
      } else setTimeout(() => setState("idle"), 1600);
    } catch {
      setMessages((current) => [...current, { role: "assistant", text: lang === "en" ? "Connection error. Please try again." : lang === "kk" ? "Қосылу қатесі. Қайталап көріңіз." : "Ошибка соединения. Попробуйте ещё раз." }]);
      setState("serious");
      setTimeout(() => setState("idle"), 1800);
    }
  }

  function toggleMic() {
    if (recording) { recognition.current?.stop(); return; }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { alert(lang === "ru" ? "Голосовой ввод не поддерживается этим браузером." : "Speech recognition is unavailable."); return; }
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

  return <main className="shell top-shell">
    <header className="topbar">
      <div className="brand top-brand"><div className="mark">A</div><div><b>AUEZOV</b><span>UNIVERSITY · 1943</span></div></div>
      <nav className="topnav" aria-label="Основная навигация">
        {t.nav.map((label, index) => { const Icon = navIcons[index]; return <button key={label} className={index === 0 ? "active" : ""} onClick={() => index === 1 && setMessages([{ role: "assistant", text: t.welcome, demo: true }])}><Icon />{label}</button>; })}
      </nav>
      <div className="top-actions">
        <div className="top-language" aria-label="Язык интерфейса">{(["kk", "ru", "en"] as Lang[]).map((value) => <button key={value} onClick={() => setLang(value)} className={lang === value ? "selected" : ""}>{value === "kk" ? "ҚАЗ" : value === "ru" ? "РУС" : "ENG"}</button>)}</div>
        <div className="ai-badge"><span className="live" /> AI DEMO</div>
      </div>
    </header>

    <div className="workspace">
      <section className="stage">
        <header className="stage-head"><div><span className="live" /> AUEZOV AI <small>DEMO</small></div><button onClick={() => setMuted((value) => !value)} aria-label="Включить или выключить голос">{muted ? <VolumeX /> : <Volume2 />}</button></header>
        <div className="library" />
        <Avatar state={state} />
        <div className="status"><span /><div><small>AI STATUS</small><b>{status}</b></div><Bars on={state === "speaking" || state === "listening"} /></div>
      </section>

      <aside className="chat-panel">
        <div className="chat-head"><div><small>CONVERSATION</small><h2>{lang === "kk" ? "Сұхбат" : lang === "ru" ? "Диалог" : "Conversation"}</h2></div><span>● ONLINE</span></div>
        <div className="messages">{messages.map((message, index) => <div className={`message ${message.role}`} key={index}><span>{message.role === "assistant" ? "A" : "YOU"}</span><div>{message.demo && <small>DEMO</small>}<p>{message.text}</p></div></div>)}</div>
        <div className="suggestions"><small>{t.examples}</small><button onClick={() => submit(t.q1)}>{t.q1}</button><button onClick={() => submit(t.q2)}>{t.q2}</button></div>
        <div className="composer"><textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submit(); } }} placeholder={t.placeholder} /><div><button className={recording ? "recording" : ""} onClick={toggleMic}>{recording ? <Square /> : <Mic />}</button>{state === "speaking" && <button onClick={() => { speechSynthesis.cancel(); setState("idle"); }}><Square /></button>}<button className="send" onClick={() => submit()}><Send /></button></div></div>
        <p className="privacy">🔒 {lang === "ru" ? "Аудио не сохраняется" : lang === "kk" ? "Аудио сақталмайды" : "Audio is not stored"}</p>
      </aside>
    </div>
  </main>;
}
