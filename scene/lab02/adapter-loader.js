// Babylon 7.54.3 probes localStorage.test destructively during UMD startup.
// Give only this trusted, pinned library a private realm without storage.
// This addresses the specific probe. Same-origin frames are not a sandbox.
let runtime;
export function denyStorage(realm){
  Object.defineProperty(realm,'localStorage',{value:undefined,configurable:true});
  if(realm.localStorage!==undefined)throw Error('Could not isolate storage');
}
async function loadBabylon(){
  const frame=document.createElement('iframe');
  frame.hidden=true;
  frame.title='Local renderer runtime';
  document.body.append(frame);
  try {
    const realm=frame.contentWindow;
    denyStorage(realm);
    await new Promise((resolve,reject)=>{
      const script=realm.document.createElement('script');
      script.src=new URL('/vendor/babylon/babylon.js',location.href).href;
      const timeout=setTimeout(()=>reject(Error('Local Babylon.js timed out')),10000);
      script.onload=()=>{clearTimeout(timeout);resolve();};
      script.onerror=()=>{clearTimeout(timeout);reject(Error('Missing local Babylon.js'));};
      realm.document.head.append(script);
    });
    if(realm.BABYLON?.Engine.Version!=='7.54.3')throw Error('Unexpected Babylon version');
    return realm.BABYLON;
  } catch(e){
    frame.remove();
    throw e;
  }
}
export async function loadAdapter(engine){
  if(engine==='babylon'){
    runtime??=loadBabylon().catch(e=>{runtime=null;throw e;});
    globalThis.BABYLON=await runtime;
  }
  return import('/'+engine+'/adapter.js');
}
