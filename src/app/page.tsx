"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Settings, Home, CalendarDays, UserRound, Heart, Lightbulb, Volume2, Vibrate, ShieldCheck, HelpCircle, Info, X, RotateCcw, Trophy, Sparkles, ChevronRight, Moon } from "lucide-react";
import { Arrow as PuzzleArrow, createPuzzle, isPathClear } from "@/lib/game";

type Tab = "main" | "daily" | "me";
type Modal = "options" | "settings" | "help" | "about" | "privacy" | "preferences" | "terms" | "removeAds" | "reward" | "complete" | "lives" | null;
type Preferences = { sounds: boolean; vibration: boolean; autoLock: boolean };
const PREF_KEY = "arrowslide-preferences-v1";
const STATS_KEY = "arrowslide-stats-v1";
const GAME_KEY = "arrowslide-progress-v1";
const DEFAULT_PREFS: Preferences = { sounds: true, vibration: true, autoLock: false };
const cellKey = (r:number,c:number) => r + ":" + c;

function ArrowShape({ arrow, blocked, onClick, exiting }: { arrow: PuzzleArrow; blocked: boolean; onClick: () => void; exiting: boolean }) {
  const points = arrow.cells.map(p => `${(p.c + .5) * 100},${(p.r + .5) * 100}`).join(" ");
  const last = arrow.cells[arrow.cells.length - 1];
  const vectors = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] } as const;
  const [dx,dy] = vectors[arrow.direction];
  const x = (last.c + .5) * 100, y = (last.r + .5) * 100;
  const color = blocked ? "#ef4444" : exiting ? "#3989ed" : "#1b3155";
  const head = `${x},${y} ${x-dx*22-dy*13},${y-dy*22+dx*13} ${x-dx*22+dy*13},${y-dy*22-dx*13}`;
  return <g onClick={onClick} role="button" tabIndex={0} aria-label={`Move arrow ${arrow.id+1} toward ${arrow.direction}`} onKeyDown={e => { if(e.key==="Enter"||e.key===" ") {e.preventDefault();onClick();} }} style={{cursor:"pointer",transform: exiting ? "translate(0,0)" : undefined, animation: exiting ? "arrowOut .48s ease-in forwards" : undefined}}>
    <polyline points={points} fill="none" stroke="transparent" strokeWidth="42" strokeLinecap="round" strokeLinejoin="round" />
    <polyline points={points} fill="none" stroke={color} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
    <polygon points={head} fill={color} />
    <circle cx={(arrow.cells[0].c+.5)*100} cy={(arrow.cells[0].r+.5)*100} r="5" fill={color} />
  </g>;
}

export default function HomePage() {
  const [tab,setTab] = useState<Tab>("main");
  const [level,setLevel] = useState(1);
  const [dailyDone,setDailyDone] = useState(false);
  const [cleared,setCleared] = useState(0);
  const [lives,setLives] = useState(3);
  const [hints,setHints] = useState(3);
  const [prefs,setPrefs] = useState<Preferences>(DEFAULT_PREFS);
  const [modal,setModal] = useState<Modal>(null);
  const [remaining,setRemaining] = useState<number[]>([]);
  const [blockedId,setBlockedId] = useState<number|null>(null);
  const [exitingId,setExitingId] = useState<number|null>(null);
  const [feedback,setFeedback] = useState("");
  const [rewardSeconds,setRewardSeconds] = useState(8);
  const [rewardReady,setRewardReady] = useState(false);
  const [hintId,setHintId] = useState<number|null>(null);
  const [mounted,setMounted] = useState(false);
  const [gameActive,setGameActive] = useState(false);
  const [isDailyGame,setIsDailyGame] = useState(false);
  const audioRef = useRef<AudioContext|null>(null);
  const puzzle = useMemo(() => createPuzzle(level),[level]);
  const arrows = puzzle.arrows.filter(a => remaining.includes(a.id));
  const busy = blockedId !== null || exitingId !== null;
  const completed = mounted && gameActive && remaining.length === 0;

  useEffect(() => {
    setMounted(true);
    try {
      const p = localStorage.getItem(PREF_KEY);
      const s = localStorage.getItem(STATS_KEY);
      const g = localStorage.getItem(GAME_KEY);
      if(p) setPrefs({...DEFAULT_PREFS,...JSON.parse(p) as Partial<Preferences>});
      if(s) { const v=JSON.parse(s) as {cleared?:number}; setCleared(v.cleared??0); }
      if(g) { const v=JSON.parse(g) as {level?:number;lives?:number}; setLevel(Math.max(1,v.level??1)); setLives(Math.max(0,Math.min(3,v.lives??3))); }
      const daily = localStorage.getItem("arrowslide-daily-"+new Date().toISOString().slice(0,10));
      setDailyDone(daily==="done");
    } catch { /* Ignore malformed local browser storage and use defaults. */ }
  },[]);
  useEffect(() => { if(mounted) localStorage.setItem(PREF_KEY,JSON.stringify(prefs)); },[prefs,mounted]);
  useEffect(() => { if(mounted) { localStorage.setItem(GAME_KEY,JSON.stringify({level,lives})); localStorage.setItem(STATS_KEY,JSON.stringify({cleared})); } },[level,lives,cleared,mounted]);
  useEffect(() => {
    if(!prefs.autoLock || typeof navigator==="undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const request = async () => { try { if(active && document.visibilityState==="visible") lock = await navigator.wakeLock.request("screen"); } catch { /* Wake Lock is optional and may be denied. */ } };
    void request();
    const onVisibility = () => { if(document.visibilityState==="visible") void request(); };
    document.addEventListener("visibilitychange",onVisibility);
    return () => { active=false; document.removeEventListener("visibilitychange",onVisibility); if(lock) void lock.release(); };
  },[prefs.autoLock]);
  useEffect(() => {
    if(modal!=="reward" || rewardReady) return;
    if(rewardSeconds<=0) { setRewardReady(true); return; }
    const timer=window.setTimeout(()=>setRewardSeconds(s=>s-1),1000);
    return ()=>window.clearTimeout(timer);
  },[modal,rewardSeconds,rewardReady]);
  useEffect(() => { if(completed && tab!=="me") { setModal("complete"); setFeedback("Way to go!"); } },[completed,tab]);

  const playTone = useCallback((success:boolean) => {
    if(!prefs.sounds || typeof window==="undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if(!AudioContextClass) return;
      const ctx = audioRef.current ?? new AudioContextClass(); audioRef.current=ctx;
      const oscillator=ctx.createOscillator(), gain=ctx.createGain();
      oscillator.type="sine"; oscillator.frequency.value=success?660:180;
      gain.gain.setValueAtTime(.0001,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.12,ctx.currentTime+.015); gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.22);
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime+.23);
    } catch { /* Audio is a progressive enhancement. */ }
  },[prefs.sounds]);

  const restart = () => { setGameActive(true); setRemaining(createPuzzle(level).arrows.map(a=>a.id)); setBlockedId(null); setExitingId(null); setLives(3); setHints(3); setModal(null); setHintId(null); };
  const startLevel = (next:number) => { setGameActive(true); setLevel(next); setRemaining(createPuzzle(next).arrows.map(a=>a.id)); setLives(3); setHints(3); setBlockedId(null); setExitingId(null); setModal(null); setFeedback(""); setTab("main"); };
  const begin = (daily=false) => { setGameActive(true); setIsDailyGame(daily); setTab("main"); if(daily) { setLevel(1+(new Date().getDate()%4)); } setRemaining(createPuzzle(daily ? 1+(new Date().getDate()%4) : level).arrows.map(a=>a.id)); setLives(3); setHints(3); setModal(null); };
  const moveArrow = (arrow:PuzzleArrow) => {
    if(busy || modal || !remaining.includes(arrow.id)) return;
    const others=arrows.filter(a=>a.id!==arrow.id);
    if(!isPathClear(arrow,others,puzzle.size)) {
      setBlockedId(arrow.id); setLives(v=>Math.max(0,v-1)); playTone(false);
      if(prefs.vibration && typeof navigator!=="undefined" && "vibrate" in navigator) navigator.vibrate(120);
      setFeedback("Path blocked — try another arrow");
      window.setTimeout(()=>{ setBlockedId(null); if(lives<=1) setModal("lives"); },650);
      return;
    }
    setExitingId(arrow.id); playTone(true); setFeedback("Nice work!");
    window.setTimeout(()=>{
      setRemaining(v=>v.filter(id=>id!==arrow.id)); setExitingId(null); setHintId(null);
      if(isDailyGame) { setDailyDone(true); localStorage.setItem("arrowslide-daily-"+new Date().toISOString().slice(0,10),"done"); }
      if(remaining.length===1) setCleared(v=>v+1);
    },480);
  };
  const useHint = () => {
    if(hints<=0 || busy) return;
    const answer=arrows.find(a=>isPathClear(a,arrows.filter(x=>x.id!==a.id),puzzle.size));
    if(answer) { setHints(v=>v-1); setHintId(answer.id); setFeedback("Try the glowing arrow"); window.setTimeout(()=>setHintId(null),1800); }
  };
  const toggle = (key:keyof Preferences) => setPrefs(p=>({...p,[key]:!p[key]}));
  const claimLife = () => { if(!rewardReady) return; setLives(v=>Math.min(3,v+1)); setModal(null); setRewardSeconds(8); setRewardReady(false); };
  const openModal = (m:Modal) => setModal(m);

  return <main className="relative min-h-screen overflow-hidden pb-24">
    <div className="arrow-watermark left-[-25px] top-32 rotate-[-24deg]">➜</div><div className="arrow-watermark right-[-25px] top-[58%] rotate-[155deg]">➜</div>
    <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
      <button onClick={()=>{setTab("main");setModal(null);}} className="flex items-center gap-2 text-xl font-black tracking-tight text-[#172b4d]"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1f3d68] text-white">↗</span> ArrowSlide</button>
      <button onClick={()=>openModal("options")} aria-label="Open options" className="rounded-full border border-slate-200 bg-white p-3 shadow-sm"><Settings size={19}/></button>
    </header>
    <div className="relative z-10 mx-auto max-w-5xl px-4">
      {tab==="main" && !gameActive && <section className="animate-pop">
        <div className="relative mb-6 overflow-hidden rounded-[30px] bg-gradient-to-br from-[#e7f2ff] via-white to-[#eef5ff] px-6 py-10 shadow-soft sm:px-12 sm:py-14">
          <div className="absolute right-6 top-5 text-7xl font-black text-blue-100/70">↗</div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[.22em] text-blue-600">A little challenge for your brain</p>
          <h1 className="max-w-xl text-4xl font-black leading-tight tracking-tight text-[#18345b] sm:text-6xl">Arrow Puzzle<span className="text-blue-500">.</span></h1>
          <p className="mt-4 max-w-md text-base leading-7 text-slate-600">Clear the board one arrow at a time. Find the open path, make your move, and keep your mind in motion.</p>
          <button onClick={()=>begin(false)} className="mt-8 inline-flex items-center gap-3 rounded-2xl bg-[#1e416f] px-6 py-4 font-bold text-white shadow-lg shadow-blue-900/15 transition hover:-translate-y-0.5 hover:bg-[#28568f]">New Game <span className="rounded-lg bg-white/15 px-2 py-1 text-sm">Level {level}</span><ArrowRight size={18}/></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={<Trophy/>} label="Levels cleared" value={String(cleared)} />
          <StatCard icon={<Heart/>} label="Lives remaining" value={`${lives} / 3`} />
          <StatCard icon={<Lightbulb/>} label="Hints available" value={String(hints)} />
        </div>
        <div className="mt-6 rounded-3xl border border-slate-200/80 bg-white/85 p-5 shadow-soft"><div className="flex items-center justify-between"><div><p className="text-sm font-bold text-slate-800">Your next move</p><p className="mt-1 text-sm text-slate-500">Pick up where you left off.</p></div><span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">Level {level}</span></div><button onClick={()=>begin(false)} className="mt-4 flex w-full items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold hover:bg-blue-50">Continue playing <ChevronRight size={18}/></button></div>
      </section>}
      {tab==="daily" && <section className="animate-pop rounded-[28px] bg-white p-7 shadow-soft sm:p-10"><div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><CalendarDays size={27}/></div><p className="text-xs font-bold uppercase tracking-[.2em] text-amber-600">Daily challenge</p><h1 className="mt-2 text-3xl font-black text-[#18345b]">One puzzle. Every day.</h1><p className="mt-3 max-w-lg text-slate-500">A fresh daily challenge is saved on this device. Complete it today and come back tomorrow for another.</p><div className="mt-7 flex items-center justify-between rounded-2xl bg-slate-50 p-4"><div><p className="font-bold">Today&apos;s challenge</p><p className="mt-1 text-sm text-slate-500">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${dailyDone?"bg-emerald-100 text-emerald-700":"bg-blue-100 text-blue-700"}`}>{dailyDone?"Completed":"Ready"}</span></div><button onClick={()=>begin(true)} className="mt-6 w-full rounded-2xl bg-[#1e416f] px-5 py-4 font-bold text-white">{dailyDone?"Play again":"Start daily puzzle"} <ArrowRight className="ml-2 inline" size={18}/></button></section>}
      {tab==="me" && <section className="animate-pop"><div className="rounded-[28px] bg-white p-7 shadow-soft sm:p-10"><div className="flex items-center gap-4"><div className="grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-blue-700"><UserRound size={30}/></div><div><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-600">Player profile</p><h1 className="text-3xl font-black">Your progress</h1></div></div><div className="mt-8 grid grid-cols-2 gap-3"><StatCard icon={<Trophy/>} label="Levels cleared" value={String(cleared)}/><StatCard icon={<Heart/>} label="Lives" value={String(lives)}/><StatCard icon={<Lightbulb/>} label="Hints" value={String(hints)}/><StatCard icon={<Sparkles/>} label="Current level" value={String(level)}/></div><button onClick={()=>openModal("lives")} className="mt-6 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold">Restore a life</button><button onClick={()=>{if(window.confirm("Reset your ArrowSlide progress on this device?")){setCleared(0);setLevel(1);setLives(3);setHints(3);setRemaining([]);setGameActive(false);setIsDailyGame(false);localStorage.removeItem(GAME_KEY);localStorage.removeItem(STATS_KEY);}}} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100"><RotateCcw size={16}/> Reset progress</button></div></section>}
      {tab==="main" && !gameActive && <section className="mt-8 flex items-center justify-between px-2"><div><p className="text-sm font-bold text-slate-800">Ready when you are</p><p className="mt-1 text-xs text-slate-500">No rush. Think one move ahead.</p></div><span className="rounded-full bg-white px-3 py-2 text-xs font-bold text-slate-500 shadow-sm">✦ Free to play</span></section>}
    </div>

    {gameActive && tab==="main" && <div className="relative z-10 mx-auto mt-8 max-w-5xl px-4"><GameBoard level={level} puzzle={puzzle} arrows={arrows} blockedId={blockedId} exitingId={exitingId} hintId={hintId} onArrow={moveArrow} lives={lives} hints={hints} feedback={feedback} onBack={()=>{setGameActive(false);setIsDailyGame(false);setModal(null);setTab("main");}} onHint={useHint} onOptions={()=>openModal("options")}/></div>}

    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 backdrop-blur"><div className="mx-auto flex max-w-md items-center justify-around">{([["main",Home,"Main"],["daily",CalendarDays,"Daily"],["me",UserRound,"Me"]] as const).map(([id,Icon,label])=><button key={id} onClick={()=>{setTab(id);setModal(null);}} className={`flex min-w-20 flex-col items-center gap-1 rounded-xl px-5 py-2 text-xs font-bold ${tab===id?"text-blue-700":"text-slate-400"}`}><Icon size={20}/>{label}</button>)}</div></nav>

    {modal && <ModalShell onClose={()=>setModal(null)} title={modal==="complete"?"Level completed!":modal==="lives"?"Out of lives!":modal==="reward"?"Get more lives":modal==="settings"?"Settings":modal==="options"?"Options":modal==="help"?"How to play":modal==="about"?"About ArrowSlide":modal==="privacy"?"Privacy rights":modal==="preferences"?"Privacy preferences":modal==="terms"?"Terms of use":"Remove ads"}>
      {modal==="complete" && <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_0%,#dbeafe,transparent_65%)] p-1 text-center"><div className="pointer-events-none absolute inset-x-0 top-0 text-2xl tracking-[.4em] text-blue-300">✦ · ✧ · ✦</div><div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-blue-50 text-blue-600"><Trophy size={38}/></div><p className="text-2xl font-black text-[#18345b]">Way to go!</p><p className="mt-2 text-sm text-slate-500">You cleared every arrow. Your next puzzle is ready.</p><div className="my-6 rounded-2xl bg-slate-50 p-5"><div className="mx-auto grid max-w-[150px] grid-cols-5 gap-1">{Array.from({length:25},(_,i)=><span key={i} className={`h-5 rounded-sm ${[1,2,7,12,13,18].includes(i)?"bg-blue-500":"bg-slate-200"}`}/>)}</div><p className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-400">Puzzle cleared · Level {level}</p></div><button onClick={()=>startLevel(level+1)} className="w-full rounded-xl bg-[#1e416f] px-4 py-4 font-bold text-white">Next Game (Level {level+1}) <ArrowRight className="ml-1 inline" size={17}/></button><button onClick={()=>{setModal(null);setTab("main");}} className="mt-3 w-full rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-700">Main</button></div>}
      {modal==="options" && <div className="space-y-2">{([[Settings,"Settings","settings"],[HelpCircle,"Help","help"],[Info,"About Game","about"],[ShieldCheck,"Privacy Rights","privacy"],[ShieldCheck,"Privacy Preferences","preferences"],[Info,"Terms of Use","terms"],[Moon,"Remove Ads","removeAds"]] as const).map(([Icon,label,id])=><button key={id} onClick={()=>setModal(id)} className="flex w-full items-center justify-between rounded-xl px-4 py-4 text-left hover:bg-slate-50"><span className="flex items-center gap-3 font-semibold"><Icon size={19} className="text-blue-600"/>{label}</span><ChevronRight size={18} className="text-slate-400"/></button>)}</div>}
      {modal==="settings" && <div className="space-y-3">{([[Volume2,"Sounds","sounds"],[Vibrate,"Vibration","vibration"],[Moon,"Auto-Lock","autoLock"]] as const).map(([Icon,label,key])=><div key={key} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-4"><span className="flex items-center gap-3 font-semibold"><Icon size={19}/>{label}</span><button onClick={()=>toggle(key)} aria-pressed={prefs[key]} className={`h-7 w-12 rounded-full p-1 transition ${prefs[key]?"bg-blue-600":"bg-slate-300"}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${prefs[key]?"translate-x-5":"translate-x-0"}`}/></button></div>)}<p className="text-xs leading-5 text-slate-400">Auto-Lock uses your browser&apos;s Screen Wake Lock API where supported.</p></div>}
      {modal==="help" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>Tap an arrow to send it out of the board in the direction of its arrowhead.</p><p>If another arrow is in its exit lane, the move is blocked and costs one heart. Clear the arrows with open paths first.</p><p>Use a hint to highlight an arrow that can safely leave the board.</p></div>}
      {modal==="about" && <p className="text-sm leading-6 text-slate-600">ArrowSlide is a lightweight browser puzzle game. Solve tidy arrow tangles, earn progress, and enjoy a short mindful break. Your progress and preferences are stored locally on this device.</p>}
      {modal==="privacy" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>ArrowSlide stores game progress and settings in your browser&apos;s local storage. This version does not require an account or upload gameplay data to a server.</p><p>Browser storage can be cleared from your browser settings. Optional platform services such as hosting may process standard technical request data.</p><p>Contact the site owner through the published website contact details for privacy requests.</p></div>}
      {modal==="preferences" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>No advertising or analytics cookies are configured in this starter version. You can clear local game data using the Reset progress button in Me.</p><p>If analytics or advertising partners are added later, publish their details and obtain any legally required consent before enabling them.</p></div>}
      {modal==="terms" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>ArrowSlide is provided as a free browser game for personal entertainment. Use it lawfully and do not attempt to disrupt the service or misuse its infrastructure.</p><p>Game progress is stored locally and may be lost if browser data is cleared. Features may change as the game is improved. The game is provided without warranties to the extent permitted by applicable law.</p><p>These terms should be reviewed and adapted with the site owner\u2019s contact details and governing-law information before public commercial launch.</p></div>}{modal==="removeAds" && <div className="text-sm leading-6 text-slate-600"><p>This version is ad-free. No payment or subscription is required to play.</p><p className="mt-3 rounded-xl bg-slate-50 p-3">No ad SDK is connected yet. Ads must only be added after the relevant provider account and policy setup are complete.</p></div>}
      {modal==="lives" && <div className="text-center"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-rose-50 text-rose-500"><Heart size={34} fill="currentColor"/></div><p className="text-sm text-slate-500">Take a short break or restart this puzzle.</p><button onClick={()=>{setRewardSeconds(8);setRewardReady(false);setModal("reward");}} className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-4 font-bold text-white">Get More Lives <span className="ml-1">+1</span></button><button onClick={restart} className="mt-3 w-full rounded-xl bg-slate-100 px-4 py-3 font-bold">Restart Game</button></div>}
      {modal==="reward" && <div className="text-center"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-rose-50 text-rose-500"><Heart size={34} fill="currentColor"/></div><p className="text-sm leading-6 text-slate-500">Rewarded-ad integration hook. No ad provider is connected in this build, so this timer is a local demo and does not represent a verified ad view.</p><div className="my-5 rounded-xl bg-slate-50 p-4"><p className="text-3xl font-black text-[#18345b]">{rewardReady?"Ready":`00:0${rewardSeconds}`}</p><p className="mt-1 text-xs text-slate-400">Demo reward timer</p></div><button disabled={!rewardReady} onClick={claimLife} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300">{rewardReady?"Claim demo life":"+1 life"}</button><button onClick={()=>setModal("lives")} className="mt-3 text-sm font-semibold text-slate-500">Back</button></div>}
    </ModalShell>}
  </main>;
}

function StatCard({icon,label,value}:{icon:React.ReactNode;label:string;value:string}) { return <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm"><div className="mb-3 text-blue-600">{icon}</div><p className="text-2xl font-black text-[#18345b]">{value}</p><p className="mt-1 text-xs font-medium text-slate-500">{label}</p></div>; }

function GameBoard({level,puzzle,arrows,blockedId,exitingId,hintId,onArrow,lives,hints,feedback,onBack,onHint,onOptions}:{level:number;puzzle:{size:number};arrows:PuzzleArrow[];blockedId:number|null;exitingId:number|null;hintId:number|null;onArrow:(a:PuzzleArrow)=>void;lives:number;hints:number;feedback:string;onBack:()=>void;onHint:()=>void;onOptions:()=>void}) {
  const allArrows = useMemo(()=>createPuzzle(level).arrows,[level]);
  const cells = new Set(allArrows.flatMap(a=>a.cells.map(p=>cellKey(p.r,p.c))));
  return <section className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-soft sm:p-6">
    <div className="mb-4 flex items-center justify-between"><button onClick={onBack} className="rounded-xl bg-slate-100 p-2.5" aria-label="Back to main"><ArrowLeft size={19}/></button><div className="text-center"><p className="text-lg font-black text-[#18345b]">Level {level}</p><p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Arrow escape</p></div><button onClick={onOptions} className="rounded-xl bg-slate-100 p-2.5" aria-label="Options"><Settings size={19}/></button></div>
    <div className="mb-4 flex items-center justify-between gap-2"><button onClick={onHint} className="flex items-center gap-2 rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700"><Lightbulb size={15}/> Hint <span className="rounded-full bg-amber-100 px-2 py-0.5">{hints}</span></button><div className="flex items-center gap-1.5" aria-label={`${lives} lives remaining`}>{[0,1,2].map(i=><Heart key={i} size={19} fill={i<lives?"#f36b7d":"#e2e8f0"} stroke={i<lives?"#f36b7d":"#cbd5e1"}/>)}</div><span className="rounded-full bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700">Normal</span></div>
    <div className={`relative mx-auto aspect-square w-full max-w-[510px] overflow-hidden rounded-2xl bg-[#f6f9fd] p-2 ${blockedId!==null?"ring-4 ring-rose-200":""}`} style={{animation:blockedId!==null?"pulseRed .5s ease":undefined}}>
      <svg className="board h-full w-full" viewBox="0 0 700 700" role="group" aria-label="Arrow puzzle board">
        {Array.from({length:puzzle.size},(_,r)=>Array.from({length:puzzle.size},(_,c)=><circle key={cellKey(r,c)} cx={(c+.5)*100} cy={(r+.5)*100} r="5" fill={cells.has(cellKey(r,c))?"#d6e1ef":"#dce5ef"}/>))}
        {arrows.map(a=><g key={a.id} className={hintId===a.id?"drop-shadow-[0_0_10px_rgba(59,130,246,.8)]":""}><ArrowShape arrow={a} blocked={blockedId===a.id} exiting={exitingId===a.id} onClick={()=>onArrow(a)}/></g>)}
      </svg>
    </div>
    <div className="mt-4 flex min-h-7 items-center justify-center text-center text-sm font-semibold text-slate-500">{feedback || "Find an arrow with a clear exit path."}</div>
    <div className="mt-2 flex items-center justify-between text-xs text-slate-400"><span>{allArrows.length-arrows.length} / {allArrows.length} arrows cleared</span><span>Tap an arrow to move</span></div>
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-500 transition-all duration-300" style={{width:`${(allArrows.length-arrows.length)/allArrows.length*100}%`}}/></div>
  </section>;
}

function ModalShell({children,onClose,title}:{children:React.ReactNode;onClose:()=>void;title:string}) { return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-3 backdrop-blur-[2px] sm:items-center" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div role="dialog" aria-modal="true" aria-label={title} className="animate-pop max-h-[85vh] w-full max-w-md overflow-y-auto rounded-[28px] bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-black text-[#18345b]">{title}</h2><button onClick={onClose} aria-label="Close dialog" className="rounded-full bg-slate-100 p-2"><X size={18}/></button></div>{children}</div></div>; }
