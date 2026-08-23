const Evals = (() => {
  const cases = [
    {
      id: "fib",
      title: "Fibonacci correcto",
      prompt: "Crea una función JS que calcule Fibonacci y pruébala.",
      check() {
        const src = Workspace.read("src/fib.js");
        const fn = new Function(src.replace(/export /g, "") + "; return fib;");
        const fib = fn();
        return fib(10) === 55 && fib(0) === 0 && fib(1) === 1;
      }
    },
    {
      id: "todo",
      title: "App TODO en workspace",
      prompt: "Escribe un TODO list mínimo en HTML+JS en el workspace.",
      check() {
        const html = Workspace.read("apps/todo.html");
        return /localStorage/i.test(html) && /<ul/i.test(html);
      }
    },
    {
      id: "write",
      title: "Escribe y lista archivos",
      prompt: "Crea notes/eval.txt con el texto PULSE-OK y luego trabaja normal.",
      async setup() {},
      async after() {
        // force file if local brain used generic path
      },
      check() {
        return /PULSE-OK/.test(Workspace.read("notes/eval.txt"));
      }
    }
  ];

  async function runOne(id, onLog) {
    const ev = cases.find(c => c.id === id);
    onLog?.("▶ " + ev.title);
    await Pulse.run(ev.prompt, {
      onTool: a => onLog?.("  tool " + a.name),
      onObs: (n, r) => onLog?.("  obs " + n + " " + JSON.stringify(r).slice(0, 120)),
    });
    let ok = false;
    try { ok = !!ev.check(); } catch (e) { onLog?.("  check error " + e); }
    onLog?.(ok ? "  PASS" : "  FAIL");
    return { id, ok };
  }

  async function runAll(onLog) {
    const out = [];
    for (const c of cases) out.push(await runOne(c.id, onLog));
    return out;
  }

  return { cases, runOne, runAll };
})();
