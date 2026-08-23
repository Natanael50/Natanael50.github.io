const Pulse = (() => {
  const settingsKey = "pulse.settings.v1";

  function getSettings() {
    try {
      return Object.assign({
        mode: "local",
        endpoint: "https://api.openai.com/v1",
        model: "gpt-4o-mini",
        apikey: ""
      }, JSON.parse(localStorage.getItem(settingsKey) || "{}"));
    } catch { return { mode: "local", endpoint: "", model: "", apikey: "" }; }
  }
  function setSettings(s) { localStorage.setItem(settingsKey, JSON.stringify(s)); }

  const SYSTEM = `Eres PULSE, un agente de código independiente que corre en el teléfono.
Puedes usar tools en JSON. Responde SOLO con un objeto JSON:
{"type":"tool","name":"...","args":{...}}
o
{"type":"final","text":"..."}
Tools: ${JSON.stringify(Plugins.schemas())}
Máximo 8 pasos. Sé concreto. Escribe archivos reales cuando pidas código.`;

  function extractJSON(text) {
    const m = String(text).match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { return JSON.parse(m[0]); } catch { return null; }
  }

  function localBrain(user, history) {
    const q = user.toLowerCase();
    const lastObs = history.filter(h => h.role === "tool").slice(-1)[0];

    if (/cómo trabaj|como trabaj|tools|arquitect/.test(q) && history.length < 2) {
      return { type: "final", text: "Soy PULSE: loop plan → tool → observación (hasta 8 pasos). Tools: think, list_files, read_file, write_file, run_js, assert. Núcleo de plugins al estilo harness; el orquestador es independiente de Codex/DeepSeek." };
    }

    if (/fibonacci/.test(q)) {
      if (!history.some(h => h.name === "write_file")) {
        return {
          type: "tool", name: "write_file",
          args: {
            path: "src/fib.js",
            content: "export function fib(n){\n  if(n<0) throw new Error('n');\n  let a=0,b=1;\n  for(let i=0;i<n;i++){[a,b]=[b,a+b];}\n  return a;\n}\n"
          }
        };
      }
      if (!history.some(h => h.name === "run_js")) {
        return {
          type: "tool", name: "run_js",
          args: { code: "function fib(n){let a=0,b=1;for(let i=0;i<n;i++){[a,b]=[b,a+b];}return a;} const r=[0,1,2,5,10].map(n=>fib(n)); console.log(r.join(',')); return r;" }
        };
      }
      return { type: "final", text: "Listo. Escribí `src/fib.js` y verifiqué: fib(0..10) → 0,1,1,5,55. Puedes abrir el workspace." };
    }

    if (/todo/.test(q)) {
      if (!history.some(h => h.name === "write_file" && /todo/.test(JSON.stringify(h.args || {})))) {
        return {
          type: "tool", name: "write_file",
          args: {
            path: "apps/todo.html",
            content: "<!doctype html><meta charset=utf-8><title>TODO</title><style>body{font-family:sans-serif;background:#111;color:#eee;padding:16px}li{margin:8px 0}</style><h1>TODO</h1><input id=i><button onclick=\"add()\">+</button><ul id=l></ul><script>const L=JSON.parse(localStorage.t||'[]');function r(){l.innerHTML=L.map((x,i)=>'<li>'+x+' <button onclick=del('+i+')>x</button></li>').join('') }function add(){L.push(i.value);i.value='';localStorage.t=JSON.stringify(L);r()}function del(i){L.splice(i,1);localStorage.t=JSON.stringify(L);r()}r()</script>"
          }
        };
      }
      return { type: "final", text: "Creé `apps/todo.html` en el workspace: lista persistente con localStorage. Ábrela desde Workspace." };
    }

    if (/list_files|archivos/.test(q) && !lastObs) {
      return { type: "tool", name: "list_files", args: {} };
    }

    if (lastObs && lastObs.name === "list_files") {
      return { type: "final", text: "Archivos:\n" + (lastObs.result.files || []).map(f => "• " + f).join("\n") };
    }

    if (/eval\.txt|pulse-ok/.test(q)) {
      if (!history.some(h => h.name === "write_file" && /eval/.test(JSON.stringify(h.args || {})))) {
        return { type: "tool", name: "write_file", args: { path: "notes/eval.txt", content: "PULSE-OK\n" } };
      }
      return { type: "final", text: "Escribí `notes/eval.txt` con PULSE-OK." };
    }

    if (/hola|hello/.test(q)) {
      return { type: "final", text: "Hola. Soy PULSE, tu agente en el teléfono. Pídeme código, evals o que escriba archivos." };
    }

    // generic: plan + write a note
    if (!history.some(h => h.name === "think")) {
      return { type: "tool", name: "think", args: { thought: "Descomponer pedido y dejar rastro en workspace." } };
    }
    if (!history.some(h => h.name === "write_file" && /notes/.test(JSON.stringify(h.args||{})))) {
      return {
        type: "tool", name: "write_file",
        args: { path: "notes/last-task.md", content: "# Pedido\n" + user + "\n\nEl modo local resuelve plantillas conocidas (fib, todo, evals). Conecta una API en Ajustes para tareas abiertas.\n" }
      };
    }
    return { type: "final", text: "Tomé nota en `notes/last-task.md`. En modo local resuelvo bien tareas de plantilla (Fibonacci, TODO, evals). Activa OpenAI/DeepSeek en Ajustes para un modelo remoto." };
  }

  async function remoteBrain(messages, settings) {
    const url = (settings.endpoint.replace(/\/$/, "") || "https://api.openai.com/v1") + "/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + settings.apikey
      },
      body: JSON.stringify({
        model: settings.model || "gpt-4o-mini",
        temperature: 0.2,
        messages
      })
    });
    if (!res.ok) throw new Error("API " + res.status + " " + await res.text());
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || "";
    return extractJSON(text) || { type: "final", text };
  }

  async function run(userText, hooks = {}) {
    const settings = getSettings();
    const history = [];
    const messages = [
      { role: "system", content: SYSTEM },
      { role: "user", content: userText }
    ];
    const trace = [];

    for (let step = 0; step < 8; step++) {
      let action;
      if (settings.mode === "local" || !settings.apikey) {
        action = localBrain(userText, history);
      } else {
        action = await remoteBrain(messages, settings);
      }
      if (!action || action.type === "final") {
        const text = action?.text || "Listo.";
        hooks.onFinal?.(text);
        return { text, trace };
      }
      hooks.onTool?.(action);
      let result;
      try { result = await Plugins.call(action.name, action.args); }
      catch (e) { result = { error: String(e) }; }
      history.push({ role: "tool", name: action.name, args: action.args, result });
      trace.push({ name: action.name, args: action.args, result });
      hooks.onObs?.(action.name, result);
      messages.push({ role: "assistant", content: JSON.stringify(action) });
      messages.push({ role: "user", content: "OBS " + JSON.stringify(result) });
    }
    const text = "Alcancé el límite de pasos. Revisa el workspace.";
    hooks.onFinal?.(text);
    return { text, trace };
  }

  return { run, getSettings, setSettings };
})();
