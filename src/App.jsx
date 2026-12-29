import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, RotateCcw, Sparkles, MessageCircle, Scan, Clock3, Maximize2 } from 'lucide-react';
import Avatar from './Avatar.jsx';
import HologramCross from './HologramCross.jsx';
import HologramAvatar from './HologramAvatar.jsx';

const greeting = { role: 'assistant', content: "Assalamu alaikum! I'm DELSA, your AI holographic assistant. Ask me anything about science, technology, AI or general knowledge!" };
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function App() {
  const [messages,setMessages] = useState([greeting]);
  const [input,setInput] = useState('');
  const [mood,setMood] = useState('idle');
  const [status,setStatus] = useState('Ready to help');
  const [listening,setListening] = useState(false);
  const [speaking,setSpeaking] = useState(false);
  const [muted,setMuted] = useState(false);
  const [hologram,setHologram] = useState(true);
  const [holoMode,setHoloMode] = useState(()=>new URLSearchParams(window.location.search).get('display')==='holo');
  const [sessionLog,setSessionLog] = useState(false);
  const [log,setLog] = useState([]);
  const [error,setError] = useState('');
  const [voice,setVoice] = useState('');
  const recognition = useRef(null);
  const requestId = useRef(0);
  const timers = useRef([]);
  const exitHold = useRef(null);
  const messagesRef = useRef(messages);
  const logRef = useRef(sessionLog);
  useEffect(()=>{messagesRef.current=messages},[messages]);
  useEffect(()=>{logRef.current=sessionLog},[sessionLog]);

  const later = (fn,ms)=>timers.current.push(setTimeout(fn,ms));
  const stopListening = useCallback(()=>{
    timers.current.forEach(clearTimeout); timers.current=[];
    const rec=recognition.current; recognition.current=null;
    if(rec){rec.onresult=rec.onerror=rec.onend=null; try{rec.abort()}catch{}}
    setListening(false);
  },[]);
  useEffect(()=>()=>{stopListening(); window.speechSynthesis?.cancel();},[stopListening]);

  const record = useCallback((role,content)=>{
    if (logRef.current) setLog(prev=>[...prev,{time:new Date().toLocaleTimeString(),role,content}]);
  },[]);

  const rest = useCallback(()=>{setSpeaking(false);setMood('idle');setStatus('Ready to help');},[]);

  const speak = useCallback((text)=>{
    if (muted || !('speechSynthesis' in window)) { rest(); return; }
    window.speechSynthesis.cancel();
    const id=requestId.current;
    const voices=window.speechSynthesis.getVoices();
    const chosen=voices.find(v=>v.name===voice) || voices.find(v=>/female|samantha|zira|aria|jenny/i.test(v.name)) || voices.find(v=>v.lang.startsWith('en'));
    // Sentence by sentence: Chrome can cut off one long utterance.
    const parts=text.match(/[^.!?]+(?:[.!?]+(?!\S)|[.!?]+|$)/g)?.map(x=>x.trim()).filter(Boolean) || [text];
    parts.forEach((part,i)=>{
      const utter = new SpeechSynthesisUtterance(part);
      utter.lang='en-US'; utter.rate=0.96; utter.pitch=1.12; utter.volume=1;
      if(chosen) utter.voice=chosen;
      utter.onstart=()=>{if(id!==requestId.current)return;setSpeaking(true);setMood('speaking');setStatus('Speaking');};
      if(i===parts.length-1) utter.onend=()=>{if(id===requestId.current) rest();};
      utter.onerror=()=>{if(id===requestId.current) rest();};
      window.speechSynthesis.speak(utter);
    });
  },[muted,voice,rest]);

  const ask = useCallback(async (raw)=>{
    const question=raw.trim(); if(!question) return;
    const id=++requestId.current;
    window.speechSynthesis?.cancel();
    setInput(''); setError('');
    const next=[...messagesRef.current,{role:'user',content:question}].slice(-9);
    setMessages(next); messagesRef.current=next; record('You',question);
    setMood('thinking'); setStatus('Thinking…');
    try {
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:next.slice(1)})});
      const data=await response.json();
      if(id!==requestId.current) return;
      if(!response.ok) throw new Error(data.error || 'The AI service is unavailable.');
      const answer=String(data.answer).slice(0,1000);
      const updated=[...next,{role:'assistant',content:answer}].slice(-10);
      setMessages(updated); messagesRef.current=updated; record('DELSA',answer);
      setMood('speaking'); setStatus('Preparing answer…'); speak(answer);
    } catch(e) {
      if(id!==requestId.current) return;
      const msg=e.message || 'Connection problem. Please try again.';
      setError(msg); setMood('idle'); setStatus('Connection issue');
    }
  },[record,speak]);

  // One press = stop whatever DELSA is doing and listen for up to 15 seconds.
  const activate = useCallback(()=>{
    stopListening();
    requestId.current++;
    window.speechSynthesis?.cancel();
    // A silent utterance inside the tap unlocks speech output on tablets.
    if(!muted && window.speechSynthesis){const u=new SpeechSynthesisUtterance(' ');u.volume=0;window.speechSynthesis.speak(u);}
    setError(''); setSpeaking(false);
    if(!SpeechRecognition){setMood('idle');setError('Voice input needs Google Chrome.');return;}
    setListening(true); setMood('listening'); setStatus('Listening…');
    const deadline=Date.now()+15000;
    const give_up=(message)=>{stopListening();setMood('idle');setStatus('Ready to help');if(message)setError(message);};
    const start=()=>{
      const rec=new SpeechRecognition(); recognition.current=rec;
      rec.lang='en-IN'; rec.continuous=false; rec.interimResults=true; rec.maxAlternatives=1;
      let heard='', failed='';
      rec.onresult=(event)=>{heard=Array.from(event.results).map(r=>r[0].transcript).join(' ').trim(); if(heard)setStatus(heard);};
      rec.onerror=(event)=>{failed=event.error;};
      rec.onend=()=>{
        if(heard){stopListening();ask(heard);return;}
        if(failed==='not-allowed'||failed==='service-not-allowed') return give_up('Microphone is blocked. Allow it in browser settings.');
        if(failed==='audio-capture') return give_up('No microphone found.');
        if(failed==='network') return give_up('Voice recognition needs internet. Check the connection.');
        if(Date.now()<deadline) later(start,250); else give_up('');
      };
      try{rec.start();}catch{if(Date.now()<deadline) later(start,300); else give_up('Could not start the microphone.');}
    };
    later(start,150);
  },[ask,muted,stopListening]);

  const toggleMic=()=>{
    if(listening){stopListening();setMood('idle');setStatus('Microphone off');}
    else activate();
  };
  const reset=()=>{
    requestId.current++; window.speechSynthesis?.cancel(); stopListening();
    setMessages([greeting]);messagesRef.current=[greeting];setInput('');setError('');setMood('idle');setStatus('Conversation reset');
  };
  const enterHolo=()=>{
    setMuted(false); setHoloMode(true);
    window.history.replaceState(null,'','?display=holo');
    document.documentElement.requestFullscreen?.().catch(()=>{});
  };
  const exitHolo=()=>{
    stopListening(); requestId.current++; window.speechSynthesis?.cancel(); rest(); setHoloMode(false);
    window.history.replaceState(null,'',window.location.pathname);
    if(document.fullscreenElement) document.exitFullscreen?.().catch(()=>{});
  };
  const hiddenPress=()=>{
    if(!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(()=>{});
    activate();
  };
  // Keep the screen awake and allow a keyboard / Bluetooth clicker in holo mode.
  useEffect(()=>{
    if(!holoMode) return;
    let lock;
    const wake=()=>navigator.wakeLock?.request('screen').then(l=>{lock=l}).catch(()=>{});
    const key=e=>{if(!e.repeat&&(e.code==='Space'||e.code==='Enter')){e.preventDefault();activate();}};
    wake(); document.addEventListener('visibilitychange',wake); window.addEventListener('keydown',key);
    return ()=>{lock?.release();document.removeEventListener('visibilitychange',wake);window.removeEventListener('keydown',key);};
  },[holoMode,activate]);
  const downloadLog=()=>{
    const rows=[['Time','Speaker','Message'],...log.map(x=>[x.time,x.role,x.content])];
    const csv=rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    const a=document.createElement('a');a.href=url;a.download='delsa-session-transcript.csv';a.click();URL.revokeObjectURL(url);
  };
  const submit=e=>{e.preventDefault();ask(input)};
  const recent=messages.slice(-6);
  const voices=window.speechSynthesis?.getVoices?.().filter(v=>v.lang.toLowerCase().startsWith('en'))||[];

  if (holoMode) return <main className="holo-only">
    <HologramAvatar mood={mood} className="holo-single" />
    <button type="button" className={`holo-hidden-talk ${mood}`} onClick={hiddenPress} aria-label="Talk to DELSA"><i/>Talk to DELSA</button>
    <button type="button" className="holo-hidden-exit" aria-label="Hold to exit hologram mode"
      onPointerDown={()=>{exitHold.current=setTimeout(exitHolo,2000)}}
      onPointerUp={()=>clearTimeout(exitHold.current)} onPointerLeave={()=>clearTimeout(exitHold.current)} onPointerCancel={()=>clearTimeout(exitHold.current)}
      onContextMenu={e=>e.preventDefault()} />
    {error&&<div className="holo-display-error">{error}</div>}
  </main>;

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Sparkles size={20}/></div><div><strong>DELSA</strong><span>AI HOLOGRAPHIC ASSISTANT</span></div></div>
      <div className="top-actions"><span className="live-pill"><i/> SYSTEM ONLINE</span><button className="icon-btn" title="Open holo mode" onClick={enterHolo}><Maximize2 size={17}/></button><button className="icon-btn" title="Reset conversation" onClick={reset}><RotateCcw size={17}/></button></div>
    </header>

    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> YOUR FUTURE, IN A CONVERSATION</div><h1>Meet <em>DELSA.</em></h1><p>Your friendly AI companion. Ask a question, explore an idea, or discover how artificial intelligence works.</p>
        <div className="status-line"><span className={`status-dot ${mood}`}/>{status}</div>
        <div className="quick-actions">
          <button className={`primary-btn ${listening?'active':''}`} onClick={toggleMic}>{listening?<MicOff size={18}/>:<Mic size={18}/>} {listening?'Stop listening':'Talk to DELSA'}</button>
          <button className="secondary-btn" onClick={enterHolo}><Maximize2 size={17}/>Holo mode</button>
        </div>
        <div className="hint">Tap the microphone and ask your question.</div>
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
        <div className="control-row"><div><b>Voice selection</b><small>Uses voices available on this device</small></div><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="">Default</option>{voices.map(v=><option key={v.name} value={v.name}>{v.name}</option>)}</select></div>
        <button className="download-btn" onClick={downloadLog} disabled={!log.length}><Clock3 size={16}/> Export session transcript</button>
        <p className="fineprint">Microphone and speech features depend on your browser. Allow microphone access.</p>
      </aside>
    </section>
    <footer><span>DELSA <b>•</b> AI HOLOGRAPHIC ASSISTANT</span><span>POWERED BY GEMINI AI</span><span>BUILT FOR THE FUTURE <Sparkles size={12}/></span></footer>
  </main>;
}