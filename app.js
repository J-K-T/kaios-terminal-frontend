const CONFIG = {
  BASE_URL: "https://kaios-terminal-backend.onrender.com",
  TOKEN: "sdfghgfdsw345678dsa32rfewqq3tgfd",
  TIMEOUT_MS: 8000
};

const $ = (id) => document.getElementById(id);
const logEl = $("log");
const netEl = $("net");
const menuEl = $("menu");
const modalEl = $("modal");
const modalTitleEl = $("modal-title");
const modalInputEl = $("modal-input");

let connected = false;
let menuOpen = false;
let modalOpen = false;

function stamp() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}:${String(d.getSeconds()).padStart(2,"0")}`;
}

function write(line, type="") {
  let prefix = `[${stamp()}] `;
  if (type === "err") prefix += "ERR  ";
  logEl.textContent += prefix + line + "\n";
  const lines = logEl.textContent.split("\n");
  if (lines.length > 42) logEl.textContent = lines.slice(lines.length - 42).join("\n");
}

function setNet(state) {
  connected = state;
  netEl.textContent = state ? "ONLINE" : "OFFLINE";
}

async function api(path, options = {}) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), CONFIG.TIMEOUT_MS);

  try {
    const res = await fetch(CONFIG.BASE_URL + path, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + CONFIG.TOKEN
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });

    const data = await res.json().catch(() => ({}));
    clearTimeout(t);
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  } catch (e) {
    clearTimeout(t);
    throw e;
  }
}

async function connect() {
  write("CONNECTING...");
  try {
    const data = await api("/api/ping");
    setNet(true);
    write(`LINK OK | ${data.status} | ${data.ts}`);
  } catch (e) {
    setNet(false);
    write(`LINK FAIL | ${String(e.message || e)}`, "err");
  }
}

async function showBrief() {
  try {
    const data = await api("/api/brief");
    setNet(true);
    write(`== ${data.title} ==`);
    data.lines.forEach((line) => write(line));
  } catch (e) {
    setNet(false);
    write(`BRIEF ERROR | ${String(e.message || e)}`, "err");
  }
}

async function doPing() {
  try {
    const data = await api("/api/ping");
    setNet(true);
    write(`PONG | ${data.ts}`);
  } catch (e) {
    setNet(false);
    write(`PING FAIL | ${String(e.message || e)}`, "err");
  }
}

async function sendCmd(cmd) {
  if (!cmd) return;
  write(`> ${cmd}`);
  try {
    const data = await api("/api/cmd", { method: "POST", body: { cmd } });
    setNet(true);
    String(data.output || "").split("\n").forEach((line) => write(line));
  } catch (e) {
    setNet(false);
    write(`CMD FAIL | ${String(e.message || e)}`, "err");
  }
}

function clearScreen() { logEl.textContent = ""; write("CONSOLE CLEARED."); }

function openMenu() {
  menuOpen = true;
  menuEl.classList.remove("hidden");
  const first = menuEl.querySelector("li");
  if (first) first.focus();
}
function closeMenu() { menuOpen = false; menuEl.classList.add("hidden"); }

function openModal(title, preset="") {
  modalOpen = true;
  modalTitleEl.textContent = title;
  modalInputEl.value = preset;
  modalEl.classList.remove("hidden");
  modalInputEl.focus();
}
function closeModal() { modalOpen = false; modalEl.classList.add("hidden"); }

menuEl.addEventListener("keydown", async (e) => {
  if (e.key === "Enter") {
    const li = document.activeElement;
    if (!li?.dataset?.action) return;
    const a = li.dataset.action;
    closeMenu();
    if (a === "brief") await showBrief();
    if (a === "ping") await doPing();
    if (a === "cmd") openModal("COMMAND", "help");
    if (a === "close") closeMenu();
  } else if (e.key === "Backspace") {
    closeMenu();
  }
});

modalInputEl.addEventListener("keydown", async (e) => {
  if (e.key === "Enter") {
    const val = modalInputEl.value.trim();
    closeModal();
    await sendCmd(val);
  } else if (e.key === "Backspace") {
    closeModal();
  }
});

document.addEventListener("keydown", async (e) => {
  if (modalOpen || menuOpen) return;
  if (e.key === "SoftLeft") await connect();
  else if (e.key === "Enter") openMenu();
  else if (e.key === "SoftRight") clearScreen();
});

$("sk-left").addEventListener("click", connect);
$("sk-center").addEventListener("click", openMenu);
$("sk-right").addEventListener("click", clearScreen);

setNet(false);
write("BOOTING TERMINAL...");
write("SOFTKEYS: [CONNECT]  [MENU]  [CLEAR]");
write("MENU -> COMMAND -> type 'help'");
