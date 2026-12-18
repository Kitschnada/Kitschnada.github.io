(function () {
  "use strict";
  const root = document.documentElement;
  const models = window.WorkModels;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const translate = (zh,en) => root.dataset.lang === "en" ? en : zh;
  const listeners = [];
  const {abs,sin} = Math;
  const rgb = (color, opacity=1) => "rgba("+color+","+opacity+")";
  const red = "255,90,65", ice = "143,212,253", pearl = "229,236,249";
  const sub = "₀₁₂₃₄₅₆₇₈";
  function buttons(card,selector,change) {
    const group = Array.from(card.querySelectorAll(selector));
    group.forEach((button,index)=>button.addEventListener("click",()=>{
      group.forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
      change(index);
    }));
  }

  // The same regions drive pointer inspection and keyboard navigation.
  // Coordinates use the illustration's 400 x 220 space at every display size.
  function inspector(card,canvas) {
    const meta = card.querySelector(".demo-meta"), value = meta.querySelector(".demo-readout");
    const probe = card.querySelector(".probe");
    const entries = [];
    let current = 0;
    canvas.tabIndex = 0;
    canvas.setAttribute("role","slider");
    canvas.setAttribute("aria-valuemin","1");
    function hide() {
      probe.hidden = value.hidden = true;
      meta.classList.remove("inspecting");
    }
    function select(index, display=true) {
      current = Math.max(0,Math.min(entries.length-1,index));
      const target = entries[current];
      if (!target) return;
      const text = target.describe();
      canvas.setAttribute("aria-valuenow", current+1);
      canvas.setAttribute("aria-valuetext",text);
      if (!display) return;
      probe.style.left = target.x/4+"%";
      probe.style.top = target.y/2.2+"%";
      probe.style.width = target.w/4+"%";
      probe.style.height = target.h/2.2+"%";
      probe.hidden = value.hidden = false;
      value.textContent = text;
      meta.classList.add("inspecting");
    }
    function look(e) {
      const box = canvas.getBoundingClientRect();
      const x = (e.clientX-box.left)*400/box.width, y = (e.clientY-box.top)*220/box.height;
      const hit = entries.findIndex(a=>abs(x-a.x)<=a.w/2+4 && abs(y-a.y)<=a.h/2+6);
      if (hit >= 0) select(hit);
      else hide();
    }
    canvas.addEventListener("pointermove", e=>{ if (e.pointerType==="mouse") look(e); });
    canvas.addEventListener("pointerleave", e=>{ if (e.pointerType==="mouse") hide(); });
    canvas.addEventListener("click", look);
    canvas.addEventListener("focus",()=>select(current));
    canvas.addEventListener("blur",hide);
    canvas.addEventListener("keydown",e=>{
      if (e.key === "Escape") return hide();
      const keys = {ArrowRight:current+1,ArrowUp:current+1,ArrowLeft:current-1,ArrowDown:current-1,Home:0,End:entries.length-1};
      if (!Object.hasOwn(keys,e.key)) return;
      e.preventDefault();
      select(keys[e.key]);
    });
    const update = () => select(current, !probe.hidden);
    listeners.push(update);
    return {
      start() { entries.length = 0; },
      add(x,y,w,h,describe) { entries.push({x,y,w,h,describe}); },
      finish() {
        canvas.setAttribute("aria-valuemax",entries.length);
        update();
      }
    };
  }

  // Animate only the short response to an action, with static stops between steps.
  function illustration(card, paint) {
    const canvas = card.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    let frame = 0;
    if (!ctx) {
      card.querySelector(".demo-window").hidden = true;
      return () => {};
    }
    const inspect = inspector(card,canvas);
    ctx.scale(2,2);
    function draw(progress) {
      ctx.clearRect(0,0,400,220);
      ctx.save();
      if (progress===1) inspect.start();
      paint(ctx,progress,progress===1 ? inspect.add : null);
      if (progress===1) inspect.finish();
      ctx.restore();
    }
    return (animate=false) => {
      cancelAnimationFrame(frame);
      if (!animate || reduced.matches) return draw(1);
      const start = performance.now();
      function tick(now) {
        const t = Math.max(0,Math.min(1,(now-start)/600));
        draw(t);
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    };
  }
  function label(ctx,text,x,y,color=pearl,size=13) {
    ctx.font = size+"px Consolas, 'Liberation Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = rgb(color,.92);
    ctx.fillText(text,x,y);
  }
  function aura(ctx,x,y,color,radius) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,rgb(color,.18));
    gradient.addColorStop(1,rgb(color,0));
    ctx.fillStyle = gradient;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  function polygon(ctx,points,fill,stroke) {
    ctx.beginPath();
    points.forEach(([x,y])=>ctx.lineTo(x,y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function tile(ctx,values,x,y,size,tone,tilt,progress) {
    const rows = values.length, cols = values[0].length, step = size/rows;
    const width = cols*step;
    const high = Math.max(...values.flat().map(abs),1e-8);
    aura(ctx,x,y,tone,size*.85);
    ctx.save();
    ctx.translate(x,y);
    ctx.transform(.9,tilt,0,1,0,0);
    ctx.translate(-width/2,-size/2);
    ctx.lineWidth = .65;
    ctx.strokeStyle = rgb(tone,.52);
    ctx.fillStyle = "#0e1117";
    ctx.fillRect(-3,-3,width+6,size+6);
    ctx.strokeRect(-3,-3,width+6,size+6);
    for (let i=0;i<rows;i++) for (let j=0;j<cols;j++) {
      const v = values[i][j], a = abs(v)/high;
      const show = Math.min(1,Math.max(0,progress*2-(i+j)/(cols+rows)));
      ctx.fillStyle = rgb(v>0?tone:pearl,(.13+.87*a)*show);
      ctx.fillRect(j*step+.45,i*step+.45,step-.9,step-.9);
    }
    ctx.restore();
  }
  // A bundle of curves between each pair of active blocks.
  function flow(ctx,x,y,tx,ty,tone,t) {
    const dx = tx-x;
    for (let i=0;i<13;i++) {
      const offset = (i-6)*2.8;
      const sy=y+offset, ey=ty+offset*.7;
      const bend = sin(i*2.3)*9;
      ctx.strokeStyle=rgb(tone,i%4 ? .25 : .55);
      ctx.lineWidth = i%4 ? .52 : 1;
      ctx.beginPath();
      ctx.moveTo(x,sy);
      ctx.bezierCurveTo(x+dx*.46,sy+bend,tx-dx*.46,ey-bend,tx,ey);
      ctx.stroke();
      const v = (t+.273*i)%1, u = 1-v;
      const px = x+dx*(3*.46*u*u*v+3*.54*u*v*v+v*v*v);
      const py = sy*u*u*u+3*(sy+bend)*u*u*v+3*(ey-bend)*u*v*v+ey*v*v*v;
      ctx.fillStyle=rgb(tone,.95);
      ctx.fillRect(px,py,i%3 ? 2 : 4,1.25);
    }
  }

  function basisDemo(card) {
    let step = 0, seed = 265, model = models.sharedBasis(seed);
    const caption = card.querySelector(".demo-caption"), canvas = card.querySelector("canvas");
    function updateText() {
      const detail = [
        translate("从三个任务中提取左右共享基","Extract shared directions from three tasks"),
        translate("用预训练权重 W₀ 校准坐标","Refine the coordinates with pretrained weights W₀"),
        translate("取核心矩阵均值，重建合并权重","Average the cores and reconstruct the weights")
      ][step];
      caption.textContent = translate("示例 · ","Demo · ")+detail;
      canvas.setAttribute("aria-label",detail);
    }
    const render = illustration(card,(ctx,t,register)=>{
      const m = model;
      function matrix(name,values,x,y,size,tone,tilt) {
        tile(ctx,values,x,y,size,tone,tilt,p);
        if (!register) return;
        const rows=values.length, cols=values[0].length, width=size*cols/rows;
        register(x,y,width*.9+11,size+abs(tilt)*width+11,()=>{
          const norm = Math.hypot(...values.flat()).toFixed(2);
          return name+" · "+rows+"×"+cols+" · ‖·‖F = "+norm;
        });
      }
      const p = 1-Math.pow(1-t,3);
      const input = step===0 ? m.updates : m.cores;
      const labels = step===0 ? "ΔW" : "C";
      if (step!==1) {
        for (let i=0;i<3;i++) {
          const y=41+i*69;
          flow(ctx,83,y,184,110, i===1?pearl:red,t);
          matrix(labels+sub[i+1],input[i],58,y,46,i===1?ice:red,-.28);
          label(ctx,labels+sub[i+1],17,y+5,pearl);
        }
      }
      if (step===0) {
        flow(ctx,211,110,298,63,ice,t);
        flow(ctx,211,110,298,159,red,t);
        aura(ctx,196,110,red,75);
        ctx.fillStyle="#171921";
        ctx.fillRect(172,93,56,34);
        ctx.strokeStyle=rgb(red,.65);
        ctx.strokeRect(172,93,56,34);
        label(ctx,"SVD",200,115,pearl,15);
        for (let i=0;i<2;i++) {
          const y=63+i*96;
          matrix(i?"Uʀ":"Uʟ",i?m.right:m.left,318,y,72,i?red:ice,.32);
          label(ctx,i?"Uʀ":"Uʟ",358,y+4,i?red:ice,16);
        }
      } else if (step===1) {
        for (let i=0;i<2;i++) {
          const y=58+i*104;
          flow(ctx,78,y,169,110,ice,t);
          flow(ctx,231,110,322,y,red,t);
          matrix(i?"Uʀ":"Uʟ",i?m.right:m.left,60,y,78,ice,-.31);
          matrix(i?"Qʀ":"Qʟ",i?m.qr:m.ql,340,y,78,red,.31);
          label(ctx,i?"Uʀ":"Uʟ",22,y+6,ice,15);
          label(ctx,i?"Qʀ":"Qʟ",379,y+6,red,15);
        }
        matrix("W₀",m.weights,200,105,85,pearl,-.19);
        label(ctx,"W₀",200,49,pearl,16);
        label(ctx,"PCR",200,181,pearl);
      } else {
        flow(ctx,209,110,294,110,red,t);
        matrix("C*",m.core,190,110,56,ice,-.25);
        label(ctx,"C*",190,68,ice,16);
        label(ctx,"+ W₀",255,82,pearl);
        matrix("W merge",m.merged,329,110,92,red,.3);
        label(ctx,"W merge",329,189,pearl);
      }
    });
    buttons(card,".basis-steps button",index=>{
      step = index; updateText(); render(true);
    });
    card.querySelector(".shuffle").addEventListener("click",()=>{
      model = models.sharedBasis(++seed);
      render(true);
    });
    render();
    updateText();
    listeners.push(updateText);
  }

  function rankDemo(card) {
    const control = card.querySelector("input"), canvas = card.querySelector("canvas");
    let slopes = [.2,1.24,.64,.09,1.97,.52,.83,.31];
    let layers;
    function updateText() {
      const count = Number(control.value);
      const budget = layers.reduce((sum,row)=>sum+row.values.length,0);
      card.querySelector("output").value = count;
      card.querySelector(".demo-caption").textContent = translate(
        "示例 · 总秩 "+budget+"，裁剪 "+count+"，扩展 "+count,
        "Demo · Rank budget "+budget+" · "+count+" pruned, "+count+" added");
      canvas.setAttribute("aria-label",translate("各层的秩","Layer ranks")+" "+layers.map(x=>x.values.length).join(", "));
    }
    function slab(ctx,x,y,color,a,empty) {
      const fill = v => rgb(color,empty ? .042 : v);
      const outline = rgb(color,empty ? .43 : .7);
      ctx.lineWidth = .85;
      if (empty) ctx.setLineDash([2,2]);
      polygon(ctx,[[x-15,y],[x+9,y+4],[x+9,y+18],[x-15,y+14]],fill(.14+a*.65),outline);
      polygon(ctx,[[x+9,y+4],[x+17,y-2],[x+17,y+12],[x+9,y+18]],fill(.11+a*.42),outline);
      polygon(ctx,[[x-15,y],[x-7,y-6],[x+17,y-2],[x+9,y+4]],fill(.32+a*.68),outline);
      ctx.setLineDash([]);
    }
    const render = illustration(card,(ctx,t,register)=>{
      const p=1-Math.pow(1-t,3);
      layers.forEach((layer,i)=>{
        const x=39+46*i, y=156;
        if (register) register(x,118,40,190,()=>{
          const entropy = layer.score.toFixed(3);
          return "W"+sub[i+1]+translate(" · 谱能量熵 "," · Entropy ")+entropy+" · r 4 → "+layer.values.length;
        });
        const color = layer.delta===1 ? ice : layer.delta===-1 ? red : pearl;
        if (layer.delta) aura(ctx,x,123,color,57);
        for (let j=0;j<Math.max(4,layer.values.length);j++) {
          const value = layer.values[j];
          const yy = y-24*j-(1-p)*(j+1)*5;
          const pruned = value === undefined;
          const added = value === 0;
          if (pruned || added) {
            slab(ctx,x,yy,color,0,true);
            label(ctx,added?"0":"×",x-3,yy+13,color,13);
          } else slab(ctx,x,yy,color,Math.sqrt(value),false);
        }
        label(ctx,"W"+sub[i+1],x,204,pearl,13);
        label(ctx,String(layer.values.length),x, y-24*(Math.max(4,layer.values.length)-1)-17,color,15);
      });
      label(ctx,"Σr = 32",49,17,ice,13);
    });
    function update(animate) {
      const spectra = slopes.map(slope=>[0,1,2,3].map(i=>Math.exp(-i*slope)));
      layers = models.allocate(spectra,Number(control.value));
      updateText();
      render(animate);
    }
    card.querySelector(".shuffle").addEventListener("click",()=>{
      for (let i=slopes.length-1;i>0;i--) {
        const j = Math.floor(Math.random()*(i+1));
        [slopes[i],slopes[j]]=[slopes[j],slopes[i]];
      }
      update(true);
    });
    control.addEventListener("input",()=>update(false));
    update(false);
    listeners.push(updateText);
  }

  function ticketDemo(card) {
    const tickets = Array.from(card.querySelectorAll(".ticket"));
    const action = card.querySelector("[data-ticket-action]");
    const states = [0,1,2];
    let active = 0;
    function paint() {
      const statuses = [
        translate("待接单","Open"), translate("进行中","Active"), translate("已完成","Done")
      ];
      tickets.forEach((ticket,i)=>{
        ticket.dataset.state = states[i];
        ticket.setAttribute("aria-pressed",String(i===active));
        ticket.querySelector(".ticket-state").textContent = statuses[states[i]];
      });
      const count = states.filter(state=>state===2).length;
      card.querySelector(".ticket-count").textContent = count+" / 3 "+translate("完成","done");
      action.textContent = [translate("接单","Claim"),translate("完成","Finish"),translate("重开","Reopen")][states[active]];
      const title = tickets[active].querySelector(".lang-"+root.dataset.lang).textContent;
      card.querySelector(".demo-caption").textContent = translate("本地演示 · ","Local demo · ")+title+" · "+statuses[states[active]];
    }
    buttons(card,".ticket",index=>{ active = index; paint(); });
    action.addEventListener("click",()=>{
      states[active] = (states[active]+1)%3;
      paint();
    });
    card.querySelector("[data-ticket-reset]").addEventListener("click",()=>{
      states.splice(0,3,0,1,2);
      active = 0;
      paint();
    });
    paint();
    listeners.push(paint);
  }
  const demos = {basis:basisDemo, rank:rankDemo, media:ticketDemo};
  for (const card of document.querySelectorAll("[data-demo]")) demos[card.dataset.demo](card);
  new MutationObserver(()=>listeners.forEach(fn=>fn())).observe(root,{attributeFilter:["data-lang"]});
})();
