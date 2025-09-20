/* ====================== LOGIN ====================== */
const lockscreen = document.getElementById("lockscreen");
const app        = document.getElementById("app");
document.getElementById("btnUnlock").addEventListener("click", () => {
  const val = document.getElementById("answer").value.toLowerCase().trim();
  if (val === "fajar") {
    lockscreen.remove();                 // hilang total setelah login
    app.classList.remove("hidden");
  } else {
    document.getElementById("msg").textContent = "❌ Salah sayang! Coba lagi ya.";
  }
});

/* ====================== NAV (biarin sederhana) ====================== */
window.setSection = (id)=>{
  ["mainMenu","photos","music"].forEach(s=>document.getElementById(s)?.classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
  document.getElementById("socials").classList.toggle("hidden", id!=="mainMenu");
  scrollTo({top:0,behavior:"smooth"});
};
window.backToMenu = ()=>{
  ["photos","music"].forEach(s=>document.getElementById(s)?.classList.add("hidden"));
  document.getElementById("mainMenu").classList.remove("hidden");
  document.getElementById("socials").classList.remove("hidden");
  scrollTo({top:0,behavior:"smooth"});
};

/* ====================== MUSIC ====================== */
const audio        = document.getElementById("audioPlayer");
const musicList    = document.getElementById("musicList");
const pickSongFile = document.getElementById("pickSongFile");
const builtinSongs = ["JB - Beauty and A Beat.mp3","TS - Love Story.mp3"];
const songPath = f => "assets/song/" + encodeURIComponent(f);
function addTrack(label, src){
  const li = document.createElement("li");
  li.className="track"; li.textContent=label; li.dataset.src=src;
  li.onclick=()=>{ audio.src=li.dataset.src; audio.play().catch(()=>{}); };
  if(!src.startsWith("blob:")){
    li.addEventListener("click",()=>{
      const onerr=()=>{
        audio.removeEventListener("error",onerr);
        if(confirm(`File lagu tidak bisa diputar:\n${decodeURIComponent(audio.src.replace(location.origin,""))}\n\nPilih file dari device?`)){
          pickSongFile.onchange=e=>{
            const f=e.target.files?.[0]; if(!f) return;
            const url=URL.createObjectURL(f);
            li.dataset.src=url; li.textContent=f.name.replace(/\.mp3$/i,"");
            audio.src=url; audio.play().catch(()=>{}); pickSongFile.value="";
          };
          pickSongFile.click();
        }
      };
      audio.addEventListener("error",onerr,{once:true});
    });
  }
  musicList.appendChild(li);
}
builtinSongs.forEach(fn=>addTrack(fn.replace(/\.mp3$/i,""), songPath(fn)));
document.getElementById("btnAddSongs").onclick=()=>{
  pickSongFile.onchange=e=>{
    const files=[...(e.target.files||[])];
    files.forEach(f=>addTrack(f.name.replace(/\.mp3$/i,""), URL.createObjectURL(f)));
    pickSongFile.value="";
  };
  pickSongFile.click();
};

/* ====================== CUSTOM BG ====================== */
const btnBg=document.getElementById("btnCustomBg"),
      btnRst=document.getElementById("btnResetBg"),
      bgModal=document.getElementById("bgModal"),
      bgClose=document.getElementById("bgClose"),
      bgFromLink=document.getElementById("bgFromLink"),
      bgFromFile=document.getElementById("bgFromFile"),
      bgFile=document.getElementById("bgFile");
btnBg.onclick = ()=>{ bgModal.classList.remove("hidden"); bgModal.setAttribute("aria-hidden","false"); };
bgClose.onclick= ()=>{ bgModal.classList.add("hidden");    bgModal.setAttribute("aria-hidden","true");  };
bgModal.addEventListener("click",e=>{ if(e.target===bgModal) bgClose.click(); });
bgFromLink.onclick=()=>{
  const url=prompt("Tempel URL gambar (https://...) :"); if(!url) return;
  if(!/^https?:\/\//i.test(url)){ alert("URL tidak valid"); return; }
  setBg(url); localStorage.setItem("customBg",url); bgClose.click();
};
bgFromFile.onclick=()=>bgFile.click();
bgFile.onchange=e=>{
  const f=e.target.files?.[0]; if(!f) return;
  const r=new FileReader(); r.onload=()=>{ setBg(r.result); localStorage.setItem("customBg",r.result); bgClose.click(); };
  r.readAsDataURL(f);
};
btnRst.onclick=()=>{ document.body.style.background=""; localStorage.removeItem("customBg"); };
function setBg(url){ document.body.style.background=`url("${url}") center/cover no-repeat fixed, linear-gradient(180deg, var(--bg1), var(--bg2) 40%, var(--bg3) 100%)`; }
const savedBG=localStorage.getItem("customBg"); if(savedBG) setBg(savedBG);

/* ====================== EDITOR FOTO (FREE DRAG) ====================== */
/* — user bebas geser/zoom dari mana pun; gak perlu klik di dalam slot — */

const EDIT_TEMPLATES={
  border1:{ src:"assets/edit/border1.jpg", size:{w:900,h:1600},
    slots:[ {x:.055,y:.055,w:.36,h:.23}, {x:.335,y:.565,w:.36,h:.23}, {x:.57,y:.86,w:.36,h:.23} ] },
  border2:{ src:"assets/edit/border2.jpg", size:{w:900,h:1600},
    slots:[ {x:.095,y:.115,w:.80,h:.42}, {x:.305,y:.665,w:.615,h:.33} ] }
};
const editorModal=document.getElementById("editorModal"),
      btnEditor   =document.getElementById("btnEditor"),
      closeEditor =document.getElementById("closeEditor"),
      slotControls=document.getElementById("slotControls"),
      slotFile    =document.getElementById("slotFile"),
      autoFillBtn =document.getElementById("autoFill"),
      downloadBtn =document.getElementById("downloadEdit"),
      canvas      =document.getElementById("editorCanvas"),
      ctx         =canvas.getContext("2d",{willReadFrequently:true});
let tplKey="border2", frameImg=new Image();
let slots=[];      // [{img, tx, ty, scale, baseScale}]
let active=0;      // index slot aktif
let dragging=null; // {x,y,tx,ty}

function px(n,full){ return Math.round(n*full); }
function setTemplate(key){
  tplKey=key; const tpl=EDIT_TEMPLATES[key];
  canvas.width=tpl.size.w; canvas.height=tpl.size.h;
  frameImg=new Image(); frameImg.onload=render; frameImg.src=tpl.src;
  slots=tpl.slots.map(()=>({img:null,tx:0,ty:0,scale:1,baseScale:1}));
  active=0;
  // tombol slot + upload
  slotControls.innerHTML="";
  tpl.slots.forEach((_,i)=>{
    const row=document.createElement("div"); row.style.display="flex"; row.style.gap="8px"; row.style.marginBottom="6px";
    const pick=document.createElement("button"); pick.className="slot-btn"; pick.textContent=`Pilih Foto Slot ${i+1}`;
    pick.onclick=()=>{ active=i; slotFile.onchange=e=>{ const f=e.target.files?.[0]; if(f) loadPhoto(i,f); slotFile.value=""; }; slotFile.click(); };
    const setBtn=document.createElement("button"); setBtn.className="slot-btn"; setBtn.textContent=`Aktifkan Slot ${i+1}`;
    setBtn.onclick=()=>{ active=i; };
    row.append(pick,setBtn); slotControls.appendChild(row);
  });
  render();
}
function loadPhoto(i,f){
  const r=new FileReader();
  r.onload=()=>{
    const img=new Image();
    img.onload=()=>{
      const s=EDIT_TEMPLATES[tplKey].slots[i];
      const w=px(s.w,canvas.width), h=px(s.h,canvas.height);
      const base=Math.max(w/img.width, h/img.height);   // biar langsung nutup slot
      slots[i]={img,tx:0,ty:0,scale:1,baseScale:base};
      active=i; render();
    };
    img.src=r.result;
  };
  r.readAsDataURL(f);
}
function render(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // frame dulu
  if(frameImg.complete && frameImg.naturalWidth) ctx.drawImage(frameImg,0,0,canvas.width,canvas.height);
  const tpl=EDIT_TEMPLATES[tplKey];
  tpl.slots.forEach((s,i)=>{
    const st=slots[i]; if(!st.img) return;
    const x=px(s.x,canvas.width), y=px(s.y,canvas.height),
          w=px(s.w,canvas.width), h=px(s.h,canvas.height);
    ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const sc=st.baseScale*st.scale, dw=st.img.width*sc, dh=st.img.height*sc;
    const dx=x+(w-dw)/2+st.tx, dy=y+(h-dh)/2+st.ty;
    ctx.drawImage(st.img,dx,dy,dw,dh);
    ctx.restore();
  });
}

/* — drag dari mana pun — */
canvas.addEventListener("mousedown",e=>{
  dragging={x:e.clientX,y:e.clientY,tx:slots[active]?.tx||0,ty:slots[active]?.ty||0};
});
window.addEventListener("mouseup",()=>dragging=null);
canvas.addEventListener("mousemove",e=>{
  if(!dragging||!slots[active]?.img) return;
  const kx=canvas.width / canvas.getBoundingClientRect().width;
  const ky=canvas.height/ canvas.getBoundingClientRect().height;
  slots[active].tx = dragging.tx + (e.clientX - dragging.x) * kx;
  slots[active].ty = dragging.ty + (e.clientY - dragging.y) * ky;
  render();
});
/* zoom dari mana pun */
canvas.addEventListener("wheel",e=>{
  if(!slots[active]?.img) return;
  const st=slots[active]; st.scale = Math.min(6, Math.max(0.1, st.scale * (e.deltaY<0?1.1:0.9))); render();
});

/* auto-fill banyak */
autoFillBtn.onclick=()=>{
  slotFile.onchange=e=>{
    const files=[...(e.target.files||[])];
    files.forEach((f,idx)=>{ if(idx<EDIT_TEMPLATES[tplKey].slots.length) loadPhoto(idx,f); });
    slotFile.value="";
  };
  slotFile.click();
};
/* download hasil */
downloadBtn.onclick=()=>{
  render();
  const a=document.createElement("a");
  a.download=`${tplKey}-edit.png`; a.href=canvas.toDataURL("image/png"); a.click();
};
/* buka/tutup editor */
btnEditor.onclick=()=>{ document.getElementById("editorModal").classList.remove("hidden"); setTemplate(tplKey); };
closeEditor.onclick=()=>{ document.getElementById("editorModal").classList.add("hidden"); };
