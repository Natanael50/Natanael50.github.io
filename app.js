(() => {
  const $ = (id) => document.getElementById(id);
  const feed = $("feed");
  const input = $("input");

  function addMsg(role, text) {
    const el = document.createElement("div");
    el.className = "msg " + role;
    el.textContent = text;
    feed.appendChild(el);
    feed.scrollTop = feed.scrollHeight;
    return el;
  }

  function showView(name) {
    ["Chat", "Evals", "Workspace", "Plugins", "Settings", "About"].forEach(v => {
      $("view" + v).hidden = v.toLowerCase() !== name;
    });
    document.querySelectorAll(".nav-item").forEach(b => {
      b.classList.toggle("active", b.dataset.view === name);
    });
    closeMenu();
    if (name === "workspace") renderFiles();
    if (name === "plugins") renderPlugins();
    if (name === "evals") renderEvals();
    if (name === "settings") fillSettings();
  }

  function openMenu() { $("drawer").hidden = false; $("scrim").hidden = false; }
  function closeMenu() { $("drawer").hidden = true; $("scrim").hidden = true; }

  $("btnMenu").onclick = openMenu;
  $("scrim").onclick = closeMenu;
  document.querySelectorAll(".nav-item").forEach(b => {
    b.onclick = () => showView(b.dataset.view);
  });

  $("btnNew").onclick = () => {
    feed.innerHTML = "";
    addMsg("sys", "Nueva sesión. PULSE listo en el teléfono.");
  };

  $("chips").onclick = (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    input.value = btn.dataset.prompt;
    $("composer").requestSubmit();
  };

  $("composer").onsubmit = async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    addMsg("user", text);
    $("statusLine").textContent = "pensando…";
    $("btnSend").disabled = true;
    try {
      await Pulse.run(text, {
        onTool: (a) => addMsg("tool", "→ " + a.name + " " + JSON.stringify(a.args || {}).slice(0, 240)),
        onObs: (n, r) => addMsg("tool", "← " + n + " " + JSON.stringify(r).slice(0, 280)),
        onFinal: (t) => addMsg("agent", t)
      });
    } catch (err) {
      addMsg("agent", "Error: " + err.message);
    }
    $("statusLine").textContent = Pulse.getSettings().mode === "local" ? "agente listo · modo local" : "agente listo · API";
    $("btnSend").disabled = false;
    renderFiles();
  };

  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(140, input.scrollHeight) + "px";
  });

  $("btnMic").onclick = () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec) { addMsg("sys", "Este navegador no tiene reconocimiento de voz."); return; }
    const rec = new Rec();
    rec.lang = "es-ES";
    rec.onresult = (ev) => { input.value = ev.results[0][0].transcript; };
    rec.start();
  };

  let currentFile = null;
  function renderFiles() {
    const ul = $("fileList");
    ul.innerHTML = "";
    Workspace.list().forEach(path => {
      const li = document.createElement("li");
      li.innerHTML = `<span>${path}</span><span class="badge">open</span>`;
      li.onclick = () => {
        currentFile = path;
        $("fileEditor").value = Workspace.read(path);
        $("newPath").value = path;
      };
      ul.appendChild(li);
    });
  }
  $("btnAddFile").onclick = () => {
    const p = $("newPath").value.trim() || "untitled.txt";
    Workspace.write(p, "");
    currentFile = p;
    renderFiles();
  };
  $("btnSaveFile").onclick = () => {
    const p = $("newPath").value.trim() || currentFile;
    if (!p) return;
    Workspace.write(p, $("fileEditor").value);
    currentFile = p;
    renderFiles();
  };

  function renderPlugins() {
    $("pluginList").innerHTML = Plugins.list().map(p => `
      <article class="card">
        <h3>${p.name} <span class="badge">plugin</span></h3>
        <p class="muted">${p.description}</p>
        <pre class="code">${JSON.stringify(p.params)}</pre>
      </article>`).join("");
  }

  function renderEvals() {
    $("evalList").innerHTML = Evals.cases.map(c => `
      <article class="card" data-eval="${c.id}">
        <h3>${c.title}</h3>
        <p class="muted">${c.prompt}</p>
        <button class="ghost" data-run="${c.id}">Correr</button>
        <span class="badge" id="badge-${c.id}">idle</span>
      </article>`).join("");
    $("evalList").onclick = async (e) => {
      const id = e.target.dataset.run;
      if (!id) return;
      const log = $("evalLog");
      log.textContent = "";
      const r = await Evals.runOne(id, line => { log.textContent += line + "\n"; });
      const b = $("badge-" + id);
      b.textContent = r.ok ? "PASS" : "FAIL";
      b.className = "badge " + (r.ok ? "ok" : "fail");
    };
  }

  $("btnRunAll").onclick = async () => {
    const log = $("evalLog");
    log.textContent = "";
    const results = await Evals.runAll(line => { log.textContent += line + "\n"; });
    results.forEach(r => {
      const b = $("badge-" + r.id);
      if (b) {
        b.textContent = r.ok ? "PASS" : "FAIL";
        b.className = "badge " + (r.ok ? "ok" : "fail");
      }
    });
  };

  function fillSettings() {
    const s = Pulse.getSettings();
    $("mode").value = s.mode;
    $("endpoint").value = s.endpoint;
    $("model").value = s.model;
    $("apikey").value = s.apikey;
  }
  $("btnSaveSettings").onclick = () => {
    Pulse.setSettings({
      mode: $("mode").value,
      endpoint: $("endpoint").value,
      model: $("model").value,
      apikey: $("apikey").value
    });
    $("statusLine").textContent = $("mode").value === "local" ? "agente listo · modo local" : "agente listo · API";
    addMsg("sys", "Ajustes guardados en este teléfono.");
  };
  $("mode").onchange = () => {
    if ($("mode").value === "deepseek") {
      $("endpoint").value = "https://api.deepseek.com/v1";
      $("model").value = "deepseek-chat";
    }
    if ($("mode").value === "openai") {
      $("endpoint").value = "https://api.openai.com/v1";
      $("model").value = "gpt-4o-mini";
    }
  };

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  addMsg("sys", "PULSE en el teléfono. Sin laptop. Prueba Fibonacci o el banco de evals.");
})();
