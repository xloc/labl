import bootstrap from "virtual:label-bootstrap";
import runtime from "virtual:label-runtime";

export interface RuntimeOptions {
  entry: string;
  registry: Record<string, string>;
  width: number;
  height: number;
}

export interface SandboxInput extends RuntimeOptions {
  modules: Record<string, string>;
}

export interface Snapshot {
  labels: { xml: string; name: string; rotate: number }[];
  classes: string[];
}

export type SandboxResult = Snapshot | { error: string };

// No same-origin, Bluetooth, storage, forms or top navigation permissions.
// Only the child imports user modules. The host accepts snapshots, never commands.
const documentSource = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; worker-src 'none'">
<div id="stage"></div>
<script>${bootstrap}</script>`;

export function mountSandbox(
  compiled: SandboxInput,
  onResult: (snapshot: Snapshot) => void,
  onError: (error: Error) => void,
) {
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("allow", "bluetooth 'none'");
  frame.srcdoc = documentSource;
  const timeout = setTimeout(
    () => onError(Error("Vue preview timed out. Check the active component.")),
    10000,
  );
  function receive(event: MessageEvent<SandboxResult>) {
    if (event.source !== frame.contentWindow || event.origin !== "null") return;
    const data = event.data;
    if (!data || typeof data !== "object") return;
    if ("error" in data && typeof data.error === "string") {
      clearTimeout(timeout);
      onError(Error(data.error));
    } else if ("labels" in data && Array.isArray(data.labels) && Array.isArray(data.classes)) {
      clearTimeout(timeout);
      onResult(data);
    }
  }
  window.addEventListener("message", receive);
  frame.addEventListener(
    "load",
    () => frame.contentWindow?.postMessage({ ...compiled, runtime }, "*"),
    { once: true },
  );
  document.body.append(frame);
  return () => {
    clearTimeout(timeout);
    window.removeEventListener("message", receive);
    frame.remove();
  };
}
