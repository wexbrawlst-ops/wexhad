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
let editingMessageId = null;

let realtimeChannel = null;
let inviteChannel = null;
let presenceChannel = null;
let onlineUserIds = new Set();
let typingTimeout = null;

let chats = [];
let pendingInvites = [];
let blockedUsers = new Set();
let editingFolderId = null;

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
  if (!t) return "";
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

// =====================================
// ТЕМЫ И ОФОРМЛЕНИЕ
// =====================================
const themes = {
  midnight: { grad: "linear-gradient(135deg,#0b1020,#1a2650)", a: "#5eb5f7", a2: "#a16bff" },
  ocean:    { grad: "linear-gradient(135deg,#043b5c,#0ea5e9)", a: "#67e8f9", a2: "#38bdf8" },
  sunset:   { grad: "linear-gradient(135deg,#ff6a3d,#ffb037)", a: "#ffd27a", a2: "#ff8a5c" },
  forest:   { grad: "linear-gradient(135deg,#0f3d2e,#2bb673)", a: "#86efac", a2: "#22c55e" },
  candy:    { grad: "linear-gradient(135deg,#ff5f9e,#a16bff)", a: "#ffb3d1", a2: "#c4b5fd" }
};

const themedIcons = {
  midnight: ["🌙","⭐","✨","🌌","💫","🪐","🌃","🔮","🛸","🌠","☁️","❄️"],
  ocean:    ["🌊","🐳","🐬","🐚","🏝","⛵","🐠","🦑","💧","🫧","🏄","🧊"],
  sunset:   ["🌅","🔥","☀️","🌴","🍊","🌺","🏜","🥭","🌞","🍑","🌇","🏖"],
  forest:   ["🌲","🍃","🍄","🦊","🌿","🌳","🐸","🍀","🌱","🐢","🦔","🪵"],
  candy:    ["🍭","🍬","🧁","🍩","🌸","💗","🦄","🍰","🍓","🍧","🌈","💖"]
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

// =====================================
// НАСТРОЙКИ И СМЕНА ПАРОЛЯ
// =====================================
function applySettings() {
  $("fontSize").value = settings.fontSize;
  $("fontSizeVal").textContent = settings.fontSize;
  $("notifToggle").checked = !!settings.notif;
  document.body.style.setProperty("--fs", settings.fontSize + "px");
}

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

// СМЕНА ПАРОЛЯ (ТОП 4)
$("changePassBtn").onclick = async () => {
  const newPass = $("newPassInput").value;
  if (!newPass || newPass.length < 6) return toast("Пароль должен быть от 6 символов");
  const { error } = await supabase.auth.updateUser({ password: newPass });
  if (error) return toast("Ошибка смены пароля: " + error.message);
  $("newPassInput").value = "";
  toast("Пароль успешно обновлён!");
};

// =====================================
// ЧЁРНЫЙ СПИСОК (БЛОКИРОВКА - ТОП 4)
// =====================================
async function loadBlockedUsers() {
  if (!user) return;
  const { data } = await supabase.from("blocked_users").select("blocked_id").eq("blocker_id", user.id);
  blockedUsers = new Set((data || []).map(b => b.blocked_id));
}

$("chatMenuBtn").onclick = () => {
  if (!currentChat || currentChat.type !== "chat") return;
  const isBlocked = blockedUsers.has(currentChat.otherUserId);
  $("chatActionsTitle").textContent = currentChat.displayName;
  $("blockUserBtn").textContent = isBlocked ? "✅ Разблокировать" : "🚫 Заблокировать собеседника";
  $("chatActionsModal").classList.remove("hidden");
};

$("closeChatActions").onclick = () => $("chatActionsModal").classList.add("hidden");

$("blockUserBtn").onclick = async () => {
  if (!currentChat || !currentChat.otherUserId) return;
  const otherId = currentChat.otherUserId;
  const isBlocked = blockedUsers.has(otherId);

  if (isBlocked) {
    await supabase.from("blocked_users").delete().eq("blocker_id", user.id).eq("blocked_id", otherId);
    blockedUsers.delete(otherId);
    toast("Пользователь разблокирован");
  } else {
    await supabase.from("blocked_users").insert({ blocker_id: user.id, blocked_id: otherId });
    blockedUsers.add(otherId);
    toast("Пользователь заблокирован");
  }
  $("chatActionsModal").classList.add("hidden");
};

// =====================================
// REALTIME ОНЛАЙН (PRESENCE - ТОП 1)
// =====================================
function initPresence() {
  if (!user) return;
  if (presenceChannel) supabase.removeChannel(presenceChannel);

  presenceChannel = supabase.channel("online-presence", {
    config: { presence: { key: user.id } }
  });

  presenceChannel
    .on("presence", { event: "sync" }, () => {
      const state = presenceChannel.presenceState();
      onlineUserIds = new Set(Object.keys(state));
      updateChatHeaderOnline();
    })
    .subscribe(async status => {
      if (status === "SUBSCRIBED") {
        await presenceChannel.track({ user_id: user.id, online_at: Date.now() });
      }
    });
}

function updateChatHeaderOnline() {
  if (!currentChat) return;
  if (currentChat.type !== "chat") {
    $("chatSub").textContent = currentChat.type === "channel" ? "канал" : "группа";
    return;
  }
  const isOnline = onlineUserIds.has(currentChat.otherUserId);
  $("chatSub").textContent = isOnline ? "в сети" : "не в сети";
  $("chatSub").style.color = isOnline ? "#4ade80" : "rgba(255,255,255,.65)";
}

// =====================================
// ПАПКИ И ИКОНКИ
// =====================================
function renderFolders() {
  const box = $("folderList");
  if (!box) return;
  box.replaceChildren(...folders.map(f => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `
      <div class="avatar sm" style="cursor:pointer" title="Сменить иконку">${esc(f.icon || "📂")}</div>
      <div class="name" style="flex:1">${esc(f.name)}</div>
      <span class="badge">${chats.length}</span>
    `;
    item.querySelector(".avatar").onclick = (e) => {
      e.stopPropagation();
      openIconModal(f.id);
    };
    return item;
  }));
}

$("newFolderBtn").onclick = () => {
  const name = prompt("Введите название новой папки:");
  if (!name || !name.trim()) return;
  folders.push({ id: Date.now(), name: name.trim(), icon: "📁" });
  save();
  renderFolders();
  toast("Папка создана");
};

function openIconModal(folderId) {
  editingFolderId = folderId;
  const modal = $("iconModal");
  const grid = $("iconsGrid");
  if (!modal || !grid) return;
  
  const currentIcons = themedIcons[settings.theme] || themedIcons.midnight;
  grid.replaceChildren(...currentIcons.map(icon => {
    const btn = document.createElement("button");
    btn.textContent = icon;
    btn.onclick = () => {
      const f = folders.find(x => x.id === editingFolderId);
      if (f) {
        f.icon = icon;
        save();
        renderFolders();
      }
      modal.classList.add("hidden");
    };
    return btn;
  }));
  modal.classList.remove("hidden");
}
$("closeIconModal").onclick = () => $("iconModal").classList.add("hidden");

// =====================================
// НАВИГАЦИЯ
// =====================================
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

function switchTab(targetTab) {
  document.querySelectorAll(".nav-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === targetTab);
  });
  ["Chats", "Folders", "Profile", "Settings", "WellTon"].forEach(t => {
    const el = $("tab" + t);
    if (el) el.classList.toggle("hidden", t !== targetTab);
  });
  if (targetTab === "WellTon") wtRefresh();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});

// =====================================
// АВТОРИЗАЦИЯ
// =====================================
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
  $("authModeBtn").textContent = reg ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться";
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
    const { data } = await supabase
      .from("profiles")
      .insert({
        id: authUser.id,
        nick: newNick || authUser.user_metadata?.nick || "Пользователь",
        username: newUsername || authUser.user_metadata?.username || `user_${authUser.id.slice(0, 5)}`
      })
      .select()
      .single();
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
  await loadBlockedUsers();
  await loadChats();
  await loadInvites();
  subscribeToInvites();
  initPresence();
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
      await loadProfile(data.user, nick, username);
      toast("Аккаунт создан!");
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (error) throw error;
      await loadProfile(data.user);
      toast("С возвращением!");
    }
  } catch (err) {
    toast("Ошибка: " + err.message);
  } finally {
    $("authBtn").disabled = false;
  }
};

$("logoutBtn").onclick = async () => {
  if (!confirm("Выйти из аккаунта?")) return;
  if (realtimeChannel) { await supabase.removeChannel(realtimeChannel); realtimeChannel = null; }
  if (inviteChannel) { await supabase.removeChannel(inviteChannel); inviteChannel = null; }
  if (presenceChannel) { await supabase.removeChannel(presenceChannel); presenceChannel = null; }
  await supabase.auth.signOut();
  user = null;
  chats = [];
  pendingInvites = [];
  save();
  showAuth();
  setAuthMode("login");
};

// =====================================
// ИНВАЙТЫ
// =====================================
async function loadInvites() {
  if (!user) return;
  const { data } = await supabase.from("invites").select("*, chats(name)").eq("invitee_id", user.id).eq("status", "pending");
  pendingInvites = data || [];
  renderChats();
}

function subscribeToInvites() {
  if (!user) return;
  if (inviteChannel) supabase.removeChannel(inviteChannel);
  inviteChannel = supabase
    .channel("user-invites-" + user.id)
    .on("postgres_changes", { event: "*", schema: "public", table: "invites", filter: "invitee_id=eq." + user.id }, () => {
      loadInvites();
      loadChats();
    })
    .subscribe();
}

function openInvitesModal() {
  const modal = $("invitesModal");
  const list = $("invitesList");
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

// =====================================
// ЧАТЫ И СООБЩЕНИЯ
// =====================================
async function loadChats() {
  if (!user) return;
  const { data: memberships } = await supabase.from("chat_member").select("chat_id").eq("user_id", user.id);
  if (!memberships?.length) {
    chats = [];
    renderChats();
    return;
  }

  const ids = [...new Set(memberships.map(x => x.chat_id))];
  const { data } = await supabase.from("chats").select("*").in("id", ids).order("created_at", { ascending: false });
  chats = (data || []).map(c => ({ ...c, messages: [] }));

  const personalIds = chats.filter(c => c.type === "chat").map(c => c.id);
  if (personalIds.length) {
    const { data: members } = await supabase.from("chat_member").select("chat_id, user_id").in("chat_id", personalIds);
    if (members?.length) {
      const otherIds = [...new Set(members.filter(m => m.user_id !== user.id).map(m => m.user_id))];
      if (otherIds.length) {
        const { data: profiles } = await supabase.from("profiles").select("id, nick, username, avatar_url").in("id", otherIds);
        const { data: gifts } = await supabase.from("wellton_user_gifts").select("user_id, gift_id").in("user_id", otherIds).eq("equipped", true);

        const giftMap = new Map((gifts || []).map(g => [g.user_id, g.gift_id]));
        const profileMap = new Map((profiles || []).map(p => [p.id, p]));

        chats.forEach(c => {
          if (c.type !== "chat") return;
          const member = members.find(m => m.chat_id === c.id && m.user_id !== user.id);
          const p = member ? profileMap.get(member.user_id) : null;
          if (p) {
            c.displayName = p.nick || p.username;
            c.otherUserId = p.id;
            c.otherAvatar = p.avatar_url;
            c.giftId = giftMap.get(p.id) || null;
            c.giftIcon = WELLTON_GIFTS.find(x => x.id === c.giftId)?.icon || "";
          }
        });
      }
    }
  }

  for (const c of chats) {
    const { data: lastMsgs } = await supabase.from("messages").select("text, photo_url, audio_url").eq("chat_id", c.id).order("created_at", { ascending: false }).limit(1);
    if (lastMsgs?.length) {
      const m = lastMsgs[0];
      c.preview = m.photo_url ? "📷 Фото" : m.audio_url ? "🎙 Голосовое" : (m.text || "");
    } else {
      c.preview = "Нет сообщений";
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
      const gift = c.giftIcon ? ` ${c.giftIcon}` : "";

      const avatarUrl = c.type === "chat" ? c.otherAvatar : null;
      const avatarStyle = avatarUrl ? `background-image: url('${esc(avatarUrl)}');` : "";
      const avatarText = avatarUrl ? "" : esc(c.icon || initials(chatDisplayName(c)));
      
      // Неоновое свечение подарка на аватаре (ТОП 2)
      const glowClass = c.giftId ? `gift-glow-${c.giftId}` : "";

      item.innerHTML = `
        <div class="avatar ${glowClass}" style="${avatarStyle}">${avatarText}</div>
        <div style="flex:1;min-width:0">
          <div class="name">${esc(chatDisplayName(c))}${gift} ${badge}</div>
          <div class="last">${esc(c.preview || "Нет сообщений")}</div>
        </div>`;
      item.onclick = () => openChat(c.id);
      return item;
    })
  );
}

// СОЗДАНИЕ ЧАТОВ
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
      const { data: newChat } = await supabase.from("chats").insert({ name: name.trim(), type, owner_id: user.id, icon: type === "group" ? "👥" : "📣" }).select().single();
      await supabase.from("chat_member").insert({ chat_id: newChat.id, user_id: user.id, role: "owner" });
      await loadChats();
      openChat(newChat.id);
    }
  };
});

// ПОИСК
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
  if (!query) { resBox.innerHTML = ""; return; }

  const { data: found } = await supabase.from("profiles").select("id, nick, username, avatar_url").neq("id", user.id).ilike("username", `%${query}%`).limit(5);
  if (!found?.length) {
    resBox.innerHTML = "<p class='hint'>Пользователи не найдены</p>";
    return;
  }

  resBox.replaceChildren(...found.map(u => {
    const d = document.createElement("div");
    d.className = "list-item";
    const avStyle = u.avatar_url ? `background-image: url('${esc(u.avatar_url)}');` : "";
    const avText = u.avatar_url ? "" : initials(u.nick);
    d.innerHTML = `
      <div class="avatar sm" style="${avStyle}">${avText}</div>
      <div style="flex:1"><b>${esc(u.nick)}</b><div class="muted">@${esc(u.username)}</div></div>
      <button class="btn-primary" style="padding:6px 12px;font-size:12px">Написать</button>
    `;
    d.querySelector("button").onclick = () => startDirectChat(u);
    return d;
  }));
};

async function startDirectChat(targetUser) {
  $("searchModal").classList.add("hidden");
  const existing = chats.find(c => c.type === "chat" && c.otherUserId === targetUser.id);
  if (existing) { openChat(existing.id); return; }

  const { data: newChat } = await supabase.from("chats").insert({ name: targetUser.nick, type: "chat", owner_id: user.id }).select().single();
  await supabase.from("chat_member").insert([
    { chat_id: newChat.id, user_id: user.id },
    { chat_id: newChat.id, user_id: targetUser.id }
  ]);
  await loadChats();
  openChat(newChat.id);
}

// ОТКРЫТИЕ ЧАТА
async function openChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;
  currentChat = chat;
  editingMessageId = null;
  $("editBar").classList.add("hidden");

  const gift = chat.giftIcon ? ` ${chat.giftIcon}` : "";
  $("chatName").textContent = chatDisplayName(chat) + gift;
  updateChatHeaderOnline();

  const chatAv = $("chatAvatar");
  const isDirect = chat.type === "chat";
  const avatarUrl = isDirect ? chat.otherAvatar : null;

  chatAv.className = `avatar sm ${chat.giftId ? `gift-glow-${chat.giftId}` : ""}`;
  if (avatarUrl) {
    chatAv.style.backgroundImage = `url("${avatarUrl}")`;
    chatAv.textContent = "";
  } else {
    chatAv.style.backgroundImage = "";
    chatAv.textContent = chat.icon || initials(chatDisplayName(chat));
  }

  $("appScreen").classList.add("hidden");
  $("chatScreen").classList.remove("hidden");

  await loadMessages(id);
  subscribeToMessages(id);
  checkPinnedMessage();
  markMessagesAsRead(id);
}

function closeChat() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
  $("chatScreen").classList.add("hidden");
  $("appScreen").classList.remove("hidden");
  currentChat = null;
  loadChats();
}
$("backBtn").onclick = closeChat;

// ГАЛОЧКИ ПРОЧИТАНО (ТОП 1)
async function markMessagesAsRead(chatId) {
  if (!user) return;
  await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("chat_id", chatId)
    .neq("sender_id", user.id)
    .eq("is_read", false);
}

// ЗАКРЕПЛЁННЫЕ СООБЩЕНИЯ (ТОП 3)
async function checkPinnedMessage() {
  if (!currentChat) return;
  const { data } = await supabase.from("chats").select("pinned_msg_id").eq("id", currentChat.id).single();
  if (data?.pinned_msg_id) {
    const { data: msg } = await supabase.from("messages").select("id, text").eq("id", data.pinned_msg_id).maybeSingle();
    if (msg) {
      $("pinnedText").textContent = msg.text || "Медиафайл";
      $("pinnedBar").classList.remove("hidden");
      $("pinnedBar").onclick = () => {
        const el = document.querySelector(`[data-id="${msg.id}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      };
      return;
    }
  }
  $("pinnedBar").classList.add("hidden");
}

$("unpinBtn").onclick = async (e) => {
  e.stopPropagation();
  await supabase.from("chats").update({ pinned_msg_id: null }).eq("id", currentChat.id);
  $("pinnedBar").classList.add("hidden");
};

// СООБЩЕНИЯ (ЗАГРУЗКА, ТАЙПИНГ, REALTIME)
async function loadMessages(chatId) {
  const chat = chats.find(c => c.id === chatId);
  if (!chat) return;

  const { data } = await supabase.from("messages").select("*").eq("chat_id", chatId).order("created_at", { ascending: true });
  chat.messages = (data || []).map(m => ({
    id: m.id,
    text: m.text,
    photo: m.photo_url,
    audio: m.audio_url,
    forwardFrom: m.forward_from,
    reacts: m.reacts || [],
    isEdited: m.is_edited,
    isRead: m.is_read,
    me: m.sender_id === user.id,
    time: new Date(m.created_at).getTime()
  }));

  if (currentChat?.id === chatId) renderMessages();
}

function subscribeToMessages(chatId) {
  if (realtimeChannel) supabase.removeChannel(realtimeChannel);
  
  realtimeChannel = supabase
    .channel("messages-" + chatId)
    .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: "chat_id=eq." + chatId }, () => {
      if (currentChat?.id === chatId) {
        loadMessages(chatId);
        markMessagesAsRead(chatId);
      }
    })
    // ИНДИКАТОР «ПЕЧАТАЕТ...» (ТОП 1)
    .on("broadcast", { event: "typing" }, payload => {
      if (currentChat?.id === chatId && payload.payload.user_id !== user.id) {
        $("chatSub").textContent = "печатает...";
        $("chatSub").style.color = "var(--accent)";
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(updateChatHeaderOnline, 2500);
      }
    })
    .subscribe();
}

// ОТПРАВКА СТАТУСА ТАЙПИНГА
$("input").addEventListener("input", () => {
  if (realtimeChannel && currentChat) {
    realtimeChannel.send({
      type: "broadcast",
      event: "typing",
      payload: { user_id: user.id }
    });
  }
});

// КРАСИВЫЙ КАСТОМНЫЙ ПЛЕЕР ДЛЯ ВОЙСОВ (ТОП 3)
function createVoicePlayer(audioUrl) {
  const wrap = document.createElement("div");
  wrap.className = "voice-player";
  wrap.innerHTML = `
    <button class="voice-play-btn" type="button">▶</button>
    <div class="voice-track"><div class="voice-bar"></div></div>
    <span class="voice-time">0:00</span>
  `;

  const btn = wrap.querySelector(".voice-play-btn");
  const bar = wrap.querySelector(".voice-bar");
  const time = wrap.querySelector(".voice-time");
  const audio = new Audio(audioUrl);

  audio.onloadedmetadata = () => {
    const m = Math.floor(audio.duration / 60);
    const s = Math.floor(audio.duration % 60).toString().padStart(2, "0");
    time.textContent = `${m}:${s}`;
  };

  btn.onclick = () => {
    if (audio.paused) {
      document.querySelectorAll("audio").forEach(a => a.pause());
      audio.play();
      btn.textContent = "⏸";
    } else {
      audio.pause();
      btn.textContent = "▶";
    }
  };

  audio.ontimeupdate = () => {
    const progress = (audio.currentTime / audio.duration) * 100;
    bar.style.width = progress + "%";
  };

  audio.onended = () => {
    btn.textContent = "▶";
    bar.style.width = "0%";
  };

  return wrap;
}

// ОТРИСОВКА СООБЩЕНИЙ С ГАЛОЧКАМИ И СТИЛЯМИ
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
    if (m.text) html += `<div>${esc(m.text)}</div>`;
    
    // Галочки и время (ТОП 1)
    const checkmarks = m.me ? `<span class="check-icon ${m.isRead ? 'read' : ''}">${m.isRead ? '✓✓' : '✓'}</span>` : "";
    const editedBadge = m.isEdited ? `<span style="font-size:0.8em;opacity:.7">изм.</span>` : "";

    html += `
      <div class="msg-footer">
        ${editedBadge}
        <span>${fmtTime(m.time || Date.now())}</span>
        ${checkmarks}
      </div>
    `;

    if (m.reacts?.length) {
      html += `<div class="reacts">${m.reacts.map(r => `<span>${esc(r)}</span>`).join("")}</div>`;
    }
    d.innerHTML = html;

    // Вставляем кастомный плеер если есть голосовое
    if (m.audio) {
      const player = createVoicePlayer(m.audio);
      d.insertBefore(player, d.querySelector(".msg-footer"));
    }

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

// ОТПРАВКА И РЕДАКТИРОВАНИЕ СООБЩЕНИЙ (ТОП 3)
$("form").onsubmit = e => {
  e.preventDefault();
  sendMessage();
};

async function sendMessage() {
  if (!user || !currentChat) return;
  const input = $("input");
  const text = input.value.trim();
  if (!text) return;

  // Проверка на чёрный список
  if (currentChat.type === "chat" && blockedUsers.has(currentChat.otherUserId)) {
    return toast("Вы заблокировали этого пользователя");
  }

  // Если это режим редактирования
  if (editingMessageId) {
    await supabase.from("messages").update({ text, is_edited: true }).eq("id", editingMessageId);
    cancelEditing();
    return;
  }

  input.value = "";
  const { error } = await supabase.from("messages").insert({ chat_id: currentChat.id, sender_id: user.id, text });
  if (error) {
    input.value = text;
    toast("Ошибка отправки: " + error.message);
  }
}

// РЕЖИМ РЕДАКТИРОВАНИЯ
function startEditing(m) {
  editingMessageId = m.id;
  $("editTextPreview").textContent = m.text;
  $("editBar").classList.remove("hidden");
  $("input").value = m.text;
  $("input").focus();
}

function cancelEditing() {
  editingMessageId = null;
  $("editBar").classList.add("hidden");
  $("input").value = "";
}
$("cancelEditBtn").onclick = cancelEditing;

// ПЕРЕВОД WELLTON ПРЯМО В ЧАТЕ (ТОП 2)
$("wtTransferBtn").onclick = async () => {
  if (!currentChat || currentChat.type !== "chat") {
    return toast("Перевод доступен только в личном диалоге");
  }
  const amountStr = prompt(`Ваш баланс: ${wtFormat(welltonBalance)} WT\nВведите сумму для перевода:`);
  if (!amountStr) return;
  const amount = parseFloat(amountStr);
  if (isNaN(amount) || amount <= 0) return toast("Некорректная сумма");

  const { error } = await supabase.rpc("wellton_transfer_v1", {
    p_recipient_id: currentChat.otherUserId,
    p_amount: amount
  });

  if (error) return toast("Ошибка перевода: " + error.message);

  // Отправляем красивое сообщение о переводе
  await supabase.from("messages").insert({
    chat_id: currentChat.id,
    sender_id: user.id,
    text: `💎 Перевод: ${wtFormat(amount)} WellTon отправлен!`
  });

  toast(`Успешно переведено ${wtFormat(amount)} WT!`);
  await wtRefresh();
};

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
  await supabase.from("messages").insert({ chat_id: currentChat.id, sender_id: user.id, photo_url: urlData.publicUrl, text: "" });
  e.target.value = "";
};

// ВОЙСЫ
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
        await supabase.from("messages").insert({ chat_id: currentChat.id, sender_id: user.id, audio_url: urlData.publicUrl, text: "" });
      }
    };
    mediaRecorder.start();
    $("voiceBtn").classList.add("rec");
    $("voiceBtn").textContent = "⏹";
  } catch {
    toast("Нет доступа к микрофону");
  }
};

// МЕНЮ СООБЩЕНИЯ
function openMsgMenu(m) {
  selectedMsg = m;
  const menu = $("msgMenu");
  menu.classList.remove("hidden");
  $("msgDeleteBtn").style.display = m.me ? "block" : "none";
  $("msgEditBtn").style.display = (m.me && m.text) ? "block" : "none";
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

    if (action === "pin") {
      await supabase.from("chats").update({ pinned_msg_id: selectedMsg.id }).eq("id", currentChat.id);
      checkPinnedMessage();
      toast("Сообщение закреплено!");
    }
    if (action === "edit") {
      startEditing(selectedMsg);
    }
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

// =====================================
// ПРОФИЛЬ
// =====================================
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
    } else {
      $("profileAvatar").style.backgroundImage = "";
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
  await loadChats();
  toast("Аватар обновлён");
};

// =====================================
// ВАЛЮТА WELLTON (WT)
// =====================================
const WELLTON_GIFTS = [
  { id: "heart_red",   name: "Красное сердце", icon: "❤️", price: 0.1 },
  { id: "heart_black", name: "Чёрное сердце",  icon: "🖤", price: 0.2 },
  { id: "teddy",       name: "Мишка",          icon: "🧸", price: 0.7 },
  { id: "planet",      name: "Планета",        icon: "🪐", price: 3 },
  { id: "cigarette",   name: "Символ",         icon: "🚬", price: 2 }
];

let welltonBalance = 0;
let welltonGifts = [];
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
    const userGift = welltonGifts.find(g => g.gift_id === gift.id);
    const owned = !!userGift;
    const equipped = !!userGift?.equipped;

    const card = document.createElement("div");
    card.className = "list-item";
    card.innerHTML = `
      <div style="font-size:24px">${gift.icon}</div>
      <div style="flex:1"><b>${gift.name}</b><div class="muted">${wtFormat(gift.price)} WT</div></div>
      ${!owned 
        ? `<button class="btn-primary buy-btn" style="padding:6px 14px">Купить</button>` 
        : `<button class="btn-secondary equip-btn" style="padding:6px 14px">${equipped ? "Снять" : "Надеть"}</button>`
      }
    `;

    const buyBtn = card.querySelector(".buy-btn");
    if (buyBtn) buyBtn.onclick = () => wtBuyGift(gift);

    const equipBtn = card.querySelector(".equip-btn");
    if (equipBtn) equipBtn.onclick = () => wtEquipGift(gift.id, !equipped);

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

async function wtEquipGift(giftId, shouldEquip) {
  const { error } = await supabase.rpc("wellton_equip_gift_v1", { p_gift_id: shouldEquip ? giftId : "" });
  if (error) return toast("Ошибка: " + error.message);
  toast(shouldEquip ? "Подарок надет!" : "Подарок снят");
  await wtRefresh();
  await loadChats();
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

// =====================================
// ИНИЦИАЛИЗАЦИЯ
// =====================================
async function renderAll() {
  await loadBlockedUsers();
  await loadChats();
  await renderProfile();
  renderFolders();
  wtCreateInterface();
  await wtRefresh();
  wtStartTimer();
  initPresence();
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
