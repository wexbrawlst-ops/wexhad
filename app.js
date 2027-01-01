
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  "https://ityafrxbfgsgmcmyjnwv.supabase.co",
  "sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG"
);

const $ = (id) => document.getElementById(id);

const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    localStorage.setItem(k, JSON.stringify(v));
  }
};

// --- Состояние ---
let user = null;
let authMode = "register";
let currentChat = null;
let selectedMsg = null;
let mediaRec = null;
let mediaChunks = [];

let chats = store.get("chats", [
  {
    id: 1,
    type: "chat",
    name: "Избранное",
    icon: "⭐",
    messages: [
      { id: 1, text: "Это ваши заметки", me: false, time: Date.now() }
    ]
  },
  {
    id: 2,
    type: "channel",
    name: "WexHaD News",
    icon: "📣",
    messages: [
      { id: 1, text: "Добро пожаловать в WexHaD!", me: false, time: Date.now() }
    ]
  }
]);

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

const save = () => {
  store.set("user", user);
  store.set("chats", chats);
  store.set("folders", folders);
  store.set("settings", settings);
};

// --- Утилиты ---
const initials = s => (s || "?").trim().slice(0, 1).toUpperCase();

const esc = s => String(s).replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const fmtTime = t => {
  const d = new Date(t);
  return d.getHours().toString().padStart(2, "0") + ":" +
    d.getMinutes().toString().padStart(2, "0");
};

const toast = msg => {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(window._tt);
  window._tt = setTimeout(() => t.classList.add("hidden"), 2500);
};

const fileToDataURL = (file, cb) => {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => cb(r.result);
  r.readAsDataURL(file);
};

// --- Темы ---
const themes = {
  midnight: {
    grad: "linear-gradient(135deg,#0b1020,#1a2650)",
    a: "#5eb5f7",
    a2: "#a16bff"
  },
  ocean: {
    grad: "linear-gradient(135deg,#043b5c,#0ea5e9)",
    a: "#67e8f9",
    a2: "#38bdf8"
  },
  sunset: {
    grad: "linear-gradient(135deg,#ff6a3d,#ffb037)",
    a: "#ffd27a",
    a2: "#ff8a5c"
  },
  forest: {
    grad: "linear-gradient(135deg,#0f3d2e,#2bb673)",
    a: "#86efac",
    a2: "#22c55e"
  },
  candy: {
    grad: "linear-gradient(135deg,#ff5f9e,#a16bff)",
    a: "#ffb3d1",
    a2: "#c4b5fd"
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

  if (!settings.wallpaper) {
    $("wallpaper").style.backgroundImage = t.grad;
  }

  settings.theme = name;
  save();

  renderThemes();
  renderFolders();
  renderChats();
}

function applyWallpaper(url) {
  if (url) {
    $("wallpaper").style.backgroundImage = `url(${url})`;
  } else {
    applyTheme(settings.theme);
  }
}

function renderThemes() {
  const box = $("themesBox");

  box.replaceChildren(...Object.entries(themes).map(([name, t]) => {
    const b = document.createElement("button");

    b.className = "theme-chip" +
      (settings.theme === name ? " active" : "");

    b.style.background = t.grad;

    b.textContent = {
      midnight: "Полночь",
      ocean: "Океан",
      sunset: "Закат",
      forest: "Лес",
      candy: "Карамель"
    }[name];

    b.onclick = () => applyTheme(name);

    return b;
  }));
}

// --- Экраны ---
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
  document.body.style.setProperty("--fs", settings.fontSize + "px");
  $("fontSize").value = settings.fontSize;
  $("fontSizeVal").textContent = settings.fontSize;
  $("notifToggle").checked = !!settings.notif;
}

// --- Авторизация ---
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

  const register = mode === "register";

  $("authTitle").textContent = register ? "Регистрация" : "Вход";
  $("authBtn").textContent = register ? "Зарегистрироваться" : "Войти";
  $("authModeBtn").textContent = register
    ? "Уже есть аккаунт? Войти"
    : "Нет аккаунта? Зарегистрироваться";

  $("registerFields").classList.toggle("hidden", !register);
  passwordConfirm.classList.toggle("hidden", !register);

  $("authPassword").autocomplete = register
    ? "new-password"
    : "current-password";

  $("authHint").textContent = register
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

  let finalProfile = profile;

  if (!finalProfile) {
    const newProfile = {
      id: authUser.id,
      nick: newNick || authUser.user_metadata?.nick || "Пользователь",
      username: newUsername || authUser.user_metadata?.username || ""
    };

    const { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert(newProfile)
      .select()
      .single();

    if (insertError) {
      console.error(insertError);
      toast("Ошибка создания профиля: " + insertError.message);
      return false;
    }

    finalProfile = inserted;
  }

  user = {
    id: authUser.id,
    nick: finalProfile.nick,
    username: finalProfile.username,
    mail: authUser.email,
    avatar: finalProfile.avatar_url || null
  };

  save();
  showApp();
  return true;
}

$("authBtn").onclick = async () => {
  const nick = $("authNick").value.trim();
  const username = $("authUser").value.trim().replace(/^@/, "");
  const mail = $("authMail").value.trim().toLowerCase();
  const password = $("authPassword").value;
  const confirmPassword = passwordConfirm.value;

  if (!mail || !password) {
    return toast("Заполните почту и пароль");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    return toast("Проверьте адрес почты");
  }

  if (password.length < 6) {
    return toast("Пароль должен быть не короче 6 символов");
  }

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
        options: {
          data: {
            nick,
            username
          }
        }
      });

      if (error) {
        console.error(error);
        $("authBtn").disabled = false;
        return toast("Ошибка регистрации: " + error.message);
      }

      if (!data.user) {
        $("authBtn").disabled = false;
        return toast("Не удалось создать аккаунт");
      }

      if (!data.session) {
        $("authBtn").disabled = false;
        return toast("Аккаунт создан. Проверьте почту для подтверждения.");
      }

      const success = await loadProfile(data.user, nick, username);

      $("authBtn").disabled = false;

      if (success) {
        toast("Аккаунт создан! Добро пожаловать!");
      }

    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: mail,
        password
      });

      if (error) {
        console.error(error);
        $("authBtn").disabled = false;
        return toast("Ошибка входа: " + error.message);
      }

      if (!data.user) {
        $("authBtn").disabled = false;
        return toast("Не удалось войти");
      }

      const success = await loadProfile(data.user);

      $("authBtn").disabled = false;

      if (success) {
        toast("С возвращением!");
      }
    }
  } catch (err) {
    console.error(err);
    $("authBtn").disabled = false;
    toast("Произошла ошибка. Попробуйте ещё раз.");
  }
};

// --- Выход ---
$("logoutBtn").onclick = async () => {
  if (!confirm("Выйти из аккаунта?")) return;

  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error(error);
    return toast("Не удалось выйти");
  }

  user = null;
  save();
  showAuth();
  setAuthMode("login");
};

// --- Вкладки ---
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".nav-btn").forEach(b => {
      b.classList.remove("active");
    });

    btn.classList.add("active");

    ["Chats", "Folders", "Profile", "Settings"].forEach(t => {
      $("tab" + t).classList.toggle(
        "hidden",
        t !== btn.dataset.tab
      );
    });
  };
});

// --- Чаты ---
function renderChats() {
  $("chatList").replaceChildren(...chats.map(c => {
    const item = document.createElement("div");

    item.className = "list-item";

    const last = c.messages[c.messages.length - 1];

    const preview = last
      ? (last.text || (last.photo ? "📷 Фото" : last.audio ? "🎤 Голосовое" : ""))
      : "Нет сообщений";

    const typeBadge =
      c.type === "group" ? `<span class="badge">👥</span>` :
      c.type === "channel" ? `<span class="badge">📣</span>` : "";

    item.innerHTML = `
      <div class="avatar">${esc(c.icon || initials(c.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="name">${esc(c.name)} ${typeBadge}</div>
        <div class="last">${esc(preview).slice(0, 50)}</div>
      </div>
    `;

    item.onclick = () => openChat(c.id);

    return item;
  }));
}

function openChat(id) {
  currentChat = chats.find(c => c.id === id);

  if (!currentChat) return;

  $("chatName").textContent = currentChat.name;

  $("chatSub").textContent =
    currentChat.type === "channel" ? "канал" :
    currentChat.type === "group" ? "группа" : "онлайн";

  $("chatAvatar").textContent =
    currentChat.icon || initials(currentChat.name);

  $("appScreen").classList.add("hidden");
  $("chatScreen").classList.remove("hidden");

  renderMessages();

  setTimeout(() => $("input").focus(), 100);
}

function closeChat() {
  $("chatScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  currentChat = null;
}

$("backBtn").onclick = closeChat;

// --- Сообщения ---
function renderMessages() {
  const box = $("messages");

  box.replaceChildren(...currentChat.messages.map(m => {
    const d = document.createElement("div");

    d.className = "msg " + (m.me ? "me" : "them");
    d.dataset.id = m.id;

    let html = "";

    if (m.forwardFrom) {
      html += `<div class="fwd">↪ Переслано из «${esc(m.forwardFrom)}»</div>`;
    }

    if (m.photo) {
      html += `<img src="${m.photo}" alt="">`;
    }

    if (m.audio) {
      html += `<audio controls src="${m.audio}"></audio>`;
    }

    if (m.text) {
      html += `<div>${esc(m.text)}</div>`;
    }

    html += `<div class="time">${fmtTime(m.time || Date.now())}</div>`;

    if (m.reacts && m.reacts.length) {
      html += `<div class="reacts">${m.reacts.map(r => `<span>${r}</span>`).join("")}</div>`;
    }

    d.innerHTML = html;

    let timer;

    const start = () => {
      timer = setTimeout(() => openMsgMenu(m.id), 400);
    };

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

// --- Отправка текста ---
$("form").addEventListener("submit", e => {
  e.preventDefault();
  sendText();
});

$("sendBtn").addEventListener("click", e => {
  e.preventDefault();
  sendText();
});

function sendText() {
  const text = $("input").value.trim();

  if (!text || !currentChat) return;

  pushMsg({ text });
  $("input").value = "";
}

// --- Отправка фото ---
$("photoInput").onchange = e => {
  const file = e.target.files[0];

  if (!file || !currentChat) return;

  fileToDataURL(file, url => {
    pushMsg({ photo: url });
  });

  e.target.value = "";
};

// --- Голосовые ---
$("voiceBtn").onclick = async () => {
  if (!currentChat) return;

  if (mediaRec && mediaRec.state === "recording") {
    mediaRec.stop();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    mediaRec = new MediaRecorder(stream);
    mediaChunks = [];

    mediaRec.ondataavailable = e => mediaChunks.push(e.data);

    mediaRec.onstop = () => {
      stream.getTracks().forEach(t => t.stop());

      const blob = new Blob(mediaChunks, {
        type: "audio/webm"
      });

      const reader = new FileReader();

      reader.onload = () => pushMsg({ audio: reader.result });
      reader.readAsDataURL(blob);

      $("voiceBtn").classList.remove("rec");
    };

    mediaRec.start();
    $("voiceBtn").classList.add("rec");

    toast("Запись... нажмите ещё раз для остановки");

  } catch (err) {
    console.error(err);
    toast("Нет доступа к микрофону");
  }
};

function pushMsg(obj) {
  const msg = {
    id: Date.now() + Math.random(),
    me: true,
    time: Date.now(),
    ...obj
  };

  currentChat.messages.push(msg);

  save();
  renderMessages();
  renderChats();

  if (settings.notif) {
    notify(currentChat.name, obj.text || "📷/🎤");
  }
}

// --- Меню сообщения ---
function openMsgMenu(msgId) {
  selectedMsg = {
    chatId: currentChat.id,
    msgId
  };

  $("msgMenu").classList.remove("hidden");
}

$("msgMenu").addEventListener("click", e => {
  if (e.target.id === "msgMenu") closeMsgMenu();
});

function closeMsgMenu() {
  $("msgMenu").classList.add("hidden");
  selectedMsg = null;
}

document.querySelectorAll("#msgMenu .reactions button").forEach(b => {
  b.onclick = () => {
    if (!selectedMsg) return;

    const chat = chats.find(c => c.id === selectedMsg.chatId);
    const m = chat.messages.find(x => x.id === selectedMsg.msgId);

    m.reacts = m.reacts || [];

    const r = b.dataset.r;
    const i = m.reacts.indexOf(r);

    if (i >= 0) {
      m.reacts.splice(i, 1);
    } else {
      m.reacts.push(r);
    }

    save();
    renderMessages();
    closeMsgMenu();
  };
});

document.querySelectorAll("#msgMenu .actions-list button").forEach(b => {
  b.onclick = () => {
    if (!selectedMsg) return;

    const chat = chats.find(c => c.id === selectedMsg.chatId);
    const idx = chat.messages.findIndex(x => x.id === selectedMsg.msgId);
    const m = chat.messages[idx];

    const act = b.dataset.a;

    if (act === "copy") {
      navigator.clipboard?.writeText(m.text || "")
        .then(() => toast("Скопировано"));

      closeMsgMenu();

    } else if (act === "delete") {
      chat.messages.splice(idx, 1);

      save();
      renderMessages();
      renderChats();
      closeMsgMenu();

    } else if (act === "forward") {
      openForward(m);
    }
  };
});

// --- Пересылка ---
function openForward(msg) {
  closeMsgMenu();

  const list = $("forwardList");

  list.replaceChildren(...chats.map(c => {
    const it = document.createElement("div");

    it.className = "list-item";

    it.innerHTML = `
      <div class="avatar">${esc(c.icon || initials(c.name))}</div>
      <div class="name">${esc(c.name)}</div>
    `;

    it.onclick = () => {
      c.messages.push({
        id: Date.now() + Math.random(),
        me: true,
        time: Date.now(),
        text: msg.text,
        photo: msg.photo,
        audio: msg.audio,
        forwardFrom: currentChat.name
      });

      save();
      toast("Переслано в " + c.name);

      $("forwardModal").classList.add("hidden");

      renderChats();

      if (c.id === currentChat.id) {
        renderMessages();
      }
    };

    return it;
  }));

  $("forwardModal").classList.remove("hidden");
}

$("closeForward").onclick = () => {
  $("forwardModal").classList.add("hidden");
};

// --- Новый чат, группа, канал ---
$("newChatBtn").onclick = () => {
  $("newModal").classList.remove("hidden");
};

$("closeNew").onclick = () => {
  $("newModal").classList.add("hidden");
};

document.querySelectorAll("#newModal [data-type]").forEach(b => {
  b.onclick = () => {
    const type = b.dataset.type;

    const label = {
      chat: "Чат с @username или имя",
      group: "Название группы",
      channel: "Название канала"
    }[type];

    const name = prompt(label);

    if (!name) return;

    const icon = {
      chat: "💬",
      group: "👥",
      channel: "📣"
    }[type];

    chats.push({
      id: Date.now(),
      type,
      name,
      icon,
      messages: []
    });

    save();
    renderChats();

    $("newModal").classList.add("hidden");
  };
});

// --- Поиск ---
$("searchBtn").onclick = () => {
  const q = prompt("Поиск по чатам (имя или @username)");

  if (!q) return;

  const low = q.toLowerCase().replace(/^@/, "");

  const found = chats.find(c =>
    c.name.toLowerCase().includes(low)
  );

  if (found) {
    openChat(found.id);
  } else {
    toast("Ничего не найдено");
  }
};

// --- Папки ---
function renderFolders() {
  const icons = themedIcons[settings.theme] || themedIcons.midnight;

  $("folderList").replaceChildren(...folders.map((f, i) => {
    if (!f.customIcon) {
      f.icon = icons[i % icons.length];
    }

    const item = document.createElement("div");

    item.className = "list-item";

    item.innerHTML = `
      <div class="avatar">${esc(f.icon || "📁")}</div>
      <div class="name">${esc(f.name)}</div>
      <button class="icon-btn" title="Иконка">🎨</button>
      <button class="icon-btn" title="Удалить">✕</button>
    `;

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
  const grid = $("iconsGrid");

  const icons = [
    ...(themedIcons[settings.theme] || []),
    "📁", "📂", "📌", "🔖", "🏷", "💼", "🗂", "📒"
  ];

  grid.replaceChildren(...icons.map(ic => {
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

$("closeIconModal").onclick = () => {
  $("iconModal").classList.add("hidden");
};


// --- Профиль ---
function renderProfile() {
  $("profileNick").value = user?.nick || "";
  $("profileUser").value = user?.username ? "@" + user.username : "";
  $("profileMail").value = user?.mail || "";

  const av = $("profileAvatar");

  if (user?.avatar) {
    av.style.backgroundImage = `url(${user.avatar})`;
    av.textContent = "";
  } else {
    av.style.backgroundImage = "";
    av.textContent = initials(user?.nick);
  }
}

$("profileNick").oninput = e => {
  if (!user) return;
  user.nick = e.target.value;
  save();
};

$("profileUser").oninput = e => {
  if (!user) return;
  user.username = e.target.value.replace(/^@/, "");
  save();
};

$("profileMail").oninput = e => {
  if (!user) return;
  user.mail = e.target.value;
  save();
};

$("avatarInput").onchange = e => {
  if (!user) return;

  fileToDataURL(e.target.files[0], url => {
    user.avatar = url;
    save();
    renderProfile();
  });
};

// --- Настройки ---
$("fontSize").oninput = e => {
  settings.fontSize = +e.target.value;

  $("fontSizeVal").textContent = settings.fontSize;

  document.body.style.setProperty(
    "--fs",
    settings.fontSize + "px"
  );

  save();
};

$("notifToggle").onchange = async e => {
  if (e.target.checked) {
    if (!("Notification" in window)) {
      toast("Ваш браузер не поддерживает уведомления");
      e.target.checked = false;
      return;
    }

    const p = await Notification.requestPermission();

    if (p !== "granted") {
      toast("Разрешение отклонено");
      e.target.checked = false;
      return;
    }
  }

  settings.notif = e.target.checked;
  save();
};

function notify(title, body) {
  if (!settings.notif || Notification.permission !== "granted") return;

  try {
    new Notification(title, { body });
  } catch {}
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

// --- Запуск приложения ---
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
    return toast("Ошибка подключения к аккаунту");
  }

  const sessionUser = data.session?.user;

  if (!sessionUser) return;

  const success = await loadProfile(sessionUser);

  if (!success) {
    await supabase.auth.signOut();
  }
}

startApp();
