import runtime from "virtual:label-runtime";

// No same-origin, Bluetooth, storage, forms or top navigation permissions.
// Only the child imports user modules. The host accepts snapshots, never commands.
const documentSource = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; worker-src 'none'">
<div id="stage"></div>
<script>
addEventListener('message',async ({data})=>{
 try{
 const {runtime,modules,...options}=data
 const url=code=>URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 const imports={vue:url(runtime)}
 for(const [name,code] of Object.entries(modules))imports[name.startsWith('template/')?name:'file/'+name]=url(code)
 const map=document.createElement('script')
 map.type='importmap'
 map.textContent=JSON.stringify({imports})
 document.head.append(map)
 const vue=await import('vue')
 await vue.start(options)
 }catch(e){parent.postMessage({error:e.message},'*')}
},{once:true})
</script>`;

export function mountSandbox(compiled, onResult, onError) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("allow", "bluetooth 'none'");
  frame.srcdoc = documentSource;
  const timeout = setTimeout(
    () => onError(Error("Vue preview timed out. Check the active component.")),
    10000,
  );
  function receive(event) {
    if (event.source !== frame.contentWindow || event.origin !== "null") return;
    clearTimeout(timeout);
    const data = event.data;
    if (typeof data?.error === "string") onError(Error(data.error));
    else if (Array.isArray(data?.labels) && Array.isArray(data.classes)) onResult(data);
  }
  window.addEventListener("message", receive);
  frame.addEventListener(
    "load",
    () => frame.contentWindow.postMessage({ ...compiled, runtime }, "*"),
    { once: true },
  );
  document.body.append(frame);
  return () => {
    clearTimeout(timeout);
    window.removeEventListener("message", receive);
    frame.remove();
  };
}
