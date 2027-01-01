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

const fmtDate = t => {
  if (!t) return "Неизвестно";
  return new Date(t).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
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

  if (inviteChannel) {
    await supabase.removeChannel(inviteChannel);
    inviteChannel = null;
  }

  const { error } = await supabase.auth.signOut();
  if (error) return toast("Не удалось выйти: " + error.message);

  user = null;
  chats = [];
  pendingInvites = [];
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

  // Получаем ник собеседника для каждого личного чата
  const personalIds = chats
    .filter(c => c.type === "chat")
    .map(c => c.id);

  if (personalIds.length) {
    const { data: members, error: membersError } = await supabase
      .from("chat_member")
      .select("chat_id,user_id")
      .in("chat_id", personalIds);

    if (!membersError && members?.length) {
      const otherIds = [...new Set(
        members.filter(m => m.user_id !== user.id).map(m => m.user_id)
      )];

      if (otherIds.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id,nick,username,avatar_url")
          .in("id", otherIds);

        const profileMap = new Map((profiles || []).map(p => [p.id, p]));

        chats.forEach(c => {
          if (c.type !== "chat") return;
          const member = members.find(
            m => m.chat_id === c.id && m.user_id !== user.id
          );
          const p = member ? profileMap.get(member.user_id) : null;

          if (p) {
            c.displayName = p.nick || p.username || c.name;
            c.otherUserId = p.id;
            c.otherUsername = p.username;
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
  inviteButton.style.cursor = "pointer";
  inviteButton.innerHTML = `
    <div class="avatar">🤖</div>
    <div style="flex:1;min-width:0">
      <div class="name">WexHaD</div>
      <div class="last">Приглашения и уведомления</div>
    </div>
    ${pendingInvites.length ? `<span class="invite-count">${pendingInvites.length}</span>` : ""}
  `;
  inviteButton.onclick = openInvitesModal;

  box.replaceChildren(
    inviteButton,
    ...chats.map(c => {
      const item = document.createElement("div");
      item.className = "list-item";

      const last = c.messages?.[c.messages.length - 1];
      const preview = last?.text || "Нет сообщений";
      const badge = c.type === "group" ? "👥" : c.type === "channel" ? "📣" : "";

      item.innerHTML = `
        <div class="avatar">${esc(c.icon || initials(chatDisplayName(c)))}</div>
        <div style="flex:1;min-width:0">
          <div class="name">${esc(chatDisplayName(c))} ${badge}</div>
          <div class="last">${esc(preview).slice(0,50)}</div>
        </div>`;

      item.onclick = () => openChat(c.id);
      return item;
    })
  );
}

// ОТКРЫТИЕ ЧАТА
async function openChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;

  currentChat = chat;
  $("chatName").textContent = chatDisplayName(chat);
  $("chatSub").textContent =
    chat.type === "channel" ? "канал" :
    chat.type === "group" ? "группа" : "личный чат";
  $("chatAvatar").textContent = chat.icon || initials(chatDisplayName(chat));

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

// REALTIME СООБЩЕНИЙ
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
// ОТПРАВКА СООБЩЕНИЙ
$("sendBtn").onclick = sendMessage;

$("input").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

async function sendMessage() {
  if (!user || !currentChat) return;

  const input = $("input");
  const text = input.value.trim();
  if (!text) return;

  input.value = "";

  const { error } = await supabase
    .from("messages")
    .insert({
      chat_id: currentChat.id,
      sender_id: user.id,
      text
    });

  if (error) {
    input.value = text;
    toast("Не удалось отправить сообщение: " + error.message);
    return;
  }

  await loadMessages(currentChat.id);
}

// ОТПРАВКА ФОТО
$("photoInput").onchange = async e => {
  const file = e.target.files?.[0];
  if (!file || !user || !currentChat) return;

  if (!file.type.startsWith("image/")) {
    toast("Выберите изображение");
    e.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    toast("Максимальный размер фото — 5 МБ");
    e.target.value = "";
    return;
  }

  toast("Загрузка фото...");

  const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const { data: uploaded, error: uploadError } = await supabase
    .storage
    .from("chat-media")
    .upload(path, file);

  if (uploadError) {
    console.error(uploadError);
    toast("Ошибка загрузки. Проверьте Storage и его политики.");
    e.target.value = "";
    return;
  }

  const { data: urlData } = supabase
    .storage
    .from("chat-media")
    .getPublicUrl(uploaded.path);

  const { error } = await supabase
    .from("messages")
    .insert({
      chat_id: currentChat.id,
      sender_id: user.id,
      photo_url: urlData.publicUrl,
      text: ""
    });

  if (error) {
    console.error(error);
    toast("Фото загружено, но сообщение не отправлено: " + error.message);
  } else {
    await loadMessages(currentChat.id);
  }

  e.target.value = "";
};

// ГОЛОСОВЫЕ СООБЩЕНИЯ
let mediaRecorder = null;
let audioChunks = [];
let recordingStream = null;

$("voiceBtn").onclick = async () => {
  if (!user || !currentChat) return;

  if (mediaRecorder?.state === "recording") {
    mediaRecorder.stop();
    $("voiceBtn").textContent = "🎙";
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return toast("Запись голоса не поддерживается этим браузером");
  }

  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];

    mediaRecorder = new MediaRecorder(recordingStream);

    mediaRecorder.ondataavailable = e => {
      if (e.data.size) audioChunks.push(e.data);
    };

    mediaRecorder.onstop = async () => {
      const blob = new Blob(audioChunks, {
        type: mediaRecorder.mimeType || "audio/webm"
      });

      recordingStream?.getTracks().forEach(track => track.stop());
      recordingStream = null;

      if (!blob.size) return toast("Запись пустая");

      const path = `${user.id}/${Date.now()}.webm`;

      const { data, error: uploadError } = await supabase
        .storage
        .from("chat-media")
        .upload(path, blob, { contentType: blob.type });

      if (uploadError) {
        console.error(uploadError);
        return toast("Не удалось загрузить аудио");
      }

      const { data: urlData } = supabase
        .storage
        .from("chat-media")
        .getPublicUrl(data.path);

      const { error } = await supabase
        .from("messages")
        .insert({
          chat_id: currentChat.id,
          sender_id: user.id,
          audio_url: urlData.publicUrl,
          text: ""
        });

      if (error) {
        toast("Ошибка отправки аудио: " + error.message);
      } else {
        await loadMessages(currentChat.id);
      }
    };

    mediaRecorder.start();
    $("voiceBtn").textContent = "⏹";
    toast("Идёт запись. Нажмите ещё раз для остановки.");

  } catch (err) {
    console.error(err);
    toast("Нет доступа к микрофону");
  }
};

// МЕНЮ СООБЩЕНИЯ
function openMsgMenu(id) {
  const message = currentChat?.messages.find(m => String(m.id) === String(id));
  if (!message) return;

  const menu = $("msgMenu");
  if (!menu) return;

  menu.innerHTML = `
    <button data-action="copy">📋 Копировать</button>
    <button data-action="forward">↗ Переслать</button>
    <button data-action="react">❤️ Реакция</button>
    ${message.me ? `<button data-action="delete">🗑 Удалить</button>` : ""}
  `;

  menu.classList.remove("hidden");

  menu.querySelectorAll("button").forEach(btn => {
    btn.onclick = async () => {
      const action = btn.dataset.action;
      menu.classList.add("hidden");

      if (action === "copy") {
        try {
          await navigator.clipboard.writeText(message.text || "");
          toast("Скопировано");
        } catch {
          toast("Не удалось скопировать");
        }
      }

      if (action === "delete") {
        const { error } = await supabase
          .from("messages")
          .delete()
          .eq("id", message.id)
          .eq("sender_id", user.id);

        if (error) return toast("Ошибка удаления: " + error.message);
        await loadMessages(currentChat.id);
      }

      if (action === "react") {
        const reacts = [...(message.reacts || []), "❤️"];

        const { error } = await supabase
          .from("messages")
          .update({ reacts })
          .eq("id", message.id);

        if (error) return toast("Не удалось поставить реакцию");
        await loadMessages(currentChat.id);
      }

      if (action === "forward") {
        openForwardModal(message);
      }
    };
  });
}

// ПЕРЕСЫЛКА
function openForwardModal(message) {
  const modal = $("forwardModal");
  if (!modal) return;

  modal.classList.remove("hidden");
  modal.innerHTML = `
    <div class="modal-card">
      <h3>Переслать сообщение</h3>
      <div id="forwardChatList"></div>
      <button id="closeForward">Закрыть</button>
    </div>
  `;

  const list = $("forwardChatList");

  chats.filter(c => c.id !== currentChat?.id).forEach(chat => {
    const button = document.createElement("button");
    button.className = "list-item";
    button.textContent = chatDisplayName(chat);
    button.onclick = async () => {
      const { error } = await supabase
        .from("messages")
        .insert({
          chat_id: chat.id,
          sender_id: user.id,
          text: message.text || "",
          forward_from: chatDisplayName(currentChat)
        });

      if (error) return toast("Ошибка пересылки: " + error.message);

      modal.classList.add("hidden");
      toast("Сообщение переслано");
    };
    list.appendChild(button);
  });

  $("closeForward").onclick = () => modal.classList.add("hidden");
}

// ПРОФИЛЬ
async function renderProfile() {
  if (!user) return;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error(error);
    return;
  }

  if (!profile) return;

  $("profileNick").textContent = profile.nick || "";
  $("profileUser").textContent = "@" + (profile.username || "");
  $("profileMail").textContent = user.email || "";

  if ($("profileAvatar")) {
    $("profileAvatar").textContent = profile.avatar_url ? "" : initials(profile.nick || "User");
    if (profile.avatar_url) {
      $("profileAvatar").style.backgroundImage = `url("${profile.avatar_url}")`;
      $("profileAvatar").style.backgroundSize = "cover";
    }
  }

  if ($("profileCreatedAt")) {
    $("profileCreatedAt").textContent = profile.created_at
      ? "Регистрация: " + new Date(profile.created_at).toLocaleDateString("ru-RU")
      : "";
  }
}

// ЗАГРУЗКА АВАТАРА
$("avatarInput").onchange = async e => {
  const file = e.target.files?.[0];
  if (!file || !user) return;

  if (!file.type.startsWith("image/")) {
    toast("Выберите изображение");
    return;
  }

  if (file.size > 3 * 1024 * 1024) {
    toast("Максимальный размер аватара — 3 МБ");
    return;
  }

  const path = `${user.id}/avatar-${Date.now()}`;

  const { data, error } = await supabase
    .storage
    .from("avatars")
    .upload(path, file, { upsert: true });

  if (error) {
    console.error(error);
    return toast("Ошибка загрузки аватара");
  }

  const { data: publicData } = supabase
    .storage
    .from("avatars")
    .getPublicUrl(data.path);

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: publicData.publicUrl })
    .eq("id", user.id);

  if (updateError) return toast("Не удалось сохранить аватар");

  await renderProfile();
  toast("Аватар обновлён");
  e.target.value = "";
};

// ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
async function renderAll() {
  await loadChats();
  await renderProfile();
}

async function startApp() {
  const { data } = await supabase.auth.getSession();

  if (data.session?.user) {
    const ok = await loadProfile(data.session.user);
    if (ok) await renderAll();
  } else {
    showAuth();
  }

  supabase.auth.onAuthStateChange(async (_event, session) => {
    if (session?.user && (!user || user.id !== session.user.id)) {
      const ok = await loadProfile(session.user);
      if (ok) await renderAll();
    }
  });
}

// =====================================
// WELLTON — ВНУТРЕННЯЯ ВАЛЮТА WEXHAD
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

function wtToast(message) {
  if (typeof toast === "function") toast(message);
}

function wtFormat(value) {
  return Number(value || 0).toFixed(2).replace(/\.?0+$/, "");
}

async function wtLoadBalance() {
  if (!user) return;

  const { data, error } = await supabase
    .from("wellton_wallets")
    .select("balance")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("WellTon balance:", error);
    return;
  }

  welltonBalance = Number(data?.balance || 0);
  wtUpdateBalance();
}

async function wtLoadGifts() {
  if (!user) return;

  const { data, error } = await supabase
    .from("wellton_user_gifts")
    .select("id,gift_id,purchased_at,equipped")
    .eq("user_id", user.id)
    .order("purchased_at", { ascending: false });

  if (error) {
    console.error("WellTon gifts:", error);
    return;
  }

  welltonGifts = data || [];
  welltonEquipped = welltonGifts.find(g => g.equipped) || null;

  wtRenderGifts();
  wtRenderProfileCard();
}

function wtUpdateBalance() {
  const balance = document.getElementById("wtBalance");
  if (balance) balance.textContent = wtFormat(welltonBalance) + " WT";

  const profileBalance = document.getElementById("wtProfileBalance");
  if (profileBalance) {
    profileBalance.textContent = wtFormat(welltonBalance) + " WellTon";
  }
}

function wtCreateInterface() {
  const app = document.getElementById("appScreen");
  if (!app || document.getElementById("tabWellTon")) return;

  const nav = document.querySelector(".nav") ||
    document.querySelector(".nav-bar") ||
    document.querySelector(".bottom-nav");

  const navParent = nav || document.querySelector(".nav-btn")?.parentElement;

  if (navParent) {
    const button = document.createElement("button");
    button.className = "nav-btn";
    button.dataset.tab = "WellTon";
    button.textContent = "💎 WellTon";
    button.onclick = () => wtOpenTab();
    navParent.appendChild(button);
  }

  const panel = document.createElement("section");
  panel.id = "tabWellTon";
  panel.className = "hidden";
  panel.style.padding = "16px";
  panel.innerHTML = `
    <div style="max-width:650px;margin:auto">
      <h2>💎 WellTon</h2>

      <div style="
        padding:20px;
        border-radius:18px;
        background:linear-gradient(135deg,#252b48,#151827);
        margin-bottom:18px
      ">
        <div style="opacity:.75">Ваш баланс</div>
        <div id="wtBalance" style="font-size:30px;font-weight:800">
          0.00 WT
        </div>
        <div style="opacity:.7;font-size:12px">
          Внутренняя валюта WexHaD
        </div>
      </div>

      <h3>⏱ Заработок</h3>
      <p>За каждые 20 минут активности начисляется 0.2 WellTon.</p>
      <button id="wtClaim" style="width:100%;padding:12px">
        Забрать заработанные WellTon
      </button>

      <h3 style="margin-top:24px">🎁 Подарки</h3>
      <div id="wtGiftList"></div>

      <h3 style="margin-top:24px">💳 Запрос на покупку</h3>
      <p>1 WellTon соответствует 10 рублям в расчёте заявки.</p>
      <p style="font-size:12px;opacity:.7">
        Это только запрос администратору. Приложение не принимает оплату.
      </p>
      <input id="wtRubles" type="number" min="10" step="10"
        placeholder="Сумма в рублях"
        style="width:100%;padding:12px;box-sizing:border-box">
      <button id="wtRequest" style="width:100%;padding:12px;margin-top:8px">
        Отправить запрос
      </button>

      <div id="wtAdminPanel" class="hidden">
        <h3 style="margin-top:24px">🛡 Панель администратора</h3>
        <button id="wtRefreshRequests">Обновить заявки</button>
        <div id="wtRequests"></div>
      </div>
    </div>
  `;

  app.appendChild(panel);

  document.getElementById("wtClaim").onclick = wtClaimTime;
  document.getElementById("wtRequest").onclick = wtRequestPurchase;
  document.getElementById("wtRefreshRequests").onclick = wtLoadRequests;

  wtRenderGifts();
}

function wtOpenTab() {
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === "WellTon");
  });

  ["Chats", "Folders", "Profile", "Settings", "WellTon"].forEach(t => {
    const panel = document.getElementById("tab" + t);
    if (panel) panel.classList.toggle("hidden", t !== "WellTon");
  });

  wtRefresh();
}

function wtRenderGifts() {
  const box = document.getElementById("wtGiftList");
  if (!box) return;

  box.replaceChildren();

  WELLTON_GIFTS.forEach(gift => {
    const owned = welltonGifts.some(g => g.gift_id === gift.id);

    const card = document.createElement("div");
    card.style.cssText = `
      display:flex;align-items:center;gap:12px;
      padding:12px;margin:8px 0;border-radius:14px;
      background:rgba(128,128,128,.12)
    `;

    const info = document.createElement("div");
    info.style.flex = "1";
    info.innerHTML = `
      <div style="font-size:24px">${gift.icon}</div>
      <b>${gift.name}</b>
      <div style="opacity:.7">${wtFormat(gift.price)} WT</div>
    `;

    const button = document.createElement("button");
    button.textContent = owned ? "Есть" : "Купить";
    button.disabled = owned;
    button.onclick = () => wtBuyGift(gift);

    card.append(info, button);
    box.appendChild(card);
  });
}

async function wtBuyGift(gift) {
  if (!user) return;

  if (welltonBalance < gift.price) {
    return wtToast("Недостаточно WellTon");
  }

  const { error } = await supabase.rpc("wellton_buy_gift_v1", {
    p_gift_id: gift.id
  });

  if (error) {
    console.error(error);
    return wtToast("Ошибка покупки: " + error.message);
  }

  wtToast("Подарок куплен!");
  await wtRefresh();
}

async function wtEquipGift(giftId) {
  const { error } = await supabase.rpc("wellton_equip_gift_v1", {
    p_gift_id: giftId
  });

  if (error) {
    console.error(error);
    return wtToast("Не удалось надеть подарок: " + error.message);
  }

  wtToast("Подарок отображается в профиле");
  await wtRefresh();
}

function wtRenderProfileCard() {
  const profile = document.getElementById("tabProfile");
  if (!profile) return;

  let card = document.getElementById("wtProfileCard");

  if (!welltonBalance && !welltonGifts.length) {
    card?.remove();
    return;
  }

  if (!card) {
    card = document.createElement("div");
    card.id = "wtProfileCard";
    card.style.cssText = `
      padding:14px;margin:14px 0;border-radius:16px;
      background:linear-gradient(135deg,#252b48,#151827);
      color:white
    `;
    profile.appendChild(card);
  }

  const equipped = welltonEquipped
    ? WELLTON_GIFTS.find(g => g.id === welltonEquipped.gift_id)
    : null;

  card.innerHTML = `
    <b>💎 WellTon</b>
    <div id="wtProfileBalance">${wtFormat(welltonBalance)} WellTon</div>
    <div style="font-size:25px;margin-top:8px">
      ${equipped ? equipped.icon : ""}
    </div>
    <button id="wtProfileOpen" style="margin-top:8px">
      Открыть WellTon
    </button>
  `;

  document.getElementById("wtProfileOpen").onclick = wtOpenTab;
}

async function wtClaimTime() {
  if (!user) return;

  const { data, error } = await supabase.rpc("wellton_claim_time_v1");

  if (error) {
    console.error(error);
    return wtToast("Не удалось получить награду: " + error.message);
  }

  const earned = Number(data || 0);

  if (earned > 0) {
    wtToast("Начислено " + wtFormat(earned) + " WellTon!");
  } else {
    wtToast("Пока недостаточно времени для награды");
  }

  await wtRefresh();
}

async function wtPing() {
  if (!user || document.visibilityState !== "visible") return;

  const { error } = await supabase.rpc("wellton_ping_v1");
  if (error) console.error("WellTon activity:", error);
}

function wtStartTimer() {
  if (welltonTimer) clearInterval(welltonTimer);

  wtPing();

  welltonTimer = setInterval(async () => {
    if (document.visibilityState !== "visible" || !user) return;
    await wtPing();
    await wtClaimTime();
  }, 60000);
}

async function wtRequestPurchase() {
  const input = document.getElementById("wtRubles");
  const rubles = Number(input?.value);

  if (!Number.isFinite(rubles) || rubles < 10 || rubles % 10 !== 0) {
    return wtToast("Введите сумму от 10 рублей, кратную 10");
  }

  const { error } = await supabase.rpc("wellton_request_purchase_v1", {
    p_rubles: rubles
  });

  if (error) {
    console.error(error);
    return wtToast("Ошибка отправки заявки: " + error.message);
  }

  input.value = "";
  wtToast("Заявка отправлена администратору");
}

async function wtLoadRequests() {
  const box = document.getElementById("wtRequests");
  if (!box) return;

  box.textContent = "Загрузка заявок...";

  const { data, error } = await supabase.rpc(
    "wellton_admin_list_requests_v1"
  );

  if (error) {
    console.error(error);
    box.textContent = "Не удалось загрузить заявки: " + error.message;
    return;
  }

  box.replaceChildren();

  (data || []).forEach(request => {
    const item = document.createElement("div");
    item.style.cssText = "padding:12px;margin:8px 0;border-radius:12px;background:rgba(128,128,128,.12)";

    const info = document.createElement("div");
    info.textContent =
      `${request.nick || request.username || "Пользователь"} — ` +
      `${request.rubles} ₽ → ${request.wellton} WT (${request.status})`;

    const approve = document.createElement("button");
    approve.textContent = "Одобрить";
    approve.onclick = () => wtDecideRequest(request.id, true);

    const reject = document.createElement("button");
    reject.textContent = "Отклонить";
    reject.onclick = () => wtDecideRequest(request.id, false);

    item.append(info, approve, reject);
    box.appendChild(item);
  });

  if (!data?.length) box.textContent = "Заявок пока нет";
}

async function wtDecideRequest(id, approve) {
  const { error } = await supabase.rpc("wellton_admin_decide_request_v1", {
    p_request_id: id,
    p_approve: approve
  });

  if (error) {
    console.error(error);
    return wtToast("Ошибка обработки заявки: " + error.message);
  }

  wtToast(approve ? "Заявка одобрена" : "Заявка отклонена");
  await wtLoadRequests();
}

async function wtRefresh() {
  await wtLoadBalance();
  await wtLoadGifts();

  const adminPanel = document.getElementById("wtAdminPanel");
  if (adminPanel) {
    const { data, error } = await supabase
      .from("wellton_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!error && data) {
      adminPanel.classList.remove("hidden");
    } else {
      adminPanel.classList.add("hidden");
    }
  }
}

// ПОКАЗ ПОДАРКА РЯДОМ С НИКОМ
async function wtGetUserGift(userId) {
  const { data, error } = await supabase
    .from("wellton_user_gifts")
    .select("gift_id")
    .eq("user_id", userId)
    .eq("equipped", true)
    .maybeSingle();

  if (error || !data) return "";

  return WELLTON_GIFTS.find(g => g.id === data.gift_id)?.icon || "";
}

// ЗАПУСК WELLTON
const wtOriginalStartApp = startApp;

startApp = async function() {
  await wtOriginalStartApp();

  wtCreateInterface();

  if (user) {
    await wtRefresh();
    wtStartTimer();
  }
};

supabase.auth.onAuthStateChange((_event, session) => {
  if (session?.user) {
    setTimeout(async () => {
      wtCreateInterface();
      await wtRefresh();
      wtStartTimer();
    }, 500);
  } else {
    if (welltonTimer) clearInterval(welltonTimer);
    welltonTimer = null;
  }
});

// СТАРТ ПРИЛОЖЕНИЯ
startApp();