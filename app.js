const ANILIST="https://graphql.anilist.co",ZOKO="https://zokoanime.video",ACCENT="c4f36b";
const $=id=>document.getElementById(id);
const state={trending:[],popular:[],current:null,list:readStore("yoru-watchlist",[]),history:readStore("yoru-history",[]),searchTimer:null,lastTap:0,tapTimer:null,player:null,playerReady:false,duration:0,currentTime:0,seeking:false,isPaused:false,isMuted:false};
function readStore(key,fallback){try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback))}catch{return fallback}}
function persist(){localStorage.setItem("yoru-watchlist",JSON.stringify(state.list));localStorage.setItem("yoru-history",JSON.stringify(state.history));}
function clean(s=""){return String(s).replace(/<br\s*\/?>/gi," ").replace(/<[^>]*>/g,"").replace(/&amp;/g,"&").replace(/&#039;/g,"'").trim()}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function gql(query,variables={}){return fetch(ANILIST,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query,variables})}).then(r=>{if(!r.ok)throw Error("AniList request failed");return r.json()}).then(j=>{if(j.errors)throw Error(j.errors[0]?.message||"AniList error");return j.data})}
const FIELDS=`id idMal title{romaji english native} coverImage{extraLarge large} bannerImage averageScore episodes format seasonYear genres description`;
function titleOf(a){return clean(a?.title?.english||a?.title?.romaji||"Untitled")}
function findAnime(id){return [...state.trending,...state.popular,...state.list,...state.history.map(h=>h.anime)].find(a=>Number(a?.id)===Number(id))||state.current}
function cardHTML(a,progress){const saved=state.list.some(x=>x.id===a.id),img=a.coverImage?.extraLarge||a.coverImage?.large||"",p=progress?`<span class="card-progress"><i style="width:${Math.max(2,Math.min(100,progress.percent||0))}%"></i></span>`:"";return `<article class="anime-card" data-anime="${a.id}"><div class="poster"><img loading="lazy" src="${esc(img)}" alt="${esc(titleOf(a))}"><span class="poster-rating">★ ${a.averageScore?(a.averageScore/10).toFixed(1):"NEW"}</span><button class="add-list ${saved?"saved":""}" data-save="${a.id}" aria-label="${saved?"Remove from":"Add to"} My List">${saved?"✓":"＋"}</button>${p}<span class="poster-bottom">${esc(a.format||"ANIME")}${a.seasonYear?" · "+a.seasonYear:""}</span></div><h3>${esc(titleOf(a))}</h3><p>${esc((a.genres||[]).slice(0,2).join(" · ")||"Anime")}</p></article>`}
function bindCards(root,items){root.querySelectorAll("[data-anime]").forEach(el=>el.addEventListener("click",e=>{if(e.target.closest("[data-save]"))return;showDetails(items.find(a=>String(a.id)===el.dataset.anime))}));root.querySelectorAll("[data-save]").forEach(b=>b.addEventListener("click",e=>{e.stopPropagation();toggleList(Number(b.dataset.save))}))}
function renderShelf(items,id,historyMap=false){const el=$(id);if(!el)return;if(!items.length){el.innerHTML='<div class="empty-state">Nothing to show yet.</div>';return}el.innerHTML=items.map(a=>cardHTML(a,historyMap?state.history.find(h=>h.anime.id===a.id):null)).join("");bindCards(el,items)}
function renderAll(){renderShelf(state.trending,"trendingGrid");renderShelf(state.popular,"popularGrid");renderShelf(state.trending,"discoverTrending");renderShelf(state.popular,"discoverPopular");renderShelf(state.list,"watchlistGrid");renderShelf(state.list.slice(0,12),"homeListGrid");renderHistory();renderContinue();}
function toggleList(id){const a=findAnime(id);if(!a)return;if(state.list.some(x=>x.id===id)){state.list=state.list.filter(x=>x.id!==id);toast("Removed from My List")}else{state.list.unshift(a);toast("Saved to My List")}persist();renderAll();if(state.current?.id===id)renderDetailActions()}
function renderContinue(){const shelf=$("continueShelf"),items=state.history.filter(h=>!h.completed).slice(0,12);shelf.hidden=!items.length;if(items.length){const el=$("continueGrid");el.innerHTML=items.map(h=>`<article class="continue-card" data-resume="${h.anime.id}"><img src="${esc(h.anime.coverImage?.large||h.anime.coverImage?.extraLarge||"")}" alt=""><div class="continue-info"><b>${esc(titleOf(h.anime))}</b><span>Episode ${h.episode}${h.anime.episodes?" / "+h.anime.episodes:""} · ${Math.round(h.percent||0)}% watched</span><i><em style="width:${Math.max(2,Math.min(100,h.percent||0))}%"></em></i><button>Continue ▶</button></div></article>`).join("");el.querySelectorAll("[data-resume]").forEach(c=>c.onclick=()=>resumeAnime(Number(c.dataset.resume)))} }
function renderHistory(){const el=$("historyGrid");if(!state.history.length){el.innerHTML='<div class="empty-state">Your watch history will appear here after you start watching.</div>';$ ("clearHistory").hidden=true;return}$("clearHistory").hidden=false;el.innerHTML=state.history.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)).map(h=>`<article class="history-item"><img src="${esc(h.anime.coverImage?.large||h.anime.coverImage?.extraLarge||"")}" alt=""><div class="history-info"><h3>${esc(titleOf(h.anime))}</h3><p>Latest episode: <b>${h.episode}${h.anime.episodes?" of "+h.anime.episodes:""}</b> ${h.completed?"· Completed":"· In progress"}</p><div class="history-progress"><i style="width:${Math.max(0,Math.min(100,h.percent||0))}%"></i></div><small>${h.percent?Math.round(h.percent)+"% through episode":"Started watching"} · ${new Date(h.updatedAt||Date.now()).toLocaleDateString()}</small></div><div class="history-actions"><button class="primary-btn" data-resume="${h.anime.id}">Continue</button><button class="remove-history" data-remove="${h.anime.id}">×</button></div></article>`).join("");el.querySelectorAll("[data-resume]").forEach(b=>b.onclick=()=>resumeAnime(Number(b.dataset.resume)));el.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{state.history=state.history.filter(h=>h.anime.id!==Number(b.dataset.remove));persist();renderHistory();renderContinue()})}
function saveProgress(a,episode,percent,seconds,duration,completed=false){let h=state.history.find(x=>x.anime.id===a.id);if(!h){h={anime:a,episode,percent:0,seconds:0,duration:0,completed:false};state.history.unshift(h)}const latestEpisode=Math.max(Number(h.episode)||1,Number(episode)||1);if(episode>=h.episode){h.percent=Number.isFinite(percent)?Math.max(0,Math.min(100,percent)):h.percent;h.seconds=Number(seconds)||h.seconds||0;h.duration=Number(duration)||h.duration||0;h.completed=completed}h.episode=latestEpisode;h.updatedAt=Date.now();state.history=state.history.filter(x=>x.anime.id!==a.id);state.history.unshift(h);persist();renderContinue();renderHistory()}
function showDetails(a,navigate=true){if(!a)return;state.current=a;const saved=state.list.some(x=>x.id===a.id),hist=state.history.find(x=>x.anime.id===a.id),bg=a.bannerImage||a.coverImage?.extraLarge||"";$("detailContent").innerHTML=`<div class="detail-hero" style="background-image:url('${esc(bg)}')"><div class="detail-copy"><div class="pills"><span>${esc(a.format||"ANIME")}</span><span>${a.seasonYear||"—"}</span><span>★ ${a.averageScore?(a.averageScore/10).toFixed(1):"NEW"}</span></div><h1>${esc(titleOf(a))}</h1><div class="pills">${(a.genres||[]).slice(0,4).map(g=>`<span>${esc(g)}</span>`).join("")}</div><p>${esc(clean(a.description||"No synopsis available.")).slice(0,900)}</p><div class="detail-actions"><button class="primary-btn" id="detailWatch">▶ ${hist?"Continue watching":"Watch now"}</button><button class="secondary-btn" id="detailSave">${saved?"✓ Saved":"＋ My List"}</button></div></div></div><div class="detail-body"><h2>About this anime</h2><p>${a.episodes||"?"} episodes · ${esc(a.format||"Series")} · ${a.seasonYear||"Release year unknown"}</p>${hist?`<p class="resume-note">Your latest episode: <b>${hist.episode}</b> · ${Math.round(hist.percent||0)}% watched</p>`:""}<h2>Synopsis</h2><p>${clean(a.description||"No synopsis available.")}</p></div>`;showPage("detail",false);if(navigate)history.pushState(null,"",`#title/${a.id}`);$("detailWatch").onclick=()=>hist?resumeAnime(a.id):openPlayer(a,1);$("detailSave").onclick=()=>toggleList(a.id)}
function renderDetailActions(){const b=$("detailSave");if(b&&state.current)b.textContent=state.list.some(x=>x.id===state.current.id)?"✓ Saved":"＋ My List"}
function resumeAnime(id){const h=state.history.find(x=>x.anime.id===id);if(h)openPlayer(h.anime,h.episode)}
function openPlayer(a,episode=1,navigate=true){state.current=a;showPage("watch",false);if(navigate)history.pushState(null,"",`#watch/${a.id}/${episode}`);$("playerTitle").textContent=titleOf(a);const count=Math.max(1,Math.min(Number(a.episodes)||24,500));$("episodeSelect").innerHTML=Array.from({length:count},(_,i)=>`<option value="${i+1}">Episode ${i+1}</option>`).join("");$("episodeCount").textContent=`${count} episodes`;$("episodeList").innerHTML=Array.from({length:count},(_,i)=>{const n=i+1,h=state.history.find(x=>x.anime.id===a.id);return `<button class="episode-card ${n===episode?"selected":""}" data-episode="${n}"><span class="episode-number">${String(n).padStart(2,"0")}</span><span class="episode-card-copy"><b>Episode ${n}</b><small>${h&&h.episode===n?`${Math.round(h.percent||0)}% watched`:"Watch episode"}</small></span><span class="episode-play">▶</span></button>`}).join("");$("episodeList").querySelectorAll("[data-episode]").forEach(b=>b.onclick=()=>{const n=Number(b.dataset.episode);$("episodeSelect").value=String(n);loadEpisode();$("episodeList").querySelectorAll(".episode-card").forEach(x=>x.classList.toggle("selected",x===b));window.scrollTo({top:0,behavior:"smooth"})});$("episodeSelect").value=String(Math.min(count,Math.max(1,episode)));loadEpisode()}
let playerAttempt=0,playerSource="mal",playerLoadTimer=null,playerProgressSeen=false,playerTriedSources=[];
function sourceOrder(a){return a?.idMal?["mal","anilist"]:["anilist"]}
function buildPlayerUrl(a,ep,track,source=playerSource,autoplay=false,time=0,muted=state.isMuted,forcePause=false){
 const id=source==="mal"?Number(a.idMal):Number(a.id);
 const params=new URLSearchParams({color:ACCENT,autonext:$("autoNextToggle")?.checked!==false?"1":"0"});
 // ZokoAnime supports start position and autoplay on/off as URL parameters.
 // Reloading at the last reported timestamp is the only documented external
 // pause/seek fallback; the cross-origin player has no documented command API.
 if(autoplay)params.set("autoplay","1");
 else if(forcePause)params.set("autoplay","0");
 if(autoplay||forcePause||time>0){params.set("time",String(Math.max(0,Math.floor(time))));params.set("resume","0");}
 if(muted)params.set("muted","1");
 return `${ZOKO}/stream/${source}/${id}/${ep}/${track}?${params.toString()}`;
}
function updatePlayButton(label,disabled=false){const b=$("playEpisodeBtn");if(b){b.textContent=label;b.disabled=disabled;b.setAttribute("aria-label",label.includes("Ⅱ")?"Pause episode":"Play episode")}const s=$("playButtonStatus");if(s)s.textContent=disabled?"Loading…":"Ready"}
function syncCustomControls(){const seek=$("seekBar");if(seek){seek.disabled=!(state.duration>0);seek.max=String(Math.max(1,Math.floor(state.duration)));if(!state.seeking)seek.value=String(Math.min(state.duration,state.currentTime));const pct=state.duration?Math.max(0,Math.min(100,state.currentTime/state.duration*100)):0;seek.style.setProperty("--seek-progress",`${pct}%`);seek.setAttribute("aria-valuetext",`${formatTime(state.currentTime)} of ${formatTime(state.duration)}`);}$("currentTimeLabel").textContent=formatTime(state.currentTime);$("durationLabel").textContent=formatTime(state.duration);}

function clearPlayerLoadTimer(){if(playerLoadTimer){clearTimeout(playerLoadTimer);playerLoadTimer=null;}}
function mountPlayer(url,a,ep,track,attempt,source,autoplay=false){
 const wrap=$("playerFrameWrap");if(!wrap)return;
 const frame=document.createElement("iframe");frame.id="zokoFrame";frame.title=`${titleOf(a)} — Episode ${ep}`;frame.src=url;
 frame.allow="autoplay; fullscreen; picture-in-picture; encrypted-media";frame.allowFullscreen=true;
 frame.referrerPolicy="strict-origin-when-cross-origin";frame.loading="eager";
 frame.style.cssText="width:100%;height:100%;border:0;display:block;background:#000";
 wrap.replaceChildren(frame);state.player=frame;state.playerReady=false;clearPlayerLoadTimer();
 playerLoadTimer=setTimeout(()=>{if(attempt!==playerAttempt||playerProgressSeen)return;$ ("playbackStatus").textContent="Still waiting for playback data from ZokoAnime. Try reloading the episode if it does not start.";updatePlayButton("▶ Play episode",false)},25000);
}
function tryNextSource(a,ep,track,failedSource,reason="Playback error"){
 const order=sourceOrder(a),next=order.find(x=>!playerTriedSources.includes(x));
 if(next){
  clearPlayerLoadTimer();playerAttempt++;playerSource=next;playerTriedSources.push(next);state.playerReady=false;
  $("playbackStatus").textContent=`${failedSource.toUpperCase()} source unavailable — trying ${next.toUpperCase()}…`;
  mountPlayer(buildPlayerUrl(a,ep,track,next),a,ep,track,playerAttempt,next);
 }else{
  clearPlayerLoadTimer();$("playbackStatus").textContent=`ZokoAnime could not load this episode (${reason}). Try another track or episode.`;
  updatePlayButton("↻ Retry playback",false);
 }
}
function loadEpisode(){
 const a=state.current;if(!a)return;
 const ep=Number($("episodeSelect").value)||1,track=$("trackSelect").value;
 $("playerEpisodeLabel").textContent=`Episode ${ep}`;
 state.playerReady=false;state.duration=0;state.currentTime=0;state.isPaused=false;state.isMuted=false;state.seeking=false;syncCustomControls();
 clearPlayerLoadTimer();playerAttempt=1;playerSource=sourceOrder(a)[0];playerProgressSeen=false;playerTriedSources=[playerSource];
 $("playbackStatus").textContent=`Connecting to ZokoAnime (${playerSource.toUpperCase()})…`;
 $("progressText").textContent="Playback progress will appear when the player reports it.";
 updatePlayButton("▶ Play episode",false);
 mountPlayer(buildPlayerUrl(a,ep,track,playerSource),a,ep,track,playerAttempt,playerSource);
 $("episodeSelect").value=String(ep);
 $("prevEpisode").disabled=ep<=1;
 $("nextEpisode").disabled=ep>=Math.max(1,Number(a.episodes)||500);
 const prior=state.history.find(h=>h.anime.id===a.id);
 if(!prior||prior.episode!==ep)saveProgress(a,ep,0,0,0,false);else{renderHistory();renderContinue()}
}
function startEpisodePlayback(){
 const a=state.current;if(!a)return;
 const ep=Number($("episodeSelect").value)||1,track=$("trackSelect").value;
 clearPlayerLoadTimer();playerAttempt++;playerProgressSeen=false;state.playerReady=false;state.isPaused=false;
 $("playbackStatus").textContent="Starting playback…";updatePlayButton("Ⅱ",true);
 mountPlayer(buildPlayerUrl(a,ep,track,playerSource,true,state.currentTime),a,ep,track,playerAttempt,playerSource,true);
}
function pauseEpisodePlayback(){
 const a=state.current;if(!a)return;
 const ep=Number($("episodeSelect").value)||1,track=$("trackSelect").value;
 // ZokoAnime has no documented runtime pause command. Stop it by reloading its
 // embed with autoplay=0 at the latest position reported by its progress event.
 state.isPaused=true;state.seeking=false;clearPlayerLoadTimer();playerAttempt++;playerProgressSeen=false;
 $("playbackStatus").textContent=`Paused at ${formatTime(state.currentTime)} (resume continues from this position)`;
 updatePlayButton("▶",false);syncCustomControls();
 mountPlayer(buildPlayerUrl(a,ep,track,playerSource,false,state.currentTime,state.isMuted,true),a,ep,track,playerAttempt,playerSource,false);
}

function toggleEpisodePlayback(){if(state.isPaused){startEpisodePlayback();return;}if(state.player){pauseEpisodePlayback();return;}startEpisodePlayback()}
function seekEpisode(seconds){if(!state.current)return;if(!(state.duration>0)){state.seeking=false;syncCustomControls();$("playbackStatus").textContent="Waiting for playback progress before seeking.";return;}const target=Math.max(0,Math.min(state.duration,Number(seconds)||0));state.currentTime=target;state.seeking=false;syncCustomControls();clearPlayerLoadTimer();playerAttempt++;playerProgressSeen=false;state.isPaused=false;$("playbackStatus").textContent=`Seeking to ${formatTime(target)}…`;updatePlayButton("Ⅱ",true);const ep=Number($("episodeSelect").value)||1,track=$("trackSelect").value;mountPlayer(buildPlayerUrl(state.current,ep,track,playerSource,true,target),state.current,ep,track,playerAttempt,playerSource,true)}
function handleZokoMessage(message){
 let data=message?.data??message;if(typeof data==="string"){try{data=JSON.parse(data)}catch{return}}
 if(!data||typeof data!=="object")return;
 const nested=data.payload&&typeof data.payload==="object"?data.payload:(data.detail&&typeof data.detail==="object"?data.detail:(data.data&&typeof data.data==="object"?data.data:{}));
 const payload={...data,...nested};
 const event=String(payload.event??payload.type??payload.action??payload.name??"").toLowerCase().replace(/^zoko[:_-]/,"");if(!event)return;
 if(["ready","loaded","player_ready","state"].includes(event)){state.playerReady=true;if(event!=="state")$("playbackStatus").textContent="ZokoAnime player loaded.";}
 if(["progress","timeupdate","time_update","playback_progress"].includes(event)){
  const rawT=payload.currentTime??payload.current_time??payload.position??payload.time??payload.seconds??payload.current??payload.elapsed??payload.played;
  const rawD=payload.duration??payload.totalDuration??payload.total_duration??payload.total??payload.length??payload.videoDuration??payload.video_duration;
  const toSeconds=v=>{if(typeof v==="string"&&v.includes(":")){const parts=v.split(":").map(Number);return parts.reduce((n,x)=>n*60+(Number.isFinite(x)?x:0),0)}return Number(v)};
  const t=toSeconds(rawT??0),d=toSeconds(rawD??0);
  if(d>0&&Number.isFinite(t)){playerProgressSeen=true;clearPlayerLoadTimer();state.currentTime=Math.max(0,Math.min(d,t));state.duration=d;state.isPaused=false;$("playbackStatus").textContent="Playing";updatePlayButton("Ⅱ",false);syncCustomControls();$("progressText").textContent=`${formatTime(state.currentTime)} / ${formatTime(d)}`;if(state.current)saveProgress(state.current,Number($("episodeSelect").value)||1,state.currentTime/d*100,state.currentTime,d,false)}
 }
 if(["complete","ended","completed"].includes(event)){
  clearPlayerLoadTimer();$("playbackStatus").textContent="Episode completed";
  if(state.current)saveProgress(state.current,Number($("episodeSelect").value)||1,100,state.duration,state.duration,true);
  if($("autoNextToggle")?.checked)changeEpisode(1);
 }
 if(["error","playback_error"].includes(event)){
  const a=state.current,ep=Number($("episodeSelect").value)||1,track=$("trackSelect").value;
  if(a)tryNextSource(a,ep,track,playerSource,String(data.message||data.error||"Playback error"));
 }
}
window.addEventListener("message",event=>{if(event.origin!=="https://zokoanime.video")return;const f=$("zokoFrame");if(f&&event.source!==f.contentWindow)return;handleZokoMessage(event.data)});

function changeEpisode(delta){const s=$("episodeSelect"),n=Number(s.value)+delta;if(n>=1&&n<=s.options.length){s.value=String(n);loadEpisode()}}
function toggleFullscreen(){
 const target=$("playerModal");
 if(document.fullscreenElement){document.exitFullscreen?.();return;}
 if(target?.requestFullscreen){target.requestFullscreen().catch(()=>toast("Fullscreen is not available in this browser"));}
 else toast("Fullscreen is not available in this browser");
}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),1900)}
function openSearch(){$("searchPanel").classList.remove("hidden");$("searchInput").focus()}
async function searchAnime(q){if(!q.trim()){$("searchResults").innerHTML="";return}$("searchResults").innerHTML='<div class="loading">Searching…</div>';try{const d=await gql(`query($search:String){Page(page:1,perPage:12){media(search:$search,type:ANIME,isAdult:false,sort:SEARCH_MATCH){${FIELDS}}}}`,{search:q});const items=d.Page.media;$("searchResults").innerHTML=items.map(a=>`<button class="search-result" data-id="${a.id}"><img src="${esc(a.coverImage?.large||"")}" alt=""><span><b>${esc(titleOf(a))}</b><small>${esc(a.format||"ANIME")} · ${a.seasonYear||"—"}</small></span></button>`).join("")||'<div class="empty-state">No matches found.</div>';$("searchResults").querySelectorAll("[data-id]").forEach(el=>el.onclick=()=>{const a=items.find(x=>x.id===Number(el.dataset.id));$("searchPanel").classList.add("hidden");showDetails(a)})}catch{$("searchResults").innerHTML='<div class="empty-state">Search unavailable. Try again.</div>'}}
function showPage(page,clearRoute=true){document.querySelectorAll("[data-page-view]").forEach(el=>el.classList.toggle("active",el.dataset.pageView===page));document.querySelectorAll("[data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));document.querySelector(".mobile-nav")?.classList.toggle("nav-hidden",page==="detail"||page==="watch");document.querySelector("footer").style.display=(page==="detail"||page==="watch")?"none":"";if(clearRoute&&!["detail","watch"].includes(page))history.replaceState(null,"",`#${page}`);window.scrollTo({top:0,behavior:"instant"})}
function routeFromHash(){const bits=location.hash.slice(1).split("/");if(bits[0]==="title"&&bits[1]){const a=findAnime(Number(bits[1]));if(a)showDetails(a,false);else loadAnimeById(Number(bits[1]),false)}else if(bits[0]==="watch"&&bits[1]){const a=findAnime(Number(bits[1]));if(a)openPlayer(a,Number(bits[2])||1,false);else loadAnimeById(Number(bits[1]),true,Number(bits[2])||1)}else showPage(["discover","mylist","history"].includes(bits[0])?bits[0]:"home",false)}
async function loadAnimeById(id,play,episode=1){try{const d=await gql(`query($id:Int){Media(id:$id,type:ANIME){${FIELDS}}}`,{id});const a=d.Media;if(a){if(play)openPlayer(a,episode);else showDetails(a)}}catch{showPage("home")}}
document.querySelectorAll("[data-page]").forEach(a=>a.addEventListener("click",()=>{location.hash=a.dataset.page;}));window.addEventListener("hashchange",routeFromHash);window.addEventListener("popstate",routeFromHash);
$("searchToggle").onclick=openSearch;$("searchClose").onclick=()=>$("searchPanel").classList.add("hidden");$("searchInput").addEventListener("input",e=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>searchAnime(e.target.value),300)});
$("playEpisodeBtn").onclick=toggleEpisodePlayback;$("seekBar").addEventListener("input",e=>{state.seeking=true;const target=Number(e.target.value);$("currentTimeLabel").textContent=formatTime(target);const pct=state.duration?target/state.duration*100:0;e.target.style.setProperty("--seek-progress",`${pct}%`)});$("seekBar").addEventListener("change",e=>seekEpisode(Number(e.target.value)));$("heroWatch").onclick=()=>state.featured&&showDetails(state.featured);$("heroMore").onclick=()=>state.featured&&showDetails(state.featured);$("prevEpisode").onclick=()=>changeEpisode(-1);$("nextEpisode").onclick=()=>changeEpisode(1);$("episodeSelect").onchange=loadEpisode;$("trackSelect").onchange=loadEpisode;$("fullscreenBtn").onclick=toggleFullscreen;$("retryEpisode").onclick=()=>{if(state.current)loadEpisode()};$("autoNextToggle").onchange=()=>{if(state.current)loadEpisode()};$("copyEpisodeLink").onclick=async()=>{const link=location.href.split("#")[0]+`#watch/${state.current?.id||""}/${$("episodeSelect").value||1}`;try{await navigator.clipboard.writeText(link);toast("Episode link copied")}catch{toast("Could not copy link")}};
$("clearHistory").onclick=()=>{if(confirm("Clear all watch history?")){state.history=[];persist();renderHistory();renderContinue()}};
$("detailBack").onclick=()=>history.back();$("watchBack").onclick=()=>history.back();document.addEventListener("keydown",e=>{if(e.key==="Escape")$("searchPanel").classList.add("hidden")});
// The video iframe is left uncovered so taps reach the provider player's native controls.
document.addEventListener("fullscreenchange",()=>{
 const active=document.fullscreenElement===$("playerModal");
 $("playerModal").classList.toggle("is-fullscreen",active);
 $("fullscreenBtn").textContent=active?"⤢":"⛶";
 $("fullscreenBtn").setAttribute("aria-label",active?"Exit fullscreen":"Enter fullscreen");
});

function formatTime(s){if(!Number.isFinite(s)||s<0)return"0:00";return`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`}
async function init(){
 persist();renderAll();
 const cached=readStore("yoru-catalog-cache",null);
 if(cached?.trending?.length&&cached?.popular?.length){state.trending=cached.trending;state.popular=cached.popular;state.featured=state.trending.find(a=>a.bannerImage)||state.trending[0];if(state.featured){$("heroImage").src=state.featured.bannerImage||state.featured.coverImage?.extraLarge||"";$("heroTitle").textContent=titleOf(state.featured);$("heroCopy").textContent=clean(state.featured.description||"Your next favourite anime is waiting.").slice(0,145)}renderAll()}
 try{
  const [t,p]=await Promise.all([gql(`query{Page(page:1,perPage:18){media(sort:TRENDING_DESC,type:ANIME,isAdult:false){${FIELDS}}}}`),gql(`query{Page(page:1,perPage:18){media(sort:POPULARITY_DESC,type:ANIME,isAdult:false){${FIELDS}}}}`)]);
  state.trending=t.Page.media;state.popular=p.Page.media;state.featured=state.trending.find(a=>a.bannerImage)||state.trending[0];
  if(state.featured){$("heroImage").src=state.featured.bannerImage||state.featured.coverImage?.extraLarge||"";$("heroTitle").textContent=titleOf(state.featured);$("heroCopy").textContent=clean(state.featured.description||"Your next favourite anime is waiting.").slice(0,145)}
  try{localStorage.setItem("yoru-catalog-cache",JSON.stringify({trending:state.trending,popular:state.popular,savedAt:Date.now()}))}catch{}
  renderAll();
 }catch(e){console.error(e);if(!cached){["trendingGrid","popularGrid","discoverTrending","discoverPopular"].forEach(id=>$(id).innerHTML='<div class="empty-state">Could not load anime. Check your connection and refresh.</div>')}}
}
init().then(()=>{if(location.hash)routeFromHash()});
