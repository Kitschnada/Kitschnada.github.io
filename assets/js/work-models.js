/* Small synthetic examples for the two Figure 1 studies. No user data,
   network access, training checkpoints or benchmark scores are involved. */
(function (scope) {
  "use strict";
  const list = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  const matrix = (m, n, fn) => list(m, i => list(n, j => fn(i,j)));
  const transpose = a => matrix(a[0].length, a.length, (i,j) => a[j][i]);
  const multiply = (a,b) => matrix(a.length,b[0].length,(i,j) =>
    a[i].reduce((v,x,k) => v + x*b[k][j],0));
  const sum = (matrices, factor = 1) =>
    matrix(matrices[0].length,matrices[0][0].length,(i,j) =>
      factor*matrices.reduce((v,a) => v + a[i][j],0));
  const gram = a => multiply(a,transpose(a));

  // Jacobi rotations on a real symmetric Gram matrix, largest values first.
  // Only the 8x8 and 3x3 matrices in this illustration pass through here.
  function support(gramMatrix, count) {
    const n = gramMatrix.length;
    const a = gramMatrix.map(row => row.slice());
    const u = matrix(n,n,(i,j)=>Number(i === j));
    for (let sweep=0; sweep<20; sweep++) {
      let changed = false;
      for (let i=0; i<n; i++) for (let j=i+1; j<n; j++) {
        if (Math.abs(a[i][j]) < 1e-12) continue;
        const theta = .5 * Math.atan2(2*a[i][j], a[i][i]-a[j][j]);
        const c = Math.cos(theta), s = Math.sin(theta);
        const rotate = v => {
          const x = v[i], y = v[j];
          v[i] = c*x+s*y;
          v[j] = c*y-s*x;
        };
        a.forEach(rotate);
        u.forEach(rotate);
        for (let k=0; k<n; k++) {
          const x = a[i][k], y = a[j][k];
          a[i][k] = c*x+s*y;
          a[j][k] = c*y-s*x;
        }
        changed = true;
      }
      if (!changed) break;
    }
    const order = list(n,i=>i).sort((i,j)=>a[j][j]-a[i][i]).slice(0,count);
    return {basis:u.map(row=>order.map(i=>row[i])), sigma:order.map(i=>Math.sqrt(Math.max(0,a[i][i])))};
  }

  // PGSB, arXiv:2610.14558, Figure 1 and Algorithm 1. Each task is rank one.
  function sharedBasis(seed) {
    const n = 8, tasks = 3;
    const signal = () => {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      return seed / 2147483648 - 1;
    };
    const weights = matrix(n,n,signal);
    const updates = list(tasks, () => multiply(matrix(n,1,signal),matrix(1,n,signal)));
    const left = support(sum(updates.map(gram)),tasks);
    const right = support(sum(updates.map(x=>gram(transpose(x)))),tasks);
    const project = (l,w,r) => multiply(transpose(l),multiply(w,r));
    const g = project(left.basis,weights,right.basis);
    const t = matrix(tasks,tasks,(i,j)=>left.sigma[i]*g[i][j]*right.sigma[j]);
    const {basis:ol,sigma} = support(gram(t),tasks);
    const or = multiply(transpose(t),ol).map(row=>row.map((v,j)=>v/Math.max(sigma[j],1e-12)));
    const ql = multiply(left.basis,ol), qr = multiply(right.basis,or);
    const cores = updates.map(update=>project(ql,update,qr));
    // The demo uses a simple mean as its downstream merge operator.
    const core = sum(cores,1/tasks);
    const merged = sum([weights,multiply(ql,multiply(core,transpose(qr)))]);
    return {weights,updates,left:left.basis,right:right.basis,t,ql,qr,cores,core,merged};
  }

  // FlexLoRA, arXiv:2601.22905, equation (3). Apply a single reallocation
  // to the original spectra each time, keeping the global budget fixed.
  function entropy(values) {
    const energy = values.reduce((total,v)=>total+v*v,0);
    if (values.length < 2 || !energy) return 0;
    return values.reduce((total,v)=>{
      const s = v*v/energy;
      return s ? total - s*Math.log(s) : total;
    },0)/Math.log(values.length);
  }

  function allocate(spectra, transfers) {
    const result = spectra.map((values,index)=>({
      index, score:entropy(values), values:values.slice(), delta:0
    }));
    const order = result.slice().sort((a,b)=>a.score-b.score);
    const count = Math.min(transfers,Math.floor(order.length/2));
    for (let i=0; i<count; i++) {
      const low = order[i], high = order[order.length-i-1];
      if (low.values.length <= 1) continue;
      low.values.splice(low.values.indexOf(Math.min(...low.values)),1);
      low.delta = -1;
      high.values.push(0);
      high.delta = 1;
    }
    return result;
  }
  scope.WorkModels = {sharedBasis,entropy,allocate};
})(typeof window !== "undefined" ? window : module.exports);
