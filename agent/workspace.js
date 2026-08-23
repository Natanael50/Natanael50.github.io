const Workspace = (() => {
  const KEY = "pulse.workspace.v1";
  const seed = {
    "README.md": "# Workspace PULSE\nArchivos del agente. Edítalos desde el teléfono.\n",
    "src/hello.js": "export function hello(name = 'mundo') {\n  return `Hola, ${name}`;\n}\n"
  };

  function all() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { ...seed }; }
    catch { return { ...seed }; }
  }
  function save(fs) { localStorage.setItem(KEY, JSON.stringify(fs)); }
  function list() { return Object.keys(all()).sort(); }
  function read(path) {
    const fs = all();
    if (!(path in fs)) throw new Error("no existe: " + path);
    return fs[path];
  }
  function write(path, content) {
    const fs = all();
    fs[path] = String(content);
    save(fs);
    return path;
  }
  function remove(path) {
    const fs = all();
    delete fs[path];
    save(fs);
  }
  function reset() { save({ ...seed }); }
  return { all, list, read, write, remove, reset };
})();
