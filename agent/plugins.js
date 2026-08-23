const Plugins = (() => {
  const registry = [];

  function register(plugin) { registry.push(plugin); }
  function list() { return registry; }
  function schemas() {
    return registry.map(p => ({
      name: p.name,
      description: p.description,
      params: p.params
    }));
  }
  async function call(name, args, ctx) {
    const p = registry.find(x => x.name === name);
    if (!p) throw new Error("plugin desconocido: " + name);
    return p.run(args || {}, ctx || {});
  }

  register({
    name: "think",
    description: "Razonar en silencio antes de actuar.",
    params: { thought: "string" },
    run: ({ thought }) => ({ ok: true, thought })
  });

  register({
    name: "list_files",
    description: "Lista archivos del workspace.",
    params: {},
    run: () => ({ files: Workspace.list() })
  });

  register({
    name: "read_file",
    description: "Lee un archivo del workspace.",
    params: { path: "string" },
    run: ({ path }) => ({ path, content: Workspace.read(path) })
  });

  register({
    name: "write_file",
    description: "Crea o sobrescribe un archivo.",
    params: { path: "string", content: "string" },
    run: ({ path, content }) => ({ path: Workspace.write(path, content), bytes: String(content || "").length })
  });

  register({
    name: "run_js",
    description: "Ejecuta JavaScript en un sandbox (sin DOM, sin red).",
    params: { code: "string" },
    run: ({ code }) => {
      const logs = [];
      const sandbox = {
        console: { log: (...a) => logs.push(a.map(String).join(" ")) },
        Math, JSON, Date, Number, String, Array, Object, Boolean,
        parseInt, parseFloat, isNaN, isFinite
      };
      try {
        const fn = new Function("sandbox", "with(sandbox){ return (function(){ " + code + "\n })(); }");
        const result = fn(sandbox);
        return { ok: true, result, logs };
      } catch (e) {
        return { ok: false, error: String(e), logs };
      }
    }
  });

  register({
    name: "assert",
    description: "Verifica una condición JS. Útil en evals.",
    params: { code: "string" },
    run: ({ code }) => {
      try {
        const ok = Boolean(new Function("return (" + code + ")")());
        return { ok, code };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    }
  });

  return { register, list, schemas, call };
})();
