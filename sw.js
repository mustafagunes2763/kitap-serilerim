/* Kitap serilerim: internetsiz çalışmak için dosyaları telefonda saklar */
const C='kitaplarim-v13';
const FONTS='https://fonts.googleapis.com/css2?family=Audiowide&family=Bangers&family=Cinzel:wght@700&family=Cormorant+Garamond:wght@700&family=Exo+2:wght@700&family=IM+Fell+English+SC&family=Inter:wght@400;500;600&family=Josefin+Sans:wght@700&family=Literata:opsz,wght@7..72,700&family=Michroma&family=Orbitron:wght@700&family=Pirata+One&family=Space+Grotesk:wght@700&family=Special+Elite&family=Uncial+Antiqua&display=swap';
const CORE=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./favicon-32.png','./icon-180.png'];

/* yazı tiplerini kurulumda indir: ilk açılıştan sonra internetsiz de aynı görünsün */
async function fonts(c){
  try{
    const r=await fetch(FONTS,{cache:'reload'});if(!r.ok)return;
    const css=await r.clone().text();await c.put(FONTS,r);
    const urls=new Set();
    css.replace(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{[^}]*?url\(([^)]+)\)/g,(m,sub,u)=>{if(sub==='latin'||sub==='latin-ext')urls.add(u.replace(/['"]/g,''));return m});
    await Promise.allSettled([...urls].map(async u=>{
      const old=await caches.match(u);if(old){await c.put(u,old);return}
      const f=await fetch(u,{mode:'cors'});if(f.ok)await c.put(u,f);
    }));
  }catch(e){}
}

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(async c=>{
    /* tarayıcının ara belleğini atla: her zaman yayındaki son dosyalar saklansın */
    await c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})));
    await fonts(c);
  }));
  self.skipWaiting();
});

self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET')return;
  const u=new URL(q.url),font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(u.origin!==location.origin&&!font)return; /* GitHub eşitlemesi her zaman internetten */
  const nav=q.mode==='navigate';
  e.respondWith(caches.open(C).then(async c=>{
    const hit=(await c.match(q,{ignoreSearch:nav}))||(nav?await c.match('./'):null);
    const net=fetch(q).then(r=>{if(r&&(r.ok||r.type==='opaque'))c.put(q,r.clone());return r});
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}   /* önce telefondaki kopya, arkada güncelle */
    return net.catch(async()=>nav?(await c.match('./'))||Response.error():Response.error());
  }));
});
