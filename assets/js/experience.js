/* Viewer controls and render scheduling. Model coordinates stay unchanged
   when switching renderers, materials or the size of the viewport. */
(function () {
  "use strict";
  const scene = document.querySelector(".sculpture");
  if (!scene || !window.KleinSurface) return;
  const slot = scene.parentElement, stage = scene.querySelector("[data-visual-stage]");
  const root = document.documentElement, modal = document.getElementById("scene-lightbox");
  const find = selector => scene.querySelector(selector);
  const sun = find("[data-sun]");
  const tints = [
    {key:"cinnabar", color:[1,.136,.055], zh:"朱砂", en:"Vermilion"},
    {key:"jade", color:[.065,.92,.77], zh:"青瓷", en:"Celadon"},
    {key:"gold", color:[1,.55,.036], zh:"琥珀", en:"Amber"}
  ];
  let tint = 0;
  const pause = find("#motion-toggle"), expand = find("[data-expand]");
  const slice = find("[data-slice]"), panel = find("#slice-control"), plane = find("#cut-plane");
  const materials = Array.from(scene.querySelectorAll("[data-material]"));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const surface = window.KleinSurface, shape = surface.geometry();
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));
  let canvas = find("canvas"), render, speed = !motion.matches, userMotion = false;
  let visible = true, frame = 0, last = 0, time = 0, mode = 0, zoom = 1;
  let pitch = 0, yaw = 0, vx = 0, vy = 0, pulse = 0, hover = false;
  const cursor = [0,0,0], pointers = new Map();

  function labels() {
    const en = root.dataset.lang === "en";
    const current = tints[tint], next = tints[(tint+1) % tints.length];
    sun.dataset.tip = en ? current.en+" → "+next.en : current.zh+" → "+next.zh;
    sun.setAttribute("aria-label", en ? current.en+". Switch to "+next.en : "当前为"+current.zh+"，切换至"+next.zh);
    pause.dataset.zh = speed ? "暂停" : "播放";
    pause.dataset.en = speed ? "Pause" : "Play";
    expand.dataset.zh = modal.open ? "退出" : "放大";
    expand.dataset.en = modal.open ? "Close" : "Expand";
    scene.querySelectorAll("[data-zh]").forEach(button => {
      button.dataset.tip = en ? button.dataset.en : button.dataset.zh;
      button.setAttribute("aria-label", button.dataset.tip);
    });
    pause.setAttribute("aria-pressed",String(speed));
    root.dataset.motion = speed ? "running" : "paused";
  }

  function invalidate() {
    if (!frame && render && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, devicePixelRatio || 1, Math.sqrt(1600000/(w*h)));
    const width = Math.round(w*ratio), height = Math.round(h*ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    invalidate();
  }
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || !render) return;
    const animate = speed && !pointers.size;
    // Cap idle rendering on high-refresh displays. Dragging follows the pointer.
    if (animate && last && now - last < 15) return invalidate();
    const elapsed = last ? clamp((now-last)/1000,0,.05) : 0;
    last = now;
    if (animate) {
      time += elapsed;
      yaw += vx*elapsed;
      pitch += vy*elapsed;
      vx *= Math.exp(-4.6*elapsed);
      vy *= Math.exp(-4.6*elapsed);
      pulse *= Math.exp(-2.5*elapsed);
    }
    cursor[2] = (hover && speed ? .56 : 0) + pulse;
    const scale = .49 * zoom * Math.min(canvas.width,canvas.height);
    const rot = surface.rotation(pitch-.33+.11*Math.sin(time*.57), yaw-.62+.42*Math.sin(time*.28), -.34+.065*Math.sin(time*.32));
    render({rot, scale, mode, time, ember:tints[tint].color, cut: panel.hidden ? 2 : Number(plane.value)*.0107, cursor,
      light: root.dataset.theme === "light" ? 1 : 0});
    const bearing = -18 + yaw*57.296 + 31*Math.sin(time*.28);
    stage.style.setProperty("--bearing", bearing.toFixed(2)+"deg");
    if (animate) invalidate();
  }
  function setMode(index) {
    mode = index;
    scene.dataset.mode = materials[mode].dataset.material;
    materials.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===mode)));
    invalidate();
  }
  function setTint(index) {
    tint = index;
    root.dataset.tint = tints[index].key;
    labels();
    invalidate();
  }
  function setZoom(next) {
    zoom = clamp(next,.62,2.4);
    invalidate();
  }
  function setSlice(open) {
    panel.hidden = !open;
    slice.setAttribute("aria-expanded",String(open));
    invalidate();
  }
  function reset() {
    time = yaw = pitch = vx = vy = pulse = last = 0;
    hover = false;
    zoom = 1;
    plane.value = "0";
    setSlice(false);
    setMode(0);
    setTint(0);
  }
  function toggleMotion() {
    userMotion = true;
    speed = !speed;
    vx = vy = pulse = 0;
    labels();
    invalidate();
  }
  function toggleViewer() {
    if (typeof modal.showModal !== "function") return;
    if (modal.open) return modal.close();
    slot.style.minHeight = scene.offsetHeight+"px";
    modal.appendChild(scene);
    root.classList.add("scene-expanded");
    modal.showModal();
    canvas.focus({preventScroll:true});
    labels();
    resize();
  }
  modal.addEventListener("close", () => {
    slot.appendChild(scene);
    slot.style.minHeight = "";
    root.classList.remove("scene-expanded");
    expand.focus({preventScroll:true});
    labels();
    resize();
  });
  modal.addEventListener("cancel", event => {
    if (!panel.hidden) { event.preventDefault(); setSlice(false); slice.focus(); }
  });
  motion.addEventListener("change", () => {
    if (!userMotion) { speed = !motion.matches; labels(); invalidate(); }
  });
  sun.addEventListener("click",()=>setTint((tint+1) % tints.length));
  pause.addEventListener("click",toggleMotion);
  expand.addEventListener("click",toggleViewer);
  find("[data-scene-reset]").addEventListener("click",reset);
  plane.addEventListener("input",invalidate);
  slice.addEventListener("click",() => {
    setSlice(panel.hidden);
    if (!panel.hidden) plane.focus({preventScroll:true});
  });
  materials.forEach((button,i)=>button.addEventListener("click",()=>setMode(i)));
  scene.querySelectorAll("[data-zoom]").forEach(button=>{
    button.addEventListener("click",()=>setZoom(zoom*Math.pow(1.15,Number(button.dataset.zoom))));
  });

  scene.addEventListener("keydown",event => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      setSlice(false);
      slice.focus({preventScroll:true});
    }
    if (event.target !== canvas || event.metaKey || event.ctrlKey || event.altKey) return;
    switch (event.key) {
      case "ArrowLeft": yaw -= .18; break;
      case "ArrowRight": yaw += .18; break;
      case "ArrowDown": pitch += .18; break;
      case "ArrowUp": pitch -= .18; break;
      case "+": case "=": setZoom(zoom*1.12); break;
      case "-": setZoom(zoom/1.12); break;
      case " ": toggleMotion(); break;
      case "Enter": setMode((mode+1)%materials.length); break;
      case "Home": reset(); break;
      default: return;
    }
    event.preventDefault();
    invalidate();
  });

  function updateCursor(e) {
    const rect = canvas.getBoundingClientRect();
    const unit = .245 * zoom * Math.min(rect.width,rect.height);
    cursor[0] = (e.clientX - rect.left - rect.width/2)/unit;
    cursor[1] = (rect.top + rect.height/2 - e.clientY)/unit;
  }
  stage.addEventListener("pointerdown",e => {
    if (e.target !== canvas || e.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    vx = vy = 0;
    if (speed) pulse = 1;
    updateCursor(e);
    stage.classList.add("is-dragging");
    invalidate();
  });
  stage.addEventListener("pointermove",e => {
    if (e.target !== canvas) return;
    updateCursor(e);
    hover = e.pointerType === "mouse";
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p=>p.pointerId !== e.pointerId);
      const distance = p => Math.max(1,Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      setZoom(zoom * distance(e)/distance(prev));
    } else {
      const unit = 5 / Math.min(stage.clientWidth,stage.clientHeight);
      const dx = (e.clientX-prev.clientX)*unit, dy = (e.clientY-prev.clientY)*unit;
      yaw += dx;
      pitch += dy;
      const dt = Math.max(10,e.timeStamp-prev.timeStamp)*.001;
      vx = clamp(dx/dt,-3,3);
      vy = clamp(dy/dt,-3,3);
    }
    pointers.set(e.pointerId,e);
    invalidate();
  });
  function release(e) {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (e.timeStamp-prev.timeStamp > 80 || !speed || e.type === "pointercancel") vx = vy = 0;
    pointers.delete(e.pointerId);
    if (!pointers.size) stage.classList.remove("is-dragging");
    invalidate();
  }
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) stage.addEventListener(name,release);
  stage.addEventListener("pointerleave",()=> { hover = false; });
  stage.addEventListener("dblclick",event=>{ if (event.target === canvas) toggleViewer(); });
  stage.addEventListener("wheel",e => {
    if (!modal.open || e.ctrlKey) return;
    e.preventDefault();
    setZoom(zoom*Math.exp(-clamp(e.deltaY,-120,120)*.002));
  },{passive:false});

  function software() {
    // A WebGL canvas cannot be rebound to a different context type.
    pointers.clear();
    stage.classList.remove("is-dragging");
    delete stage.dataset.renderer;
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      render = surface.wireframe(ctx,shape);
      stage.dataset.renderer = "canvas";
      resize();
    } else {
      scene.classList.add("scene-static");
      render = null;
      speed = false;
      labels();
    }
  }
  expand.hidden = typeof modal.showModal !== "function";
  setTint(0);
  resize();
  try {
    const gl = canvas.getContext("webgl",{antialias:true,alpha:true,powerPreference:"low-power"});
    if (!gl) throw Error("WebGL unavailable");
    render = surface.renderer(gl,shape);
    draw(performance.now());
    if (gl.getError() !== gl.NO_ERROR) throw Error("Initial draw failed");
    stage.dataset.renderer = "webgl";
    canvas.addEventListener("webglcontextlost",software,{once:true});
  } catch (_) { software(); }

  new ResizeObserver(resize).observe(stage);
  new MutationObserver(()=>{ labels(); invalidate(); }).observe(root,{attributes:true,attributeFilter:["data-lang","data-theme"]});
  new IntersectionObserver(entries=>{
    visible = entries[0].isIntersecting;
    last = 0;
    invalidate();
  }).observe(stage);
  document.addEventListener("visibilitychange",()=>{ last = 0; invalidate(); });
  invalidate();
})();
