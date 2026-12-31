const $ = (id) => document.getElementById(id);
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v){ localStorage.setItem(k, JSON.stringify(v)) }
};

// --- Состояние ---
let user = store.get("user", null);
let chats = store.get("chats", [
  { id: 1, name: "Избранное", avatar: "⭐", messages: [{text:"Это ваши заметки",me:false}] },
  { id: 2, name: "WexHaD News", avatar: "📣", messages: [{text:"Добро пожаловать в WexHaD!",me:false}] },
]);
let folders = store.get("folders", [
  { id: 1, name: "Все чаты", icon:"📂" },
  { id: 2, name: "Важное", icon:"⭐" },
]);
let currentChat = null;

const save = () => {
  store.set("user", user);
  store.set("chats", chats);
  store.set("folders", folders);
};

// --- Экраны ---
function showApp(){
  $("authScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  applyTheme(store.get("theme","midnight"));
  applyWallpaper(store.get("wallpaper",null));
  renderAll();
}
function showAuth(){
  $("appScreen").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
}

// --- Авторизация (локальная) ---
$("authBtn").onclick = () => {
  const nick = $("authNick").value.trim();
  const mail = $("authMail").value.trim();
  if(!nick || !mail) return alert("Введите ник и почту");
  user = { nick, mail, avatar: null };
  save(); showApp();
};
$("logoutBtn").onclick = () => {
  if(!confirm("Выйти из аккаунта?")) return;
  user = null; save(); showAuth();
};

// --- Вкладки ---
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    ["Chats","Folders","Profile","Settings"].forEach(t => {
      $("tab"+t).classList.toggle("hidden", t !== btn.dataset.tab);
    });
    closeChat();
  };
});

// --- Рендер списков ---
function initials(s){ return (s||"?").trim().slice(0,1).toUpperCase() }

function renderChats(){
  $("chatList").replaceChildren(...chats.map(c => {
    const item = document.createElement("div");
    item.className = "list-item";
    const last = c.messages[c.messages.length-1];
    item.innerHTML = `
      <div class="avatar">${c.avatar || initials(c.name)}</div>
      <div style="flex:1;min-width:0">
        <div class="name">${escapeHtml(c.name)}</div>
        <div class="last">${last ? escapeHtml(last.text).slice(0,40) : "Нет сообщений"}</div>
      </div>`;
    item.onclick = () => openChat(c.id);
    return item;
  }));
}

function renderFolders(){
  $("folderList").replaceChildren(...folders.map(f => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="avatar">${f.icon||"📁"}</div>
      <div class="name">${escapeHtml(f.name)}</div>`;
    return item;
  }));
}

function renderProfile(){
  $("profileNick").value = user?.nick || "";
  $("profileMail").value = user?.mail || "";
  const av = $("profileAvatar");
  if(user?.avatar){ av.style.backgroundImage = `url(${user.avatar})`; av.textContent = ""; }
  else { av.style.backgroundImage = ""; av.textContent = initials(user?.nick); }
}

function renderAll(){ renderChats(); renderFolders(); renderProfile(); }

// --- Чат ---
function openChat(id){
  currentChat = chats.find(c => c.id === id);
  if(!currentChat) return;
  $("chatName").textContent = currentChat.name;
  const av = $("chatAvatar");
  av.textContent = currentChat.avatar || initials(currentChat.name);
  $("chatView").classList.remove("hidden");
  renderMessages();
}
function closeChat(){ $("chatView").classList.add("hidden"); currentChat = null; }
$("backBtn").onclick = closeChat;

function renderMessages(){
  const box = $("messages");
  box.replaceChildren(...currentChat.messages.map(m => {
    const d = document.createElement("div");
    d.className = "msg " + (m.me ? "me" : "them");
    d.textContent = m.text;
    return d;
  }));
  box.scrollTop = box.scrollHeight;
}

$("form").onsubmit = (e) => {
  e.preventDefault();
  const text = $("input").value.trim();
  if(!text || !currentChat) return;
  currentChat.messages.push({ text, me:true });
  $("input").value = "";
  save(); renderMessages(); renderChats();
};

// --- Добавление ---
$("newChatBtn").onclick = () => {
  const name = prompt("Название чата");
  if(!name) return;
  chats.push({ id: Date.now(), name, avatar:null, messages:[] });
  save(); renderChats();
};
$("newFolderBtn").onclick = () => {
  const name = prompt("Название папки");
  if(!name) return;
  folders.push({ id: Date.now(), name, icon:"📁" });
  save(); renderFolders();
};

// --- Профиль ---
$("profileNick").oninput = e => { user.nick = e.target.value; save(); renderChats(); renderProfile(); };
$("profileMail").oninput = e => { user.mail = e.target.value; save(); };
$("avatarInput").onchange = e => fileToDataURL(e.target.files[0], url => {
  user.avatar = url; save(); renderProfile();
});

// --- Темы и обои ---
const themes = {
  midnight: "linear-gradient(135deg,#0b1020,#1a2650)",
  ocean:    "linear-gradient(135deg,#043b5c,#0ea5e9)",
  sunset:   "linear-gradient(135deg,#ff6a3d,#ffb037)",
  forest:   "linear-gradient(135deg,#0f3d2e,#2bb673)",
  candy:    "linear-gradient(135deg,#ff5f9e,#a16bff)",
};
function applyTheme(name){
  document.body.style.setProperty("--grad", themes[name] || themes.midnight);
  if(!store.get("wallpaper",null)){
    $("wallpaper").style.backgroundImage = themes[name] || themes.midnight;
  }
  store.set("theme", name);
}
document.querySelectorAll(".theme-chip").forEach(b => b.onclick = () => applyTheme(b.dataset.theme));

function applyWallpaper(url){
  if(url){ $("wallpaper").style.backgroundImage = `url(${url})`; }
  else { applyTheme(store.get("theme","midnight")); }
}
$("wallpaperInput").onchange = e => fileToDataURL(e.target.files[0], url => {
  store.set("wallpaper", url); applyWallpaper(url);
});
$("resetWallpaper").onclick = () => { store.set("wallpaper", null); applyWallpaper(null); };

// --- Утилиты ---
function fileToDataURL(file, cb){
  if(!file) return;
  const r = new FileReader();
  r.onload = () => cb(r.result);
  r.readAsDataURL(file);
}
function escapeHtml(s){ return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])) }

// --- Старт ---
if(user) showApp(); else showAuth();
