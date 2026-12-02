"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Settings, Home, CalendarDays, UserRound, Heart, Lightbulb, Volume2, Vibrate, ShieldCheck, HelpCircle, Info, X, RotateCcw, Trophy, Sparkles, ChevronRight, Moon } from "lucide-react";
import { Arrow as PuzzleArrow, createPuzzle, isPathClear } from "@/lib/game";

type Tab = "main" | "daily" | "me";
type Modal = "options" | "settings" | "help" | "about" | "privacy" | "preferences" | "terms" | "removeAds" | "reward" | "complete" | "lives" | null;
type Preferences = { sounds: boolean; vibration: boolean; autoLock: boolean };
const PREF_KEY = "arrowslide-preferences-v1";
const STATS_KEY = "arrowslide-stats-v1";
const GAME_KEY = "arrowslide-progress-v1";
const DEFAULT_PREFS: Preferences = { sounds: true, vibration: true, autoLock: false };
const localDayKey = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };

function ArrowShape({ arrow, blocked, onClick, exiting }: { arrow: PuzzleArrow; blocked: boolean; onClick: () => void; exiting: boolean }) {
  const spacing = 13;
  const points = arrow.cells.map((cell) => (cell.c + .5) * spacing + "," + (cell.r + .5) * spacing).join(" ");
  const last = arrow.cells[arrow.cells.length - 1];
  const vectors = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
  const [dx, dy] = vectors[arrow.direction];
  const x = (last.c + .5) * spacing, y = (last.r + .5) * spacing;
  const tube = blocked ? "#e53935" : exiting ? "#438cf0" : "#172033";
  const tip = [x + dx * 4.8, y + dy * 4.8];
  const base = [x - dx * 1.4, y - dy * 1.4];
  const wing1 = [base[0] - dy * 3.2, base[1] + dx * 3.2];
  const wing2 = [base[0] + dy * 3.2, base[1] - dx * 3.2];
  const head = tip.join(",") + " " + wing1.join(",") + " " + wing2.join(",");
  const exitTransform = "translate(" + dx * 1100 + "px, " + dy * 1100 + "px)";
  return <g
    role="button"
    tabIndex={0}
    aria-label={"Arrow " + (arrow.id + 1) + " pointing " + arrow.direction}
    onClick={onClick}
    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick(); } }}
    style={{ cursor: "pointer", pointerEvents: exiting ? "none" : "auto", transform: exiting ? exitTransform : "translate(0px, 0px)", opacity: exiting ? 0 : 1, transition: exiting ? "transform 620ms cubic-bezier(.18,.72,.18,1), opacity 540ms ease-out" : "none" }}
  >
    <polyline points={points} fill="none" stroke="transparent" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" />
    <polyline points={points} fill="none" stroke={tube} strokeWidth="3.4" strokeLinecap="square" strokeLinejoin="round" />
    <polygon points={head} fill={tube} />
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
  const [hintId,setHintId] = useState<number|null>(null);
  const [mounted,setMounted] = useState(false);
  const [gameActive,setGameActive] = useState(false);
  const [isDailyGame,setIsDailyGame] = useState(false);
  const audioRef = useRef<AudioContext|null>(null);
  const moveLockRef = useRef(false);
  const puzzle = useMemo(() => createPuzzle(level),[level]);
  const arrows = puzzle.arrows.filter(a => remaining.includes(a.id));
  const busy = blockedId !== null || exitingId !== null;
  const rewardReady = rewardSeconds <= 0;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMounted(true);
      try {
      const p = localStorage.getItem(PREF_KEY);
      const s = localStorage.getItem(STATS_KEY);
      const g = localStorage.getItem(GAME_KEY);
      if(p) setPrefs({...DEFAULT_PREFS,...JSON.parse(p) as Partial<Preferences>});
      if(s) { const v=JSON.parse(s) as {cleared?:number}; setCleared(v.cleared??0); }
      if(g) { const v=JSON.parse(g) as {level?:number;lives?:number}; setLevel(Math.max(1,v.level??1)); setLives(Math.max(0,Math.min(3,v.lives??3))); }
      const daily = localStorage.getItem("arrowslide-daily-"+localDayKey());
      setDailyDone(daily==="done");
      } catch { /* Ignore malformed local browser storage and use defaults. */ }
    },0);
    return () => window.clearTimeout(timer);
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
    if(modal!=="reward" || rewardSeconds<=0) return;
    const timer=window.setTimeout(()=>setRewardSeconds(s=>Math.max(0,s-1)),1000);
    return ()=>window.clearTimeout(timer);
  },[modal,rewardSeconds]);

  const playTone = useCallback((success:boolean) => {
    if(!prefs.sounds || typeof window==="undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if(!AudioContextClass) return;
      const ctx = audioRef.current ?? new AudioContextClass(); audioRef.current=ctx; if(ctx.state==="suspended") void ctx.resume();
      const oscillator=ctx.createOscillator(), gain=ctx.createGain();
      oscillator.type="sine"; oscillator.frequency.value=success?660:180;
      gain.gain.setValueAtTime(.0001,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(.12,ctx.currentTime+.015); gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.22);
      oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(); oscillator.stop(ctx.currentTime+.23);
    } catch { /* Audio is a progressive enhancement. */ }
  },[prefs.sounds]);

  const restart = () => { moveLockRef.current=false; setGameActive(true); setRemaining(createPuzzle(level).arrows.map(a=>a.id)); setBlockedId(null); setExitingId(null); setLives(3); setHints(3); setModal(null); setHintId(null); };
  const startLevel = (next:number) => { moveLockRef.current=false; setIsDailyGame(false); setGameActive(true); setLevel(next); setRemaining(createPuzzle(next).arrows.map(a=>a.id)); setLives(3); setHints(3); setBlockedId(null); setExitingId(null); setModal(null); setFeedback(""); setTab("main"); };
  const begin = (daily=false) => { moveLockRef.current=false; setGameActive(true); setIsDailyGame(daily); setTab("main"); if(daily) { setLevel(1+(new Date().getDate()%4)); } setRemaining(createPuzzle(daily ? 1+(new Date().getDate()%4) : level).arrows.map(a=>a.id)); setLives(3); setHints(3); setModal(null); };
  const moveArrow = (arrow:PuzzleArrow) => {
    if(moveLockRef.current || busy || modal || !remaining.includes(arrow.id)) return;
    moveLockRef.current=true;
    const others=arrows.filter(a=>a.id!==arrow.id);
    if(!isPathClear(arrow,others,puzzle.width,puzzle.height)) {
      setBlockedId(arrow.id); setLives(v=>Math.max(0,v-1)); playTone(false);
      if(prefs.vibration && typeof navigator!=="undefined" && "vibrate" in navigator) { try { navigator.vibrate([70,35,110]); } catch { /* Haptics are optional. */ } }
      setFeedback("Path blocked — try another arrow");
      window.setTimeout(()=>{ setBlockedId(null); moveLockRef.current=false; if(lives<=1) setModal("lives"); },650);
      return;
    }
    setExitingId(arrow.id); playTone(true); if(prefs.vibration && typeof navigator!=="undefined" && "vibrate" in navigator) { try { navigator.vibrate(18); } catch { /* Haptics are optional. */ } } setFeedback("Nice work!");
    window.setTimeout(()=>{
      setRemaining(v=>v.filter(id=>id!==arrow.id)); setExitingId(null); setHintId(null); moveLockRef.current=false;
      if(remaining.length===1) {
        setCleared(v=>v+1);
        setModal("complete");
        setFeedback("Way to go!");
        if(isDailyGame) { setDailyDone(true); localStorage.setItem("arrowslide-daily-"+localDayKey(),"done"); }
      }
    },640);
  };
  const useHint = () => {
    if(hints<=0 || busy) return;
    const answer=arrows.find(a=>isPathClear(a,arrows.filter(x=>x.id!==a.id),puzzle.width,puzzle.height));
    if(answer) { setHints(v=>v-1); setHintId(answer.id); setFeedback("Try the glowing arrow"); window.setTimeout(()=>setHintId(null),1800); }
  };
  const toggle = (key:keyof Preferences) => setPrefs(p=>({...p,[key]:!p[key]}));
  const claimLife = () => { if(!rewardReady) return; setLives(v=>Math.min(3,v+1)); setModal(null); setRewardSeconds(8); };
  const openModal = (m:Modal) => setModal(m);

  return <main className="relative min-h-screen overflow-hidden pb-24">
    <div className="arrow-watermark left-[-25px] top-32 rotate-[-24deg]">➜</div><div className="arrow-watermark right-[-25px] top-[58%] rotate-[155deg]">➜</div>
    {!gameActive && <header className="relative z-10 mx-auto flex max-w-5xl items-center justify-end px-5 py-4">
      <button onClick={()=>openModal("options")} aria-label="Open options" className="rounded-full border border-slate-200 bg-white/80 p-2.5 text-slate-500 shadow-sm"><Settings size={18}/></button>
    </header>}
    <div className="relative z-10 mx-auto max-w-5xl px-4">
      {tab==="main" && !gameActive && <section className="home-screen animate-pop">
        <div className="home-art" aria-hidden="true"><span>↗</span><span>↘</span><span>↙</span></div>
        <div className="home-center"><div className="home-mark">↗</div><h1 className="home-title">Arrow Puzzle</h1><p className="home-subtitle">Untangle the arrows</p></div>
        <button onClick={()=>begin(false)} className="home-play">New Game <small>Level {level}</small></button>
      </section>}
      {tab==="daily" && <section className="animate-pop rounded-[28px] bg-white p-7 shadow-soft sm:p-10"><div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><CalendarDays size={27}/></div><p className="text-xs font-bold uppercase tracking-[.2em] text-amber-600">Daily challenge</p><h1 className="mt-2 text-3xl font-black text-[#18345b]">One puzzle. Every day.</h1><p className="mt-3 max-w-lg text-slate-500">A fresh daily challenge is saved on this device. Complete it today and come back tomorrow for another.</p><div className="mt-7 flex items-center justify-between rounded-2xl bg-slate-50 p-4"><div><p className="font-bold">Today&apos;s challenge</p><p className="mt-1 text-sm text-slate-500">{new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"})}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${dailyDone?"bg-emerald-100 text-emerald-700":"bg-blue-100 text-blue-700"}`}>{dailyDone?"Completed":"Ready"}</span></div><button onClick={()=>begin(true)} className="mt-6 w-full rounded-2xl bg-[#1e416f] px-5 py-4 font-bold text-white">{dailyDone?"Play again":"Start daily puzzle"} <ArrowRight className="ml-2 inline" size={18}/></button></section>}
      {tab==="me" && <section className="animate-pop"><div className="rounded-[28px] bg-white p-7 shadow-soft sm:p-10"><div className="flex items-center gap-4"><div className="grid h-16 w-16 place-items-center rounded-full bg-blue-50 text-blue-700"><UserRound size={30}/></div><div><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-600">Player profile</p><h1 className="text-3xl font-black">Your progress</h1></div></div><div className="mt-8 grid grid-cols-2 gap-3"><StatCard icon={<Trophy/>} label="Levels cleared" value={String(cleared)}/><StatCard icon={<Heart/>} label="Lives" value={String(lives)}/><StatCard icon={<Lightbulb/>} label="Hints" value={String(hints)}/><StatCard icon={<Sparkles/>} label="Current level" value={String(level)}/></div><button onClick={()=>openModal("lives")} className="mt-6 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold">Restore a life</button><button onClick={()=>{if(window.confirm("Reset your ArrowSlide progress on this device?")){setCleared(0);setLevel(1);setLives(3);setHints(3);setRemaining([]);setGameActive(false);setIsDailyGame(false);localStorage.removeItem(GAME_KEY);localStorage.removeItem(STATS_KEY);}}} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100"><RotateCcw size={16}/> Reset progress</button></div></section>}
      
    </div>

    {gameActive && tab==="main" && <div className="relative z-10 mx-auto mt-1 max-w-5xl px-3"><GameBoard level={level} puzzle={puzzle} arrows={arrows} blockedId={blockedId} exitingId={exitingId} hintId={hintId} onArrow={moveArrow} lives={lives} hints={hints} feedback={feedback} onBack={()=>{setGameActive(false);setIsDailyGame(false);setModal(null);setTab("main");}} onHint={useHint} onOptions={()=>openModal("options")}/></div>}

    {!gameActive && <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/80 bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),10px)] pt-2 backdrop-blur"><div className="mx-auto flex max-w-md items-center justify-around">{([["main",Home,"Main"],["daily",CalendarDays,"Daily"],["me",UserRound,"Me"]] as const).map(([id,Icon,label])=><button key={id} onClick={()=>{setTab(id);setModal(null);}} className={`flex min-w-20 flex-col items-center gap-1 rounded-xl px-5 py-2 text-xs font-bold ${tab===id?"text-blue-700":"text-slate-400"}`}><Icon size={20}/>{label}</button>)}</div></nav>}

    {modal && <ModalShell onClose={()=>setModal(null)} title={modal==="complete"?"Level completed!":modal==="lives"?"Out of lives!":modal==="reward"?"Get more lives":modal==="settings"?"Settings":modal==="options"?"Options":modal==="help"?"How to play":modal==="about"?"About ArrowSlide":modal==="privacy"?"Privacy rights":modal==="preferences"?"Privacy preferences":modal==="terms"?"Terms of use":"Remove ads"}>
      {modal==="complete" && <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_0%,#dbeafe,transparent_65%)] p-1 text-center"><div aria-hidden="true" className="confetti-layer">{Array.from({length:36},(_,i)=><span key={i} style={{left:((i*37)%100)+"%",animationDelay:((i%9)*.11)+"s",animationDuration:(2+(i%5)*.25)+"s",transform:"rotate("+(i*31)+"deg)"}} />)}</div><div className="pointer-events-none absolute inset-x-0 top-0 text-2xl tracking-[.4em] text-blue-300">✦ · ✧ · ✦</div><div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-blue-50 text-blue-600"><Trophy size={38}/></div><p className="text-2xl font-black text-[#18345b]">Way to go!</p><p className="mt-2 text-sm text-slate-500">You cleared every arrow. Your next puzzle is ready.</p><div className="my-6 rounded-2xl bg-slate-50 p-5"><div className="mx-auto grid max-w-[150px] grid-cols-5 gap-1">{Array.from({length:25},(_,i)=><span key={i} className={`h-5 rounded-sm ${[1,2,7,12,13,18].includes(i)?"bg-blue-500":"bg-slate-200"}`}/>)}</div><p className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-400">Puzzle cleared · Level {level}</p></div><button onClick={()=>startLevel(level+1)} className="w-full rounded-xl bg-[#1e416f] px-4 py-4 font-bold text-white">Next Game (Level {level+1}) <ArrowRight className="ml-1 inline" size={17}/></button><button onClick={()=>{setModal(null);setGameActive(false);setIsDailyGame(false);setTab("main");}} className="mt-3 w-full rounded-xl bg-slate-100 px-4 py-3 font-bold text-slate-700">Main</button></div>}
      {modal==="options" && <div className="space-y-2">{([[Settings,"Settings","settings"],[HelpCircle,"Help","help"],[Info,"About Game","about"],[ShieldCheck,"Privacy Rights","privacy"],[ShieldCheck,"Privacy Preferences","preferences"],[Info,"Terms of Use","terms"],[Moon,"Remove Ads","removeAds"]] as const).map(([Icon,label,id])=><button key={id} onClick={()=>setModal(id)} className="flex w-full items-center justify-between rounded-xl px-4 py-4 text-left hover:bg-slate-50"><span className="flex items-center gap-3 font-semibold"><Icon size={19} className="text-blue-600"/>{label}</span><ChevronRight size={18} className="text-slate-400"/></button>)}</div>}
      {modal==="settings" && <div className="space-y-3">{([[Volume2,"Sounds","sounds"],[Vibrate,"Vibration","vibration"],[Moon,"Auto-Lock","autoLock"]] as const).map(([Icon,label,key])=><div key={key} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-4"><span className="flex items-center gap-3 font-semibold"><Icon size={19}/>{label}</span><button onClick={()=>toggle(key)} aria-pressed={prefs[key]} className={`h-7 w-12 rounded-full p-1 transition ${prefs[key]?"bg-blue-600":"bg-slate-300"}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${prefs[key]?"translate-x-5":"translate-x-0"}`}/></button></div>)}<p className="text-xs leading-5 text-slate-400">Auto-Lock uses your browser&apos;s Screen Wake Lock API where supported.</p></div>}
      {modal==="help" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>Tap an arrow to send it out of the board in the direction of its arrowhead.</p><p>If another arrow is in its exit lane, the move is blocked and costs one heart. Clear the arrows with open paths first.</p><p>Use a hint to highlight an arrow that can safely leave the board.</p></div>}
      {modal==="about" && <p className="text-sm leading-6 text-slate-600">ArrowSlide is a lightweight browser puzzle game. Solve tidy arrow tangles, earn progress, and enjoy a short mindful break. Your progress and preferences are stored locally on this device.</p>}
      {modal==="privacy" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>ArrowSlide stores game progress and settings in your browser&apos;s local storage. This version does not require an account or upload gameplay data to a server.</p><p>Browser storage can be cleared from your browser settings. Optional platform services such as hosting may process standard technical request data.</p><p>Contact the site owner through the published website contact details for privacy requests.</p></div>}
      {modal==="preferences" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>No advertising or analytics cookies are configured in this starter version. You can clear local game data using the Reset progress button in Me.</p><p>If analytics or advertising partners are added later, publish their details and obtain any legally required consent before enabling them.</p></div>}
      {modal==="terms" && <div className="space-y-3 text-sm leading-6 text-slate-600"><p>ArrowSlide is provided as a free browser game for personal entertainment. Use it lawfully and do not attempt to disrupt the service or misuse its infrastructure.</p><p>Game progress is stored locally and may be lost if browser data is cleared. Features may change as the game is improved. The game is provided without warranties to the extent permitted by applicable law.</p><p>These terms should be reviewed and adapted with the site owner\u2019s contact details and governing-law information before public commercial launch.</p></div>}{modal==="removeAds" && <div className="text-sm leading-6 text-slate-600"><p>This version is ad-free. No payment or subscription is required to play.</p><p className="mt-3 rounded-xl bg-slate-50 p-3">No ad SDK is connected yet. Ads must only be added after the relevant provider account and policy setup are complete.</p></div>}
      {modal==="lives" && <div className="text-center"><div className="relative mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-slate-100 text-rose-500"><Heart size={42} fill="currentColor"/><span className="absolute right-0 top-0 grid h-7 w-7 place-items-center rounded-full bg-blue-500 text-xs font-black text-white">+1</span></div><p className="text-sm text-slate-500">Take a short break or restart this puzzle.</p><button onClick={()=>{setRewardSeconds(8);setModal("reward");}} className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-4 font-bold text-white">Get More Lives <span className="ml-1">+1</span></button><button onClick={restart} className="mt-3 w-full rounded-xl bg-slate-100 px-4 py-3 font-bold">Restart Game</button></div>}
      {modal==="reward" && <div className="text-center"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-rose-50 text-rose-500"><Heart size={34} fill="currentColor"/></div><p className="text-sm leading-6 text-slate-500">Rewarded-ad integration hook. No ad provider is connected in this build, so this timer is a local demo and does not represent a verified ad view.</p><div className="my-5 rounded-xl bg-slate-50 p-4"><p className="text-3xl font-black text-[#18345b]">{rewardReady?"Ready":`00:0${rewardSeconds}`}</p><p className="mt-1 text-xs text-slate-400">Demo reward timer</p></div><button disabled={!rewardReady} onClick={claimLife} className="w-full rounded-xl bg-blue-600 px-4 py-3 font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300">{rewardReady?"Claim demo life":"+1 life"}</button><button onClick={()=>setModal("lives")} className="mt-3 text-sm font-semibold text-slate-500">Back</button></div>}
    </ModalShell>}
  </main>;
}

function StatCard({icon,label,value}:{icon:React.ReactNode;label:string;value:string}) { return <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm"><div className="mb-3 text-blue-600">{icon}</div><p className="text-2xl font-black text-[#18345b]">{value}</p><p className="mt-1 text-xs font-medium text-slate-500">{label}</p></div>; }

function GameBoard({level,puzzle,arrows,blockedId,exitingId,hintId,onArrow,lives,hints,feedback,onBack,onHint,onOptions}:{level:number;puzzle:{size:number;width:number;height:number};arrows:PuzzleArrow[];blockedId:number|null;exitingId:number|null;hintId:number|null;onArrow:(a:PuzzleArrow)=>void;lives:number;hints:number;feedback:string;onBack:()=>void;onHint:()=>void;onOptions:()=>void}) {
  const allArrows = useMemo(()=>createPuzzle(level).arrows,[level]);
  const [zoom,setZoom] = useState(1);
  const [pan,setPan] = useState({x:0,y:0});
  const gesture = useRef<{distance:number;zoom:number;panX:number;panY:number;startX:number;startY:number;lastX:number;lastY:number;mode:"pinch"|"pan"|"tap"}|null>(null);
  const pointers = useRef(new Map<number,{x:number;y:number}>());
  const FIT_ZOOM=1;
  const MIN_ZOOM=0.62;
  const clampZoom=(value:number)=>Math.max(MIN_ZOOM,Math.min(3.2,value));
  const resetView=()=>{setZoom(FIT_ZOOM);setPan({x:0,y:0});};
  const point=(event:React.PointerEvent<HTMLDivElement>)=>({x:event.clientX,y:event.clientY});
  const onPointerDown=(event:React.PointerEvent<HTMLDivElement>)=>{
    pointers.current.set(event.pointerId,point(event));
    const pts=[...pointers.current.values()];
    if(pts.length===2){
      const distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      gesture.current={distance,zoom,panX:pan.x,panY:pan.y,startX:0,startY:0,lastX:0,lastY:0,mode:"pinch"};
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional in synthetic or interrupted gestures. */ }
    } else if(pts.length===1) {
      gesture.current={distance:0,zoom,panX:pan.x,panY:pan.y,startX:event.clientX,startY:event.clientY,lastX:event.clientX,lastY:event.clientY,mode:zoom>1?"pan":"tap"};
      if(zoom>1) { try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional in synthetic or interrupted gestures. */ } }
    }
  };
  const onPointerMove=(event:React.PointerEvent<HTMLDivElement>)=>{
    if(!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId,point(event));
    const pts=[...pointers.current.values()];
    const g=gesture.current;
    if(pts.length>=2 && g?.mode==="pinch"){
      const distance=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      const next=clampZoom(g.zoom*distance/Math.max(1,g.distance));
      setZoom(next);
      const rect=event.currentTarget.getBoundingClientRect();
      const maxX=Math.max(0,(next-1)*rect.width*.46), maxY=Math.max(0,(next-1)*rect.height*.46);
      setPan({x:Math.max(-maxX,Math.min(maxX,g.panX)),y:Math.max(-maxY,Math.min(maxY,g.panY))});
    } else if(pts.length===1 && g?.mode==="pan"){
      const rect=event.currentTarget.getBoundingClientRect();
      const maxX=Math.max(0,(zoom-1)*rect.width*.46), maxY=Math.max(0,(zoom-1)*rect.height*.46);
      const nextX=Math.max(-maxX,Math.min(maxX,pan.x+event.clientX-g.startX));
      const nextY=Math.max(-maxY,Math.min(maxY,pan.y+event.clientY-g.startY));
      setPan({x:nextX,y:nextY});
      g.startX=event.clientX;g.startY=event.clientY;
    }
  };
  const onPointerUp=(event:React.PointerEvent<HTMLDivElement>)=>{
    pointers.current.delete(event.pointerId);
    if(pointers.current.size===0) gesture.current=null;
    else if(pointers.current.size===1){
      const remainingPoint=[...pointers.current.values()][0];
      gesture.current={distance:0,zoom,panX:pan.x,panY:pan.y,startX:remainingPoint.x,startY:remainingPoint.y,lastX:remainingPoint.x,lastY:remainingPoint.y,mode:zoom>1?"pan":"tap"};
    }
  };
  const onWheel=(event:React.WheelEvent<HTMLDivElement>)=>{
    if(!event.ctrlKey) return;
    event.preventDefault();
    const next=clampZoom(zoom*(event.deltaY<0?1.12:.89));
    setZoom(next);
    if(next<=FIT_ZOOM) setPan({x:0,y:0});
  };
  const spacing=13; const usedCells=allArrows.flatMap(a=>a.cells); const minR=Math.max(0,Math.min(...usedCells.map(cell=>cell.r))-2); const maxR=Math.min(puzzle.height-1,Math.max(...usedCells.map(cell=>cell.r))+2); const minC=Math.max(0,Math.min(...usedCells.map(cell=>cell.c))-2); const maxC=Math.min(puzzle.width-1,Math.max(...usedCells.map(cell=>cell.c))+2); const viewSize=(maxC-minC+1)*spacing, viewHeight=(maxR-minR+1)*spacing, boardPadding=10;
  const scaleOffsetX=(1-zoom)*viewSize/2, scaleOffsetY=(1-zoom)*viewHeight/2;
  return <section className="game-panel mx-auto flex min-h-[calc(100svh-8px)] max-w-[520px] flex-col rounded-none border-0 bg-[#e1e2e5] px-3 pb-5 pt-2 shadow-none sm:p-4">
    <div className="mb-2 grid grid-cols-[1fr_auto_1fr] items-center px-1">
      <div className="flex items-center gap-2">
        <button onClick={onBack} className="rounded-lg p-2 text-[#4b5368]" aria-label="Back to main"><Home size={25} fill="currentColor"/></button>
        <button onClick={()=>window.location.reload()} className="rounded-lg p-2 text-[#4b5368]" aria-label="Restart level"><RotateCcw size={22}/></button>
      </div>
      <div className="text-center"><p className="text-lg font-black text-[#454b5c]">Level {level}</p><div className="mt-0.5 flex items-center justify-center gap-1">{[0,1,2].map(i=><Heart key={i} size={18} fill={i<lives?"#ef5366":"#c9cbd1"} stroke="none"/>)}</div></div>
      <div className="flex items-center justify-end gap-2"><span className="text-sm font-extrabold text-[#454b5c]">{allArrows.length-arrows.length}/{allArrows.length}</span><button onClick={onHint} className="grid h-11 w-11 place-items-center rounded-2xl bg-[#596176] text-white" aria-label="Use hint"><ArrowUp size={24}/></button><button onClick={onOptions} className="sr-only" aria-label="Options"><Settings size={19}/></button></div>
    </div>
    <div className="mb-2 flex justify-center"><span className="rounded-full bg-[#8b8e95] px-4 py-1.5 text-sm font-bold text-white">◷ &nbsp; 02:53</span><span className="ml-3 self-center text-[11px] font-bold text-[#737987]">HINTS {hints}</span></div>
    <div
      className="arrow-board-viewport relative mx-auto my-auto w-full max-w-[430px] max-h-[min(68svh,680px)] overflow-hidden rounded-[2px] bg-white"
      style={{aspectRatio:(maxC-minC+1)+"/"+(maxR-minR+1),touchAction:"none",overscrollBehavior:"contain"}}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onWheel={onWheel}
      aria-label="Puzzle board. Pinch to zoom and drag to move around."
    >
      {blockedId!==null && <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 screen-edge-alert" />}
      <svg className="board h-full w-full" viewBox={(minC*spacing-boardPadding)+" "+(minR*spacing-boardPadding)+" "+(viewSize+boardPadding*2)+" "+(viewHeight+boardPadding*2)} role="group" aria-label="Independent arrow puzzle paths">
        <defs><pattern id="dot-grid" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="6.5" cy="6.5" r="1" fill="#d5cfc9"/></pattern></defs>
        <rect width="100%" height="100%" fill="#fffaf5"/><rect width="100%" height="100%" fill="url(#dot-grid)"/>
        <g transform={"translate("+ (boardPadding-minC*spacing+scaleOffsetX+pan.x*viewSize/430) +" "+(boardPadding-minR*spacing+scaleOffsetY+pan.y*viewHeight/430)+") scale("+zoom+")"}>
          {arrows.map(a=><g key={a.id} className={hintId===a.id?"drop-shadow-[0_0_10px_rgba(59,130,246,.8)]":""}><ArrowShape arrow={a} blocked={blockedId===a.id} exiting={exitingId===a.id} onClick={()=>onArrow(a)}/></g>)}
        </g>
      </svg>
      {Math.abs(zoom-FIT_ZOOM)>0.02 && <button onClick={resetView} className="absolute right-2 top-2 rounded-full bg-[#596176]/90 px-3 py-1.5 text-xs font-bold text-white shadow" aria-label="Reset zoom"> {Math.round(zoom*100)}% · Fit all </button>}
    </div>
    <div className="mt-2 flex min-h-6 items-center justify-center text-center text-xs font-semibold text-[#707684]">{feedback || (zoom>FIT_ZOOM?"Drag to explore · Pinch out to fit all arrows":"All arrows fit · Pinch to zoom in")}</div>
    <div className="mx-auto mt-3 flex w-full max-w-[430px] items-center justify-end">
      <div className="flex items-center gap-3">
        <button onClick={onHint} className="grid h-14 w-14 place-items-center rounded-2xl bg-[#596176] text-white" aria-label="Use path hint"><span className="text-2xl">⌗</span><sup>{hints}</sup></button>
        <button onClick={onHint} className="grid h-14 w-14 place-items-center rounded-2xl bg-[#596176] text-white" aria-label="Use arrow hint"><Lightbulb size={25}/><sup>{hints}</sup></button>
      </div>
    </div>
    <div className="mx-auto mt-2 h-1 w-full max-w-[430px] overflow-hidden rounded-full bg-[#d0d2d8]"><div className="h-full rounded-full bg-[#596176] transition-all duration-300" style={{width:`${(allArrows.length-arrows.length)/allArrows.length*100}%`}}/></div>
  </section>;
}
function ModalShell({children,onClose,title}:{children:React.ReactNode;onClose:()=>void;title:string}) { const celebration=title==="Level completed!"; return <div className={`fixed inset-0 z-50 flex items-end justify-center p-3 backdrop-blur-[2px] sm:items-center ${celebration?"celebration-overlay":"bg-slate-950/40"}`} onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div role="dialog" aria-modal="true" aria-label={title} className={`animate-pop max-h-[85vh] w-full overflow-y-auto p-6 shadow-2xl ${celebration?"max-w-md rounded-[28px] bg-white":"max-w-md rounded-[28px] bg-white"}`}><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-black text-[#18345b]">{title}</h2><button onClick={onClose} aria-label="Close dialog" className="rounded-full bg-slate-100 p-2"><X size={18}/></button></div>{children}</div></div>; }
