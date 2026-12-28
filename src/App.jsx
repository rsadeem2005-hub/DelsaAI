import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, RotateCcw, Radio, Sparkles, MessageCircle, Scan, Clock3, Maximize2, X } from 'lucide-react';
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
  const restartTimerRef = useRef(null);
  const recognitionGenerationRef = useRef(0);
  const userStoppedRef = useRef(false);
  const messagesRef = useRef(messages);
  const mutedRef = useRef(muted);
  const voiceRef = useRef(voice);
  const busyRef = useRef(false);
  const utterRef = useRef(null);
  mutedRef.current = muted;
  voiceRef.current = voice;
  const logRef = useRef(sessionLog);
  useEffect(()=>{messagesRef.current=messages},[messages]);
  useEffect(()=>{logRef.current=sessionLog},[sessionLog]);
  useEffect(()=>{wakeEnabledRef.current=wakeEnabled},[wakeEnabled]);
  useEffect(()=>{return ()=>{ if(restartTimerRef.current) clearTimeout(restartTimerRef.current); recognitionGenerationRef.current++; recognition.current?.stop(); window.speechSynthesis?.cancel(); }},[]);

  const record = useCallback((role,content)=>{
    if (logRef.current) setLog(prev=>[...prev,{time:new Date().toLocaleTimeString(),role,content}]);
  },[]);

  // Go back to wake listening, but only when nothing else is going on.
  const resumeWake = useCallback(()=>{
    if(restartTimerRef.current) clearTimeout(restartTimerRef.current);
    restartTimerRef.current=setTimeout(()=>{
      if(wakeEnabledRef.current && !speakingRef.current && !busyRef.current && !recognition.current) startRecognitionRef.current?.(true);
    },700);
  },[]);

  const stopListening = useCallback(()=>{
    recognitionGenerationRef.current++;
    if(restartTimerRef.current) clearTimeout(restartTimerRef.current);
    try{recognition.current?.stop()}catch{}
    recognition.current=null;
    setListening(false);
  },[]);

  const stopSpeaking = useCallback(()=>{
    utterRef.current=null;
    speakingRef.current=false;
    setSpeaking(false);
    window.speechSynthesis?.cancel();
  },[]);

  const speak = useCallback((text)=>{
    if (mutedRef.current || !('speechSynthesis' in window)) {
      setMood('idle'); setStatus('Ready to help'); resumeWake(); return;
    }
    stopSpeaking();
    stopListening(); // so DELSA does not hear herself
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang='en-US'; utter.rate=0.96; utter.pitch=1.12; utter.volume=1;
    const voices=window.speechSynthesis.getVoices();
    const chosen=voices.find(v=>v.name===voiceRef.current) || voices.find(v=>/female|samantha|zira|aria|jenny/i.test(v.name)) || voices.find(v=>v.lang.startsWith('en'));
    if(chosen) utter.voice=chosen;
    const finish=()=>{
      if(utterRef.current!==utter) return; // ignore cancelled speech
      utterRef.current=null; speakingRef.current=false; setSpeaking(false);
      setMood('idle'); setStatus('Ready to help'); resumeWake();
    };
    utter.onstart=()=>{setSpeaking(true);setMood('speaking');setStatus('Speaking');};
    utter.onend=finish;
    utter.onerror=finish;
    utterRef.current=utter;
    speakingRef.current=true;
    window.speechSynthesis.speak(utter);
  },[resumeWake,stopListening,stopSpeaking]);

  const ask = useCallback(async (raw)=>{
    const question=raw.trim(); if(!question || busyRef.current) return;
    busyRef.current=true;
    setInput(''); setError('');
    const next=[...messagesRef.current,{role:'user',content:question}].slice(-10);
    setMessages(next); messagesRef.current=next; record('You',question);
    setMood('thinking'); setStatus('Thinking…');
    try {
      const history=next.filter(m=>m!==greeting).slice(-8);
      while(history[0]?.role!=='user') history.shift();
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:history})});
      const data=await response.json().catch(()=>null);
      if(!response.ok || !data?.answer) throw new Error(data?.error || `The AI service is unavailable (HTTP ${response.status}).`);
      const answer=String(data.answer).slice(0,1000);
      const updated=[...next,{role:'assistant',content:answer}].slice(-10);
      setMessages(updated); messagesRef.current=updated; record('DELSA',answer);
      busyRef.current=false;
      setMood('speaking'); setStatus('Preparing answer…'); speak(answer);
    } catch(e) {
      const msg=e.message || 'Connection problem. Please try again.';
      setError(msg); setMood('idle'); setStatus('Connection issue');
      busyRef.current=false; resumeWake();
    }
  },[record,speak,resumeWake]);

  // Chrome's Web Speech service can end a session on its own. In wake mode,
  // restart it after recoverable endings, while preventing overlapping sessions.
  const startRecognition = useCallback((isWake=false)=>{
    if(!SpeechRecognition){
      setWakeSupported(false);
      setError('Speech recognition is unavailable in this browser. Use the latest Google Chrome and keep this page open.');
      setListening(false);
      return;
    }
    if(restartTimerRef.current){clearTimeout(restartTimerRef.current);restartTimerRef.current=null;}
    const generation=++recognitionGenerationRef.current;
    const rec=new SpeechRecognition();
    recognition.current=rec;
    rec.lang='en-US';
    rec.continuous=true;
    rec.interimResults=true;
    rec.maxAlternatives=5;
    wakeMode.current=isWake;
    userStoppedRef.current=false;
    setListening(true);
    setMood('listening');
    setError('');
    setStatus(isWake?'Listening for “Hey Delsa” or “Wake up Delsa”':'Listening…');
    let finalText='';
    let wakeHandled=false;
    let heard=false;
    if(!isWake) setTimeout(()=>{
      if(!heard && generation===recognitionGenerationRef.current){
        setError('The microphone is on but no words are arriving. Use Google Chrome (not an in-app browser), check the internet connection and close other apps using the mic.');
      }
    },10000);

    const wakePattern=/(?:hey|hi|hello)\s+(?:delsa|delta|elsa|telsa|della)(?:\s+(?:delsa|delta|elsa|telsa|della))?|wake\s+up\s+(?:delsa|delta|elsa|telsa|della)(?:\s+(?:delsa|delta|elsa|telsa|della))?/i;
    const cleanTranscript=value=>String(value||'').replace(/[.,!?;:]/g,' ').replace(/\s+/g,' ').trim();

    rec.onresult=(event)=>{
      if(generation!==recognitionGenerationRef.current || wakeHandled) return;
      let interim='';
      for(let i=event.resultIndex;i<event.results.length;i++){
        const result=event.results[i];
        // Check all returned alternatives because names are often transcribed as “Delta”.
        const alternatives=Array.from(result).map(item=>cleanTranscript(item.transcript));
        const phrase=alternatives.find(Boolean)||'';
        if(result.isFinal) finalText += ' '+phrase;
        else interim += ' '+phrase;
      }
      const combined=cleanTranscript(finalText+' '+interim);
      if(combined){heard=true;setError('');setStatus('Heard: “'+combined.slice(-60)+'”');}
      if(isWake){
        const match=wakePattern.exec(combined);
        if(match){
          wakeHandled=true;
          const after=cleanTranscript(combined.slice(match.index+match[0].length));
          wakeMode.current=false;
          try{rec.stop();}catch{}
          setListening(false);
          if(after.length>1){ask(after);}
          else{
            setStatus('I’m awake. Ask your question.');
            setMood('listening');
            setTimeout(()=>{
              if(wakeEnabledRef.current && generation===recognitionGenerationRef.current){
                startRecognitionRef.current?.(false);
              }
            },250);
          }
        }
      } else if(finalText.trim()){
        const phrase=cleanTranscript(finalText);
        finalText='';
        wakeMode.current=false;
        try{rec.stop();}catch{}
        setListening(false);
        ask(phrase);
      }
    };

    rec.onerror=(event)=>{
      if(generation!==recognitionGenerationRef.current) return;
      const code=event.error||'unknown';
      // no-speech and network interruptions are common during continuous wake listening.
      if(isWake && wakeEnabledRef.current && ['no-speech','network','aborted'].includes(code)){
        setStatus('Wake listening reconnecting…');
        return;
      }
      if(code==='not-allowed' || code==='service-not-allowed'){
        wakeMode.current=false;
        wakeEnabledRef.current=false;
        setWakeEnabled(false);
        setError('Chrome blocked speech recognition. Allow Microphone for this Vercel site in Chrome Site settings, then reload.');
      }else if(code==='audio-capture'){
        wakeMode.current=false;
        wakeEnabledRef.current=false;
        setWakeEnabled(false);
        setError('No microphone is available. Check that the device microphone is connected and not being used exclusively by another app.');
      }else if(code==='network'){
        setError('Speech recognition network connection was interrupted. Wake listening will retry.');
      }else if(code!=='no-speech' && code!=='aborted'){
        setError('Speech recognition error: '+code+'. Keep Chrome open and check microphone permission.');
      }
    };

    rec.onend=()=>{
      if(generation!==recognitionGenerationRef.current) return;
      if(recognition.current===rec) recognition.current=null;
      if(wakeMode.current && wakeEnabledRef.current && !speakingRef.current && !userStoppedRef.current){
        setListening(false);
        setStatus('Wake listening reconnecting…');
        restartTimerRef.current=setTimeout(()=>{
          if(wakeMode.current && wakeEnabledRef.current && !speakingRef.current){
            startRecognitionRef.current?.(true);
          }
        },700);
      }else if(!wakeMode.current){
        setListening(false);
        if(wakeEnabledRef.current) resumeWake();
        else if(!busyRef.current && !speakingRef.current){setMood('idle');setStatus('Ready to help');}
      }
    };

    try{
      rec.start();
    }catch(err){
      if(generation===recognitionGenerationRef.current){
        setListening(false);
        setError('Chrome could not start the microphone ('+(err?.message||'start failed')+'). Wait a moment and tap Hey Delsa again.');
      }
    }
  },[ask,resumeWake]);
  startRecognitionRef.current=startRecognition;

  const toggleWake=()=>{
    if(wakeEnabled){wakeEnabledRef.current=false;wakeMode.current=false;userStoppedRef.current=true;recognitionGenerationRef.current++;if(restartTimerRef.current)clearTimeout(restartTimerRef.current);try{recognition.current?.stop()}catch{};recognition.current=null;setWakeEnabled(false);setListening(false);setStatus('Wake phrase off');setMood('idle');}
    else {wakeEnabledRef.current=true;setWakeEnabled(true);userStoppedRef.current=false;setError('');startRecognition(true);}
  };
  const toggleMic=()=>{
    if(listening){wakeMode.current=false;wakeEnabledRef.current=false;userStoppedRef.current=true;recognitionGenerationRef.current++;if(restartTimerRef.current)clearTimeout(restartTimerRef.current);setWakeEnabled(false);try{recognition.current?.stop()}catch{};recognition.current=null;setListening(false);setMood('idle');setStatus('Microphone off');}
    else {stopSpeaking();wakeEnabledRef.current=false;setWakeEnabled(false);startRecognition(false);}
  };
  // One on-screen control: first tap arms hands-free wake listening.
  // While wake listening is active, another tap starts a direct question.
  // After the answer, wake listening resumes automatically.
  const toggleHoloMic=()=>{
    if(!wakeEnabledRef.current){
      wakeEnabledRef.current=true;
      setWakeEnabled(true);
      userStoppedRef.current=false;
      startRecognition(true);
      return;
    }
    if(listening && wakeMode.current){
      stopListening();
      startRecognition(false);
      return;
    }
    if(listening && !wakeMode.current){
      stopListening();
      setMood('idle');
      setStatus('Wake phrase ready');
      resumeWake();
      return;
    }
    stopSpeaking();
    startRecognition(false);
  };

  const reset=()=>{
    stopSpeaking(); stopListening();
    if(wakeEnabledRef.current) resumeWake();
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

  useEffect(()=>{
    if(!displayOnly) return;
    setMood('greeting');
    const timer=setTimeout(()=>setMood(current=>current==='greeting'?'idle':current),2400);
    return ()=>clearTimeout(timer);
  },[displayOnly]);

  if (displayOnly) return <main className="holo-only">
    <div className="holo-avatar-landscape">
      <HologramAvatar mood={mood} className="holo-avatar-content" />
    </div>
    <button
      className={`holo-mic-button ${error ? 'error' : mood}`}
      onClick={toggleHoloMic}
      aria-label={listening ? (wakeMode.current ? 'Switch to direct voice question' : 'Stop listening') : 'Activate DELSA microphone'}
      title="Tap to activate DELSA voice control"
    >
      {listening ? <Mic size={22}/> : <Mic size={22}/>}
    </button>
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
        <div className="hint">Try saying <b>“Hey Delsa”</b>, <b>“Hey Delta”</b> or <b>“Wake up Delsa”</b>.</div>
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
        <div className="control-row"><div><b>Wake phrase</b><small>{wakeSupported?'“Hey Delsa”, “Hey Delta” or “Wake up Delsa” hands-free mode':'Not supported in this browser'}</small></div><span className="feature-icon"><Radio size={16}/></span></div>
        <div className="control-row"><div><b>Voice selection</b><small>Uses voices available on this device</small></div><select value={voice} onChange={e=>setVoice(e.target.value)}><option value="">Default</option>{voices.map(v=><option key={v.name} value={v.name}>{v.name}</option>)}</select></div>
        <button className="download-btn" onClick={downloadLog} disabled={!log.length}><Clock3 size={16}/> Export session transcript</button>
        <p className="fineprint">Microphone and speech features depend on your browser. Keep this page open and allow microphone access for hands-free mode.</p>
      </aside>
    </section>
    <footer><span>DELSA <b>•</b> AI HOLOGRAPHIC ASSISTANT</span><span>POWERED BY GEMINI AI</span><span>BUILT FOR THE FUTURE <Sparkles size={12}/></span></footer>
  </main>;
}