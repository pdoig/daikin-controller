import { useState, useEffect, useRef, useCallback } from "react";

// ─── API via Netlify proxy (avoids CORS) ──────────────────────────────────────
async function sensiboCall(apiKey, path, method = "GET", body = null) {
  const res = await fetch("/.netlify/functions/sensibo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ apiKey, path, method, body }),
  });
  if (!res.ok) throw new Error(`Proxy error ${res.status}`);
  return res.json();
}

const API = {
  getDevices: (k) => sensiboCall(k, "/users/me/pods?fields=id,room,acState,measurements,temperatureUnit"),
  getMeasurements: (k, id) => sensiboCall(k, `/pods/${id}/measurements`),
  patchAC: (k, id, prop, value) => sensiboCall(k, `/pods/${id}/acStates/${prop}`, "PATCH", { newValue: value }),
  setTimer: (k, id, mins) => sensiboCall(k, `/pods/${id}/timer/`, "PUT", { minutesFromNow: mins, acState: { on: false } }),
  deleteTimer: (k, id) => sensiboCall(k, `/pods/${id}/timer/`, "DELETE"),
};

// ─── Constants ────────────────────────────────────────────────────────────────
const MODES = [
  { id: "heat", label: "Heat", icon: "🔥", color: "#E8714A" },
  { id: "cool", label: "Cool", icon: "❄️",  color: "#5BB8D4" },
  { id: "auto", label: "Auto", icon: "⚡",  color: "#7EC8A4" },
  { id: "fan",  label: "Fan",  icon: "💨",  color: "#A78BCA" },
  { id: "dry",  label: "Dry",  icon: "💧",  color: "#6BB8C4" },
];
const FAN_LEVELS = ["auto","quiet","low","medium","high","strong"];
const FAN_LABELS  = ["Auto","Quiet","Low","Med","High","Strong"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

// ─── Small components ─────────────────────────────────────────────────────────
const Toggle = ({ on, onClick, disabled, color = "#E8714A" }) => (
  <button onClick={onClick} disabled={disabled} style={{
    width:44, height:24, borderRadius:12, border:"none",
    cursor: disabled ? "not-allowed" : "pointer",
    background: on ? color : "rgba(255,255,255,0.1)",
    position:"relative", transition:"background 0.25s",
    opacity: disabled ? 0.5 : 1, flexShrink:0,
  }}>
    <div style={{ position:"absolute", top:2, left: on ? 22 : 2, width:20, height:20, borderRadius:"50%", background:"#fff", transition:"left 0.22s", boxShadow:"0 1px 4px rgba(0,0,0,0.3)" }}/>
  </button>
);

function ScheduleRow({ s, onToggle, onDelete }) {
  const mode = MODES.find(m => m.id === s.mode);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 14px", borderRadius:14, marginBottom:8,
      background: s.enabled ? "rgba(232,113,74,0.07)" : "rgba(255,255,255,0.02)",
      border:`1px solid ${s.enabled ? "rgba(232,113,74,0.2)" : "rgba(255,255,255,0.05)"}` }}>
      <div style={{ flex:1 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:3 }}>
          <span style={{ fontFamily:"monospace", fontSize:15, fontWeight:700, color: s.enabled ? "#F0C4A8" : "#555" }}>{s.time}</span>
          <span style={{ fontSize:10, padding:"2px 8px", borderRadius:20, fontWeight:700,
            background: s.action==="on" ? "rgba(126,200,164,0.15)" : "rgba(232,113,74,0.15)",
            color: s.action==="on" ? "#7EC8A4" : "#E8714A" }}>
            {s.action === "on" ? "ON" : "OFF"}
          </span>
          {s.action === "on" && mode && <span>{mode.icon}</span>}
        </div>
        <div style={{ fontSize:11, color:"rgba(255,255,255,0.25)" }}>
          {s.days.map(d => DAYS[d]).join(" · ")}
          {s.action === "on" && ` · ${s.temp}°C`}
        </div>
      </div>
      <Toggle on={s.enabled} onClick={() => onToggle(s.id)}/>
      <button onClick={() => onDelete(s.id)} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.2)", cursor:"pointer", fontSize:16, padding:"2px 4px" }}>✕</button>
    </div>
  );
}

function AddModal({ onAdd, onClose }) {
  const [time,setTime] = useState("07:00");
  const [action,setAction] = useState("on");
  const [days,setDays] = useState([1,2,3,4,5]);
  const [mode,setMode] = useState("heat");
  const [temp,setTemp] = useState(21);
  const toggleDay = d => setDays(p => p.includes(d) ? p.filter(x=>x!==d) : [...p,d].sort());
  const iS = { width:"100%", padding:"9px 12px", borderRadius:8, border:"1px solid rgba(255,255,255,0.1)", background:"rgba(255,255,255,0.05)", color:"#ddd", fontSize:13, outline:"none", boxSizing:"border-box", marginBottom:12, colorScheme:"dark" };
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:200, display:"flex", alignItems:"center", justifyContent:"center", backdropFilter:"blur(10px)" }}>
      <div style={{ background:"#181828", border:"1px solid rgba(232,113,74,0.3)", borderRadius:22, padding:26, width:340, maxWidth:"95vw", maxHeight:"90vh", overflowY:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <h3 style={{ margin:0, color:"#F0C4A8", fontSize:17, fontWeight:800 }}>New Schedule</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.4)", fontSize:20, cursor:"pointer" }}>✕</button>
        </div>
        <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>Time</div>
        <input type="time" value={time} onChange={e => setTime(e.target.value)} style={iS}/>
        <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>Action</div>
        <div style={{ display:"flex", gap:8, marginBottom:12 }}>
          {["on","off"].map(a => (
            <button key={a} onClick={() => setAction(a)} style={{ flex:1, padding:"9px 0", borderRadius:9, border:"none", cursor:"pointer", background: action===a ? "#E8714A" : "rgba(255,255,255,0.07)", color: action===a ? "#fff" : "rgba(255,255,255,0.4)", fontWeight:700, fontSize:13 }}>Turn {a.toUpperCase()}</button>
          ))}
        </div>
        <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>Repeat</div>
        <div style={{ display:"flex", gap:4, marginBottom:12 }}>
          {DAYS.map((d,i) => (
            <button key={i} onClick={() => toggleDay(i)} style={{ flex:1, padding:"7px 1px", borderRadius:7, border:"none", cursor:"pointer", fontSize:9, fontWeight:700, background: days.includes(i) ? "rgba(232,113,74,0.25)" : "rgba(255,255,255,0.05)", color: days.includes(i) ? "#E8714A" : "rgba(255,255,255,0.25)" }}>{d}</button>
          ))}
        </div>
        {action === "on" && <>
          <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>Mode</div>
          <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:12 }}>
            {MODES.map(m => (
              <button key={m.id} onClick={() => setMode(m.id)} style={{ padding:"6px 11px", borderRadius:8, border:"none", cursor:"pointer", fontSize:12, background: mode===m.id ? `${m.color}25` : "rgba(255,255,255,0.05)", color: mode===m.id ? m.color : "rgba(255,255,255,0.35)", fontWeight:700 }}>{m.icon} {m.label}</button>
            ))}
          </div>
          <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:6 }}>Temperature: {temp}°C</div>
          <input type="range" min={16} max={30} value={temp} onChange={e => setTemp(+e.target.value)} style={{ width:"100%", accentColor:"#E8714A", marginBottom:12 }}/>
        </>}
        <button onClick={() => { onAdd({time,action,days,mode,temp}); onClose(); }} style={{ width:"100%", padding:"13px 0", borderRadius:11, border:"none", cursor:"pointer", background:"linear-gradient(135deg,#E8714A,#F0943A)", color:"#fff", fontWeight:800, fontSize:14, marginTop:4 }}>
          Add Schedule
        </button>
      </div>
    </div>
  );
}

function TimerModal({ onSet, onClose, hasTimer, onCancel }) {
  const [mins,setMins] = useState(60);
  const presets = [30,60,90,120,180,240];
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:200, display:"flex", alignItems:"flex-end", justifyContent:"center", backdropFilter:"blur(10px)" }}>
      <div style={{ background:"#161620", borderRadius:"22px 22px 0 0", padding:"28px 24px 40px", width:"100%", maxWidth:480, border:"1px solid rgba(255,255,255,0.07)", borderBottom:"none" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
          <h3 style={{ margin:0, color:"#F0C4A8", fontSize:18, fontWeight:800 }}>⏱ Sleep Timer</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.4)", fontSize:20, cursor:"pointer" }}>✕</button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8, marginBottom:20 }}>
          {presets.map(p => (
            <button key={p} onClick={() => setMins(p)} style={{ padding:"12px 0", borderRadius:11, border:`1px solid ${mins===p?"rgba(232,113,74,0.4)":"transparent"}`, cursor:"pointer", background: mins===p ? "rgba(232,113,74,0.2)" : "rgba(255,255,255,0.04)", color: mins===p ? "#E8714A" : "rgba(255,255,255,0.4)", fontWeight:700, fontSize:13 }}>
              {p < 60 ? `${p}m` : `${p/60}h`}
            </button>
          ))}
        </div>
        <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", letterSpacing:1.5, textTransform:"uppercase", marginBottom:6 }}>Custom: {mins} min</div>
        <input type="range" min={15} max={480} step={15} value={mins} onChange={e => setMins(+e.target.value)} style={{ width:"100%", accentColor:"#E8714A", marginBottom:18 }}/>
        <button onClick={() => { onSet(mins); onClose(); }} style={{ width:"100%", padding:"13px 0", borderRadius:11, border:"none", cursor:"pointer", background:"linear-gradient(135deg,#E8714A,#F0943A)", color:"#fff", fontWeight:800, fontSize:14, marginBottom:10 }}>
          Turn Off in {mins < 60 ? `${mins} min` : `${(mins/60).toFixed(1).replace(".0","")}h`}
        </button>
        {hasTimer && (
          <button onClick={() => { onCancel(); onClose(); }} style={{ width:"100%", padding:"11px 0", borderRadius:11, border:"1px solid rgba(232,113,74,0.3)", cursor:"pointer", background:"transparent", color:"#E8714A", fontWeight:700, fontSize:13 }}>
            Cancel Active Timer
          </button>
        )}
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("connect");
  const [keyInput, setKeyInput] = useState(() => localStorage.getItem("sensibo_key") || "");
  const [apiKey, setApiKey] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);

  const [device, setDevice] = useState(null);
  const [acState, setAcState] = useState({ on:false, mode:"heat", targetTemperature:21, fanLevel:"auto", temperatureUnit:"C" });
  const [measurements, setMeasurements] = useState({ temperature:18.0, humidity:60, feelsLike:16.5 });
  const [pending, setPending] = useState(null);
  const [lastSync, setLastSync] = useState(null);
  const [timer, setTimer] = useState(null);
  const [timerSecs, setTimerSecs] = useState(null);
  const [showTimer, setShowTimer] = useState(false);

  const [tab, setTab] = useState("control");
  const [schedules, setSchedules] = useState([
    { id:1, time:"07:00", action:"on",  days:[1,2,3,4,5], mode:"heat", temp:21, enabled:true },
    { id:2, time:"22:30", action:"off", days:[0,1,2,3,4,5,6], mode:"heat", temp:21, enabled:true },
  ]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const alertSeq = useRef(0);
  const [dailyGoal, setDailyGoal] = useState(12);
  const [monthBudget, setMonthBudget] = useState(80);
  const [rate, setRate] = useState(0.30);

  const pushAlert = useCallback((msg) => {
    const id = ++alertSeq.current;
    setAlerts(p => [...p, { id, msg }]);
    setTimeout(() => setAlerts(p => p.filter(a => a.id !== id)), 10000);
  }, []);

  // Auto-connect if saved key exists
  useEffect(() => {
    const saved = localStorage.getItem("sensibo_key");
    if (saved) handleConnect(saved, true);
  }, []);

  const handleConnect = async (key, silent = false) => {
    const k = (key || keyInput).trim();
    if (!k) { setLoadError("Please enter your API key"); return; }
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const data = await API.getDevices(k);
      const devs = data.result;
      if (!devs || devs.length === 0) throw new Error("No Sensibo devices found on this account");
      const d = devs[0];
      setDevice(d);
      if (d.acState) setAcState(d.acState);
      if (d.measurements) setMeasurements(d.measurements);
      setApiKey(k);
      localStorage.setItem("sensibo_key", k);
      setLastSync(new Date());
      setScreen("main");
    } catch (e) {
      if (!silent) setLoadError(e.message || "Could not connect — check your key and try again");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleDisconnect = () => {
    localStorage.removeItem("sensibo_key");
    setApiKey(""); setDevice(null); setScreen("connect"); setKeyInput("");
  };

  // Poll every 90s
  useEffect(() => {
    if (screen !== "main" || !device) return;
    const iv = setInterval(async () => {
      try {
        const data = await API.getMeasurements(apiKey, device.id);
        if (data?.result) { setMeasurements(data.result); setLastSync(new Date()); }
      } catch {}
    }, 90000);
    return () => clearInterval(iv);
  }, [screen, device, apiKey]);

  // Timer countdown
  useEffect(() => {
    if (!timer) { setTimerSecs(null); return; }
    const iv = setInterval(() => {
      const rem = Math.max(0, Math.floor((timer - Date.now()) / 1000));
      setTimerSecs(rem);
      if (rem <= 0) { setTimer(null); setAcState(p => ({...p, on:false})); }
    }, 1000);
    return () => clearInterval(iv);
  }, [timer]);

  // Schedule checker — runs every minute
  useEffect(() => {
    if (screen !== "main") return;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
      const dow = now.getDay();
      schedules.forEach(s => {
        if (!s.enabled || s.time !== hhmm || !s.days.includes(dow)) return;
        if (s.action === "on") {
          sendCmd("on", true, () => setAcState(p => ({...p, on:true, mode:s.mode, targetTemperature:s.temp})));
        } else {
          sendCmd("on", false, () => setAcState(p => ({...p, on:false})));
        }
      });
    };
    const iv = setInterval(check, 60000);
    return () => clearInterval(iv);
  }, [screen, schedules, apiKey, device]);

  const sendCmd = async (prop, value, update) => {
    if (!device) return;
    setPending(prop);
    try { await API.patchAC(apiKey, device.id, prop, value); update(); }
    catch (e) { pushAlert(`Command failed: ${e.message}`); }
    finally { setPending(null); }
  };

  const handlePower = () => sendCmd("on", !acState.on, () => setAcState(p => ({...p, on:!p.on})));
  const handleMode  = m => acState.on && sendCmd("mode", m, () => setAcState(p => ({...p, mode:m})));
  const handleTemp  = t => acState.on && sendCmd("targetTemperature", t, () => setAcState(p => ({...p, targetTemperature:t})));
  const handleFan   = f => acState.on && sendCmd("fanLevel", f, () => setAcState(p => ({...p, fanLevel:f})));
  const handleSetTimer = async (mins) => {
    try { await API.setTimer(apiKey, device.id, mins); setTimer(Date.now() + mins*60000); } catch(e) { pushAlert(e.message); }
  };
  const handleCancelTimer = async () => {
    try { await API.deleteTimer(apiKey, device.id); setTimer(null); } catch {}
  };

  const activeMode = MODES.find(m => m.id === acState.mode);
  const fmtTimer = s => s > 3600 ? `${Math.floor(s/3600)}h ${Math.floor((s%3600)/60)}m` : s > 60 ? `${Math.floor(s/60)}m ${s%60}s` : `${s}s`;
  const secsSince = lastSync ? Math.floor((Date.now()-lastSync)/1000) : null;

  // ── CONNECT SCREEN ──────────────────────────────────────────────────────────
  if (screen === "connect") return (
    <div style={{ minHeight:"100vh", background:"#0E0E18", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"30px 20px", fontFamily:"'Segoe UI',system-ui,sans-serif" }}>
      <style>{`* { box-sizing:border-box; margin:0; padding:0; } @keyframes spin { to { transform:rotate(360deg); } }`}</style>
      <div style={{ width:"100%", maxWidth:400 }}>
        <div style={{ textAlign:"center", marginBottom:36 }}>
          <div style={{ fontSize:58, marginBottom:14 }}>🌡️</div>
          <h1 style={{ fontSize:30, fontWeight:800, color:"#fff", marginBottom:8, letterSpacing:-1 }}>Daikin Controller</h1>
          <p style={{ color:"rgba(255,255,255,0.4)", fontSize:15, lineHeight:1.6, margin:0 }}>Connect your Sensibo to control<br/>your Daikin FTXM50 heat pump</p>
        </div>

        <div style={{ background:"rgba(255,255,255,0.05)", borderRadius:20, padding:24, border:"1px solid rgba(255,255,255,0.1)", marginBottom:14 }}>
          <label style={{ display:"block", fontSize:11, color:"rgba(255,255,255,0.5)", letterSpacing:2, textTransform:"uppercase", fontWeight:700, marginBottom:10 }}>
            Sensibo API Key
          </label>
          <input
            autoFocus
            type="text"
            value={keyInput}
            onChange={e => { setKeyInput(e.target.value); setLoadError(""); }}
            onKeyDown={e => e.key === "Enter" && handleConnect()}
            placeholder="Paste your key here…"
            style={{ display:"block", width:"100%", padding:"14px 16px", borderRadius:12, fontSize:14, outline:"none", border: loadError ? "2px solid #E8714A" : "2px solid rgba(255,255,255,0.15)", background:"rgba(255,255,255,0.08)", color:"#fff", fontFamily:"monospace", letterSpacing:0.5 }}
          />
          {loadError && (
            <div style={{ marginTop:10, padding:"10px 12px", borderRadius:9, background:"rgba(232,113,74,0.15)", border:"1px solid rgba(232,113,74,0.3)", fontSize:13, color:"#F0C4A8", lineHeight:1.5 }}>
              ⚠️ {loadError}
            </div>
          )}
        </div>

        <button onClick={() => handleConnect()} disabled={loading} style={{ width:"100%", padding:"16px 0", borderRadius:14, border:"none", cursor: loading ? "wait" : "pointer", background: loading ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg,#E8714A,#F0943A)", color: loading ? "rgba(255,255,255,0.4)" : "#fff", fontWeight:800, fontSize:16, marginBottom:12, boxShadow: loading ? "none" : "0 8px 28px rgba(232,113,74,0.4)", display:"flex", alignItems:"center", justifyContent:"center", gap:10 }}>
          {loading ? <><div style={{ width:18,height:18,border:"2px solid rgba(255,255,255,0.2)",borderTopColor:"#fff",borderRadius:"50%",animation:"spin 0.8s linear infinite" }}/> Connecting…</> : "Connect to Sensibo"}
        </button>

        <div style={{ padding:"18px 20px", borderRadius:16, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)", fontSize:13, color:"rgba(255,255,255,0.4)", lineHeight:2 }}>
          <strong style={{ color:"rgba(255,255,255,0.65)", display:"block", marginBottom:4 }}>How to get your API key:</strong>
          1. Go to <strong style={{ color:"#E8714A" }}>home.sensibo.com</strong><br/>
          2. Click your name (top right)<br/>
          3. Click <strong style={{ color:"rgba(255,255,255,0.6)" }}>API Keys</strong><br/>
          4. Click <strong style={{ color:"rgba(255,255,255,0.6)" }}>Generate</strong> → Copy<br/>
          5. Paste above and click Connect
        </div>
      </div>
    </div>
  );

  // ── MAIN APP ────────────────────────────────────────────────────────────────
  return (
    <div style={{ minHeight:"100vh", background:"#0E0E18", fontFamily:"'Segoe UI',system-ui,sans-serif", display:"flex", justifyContent:"center", paddingBottom:40 }}>
      <style>{`
        * { box-sizing:border-box; margin:0; padding:0; }
        @keyframes spin { to { transform:rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        .fade { animation:fadeUp 0.25s ease; }
        .pulse { animation:pulse 2s ease infinite; }
        input[type=range] { -webkit-appearance:none; height:3px; border-radius:2px; background:rgba(255,255,255,0.1); cursor:pointer; width:100%; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; width:20px; height:20px; border-radius:50%; background:#E8714A; cursor:pointer; box-shadow:0 2px 8px rgba(232,113,74,0.4); }
        ::-webkit-scrollbar { width:3px; } ::-webkit-scrollbar-thumb { background:#2a2a40; border-radius:2px; }
      `}</style>

      <div style={{ width:"100%", maxWidth:430 }}>

        {/* Header */}
        <div style={{ padding:"22px 20px 0", marginBottom:18, display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
          <div>
            <div style={{ fontSize:10, color:"#E8714A", letterSpacing:3, textTransform:"uppercase", fontWeight:700, marginBottom:4 }}>
              {device?.room?.name ?? "Sensibo"} · Live
            </div>
            <h1 style={{ fontSize:24, fontWeight:800, color:"#fff", letterSpacing:-0.5 }}>Daikin FTXM50</h1>
          </div>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:5 }}>
            <div style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 11px", borderRadius:20, background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ width:7, height:7, borderRadius:"50%", background: acState.on ? "#7EC8A4" : "#555", boxShadow: acState.on ? "0 0 6px #7EC8A4" : "none", transition:"all 0.3s" }}/>
              <span style={{ fontSize:10, color:"rgba(255,255,255,0.35)", letterSpacing:1, textTransform:"uppercase" }}>{acState.on ? "On" : "Off"}</span>
            </div>
            {secsSince != null && <div style={{ fontSize:9, color:"rgba(255,255,255,0.2)" }}>synced {secsSince}s ago</div>}
            <button onClick={handleDisconnect} style={{ fontSize:9, color:"rgba(255,255,255,0.25)", background:"none", border:"1px solid rgba(255,255,255,0.1)", borderRadius:8, cursor:"pointer", padding:"3px 8px", letterSpacing:1, textTransform:"uppercase" }}>
              Change Key
            </button>
          </div>
        </div>

        {/* Alerts */}
        {alerts.length > 0 && (
          <div style={{ padding:"0 20px", marginBottom:12 }}>
            {alerts.map(a => (
              <div key={a.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:12, marginBottom:6, background:"rgba(232,113,74,0.1)", border:"1px solid rgba(232,113,74,0.25)" }}>
                <span>⚠️</span>
                <span style={{ flex:1, fontSize:12, color:"#F0C4A8", lineHeight:1.4 }}>{a.msg}</span>
                <button onClick={() => setAlerts(p => p.filter(x => x.id !== a.id))} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.3)", cursor:"pointer", fontSize:14 }}>✕</button>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={{ padding:"0 20px", marginBottom:18 }}>
          <div style={{ display:"flex", gap:3, background:"rgba(255,255,255,0.04)", borderRadius:14, padding:4 }}>
            {[["control","Control"],["schedule","Schedule"],["climate","Climate"],["goals","Goals"]].map(([id,lbl]) => (
              <button key={id} onClick={() => setTab(id)} style={{ flex:1, padding:"10px 0", borderRadius:10, border:"none", cursor:"pointer", background: tab===id ? "rgba(232,113,74,0.18)" : "transparent", color: tab===id ? "#E8714A" : "rgba(255,255,255,0.3)", fontWeight: tab===id ? 800 : 500, fontSize:12, transition:"all 0.2s" }}>
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div style={{ padding:"0 20px" }}>

          {/* ── CONTROL ── */}
          {tab === "control" && (
            <div className="fade" style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div style={{ borderRadius:24, padding:"26px 22px",
                background: acState.on ? `radial-gradient(ellipse at 30% 20%,${activeMode?.color}18 0%,transparent 65%),linear-gradient(145deg,#1a1a28,#141420)` : "linear-gradient(145deg,#141420,#111118)",
                border:`1px solid ${acState.on ? activeMode?.color+"30" : "rgba(255,255,255,0.07)"}`,
                boxShadow: acState.on ? `0 0 60px ${activeMode?.color}14,0 20px 40px rgba(0,0,0,0.4)` : "0 20px 40px rgba(0,0,0,0.3)",
                transition:"all 0.5s" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:22 }}>
                  <div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.25)", letterSpacing:1.5, textTransform:"uppercase", marginBottom:3 }}>Room Temp</div>
                    <div style={{ fontFamily:"monospace", fontSize:26, color:"#ccc", fontWeight:300 }}>{measurements.temperature}°C</div>
                  </div>
                  <button onClick={handlePower} disabled={!!pending} style={{ width:76, height:76, borderRadius:"50%", border:"none", cursor: pending ? "wait" : "pointer", background: acState.on ? `radial-gradient(circle at 35% 30%,${activeMode?.color}ee,${activeMode?.color}88)` : "rgba(255,255,255,0.07)", color: acState.on ? "#fff" : "rgba(255,255,255,0.3)", fontSize:26, display:"flex", alignItems:"center", justifyContent:"center", boxShadow: acState.on ? `0 0 28px ${activeMode?.color}55` : "none", transition:"all 0.35s" }}>
                    {pending === "on" ? <div style={{ width:22,height:22,border:"2.5px solid rgba(255,255,255,0.2)",borderTopColor:"#fff",borderRadius:"50%",animation:"spin 0.8s linear infinite" }}/> : "⏻"}
                  </button>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.25)", letterSpacing:1.5, textTransform:"uppercase", marginBottom:3 }}>Humidity</div>
                    <div style={{ fontFamily:"monospace", fontSize:26, color:"rgba(255,255,255,0.5)", fontWeight:300 }}>{measurements.humidity}%</div>
                  </div>
                </div>

                <div style={{ textAlign:"center", marginBottom:18 }}>
                  <div style={{ fontFamily:"monospace", fontSize:64, fontWeight:800, lineHeight:1, color: acState.on ? activeMode?.color : "rgba(255,255,255,0.12)", transition:"color 0.4s", letterSpacing:-2 }}>
                    {acState.targetTemperature}<span style={{ fontSize:28, fontWeight:300 }}>°</span>
                  </div>
                  <div style={{ fontSize:10, color:"rgba(255,255,255,0.2)", letterSpacing:2, marginTop:4, textTransform:"uppercase" }}>
                    {acState.on ? `${activeMode?.label} Mode` : "Standby"}
                  </div>
                </div>

                <input type="range" min={16} max={30} value={acState.targetTemperature} onChange={e => handleTemp(+e.target.value)} disabled={!acState.on || !!pending} style={{ marginBottom:22, accentColor: activeMode?.color ?? "#555", opacity: acState.on ? 1 : 0.2 }}/>

                <div style={{ display:"flex", gap:6 }}>
                  {MODES.map(m => (
                    <button key={m.id} onClick={() => handleMode(m.id)} disabled={!acState.on || !!pending} style={{ flex:1, padding:"11px 2px", borderRadius:12, border:`1px solid ${acState.mode===m.id && acState.on ? m.color+"44" : "transparent"}`, background: acState.mode===m.id && acState.on ? `${m.color}18` : "rgba(255,255,255,0.03)", cursor: acState.on ? "pointer" : "default", opacity: acState.on ? 1 : 0.25, transition:"all 0.2s", display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
                      <span style={{ fontSize:18 }}>{m.icon}</span>
                      <span style={{ fontSize:9, color: acState.mode===m.id && acState.on ? m.color : "rgba(255,255,255,0.25)", fontWeight:800 }}>{m.label.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Fan */}
              <div style={{ background:"rgba(255,255,255,0.03)", borderRadius:18, padding:"16px 18px", border:"1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize:10, color:"rgba(255,255,255,0.25)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:11 }}>Fan Speed</div>
                <div style={{ display:"flex", gap:5 }}>
                  {FAN_LABELS.map((l,i) => (
                    <button key={i} onClick={() => handleFan(FAN_LEVELS[i])} disabled={!acState.on || !!pending} style={{ flex:1, padding:"9px 2px", borderRadius:9, border:"none", cursor: acState.on ? "pointer" : "default", background: acState.fanLevel===FAN_LEVELS[i] && acState.on ? "rgba(167,139,202,0.2)" : "rgba(255,255,255,0.03)", color: acState.fanLevel===FAN_LEVELS[i] && acState.on ? "#A78BCA" : "rgba(255,255,255,0.2)", fontSize:10, fontWeight: acState.fanLevel===FAN_LEVELS[i] ? 800 : 500, opacity: acState.on ? 1 : 0.3 }}>{l}</button>
                  ))}
                </div>
              </div>

              {/* Timer */}
              <button onClick={() => setShowTimer(true)} style={{ width:"100%", padding:"14px 18px", borderRadius:16, border:"1px solid rgba(255,255,255,0.07)", background:"rgba(255,255,255,0.03)", cursor:"pointer", display:"flex", alignItems:"center", gap:12, textAlign:"left" }}>
                <span style={{ fontSize:20 }}>⏱</span>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)" }}>Sleep Timer</div>
                  {timer
                    ? <div className="pulse" style={{ fontSize:11, color:"#E8714A", marginTop:2 }}>Turning off in {fmtTimer(timerSecs ?? 0)}</div>
                    : <div style={{ fontSize:11, color:"rgba(255,255,255,0.25)", marginTop:2 }}>Auto turn-off after a set time</div>}
                </div>
                <span style={{ fontSize:18, color:"rgba(255,255,255,0.2)" }}>›</span>
              </button>

              {/* Stats */}
              <div style={{ display:"flex", gap:10 }}>
                {[
                  { icon:"🌡️", label:"Feels Like", value:`${measurements.feelsLike}°C`, color:"#F0C4A8" },
                  { icon:"💧", label:"Humidity",   value:`${measurements.humidity}%`,   color:"#5BB8D4" },
                  { icon:"⚡", label:"Mode",       value: activeMode?.label ?? "—",     color: activeMode?.color ?? "#555" },
                ].map(s => (
                  <div key={s.label} style={{ flex:1, background:"rgba(255,255,255,0.03)", borderRadius:14, padding:"14px 10px", border:"1px solid rgba(255,255,255,0.06)", textAlign:"center" }}>
                    <div style={{ fontSize:18, marginBottom:4 }}>{s.icon}</div>
                    <div style={{ fontFamily:"monospace", fontSize:15, fontWeight:700, color:s.color }}>{s.value}</div>
                    <div style={{ fontSize:9, color:"rgba(255,255,255,0.2)", marginTop:3, textTransform:"uppercase", letterSpacing:1 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {showTimer && <TimerModal onSet={handleSetTimer} onClose={() => setShowTimer(false)} hasTimer={!!timer} onCancel={handleCancelTimer}/>}
            </div>
          )}

          {/* ── SCHEDULE ── */}
          {tab === "schedule" && (
            <div className="fade">
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
                <div style={{ fontSize:12, color:"rgba(255,255,255,0.3)" }}>{schedules.filter(s=>s.enabled).length} active</div>
                <button onClick={() => setShowAddModal(true)} style={{ padding:"9px 18px", borderRadius:11, border:"none", cursor:"pointer", background:"linear-gradient(135deg,#E8714A,#F0943A)", color:"#fff", fontWeight:800, fontSize:12 }}>+ Add</button>
              </div>
              {schedules.length === 0
                ? <div style={{ textAlign:"center", padding:"50px 0", color:"rgba(255,255,255,0.2)" }}><div style={{ fontSize:32, marginBottom:10 }}>📅</div>No schedules yet</div>
                : schedules.map(s => <ScheduleRow key={s.id} s={s}
                    onToggle={id => setSchedules(p => p.map(sc => sc.id===id ? {...sc,enabled:!sc.enabled} : sc))}
                    onDelete={id => setSchedules(p => p.filter(sc => sc.id!==id))}/>)
              }
              {showAddModal && <AddModal onAdd={s => setSchedules(p => [...p,{id:Date.now(),...s,enabled:true}])} onClose={() => setShowAddModal(false)}/>}
            </div>
          )}

          {/* ── CLIMATE ── */}
          {tab === "climate" && (
            <div className="fade" style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {[
                { label:"Room Temperature", value:measurements.temperature, unit:"°C", min:10, max:35, color:"#E8714A", icon:"🌡️" },
                { label:"Humidity",         value:measurements.humidity,    unit:"%",  min:20, max:90, color:"#5BB8D4", icon:"💧" },
                { label:"Feels Like",       value:measurements.feelsLike,   unit:"°C", min:10, max:35, color:"#A78BCA", icon:"🌤️" },
              ].map(s => {
                const pct = Math.min(Math.max((s.value-s.min)/(s.max-s.min),0),1)*100;
                return (
                  <div key={s.label} style={{ background:"rgba(255,255,255,0.03)", borderRadius:18, padding:"20px 18px", border:"1px solid rgba(255,255,255,0.06)" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
                      <div>
                        <div style={{ fontSize:10, color:"rgba(255,255,255,0.25)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:5 }}>{s.icon} {s.label}</div>
                        <div style={{ fontFamily:"monospace", fontSize:36, fontWeight:800, color:s.color }}>{s.value}<span style={{ fontSize:18, fontWeight:300 }}>{s.unit}</span></div>
                      </div>
                      <div style={{ width:56, height:56, borderRadius:"50%", background:`${s.color}18`, border:`2px solid ${s.color}44`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>{s.icon}</div>
                    </div>
                    <div style={{ height:5, borderRadius:3, background:"rgba(255,255,255,0.07)", overflow:"hidden" }}>
                      <div style={{ height:"100%", width:`${pct}%`, background:s.color, borderRadius:3, transition:"width 0.6s ease" }}/>
                    </div>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:9, color:"rgba(255,255,255,0.15)", marginTop:5 }}>
                      <span>{s.min}{s.unit}</span><span>{s.max}{s.unit}</span>
                    </div>
                  </div>
                );
              })}
              <div style={{ padding:"12px 16px", borderRadius:14, background:"rgba(91,184,212,0.06)", border:"1px solid rgba(91,184,212,0.15)", fontSize:12, color:"rgba(255,255,255,0.35)", lineHeight:1.7 }}>
                📡 Live readings from your Sensibo sensor, updated every 90 seconds.
                {secsSince != null && ` Last update: ${secsSince}s ago.`}
              </div>
            </div>
          )}

          {/* ── GOALS ── */}
          {tab === "goals" && (
            <div className="fade" style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {[
                { label:"Daily Energy Goal", value:dailyGoal, set:setDailyGoal, unit:"kWh", min:4, max:30, step:1, color:"#7EC8A4", fmt:v=>`${v}`, note:null },
                { label:"Monthly Budget", value:monthBudget, set:setMonthBudget, unit:"$", min:20, max:300, step:5, color:"#5BB8D4", fmt:v=>`$${v}`, note:null },
                { label:"NZ Electricity Rate", value:rate, set:setRate, unit:"/kWh", min:0.15, max:0.55, step:0.005, color:"#A78BCA", fmt:v=>`$${v.toFixed(3)}`, note:"Average NZ rate is ~$0.28–$0.34/kWh. Check your power bill for your exact rate." },
              ].map(g => (
                <div key={g.label} style={{ background:"rgba(255,255,255,0.03)", borderRadius:20, padding:"20px 18px", border:"1px solid rgba(255,255,255,0.06)" }}>
                  <div style={{ fontSize:10, color:"rgba(255,255,255,0.25)", letterSpacing:1.5, textTransform:"uppercase", fontWeight:700, marginBottom:10 }}>{g.label}</div>
                  <div style={{ fontFamily:"monospace", fontSize:34, fontWeight:800, color:g.color, marginBottom:14 }}>{g.fmt(g.value)}<span style={{ fontSize:15, color:"rgba(255,255,255,0.3)" }}> {g.unit}</span></div>
                  <input type="range" min={g.min} max={g.max} step={g.step} value={g.value} onChange={e => g.set(+e.target.value)} style={{ accentColor:g.color }}/>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:9, color:"rgba(255,255,255,0.15)", marginTop:5 }}>
                    <span>{g.min}{g.unit}</span><span>{g.max}{g.unit}</span>
                  </div>
                  {g.note && <div style={{ fontSize:11, color:"rgba(255,255,255,0.25)", marginTop:12, lineHeight:1.7 }}>{g.note}</div>}
                </div>
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
