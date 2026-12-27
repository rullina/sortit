import {views, vp, path} from './common.js';

const attributes={alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false};
const keys=Object.keys(views);
function dispose(renderer) {
  try { renderer?.dispose(); }
  catch (error) { console.warn('Renderer cleanup failed', error); }
}

// Recovery lab only. A restore event proves nothing about the framebuffer.
// Retain the five original poses so keyboard navigation still works during loss.
function pixels(gl) {
  if(gl.drawingBufferWidth!==960 || gl.drawingBufferHeight!==540)throw Error('Wrong buffer size');
  const bytes=new Uint8Array(960*540*4);
  gl.readPixels(0,0,960,540,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  const words=new Uint32Array(bytes.buffer);
  if(gl.getError()!==gl.NO_ERROR || gl.isContextLost() || !words.some(x=>x!==words[0]))
    throw Error('Unreadable or blank frame');
  return words;
}
function equal(a,b) {
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
  return true;
}

export function recovery({canvas,data,load,initial,notify}) {
  let mode='loading', view=initial, verification=null, error=null, info=null;
  let generation=1, restores=0, epoch=0, timer, route, renderer, gl, canRestore;
  const references=new Map();

  function update(next,reason=null) {
    mode=next;
    error=reason;
    if(next!=='ready')verification=null;
    notify({mode,view,error,running:!!route});
  }
  function cancel(reason) {
    if(!route)return;
    cancelAnimationFrame(route.id);
    route.resolve({cancelled:true,reason});
    route=null;
  }
  function stop(next,reason) {
    ++epoch;
    clearTimeout(timer);
    cancel(reason);
    const old=renderer;
    renderer=null;
    info=null;
    update(next,reason);
    dispose(old);
  }
  function lost() {
    if(mode!=='ready' && mode!=='loading')return;
    // A still-pending create may own the old GL. Never construct over it.
    canRestore=mode==='ready';
    stop('lost','WebGL2 context lost');
  }
  function fail(e) {
    if(gl?.isContextLost())lost();
    else stop('fallback',e?.message||'3D unavailable');
  }
  function draw(matrix) {
    if(!renderer || gl.isContextLost())throw Error('Renderer unavailable');
    renderer.draw(matrix);
    if(gl.isContextLost())throw Error('Context lost');
  }
  function stable() {
    draw(vp(views[view]));
    const current=pixels(gl);
    if(!equal(current,references.get(view)))throw Error('Restored pixels do not match');
    verification={view,matched:true,generation,restores};
  }
  function show(key) {
    cancel('View requested');
    if(Object.hasOwn(views,key))view=key;
    if(mode==='ready'){
      try { stable(); }
      catch(e){fail(e);return;}
    }
    update(mode,error);
  }
  // The path is diagnostic. Do not use these runs as performance evidence.
  function measure() {
    cancel('Replaced by new route');
    if(mode!=='ready')return Promise.resolve({cancelled:true,reason:mode});
    return new Promise(resolve=>{
      const current=route={resolve};
      let i=-30;
      verification=null;
      update('ready');
      function frame() {
        if(route!==current || mode!=='ready')return;
        try {
          if(i<path.length){
            draw(path[i<0?30+i:i]);
            i++;
            current.id=requestAnimationFrame(frame);
          } else {
            stable();
            route=null;
            update('ready');
            resolve({cancelled:false});
          }
        } catch(e) { fail(e); }
      }
      current.id=requestAnimationFrame(frame);
    });
  }

  async function open() {
    const token=++epoch;
    update('loading');
    timer=setTimeout(()=>{
      if(epoch===token)stop('fallback','Renderer did not start');
    },15000);
    try {
      gl=canvas.getContext('webgl2',attributes);
      if(!gl)throw Error('WebGL2 unavailable');
      const {create}=await load();
      if(token!==epoch)return;
      if(gl.isContextLost()){lost();return;}
      const created=await create(canvas,data);
      if(token!==epoch){dispose(created);return;}
      renderer=created;
      if(!references.size){
        const samples=new Map();
        for(const key of keys){
          draw(vp(views[key]));
          const sample=pixels(gl);
          for(const other of samples.values())if(equal(other,sample))throw Error('Camera did not move');
          samples.set(key,sample);
        }
        for(const [key,sample] of samples)references.set(key,sample);
      }
      stable();
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      info={renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',
        attrs:gl.getContextAttributes(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],state:data.state};
      clearTimeout(timer);
      update('ready');
    } catch(e){if(token===epoch)fail(e);}
  }
  function bind(target) {
    target.addEventListener('webglcontextlost',event=>{
      if(target!==canvas || mode==='fallback' || !gl?.isContextLost())return;
      event.preventDefault();
      gl.getError(); // Consume this generation's CONTEXT_LOST_WEBGL.
      lost();
    });
    target.addEventListener('webglcontextrestored',()=>{
      if(target!==canvas || mode!=='lost' || gl?.isContextLost())return;
      ++restores;
      if(!canRestore)stop('fallback','Interrupted during setup. Retry on a fresh canvas.');
      else open();
    });
  }
  function retry() {
    if(mode!=='lost'&&mode!=='fallback')return;
    const replacement=document.createElement('canvas');
    replacement.width=960; replacement.height=540;
    replacement.setAttribute('aria-label','Synthetic room');
    canvas.replaceWith(replacement);
    canvas=replacement;
    gl=null;
    ++generation;
    bind(canvas);
    return open();
  }
  bind(canvas);
  return {
    get mode(){return mode;},get view(){return view;},get info(){return info;},
    get error(){return error;},get running(){return !!route;},get generation(){return generation;},
    get restores(){return restores;},get verification(){return verification;},
    state:data.state, show, measure, retry,
    start(flat){return flat?stop('fallback','Forced flat'):open();},
    close(){stop('fallback','Renderer closed');references.clear();}
  };
}
