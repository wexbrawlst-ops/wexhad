/* =========================================================
   WexHaD Messenger - Core Application Client
   ========================================================= */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// State
let currentUser = null;
let currentProfile = null;
let chats = [];
let activeChat = null;
let activeMessages = [];
let editingMessageId = null;
let typingTimeout = null;
let mediaRecorder = null;
let audioChunks = [];
let recordingInterval = null;
let recordingSeconds = 0;
let userPresenceMap = new Map();
let isUserBlocked = false;
let userGiftMap = new Map();
let activeInterlocutorId = null;

// WellTon Catalogue
const WELLTON_CATALOGUE = [
  { id: 'heart_red', name: 'Красное сердце', icon: '❤️', price: 0.1 },
  { id: 'heart_black', name: 'Чёрное сердце', icon: '🖤', price: 0.2 },
  { id: 'teddy', name: 'Мишка', icon: '🧸', price: 0.7 },
  { id: 'planet', name: 'Планета', icon: '🪐', price: 3.0 },
  { id: 'cigarette', name: 'Символ', icon: '🚬', price: 2.0 },
];

// Presets for Bubble Customizer
const BUBBLE_PRESETS = {
  default: {
    color1: '#7b2cbf',
    color2: '#3a0ca3',
    angle: 135,
    textColor: '#ffffff',
    radius: 18,
    glowColor: '#7b2cbf',
    glowIntensity: 10
  },
  cyberpunk: {
    color1: '#f72585',
    color2: '#7209b7',
    angle: 120,
    textColor: '#ffffff',
    radius: 14,
    glowColor: '#f72585',
    glowIntensity: 16
  },
  emerald: {
    color1: '#06d6a0',
    color2: '#0466c8',
    angle: 90,
    textColor: '#ffffff',
    radius: 20,
    glowColor: '#06d6a0',
    glowIntensity: 12
  },
  sunset: {
    color1: '#f3722c',
    color2: '#f94144',
    angle: 135,
    textColor: '#ffffff',
    radius: 18,
    glowColor: '#f3722c',
    glowIntensity: 12
  },
  dark: {
    color1: '#212529',
    color2: '#343a40',
    angle: 180,
    textColor: '#e9ecef',
    radius: 12,
    glowColor: '#000000',
    glowIntensity: 6
  },
  gold: {
    color1: '#e0a96d',
    color2: '#201e1f',
    angle: 135,
    textColor: '#ffffff',
    radius: 18,
    glowColor: '#e0a96d',
    glowIntensity: 14
  }
};

/* =========================================================
   INITIALIZATION (FIXED FOR F5 / CACHE)
   ========================================================= */
function bootstrapApp() {
  initCustomBubbles();
  setupEventListeners();
  checkSession();
}

// Запуск без потери события при F5 (если DOM уже готов)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
  bootstrapApp();
}

async function checkSession() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session && session.user) {
      currentUser = session.user;
      showMainScreen();
    } else {
      showAuthScreen();
    }
  } catch (e) {
    console.error('Check session error:', e);
    showAuthScreen();
  }
}

function showAuthScreen() {
  const authScreen = document.getElementById('auth-screen');
  const mainScreen = document.getElementById('main-screen');
  if (authScreen) authScreen.style.display = 'flex';
  if (mainScreen) mainScreen.style.display = 'none';
}

async function showMainScreen() {
  const authScreen = document.getElementById('auth-screen');
  const mainScreen = document.getElementById('main-screen');
  if (authScreen) authScreen.style.display = 'none';
  if (mainScreen) mainScreen.style.display = 'flex';
  
  await loadMyProfile();
  await loadChats();
  initPresence();
  subscribeToMessages();
  subscribeToInvites();
  startWelltonMiningPing();
}

/* =========================================================
   AUTH LOGIC
   ========================================================= */
let isRegisterTab = false;

function setupEventListeners() {
  // Auth Tabs
  document.getElementById('tab-login')?.addEventListener('click', () => setAuthMode(false));
  document.getElementById('tab-register')?.addEventListener('click', () => setAuthMode(true));
  
  // Кнопка и отправка формы авторизации
  document.getElementById('btn-auth-submit')?.addEventListener('click', handleAuth);
  document.getElementById('auth-form')?.addEventListener('submit', handleAuth);

  // Modals close buttons
  document.querySelectorAll('.btn-modal-close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = e.target.getAttribute('data-close');
      if (modalId) closeModal(modalId);
    });
  });

  // Rail Nav
  document.getElementById('btn-rail-profile')?.addEventListener('click', openProfileModal);
  document.getElementById('btn-rail-wellton')?.addEventListener('click', openWelltonModal);
  document.getElementById('btn-rail-invites')?.addEventListener('click', openInvitesModal);

  // Folder buttons
  document.querySelectorAll('.folder-btn[data-folder]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.folder-btn[data-folder]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterChatsByFolder(btn.getAttribute('data-folder'));
    });
  });

  // Chat Actions
  document.getElementById('btn-new-chat')?.addEventListener('click', openNewChatModal);
  document.getElementById('btn-send-message')?.addEventListener('click', handleSendMessage);
  document.getElementById('message-textarea')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    } else {
      broadcastTyping();
    }
  });

  // Photo Attachment
  document.getElementById('attach-photo-input')?.addEventListener('change', handlePhotoAttachment);

  // Voice Recording
  document.getElementById('btn-voice-record')?.addEventListener('click', startVoiceRecording);
  document.getElementById('btn-cancel-recording')?.addEventListener('click', cancelVoiceRecording);
  document.getElementById('btn-finish-recording')?.addEventListener('click', finishVoiceRecording);

  // Profile Save / Logout / Password
  document.getElementById('btn-profile-save')?.addEventListener('click', saveProfileSettings);
  document.getElementById('btn-profile-logout')?.addEventListener('click', handleLogout);
  document.getElementById('btn-save-password')?.addEventListener('click', handleChangePassword);
  document.getElementById('upload-avatar-input')?.addEventListener('change', handleAvatarUpload);

  // Chat Options & Block
  document.getElementById('btn-header-more')?.addEventListener('click', openChatOptionsModal);
  document.getElementById('btn-toggle-block-user')?.addEventListener('click', handleToggleBlockUser);
  document.getElementById('btn-option-view-profile')?.addEventListener('click', () => {
    closeModal('chat-options-modal');
    if (activeInterlocutorId) openUserProfile(activeInterlocutorId);
  });

  // Header user info click -> view profile
  document.getElementById('header-user-info-trigger')?.addEventListener('click', () => {
    if (activeChat?.type === 'direct' && activeInterlocutorId) {
      openUserProfile(activeInterlocutorId);
    }
  });

  // View profile modal actions
  document.getElementById('btn-view-user-send-msg')?.addEventListener('click', () => {
    closeModal('view-profile-modal');
  });
  document.getElementById('btn-view-user-transfer-wt')?.addEventListener('click', () => {
    closeModal('view-profile-modal');
    openTransferModal();
  });
  document.getElementById('btn-view-user-block')?.addEventListener('click', handleToggleBlockUser);

  // Bubble Customizer
  document.getElementById('btn-open-bubble-customizer')?.addEventListener('click', () => {
    closeModal('profile-modal');
    openBubbleCustomizer();
  });
  document.getElementById('btn-save-bubbles')?.addEventListener('click', saveCustomBubbles);
  document.getElementById('btn-reset-bubbles')?.addEventListener('click', resetCustomBubbles);

  // Customizer live controls listeners
  ['bubble-color-1', 'bubble-color-2', 'bubble-angle', 'bubble-text-color', 'bubble-radius', 'bubble-glow-color', 'bubble-glow-intensity'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateBubbleLivePreview);
  });

  // Presets click listeners
  document.querySelectorAll('.preset-chip[data-preset]').forEach(chip => {
    chip.addEventListener('click', () => {
      const presetKey = chip.getAttribute('data-preset');
      applyBubblePreset(presetKey);
    });
  });

  // Cancel edit
  document.getElementById('btn-cancel-edit')?.addEventListener('click', cancelEditMessage);

  // Unpin message
  document.getElementById('btn-unpin-msg')?.addEventListener('click', handleUnpinMessage);

  // WellTon Modals & Transfers
  document.getElementById('btn-header-transfer')?.addEventListener('click', openTransferModal);
  document.getElementById('btn-confirm-transfer')?.addEventListener('click', handleConfirmTransfer);
  document.getElementById('btn-claim-wellton')?.addEventListener('click', handleClaimWellton);
  document.getElementById('btn-submit-wt-buy')?.addEventListener('click', handleSubmitBuyRequest);
  document.getElementById('wt-buy-rubles')?.addEventListener('input', (e) => {
    const rub = parseFloat(e.target.value) || 0;
    document.getElementById('calc-wt-receive').textContent = (rub / 100).toFixed(2);
  });

  // WellTon Tabs
  document.querySelectorAll('.wt-tab-btn[data-wttab]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.wt-tab-btn').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.wt-tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`wttab-${tab.getAttribute('data-wttab')}`)?.classList.add('active');
    });
  });

  // Chat Search Filter
  document.getElementById('chat-search')?.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    renderChatsList(chats.filter(c => c.name.toLowerCase().includes(q)));
  });
}

function setAuthMode(register) {
  isRegisterTab = register;
  document.getElementById('tab-login')?.classList.toggle('active', !register);
  document.getElementById('tab-register')?.classList.toggle('active', register);
  document.getElementById('group-nick').style.display = register ? 'block' : 'none';
  document.getElementById('group-username').style.display = register ? 'block' : 'none';
  document.getElementById('btn-auth-submit').querySelector('span').textContent = register ? 'Зарегистрироваться' : 'Войти';
  document.getElementById('auth-error').style.display = 'none';
}

async function handleAuth(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }

  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const nick = document.getElementById('auth-nick').value.trim();
  const username = document.getElementById('auth-username').value.trim().toLowerCase();
  const errEl = document.getElementById('auth-error');
  const submitBtn = document.getElementById('btn-auth-submit');
  const submitText = submitBtn?.querySelector('span');

  errEl.style.display = 'none';

  if (!email || !password) {
    errEl.textContent = 'Пожалуйста, заполните почту и пароль';
    errEl.style.display = 'block';
    return;
  }

  if (submitBtn) submitBtn.disabled = true;
  if (submitText) submitText.textContent = isRegisterTab ? 'Регистрация...' : 'Вход...';

  try {
    if (isRegisterTab) {
      if (!nick || !username) {
        errEl.textContent = 'Пожалуйста, заполните имя и юзернейм';
        errEl.style.display = 'block';
        return;
      }

      const { data: userByUname } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle();
      if (userByUname) {
        errEl.textContent = 'Этот юзернейм уже занят!';
        errEl.style.display = 'block';
        return;
      }

      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        errEl.textContent = error.message;
        errEl.style.display = 'block';
        return;
      }

      if (data.user) {
        const defaultAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${username}`;
        await supabase.from('profiles').upsert({
          id: data.user.id,
          nick,
          username,
          avatar_url: defaultAvatar,
          is_discoverable: false
        });

        await supabase.from('wellton_wallets').upsert({
          user_id: data.user.id,
          balance: 0.00
        });

        currentUser = data.user;
        showMainScreen();
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        errEl.textContent = 'Неверная почта или пароль';
        errEl.style.display = 'block';
        return;
      }
      currentUser = data.user;
      showMainScreen();
    }
  } catch (err) {
    errEl.textContent = 'Ошибка сети или сервиса: ' + err.message;
    errEl.style.display = 'block';
  } finally {
    if (submitBtn) submitBtn.disabled = false;
    if (submitText) submitText.textContent = isRegisterTab ? 'Зарегистрироваться' : 'Войти';
  }
}

async function handleLogout() {
  await supabase.auth.signOut();
  currentUser = null;
  activeChat = null;
  closeModal('profile-modal');
  showAuthScreen();
}

/* =========================================================
   MY PROFILE & PRIVACY SETTINGS
   ========================================================= */
async function loadMyProfile() {
  const { data } = await supabase.from('profiles').select('*').eq('id', currentUser.id).single();
  currentProfile = data || {
    id: currentUser.id,
    nick: currentUser.email.split('@')[0],
    username: 'user_' + currentUser.id.slice(0, 5),
    avatar_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.id}`,
    is_discoverable: false
  };

  const myAvatar = document.getElementById('my-rail-avatar');
  if (myAvatar) myAvatar.src = currentProfile.avatar_url;

  if (currentProfile.bubble_style) {
    applyBubbleStyleToCSS(currentProfile.bubble_style);
    localStorage.setItem('wexhad_bubble_style', JSON.stringify(currentProfile.bubble_style));
  }

  const { data: equippedGift } = await supabase
    .from('wellton_user_gifts')
    .select('gift_id')
    .eq('user_id', currentUser.id)
    .eq('equipped', true)
    .maybeSingle();

  if (equippedGift) {
    userGiftMap.set(currentUser.id, equippedGift.gift_id);
    applyAvatarGiftGlow('my-rail-avatar', equippedGift.gift_id);
  }
}

function openProfileModal() {
  if (!currentProfile) return;
  document.getElementById('profile-input-nick').value = currentProfile.nick || '';
  document.getElementById('profile-input-username').value = currentProfile.username || '';
  document.getElementById('preview-profile-avatar').src = currentProfile.avatar_url;
  document.getElementById('profile-save-error').style.display = 'none';
  document.getElementById('profile-save-success').style.display = 'none';
  
  const discCheck = document.getElementById('setting-discoverable');
  if (discCheck) {
    discCheck.checked = currentProfile.is_discoverable === true;
  }

  openModal('profile-modal');
}

async function saveProfileSettings() {
  const nick = document.getElementById('profile-input-nick').value.trim();
  const username = document.getElementById('profile-input-username').value.trim().toLowerCase();
  const isDiscoverable = document.getElementById('setting-discoverable')?.checked || false;
  const errEl = document.getElementById('profile-save-error');
  const succEl = document.getElementById('profile-save-success');
  errEl.style.display = 'none';
  succEl.style.display = 'none';

  if (!nick || !username) {
    errEl.textContent = 'Имя и юзернейм обязательны!';
    errEl.style.display = 'block';
    return;
  }

  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', username)
    .neq('id', currentUser.id)
    .maybeSingle();

  if (existing) {
    errEl.textContent = 'Этот юзернейм уже занят другим пользователем!';
    errEl.style.display = 'block';
    return;
  }

  const { error } = await supabase.from('profiles').update({
    nick,
    username,
    is_discoverable: isDiscoverable
  }).eq('id', currentUser.id);

  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
  } else {
    currentProfile.nick = nick;
    currentProfile.username = username;
    currentProfile.is_discoverable = isDiscoverable;
    succEl.textContent = 'Профиль успешно сохранён!';
    succEl.style.display = 'block';
  }
}

async function handleChangePassword() {
  const newPass = document.getElementById('profile-new-password').value;
  const errEl = document.getElementById('profile-save-error');
  const succEl = document.getElementById('profile-save-success');
  errEl.style.display = 'none';
  succEl.style.display = 'none';

  if (!newPass || newPass.length < 6) {
    errEl.textContent = 'Пароль должен быть не менее 6 символов!';
    errEl.style.display = 'block';
    return;
  }

  const { error } = await supabase.auth.updateUser({ password: newPass });
  if (error) {
    errEl.textContent = error.message;
    errEl.style.display = 'block';
  } else {
    document.getElementById('profile-new-password').value = '';
    succEl.textContent = 'Пароль успешно обновлён!';
    succEl.style.display = 'block';
  }
}

async function handleAvatarUpload(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  const ext = file.name.split('.').pop();
  const filePath = `${currentUser.id}/${Date.now()}.${ext}`;

  const { error: uploadErr } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
  if (uploadErr) {
    alert('Ошибка загрузки фото: ' + uploadErr.message);
    return;
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  const newAvatarUrl = data.publicUrl;

  await supabase.from('profiles').update({ avatar_url: newAvatarUrl }).eq('id', currentUser.id);
  currentProfile.avatar_url = newAvatarUrl;
  document.getElementById('preview-profile-avatar').src = newAvatarUrl;
  document.getElementById('my-rail-avatar').src = newAvatarUrl;
}

/* =========================================================
   FEATURE: VIEW USER PROFILE MODAL
   ========================================================= */
async function openUserProfile(userId) {
  if (!userId) return;

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (!profile) return;

  document.getElementById('view-user-avatar').src = profile.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${profile.id}`;
  document.getElementById('view-user-nick').textContent = profile.nick || 'Пользователь';
  document.getElementById('view-user-username').textContent = '@' + (profile.username || 'unknown');
  document.getElementById('view-user-id').textContent = profile.id.slice(0, 8) + '...';

  const presence = userPresenceMap.get(userId);
  const statusPill = document.getElementById('view-user-status-pill');
  const statusDot = statusPill.querySelector('.status-indicator-dot');
  const statusText = document.getElementById('view-user-status-text');

  if (presence?.online) {
    statusDot.className = 'status-indicator-dot online';
    statusText.textContent = 'В сети';
  } else {
    statusDot.className = 'status-indicator-dot';
    statusText.textContent = 'Был(а) недавно';
  }

  const { data: giftData } = await supabase
    .from('wellton_user_gifts')
    .select('gift_id')
    .eq('user_id', userId)
    .eq('equipped', true)
    .maybeSingle();

  const glowWrap = document.getElementById('view-user-glow-wrap');
  const giftBadge = document.getElementById('view-user-gift-badge');
  const giftChip = document.getElementById('view-user-equipped-gift-chip');
  const giftTitle = document.getElementById('view-user-gift-title');

  glowWrap.className = 'user-view-glow-wrap';

  if (giftData?.gift_id) {
    const item = WELLTON_CATALOGUE.find(g => g.id === giftData.gift_id);
    glowWrap.classList.add(`gift-glow-${giftData.gift_id}`);
    giftBadge.style.display = 'block';
    giftBadge.textContent = item?.icon || '🎁';
    giftChip.style.display = 'flex';
    giftTitle.textContent = (item?.icon || '') + ' ' + (item?.name || 'Подарок');
  } else {
    giftBadge.style.display = 'none';
    giftChip.style.display = 'none';
  }

  const { data: blocked } = await supabase
    .from('blocked_users')
    .select('id')
    .eq('blocker_id', currentUser.id)
    .eq('blocked_id', userId)
    .maybeSingle();

  const blockBtn = document.getElementById('btn-view-user-block');
  if (userId === currentUser.id) {
    blockBtn.style.display = 'none';
    document.getElementById('btn-view-user-send-msg').style.display = 'none';
    document.getElementById('btn-view-user-transfer-wt').style.display = 'none';
  } else {
    blockBtn.style.display = 'block';
    blockBtn.querySelector('span').textContent = blocked ? 'Разблокировать' : 'Заблокировать';
    document.getElementById('btn-view-user-send-msg').style.display = 'flex';
    document.getElementById('btn-view-user-transfer-wt').style.display = 'flex';
  }

  openModal('view-profile-modal');
}

/* =========================================================
   FEATURE: CUSTOM MESSAGE BUBBLES
   ========================================================= */
function initCustomBubbles() {
  const saved = localStorage.getItem('wexhad_bubble_style');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      applyBubbleStyleToCSS(parsed);
    } catch (e) {
      console.error('Failed to parse bubble style', e);
    }
  }
}

function openBubbleCustomizer() {
  const current = getCurrentBubbleConfig();
  setBubbleFormValues(current);
  updateBubbleLivePreview();
  openModal('bubble-customizer-modal');
}

function getCurrentBubbleConfig() {
  const saved = localStorage.getItem('wexhad_bubble_style');
  if (saved) {
    try { return JSON.parse(saved); } catch (e) {}
  }
  return BUBBLE_PRESETS.default;
}

function setBubbleFormValues(cfg) {
  document.getElementById('bubble-color-1').value = cfg.color1 || '#7b2cbf';
  document.getElementById('bubble-color-2').value = cfg.color2 || '#3a0ca3';
  document.getElementById('bubble-angle').value = cfg.angle ?? 135;
  document.getElementById('bubble-angle-val').textContent = (cfg.angle ?? 135) + '°';
  document.getElementById('bubble-text-color').value = cfg.textColor || '#ffffff';
  document.getElementById('bubble-radius').value = cfg.radius ?? 18;
  document.getElementById('bubble-radius-val').textContent = (cfg.radius ?? 18) + 'px';
  document.getElementById('bubble-glow-color').value = cfg.glowColor || '#7b2cbf';
  document.getElementById('bubble-glow-intensity').value = cfg.glowIntensity ?? 10;
  document.getElementById('bubble-glow-val').textContent = (cfg.glowIntensity ?? 10) + 'px';
}

function updateBubbleLivePreview() {
  const color1 = document.getElementById('bubble-color-1').value;
  const color2 = document.getElementById('bubble-color-2').value;
  const angle = document.getElementById('bubble-angle').value;
  const textColor = document.getElementById('bubble-text-color').value;
  const radius = document.getElementById('bubble-radius').value;
  const glowColor = document.getElementById('bubble-glow-color').value;
  const glowIntensity = document.getElementById('bubble-glow-intensity').value;

  document.getElementById('bubble-angle-val').textContent = angle + '°';
  document.getElementById('bubble-radius-val').textContent = radius + 'px';
  document.getElementById('bubble-glow-val').textContent = glowIntensity + 'px';

  const previewEl = document.getElementById('preview-custom-bubble')?.querySelector('.msg-bubble');
  if (previewEl) {
    previewEl.style.background = `linear-gradient(${angle}deg, ${color1} 0%, ${color2} 100%)`;
    previewEl.style.color = textColor;
    previewEl.style.borderRadius = `${radius}px`;
    previewEl.style.borderBottomRightRadius = '4px';
    previewEl.style.boxShadow = `0 4px ${glowIntensity}px ${hexToRgba(glowColor, 0.45)}`;
  }
}

function applyBubblePreset(key) {
  const preset = BUBBLE_PRESETS[key] || BUBBLE_PRESETS.default;
  setBubbleFormValues(preset);
  updateBubbleLivePreview();
}

async function saveCustomBubbles() {
  const config = {
    color1: document.getElementById('bubble-color-1').value,
    color2: document.getElementById('bubble-color-2').value,
    angle: parseInt(document.getElementById('bubble-angle').value, 10),
    textColor: document.getElementById('bubble-text-color').value,
    radius: parseInt(document.getElementById('bubble-radius').value, 10),
    glowColor: document.getElementById('bubble-glow-color').value,
    glowIntensity: parseInt(document.getElementById('bubble-glow-intensity').value, 10)
  };

  localStorage.setItem('wexhad_bubble_style', JSON.stringify(config));
  applyBubbleStyleToCSS(config);

  if (currentUser) {
    await supabase.from('profiles').update({ bubble_style: config }).eq('id', currentUser.id);
  }

  closeModal('bubble-customizer-modal');
}

function resetCustomBubbles() {
  applyBubblePreset('default');
  saveCustomBubbles();
}

function applyBubbleStyleToCSS(cfg) {
  const styleEl = document.getElementById('wexhad-bubble-custom-style');
  if (!styleEl || !cfg) return;

  const bg = `linear-gradient(${cfg.angle || 135}deg, ${cfg.color1 || '#7b2cbf'} 0%, ${cfg.color2 || '#3a0ca3'} 100%)`;
  const shadow = `0 4px ${cfg.glowIntensity ?? 10}px ${hexToRgba(cfg.glowColor || '#7b2cbf', 0.45)}`;

  styleEl.textContent = `
    :root {
      --my-bubble-bg: ${bg} !important;
      --my-bubble-color: ${cfg.textColor || '#ffffff'} !important;
      --my-bubble-radius: ${cfg.radius ?? 18}px !important;
      --my-bubble-shadow: ${shadow} !important;
    }
  `;
}

function hexToRgba(hex, alpha = 0.4) {
  if (!hex || typeof hex !== 'string') return `rgba(123, 44, 191, ${alpha})`;
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const r = parseInt(c.substring(0, 2), 16) || 123;
  const g = parseInt(c.substring(2, 4), 16) || 44;
  const b = parseInt(c.substring(4, 6), 16) || 191;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* =========================================================
   CHATS MANAGEMENT & INTERLOCUTOR AVATARS
   ========================================================= */
async function loadChats() {
  const { data: memberEntries } = await supabase
    .from('chat_member')
    .select('chat_id')
    .eq('user_id', currentUser.id);

  if (!memberEntries || memberEntries.length === 0) {
    chats = [];
    renderChatsList([]);
    return;
  }

  const chatIds = memberEntries.map(m => m.chat_id);
  const { data: chatsData } = await supabase
    .from('chats')
    .select('*')
    .in('id', chatIds)
    .order('created_at', { ascending: false });

  chats = chatsData || [];

  for (const c of chats) {
    if (c.type === 'direct') {
      const { data: otherMember } = await supabase
        .from('chat_member')
        .select('user_id')
        .eq('chat_id', c.id)
        .neq('user_id', currentUser.id)
        .maybeSingle();

      if (otherMember) {
        const { data: partnerProfile } = await supabase
          .from('profiles')
          .select('nick, avatar_url, id')
          .eq('id', otherMember.user_id)
          .maybeSingle();

        if (partnerProfile) {
          c.partnerId = partnerProfile.id;
          c.partnerName = partnerProfile.nick;
          c.partnerAvatar = partnerProfile.avatar_url;
        }
      }
    }
  }

  renderChatsList(chats);
}

function renderChatsList(list) {
  const container = document.getElementById('chats-list');
  if (!container) return;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="loading-placeholder">
        <span>Нет активных диалогов. Нажмите «+», чтобы начать общение.</span>
      </div>
    `;
    return;
  }

  container.innerHTML = '';
  list.forEach(c => {
    const isDirect = c.type === 'direct';
    const displayName = isDirect ? (c.partnerName || c.name) : c.name;
    const displayAvatar = isDirect ? (c.partnerAvatar || c.icon) : (c.icon || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + c.id);

    const item = document.createElement('div');
    item.className = `chat-item ${activeChat?.id === c.id ? 'active' : ''}`;
    item.innerHTML = `
      <div class="chat-item-avatar">
        <img src="${displayAvatar}" alt="avatar" class="${c.partnerId && userGiftMap.get(c.partnerId) ? 'gift-glow-' + userGiftMap.get(c.partnerId) : ''}">
        ${isDirect && c.partnerId && userPresenceMap.get(c.partnerId)?.online ? '<span class="user-status-dot online"></span>' : ''}
      </div>
      <div class="chat-item-info">
        <div class="chat-item-top">
          <span class="chat-item-name">${escapeHtml(displayName)}</span>
          <span class="chat-item-time"></span>
        </div>
        <div class="chat-item-bottom">
          <span class="chat-item-lastmsg">Нажмите, чтобы открыть</span>
        </div>
      </div>
    `;

    item.addEventListener('click', () => selectChat(c));
    container.appendChild(item);
  });
}

async function selectChat(c) {
  activeChat = c;
  activeInterlocutorId = c.type === 'direct' ? c.partnerId : null;

  document.querySelectorAll('.chat-item').forEach(el => el.classList.remove('active'));
  renderChatsList(chats);

  const header = document.getElementById('chat-header');
  const inputPanel = document.getElementById('chat-input-panel');
  header.style.display = 'flex';
  inputPanel.style.display = 'block';

  const isDirect = c.type === 'direct';
  const displayName = isDirect ? (c.partnerName || c.name) : c.name;
  const displayAvatar = isDirect ? (c.partnerAvatar || c.icon) : (c.icon || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + c.id);

  document.getElementById('chat-header-name').textContent = displayName;
  document.getElementById('chat-header-avatar').src = displayAvatar;

  const headerAvatarEl = document.getElementById('chat-header-avatar');
  headerAvatarEl.className = '';
  if (isDirect && c.partnerId && userGiftMap.get(c.partnerId)) {
    headerAvatarEl.classList.add(`gift-glow-${userGiftMap.get(c.partnerId)}`);
  }

  const dot = document.getElementById('chat-header-online-dot');
  const substatus = document.getElementById('chat-header-status');
  if (isDirect && c.partnerId) {
    const presence = userPresenceMap.get(c.partnerId);
    if (presence?.online) {
      dot.style.display = 'block';
      substatus.textContent = 'в сети';
      substatus.className = 'chat-substatus online-text';
    } else {
      dot.style.display = 'none';
      substatus.textContent = 'был(а) недавно';
      substatus.className = 'chat-substatus';
    }
  } else {
    dot.style.display = 'none';
    substatus.textContent = `${c.type === 'channel' ? 'канал' : 'группа'}`;
    substatus.className = 'chat-substatus';
  }

  await checkBlockStatus();
  await loadMessages(c.id);

  if (c.pinned_msg_id) {
    loadPinnedMessage(c.pinned_msg_id);
  } else {
    document.getElementById('pinned-message-bar').style.display = 'none';
  }
}

/* =========================================================
   MESSAGES & REALTIME
   ========================================================= */
async function loadMessages(chatId) {
  const { data } = await supabase
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });

  activeMessages = data || [];
  renderMessages();

  await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('chat_id', chatId)
    .neq('sender_id', currentUser.id)
    .eq('is_read', false);
}

function renderMessages() {
  const feed = document.getElementById('chat-feed');
  if (!feed) return;

  if (activeMessages.length === 0) {
    feed.innerHTML = `
      <div class="chat-empty-splash">
        <div class="empty-icon-wrap">💬</div>
        <h3>Здесь пока нет сообщений</h3>
        <p>Напишите первое сообщение, отправьте файл или переведите WellTon!</p>
      </div>
    `;
    return;
  }

  feed.innerHTML = '';
  activeMessages.forEach(msg => {
    const isMine = msg.sender_id === currentUser.id;
    const item = document.createElement('div');
    item.className = `msg ${isMine ? 'my' : 'other'}`;
    item.id = `msg-${msg.id}`;

    let bodyContent = '';

    if (msg.text && msg.text.startsWith('[WELLTON_TRANSFER]:')) {
      const amount = msg.text.replace('[WELLTON_TRANSFER]:', '').trim();
      bodyContent = `
        <div class="transfer-card">
          <div class="transfer-icon">💎</div>
          <div class="transfer-info">
            <strong>Перевод: ${amount} WT</strong>
            <p>Успешно зачислено на кошелёк</p>
          </div>
        </div>
      `;
    } else if (msg.audio_url) {
      bodyContent = renderVoicePlayerHTML(msg.audio_url);
    } else {
      bodyContent = `<div class="msg-text">${escapeHtml(msg.text || '')}</div>`;
    }

    if (msg.photo_url) {
      bodyContent += `<img src="${msg.photo_url}" class="msg-photo-attachment" alt="photo" onclick="window.open('${msg.photo_url}')">`;
    }

    const timeStr = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const ticks = isMine ? `<span class="msg-ticks">${msg.is_read ? '✓✓' : '✓'}</span>` : '';
    const edited = msg.is_edited ? `<span class="msg-edited-badge">изм.</span>` : '';

    const avatarHtml = !isMine ? `
      <img src="https://api.dicebear.com/7.x/bottts/svg?seed=${msg.sender_id}" 
           class="msg-sender-avatar" 
           title="Посмотреть профиль" 
           onclick="window.wexhadOpenUserProfile('${msg.sender_id}')">
    ` : '';

    item.innerHTML = `
      ${avatarHtml}
      <div class="msg-bubble">
        ${bodyContent}
        <div class="msg-meta">
          ${edited}
          <span class="msg-time">${timeStr}</span>
          ${ticks}
        </div>
      </div>
    `;

    item.addEventListener('dblclick', () => handleMessageAction(msg));
    feed.appendChild(item);
  });

  setupVoiceAudioListeners();
  feed.scrollTop = feed.scrollHeight;
}

window.wexhadOpenUserProfile = (userId) => {
  openUserProfile(userId);
};

function renderVoicePlayerHTML(url) {
  return `
    <div class="voice-player" data-audio-src="${url}">
      <button class="btn-voice-play" type="button">▶</button>
      <div class="voice-waveform-wrap">
        <div class="voice-progress-bar"><div class="voice-progress-fill"></div></div>
        <span class="voice-time">00:00</span>
      </div>
      <audio src="${url}" preload="metadata" style="display: none;"></audio>
    </div>
  `;
}

function setupVoiceAudioListeners() {
  document.querySelectorAll('.voice-player').forEach(player => {
    const audio = player.querySelector('audio');
    const playBtn = player.querySelector('.btn-voice-play');
    const fill = player.querySelector('.voice-progress-fill');
    const time = player.querySelector('.voice-time');

    if (!audio || !playBtn) return;

    playBtn.onclick = (e) => {
      e.stopPropagation();
      if (audio.paused) {
        audio.play();
        playBtn.textContent = '⏸';
      } else {
        audio.pause();
        playBtn.textContent = '▶';
      }
    };

    audio.ontimeupdate = () => {
      const pct = (audio.currentTime / audio.duration) * 100 || 0;
      fill.style.width = pct + '%';
      const m = Math.floor(audio.currentTime / 60).toString().padStart(2, '0');
      const s = Math.floor(audio.currentTime % 60).toString().padStart(2, '0');
      time.textContent = `${m}:${s}`;
    };

    audio.onended = () => {
      playBtn.textContent = '▶';
      fill.style.width = '0%';
    };
  });
}

/* =========================================================
   SENDING & EDITING MESSAGES
   ========================================================= */
async function handleSendMessage() {
  if (isUserBlocked) {
    alert('Вы заблокированы в этом диалоге и не можете отправлять сообщения.');
    return;
  }

  const input = document.getElementById('message-textarea');
  const text = input.value.trim();
  if (!text || !activeChat) return;

  if (editingMessageId) {
    await supabase.from('messages').update({
      text: text,
      is_edited: true
    }).eq('id', editingMessageId);

    editingMessageId = null;
    document.getElementById('edit-preview-bar').style.display = 'none';
  } else {
    await supabase.from('messages').insert({
      chat_id: activeChat.id,
      sender_id: currentUser.id,
      text: text,
      is_read: false
    });
  }

  input.value = '';
}

function handleMessageAction(msg) {
  if (msg.sender_id === currentUser.id) {
    const action = confirm('Действие с сообщением:\n[OK] Редактировать\n[Отмена] Закрепить в шапке');
    if (action) {
      editingMessageId = msg.id;
      document.getElementById('message-textarea').value = msg.text || '';
      document.getElementById('edit-preview-text').textContent = msg.text || '';
      document.getElementById('edit-preview-bar').style.display = 'flex';
      document.getElementById('message-textarea').focus();
    } else {
      handlePinMessage(msg.id);
    }
  } else {
    if (confirm('Закрепить это сообщение в шапке чата?')) {
      handlePinMessage(msg.id);
    }
  }
}

function cancelEditMessage() {
  editingMessageId = null;
  document.getElementById('edit-preview-bar').style.display = 'none';
  document.getElementById('message-textarea').value = '';
}

async function handlePinMessage(msgId) {
  if (!activeChat) return;
  await supabase.from('chats').update({ pinned_msg_id: msgId }).eq('id', activeChat.id);
  activeChat.pinned_msg_id = msgId;
  loadPinnedMessage(msgId);
}

async function handleUnpinMessage() {
  if (!activeChat) return;
  await supabase.from('chats').update({ pinned_msg_id: null }).eq('id', activeChat.id);
  activeChat.pinned_msg_id = null;
  document.getElementById('pinned-message-bar').style.display = 'none';
}

async function loadPinnedMessage(msgId) {
  const { data: msg } = await supabase.from('messages').select('text').eq('id', msgId).maybeSingle();
  if (msg) {
    document.getElementById('pinned-text').textContent = msg.text || 'Вложение';
    document.getElementById('pinned-message-bar').style.display = 'flex';
  }
}

async function handlePhotoAttachment(e) {
  const file = e.target.files?.[0];
  if (!file || !activeChat) return;

  const ext = file.name.split('.').pop();
  const filePath = `chat-${activeChat.id}/${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from('chat-media').upload(filePath, file);
  if (error) {
    alert('Ошибка загрузки фото: ' + error.message);
    return;
  }

  const { data } = supabase.storage.from('chat-media').getPublicUrl(filePath);
  await supabase.from('messages').insert({
    chat_id: activeChat.id,
    sender_id: currentUser.id,
    photo_url: data.publicUrl
  });
}

/* =========================================================
   VOICE MESSAGES
   ========================================================= */
async function startVoiceRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) audioChunks.push(e.data);
    };

    mediaRecorder.start();
    recordingSeconds = 0;
    document.getElementById('recording-overlay').style.display = 'flex';
    document.getElementById('recording-timer').textContent = '00:00';

    recordingInterval = setInterval(() => {
      recordingSeconds++;
      const m = Math.floor(recordingSeconds / 60).toString().padStart(2, '0');
      const s = (recordingSeconds % 60).toString().padStart(2, '0');
      document.getElementById('recording-timer').textContent = `${m}:${s}`;
    }, 1000);
  } catch (err) {
    alert('Не удалось получить доступ к микрофону: ' + err.message);
  }
}

function cancelVoiceRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  clearInterval(recordingInterval);
  document.getElementById('recording-overlay').style.display = 'none';
}

function finishVoiceRecording() {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') return;

  mediaRecorder.onstop = async () => {
    clearInterval(recordingInterval);
    document.getElementById('recording-overlay').style.display = 'none';

    const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
    const filePath = `audio-${activeChat.id}/${Date.now()}.webm`;

    const { error } = await supabase.storage.from('chat-media').upload(filePath, audioBlob);
    if (error) {
      alert('Ошибка отправки аудио: ' + error.message);
      return;
    }

    const { data } = supabase.storage.from('chat-media').getPublicUrl(filePath);
    await supabase.from('messages').insert({
      chat_id: activeChat.id,
      sender_id: currentUser.id,
      audio_url: data.publicUrl
    });
  };

  mediaRecorder.stop();
}

/* =========================================================
   REALTIME PRESENCE, TYPING & SUBSCRIPTIONS
   ========================================================= */
let presenceChannel = null;

function initPresence() {
  presenceChannel = supabase.channel('online_presence', {
    config: { presence: { key: currentUser.id } }
  });

  presenceChannel
    .on('presence', { event: 'sync' }, () => {
      const state = presenceChannel.presenceState();
      userPresenceMap.clear();

      for (const userId in state) {
        userPresenceMap.set(userId, { online: true, lastSeen: Date.now() });
      }

      if (activeChat?.partnerId) {
        const isPartnerOnline = userPresenceMap.get(activeChat.partnerId)?.online;
        const dot = document.getElementById('chat-header-online-dot');
        const sub = document.getElementById('chat-header-status');
        if (dot && sub) {
          dot.style.display = isPartnerOnline ? 'block' : 'none';
          sub.textContent = isPartnerOnline ? 'в сети' : 'был(а) недавно';
          sub.className = isPartnerOnline ? 'chat-substatus online-text' : 'chat-substatus';
        }
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await presenceChannel.track({
          user_id: currentUser.id,
          online_at: new Date().toISOString()
        });
      }
    });
}

function broadcastTyping() {
  if (!activeChat) return;
  const channel = supabase.channel(`typing:${activeChat.id}`);
  channel.send({
    type: 'broadcast',
    event: 'typing',
    payload: { user_id: currentUser.id }
  });
}

function subscribeToMessages() {
  supabase
    .channel('public:messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if (activeChat && payload.new.chat_id === activeChat.id) {
        activeMessages.push(payload.new);
        renderMessages();

        if (payload.new.sender_id !== currentUser.id) {
          supabase.from('messages').update({ is_read: true }).eq('id', payload.new.id);
        }
      }
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, (payload) => {
      if (activeChat && payload.new.chat_id === activeChat.id) {
        const idx = activeMessages.findIndex(m => m.id === payload.new.id);
        if (idx !== -1) {
          activeMessages[idx] = payload.new;
          renderMessages();
        }
      }
    })
    .subscribe();
}

/* =========================================================
   NEW CHAT MODAL & DISCOVERABILITY FILTER
   ========================================================= */
function openNewChatModal() {
  document.getElementById('section-direct-users').style.display = 'block';
  document.getElementById('section-named-chat').style.display = 'none';

  document.querySelectorAll('.type-opt-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-type') === 'direct');
    b.onclick = () => {
      document.querySelectorAll('.type-opt-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      const type = b.getAttribute('data-type');
      if (type === 'direct') {
        document.getElementById('section-direct-users').style.display = 'block';
        document.getElementById('section-named-chat').style.display = 'none';
      } else {
        document.getElementById('section-direct-users').style.display = 'none';
        document.getElementById('section-named-chat').style.display = 'block';
      }
    };
  });

  loadDirectChatUsers();
  openModal('new-chat-modal');
}

async function loadDirectChatUsers() {
  const container = document.getElementById('direct-users-list');
  container.innerHTML = '<div class="loading-placeholder"><div class="spinner"></div></div>';

  const { data: users } = await supabase
    .from('profiles')
    .select('*')
    .eq('is_discoverable', true)
    .neq('id', currentUser.id)
    .limit(40);

  if (!users || users.length === 0) {
    container.innerHTML = '<p class="section-hint" style="text-align: center; padding: 12px;">Нет доступных пользователей. Пользователи должны включить «Показывать меня в поиске» в настройках.</p>';
    return;
  }

  container.innerHTML = '';
  users.forEach(u => {
    const row = document.createElement('div');
    row.className = 'user-pick-row';
    row.innerHTML = `
      <img src="${u.avatar_url || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + u.id}" alt="avatar">
      <div>
        <div class="user-pick-nick">${escapeHtml(u.nick || 'Пользователь')}</div>
        <div class="user-pick-user">@${escapeHtml(u.username || 'unknown')}</div>
      </div>
    `;
    row.addEventListener('click', () => createDirectChat(u));
    container.appendChild(row);
  });
}

async function createDirectChat(targetUser) {
  for (const c of chats) {
    if (c.type === 'direct' && c.partnerId === targetUser.id) {
      closeModal('new-chat-modal');
      selectChat(c);
      return;
    }
  }

  const { data: newChat } = await supabase
    .from('chats')
    .insert({
      name: targetUser.nick,
      type: 'direct',
      icon: targetUser.avatar_url
    })
    .select()
    .single();

  if (newChat) {
    await supabase.from('chat_member').insert([
      { chat_id: newChat.id, user_id: currentUser.id, role: 'member' },
      { chat_id: newChat.id, user_id: targetUser.id, role: 'member' }
    ]);

    closeModal('new-chat-modal');
    await loadChats();
    const created = chats.find(c => c.id === newChat.id);
    if (created) selectChat(created);
  }
}

/* =========================================================
   BLOCK USER (BLACKLIST)
   ========================================================= */
async function checkBlockStatus() {
  if (!activeInterlocutorId) {
    isUserBlocked = false;
    return;
  }

  const { data: blockedByMe } = await supabase
    .from('blocked_users')
    .select('id')
    .eq('blocker_id', currentUser.id)
    .eq('blocked_id', activeInterlocutorId)
    .maybeSingle();

  const { data: blockedByOther } = await supabase
    .from('blocked_users')
    .select('id')
    .eq('blocker_id', activeInterlocutorId)
    .eq('blocked_id', currentUser.id)
    .maybeSingle();

  isUserBlocked = !!(blockedByMe || blockedByOther);

  const blockBtnText = document.getElementById('block-btn-text');
  if (blockBtnText) {
    blockBtnText.textContent = blockedByMe ? 'Разблокировать пользователя' : 'Заблокировать пользователя';
  }
}

function openChatOptionsModal() {
  if (activeChat?.type !== 'direct' || !activeInterlocutorId) {
    alert('Опции доступны только для личных диалогов.');
    return;
  }
  openModal('chat-options-modal');
}

async function handleToggleBlockUser() {
  if (!activeInterlocutorId) return;

  const { data: existing } = await supabase
    .from('blocked_users')
    .select('id')
    .eq('blocker_id', currentUser.id)
    .eq('blocked_id', activeInterlocutorId)
    .maybeSingle();

  if (existing) {
    await supabase.from('blocked_users').delete().eq('id', existing.id);
    alert('Пользователь разблокирован.');
  } else {
    await supabase.from('blocked_users').insert({
      blocker_id: currentUser.id,
      blocked_id: activeInterlocutorId
    });
    alert('Пользователь заблокирован.');
  }

  closeModal('chat-options-modal');
  closeModal('view-profile-modal');
  await checkBlockStatus();
}

/* =========================================================
   WELLTON WALLET, GIFTS, CLAIMS & TRANSFERS
   ========================================================= */
async function openWelltonModal() {
  await loadWelltonBalance();
  await renderWelltonCatalogue();
  openModal('wellton-modal');
}

async function loadWelltonBalance() {
  const { data } = await supabase
    .from('wellton_wallets')
    .select('balance')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  const bal = data ? parseFloat(data.balance).toFixed(2) : '0.00';
  document.getElementById('wt-modal-balance').textContent = bal;

  const { data: act } = await supabase
    .from('wellton_activity')
    .select('minutes_accumulated')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  document.getElementById('wt-accumulated-mins').textContent = act?.minutes_accumulated || 0;
}

function startWelltonMiningPing() {
  setInterval(async () => {
    if (currentUser) {
      await supabase.rpc('wellton_ping_v1');
    }
  }, 60000);
}

async function handleClaimWellton() {
  const { data, error } = await supabase.rpc('wellton_claim_time_v1');
  if (error) {
    alert('Ошибка сбора WT: ' + error.message);
  } else {
    alert(`Успешно собрано ${data} WT!`);
    await loadWelltonBalance();
  }
}

async function renderWelltonCatalogue() {
  const container = document.getElementById('wt-gifts-catalogue');
  container.innerHTML = '';

  const { data: myGifts } = await supabase
    .from('wellton_user_gifts')
    .select('*')
    .eq('user_id', currentUser.id);

  const ownedMap = new Map();
  myGifts?.forEach(g => ownedMap.set(g.gift_id, g));

  WELLTON_CATALOGUE.forEach(gift => {
    const owned = ownedMap.get(gift.id);
    const card = document.createElement('div');
    card.className = 'gift-card';
    card.innerHTML = `
      <div class="gift-icon">${gift.icon}</div>
      <div class="gift-title">${gift.name}</div>
      <div class="gift-price">${gift.price} WT</div>
      <button class="btn-gift-action ${owned ? (owned.equipped ? 'equipped' : 'owned') : ''}" type="button">
        ${owned ? (owned.equipped ? '✓ Надет' : 'Надеть') : 'Купить'}
      </button>
    `;

    const btn = card.querySelector('button');
    btn.onclick = async () => {
      if (!owned) {
        const { error } = await supabase.rpc('wellton_buy_gift_v1', { p_gift_id: gift.id });
        if (error) alert(error.message);
        else {
          alert(`Подарок ${gift.name} успешно куплен!`);
          await openWelltonModal();
        }
      } else {
        const { error } = await supabase.rpc('wellton_equip_gift_v1', { p_gift_id: gift.id });
        if (error) alert(error.message);
        else {
          alert(`Подарок ${gift.name} теперь надет!`);
          userGiftMap.set(currentUser.id, gift.id);
          applyAvatarGiftGlow('my-rail-avatar', gift.id);
          await openWelltonModal();
        }
      }
    };

    container.appendChild(card);
  });
}

function applyAvatarGiftGlow(elementId, giftId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.className = '';
  if (giftId) {
    el.classList.add(`gift-glow-${giftId}`);
  }
}

async function handleSubmitBuyRequest() {
  const rubles = parseFloat(document.getElementById('wt-buy-rubles').value);
  if (!rubles || rubles < 10) {
    alert('Минимальная сумма заявки — 10 ₽');
    return;
  }

  const { error } = await supabase.rpc('wellton_request_purchase_v1', { p_rubles: rubles });
  if (error) {
    alert('Ошибка создания заявки: ' + error.message);
  } else {
    alert('Заявка создана! Ожидайте подтверждения администратора.');
    document.getElementById('wt-buy-rubles').value = '';
  }
}

function openTransferModal() {
  if (!activeChat || activeChat.type !== 'direct') {
    alert('Перевод WellTon доступен только в личном диалоге с собеседником.');
    return;
  }
  openModal('transfer-modal');
}

async function handleConfirmTransfer() {
  const amount = parseFloat(document.getElementById('transfer-amount').value);
  if (!amount || amount <= 0) {
    alert('Введите корректную сумму перевода!');
    return;
  }

  const recipientId = activeChat.partnerId;
  const { error } = await supabase.rpc('wellton_transfer_v1', {
    p_recipient_id: recipientId,
    p_amount: amount
  });

  if (error) {
    alert('Ошибка перевода: ' + error.message);
  } else {
    closeModal('transfer-modal');
    document.getElementById('transfer-amount').value = '';

    await supabase.from('messages').insert({
      chat_id: activeChat.id,
      sender_id: currentUser.id,
      text: `[WELLTON_TRANSFER]: ${amount.toFixed(2)}`,
      is_read: false
    });
  }
}

/* =========================================================
   INVITES & HELPERS
   ========================================================= */
function openInvitesModal() {
  loadInvites();
  openModal('invites-modal');
}

async function loadInvites() {
  const container = document.getElementById('invites-list');
  const { data: invites } = await supabase
    .from('invites')
    .select('*, chats(name)')
    .eq('invitee_id', currentUser.id)
    .eq('status', 'pending');

  if (!invites || invites.length === 0) {
    container.innerHTML = '<p class="empty-requests">Нет входящих приглашений.</p>';
    document.getElementById('invites-badge').style.display = 'none';
    return;
  }

  document.getElementById('invites-badge').style.display = 'block';
  container.innerHTML = '';

  invites.forEach(inv => {
    const row = document.createElement('div');
    row.className = 'user-pick-row';
    row.innerHTML = `
      <div style="flex: 1;">
        <strong style="font-size: 13px;">${inv.chats?.name || 'Диалог'}</strong>
        <p style="font-size: 11px; color: var(--text-muted);">Приглашение в чат</p>
      </div>
      <button class="btn-primary" style="padding: 6px 12px; font-size: 12px;" id="accept-${inv.id}">Принять</button>
    `;

    row.querySelector(`#accept-${inv.id}`).onclick = async () => {
      await supabase.from('chat_member').insert({
        chat_id: inv.chat_id,
        user_id: currentUser.id,
        role: 'member'
      });
      await supabase.from('invites').update({ status: 'accepted' }).eq('id', inv.id);
      loadInvites();
      loadChats();
    };

    container.appendChild(row);
  });
}

function subscribeToInvites() {
  supabase
    .channel('public:invites')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'invites', filter: `invitee_id=eq.${currentUser.id}` }, () => {
      document.getElementById('invites-badge').style.display = 'block';
    })
    .subscribe();
}

function filterChatsByFolder(folder) {
  if (folder === 'all') {
    renderChatsList(chats);
  } else if (folder === 'direct') {
    renderChatsList(chats.filter(c => c.type === 'direct'));
  } else if (folder === 'groups') {
    renderChatsList(chats.filter(c => c.type === 'group'));
  } else if (folder === 'channels') {
    renderChatsList(chats.filter(c => c.type === 'channel'));
  }
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'flex';
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
