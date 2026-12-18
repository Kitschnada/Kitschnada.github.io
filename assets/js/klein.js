/* A classical Klein bottle. The join at the crown reverses the circular
   parameter. The self-intersection through the shoulder is intentional. */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const { sin, cos, hypot } = Math;

  function profile() {
    const rings = [];
    // Revolve the outer shoulder, foot and returning inner wall. For the
    // neck, transport the normal to the centreline instead of revolving it.
    function bezier(steps, a, b, c, d, neck) {
      for (let i = 0; i < steps; i++) {
        const t = i / steps, u = 1 - t;
        const at = k => u*u*u*a[k] + 3*u*u*t*b[k] + 3*u*t*t*c[k] + t*t*t*d[k];
        if (neck) {
          const tangent = k => u*u*(b[k]-a[k]) + 2*u*t*(c[k]-b[k]) + t*t*(d[k]-c[k]);
          const dx = tangent(0), dy = tangent(1), r = .295;
          const scale = r / hypot(dx, dy);
          rings.push([at(0), at(1), dy*scale, -dx*scale, r]);
        } else {
          rings.push([0, at(1), at(0), 0, at(0)]);
        }
      }
    }
    bezier(64, [.295,1.05], [.295,.22], [1.075,.07], [1.075,-.72]);
    bezier(48, [1.075,-.72], [1.075,-1.63], [.295,-1.60], [.295,-.82]);
    bezier(38, [0,-.82], [0,-.17], [.45,-.15], [.92,.04], true);
    bezier(32, [.92,.04], [1.43,.246], [1.50,.44], [1.50,1.05], true);
    bezier(32, [1.5,1.05], [1.5,1.465], [1.165,1.8], [.75,1.8], true);
    bezier(32, [.75,1.8], [.335,1.8], [0,1.465], [0,1.05], true);
    rings.push([0,1.05,-.295,0,.295]);
    return rings;
  }

  function geometry() {
    const rings = profile(), rows = rings.length - 1, columns = 112;
    const data = new Float32Array((rows + 1)*(columns + 1)*8);
    const triangles = new Uint16Array(rows*columns*6);
    let p = 0, t = 0;
    for (let i = 0; i <= rows; i++) {
      const ring = rings[i], prev = rings[i-1] || rings[rows-1], next = rings[i+1] || rings[1];
      for (let j = 0; j <= columns; j++) {
        const angle = TAU*j/columns, u = cos(angle), v = sin(angle);
        const x = ring[0] + ring[2]*u - .27, y = ring[1] + ring[3]*u - .19, z = ring[4]*v;
        // Derivatives in the meridional and circular directions.
        const a = next[0]-prev[0] + (next[2]*(i === rows ? -1 : 1)-prev[2]*(i === 0 ? -1 : 1))*u;
        const b = next[1]-prev[1] + (next[3]*(i === rows ? -1 : 1)-prev[3]*(i === 0 ? -1 : 1))*u;
        const c = (next[4]-prev[4])*v;
        const d = -ring[2]*v, e = -ring[3]*v, f = ring[4]*u;
        const nx = b*f-c*e, ny = c*d-a*f, nz = a*e-b*d;
        const inv = 1 / hypot(nx, ny, nz);
        data.set([x,y,z, nx*inv,ny*inv,nz*inv, i/rows,j/columns],p);
        p += 8;
        if (i !== rows && j !== columns) {
          const idx = i*(columns+1)+j, below = idx+columns+1;
          triangles.set([idx,below,idx+1, idx+1,below,below+1],t);
          t += 6;
        }
      }
    }
    return {data, triangles, rows, columns};
  }

  function rotation(x, y, z) {
    const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z);
    return [
      c*e-b*d*f, c*f+b*d*e, -a*d,
      -a*f, a*e, b,
      d*e+b*c*f, d*f-b*c*e, a*c
    ];
  }

  const vertex = `
    attribute vec3 pos, normal;
    attribute vec2 uv;
    uniform mat3 rot;
    uniform vec2 scale;
    uniform float pointSize;
    varying vec3 n, p;
    varying vec2 coord;
    varying float section;
    void main() {
      p = rot * pos;
      n = rot * normal;
      coord = uv;
      section = pos.z;
      float w = 1.0 - p.z / 9.0;
      gl_Position = vec4(p.xy * scale, -p.z * .21, w);
      gl_PointSize = pointSize/w;
    }`;

  const fragment = `
    #ifdef GL_OES_standard_derivatives
      #extension GL_OES_standard_derivatives : enable
    #endif
    precision highp float;
    varying vec3 p, n;
    varying vec2 coord;
    varying float section;
    uniform float time, cut, layer, light;
    uniform vec3 cursor;
    uniform int mode;
    uniform vec3 ember;
    const vec3 frost = vec3(.74, .9, 1.);

    float stripe(float x, float w) {
      return 1.0 - smoothstep(w*.18, w, abs(x));
    }
    float grid(float v) {
      #ifdef GL_OES_standard_derivatives
        float width = max(.001, fwidth(v));
      #else
        float width = .082;
      #endif
      return (1. - smoothstep(.05, .86, abs(fract(v+.5)-.5)/width)) * (1.-smoothstep(.38,1.6,width));
    }

    // Softboxes, narrow strip lights and a warm horizon reflected in the glass.
    vec3 studio(vec3 r, float phase) {
      float a = r.x + .38*r.y - .14*r.z;
      float b = r.y - .12*r.x + .07*sin(4.*r.z+phase);
      float key = stripe(a+.55,.28) * smoothstep(-.82,.2,r.y);
      float fill = stripe(b-.58,.25) * (.4 + .6*smoothstep(-.35,.6,r.z));
      float warm = stripe(b+.48,.24) * (.6 + .4*sin(r.x*4.+phase));
      float strip = stripe(a-.65,.083) + stripe(b+.86,.06) + stripe(b-.81,.033);
      vec3 metal = mix(vec3(.10,.14,.21),vec3(.43,.50,.6),.5+.5*r.y);
      metal *= .34 + .46*stripe(r.z,.5);
      metal += frost*(key*.8 + fill*.7 + .24*stripe(a+.18,.11));
      metal += vec3(1.,.98,.94) * (.86*strip + .63*stripe(a+.46,.028));
      metal += ember * (warm + .74*stripe(a-.88,.18));
      metal += mix(ember,vec3(1.),.27)*stripe(b+.47,.028);
      return metal;
    }

    void main() {
      if (section > cut) discard;
      if (layer < 0.) { gl_FragColor = vec4(0.); return; }
      vec3 N = normalize(n);
      vec3 eye = normalize(vec3(0.,0.,9.)-p);
      if (dot(N,eye)<0.) N = -N;
      float rim = 1.-max(0.,dot(N,eye));
      float f = rim*rim;
      float flash = cursor.z * (1.-smoothstep(.0,1.10,length(cursor.xy-p.xy/(1.-p.z/9.))));
      float flow = coord.x - time*.0625;
      float wave = stripe(fract(flow+.5)-.5,.026);
      float ring = stripe(cut-section,.016);
      float side = .5+.5*sin(6.283185*coord.y);
      float pulse = smoothstep(.62,.96,sin(12.566*flow+side));
      vec3 edge = mix(frost,ember, smoothstep(-.2,.52, .55*p.x-.29*p.y+.42*N.y+.45*p.z));
      float depth = .74+.2*p.z;
      vec3 color;
      float alpha;
      if (mode == 2) {
        float point = 1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
        float glitter = .5+.5*sin(1315.*coord.y+58.*coord.x+time);
        color = mix(edge,vec3(1.),.25*glitter);
        color *= point*(.17 + .46*f + .55*wave + .24*glitter + .36*flash)*depth;
        color += ember*(ring + .32*pulse)*point;
        alpha = .65*point;
      } else if (mode == 1) {
        float lines = max(grid(coord.x*64.),grid(coord.y*24.));
        float bright = grid(coord.x*16.);
        color = mix(frost,ember,.3+.65*pulse)*lines *(.46+.38*f+.6*flash);
        color += edge*(.38*bright+.17*f) + ember*(ring + wave*lines);
        color *= 1.25*depth;
        alpha = .28+.66*lines;
      } else {
        vec3 r = reflect(-eye,N);
        float phase = .31*time;
        vec3 silver = studio(r,phase);
        vec3 refraction = studio(refract(-eye,N,.64)*vec3(1.,-1.,1.),phase);
        // Fine engraved contours follow the actual parametric surface.
        float engraving = grid(coord.y*92.);
        float grooves = grid(coord.x*168.);
        float silk = .42 + .58*sin(6.283185*coord.y + 10.*sin(6.283185*coord.x));
        vec3 iridescence = .5+.5*cos(9.*rim + r.y*3. + vec3(0.,2.1,4.2));
        color = vec3(.012,.019,.03) + silver*(.23+f*1.1) + refraction*.074;
        color += (.09*iridescence+.24*edge)*rim;
        color += frost*.14*engraving*(.45+.55*silk) + .085*grooves*edge;
        color += (.75*edge + vec3(.22))*pow(rim,7.);
        color += ember*(.28*wave+.20*pulse)*(.55*engraving+.28);
        color += (.24*silver + edge*.42 + .36*engraving)*flash;
        color += (ember+.5)*ring;
        alpha = .18 + .76*f;
        float inner = smoothstep(.39,.465,coord.x) * (1.-smoothstep(.61,.69,coord.x));
        color += ember * inner * (.21+.37*rim+.45*grooves);
        color += frost * .32 * engraving * grooves;
        color += (ember + vec3(.25)) * .42*stripe(fract(6.*coord.y+.5)-.5,.013);
        color *= .84+.09*p.z;
      }
      if (layer > .5) {
        color *= mode == 1 ? .47 : .61;
        alpha *= .35;
      }
      if (light > .5) {
        color *= .74;
        if (mode == 0) alpha = layer > .5 ? .36 : .72+.26*f;
      }
      gl_FragColor = vec4(color,alpha);
    }`;

  function renderer(gl, shape) {
    const shader = (type, source) => {
      const handle = gl.createShader(type);
      gl.shaderSource(handle, source);
      gl.compileShader(handle);
      if (!gl.getShaderParameter(handle, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(handle));
      return handle;
    };
    gl.getExtension("OES_standard_derivatives");
    const program = gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u = {};
    for (const name of ["rot","scale","mode","pointSize","cursor","cut","time","layer","light","ember"]) u[name] = gl.getUniformLocation(program,name);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,shape.data,gl.STATIC_DRAW);
    for (const [name, size, offset] of [["pos",3,0],["normal",3,12],["uv",2,24]]) {
      const attr = gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr,size,gl.FLOAT,false,32,offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,shape.triangles,gl.STATIC_DRAW);
    gl.clearColor(0,0,0,0);
    gl.enable(gl.BLEND);
    const draw = () => gl.drawElements(gl.TRIANGLES,shape.triangles.length,gl.UNSIGNED_SHORT,0);
    return function render(s) {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      gl.viewport(0,0,w,h);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(u.rot,false,s.rot);
      gl.uniform2f(u.scale,s.scale/w,s.scale/h);
      gl.uniform1i(u.mode,s.mode);
      gl.uniform1f(u.pointSize,Math.max(1.65,s.scale*.011));
      gl.uniform1f(u.cut,s.cut);
      gl.uniform1f(u.time,s.time);
      gl.uniform1f(u.light,s.light);
      gl.uniform3fv(u.ember,s.ember);
      gl.uniform3fv(u.cursor,s.cursor);
      gl.blendFunc(gl.ONE,gl.ONE);
      if (s.mode === 2) {
        gl.disable(gl.DEPTH_TEST);
        gl.uniform1f(u.layer,0);
        gl.drawArrays(gl.POINTS,0,shape.data.length/8);
      } else {
        // Resolve depth before compositing the folded glass. Winding alone
        // cannot distinguish the two sides of a non-orientable surface.
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.colorMask(false,false,false,false);
        gl.uniform1f(u.layer,-1);
        draw();
        gl.colorMask(true,true,true,true);
        gl.depthMask(false);
        gl.depthFunc(gl.GREATER);
        gl.uniform1f(u.layer,1);
        draw();
        gl.depthFunc(gl.EQUAL);
        gl.uniform1f(u.layer,0);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        draw();
      }
    };
  }

  // Software rendering stays interactive on browsers without WebGL.
  function wireframe(ctx, shape) {
    const {data, columns, rows} = shape;
    return function (s) {
      const {width:w,height:h} = ctx.canvas, m = s.rot;
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.translate(w/2,h/2);
      ctx.lineWidth = Math.max(.8,w/900);
      const point = (i,j) => {
        const k = (i*(columns+1)+j)*8, x=data[k], y=data[k+1], z=data[k+2];
        if (z > s.cut) return null;
        const size = .5*s.scale / (1-(m[2]*x+m[5]*y+m[8]*z)/9);
        return [size*(m[0]*x+m[3]*y+m[6]*z),-size*(m[1]*x+m[4]*y+m[7]*z)];
      };
      function trace(end, step, sample) {
        let move = true;
        ctx.beginPath();
        for (let i=0; i<=end; i+=step) {
          const p = sample(i);
          if (!p) { move = true; continue; }
          if (s.mode === 2) ctx.fillRect(p[0],p[1],ctx.lineWidth*1.65,ctx.lineWidth*1.65);
          else if (move) ctx.moveTo(p[0],p[1]);
          else ctx.lineTo(p[0],p[1]);
          move = false;
        }
        ctx.stroke();
      }
      const cool = s.light ? "rgba(24,48,70,.52)" : "rgba(194,220,246,.54)";
      const warm = "rgba("+s.ember.map(x=>Math.round(255*x)).join(",")+",.78)";
      for (let i=0; i<=rows; i+=s.mode===1 ? 6 : 2) {
        ctx.fillStyle = ctx.strokeStyle = sin(TAU*i/rows-s.time)>.4 ? warm : cool;
        trace(columns,2,j=>point(i,j));
      }
      if (s.mode !== 2) {
        ctx.strokeStyle = cool;
        for (let j=0; j<columns; j+=s.mode===1 ? 4 : 8) trace(rows,2,i=>point(i,j));
      }
      ctx.restore();
    };
  }

  window.KleinSurface = {geometry,rotation,renderer,wireframe};
})();
