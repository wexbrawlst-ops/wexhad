import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  "https://ityafrxbfgsgmcmyjnwv.supabase.co",
  "sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG"
);

const $ = id => document.getElementById(id);

const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch { return d; }
  },
  set(k, v) {
    localStorage.setItem(k, JSON.stringify(v));
  }
};

let user = null;
let authMode = "register";
let currentChat = null;
let selectedMsg = null;
let realtimeChannel = null;
let inviteChannel = null;
let chats = [];
let pendingInvites = [];
let folders = store.get("folders", [
  { id: 1, name: "Все чаты", icon: "📂" },
  { id: 2, name: "Важное", icon: "⭐" }
]);
let settings = store.get("settings", {
  fontSize: 16,
  notif: false,
  theme: "midnight",
  wallpaper: null
});

const initials = s => (s || "?").trim().slice(0, 1).toUpperCase();
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;",
  '"': "&quot;", "'": "&#39;"
}[c]));

const fmtTime = t => {
  const d = new Date(t);
  return d.getHours().toString().padStart(2, "0") + ":" +
    d.getMinutes().toString().padStart(2, "0");
};

function toast(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._tt);
  window._tt = setTimeout(() => t.classList.add("hidden"), 3500);
}

function save() {
  store.set("user", user);
  store.set("folders", folders);
  store.set("settings", settings);
}

// ТЕМЫ
const themes = {
  midnight: { grad: "linear-gradient(135deg,#0b1020,#1a2650)", a: "#5eb5f7", a2: "#a16bff" },
  ocean: { grad: "linear-gradient(135deg,#043b5c,#0ea5e9)", a: "#67e8f9", a2: "#38bdf8" },
  sunset: { grad: "linear-gradient(135deg,#ff6a3d,#ffb037)", a: "#ffd27a", a2: "#ff8a5c" },
  forest: { grad: "linear-gradient(135deg,#0f3d2e,#2bb673)", a: "#86efac", a2: "#22c55e" },
  candy: { grad: "linear-gradient(135deg,#ff5f9e,#a16bff)", a: "#ffb3d1", a2: "#c4b5fd" }
};

const themedIcons = {
  midnight: ["🌙","⭐","✨","🌌","💫","🪐","🌃","🔮","🛸","🌠","☁️","❄️"],
  ocean: ["🌊","🐳","🐬","🐚","🏝","⛵","🐠","🦑","💧","🫧","🏄","🧊"],
  sunset: ["🌅","🔥","☀️","🌴","🍊","🌺","🏜","🥭","🌞","🍑","🌇","🏖"],
  forest: ["🌲","🍃","🍄","🦊","🌿","🌳","🐸","🍀","🌱","🐢","🦔","🪵"],
  candy: ["🍭","🍬","🧁","🍩","🌸","💗","🦄","🍰","🍓","🍧","🌈","💖"]
};

function applyTheme(name) {
  const t = themes[name] || themes.midnight;
  document.body.style.setProperty("--grad", t.grad);
  document.body.style.setProperty("--accent", t.a);
  document.body.style.setProperty("--accent2", t.a2);
  if (!settings.wallpaper && $("wallpaper")) {
    $("wallpaper").style.backgroundImage = t.grad;
  }
  settings.theme = name;
  save();
  renderThemes();
  renderFolders();
}

function applyWallpaper(url) {
  if (!$("wallpaper")) return;
  $("wallpaper").style.backgroundImage =
    url ? `url("${url}")` : (themes[settings.theme] || themes.midnight).grad;
}

function renderThemes() {
  const box = $("themesBox");
  if (!box) return;
  box.replaceChildren(...Object.entries(themes).map(([name, t]) => {
    const b = document.createElement("button");
    b.className = "theme-chip" + (settings.theme === name ? " active" : "");
    b.style.background = t.grad;
    b.textContent = {
      midnight: "Полночь", ocean: "Океан", sunset: "Закат",
      forest: "Лес", candy: "Карамель"
    }[name];
    b.onclick = () => applyTheme(name);
    return b;
  }));
}

// ПАПКИ
function renderFolders() {
  const box = $("folderList");
  if (!box) return;
  box.replaceChildren(...folders.map(f => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="avatar sm">${esc(f.icon || "📂")}</div>
      <div class="name">${esc(f.name)}</div>
      <span class="badge">${chats.length}</span>
    `;
    return item;
  }));
}

$("newFolderBtn").onclick = () => {
  const name = prompt("Название папки:");
  if (!name || !name.trim()) return;
  folders.push({ id: Date.now(), name: name.trim(), icon: "📁" });
  save();
  renderFolders();
  toast("Папка создана");
};

// ЭКРАНЫ
function showApp() {
  $("authScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  applySettings();
  applyTheme(settings.theme);
  applyWallpaper(settings.wallpaper);
  renderAll();
}

function showAuth() {
  $("appScreen").classList.add("hidden");
  $("chatScreen").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
}

function applySettings() {
  $("fontSize").value = settings.fontSize;
  $("fontSizeVal").textContent = settings.fontSize;
  $("notifToggle").checked = !!settings.notif;
  document.body.style.setProperty("--fs", settings.fontSize + "px");
}

// НАСТРОЙКИ (Слушатели)
$("fontSize").oninput = e => {
  const size = e.target.value;
  settings.fontSize = size;
  $("fontSizeVal").textContent = size;
  document.body.style.setProperty("--fs", size + "px");
  save();
};

$("notifToggle").onchange = async e => {
  settings.notif = e.target.checked;
  save();
  if (settings.notif && "Notification" in window) {
    if (Notification.permission !== "granted") {
      await Notification.requestPermission();
    }
  }
};

$("wallpaperInput").onchange = e => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    settings.wallpaper = reader.result;
    applyWallpaper(settings.wallpaper);
    save();
    toast("Обои обновлены");
  };
  reader.readAsDataURL(file);
};

$("resetWallpaper").onclick = () => {
  settings.wallpaper = null;
  applyWallpaper(null);
  save();
  toast("Обои сброшены");
};

// АВТОРИЗАЦИЯ
let passwordConfirm = $("authPasswordConfirm");
if (!passwordConfirm) {
  passwordConfirm = document.createElement("input");
  passwordConfirm.id = "authPasswordConfirm";
  passwordConfirm.type = "password";
  passwordConfirm.placeholder = "Повторите пароль";
  passwordConfirm.autocomplete = "new-password";
  $("authPassword").insertAdjacentElement("afterend", passwordConfirm);
}

function setAuthMode(mode) {
  authMode = mode;
  const reg = mode === "register";
  $("authTitle").textContent = reg ? "Регистрация" : "Вход";
  $("authBtn").textContent = reg ? "Зарегистрироваться" : "Войти";
  $("authModeBtn").textContent = reg
    ? "Уже есть аккаунт? Войти"
    : "Нет аккаунта? Зарегистрироваться";
  $("registerFields").classList.toggle("hidden", !reg);
  passwordConfirm.classList.toggle("hidden", !reg);
  $("authPassword").autocomplete = reg ? "new-password" : "current-password";
  $("authHint").textContent = reg ? "Создай аккаунт WexHaD" : "Войди в свой аккаунт WexHaD";
}

$("authModeBtn").onclick = () => {
  setAuthMode(authMode === "register" ? "login" : "register");
};

async function loadProfile(authUser, newNick = "", newUsername = "") {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", authUser.id)
    .maybeSingle();

  if (error) {
    console.error(error);
    toast("Ошибка загрузки профиля: " + error.message);
    return false;
  }

  let p = profile;
  if (!p) {
    const { data, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: authUser.id,
        nick: newNick || authUser.user_metadata?.nick || "Пользователь",
        username: newUsername || authUser.user_metadata?.username || `user_${authUser.id.slice(0, 5)}`
      })
      .select()
      .single();

    if (insertError) {
      console.error(insertError);
      toast("Ошибка создания профиля: " + insertError.message);
      return false;
    }
    p = data;
  }

  user = {
    id: authUser.id,
    nick: p.nick,
    username: p.username,
    mail: authUser.email,
    avatar: p.avatar_url || null,
    createdAt: p.created_at || authUser.created_at || null
  };

  save();
  showApp();
  await loadChats();
  await loadInvites();
  subscribeToInvites();
  return true;
}

$("authBtn").onclick = async () => {
  const nick = $("authNick").value.trim();
  const username = $("authUser").value.trim().replace(/^@/, "");
  const mail = $("authMail").value.trim().toLowerCase();
  const password = $("authPassword").value;
  const confirmPassword = passwordConfirm.value;

  if (!mail || !password) return toast("Заполните почту и пароль");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return toast("Проверьте адрес почты");
  if (password.length < 6) return toast("Пароль должен быть не короче 6 символов");

  $("authBtn").disabled = true;
  try {
    if (authMode === "register") {
      if (!nick || !username) {
        $("authBtn").disabled = false;
        return toast("Заполните имя и юзернейм");
      }
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
        $("authBtn").disabled = false;
        return toast("Юзернейм: буквы, цифры и _, 3-20 символов");
      }
      if (password !== confirmPassword) {
        $("authBtn").disabled = false;
        return toast("Пароли не совпадают");
      }
      const { data, error } = await supabase.auth.signUp({
        email: mail,
        password,
        options: { data: { nick, username } }
      });
      if (error) throw error;
      if (!data.user) throw new Error("Не удалось создать аккаунт");

      await loadProfile(data.user, nick, username);
      toast("Аккаунт создан!");
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) throw error;
      await loadProfile(data.user);
      toast("С возвращением!");
    }
  } catch (err) {
    console.error(err);
    toast("Ошибка: " + err.message);
  } finally {
    $("authBtn").disabled = false;
  }
};

// ВЫХОД
$("logoutBtn").onclick = async () => {
  if (!confirm("Выйти из аккаунта?")) return;
  if (realtimeChannel) { await supabase.removeChannel(realtimeChannel); realtimeChannel = null; }
  if (inviteChannel) { await supabase.removeChannel(inviteChannel); inviteChannel = null; }
  await supabase.auth.signOut();
  user = null;
  chats = [];
  pendingInvites = [];
  save();
  showAuth();
  setAuthMode("login");
};

// НАВИГАЦИЯ ПО ВКЛАДКАМ
function switchTab(targetTab) {
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === targetTab);
  });
  ["Chats", "Folders", "Profile", "Settings", "WellTon"].forEach(t => {
    const el = $("tab" + t);
    if (el) el.classList.toggle("hidden", t !== targetTab);
  });
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});

// ИНВАЙТЫ И УВЕДОМЛЕНИЯ
async function loadInvites() {
  if (!user) return;
  const { data, error } = await supabase
    .from("invites")
    .select("*, chats(name)")
    .eq("invitee_id", user.id)
    .eq("status", "pending");

  if (!error && data) {
    pendingInvites = data;
    renderChats();
  }
}

function subscribeToInvites() {
  if (!user) return;
  if (inviteChannel) supabase.removeChannel(inviteChannel);
  inviteChannel = supabase
    .channel("user-invites-" + user.id)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "invites",
      filter: "invitee_id=eq." + user.id
    }, () => {
      loadInvites();
      loadChats();
    })
    .subscribe();
}

function openInvitesModal() {
  const modal = $("invitesModal");
  const list = $("invitesList");
  if (!modal || !list) return;

  modal.classList.remove("hidden");
  if (!pendingInvites.length) {
    list.innerHTML = "<p class='hint'>Новых приглашений нет</p>";
    return;
  }

  list.replaceChildren(...pendingInvites.map(inv => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div style="flex:1">Приглашение в «${esc(inv.chats?.name || "Чат")}»</div>
      <button class="btn-primary" style="padding:6px 12px;font-size:12px">Принять</button>
    `;
    item.querySelector("button").onclick = async () => {
      await supabase.from("chat_member").insert({ chat_id: inv.chat_id, user_id: user.id });
      await supabase.from("invites").update({ status: "accepted" }).eq("id", inv.id);
      modal.classList.add("hidden");
      toast("Вы присоединились к чату!");
      await loadChats();
      await loadInvites();
    };
    return item;
  }));
}

$("closeInvites").onclick = () => $("invitesModal").classList.add("hidden");

// ЗАГРУЗКА И ОТОБРАЖЕНИЕ ЧАТОВ
async function loadChats() {
  if (!user) return;
  const { data: memberships, error: me } = await supabase
    .from("chat_member")
    .select("chat_id")
    .eq("user_id", user.id);

  if (me || !memberships?.length) {
    chats = [];
    renderChats();
    return;
  }

  const ids = [...new Set(memberships.map(x => x.chat_id))];
  const { data, error } = await supabase
    .from("chats")
    .select("*")
    .in("id", ids)
    .order("created_at", { ascending: false });

  if (error) return;

  chats = (data || []).map(c => ({ ...c, messages: [] }));

  // Подгружаем собеседников в личных чатах
  const personalIds = chats.filter(c => c.type === "chat").map(c => c.id);
  if (personalIds.length) {
    const { data: members } = await supabase
      .from("chat_member")
      .select("chat_id, user_id")
      .in("chat_id", personalIds);

    if (members?.length) {
      const otherIds = [...new Set(members.filter(m => m.user_id !== user.id).map(m => m.user_id))];
      if (otherIds.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, nick, username, avatar_url")
          .in("id", otherIds);

        const profileMap = new Map((profiles || []).map(p => [p.id, p]));
        chats.forEach(c => {
          if (c.type !== "chat") return;
          const member = members.find(m => m.chat_id === c.id && m.user_id !== user.id);
          const p = member ? profileMap.get(member.user_id) : null;
          if (p) {
            c.displayName = p.nick || p.username;
            c.otherUserId = p.id;
            c.otherAvatar = p.avatar_url;
          }
        });
      }
    }
  }
  renderChats();
}

function chatDisplayName(c) {
  return c.type === "chat" ? (c.displayName || c.name) : c.name;
}

function renderChats() {
  const box = $("chatList");
  if (!box) return;

  const inviteButton = document.createElement("div");
  inviteButton.className = "list-item";
  inviteButton.innerHTML = `
    <div class="avatar">🤖</div>
    <div style="flex:1;min-width:0">
      <div class="name">WexHaD</div>
      <div class="last">Приглашения и уведомления</div>
    </div>
    ${pendingInvites.length ? `<span class="badge" style="background:#e55353">${pendingInvites.length}</span>` : ""}
  `;
  inviteButton.onclick = openInvitesModal;

  box.replaceChildren(
    inviteButton,
    ...chats.map(c => {
      const item = document.createElement("div");
      item.className = "list-item";
      const badge = c.type === "group" ? "👥" : c.type === "channel" ? "📣" : "";
      item.innerHTML = `
        <div class="avatar">${esc(c.icon || initials(chatDisplayName(c)))}</div>
        <div style="flex:1;min-width:0">
          <div class="name">${esc(chatDisplayName(c))} ${badge}</div>
          <div class="last">${esc(c.last_msg || "Нажмите, чтобы открыть")}</div>
        </div>`;
      item.onclick = () => openChat(c.id);
      return item;
    })
  );
}

// СОЗДАНИЕ ЧАТОВ / ГРУПП
$("newChatBtn").onclick = () => $("newModal").classList.remove("hidden");
$("closeNew").onclick = () => $("newModal").classList.add("hidden");

$("newModal").querySelectorAll("button[data-type]").forEach(btn => {
  btn.onclick = async () => {
    $("newModal").classList.add("hidden");
    const type = btn.dataset.type;
    if (type === "chat") {
      openSearchModal();
    } else {
      const name = prompt(type === "group" ? "Название группы:" : "Название канала:");
      if (!name || !name.trim()) return;
      const { data: newChat, error } = await supabase
        .from("chats")
        .insert({ name: name.trim(), type, owner_id: user.id, icon: type === "group" ? "👥" : "📣" })
        .select()
        .single();

      if (error) return toast("Ошибка создания: " + error.message);
      await supabase.from("chat_member").insert({ chat_id: newChat.id, user_id: user.id, role: "owner" });
      await loadChats();
      openChat(newChat.id);
    }
  };
});

// ПОИСК ПОЛЬЗОВАТЕЛЕЙ
$("searchBtn").onclick = openSearchModal;
$("closeSearch").onclick = () => $("searchModal").classList.add("hidden");

function openSearchModal() {
  $("searchModal").classList.remove("hidden");
  $("searchUserInput").value = "";
  $("searchResults").innerHTML = "<p class='hint'>Введите юзернейм собеседника</p>";
  $("searchUserInput").focus();
}

$("searchUserInput").oninput = async e => {
  const query = e.target.value.trim().replace(/^@/, "");
  const resBox = $("searchResults");
  if (!query) {
    resBox.innerHTML = "";
    return;
  }
  const { data: found } = await supabase
    .from("profiles")
    .select("id, nick, username, avatar_url")
    .neq("id", user.id)
    .ilike("username", `%${query}%`)
    .limit(5);

  if (!found?.length) {
    resBox.innerHTML = "<p class='hint'>Пользователи не найдены</p>";
    return;
  }

  resBox.replaceChildren(...found.map(u => {
    const d = document.createElement("div");
    d.className = "list-item";
    d.innerHTML = `
      <div class="avatar sm">${initials(u.nick)}</div>
      <div style="flex:1">
        <b>${esc(u.nick)}</b>
        <div class="muted">@${esc(u.username)}</div>
      </div>
      <button class="btn-primary" style="padding:6px 12px;font-size:12px">Написать</button>
    `;
    d.querySelector("button").onclick = () => startDirectChat(u);
    return d;
  }));
};

async function startDirectChat(targetUser) {
  $("searchModal").classList.add("hidden");
  
  // Проверяем, существует ли уже диалог
  const existing = chats.find(c => c.type === "chat" && c.otherUserId === targetUser.id);
  if (existing) {
    openChat(existing.id);
    return;
  }

  const { data: newChat, error } = await supabase
    .from("chats")
    .insert({ name: targetUser.nick, type: "chat", owner_id: user.id })
    .select()
    .single();

  if (error) return toast("Не удалось создать диалог: " + error.message);

  await supabase.from("chat_member").insert([
    { chat_id: newChat.id, user_id: user.id },
    { chat_id: newChat.id, user_id: targetUser.id }
  ]);

  await loadChats();
  openChat(newChat.id);
}

// ОТКРЫТИЕ И ЗАКРЫТИЕ ЧАТА
async function openChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;
  currentChat = chat;
  $("chatName").textContent = chatDisplayName(chat);
  $("chatSub").textContent = chat.type === "channel" ? "канал" : chat.type === "group" ? "группа" : "онлайн";
  $("chatAvatar").textContent = chat.icon || initials(chatDisplayName(chat));

  $("appScreen").classList.add("hidden");
  $("chatScreen").classList.remove("hidden");
  await loadMessages(id);
  subscribeToMessages(id);
}

function closeChat() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
  $("chatScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  currentChat = null;
}
$("backBtn").onclick = closeChat;

// ЗАГРУЗКА И REALTIME СООБЩЕНИЙ
async function loadMessages(chatId) {
  const chat = chats.find(c => c.id === chatId);
  if (!chat) return;

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });

  if (error) return;

  chat.messages = (data || []).map(m => ({
    id: m.id,
    text: m.text,
    photo: m.photo_url,
    audio: m.audio_url,
    forwardFrom: m.forward_from,
    reacts: m.reacts || [],
    me: m.sender_id === user.id,
    time: new Date(m.created_at).getTime()
  }));

  if (currentChat?.id === chatId) renderMessages();
}

function subscribeToMessages(chatId) {
  if (realtimeChannel) supabase.removeChannel(realtimeChannel);
  realtimeChannel = supabase
    .channel("messages-" + chatId)
    .on("postgres_changes", {
      event: "*",
      schema: "public",
      table: "messages",
      filter: "chat_id=eq." + chatId
    }, () => {
      if (currentChat?.id === chatId) loadMessages(chatId);
    })
    .subscribe();
}

function renderMessages() {
  if (!currentChat) return;
  const box = $("messages");
  box.replaceChildren(...currentChat.messages.map(m => {
    const d = document.createElement("div");
    d.className = "msg " + (m.me ? "me" : "them");
    d.dataset.id = m.id;
    let html = "";
    if (m.forwardFrom) html += `<div class="fwd">↪ Переслано из «${esc(m.forwardFrom)}»</div>`;
    if (m.photo) html += `<img src="${esc(m.photo)}" alt="">`;
    if (m.audio) html += `<audio controls src="${esc(m.audio)}"></audio>`;
    if (m.text) html += `<div>${esc(m.text)}</div>`;
    html += `<div class="time">${fmtTime(m.time || Date.now())}</div>`;
    if (m.reacts?.length) {
      html += `<div class="reacts">${m.reacts.map(r => `<span>${esc(r)}</span>`).join("")}</div>`;
    }
    d.innerHTML = html;

    let timer;
    const start = () => timer = setTimeout(() => openMsgMenu(m), 400);
    const cancel = () => clearTimeout(timer);
    d.addEventListener("touchstart", start, { passive: true });
    d.addEventListener("touchend", cancel);
    d.addEventListener("mousedown", start);
    d.addEventListener("mouseup", cancel);
    d.addEventListener("mouseleave", cancel);
    return d;
  }));
  box.scrollTop = box.scrollHeight;
}

// ОТПРАВКА СООБЩЕНИЙ (Без перезагрузки страницы)
$("form").onsubmit = e => {
  e.preventDefault();
  sendMessage();
};

async function sendMessage() {
  if (!user || !currentChat) return;
  const input = $("input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";

  const { error } = await supabase
    .from("messages")
    .insert({ chat_id: currentChat.id, sender_id: user.id, text });

  if (error) {
    input.value = text;
    toast("Не удалось отправить: " + error.message);
  }
}

// МЕДИА (ФОТО)
$("photoInput").onchange = async e => {
  const file = e.target.files?.[0];
  if (!file || !user || !currentChat) return;
  if (file.size > 5 * 1024 * 1024) return toast("Макс. размер фото — 5 МБ");

  toast("Отправка фото...");
  const path = `${user.id}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const { data: uploaded, error: uploadErr } = await supabase.storage.from("chat-media").upload(path, file);
  if (uploadErr) return toast("Ошибка загрузки фото");

  const { data: urlData } = supabase.storage.from("chat-media").getPublicUrl(uploaded.path);
  await supabase.from("messages").insert({
    chat_id: currentChat.id,
    sender_id: user.id,
    photo_url: urlData.publicUrl,
    text: ""
  });
  e.target.value = "";
};

// ГОЛОСОВЫЕ СООБЩЕНИЯ (Кроссбраузерно для iOS / Android)
let mediaRecorder = null;
let audioChunks = [];
let recordingStream = null;

$("voiceBtn").onclick = async () => {
  if (!user || !currentChat) return;
  if (mediaRecorder?.state === "recording") {
    mediaRecorder.stop();
    $("voiceBtn").classList.remove("rec");
    $("voiceBtn").textContent = "🎤";
    return;
  }

  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];
    const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
    mediaRecorder = new MediaRecorder(recordingStream, { mimeType });

    mediaRecorder.ondataavailable = e => { if (e.data.size) audioChunks.push(e.data); };
    mediaRecorder.onstop = async () => {
      const blob = new Blob(audioChunks, { type: mimeType });
      recordingStream?.getTracks().forEach(track => track.stop());
      if (!blob.size) return;

      toast("Отправка войса...");
      const path = `${user.id}/${Date.now()}.${mimeType.includes("webm") ? "webm" : "mp4"}`;
      const { data, error } = await supabase.storage.from("chat-media").upload(path, blob, { contentType: mimeType });
      if (!error && data) {
        const { data: urlData } = supabase.storage.from("chat-media").getPublicUrl(data.path);
        await supabase.from("messages").insert({
          chat_id: currentChat.id,
          sender_id: user.id,
          audio_url: urlData.publicUrl,
          text: ""
        });
      }
    };
    mediaRecorder.start();
    $("voiceBtn").classList.add("rec");
    $("voiceBtn").textContent = "⏹";
  } catch {
    toast("Нет доступа к микрофону");
  }
};

// МЕНЮ СООБЩЕНИЯ И РЕАКЦИИ
function openMsgMenu(m) {
  selectedMsg = m;
  const menu = $("msgMenu");
  menu.classList.remove("hidden");
  $("msgDeleteBtn").style.display = m.me ? "block" : "none";
}

$("msgMenu").onclick = e => {
  if (e.target === $("msgMenu")) $("msgMenu").classList.add("hidden");
};

$("reactionsBox").querySelectorAll("button").forEach(btn => {
  btn.onclick = async () => {
    const r = btn.dataset.r;
    $("msgMenu").classList.add("hidden");
    if (!selectedMsg) return;
    const reacts = [...(selectedMsg.reacts || []), r];
    await supabase.from("messages").update({ reacts }).eq("id", selectedMsg.id);
  };
});

$("actionsList").querySelectorAll("button").forEach(btn => {
  btn.onclick = async () => {
    const action = btn.dataset.a;
    $("msgMenu").classList.add("hidden");
    if (!selectedMsg) return;

    if (action === "copy") {
      navigator.clipboard.writeText(selectedMsg.text || "");
      toast("Скопировано");
    }
    if (action === "delete") {
      await supabase.from("messages").delete().eq("id", selectedMsg.id);
    }
    if (action === "forward") {
      openForwardModal(selectedMsg);
    }
  };
});

function openForwardModal(message) {
  const modal = $("forwardModal");
  const list = $("forwardChatList");
  modal.classList.remove("hidden");
  list.replaceChildren(...chats.filter(c => c.id !== currentChat?.id).map(c => {
    const b = document.createElement("button");
    b.className = "list-item";
    b.textContent = chatDisplayName(c);
    b.onclick = async () => {
      await supabase.from("messages").insert({
        chat_id: c.id,
        sender_id: user.id,
        text: message.text || "",
        forward_from: chatDisplayName(currentChat)
      });
      modal.classList.add("hidden");
      toast("Переслано!");
    };
    return b;
  }));
}
$("closeForward").onclick = () => $("forwardModal").classList.add("hidden");

// ПРОФИЛЬ
async function renderProfile() {
  if (!user) return;
  $("profileNick").value = user.nick || "";
  $("profileUser").value = user.username || "";
  $("profileMail").value = user.mail || "";
  if ($("profileCreatedAt") && user.createdAt) {
    $("profileCreatedAt").textContent = "В WexHaD с: " + new Date(user.createdAt).toLocaleDateString("ru-RU");
  }
  if ($("profileAvatar")) {
    $("profileAvatar").textContent = user.avatar ? "" : initials(user.nick);
    if (user.avatar) {
      $("profileAvatar").style.backgroundImage = `url("${user.avatar}")`;
    }
  }
}

$("saveProfileBtn").onclick = async () => {
  const nick = $("profileNick").value.trim();
  const username = $("profileUser").value.trim().replace(/^@/, "");
  if (!nick || !username) return toast("Заполните имя и юзернейм");

  const { error } = await supabase.from("profiles").update({ nick, username }).eq("id", user.id);
  if (error) return toast("Ошибка сохранения: " + error.message);

  user.nick = nick;
  user.username = username;
  save();
  toast("Профиль сохранён!");
};

$("avatarInput").onchange = async e => {
  const file = e.target.files?.[0];
  if (!file || !user) return;
  const path = `${user.id}/avatar_${Date.now()}`;
  const { data, error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
  if (error) return toast("Ошибка загрузки аватара");

  const { data: pub } = supabase.storage.from("avatars").getPublicUrl(data.path);
  await supabase.from("profiles").update({ avatar_url: pub.publicUrl }).eq("id", user.id);
  user.avatar = pub.publicUrl;
  save();
  renderProfile();
  toast("Аватар обновлён");
};

// =====================================
// ВАЛЮТА WELLTON
// =====================================
const WELLTON_GIFTS = [
  { id: "heart_red", name: "Красное сердце", icon: "❤️", price: 0.1 },
  { id: "heart_black", name: "Чёрное сердце", icon: "🖤", price: 0.2 },
  { id: "teddy", name: "Мишка", icon: "🧸", price: 0.7 },
  { id: "planet", name: "Планета", icon: "🪐", price: 3 },
  { id: "cigarette", name: "Символ", icon: "🚬", price: 2 }
];

let welltonBalance = 0;
let welltonGifts = [];
let welltonEquipped = null;
let welltonTimer = null;

function wtFormat(v) { return Number(v || 0).toFixed(2).replace(/\.?0+$/, ""); }

async function wtLoadBalance() {
  if (!user) return;
  const { data } = await supabase.from("wellton_wallets").select("balance").eq("user_id", user.id).maybeSingle();
  welltonBalance = Number(data?.balance || 0);
  const el = $("wtBalance");
  if (el) el.textContent = wtFormat(welltonBalance) + " WT";
}

async function wtLoadGifts() {
  if (!user) return;
  const { data } = await supabase.from("wellton_user_gifts").select("*").eq("user_id", user.id);
  welltonGifts = data || [];
  welltonEquipped = welltonGifts.find(g => g.equipped) || null;
  wtRenderGifts();
}

function wtCreateInterface() {
  const app = $("appScreen");
  if (!app || $("tabWellTon")) return;

  const nav = $("bottomNav");
  if (nav && !nav.querySelector('[data-tab="WellTon"]')) {
    const btn = document.createElement("button");
    btn.className = "nav-btn";
    btn.dataset.tab = "WellTon";
    btn.innerHTML = "💎<span>WellTon</span>";
    btn.onclick = () => switchTab("WellTon");
    nav.appendChild(btn);
  }

  const panel = document.createElement("div");
  panel.id = "tabWellTon";
  panel.className = "tab hidden";
  panel.innerHTML = `
    <header class="glass top-bar"><h2>💎 WellTon</h2></header>
    <div style="padding:16px;max-width:650px;margin:auto">
      <div class="glass block" style="text-align:center;margin-bottom:14px">
        <div class="muted">Баланс кошелька</div>
        <div id="wtBalance" style="font-size:32px;font-weight:800;color:var(--accent)">0.00 WT</div>
      </div>
      <div class="glass block">
        <h3>⏱ Заработок</h3>
        <p class="muted">За каждые 20 минут активности начисляется 0.2 WT.</p>
        <button id="wtClaim" class="btn-primary" style="width:100%;margin-top:10px">Забрать награду</button>
      </div>
      <div class="glass block" style="margin-top:14px">
        <h3>🎁 Магазин подарков</h3>
        <div id="wtGiftList"></div>
      </div>
      <div class="glass block" style="margin-top:14px">
        <h3>💳 Заявка на покупку (1 WT = 10 ₽)</h3>
        <input id="wtRubles" type="number" placeholder="Сумма в рублях (от 10)" style="margin-bottom:8px">
        <button id="wtRequest" class="btn-secondary" style="width:100%">Отправить заявку</button>
      </div>
      <div id="wtAdminPanel" class="glass block hidden" style="margin-top:14px">
        <h3>🛡 Панель администратора</h3>
        <button id="wtRefreshRequests" class="btn-secondary" style="margin-bottom:8px">Обновить</button>
        <div id="wtRequests"></div>
      </div>
    </div>
  `;
  app.appendChild(panel);

  $("wtClaim").onclick = wtClaimTime;
  $("wtRequest").onclick = wtRequestPurchase;
  $("wtRefreshRequests").onclick = wtLoadRequests;
}

function wtRenderGifts() {
  const box = $("wtGiftList");
  if (!box) return;
  box.replaceChildren(...WELLTON_GIFTS.map(gift => {
    const owned = welltonGifts.some(g => g.gift_id === gift.id);
    const card = document.createElement("div");
    card.className = "list-item";
    card.innerHTML = `
      <div style="font-size:24px">${gift.icon}</div>
      <div style="flex:1"><b>${gift.name}</b><div class="muted">${wtFormat(gift.price)} WT</div></div>
      <button class="${owned ? 'btn-secondary' : 'btn-primary'}" style="padding:6px 14px">${owned ? "Куплено" : "Купить"}</button>
    `;
    card.querySelector("button").onclick = () => { if (!owned) wtBuyGift(gift); };
    return card;
  }));
}

async function wtBuyGift(gift) {
  if (welltonBalance < gift.price) return toast("Недостаточно WellTon");
  const { error } = await supabase.rpc("wellton_buy_gift_v1", { p_gift_id: gift.id });
  if (error) return toast("Ошибка покупки: " + error.message);
  toast("Подарок приобретён!");
  await wtRefresh();
}

async function wtClaimTime() {
  const { data, error } = await supabase.rpc("wellton_claim_time_v1");
  if (error) return toast("Ошибка: " + error.message);
  const earned = Number(data || 0);
  toast(earned > 0 ? `Начислено ${wtFormat(earned)} WT!` : "Пока недостаточно времени активности");
  await wtRefresh();
}

async function wtRequestPurchase() {
  const val = Number($("wtRubles")?.value);
  if (!val || val < 10) return toast("Минимальная сумма — 10 рублей");
  const { error } = await supabase.rpc("wellton_request_purchase_v1", { p_rubles: val });
  if (error) return toast("Ошибка заявки");
  $("wtRubles").value = "";
  toast("Заявка передана администрации");
}

async function wtLoadRequests() {
  const box = $("wtRequests");
  const { data, error } = await supabase.rpc("wellton_admin_list_requests_v1");
  if (error || !data) return;
  box.replaceChildren(...data.map(r => {
    const d = document.createElement("div");
    d.className = "list-item";
    d.innerHTML = `
      <div style="flex:1"><b>${esc(r.nick)}</b>: ${r.rubles} ₽ → ${r.wellton} WT</div>
      <button class="btn-primary" style="padding:4px 8px;font-size:12px">✓</button>
      <button class="btn-danger" style="padding:4px 8px;font-size:12px;margin-left:4px">✕</button>
    `;
    d.querySelectorAll("button")[0].onclick = async () => {
      await supabase.rpc("wellton_admin_decide_request_v1", { p_request_id: r.id, p_approve: true });
      wtLoadRequests();
    };
    d.querySelectorAll("button")[1].onclick = async () => {
      await supabase.rpc("wellton_admin_decide_request_v1", { p_request_id: r.id, p_approve: false });
      wtLoadRequests();
    };
    return d;
  }));
}

async function wtRefresh() {
  if (!user) return;
  await wtLoadBalance();
  await wtLoadGifts();
  const admin = $("wtAdminPanel");
  if (admin) {
    const { data } = await supabase.from("wellton_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    admin.classList.toggle("hidden", !data);
  }
}

function wtStartTimer() {
  if (welltonTimer) clearInterval(welltonTimer);
  supabase.rpc("wellton_ping_v1");
  welltonTimer = setInterval(() => {
    if (document.visibilityState === "visible" && user) {
      supabase.rpc("wellton_ping_v1");
    }
  }, 60000);
}

// ИНИЦИАЛИЗАЦИЯ
async function renderAll() {
  await loadChats();
  await renderProfile();
  renderFolders();
  wtCreateInterface();
  await wtRefresh();
  wtStartTimer();
}

async function startApp() {
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) {
    await loadProfile(data.session.user);
  } else {
    showAuth();
  }
}

startApp();
