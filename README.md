# PULSE

Agente de IA **independiente** para probarlo **en el teléfono**, sin laptop.

Ideas tomadas (no es un fork):

- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) — *everything is a plugin*
- [OpenAI Codex](https://github.com/openai/codex) — loop plan → tools → observación

## Usar

1. Abre el sitio en el móvil (GitHub Pages).
2. Safari/Chrome → **Añadir a pantalla de inicio**.
3. Habla o escribe. Modo local funciona **sin API**.
4. Opcional: Ajustes → tu clave OpenAI o DeepSeek.

## Qué incluye

- Chat con loop de agente (máx. 8 pasos)
- Workspace de archivos en el teléfono
- Plugins: `think`, `list_files`, `read_file`, `write_file`, `run_js`, `assert`
- Banco de evals (Fibonacci, TODO, …)
- PWA offline (service worker)

PULSE no ejecuta exploits ni sale del sandbox JS del navegador.
