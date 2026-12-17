import React, { useCallback, useEffect, useState } from 'react';
import World from './World.jsx';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const WS = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws';
const money = n => '₹' + Number(n||0).toLocaleString('en-IN');
const items = [
  {key:'apartment',name:'Starter Apartment',price:600000,icon:'🏠',desc:'Your first home in the city'},
  {key:'plot',name:'Residential Plot',price:300000,icon:'🌳',desc:'Land to build your future'},
  {key:'car',name:'City Car',price:250000,icon:'🚗',desc:'Move around the city'},
  {key:'shop',name:'Grocery Shop',price:200000,icon:'🏪',desc:'Start a small business'}
];

export default function App(){
  const [token,setToken]=useState(localStorage.getItem('ils_token')||'');
  const [player,setPlayer]=useState(null);
  const [players,setPlayers]=useState([]);
  const [form,setForm]=useState({username:'',email:'',password:''});
  const [mode,setMode]=useState('register');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [tab,setTab]=useState('market');

  const request=useCallback(async(path,opts={})=>{
    const res=await fetch(API+path,{...opts,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(opts.headers||{})}});
    const data=await res.json().catch(()=>({}));
    if(!res.ok) throw new Error(data.detail||'Request failed');
    return data;
  },[token]);

  const loadMe=useCallback(async(t)=>{
    const res=await fetch(`${API}/me?token=${encodeURIComponent(t)}`);
    if(!res.ok) throw new Error('Session expired');
    setPlayer(await res.json());
  },[]);

  useEffect(()=>{if(token)loadMe(token).catch(()=>{localStorage.removeItem('ils_token');setToken('');});},[token,loadMe]);

  useEffect(()=>{
    if(!token)return;
    const socket=new WebSocket(`${WS}?token=${encodeURIComponent(token)}`);
    socket.onmessage=e=>{try{const d=JSON.parse(e.data);if(d.type==='players')setPlayers(d.players||[]);}catch{}};
    window.__ilsSocket=socket;
    return ()=>{socket.close();window.__ilsSocket=null;};
  },[token]);

  const auth=async e=>{
    e.preventDefault();setError('');setBusy(true);
    try{
      const path=mode==='register'?'/auth/register':'/auth/login';
      const body=mode==='register'?form:{email:form.email,password:form.password};
      const data=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const result=await data.json();
      if(!data.ok)throw new Error(result.detail||'Could not sign in');
      localStorage.setItem('ils_token',result.token);setToken(result.token);setPlayer(result.player);
    }catch(err){setError(err.message);}finally{setBusy(false);}
  };
  const move=(x,z)=>{const s=window.__ilsSocket;if(s?.readyState===WebSocket.OPEN)s.send(JSON.stringify({type:'move',x,z}));};
  const buy=async key=>{
    try{const p=await request('/economy/purchase?token='+encodeURIComponent(token),{method:'POST',body:JSON.stringify({item_key:key})});setPlayer(p);setNotice('Purchase successful!');}
    catch(e){setNotice(e.message);}
  };
  const logout=()=>{localStorage.removeItem('ils_token');setToken('');setPlayer(null);setPlayers([]);};
  if(!token||!player)return <main className="auth-screen"><div className="auth-card"><div className="brand-mark">🏙️</div><p className="eyebrow">A SHARED VIRTUAL WORLD</p><h1>India Life<br/><span>Simulator</span></h1><p className="muted">Build your life. Own your city. Meet other players.</p><form onSubmit={auth}>{mode==='register'&&<input placeholder="Player username" minLength="3" required value={form.username} onChange={e=>setForm({...form,username:e.target.value})}/>}<input type="email" placeholder="Email address" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/><input type="password" placeholder="Password (8+ characters)" minLength="8" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>{error&&<p className="error">{error}</p>}<button className="primary" disabled={busy}>{busy?'Please wait…':mode==='register'?'Create player account':'Enter the city'}</button></form><button className="link" onClick={()=>setMode(mode==='register'?'login':'register')}>{mode==='register'?'Already registered? Sign in':'New player? Create account'}</button><div className="starter">🎁 Every new player starts with <b>₹10,00,000</b></div></div></main>;

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><span>🏙️</span><div><b>INDIA LIFE</b><small>SIMULATOR · SHARED CITY</small></div></div><div className="top-actions"><span className="online">● {players.length} online</span><button className="ghost" onClick={logout}>Exit</button></div></header>
    <section className="hud"><div><small>YOUR WALLET</small><strong>{money(player.cash)}</strong></div><div><small>PLAYER</small><b>{player.username}</b></div><div><small>YOUR ASSETS</small><b>{player.assets?.length||0}</b></div></section>
    <section className="game-layout"><div className="scene-wrap"><World onMove={move} players={players} myId={player.id}/><div className="scene-label"><span className="live-dot"/> MUMBAI DISTRICT · LIVE WORLD</div><div className="controls">WASD / ↑ ↓ ← → <span>Move around</span></div></div>
      <aside className="side-panel"><div className="tabs"><button className={tab==='market'?'selected':''} onClick={()=>setTab('market')}>Marketplace</button><button className={tab==='assets'?'selected':''} onClick={()=>setTab('assets')}>My assets</button></div>
      {tab==='market'?<><h2>City marketplace</h2><p className="muted">Use your virtual cash to grow your life.</p>{items.map(it=>{const owned=player.assets?.some(a=>a.key===it.key);return <article className="item" key={it.key}><div className="item-icon">{it.icon}</div><div className="item-info"><b>{it.name}</b><small>{it.desc}</small><strong>{money(it.price)}</strong></div><button disabled={owned||player.cash<it.price} onClick={()=>buy(it.key)}>{owned?'Owned': 'Buy'}</button></article>})}</>:<><h2>Your assets</h2>{player.assets?.length?player.assets.map((a,i)=><article className="item" key={i}><div className="item-icon">✨</div><div className="item-info"><b>{a.name}</b><small>Purchase value {money(a.price)}</small></div></article>):<p className="muted">No assets yet. Visit the marketplace to buy your first item.</p>}</>}
      {notice&&<div className="notice">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
      <div className="players-box"><b>Players in your city</b>{players.length?players.map(p=><div className="player-row" key={p.id}><span className="avatar-dot">{p.username.slice(0,1).toUpperCase()}</span>{p.username}{p.id===player.id&&<small>YOU</small>}</div>):<p className="muted">Connecting to the city…</p>}</div>
      <div className="tip-box">💡 <span>Tip: Other connected players appear as blue characters in the 3D city.</span></div>
      </aside></section>
    <footer>INDIA LIFE SIMULATOR <span>Virtual currency only · No real-money transactions</span></footer>
  </main>;
}
