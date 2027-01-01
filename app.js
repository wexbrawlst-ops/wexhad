import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/* --- SUPABASE КОНФИГУРАЦИЯ --- */
const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_ANON = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON);

/* --- ГЛОБАЛЬНОЕ СОСТОЯНИЕ --- */
let currentUser = null;
let myProfile = null;
let activeChat = null;
let activeFolder = 'all';
let allChats = [];
let messagesList = [];
let currentReplyMsg = null;
let realtimeChatSub = null;
let mediaRecorder = null;
let audioChunks = [];
let voiceTimerInterval = null;
let voiceStartTime = null;

/* --- ЗВУКОВОЙ СИНТЕЗАТОР (Web Audio API) --- */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  if (!myProfile || myProfile.sound_enabled === false) return;
  try {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    if (type === 'send') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'receive') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'coin') {
      [0, 0.08].forEach((delay, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 1046 : 1318, now + delay);
        gain.gain.setValueAtTime(0.22, now + delay);
        gain.gain.linearRampToValueAtTime(0.01, now + delay + 0.12);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + 0.12);
      });
    }
  } catch (err) {
    console.warn('Audio feedback failed:', err);
  }
}

/* --- СТАРТ ПРИЛОЖЕНИЯ --- */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}

async function bootstrap() {
  bindAuthEvents();
  bindGlobalUI();
  bindChatEvents();
  bindProfileEvents();
  bindWelltonEvents();
  bindChatOptionsEvents();
  setupMobileGestures();

  const { data: { session } } = await supabase.auth.getSession();
  if (session && session.user) {
    await handleSessionReady(session.user);
  } else {
    showAuthModal(true);
  }

  supabase.auth.onAuthStateChange(async (event, session) => {
    if (session && session.user) {
      if (!currentUser || currentUser.id !== session.user.id) {
        await handleSessionReady(session.user);
      }
    } else {
      currentUser = null;
      myProfile = null;
      showAuthModal(true);
    }
  });
}

async function handleSessionReady(user) {
  currentUser = user;
  showAuthModal(false);
  document.getElementById('app-root').style.display = 'flex';
  if (window.innerWidth <= 820 && !document.body.classList.contains('in-chat')) {
    document.getElementById('mobile-bottom-nav').style.display = 'flex';
  }

  await loadMyProfile();
  await loadUserChats();
  await updateWalletUI();
  startActivityPing();
}

/* --- АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ --- */
let isSignUpMode = false;

function showAuthModal(show) {
  const modal = document.getElementById('auth-modal');
  modal.style.display = show ? 'flex' : 'none';
  if (show) {
    document.getElementById('app-root').style.display = 'none';
    document.getElementById('mobile-bottom-nav').style.display = 'none';
  }
}

function bindAuthEvents() {
  const btnSubmit = document.getElementById('btn-auth-submit');
  const btnToggleMode = document.getElementById('btn-toggle-auth-mode');
  const errBox = document.getElementById('auth-error');
  const loginInput = document.getElementById('auth-email');
  const passInput = document.getElementById('auth-password');

  btnToggleMode.addEventListener('click', () => {
    isSignUpMode = !isSignUpMode;
    errBox.style.display = 'none';

    document.getElementById('group-nick').style.display = isSignUpMode ? 'block' : 'none';
    document.getElementById('group-username').style.display = isSignUpMode ? 'block' : 'none';
    document.getElementById('auth-mode-desc').textContent = isSignUpMode ? 'Уже есть аккаунт?' : 'Еще нет аккаунта?';
    btnToggleMode.textContent = isSignUpMode ? 'Войти' : 'Зарегистрироваться';
    btnSubmit.textContent = isSignUpMode ? 'Создать аккаунт' : 'Войти в WexHaD';
    document.getElementById('lbl-auth-login').textContent = isSignUpMode ? 'Электронная почта' : 'Электронная почта или @username';
    loginInput.placeholder = isSignUpMode ? 'name@domain.com' : 'name@domain.com или WexOwner';
  });

  passInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnSubmit.click();
    }
  });

  loginInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      passInput.focus();
    }
  });

  btnSubmit.addEventListener('click', async () => {
    const rawLogin = loginInput.value.trim();
    const rawPassword = passInput.value.trim();
    const nick = document.getElementById('auth-nick').value.trim();
    let uname = document.getElementById('auth-username').value.trim().toLowerCase().replace(/^@+/, '');

    errBox.style.display = 'none';

    if (!rawLogin || !rawPassword) {
      showAuthError('Укажите логин и пароль');
      return;
    }

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Подключение...';

    try {
      if (isSignUpMode) {
        if (!nick || !uname) {
          throw new Error('Заполните отображаемое имя и @username');
        }

        const { data: authData, error: authErr } = await supabase.auth.signUp({
          email: rawLogin,
          password: rawPassword
        });
        if (authErr) throw authErr;

        if (authData.user) {
          const avatarSvg = createInitialsSvg(nick);
          const isOwner = uname.toLowerCase() === 'wexowner';

          await supabase.from('profiles').upsert({
            id: authData.user.id,
            nick,
            username: uname,
            avatar_url: avatarSvg,
            is_discoverable: false,
            role: isOwner ? 'owner' : 'user',
            equipped_gift: isOwner ? '🚬' : null,
            ui_glass_style: 'liquid'
          });

          await handleSessionReady(authData.user);
        }
      } else {
        let resolvedEmail = rawLogin;

        if (!rawLogin.includes('@') || !rawLogin.includes('.')) {
          const { data: foundEmail, error: rpcErr } = await supabase.rpc('get_user_email_by_login', {
            p_login: rawLogin
          });
          if (rpcErr || !foundEmail) {
            throw new Error('Пользователь с таким @username не найден');
          }
          resolvedEmail = foundEmail;
        }

        const { data, error } = await supabase.auth.signInWithPassword({
          email: resolvedEmail,
          password: rawPassword
        });

        if (error) {
          if (error.message.includes('Invalid login credentials')) {
            throw new Error('Неверный логин или пароль');
          }
          throw error;
        }

        if (data.user) {
          await handleSessionReady(data.user);
        }
      }
    } catch (err) {
      showAuthError(err.message || 'Ошибка авторизации');
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = isSignUpMode ? 'Создать аккаунт' : 'Войти в WexHaD';
    }
  });
}

function showAuthError(text) {
  const box = document.getElementById('auth-error');
  box.textContent = text;
  box.style.display = 'block';
}

/* --- ЗАГРУЗКА ПРОФИЛЯ --- */
async function loadMyProfile() {
  if (!currentUser) return;

  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (data) {
    myProfile = data;
    renderMyProfileUI();
  }
}

function renderMyProfileUI() {
  if (!myProfile) return;

  const isOwner = myProfile.role === 'owner' || myProfile.username?.toLowerCase() === 'wexowner';

  // Имя и бейдж
  const giftBadge = myProfile.equipped_gift ? ` ${myProfile.equipped_gift}` : '';
  const nickEl = document.getElementById('label-my-nick');
  nickEl.textContent = (myProfile.nick || 'Пользователь') + giftBadge;
  nickEl.className = `user-greeting-name ${myProfile.nick_gradient || ''}`;

  document.getElementById('badge-my-role').style.display = isOwner ? 'inline-flex' : 'none';
  document.getElementById('profile-modal-owner-badge').style.display = isOwner ? 'inline-flex' : 'none';

  // Аватары
  renderAvatarElement(document.getElementById('desktop-my-avatar'), myProfile.avatar_url, myProfile.nick);
  renderAvatarElement(document.getElementById('mobile-my-avatar'), myProfile.avatar_url, myProfile.nick);
  renderAvatarElement(document.getElementById('modal-avatar-preview'), myProfile.avatar_url, myProfile.nick);

  // Стили стекла и обои
  applyGlassStyle(myProfile.ui_glass_style || 'liquid');
  applyWallpaper(myProfile.global_wallpaper);

  // Форма настроек
  document.getElementById('settings-nick').value = myProfile.nick || '';
  document.getElementById('settings-username').value = myProfile.username || '';
  document.getElementById('settings-global-wallpaper').value = myProfile.global_wallpaper || '';
  document.getElementById('settings-is-discoverable').checked = !!myProfile.is_discoverable;
  document.getElementById('settings-sound-enabled').checked = myProfile.sound_enabled !== false;

  // Подсветка кнопок стекла
  document.querySelectorAll('.btn-glass-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.style === (myProfile.ui_glass_style || 'liquid'));
  });

  // Подсветка активного градиента
  document.querySelectorAll('.btn-nick-gradient').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.grad === (myProfile.nick_gradient || ''));
  });

  // Подсветка надетых подарков в витрине
  document.querySelectorAll('.gift-rack-btn').forEach(btn => {
    btn.classList.toggle('equipped', btn.dataset.emoji === myProfile.equipped_gift);
  });
}

function applyGlassStyle(style) {
  document.body.className = `theme-default glass-${style}`;
  if (document.body.classList.contains('in-chat')) {
    document.body.classList.add('in-chat');
  }
}

function applyWallpaper(url) {
  const wp = document.getElementById('wallpaper-backdrop');
  if (url && url.startsWith('http')) {
    wp.style.backgroundImage = `url("${url}")`;
    wp.style.opacity = '0.35';
  } else {
    wp.style.backgroundImage = 'none';
    wp.style.opacity = '0';
  }
}

/* --- СОБЫТИЯ НАСТРОЕК ПРОФИЛЯ, ПОДАРКОВ И ЦВЕТНЫХ НИКОВ --- */
let selectedGlassStyle = 'liquid';

function bindProfileEvents() {
  const modal = document.getElementById('modal-profile');

  const openProfile = async () => {
    modal.style.display = 'flex';
    await updateWalletUI();
  };

  document.getElementById('btn-my-profile-desktop')?.addEventListener('click', openProfile);
  document.getElementById('btn-my-profile-mobile')?.addEventListener('click', openProfile);
  document.getElementById('btn-settings-desktop')?.addEventListener('click', openProfile);
  document.getElementById('mobile-nav-settings')?.addEventListener('click', openProfile);

  document.querySelectorAll('.btn-close-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.close;
      if (target) document.getElementById(target).style.display = 'none';
    });
  });

  // НАДЕВАНИЕ / СНЯТИЕ ПОДАРКА В ВИТРИНЕ
  document.querySelectorAll('.gift-rack-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const emoji = btn.dataset.emoji;
      const { data, error } = await supabase.rpc('wellton_equip_gift_v1', { p_emoji: emoji });
      if (error) {
        alert(error.message);
      } else {
        myProfile.equipped_gift = data;
        renderMyProfileUI();
        playSound('coin');
      }
    });
  });

  // СМЕНА / ПОКУПКА РАЗНОЦВЕТНОГО НИКА
  document.querySelectorAll('.btn-nick-gradient').forEach(btn => {
    btn.addEventListener('click', async () => {
      const gradClass = btn.dataset.grad;
      const isOwner = myProfile?.role === 'owner' || myProfile?.username?.toLowerCase() === 'wexowner';

      if (!isOwner && gradClass) {
        if (!confirm('Активировать этот неоновый стиль ника за 1.0 WT?')) return;
      }

      const { error } = await supabase.rpc('buy_nick_gradient_v1', { p_gradient: gradClass });
      if (error) {
        alert(error.message);
      } else {
        myProfile.nick_gradient = gradClass;
        renderMyProfileUI();
        playSound('coin');
        await updateWalletUI();
      }
    });
  });

  // ВЫБОР СТИЛЯ СТЕКЛА
  document.querySelectorAll('.btn-glass-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      const style = btn.dataset.style;
      const isPrem = myProfile?.is_premium && (!myProfile.premium_until || new Date(myProfile.premium_until) > new Date());
      const isOwner = myProfile?.role === 'owner' || myProfile?.username?.toLowerCase() === 'wexowner';

      if ((style === 'amethyst' || style === 'cyberpunk') && !isPrem && !isOwner) {
        alert('🔮 Эта тема доступна обладателям WexHaD Premium!');
        return;
      }

      document.querySelectorAll('.btn-glass-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedGlassStyle = style;
      applyGlassStyle(style);
    });
  });

  // АВАТАРКИ
  document.getElementById('btn-gen-initials-avatar')?.addEventListener('click', () => {
    const nick = document.getElementById('settings-nick').value || myProfile.nick;
    const svg = createInitialsSvg(nick);
    myProfile.avatar_url = svg;
    renderAvatarElement(document.getElementById('modal-avatar-preview'), svg, nick);
  });

  document.getElementById('input-avatar-file')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      myProfile.avatar_url = ev.target.result;
      renderAvatarElement(document.getElementById('modal-avatar-preview'), myProfile.avatar_url, myProfile.nick);
    };
    reader.readAsDataURL(file);
  });

  // СОХРАНЕНИЕ ПРОФИЛЯ
  document.getElementById('btn-profile-save')?.addEventListener('click', async () => {
    const newNick = document.getElementById('settings-nick').value.trim();
    const newUsername = document.getElementById('settings-username').value.trim().toLowerCase().replace(/^@+/, '');
    const wallpaperUrl = document.getElementById('settings-global-wallpaper').value.trim();
    const isDiscoverable = document.getElementById('settings-is-discoverable').checked;
    const soundEnabled = document.getElementById('settings-sound-enabled').checked;

    const isOwner = myProfile.role === 'owner' || myProfile.username?.toLowerCase() === 'wexowner';
    const now = new Date();

    if (newNick !== myProfile.nick && !isOwner && myProfile.last_nick_change) {
      const diffHrs = (now - new Date(myProfile.last_nick_change)) / (1000 * 60 * 60);
      if (diffHrs < 3) {
        alert(`Смена имени доступна раз в 3 часа. Осталось: ${(3 - diffHrs).toFixed(1)} ч.`);
        return;
      }
    }

    if (newUsername !== myProfile.username && !isOwner && myProfile.last_username_change) {
      const diffHrs = (now - new Date(myProfile.last_username_change)) / (1000 * 60 * 60);
      if (diffHrs < 10) {
        alert(`Смена @username доступна раз в 10 часов. Осталось: ${(10 - diffHrs).toFixed(1)} ч.`);
        return;
      }
    }

    const updates = {
      ui_glass_style: selectedGlassStyle,
      global_wallpaper: wallpaperUrl,
      is_discoverable: isDiscoverable,
      sound_enabled: soundEnabled,
      avatar_url: myProfile.avatar_url
    };

    if (newNick !== myProfile.nick) {
      updates.nick = newNick;
      updates.last_nick_change = now.toISOString();
    }
    if (newUsername !== myProfile.username) {
      updates.username = newUsername;
      updates.last_username_change = now.toISOString();
    }

    const { error } = await supabase.from('profiles').update(updates).eq('id', currentUser.id);
    if (error) {
      alert('Ошибка при сохранении: ' + error.message);
      return;
    }

    modal.style.display = 'none';
    await loadMyProfile();
    playSound('coin');
  });

  document.getElementById('btn-logout')?.addEventListener('click', async () => {
    if (confirm('Выйти из аккаунта?')) {
      await supabase.auth.signOut();
      window.location.reload();
    }
  });
}

/* --- ЗАГРУЗКА И ВЫБОР ДИАЛОГОВ --- */
const WEXBOT_UUID = '00000000-0000-0000-0000-000000000001';

async function loadUserChats() {
  if (!currentUser) return;

  const { data: memberRows } = await supabase
    .from('chat_member')
    .select('chat_id, is_pinned, chats (*)')
    .eq('user_id', currentUser.id);

  let list = (memberRows || []).map(r => ({
    ...r.chats,
    is_pinned: r.is_pinned
  }));

  const isOwner = myProfile?.role === 'owner' || myProfile?.username?.toLowerCase() === 'wexowner';
  if (isOwner) {
    list.unshift({
      id: WEXBOT_UUID,
      name: '👑 WexBot (Банк WellTon)',
      type: 'bot',
      is_pinned: true,
      last_message: 'Управление WellTon и Рассылка /broadcast'
    });
  }

  allChats = list;
  renderChatsList();
}

function renderChatsList() {
  const container = document.getElementById('chats-list-container');
  container.innerHTML = '';

  const searchVal = document.getElementById('input-chat-search').value.trim().toLowerCase();

  let filtered = allChats.filter(c => {
    if (activeFolder === 'direct' && c.type !== 'direct') return false;
    if (activeFolder === 'groups' && c.type !== 'group') return false;
    if (searchVal && !c.name?.toLowerCase().includes(searchVal)) return false;
    return true;
  });

  filtered.sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0));

  if (filtered.length === 0) {
    container.innerHTML = '<div style="padding: 24px; text-align: center; color: var(--text-dim); font-size: 13px;">Диалогов пока нет</div>';
    return;
  }

  filtered.forEach(chat => {
    const item = document.createElement('div');
    item.className = `chat-list-item ${activeChat?.id === chat.id ? 'active' : ''}`;
    
    item.innerHTML = `
      <div class="avatar-circle small" id="avatar-${chat.id}"></div>
      <div class="item-info">
        <div class="item-top-row">
          <span class="item-name">
            ${chat.is_pinned ? '<span style="color:var(--accent-gold); font-size:11px;">📌</span> ' : ''}
            ${escapeHtml(chat.name || 'Диалог')}
          </span>
        </div>
        <div class="item-bottom-row">
          <span class="item-last-msg">${escapeHtml(chat.last_message || 'Нет сообщений')}</span>
        </div>
      </div>
    `;

    renderAvatarElement(item.querySelector(`#avatar-${chat.id}`), chat.icon, chat.name);
    item.addEventListener('click', () => selectChat(chat));
    container.appendChild(item);
  });
}

/* --- ВЫБОР ДИАЛОГА --- */
async function selectChat(chat) {
  activeChat = chat;
  renderChatsList();

  document.body.classList.add('in-chat');

  const chatViewport = document.getElementById('chat-viewport');
  if (window.innerWidth <= 820) {
    chatViewport.classList.add('mobile-active');
  }

  document.getElementById('chat-placeholder').style.display = 'none';
  document.getElementById('chat-active-box').style.display = 'flex';

  document.getElementById('active-chat-title').textContent = chat.name;
  renderAvatarElement(document.getElementById('active-chat-avatar'), chat.icon, chat.name);

  if (chat.wallpaper_url) {
    applyWallpaper(chat.wallpaper_url);
  } else {
    applyWallpaper(myProfile?.global_wallpaper);
  }

  cancelReply();
  await loadMessages(chat.id);
  subscribeToChatRealtime(chat.id);
}

function closeMobileChat() {
  document.body.classList.remove('in-chat');
  document.getElementById('chat-viewport').classList.remove('mobile-active');
  if (window.innerWidth <= 820) {
    document.getElementById('mobile-bottom-nav').style.display = 'flex';
  }
}

/* --- СООБЩЕНИЯ И REALTIME --- */
async function loadMessages(chatId) {
  const stream = document.getElementById('messages-stream');
  stream.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-dim);">Загрузка сообщений...</div>';

  if (chatId === WEXBOT_UUID) {
    renderWexBotMessages();
    return;
  }

  const { data, error } = await supabase
    .from('messages')
    .select('*, sender:profiles(id, nick, username, avatar_url, role, equipped_gift, nick_gradient)')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });

  if (error) {
    stream.innerHTML = `<div style="text-align:center; color: var(--danger); font-size:13px; padding:20px;">Ошибка загрузки сообщений</div>`;
    return;
  }

  messagesList = data || [];
  renderMessagesStream();
  await markMessagesAsRead(chatId);
}

async function markMessagesAsRead(chatId) {
  if (!currentUser || chatId === WEXBOT_UUID) return;
  await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('chat_id', chatId)
    .neq('sender_id', currentUser.id)
    .eq('is_read', false);
}

function renderMessagesStream() {
  const stream = document.getElementById('messages-stream');
  stream.innerHTML = '';

  if (messagesList.length === 0) {
    stream.innerHTML = '<div style="text-align:center; padding: 30px; color: var(--text-dim); font-size: 13px;">Диалог пуст. Напишите первым!</div>';
    return;
  }

  messagesList.forEach(msg => {
    const isMine = msg.sender_id === currentUser?.id;
    const row = document.createElement('div');
    row.className = `message-row ${isMine ? 'outgoing' : 'incoming'}`;
    row.id = `msg-${msg.id}`;

    let hoverMenuHtml = `
      <div class="msg-hover-actions">
        <button class="btn-mini-react" data-id="${msg.id}" data-react="❤️">❤️</button>
        <button class="btn-mini-react" data-id="${msg.id}" data-react="🔥">🔥</button>
        <button class="btn-mini-react" data-id="${msg.id}" data-react="👍">👍</button>
        <button class="btn-mini-reply" data-id="${msg.id}" title="Ответить">↩</button>
      </div>
    `;

    let quoteHtml = '';
    if (msg.reply_to_id) {
      const parent = messagesList.find(m => m.id === msg.reply_to_id);
      if (parent) {
        quoteHtml = `
          <div class="bubble-quote-block" onclick="scrollToMessage('${parent.id}')">
            <span style="font-weight:700; color:var(--accent-cyan);">${escapeHtml(parent.sender?.nick || 'Сообщение')}</span>
            <div style="color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(parent.text || 'Вложение')}</div>
          </div>
        `;
      }
    }

    let contentHtml = '';
    if (msg.cheque) {
      const isClaimed = !!msg.cheque.claimed_by;
      contentHtml = `
        <div class="cheque-bubble-card">
          <div class="cheque-title">🎁 Чек на ${msg.cheque.amount} WT</div>
          <p style="font-size: 11px; color: rgba(255,255,255,0.85);">
            ${isClaimed ? `Активирован: ${escapeHtml(msg.cheque.claimed_nick || 'пользователем')}` : 'Нажмите кнопку, чтобы забрать токены!'}
          </p>
          <button class="btn-claim-cheque" data-msgid="${msg.id}" ${isClaimed ? 'disabled' : ''}>
            ${isClaimed ? '✓ Уже получен' : 'Забрать WT'}
          </button>
        </div>
      `;
    } else if (msg.photo_url) {
      contentHtml = `
        <div>${escapeHtml(msg.text || '')}</div>
        <img src="${msg.photo_url}" class="msg-photo-img" onclick="window.open('${msg.photo_url}')" />
      `;
    } else if (msg.audio_url) {
      contentHtml = `
        <div class="voice-player-bubble">
          <button class="btn-voice-play" onclick="playVoiceAudio('${msg.audio_url}', this)">▶</button>
          <div class="voice-waveform-wrap">
            <span class="wave-bar" style="height:12px"></span>
            <span class="wave-bar" style="height:18px"></span>
            <span class="wave-bar" style="height:8px"></span>
            <span class="wave-bar" style="height:22px"></span>
            <span class="wave-bar" style="height:14px"></span>
          </div>
          <button class="btn-voice-speed" onclick="toggleVoiceSpeed(this)">1.0x</button>
        </div>
      `;
    } else {
      contentHtml = `<div>${escapeHtml(msg.text || '')}</div>`;
    }

    let reactionsHtml = '<div class="reactions-badge-row">';
    if (msg.reactions && typeof msg.reactions === 'object') {
      for (const [emoji, usersArr] of Object.entries(msg.reactions)) {
        if (Array.isArray(usersArr) && usersArr.length > 0) {
          const hasMine = usersArr.includes(currentUser.id);
          reactionsHtml += `
            <span class="reaction-pill ${hasMine ? 'reacted' : ''}" data-id="${msg.id}" data-emoji="${emoji}">
              ${emoji} <small>${usersArr.length}</small>
            </span>
          `;
        }
      }
    }
    reactionsHtml += '</div>';

    const isSenderOwner = msg.sender?.role === 'owner' || msg.sender?.username?.toLowerCase() === 'wexowner';
    const senderGift = msg.sender?.equipped_gift ? ` ${msg.sender.equipped_gift}` : '';
    const senderGrad = msg.sender?.nick_gradient || '';

    const timeStr = msg.created_at ? new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    const checksStr = isMine ? (msg.is_read ? '✓✓' : '✓') : '';

    row.innerHTML = `
      ${hoverMenuHtml}
      <div class="msg-bubble">
        ${!isMine ? `
          <div class="msg-author-header">
            <span class="msg-author-name ${senderGrad}">${escapeHtml(msg.sender?.nick || 'Собеседник')}${senderGift}</span>
            ${isSenderOwner ? '<span class="badge-owner-tag">👑 OWNER</span>' : ''}
          </div>
        ` : ''}
        ${quoteHtml}
        ${contentHtml}
        ${reactionsHtml}
        <div class="msg-meta-row">
          <span>${timeStr}</span>
          ${isMine ? `<span class="msg-checks">${checksStr}</span>` : ''}
        </div>
      </div>
    `;

    stream.appendChild(row);
  });

  bindMessageActionEvents();
  stream.scrollTop = stream.scrollHeight;
}

function bindMessageActionEvents() {
  document.querySelectorAll('.btn-mini-react').forEach(btn => {
    btn.addEventListener('click', async () => {
      const msgId = btn.dataset.id;
      const emoji = btn.dataset.react;
      await supabase.rpc('toggle_message_reaction_v1', { p_msg_id: msgId, p_reaction: emoji });
      playSound('send');
    });
  });

  document.querySelectorAll('.reaction-pill').forEach(pill => {
    pill.addEventListener('click', async () => {
      const msgId = pill.dataset.id;
      const emoji = pill.dataset.emoji;
      await supabase.rpc('toggle_message_reaction_v1', { p_msg_id: msgId, p_reaction: emoji });
    });
  });

  document.querySelectorAll('.btn-mini-reply').forEach(btn => {
    btn.addEventListener('click', () => {
      const msgId = btn.dataset.id;
      const msg = messagesList.find(m => m.id === msgId);
      if (msg) setupReply(msg);
    });
  });

  document.querySelectorAll('.btn-claim-cheque').forEach(btn => {
    btn.addEventListener('click', async () => {
      const msgId = btn.dataset.msgid;
      btn.disabled = true;
      btn.textContent = 'Активация...';

      const { data, error } = await supabase.rpc('claim_wexton_cheque_v1', { p_msg_id: msgId });
      if (error) {
        alert(error.message);
        btn.disabled = false;
        btn.textContent = 'Забрать WT';
      } else {
        playSound('coin');
        alert(`🎁 Вы получили ${data} WT на баланс!`);
        await loadMessages(activeChat.id);
        await updateWalletUI();
      }
    });
  });
}

function setupReply(msg) {
  currentReplyMsg = msg;
  const bar = document.getElementById('reply-preview-bar');
  bar.style.display = 'flex';
  document.getElementById('reply-target-author').textContent = `Ответ для ${msg.sender?.nick || 'пользователя'}`;
  document.getElementById('reply-target-text').textContent = msg.text || 'Вложение';
  document.getElementById('chat-message-input').focus();
}

function cancelReply() {
  currentReplyMsg = null;
  document.getElementById('reply-preview-bar').style.display = 'none';
}

window.scrollToMessage = function(id) {
  const target = document.getElementById(`msg-${id}`);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
};

/* --- ОТПРАВКА СООБЩЕНИЙ, ГОЛОСА И ФОТО --- */
function bindChatEvents() {
  const sendBtn = document.getElementById('btn-send-message');
  const input = document.getElementById('chat-message-input');

  sendBtn.addEventListener('click', sendMessage);

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  document.getElementById('btn-cancel-reply').addEventListener('click', cancelReply);

  const attachBtn = document.getElementById('btn-attach-menu');
  const attachDropdown = document.getElementById('attach-dropdown');
  attachBtn.addEventListener('click', () => {
    attachDropdown.style.display = attachDropdown.style.display === 'none' ? 'flex' : 'none';
  });

  document.getElementById('opt-send-cheque').addEventListener('click', () => {
    attachDropdown.style.display = 'none';
    document.getElementById('modal-create-cheque').style.display = 'flex';
  });

  document.getElementById('btn-submit-cheque').addEventListener('click', async () => {
    const amount = parseFloat(document.getElementById('input-cheque-amount').value);
    if (!amount || amount <= 0) {
      alert('Укажите корректную сумму чека');
      return;
    }

    const { error } = await supabase.rpc('wellton_create_cheque_msg_v1', {
      p_chat_id: activeChat.id,
      p_amount: amount
    });

    if (error) {
      alert(error.message);
    } else {
      document.getElementById('modal-create-cheque').style.display = 'none';
      playSound('send');
      await updateWalletUI();
    }
  });

  document.getElementById('file-input-photo').addEventListener('change', (e) => {
    attachDropdown.style.display = 'none';
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target.result;
      await supabase.from('messages').insert({
        chat_id: activeChat.id,
        sender_id: currentUser.id,
        text: '',
        photo_url: dataUrl
      });
      playSound('send');
    };
    reader.readAsDataURL(file);
  });

  // ГОЛОСОВЫЕ СООБЩЕНИЯ
  const btnRecordVoice = document.getElementById('btn-record-voice');
  const voiceUI = document.getElementById('voice-recording-ui');
  const timerEl = document.getElementById('voice-rec-timer');

  btnRecordVoice.addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      mediaRecorder = new MediaRecorder(stream);

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.start();
      voiceStartTime = Date.now();
      voiceUI.style.display = 'flex';

      voiceTimerInterval = setInterval(() => {
        const secs = Math.floor((Date.now() - voiceStartTime) / 1000);
        const m = String(Math.floor(secs / 60)).padStart(2, '0');
        const s = String(secs % 60).padStart(2, '0');
        timerEl.textContent = `${m}:${s}`;
      }, 500);

    } catch (err) {
      alert('Нет доступа к микрофону: ' + err.message);
    }
  });

  document.getElementById('btn-cancel-voice').addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach(t => t.stop());
    }
    clearInterval(voiceTimerInterval);
    voiceUI.style.display = 'none';
  });

  document.getElementById('btn-stop-send-voice').addEventListener('click', () => {
    if (!mediaRecorder || mediaRecorder.state === 'inactive') return;

    mediaRecorder.onstop = async () => {
      const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
      mediaRecorder.stream.getTracks().forEach(t => t.stop());

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const dataUrl = ev.target.result;
        await supabase.from('messages').insert({
          chat_id: activeChat.id,
          sender_id: currentUser.id,
          text: '',
          audio_url: dataUrl
        });
        playSound('send');
      };
      reader.readAsDataURL(audioBlob);
    };

    mediaRecorder.stop();
    clearInterval(voiceTimerInterval);
    voiceUI.style.display = 'none';
  });

  document.getElementById('btn-back-to-chats').addEventListener('click', closeMobileChat);

  document.getElementById('btn-pin-chat-toggle').addEventListener('click', async () => {
    if (!activeChat) return;
    const newPinState = !activeChat.is_pinned;
    await supabase.from('chat_member')
      .update({ is_pinned: newPinState })
      .eq('chat_id', activeChat.id)
      .eq('user_id', currentUser.id);

    activeChat.is_pinned = newPinState;
    playSound('send');
    renderChatsList();
  });
}

async function sendMessage() {
  const input = document.getElementById('chat-message-input');
  const text = input.value.trim();
  if (!text || !activeChat) return;

  input.value = '';

  if (activeChat.id === WEXBOT_UUID) {
    handleWexBotCommand(text);
    return;
  }

  const payload = {
    chat_id: activeChat.id,
    sender_id: currentUser.id,
    text: text,
    reply_to_id: currentReplyMsg ? currentReplyMsg.id : null
  };

  cancelReply();
  playSound('send');

  const { error } = await supabase.from('messages').insert(payload);
  if (error) alert('Не удалось отправить: ' + error.message);
}

/* --- ОПЦИИ ЧАТА --- */
function bindChatOptionsEvents() {
  const modal = document.getElementById('modal-chat-options');

  document.getElementById('btn-chat-options')?.addEventListener('click', () => {
    if (!activeChat) return;
    document.getElementById('input-chat-wallpaper').value = activeChat.wallpaper_url || '';
    modal.style.display = 'flex';
  });

  document.getElementById('btn-save-chat-wallpaper')?.addEventListener('click', async () => {
    const url = document.getElementById('input-chat-wallpaper').value.trim();
    await supabase.from('chats').update({ wallpaper_url: url }).eq('id', activeChat.id);
    activeChat.wallpaper_url = url;
    applyWallpaper(url);
    modal.style.display = 'none';
    playSound('coin');
  });

  document.getElementById('btn-clear-chat-history')?.addEventListener('click', async () => {
    if (!confirm('Очистить всю историю этого чата?')) return;
    await supabase.from('messages').delete().eq('chat_id', activeChat.id);
    modal.style.display = 'none';
    await loadMessages(activeChat.id);
  });

  document.getElementById('btn-delete-chat')?.addEventListener('click', async () => {
    if (!confirm('Удалить этот диалог у себя?')) return;
    await supabase.from('chat_member').delete().eq('chat_id', activeChat.id).eq('user_id', currentUser.id);
    modal.style.display = 'none';
    closeMobileChat();
    await loadUserChats();
  });

  document.getElementById('btn-block-user-toggle')?.addEventListener('click', async () => {
    alert('Собеседник добавлен в черный список');
    modal.style.display = 'none';
  });
}

/* --- АУДИОПЛЕЕР СКОРОСТЕЙ --- */
let activeAudioEl = null;

window.playVoiceAudio = function(url, btn) {
  if (activeAudioEl && !activeAudioEl.paused) {
    activeAudioEl.pause();
    btn.textContent = '▶';
    return;
  }
  activeAudioEl = new Audio(url);
  activeAudioEl.play();
  btn.textContent = '⏸';
  activeAudioEl.onended = () => { btn.textContent = '▶'; };
};

window.toggleVoiceSpeed = function(btn) {
  if (!activeAudioEl) return;
  if (activeAudioEl.playbackRate === 1.0) {
    activeAudioEl.playbackRate = 1.5;
    btn.textContent = '1.5x';
  } else if (activeAudioEl.playbackRate === 1.5) {
    activeAudioEl.playbackRate = 2.0;
    btn.textContent = '2.0x';
  } else {
    activeAudioEl.playbackRate = 1.0;
    btn.textContent = '1.0x';
  }
};

/* --- СВАЙП НАЗАД НА ТЕЛЕФОНЕ --- */
function setupMobileGestures() {
  let touchStartX = 0;
  let touchStartY = 0;

  const chatView = document.getElementById('chat-viewport');

  chatView.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  chatView.addEventListener('touchend', (e) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    const deltaY = Math.abs(e.changedTouches[0].clientY - touchStartY);

    if (touchStartX < 60 && deltaX > 80 && deltaY < 60) {
      closeMobileChat();
    }
  }, { passive: true });
}

/* --- ОБЩИЙ UI И ПОИСК --- */
function bindGlobalUI() {
  const tabs = document.querySelectorAll('.rail-tab, .mobile-nav-btn[data-folder]');
  tabs.forEach(tab => {
    tab.addEventListener('click', async () => {
      const folder = tab.dataset.folder;
      activeFolder = folder;

      document.querySelectorAll('.rail-tab').forEach(t => t.classList.toggle('active', t.dataset.folder === folder));
      document.querySelectorAll('.mobile-nav-btn[data-folder]').forEach(t => t.classList.toggle('active', t.dataset.folder === folder));

      if (folder === 'wellton') {
        document.getElementById('modal-wellton').style.display = 'flex';
        await updateWalletUI();
      } else {
        renderChatsList();
      }
    });
  });

  document.getElementById('btn-new-chat').addEventListener('click', () => {
    document.getElementById('modal-new-chat').style.display = 'flex';
    searchUsers('');
  });

  document.getElementById('input-user-search-dialog').addEventListener('input', (e) => {
    searchUsers(e.target.value.trim());
  });

  document.getElementById('input-chat-search').addEventListener('input', () => {
    renderChatsList();
  });
}

async function searchUsers(query) {
  const container = document.getElementById('users-search-results');
  container.innerHTML = '<div style="padding:10px; color:var(--text-dim);">Поиск...</div>';

  let builder = supabase.from('profiles').select('id, nick, username, avatar_url, is_discoverable').neq('id', currentUser.id);
  const cleanQuery = query.toLowerCase().replace(/^@+/, '');

  if (!cleanQuery) {
    builder = builder.eq('is_discoverable', true).limit(10);
  } else {
    builder = builder.ilike('username', `%${cleanQuery}%`).limit(15);
  }

  const { data: users } = await builder;
  container.innerHTML = '';

  if (!users || users.length === 0) {
    container.innerHTML = '<div style="padding:10px; color:var(--text-dim);">Пользователи не найдены</div>';
    return;
  }

  users.forEach(user => {
    const item = document.createElement('div');
    item.className = 'chat-list-item';
    item.innerHTML = `
      <div class="avatar-circle small" id="search-avatar-${user.id}"></div>
      <div class="item-info">
        <div class="item-name">${escapeHtml(user.nick)}</div>
        <div class="item-last-msg">@${escapeHtml(user.username)}</div>
      </div>
    `;

    renderAvatarElement(item.querySelector(`#search-avatar-${user.id}`), user.avatar_url, user.nick);
    item.addEventListener('click', async () => {
      document.getElementById('modal-new-chat').style.display = 'none';
      await startDirectChatWith(user);
    });
    container.appendChild(item);
  });
}

async function startDirectChatWith(targetUser) {
  const existing = allChats.find(c => c.type === 'direct' && c.name === targetUser.nick);
  if (existing) {
    selectChat(existing);
    return;
  }

  const { data: newChat, error } = await supabase.from('chats').insert({
    name: targetUser.nick,
    type: 'direct',
    icon: targetUser.avatar_url
  }).select().single();

  if (error) {
    alert('Ошибка создания диалога: ' + error.message);
    return;
  }

  await supabase.from('chat_member').insert([
    { chat_id: newChat.id, user_id: currentUser.id },
    { chat_id: newChat.id, user_id: targetUser.id }
  ]);

  await loadUserChats();
  selectChat(newChat);
}

/* --- WELLTON И ЭКОНОМИКА --- */
function bindWelltonEvents() {
  document.getElementById('btn-claim-time-wt').addEventListener('click', async () => {
    const btn = document.getElementById('btn-claim-time-wt');
    btn.disabled = true;

    const { data, error } = await supabase.rpc('wellton_claim_time_v1');
    if (error) {
      alert(error.message);
    } else {
      playSound('coin');
      alert(`💎 Начислено: +${data} WT за активность!`);
      await updateWalletUI();
    }
    btn.disabled = false;
  });

  document.getElementById('btn-buy-premium').addEventListener('click', async () => {
    if (!confirm('Активировать WexHaD Premium за 5.0 WT на 30 дней?')) return;

    const { error } = await supabase.rpc('buy_premium_v1');
    if (error) {
      alert(error.message);
    } else {
      playSound('coin');
      alert('👑 WexHaD Premium успешно активирован!');
      await loadMyProfile();
      await updateWalletUI();
    }
  });

  document.getElementById('btn-show-transfer').addEventListener('click', async () => {
    const targetUname = prompt('Введите @username получателя:');
    if (!targetUname) return;
    const amount = parseFloat(prompt('Сумма перевода (WT):'));
    if (!amount || amount <= 0) return;

    const cleanUname = targetUname.replace(/^@+/, '').toLowerCase();
    const { data: userRec } = await supabase.from('profiles').select('id').eq('username', cleanUname).maybeSingle();
    if (!userRec) {
      alert('Пользователь не найден!');
      return;
    }

    const { error } = await supabase.rpc('wellton_transfer_v1', {
      p_recipient_id: userRec.id,
      p_amount: amount
    });

    if (error) alert(error.message);
    else {
      playSound('coin');
      alert(`Переведено ${amount} WT пользователю @${cleanUname}`);
      await updateWalletUI();
    }
  });

  renderGiftStore();
}

async function updateWalletUI() {
  if (!currentUser) return;
  const { data: wallet } = await supabase.from('wellton_wallets').select('balance').eq('user_id', currentUser.id).maybeSingle();
  const bal = wallet?.balance || 0;
  
  const formatted = Number(bal).toFixed(3);
  document.getElementById('wt-wallet-balance').textContent = formatted;
  const pBal = document.getElementById('profile-modal-balance');
  if (pBal) pBal.textContent = formatted;

  const { data: act } = await supabase.from('wellton_activity').select('minutes_accumulated').eq('user_id', currentUser.id).maybeSingle();
  document.getElementById('wt-online-minutes').textContent = act?.minutes_accumulated || 0;
}

function renderGiftStore() {
  const gifts = [
    { id: 'heart_red', name: 'Красное сердце', price: 0.1, icon: '❤️' },
    { id: 'heart_black', name: 'Черное сердце', price: 0.2, icon: '🖤' },
    { id: 'teddy', name: 'Мишка Teddy', price: 0.7, icon: '🧸' },
    { id: 'cigarette', name: 'Сигарета', price: 2.0, icon: '🚬' },
    { id: 'planet', name: 'Планета Saturn', price: 3.0, icon: '🪐' }
  ];

  const container = document.getElementById('wellton-gifts-list');
  container.innerHTML = '';

  gifts.forEach(g => {
    const card = document.createElement('div');
    card.className = 'gift-card';
    card.innerHTML = `
      <span class="gift-icon">${g.icon}</span>
      <span class="gift-name">${g.name}</span>
      <span class="gift-price">${g.price} WT</span>
      <button class="btn-gift-buy">Купить</button>
    `;

    card.querySelector('button').addEventListener('click', async () => {
      const { error } = await supabase.rpc('wellton_buy_gift_v1', { p_gift_id: g.id });
      if (error) alert(error.message);
      else {
        playSound('coin');
        alert(`Подарок ${g.name} куплен и надет!`);
        await loadMyProfile();
        await updateWalletUI();
      }
    });

    container.appendChild(card);
  });
}

function startActivityPing() {
  setInterval(async () => {
    if (currentUser) await supabase.rpc('wellton_ping_v1');
  }, 60000);
}

/* --- ВИРТУАЛЬНЫЙ БОТ WEXBOT И АДМИН-РАССЫЛКА /BROADCAST --- */
function renderWexBotMessages() {
  const stream = document.getElementById('messages-stream');
  stream.innerHTML = `
    <div class="message-row incoming">
      <div class="msg-bubble">
        <div class="msg-author-name">👑 WexBot (Банк WellTon)</div>
        <div>Добро пожаловать в командный центр Создателя!</div>
        <div style="font-size: 12px; color: var(--text-muted); margin-top: 6px; line-height: 1.5;">
          • Начисление WT:<br>
          <code style="color:var(--accent-cyan); font-family:var(--font-mono);">/grant @username 100</code><br><br>
          • 📢 Рассылка во все диалоги:<br>
          <code style="color:#fbbf24; font-family:var(--font-mono);">/broadcast Текст сообщения</code>
        </div>
      </div>
    </div>
  `;
}

async function handleWexBotCommand(text) {
  const stream = document.getElementById('messages-stream');

  const myMsg = document.createElement('div');
  myMsg.className = 'message-row outgoing';
  myMsg.innerHTML = `<div class="msg-bubble">${escapeHtml(text)}</div>`;
  stream.appendChild(myMsg);

  const botMsg = document.createElement('div');
  botMsg.className = 'message-row incoming';

  // 1. Команда /grant
  if (text.startsWith('/grant')) {
    const parts = text.split(' ');
    const targetUser = parts[1]?.replace(/^@+/, '');
    const amount = parseFloat(parts[2]);

    if (!targetUser || isNaN(amount)) {
      botMsg.innerHTML = `<div class="msg-bubble" style="border-color:var(--danger)">Формат: /grant @username 10.0</div>`;
    } else {
      const { data, error } = await supabase.rpc('wellton_admin_grant_v1', {
        p_target_username: targetUser,
        p_amount: amount
      });

      if (error) {
        botMsg.innerHTML = `<div class="msg-bubble" style="border-color:var(--danger)">Ошибка: ${error.message}</div>`;
      } else {
        playSound('coin');
        botMsg.innerHTML = `<div class="msg-bubble">💎 Успешно начислено ${amount} WT пользователю @${targetUser}! Баланс: ${data} WT</div>`;
        await updateWalletUI();
      }
    }
  } 
  // 2. Команда /broadcast (Рассылка всем)
  else if (text.startsWith('/broadcast')) {
    const broadcastText = text.substring(10).trim();
    if (!broadcastText) {
      botMsg.innerHTML = `<div class="msg-bubble" style="border-color:var(--danger)">Укажите текст: /broadcast Текст объявления</div>`;
    } else {
      const { data: count, error } = await supabase.rpc('admin_broadcast_v1', { p_text: broadcastText });
      if (error) {
        botMsg.innerHTML = `<div class="msg-bubble" style="border-color:var(--danger)">Ошибка рассылки: ${error.message}</div>`;
      } else {
        playSound('coin');
        botMsg.innerHTML = `<div class="msg-bubble" style="border-color:var(--accent-gold)">📢 Официальное объявление успешно разослано в ${count} чатов!</div>`;
      }
    }
  } else {
    botMsg.innerHTML = `<div class="msg-bubble">Доступные команды:<br>• /grant @username сумма<br>• /broadcast текст объявления</div>`;
  }

  stream.appendChild(botMsg);
  stream.scrollTop = stream.scrollHeight;
}

/* --- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ И АВАТАРЫ --- */
function subscribeToChatRealtime(chatId) {
  if (realtimeChatSub) supabase.removeChannel(realtimeChatSub);
  if (chatId === WEXBOT_UUID) return;

  realtimeChatSub = supabase
    .channel(`chat-channel-${chatId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` }, async (payload) => {
      const newMsg = payload.new;
      if (newMsg.sender_id !== currentUser?.id) {
        playSound('receive');
        await markMessagesAsRead(chatId);
      }
      await loadMessages(chatId);
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` }, () => {
      loadMessages(chatId);
    })
    .subscribe();
}

function createInitialsSvg(name) {
  const clean = (name || 'W').trim();
  const initial = clean.charAt(0).toUpperCase();

  const gradients = [
    ['#06b6d4', '#3b82f6'],
    ['#a855f7', '#ec4899'],
    ['#10b981', '#06b6d4'],
    ['#f59e0b', '#ef4444']
  ];
  const pair = gradients[clean.charCodeAt(0) % gradients.length];

  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${pair[0]}"/><stop offset="100%" stop-color="${pair[1]}"/></linearGradient></defs><rect width="100" height="100" rx="30" fill="url(%23g)"/><text x="50" y="62" font-family="-apple-system, sans-serif" font-size="44" font-weight="bold" fill="white" text-anchor="middle">${initial}</text></svg>`;
}

function renderAvatarElement(el, url, name) {
  if (!el) return;
  if (url && (url.startsWith('http') || url.startsWith('data:'))) {
    el.style.backgroundImage = `url("${url}")`;
    el.textContent = '';
  } else {
    el.style.backgroundImage = 'none';
    el.style.backgroundColor = '#3b82f6';
    el.textContent = (name || 'W').charAt(0).toUpperCase();
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
