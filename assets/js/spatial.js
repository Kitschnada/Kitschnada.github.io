/* Contour lines on a shallow, asymmetric height field. Draw once at the
   viewport resolution, then move the whole layer a few pixels on hover. */
(function () {
  "use strict";
  const contact = document.querySelector(".home-contact");
  if (contact && "IntersectionObserver" in window) {
    const nearby = new IntersectionObserver(entries=>{
      if (entries[0].isIntersecting) {
        contact.classList.add("nearby");
        nearby.disconnect();
      }
    },{rootMargin:"360px"});
    nearby.observe(contact);
  }
  const canvas = document.querySelector(".horizon");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const hero = canvas.parentElement;
  const root = document.documentElement;
  const {sin,cos,exp} = Math;
  const mouse = matchMedia("(hover:hover) and (pointer:fine)");
  function paint() {
    let seed = 117;
    function random() {
      seed = (1664525*seed + 1013904223) >>> 0;
      return seed/4294967296;
    }
    const w = hero.clientWidth, h = hero.clientHeight, dpr = Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    const mobile = w <= 740;
    canvas.width = w*dpr;
    canvas.height = h*dpr;
    ctx.scale(dpr,dpr);
    const dark = root.dataset.theme === "dark";
    const neutral = dark ? "179,198,221" : "45,64,83";
    const glow = getComputedStyle(hero).getPropertyValue("--glow").trim();
    const rgba = (color,alpha) => "rgba("+color+","+alpha+")";
    // Isolated grains, with negative space around the typography.
    for (let i=0; i<w*h/1200; ++i) {
      const x = random(), y = random(), bright = random();
      if (y < .13 || (mobile ? y < .46 : x<.34 && x>.06 && y<.74)) continue;
      const size = bright>.96 ? 1.6 : .78;
      ctx.fillStyle = rgba(random()>.72 ? glow : neutral,.15+bright*.48);
      ctx.fillRect(x*w,y*h,size,size);
    }
    const gauss = n => exp(-n*n);
    // Depth rows are deterministic so switching modes won't shuffle the ridges.
    for (let i=0; i<90; ++i) {
      const t = i/89;
      const hot = i === 14 || i === 16 || i === 41;
      const warm = i<28 || (i>52 && i<57);
      const grad = ctx.createLinearGradient(0,0,w,0);
      const alpha = (hot ? .72 : .10+random()*.13) * (1-t*.7);
      const color = warm ? glow : neutral;
      for (const [x,k] of [[0,1],[.15,.32],[.29,.5],[.46,1],[.67,.14],[.85,.35],[1,1]]) {
        grad.addColorStop(x,rgba(color,alpha*(mobile ? .68 : k)));
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = hot ? .85 : .55;
      ctx.beginPath();
      for (let px=-2;px<w+5;px+=3) {
        const x = px/w;
        const swell = .18*gauss((x+.02-t*.11)*8) + .17*gauss((x-.45+t*.1)*10)
          + .36*gauss((x-1+t*.07)*8);
        const ripples = .026*sin(x*18-t*8)+.018*cos(x*35+t*4)+.008*cos(56*x-8*t);
        const u = (swell+ripples) * (.85+.15*cos(t*6)) * (1-t*.5);
        const y = h*(.84+.19*t - u*(mobile ? .6 : 1));
        ctx.lineTo(px,y);
        if (random()<.035) {
          const jitter = (random()-.5)*(hot ? 9 : 38);
          ctx.fillStyle = rgba(warm ? glow : neutral,(1-t)*random()*.75);
          ctx.fillRect(px,y+jitter,random()*1.6+.4,1);
        }
      }
      ctx.stroke();
    }
  }
  new ResizeObserver(paint).observe(hero);
  new MutationObserver(paint).observe(root,{attributeFilter:["data-theme","data-tint"]});
  hero.addEventListener("pointermove",e=>{
    if (!mouse.matches || root.dataset.motion !== "running") return;
    const r = hero.getBoundingClientRect();
    canvas.style.transform = "translate("+(e.clientX/r.width-.5)*12+"px,"+((e.clientY-r.top)/r.height-.5)*10+"px)";
  },{passive:true});
  hero.addEventListener("pointerleave",()=>{ canvas.style.transform = ""; });
})();
