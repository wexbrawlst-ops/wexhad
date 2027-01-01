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
let chats = [];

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

function fileToDataURL(file, cb) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => cb(r.result);
  r.readAsDataURL(file);
}

// ТЕМЫ
const themes = {
  midnight: {
    grad: "linear-gradient(135deg,#0b1020,#1a2650)",
    a: "#5eb5f7", a2: "#a16bff"
  },
  ocean: {
    grad: "linear-gradient(135deg,#043b5c,#0ea5e9)",
    a: "#67e8f9", a2: "#38bdf8"
  },
  sunset: {
    grad: "linear-gradient(135deg,#ff6a3d,#ffb037)",
    a: "#ffd27a", a2: "#ff8a5c"
  },
  forest: {
    grad: "linear-gradient(135deg,#0f3d2e,#2bb673)",
    a: "#86efac", a2: "#22c55e"
  },
  candy: {
    grad: "linear-gradient(135deg,#ff5f9e,#a16bff)",
    a: "#ffb3d1", a2: "#c4b5fd"
  }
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

  if (!settings.wallpaper) $("wallpaper").style.backgroundImage = t.grad;

  settings.theme = name;
  save();
  renderThemes();
  renderFolders();
}

function applyWallpaper(url) {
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
  $("authHint").textContent = reg
    ? "Создай аккаунт WexHaD"
    : "Войди в свой аккаунт WexHaD";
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
        username: newUsername || authUser.user_metadata?.username || ""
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
    avatar: p.avatar_url || null
  };

  save();
  showApp();
  await loadChats();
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

      if (error) {
        $("authBtn").disabled = false;
        return toast("Ошибка регистрации: " + error.message);
      }

      if (!data.user) {
        $("authBtn").disabled = false;
        return toast("Не удалось создать аккаунт");
      }

      if (!data.session) {
        $("authBtn").disabled = false;
        return toast("Аккаунт создан. Проверьте настройки подтверждения почты.");
      }

      const ok = await loadProfile(data.user, nick, username);
      $("authBtn").disabled = false;
      if (ok) toast("Аккаунт создан!");

    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: mail, password
      });

      if (error) {
        $("authBtn").disabled = false;
        return toast("Ошибка входа: " + error.message);
      }

      const ok = await loadProfile(data.user);
      $("authBtn").disabled = false;
      if (ok) toast("С возвращением!");
    }
  } catch (err) {
    console.error(err);
    $("authBtn").disabled = false;
    toast("Ошибка: " + err.message);
  }
};

// ВЫХОД
$("logoutBtn").onclick = async () => {
  if (!confirm("Выйти из аккаунта?")) return;

  if (realtimeChannel) {
    await supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }

  const { error } = await supabase.auth.signOut();
  if (error) return toast("Не удалось выйти: " + error.message);

  user = null;
  chats = [];
  save();
  showAuth();
  setAuthMode("login");
};

// ВКЛАДКИ
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    ["Chats", "Folders", "Profile", "Settings"].forEach(t => {
      $("tab" + t).classList.toggle("hidden", t !== btn.dataset.tab);
    });
  };
});

// ЗАГРУЗКА ЧАТОВ
async function loadChats() {
  if (!user) return;

  const { data: memberships, error: me } = await supabase
    .from("chat_member")
    .select("chat_id")
    .eq("user_id", user.id);

  if (me) {
    console.error(me);
    toast("Ошибка загрузки участников: " + me.message);
    return;
  }

  const ids = [...new Set((memberships || []).map(x => x.chat_id))];

  if (!ids.length) {
    chats = [];
    renderChats();
    return;
  }

  const { data, error } = await supabase
    .from("chats")
    .select("*")
    .in("id", ids)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    toast("Ошибка загрузки чатов: " + error.message);
    return;
  }

  chats = (data || []).map(c => ({ ...c, messages: [] }));
  renderChats();
}

function renderChats() {
  const box = $("chatList");
  if (!box) return;

  box.replaceChildren(...chats.map(c => {
    const item = document.createElement("div");
    item.className = "list-item";

    const last = c.messages?.[c.messages.length - 1];
    const preview = last?.text || "Нет сообщений";
    const badge = c.type === "group" ? "👥" : c.type === "channel" ? "📣" : "";

    item.innerHTML = `
      <div class="avatar">${esc(c.icon || initials(c.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="name">${esc(c.name)} ${badge}</div>
        <div class="last">${esc(preview).slice(0,50)}</div>
      </div>`;

    item.onclick = () => openChat(c.id);
    return item;
  }));
}

// ОТКРЫТИЕ ЧАТА
async function openChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;

  currentChat = chat;
  $("chatName").textContent = chat.name;
  $("chatSub").textContent =
    chat.type === "channel" ? "канал" :
    chat.type === "group" ? "группа" : "личный чат";
  $("chatAvatar").textContent = chat.icon || initials(chat.name);

  $("appScreen").classList.add("hidden");
  $("chatScreen").classList.remove("hidden");

  await loadMessages(id);
  subscribeToMessages(id);
  setTimeout(() => $("input").focus(), 100);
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

// ЗАГРУЗКА СООБЩЕНИЙ
async function loadMessages(chatId) {
  const chat = chats.find(c => c.id === chatId);
  if (!chat) return;

  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error(error);
    toast("Ошибка загрузки сообщений: " + error.message);
    return;
  }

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
  renderChats();
}

// REALTIME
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
    .subscribe(status => {
      if (status === "CHANNEL_ERROR") {
        console.error("Realtime channel error");
      }
    });
}

// ОТОБРАЖЕНИЕ СООБЩЕНИЙ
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
    const start = () => timer = setTimeout(() => openMsgMenu(m.id), 400);
    const cancel = () => clearTimeout(timer);

    d.addEventListener("touchstart", start, { passive: true });
    d.addEventListener("touchend", cancel);
    d.addEventListener("touchmove", cancel);
    d.addEventListener("mousedown", start);
    d.addEventListener("mouseup", cancel);
    d.addEventListener("mouseleave", cancel);
    return d;
  }));

  box.scrollTop = box.scrollHeight;
}

// ОТПРАВКА
$("form").addEventListener("submit", e => {
  e.preventDefault();
  sendText();
});

$("sendBtn").addEventListener("click", e => {
  e.preventDefault();
  sendText();
});

async function sendText() {
  const text = $("input").value.trim();
  if (!text || !currentChat || !user) return;

  $("sendBtn").disabled = true;

  const chatId = currentChat.id;
  const { data, error } = await supabase
    .from("messages")
    .insert({
      chat_id: chatId,
      sender_id: user.id,
      text
    })
    .select()
    .single();

  $("sendBtn").disabled = false;

  if (error) {
    console.error("SEND ERROR:", error);
    toast("Ошибка отправки: " + error.message);
    return;
  }

  $("input").value = "";
  await loadMessages(chatId);
}

// ФОТО И ГОЛОСОВЫЕ
$("photoInput").onchange = e => {
  const file = e.target.files[0];
  if (file) toast("Отправка фото пока не подключена");
  e.target.value = "";
};

$("voiceBtn").onclick = () => {
  toast("Голосовые пока не подключены");
};

// МЕНЮ СООБЩЕНИЙ
function openMsgMenu(msgId) {
  if (!currentChat) return;
  selectedMsg = { chatId: currentChat.id, msgId };
  $("msgMenu").classList.remove("hidden");
}

$("msgMenu").addEventListener("click", e => {
  if (e.target.id === "msgMenu") closeMsgMenu();
});

function closeMsgMenu() {
  $("msgMenu").classList.add("hidden");
  selectedMsg = null;
}

// РЕАКЦИИ
document.querySelectorAll("#msgMenu .reactions button").forEach(b => {
  b.onclick = async () => {
    if (!selectedMsg) return;

    const chat = chats.find(c => c.id === selectedMsg.chatId);
    const msg = chat?.messages.find(m => m.id === selectedMsg.msgId);

    if (!msg) return closeMsgMenu();

    if (!msg.me) {
      toast("Пока можно менять реакции только у своих сообщений");
      return closeMsgMenu();
    }

    const reacts = [...(msg.reacts || [])];
    const reaction = b.dataset.r;
    const index = reacts.indexOf(reaction);

    if (index >= 0) reacts.splice(index, 1);
    else reacts.push(reaction);

    const { error } = await supabase
      .from("messages")
      .update({ reacts })
      .eq("id", msg.id)
      .eq("sender_id", user.id);

    if (error) toast("Ошибка реакции: " + error.message);
    else await loadMessages(chat.id);

    closeMsgMenu();
  };
});

// ДЕЙСТВИЯ С СООБЩЕНИЕМ
document.querySelectorAll("#msgMenu .actions-list button").forEach(b => {
  b.onclick = async () => {
    if (!selectedMsg) return;

    const chat = chats.find(c => c.id === selectedMsg.chatId);
    const msg = chat?.messages.find(m => m.id === selectedMsg.msgId);

    if (!msg) return closeMsgMenu();

    const action = b.dataset.a;

    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(msg.text || "");
        toast("Скопировано");
      } catch {
        toast("Не удалось скопировать");
      }
      closeMsgMenu();

    } else if (action === "delete") {
      if (!msg.me) {
        toast("Можно удалять только свои сообщения");
        return closeMsgMenu();
      }

      const { error } = await supabase
        .from("messages")
        .delete()
        .eq("id", msg.id)
        .eq("sender_id", user.id);

      if (error) toast("Ошибка удаления: " + error.message);
      else {
        await loadMessages(chat.id);
        toast("Сообщение удалено");
      }
      closeMsgMenu();

    } else if (action === "forward") {
      openForward(msg);
    }
  };
});

// ПЕРЕСЫЛКА
function openForward(msg) {
  closeMsgMenu();
  const list = $("forwardList");

  list.replaceChildren(...chats.map(c => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="avatar">${esc(c.icon || initials(c.name))}</div>
      <div class="name">${esc(c.name)}</div>`;
    item.onclick = async () => {
      const { error } = await supabase
        .from("messages")
        .insert({
          chat_id: c.id,
          sender_id: user.id,
          text: msg.text || "",
          forward_from: currentChat?.name || "WexHaD"
        });

      if (error) {
        toast("Ошибка пересылки: " + error.message);
      } else {
        toast("Переслано в " + c.name);
        await loadMessages(c.id);
      }

      $("forwardModal").classList.add("hidden");
    };

    return item;
  }));

  $("forwardModal").classList.remove("hidden");
}

$("closeForward").onclick = () => {
  $("forwardModal").classList.add("hidden");
};

// НОВЫЙ ЧАТ
$("newChatBtn").onclick = () => $("newModal").classList.remove("hidden");
$("closeNew").onclick = () => $("newModal").classList.add("hidden");

// ПОЛУЧЕНИЕ ID АВТОРИЗОВАННОГО ПОЛЬЗОВАТЕЛЯ
async function getCurrentUserId() {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("AUTH USER ERROR:", error);
    toast("Ошибка авторизации: " + error.message);
    return null;
  }

  if (!data.user) {
    toast("Ты не авторизован. Войди в аккаунт заново.");
    return null;
  }

  user = {
    ...user,
    id: data.user.id,
    mail: data.user.email
  };

  return data.user.id;
}

// СОЗДАНИЕ ЛИЧНОГО ЧАТА
async function createPersonalChat(username) {
  if (!user) return toast("Сначала войди в аккаунт");

  const currentUserId = await getCurrentUserId();
  if (!currentUserId) return;

  username = username.trim().replace(/^@/, "").toLowerCase();

  if (!username) return;

  if (username === (user.username || "").toLowerCase()) {
    return toast("Нельзя создать чат с самим собой");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, nick")
    .ilike("username", username)
    .maybeSingle();

  if (profileError) {
    console.error(profileError);
    return toast("Ошибка поиска: " + profileError.message);
  }

  if (!profile) return toast("Пользователь не найден");

  const { data: myMemberships, error: myError } = await supabase
    .from("chat_member")
    .select("chat_id")
    .eq("user_id", currentUserId);

  if (myError) {
    console.error(myError);
    return toast("Ошибка поиска чатов: " + myError.message);
  }

  const myIds = (myMemberships || []).map(m => m.chat_id);

  if (myIds.length) {
    const { data: shared, error: sharedError } = await supabase
      .from("chat_member")
      .select("chat_id")
      .eq("user_id", profile.id)
      .in("chat_id", myIds);

    if (sharedError) {
      console.error(sharedError);
      return toast("Ошибка проверки чатов: " + sharedError.message);
    }

    for (const row of shared || []) {
      const existing = chats.find(c => c.id === row.chat_id && c.type === "chat");
      if (existing) {
        $("newModal").classList.add("hidden");
        return openChat(existing.id);
      }
    }
  }

  // Создаём чат с ID из Supabase Auth
  const { data: newChat, error: chatError } = await supabase
    .from("chats")
    .insert({
      type: "chat",
      name: profile.nick || profile.username,
      icon: "💬",
      created_by: currentUserId
    })
    .select()
    .single();

  if (chatError) {
    console.error("CREATE CHAT ERROR:", chatError);
    return toast("Ошибка создания чата: " + chatError.message);
  }

  // СНАЧАЛА добавляем себя
  const { error: selfError } = await supabase
    .from("chat_member")
    .insert({
      user_id: currentUserId,
      chat_id: newChat.id
    });

  if (selfError) {
    console.error(selfError);
    return toast("Ошибка добавления себя: " + selfError.message);
  }

  // ПОТОМ собеседника
  const { error: otherError } = await supabase
    .from("chat_member")
    .insert({
      user_id: profile.id,
      chat_id: newChat.id
    });

  if (otherError) {
    console.error(otherError);
    return toast("Ошибка добавления собеседника: " + otherError.message);
  }

  $("newModal").classList.add("hidden");
  await loadChats();
  toast("Личный чат создан!");
  await openChat(newChat.id);
}

// СОЗДАНИЕ ГРУПП И КАНАЛОВ
async function createGroupOrChannel(type, name) {
  if (!user) return toast("Сначала войди в аккаунт");

  const currentUserId = await getCurrentUserId();
  if (!currentUserId) return;

  const icon = type === "group" ? "👥" : "📣";

  const { data: newChat, error } = await supabase
    .from("chats")
    .insert({
      type,
      name,
      icon,
      created_by: currentUserId
    })
    .select()
    .single();

  if (error) {
    console.error("CREATE GROUP ERROR:", error);
    return toast("Ошибка создания: " + error.message);
  }

  const { error: memberError } = await supabase
    .from("chat_member")
    .insert({
      user_id: currentUserId,
      chat_id: newChat.id
    });

  if (memberError) {
    console.error(memberError);
    return toast("Ошибка добавления создателя: " + memberError.message);
  }

  $("newModal").classList.add("hidden");
  await loadChats();
  toast("Чат создан!");
  await openChat(newChat.id);
}

document.querySelectorAll("#newModal [data-type]").forEach(b => {
  b.onclick = async () => {
    const type = b.dataset.type;

    if (type === "chat") {
      const name = prompt("Введите username собеседника без @");
      if (name) await createPersonalChat(name);
      return;
    }

    const label = type === "group" ? "Название группы" : "Название канала";
    const name = prompt(label);

    if (name?.trim()) await createGroupOrChannel(type, name.trim());
  };
});

// ПОИСК
$("searchBtn").onclick = async () => {
  const q = prompt("Введите имя чата или @username");
  if (!q) return;

  const query = q.trim().replace(/^@/, "").toLowerCase();

  const found = chats.find(c => c.name.toLowerCase().includes(query));

  if (found) openChat(found.id);
  else toast("Чат не найден. Нажми +, чтобы создать новый.");
};

// ПРОСМОТР ПРОФИЛЯ СОБЕСЕДНИКА
function createProfileModal() {
  let modal = $("otherProfileModal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "otherProfileModal";
  modal.className = "modal hidden";

  modal.innerHTML = `
    <div class="glass" style="
      max-width:340px;width:90%;margin:12vh auto;
      padding:24px;text-align:center;border-radius:20px">
      <button id="closeOtherProfile" style="float:right">✕</button>
      <div id="otherProfileAvatar" class="avatar"
        style="width:90px;height:90px;margin:20px auto;font-size:32px"></div>
      <h2 id="otherProfileNick">Пользователь</h2>
      <p id="otherProfileUsername" class="muted"></p>
      <p id="otherProfileMail" class="muted"></p>
    </div>`;

  document.body.appendChild(modal);
  modal.addEventListener("click", e => {
    if (e.target === modal || e.target.id === "closeOtherProfile") {
      modal.classList.add("hidden");
    }
  });

  return modal;
}

async function openOtherProfile() {
  if (!currentChat || !user) return;

  const { data: members, error } = await supabase
    .from("chat_member")
    .select("user_id")
    .eq("chat_id", currentChat.id);

  if (error) {
    console.error(error);
    return toast("Не удалось загрузить участников: " + error.message);
  }

  const other = (members || []).find(m => m.user_id !== user.id);

  if (!other) {
    return toast("В этом чате пока нет другого участника");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, nick, username, avatar_url")
    .eq("id", other.user_id)
    .maybeSingle();

  if (profileError) {
    console.error(profileError);
    return toast("Ошибка загрузки профиля: " + profileError.message);
  }

  if (!profile) return toast("Профиль не найден");

  createProfileModal();

  $("otherProfileNick").textContent = profile.nick || "Пользователь";
  $("otherProfileUsername").textContent = profile.username
    ? "@" + profile.username
    : "Юзернейм не указан";

  $("otherProfileMail").textContent = "";

  const avatar = $("otherProfileAvatar");
  avatar.style.backgroundImage = profile.avatar_url
    ? `url("${profile.avatar_url}")`
    : "";
  avatar.style.backgroundSize = "cover";
  avatar.style.backgroundPosition = "center";
  avatar.textContent = profile.avatar_url ? "" : initials(profile.nick);

  $("otherProfileModal").classList.remove("hidden");
}

$("chatName").style.cursor = "pointer";
$("chatAvatar").style.cursor = "pointer";
$("chatName").onclick = openOtherProfile;
$("chatAvatar").onclick = openOtherProfile;

// ПАПКИ
function renderFolders() {
  const icons = themedIcons[settings.theme] || themedIcons.midnight;

  $("folderList").replaceChildren(...folders.map((f, i) => {
    if (!f.customIcon) f.icon = icons[i % icons.length];

    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="avatar">${esc(f.icon || "📁")}</div>
      <div class="name">${esc(f.name)}</div>
      <button class="icon-btn">🎨</button>
      <button class="icon-btn">✕</button>`;

    const [editBtn, delBtn] = item.querySelectorAll(".icon-btn");

    editBtn.onclick = e => {
      e.stopPropagation();
      openIconPicker(f);
    };

    delBtn.onclick = e => {
      e.stopPropagation();
      if (confirm("Удалить папку?")) {
        folders = folders.filter(x => x.id !== f.id);
        save();
        renderFolders();
      }
    };

    return item;
  }));
}

$("newFolderBtn").onclick = () => {
  const name = prompt("Название папки");
  if (!name) return;

  folders.push({
    id: Date.now(),
    name,
    icon: "📁",
    customIcon: false
  });

  save();
  renderFolders();
};

function openIconPicker(folder) {
  const icons = [
    ...(themedIcons[settings.theme] || []),
    "📁", "📂", "📌", "🔖", "🏷", "💼", "🗂", "📒"
  ];

  $("iconsGrid").replaceChildren(...icons.map(ic => {
    const b = document.createElement("button");
    b.textContent = ic;
    b.onclick = () => {
      folder.icon = ic;
      folder.customIcon = true;
      save();
      renderFolders();
      $("iconModal").classList.add("hidden");
    };
    return b;
  }));

  $("iconModal").classList.remove("hidden");
}

$("closeIconModal").onclick = () => $("iconModal").classList.add("hidden");

// МОЙ ПРОФИЛЬ
function renderProfile() {
  $("profileNick").value = user?.nick || "";
  $("profileUser").value = user?.username ? "@" + user.username : "";
  $("profileMail").value = user?.mail || "";

  const av = $("profileAvatar");
  av.style.backgroundImage = user?.avatar ? `url("${user.avatar}")` : "";
  av.style.backgroundSize = "cover";
  av.style.backgroundPosition = "center";
  av.textContent = user?.avatar ? "" : initials(user?.nick);
}

$("profileNick").onchange = async e => {
  if (!user) return;

  const nick = e.target.value.trim();
  if (!nick) return;

  const { error } = await supabase
    .from("profiles")
    .update({ nick })
    .eq("id", user.id);

  if (error) return toast("Не удалось изменить имя: " + error.message);

  user.nick = nick;
  save();
  toast("Имя сохранено");
};

$("profileUser").onchange = async e => {
  if (!user) return;

  const username = e.target.value.trim().replace(/^@/, "");

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    toast("Неверный username");
    renderProfile();
    return;
  }

  const { error } = await supabase
    .from("profiles")
    .update({ username })
    .eq("id", user.id);

  if (error) {
    toast("Не удалось изменить username: " + error.message);
    renderProfile();
    return;
  }

  user.username = username;
  save();
  renderProfile();
  toast("Username сохранён");
};

$("profileMail").onchange = () => {
  toast("Почту можно изменить в настройках аккаунта Supabase");
  renderProfile();
};

// ЗАГРУЗКА АВАТАРКИ В SUPABASE STORAGE
$("avatarInput").onchange = async e => {
  const file = e.target.files[0];
  if (!file || !user) return;

  if (!file.type.startsWith("image/")) {
    toast("Выбери изображение");
    e.target.value = "";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    toast("Аватар должен быть меньше 2 МБ");
    e.target.value = "";
    return;
  }

  toast("Загружаю аватарку...");

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = user.id + "/" + Date.now() + "." + ext;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(path, file, {
      upsert: true,
      contentType: file.type
    });

  if (uploadError) {
    console.error(uploadError);
    toast("Ошибка загрузки аватара: " + uploadError.message);
    e.target.value = "";
    return;
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  const avatarUrl = data.publicUrl;

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", user.id);

  if (updateError) {
    console.error(updateError);
    toast("Аватар загружен, но профиль не обновлён: " + updateError.message);
    e.target.value = "";
    return;
  }

  user.avatar = avatarUrl;
  save();
  renderProfile();
  toast("Аватарка сохранена и видна другим!");
  e.target.value = "";
};

// НАСТРОЙКИ
$("fontSize").oninput = e => {
  settings.fontSize = +e.target.value;
  $("fontSizeVal").textContent = settings.fontSize;
  document.body.style.setProperty("--fs", settings.fontSize + "px");
  save();
};

$("notifToggle").onchange = async e => {
  if (e.target.checked) {
    if (!("Notification" in window)) {
      toast("Браузер не поддерживает уведомления");
      e.target.checked = false;
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      toast("Разрешение отклонено");
      e.target.checked = false;
      return;
    }
  }

  settings.notif = e.target.checked;
  save();
};

function notify(title, body) {
  if (!settings.notif || !("Notification" in window)) return;
  if (Notification.permission === "granted") {
    try { new Notification(title, { body }); } catch {}
  }
}

$("wallpaperInput").onchange = e => {
  fileToDataURL(e.target.files[0], url => {
    settings.wallpaper = url;
    save();
    applyWallpaper(url);
  });
};

$("resetWallpaper").onclick = () => {
  settings.wallpaper = null;
  save();
  applyWallpaper(null);
};

// ЗАПУСК
function renderAll() {
  renderChats();
  renderFolders();
  renderProfile();
  renderThemes();
}

async function startApp() {
  showAuth();
  setAuthMode("register");

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error(error);
    return toast("Ошибка подключения: " + error.message);
  }

  if (!data.session?.user) return;

  const ok = await loadProfile(data.session.user);
  if (!ok) await supabase.auth.signOut();
}

startApp();