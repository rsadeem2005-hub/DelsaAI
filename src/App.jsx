import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, RotateCcw, Radio, Sparkles, MessageCircle, Scan, Clock3, Maximize2, X } from 'lucide-react';
import Avatar from './Avatar.jsx';
import HologramCross from './HologramCross.jsx';

const greeting = { role: 'assistant', content: "Assalamu alaikum! I'm DELSA, your AI holographic assistant. Ask me anything about science, technology, AI or general knowledge!" };
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function App() {
  const [messages,setMessages] = useState([greeting]);
  const [input,setInput] = useState('');
  const [mood,setMood] = useState('idle');
  const [status,setStatus] = useState('Ready to help');
  const [listening,setListening] = useState(false);
  const [wakeEnabled,setWakeEnabled] = useState(false);
  const [speaking,setSpeaking] = useState(false);
  const [muted,setMuted] = useState(false);
  const [hologram,setHologram] = useState(true);
  const [sessionLog,setSessionLog] = useState(false);
  const [log,setLog] = useState([]);
  const [error,setError] = useState('');
  const [voice,setVoice] = useState('');
  const [wakeSupported,setWakeSupported] = useState(!!SpeechRecognition);
  const [apiReady,setApiReady] = useState(true);
  const recognition = useRef(null);
  const wakeMode = useRef(false);
  const wakeEnabledRef = useRef(false);
  const speakingRef = useRef(false);
  const transcriptRef = useRef('');
  const startRecognitionRef = useRef(null);
  const messagesRef = useRef(messages);
  const logRef = useRef(sessionLog);
  useEffect(()=>{messagesRef.current=messages},[messages]);
  useEffect(()=>{logRef.current=sessionLog},[sessionLog]);
  useEffect(()=>{wakeEnabledRef.current=wakeEnabled},[wakeEnabled]);
  useEffect(()=>{return ()=>{ recognition.current?.stop(); window.speechSynthesis?.cancel(); }},[]);

  const record = useCallback((role,content)=>{
    if (logRef.current) setLog(prev=>[...prev,{time:new Date().toLocaleTimeString(),role,content}]);
  },[]);

  const speak = useCallback((text)=>{
    if (muted || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang='en-US'; utter.rate=0.96; utter.pitch=1.12; utter.volume=1;
    const voices=window.speechSynthesis.getVoices();
    const chosen=voices.find(v=>v.name===voice) || voices.find(v=>/female|samantha|zira|aria|jenny/i.test(v.name)) || voices.find(v=>v.lang.startsWith('en'));
    if(chosen) utter.voice=chosen;
    utter.onstart=()=>{setSpeaking(true);speakingRef.current=true;setMood('speaking');setStatus('Speaking');};
    utter.onend=()=>{setSpeaking(false);speakingRef.current=false;setMood('idle');setStatus(wakeEnabledRef.current?'Listening for “Hey Delsa”':'Ready to help'); if(wakeEnabledRef.current){setTimeout(()=>{if(wakeEnabledRef.current && !speakingRef.current){wakeMode.current=true;startRecognitionRef.current?.(true)}},500)}};
    utter.onerror=()=>{setSpeaking(false);speakingRef.current=false;setMood('idle');};
    window.speechSynthesis.speak(utter);
  },[muted,voice]);

  const ask = useCallback(async (raw)=>{
    const question=raw.trim(); if(!question) return;
    setInput(''); setError('');
    const next=[...messagesRef.current,{role:'user',content:question}].slice(-9);
    setMessages(next); messagesRef.current=next; record('You',question);
    setMood('thinking'); setStatus('Thinking…');
    try {
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:next.slice(1)})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error || 'The AI service is unavailable.');
      const answer=String(data.answer).slice(0,1000);
      const updated=[...next,{role:'assistant',content:answer}].slice(-10);
      setMessages(updated); messagesRef.current=updated; record('DELSA',answer);
      setMood('speaking'); setStatus('Preparing answer…'); speak(answer);
    } catch(e) {
      const msg=e.message || 'Connection problem. Please try again.';
      setError(msg); setMood('idle'); setStatus('Connection issue');
    }
  },[record,speak]);

  const startRecognition = useCallback((isWake=false)=>{
    if(!SpeechRecognition){setError('Voice recognition is not supported in this browser. Please use Chrome or type your question.');return;}
    try { recognition.current?.stop(); } catch {}
    const rec=new SpeechRecognition(); recognition.current=rec;
    rec.lang='en-US'; rec.continuous=true; rec.interimResults=true; rec.maxAlternatives=1;
    wakeMode.current=isWake; setListening(true); setMood('listening'); setStatus(isWake?'Say “Hey Delsa”':'Listening…');
    let finalText='';
    rec.onresult=(event)=>{
      let interim='';
      for(let i=event.resultIndex;i<event.results.length;i++){
        const phrase=event.results[i][0].transcript.trim();
        if(event.results[i].isFinal) finalText += ' '+phrase;
        else interim += phrase;
      }
      const combined=(finalText+' '+interim).trim();
      if(isWake && /hey\s+delsa|hi\s+delsa|hello\s+delsa/i.test(combined)){
        const after=combined.replace(/.*?(hey\s+delsa|hi\s+delsa|hello\s+delsa)/i,'').trim();
        try{rec.stop()}catch{}
        setListening(false); wakeMode.current=false;
        if(after.length>2) ask(after); else { setStatus('I’m awake! Ask your question.'); setMood('listening'); startRecognition(false); }
      } else if(!isWake && finalText.trim()){
        const phrase=finalText.trim(); finalText='';
        try{rec.stop()}catch{}
        setListening(false); ask(phrase);
      }
    };
    rec.onerror=(event)=>{
      if(event.error==='not-allowed') setError('Microphone permission is blocked. Allow microphone access in your browser settings.');
      else if(event.error!=='no-speech' && event.error!=='aborted') setError('Voice input stopped. Tap the microphone to try again.');
      setListening(false); setMood('idle'); setStatus('Ready to help');
    };
    rec.onend=()=>{
      if(isWake && wakeMode.current && wakeEnabledRef.current && !speakingRef.current){
        // Browser may end continuous recognition automatically; restart while wake mode is enabled.
        setTimeout(()=>{if(wakeMode.current && wakeEnabledRef.current) startRecognition(true)},500);
      } else if(!wakeMode.current){setListening(false);}
    };
    rec.start();
  },[ask,wakeEnabled]);

  startRecognitionRef.current=startRecognition;

  const toggleWake=()=>{
    if(wakeEnabled){wakeEnabledRef.current=false;setWakeEnabled(false);wakeMode.current=false;try{recognition.current?.stop()}catch{};setListening(false);setStatus('Wake phrase off');setMood('idle');}
    else {wakeEnabledRef.current=true;setWakeEnabled(true);startRecognition(true);}
  };
  const toggleMic=()=>{
    if(listening){wakeMode.current=false;wakeEnabledRef.current=false;setWakeEnabled(false);try{recognition.current?.stop()}catch{};setListening(false);setMood('idle');setStatus('Microphone off');}
    else startRecognition(false);
  };
  const reset=()=>{
    window.speechSynthesis?.cancel(); try{recognition.current?.stop()}catch{}
    setMessages([greeting]);messagesRef.current=[greeting];setInput('');setError('');setMood('idle');setStatus('Conversation reset');
  };
  const downloadLog=()=>{
    const rows=[['Time','Speaker','Message'],...log.map(x=>[x.time,x.role,x.content])];
    const csv=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    const a=document.createElement('a');a.href=url;a.download='delsa-session-transcript.csv';a.click();URL.revokeObjectURL(url);
  };
  const submit=e=>{e.preventDefault();ask(input)};
  const displayOnly = new URLSearchParams(window.location.search).get('display') === 'holo';
  const recent=messages.slice(-6);
  const voices=window.speechSynthesis?.getVoices?.().filter(v=>v.lang.toLowerCase().startsWith('en'))||[];

  if (displayOnly) return <main className="holo-only">
    <HologramCross mood={mood} className="holo-display-grid" />
    <div className="holo-corner-controls">
      <button className={`holo-talk-button ${listening ? 'active' : ''}`} onClick={toggleMic} aria-label={listening ? 'Stop listening' : 'Talk to DELSA'}>
        {listening ? <MicOff size={17}/> : <Mic size={17}/>}<span>{listening ? 'Listening…' : 'Talk to DELSA'}</span>
      </button>
      <button className={`holo-small-button ${wakeEnabled ? 'active' : ''}`} onClick={toggleWake} title="Toggle Hey Delsa wake phrase"><Radio size={17}/></button>
      <button className="holo-small-button" onClick={()=>setMuted(!muted)} title={muted?'Unmute DELSA':'Mute DELSA'}>{muted?<VolumeX size={17}/>:<Volume2 size={17}/>}</button>
      <button className="holo-small-button" onClick={()=>document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.()} title="Toggle full screen"><Maximize2 size={17}/></button>
      <button className="holo-small-button" onClick={()=>{window.location.href=window.location.pathname}} title="Exit hologram mode"><X size={17}/></button>
    </div>
    <div className="holo-display-status"><span className={`status-dot ${mood}`}/>{status}</div>
    {error&&<div className="holo-display-error">{error}</div>}
  </main>;

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><strong>DELSA</strong><span>AI HOLOGRAPHIC ASSISTANT</span></div></div>
      <div className="top-actions"><span className="live-pill"><i/> SYSTEM ONLINE</span><button className="icon-btn" title="Open full-screen hologram" onClick={()=>{window.location.href=window.location.pathname+'?display=holo'}}><Maximize2 size={17}/></button><button className="icon-btn" title="Reset conversation" onClick={reset}><RotateCcw size={17}/></button></div>
    </header>

    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> YOUR FUTURE, IN A CONVERSATION</div><h1>Meet <em>DELSA.</em></h1><p>Your friendly AI companion. Ask a question, explore an idea, or discover how artificial intelligence works.</p>
        <div className="status-line"><span className={`status-dot ${mood}`}/>{status}</div>
        <div className="quick-actions">
          <button className={`primary-btn ${listening?'active':''}`} onClick={toggleMic}>{listening?<MicOff size={18}/>:<Mic size={18}/>} {listening?'Stop listening':'Talk to DELSA'}</button>
          <button className={`secondary-btn ${wakeEnabled?'selected':''}`} onClick={toggleWake}><Radio size={17}/>{wakeEnabled?'Wake phrase on':'Hey Delsa'}</button>
        </div>
        <div className="hint">Try saying <b>“Hey Delsa!”</b> or tap the microphone.</div>
      </div>
      <div className="avatar-wrap">
        <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
        <div className="avatar-label"><span className="pulse"/> LIVE AVATAR</div>
        <div className={hologram?"holo-grid":"single-avatar"}>{hologram ? <HologramCross mood={mood}/> : <Avatar mood={mood}/> }</div>
        <div className="avatar-foot"><span>DELSA / 01</span><span>3D INTERACTIVE DISPLAY</span></div>
      </div>
    </section>

    <section className="workspace">
      <div className="chat-panel">
        <div className="panel-heading"><div><MessageCircle size={17}/><strong>Conversation</strong></div><span>{messages.length-1} messages</span></div>
        <div className="messages">
          {recent.map((m,i)=><div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role==='assistant'?'D':'Y'}</div><div className="message-body"><small>{m.role==='assistant'?'DELSA':'YOU'}</small><p>{m.content}</p></div></div>)}
          {mood==='thinking'&&<div className="typing"><span/><span/><span/> DELSA is thinking</div>}
        </div>
        <form className="composer" onSubmit={submit}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask DELSA something…" aria-label="Your message"/><button type="submit" disabled={!input.trim()||mood==='thinking'} aria-label="Send message"><Send size={18}/></button></form>
        {error&&<div className="error-note">{error}</div>}
        <div className="chat-foot"><span><i/> ENGLISH ONLY</span><span>SHORT, CLEAR ANSWERS</span></div>
      </div>
      <aside className="control-panel">
        <div className="panel-heading"><div><Scan size={17}/><strong>Experience controls</strong></div></div>
        <div className="control-row"><div><b>Voice response</b><small>Speak DELSA’s answers</small></div><button className={`toggle ${!muted?'on':''}`} onClick={()=>setMuted(!muted)} aria-label="Toggle voice"><span/></button></div>
        <div className="control-row"><div><b>Hologram layout</b><small>Four-view pyramid display</small></div><button className={`toggle ${hologram?'on':''}`} onClick={()=>setHologram(!hologram)} aria-label="Toggle hologram layout"><span/></button></div>
        <div className="control-row"><div><b>Save session transcript</b><small>Record chat text to a CSV file</small></div><button className={`toggle ${sessionLog?'on':''}`} onClick={()=>setSessionLog(!sessionLog)} aria-label="Toggle session transcript"><span/></button></div>
        <div className="control-row"><div><b>Wake phrase</b><small>{wakeSupported?'“Hey Delsa” hands-free mode':'Not supported in this browser'}</small></div><span className="feature-icon"><Radio size={16}/></span></div>
        <div className="control-row"><div><b>Voice selection</b><small>Uses voices available on this device</small></div><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="">Default</option>{voices.map(v=><option key={v.name} value={v.name}>{v.name}</option>)}</select></div>
        <button className="download-btn" onClick={downloadLog} disabled={!log.length}><Clock3 size={16}/> Export session transcript</button>
        <p className="fineprint">Microphone and speech features depend on your browser. Keep this page open and allow microphone access for hands-free mode.</p>
      </aside>
    </section>
    <footer><span>DELSA <b>•</b> AI HOLOGRAPHIC ASSISTANT</span><span>POWERED BY GEMINI AI</span><span>BUILT FOR THE FUTURE <Sparkles size={12}/></span></footer>
  </main>;
}