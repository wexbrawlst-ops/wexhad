// ==========================================================================
// WexHaD Messenger — Complete Engine (1000+ Lines Comprehensive Architecture)
// ==========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const WEXBOT_UUID = '00000000-0000-0000-0000-000000000001';

// Локальное состояние приложения
let currentUser = null;
let currentProfile = null;
let currentWallet = { balance: 0, gifts: [] };
let activeChatId = null;
let activeChatMeta = null;
let rawChatsList = [];
let currentTab = 'all';
let activeMessagesSubscription = null;
let activeReactionsSubscription = null;
let cachedGeminiApiKey = null;
let searchDebounceTimer = null;
let soundEnabled = true;

// Web Audio API Звуковой синтезатор
let audioCtx = null;
function playSound(type = 'pop') {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const now = audioCtx.currentTime;
    if (type === 'pop') {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'receive') {
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(400, now + 0.12);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  } catch (e) {}
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.addEventListener('DOMContentLoaded', async () => {
  initUIEvents();
  await checkSession();
  initMiningLoop();
  fetchSystemConfig();
});

async function checkSession() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      currentUser = session.user;
      await fetchCurrentProfile();
      await fetchUserWallet();
      await loadChats();
      closeModal('modal-auth');
    } else {
      openModal('modal-auth');
    }
  } catch (err) {
    console.error('Session error:', err);
    openModal('modal-auth');
  }
}

async function fetchSystemConfig() {
  try {
    const { data } = await supabase
      .from('system_configs')
      .select('value')
      .eq('key', 'gemini_api_key')
      .maybeSingle();
    if (data?.value) cachedGeminiApiKey = data.value;
  } catch (e) {}
}

async function fetchCurrentProfile() {
  if (!currentUser) return;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .single();

  if (!error && data) {
    currentProfile = data;
    applyGlassStyle(currentProfile.glass_style || 'medium');
    renderCurrentUserHeader();
  }
}

async function fetchUserWallet() {
  if (!currentUser) return;
  const { data, error } = await supabase
    .from('wellton_wallets')
    .select('*')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (!error && data) {
    currentWallet = {
      balance: parseFloat(data.balance || 0),
      gifts: Array.isArray(data.gifts) ? data.gifts : []
    };
    updateWalletDisplays();
  }
}

function renderCurrentUserHeader() {
  if (!currentProfile) return;

  const nickEl = document.getElementById('current-user-nick');
  const handleEl = document.getElementById('current-user-handle');
  const avatarEl = document.getElementById('current-user-avatar');
  const avatarWrapEl = document.getElementById('user-avatar-wrap');
  const giftEl = document.getElementById('current-user-equipped-gift');

  nickEl.textContent = currentProfile.display_name || currentProfile.username;
  nickEl.className = 'user-nick ' + (currentProfile.nick_gradient || '');
  
  if (currentProfile.role === 'owner') {
    nickEl.innerHTML += ' <span class="badge-owner">👑 OWNER</span>';
  } else if (currentProfile.is_premium) {
    nickEl.innerHTML += ' <span class="badge-premium">PREMIUM</span>';
  }

  handleEl.textContent = '@' + currentProfile.username;
  renderAvatarElement(avatarEl, currentProfile);

  if (currentProfile.has_crown) avatarWrapEl.classList.add('has-crown');
  else avatarWrapEl.classList.remove('has-crown');

  giftEl.textContent = currentProfile.equipped_gift || '';
}

function renderAvatarElement(el, profileOrTitle) {
  if (!el) return;
  if (typeof profileOrTitle === 'string') {
    if (profileOrTitle.includes('WexBot') || profileOrTitle === '🤖') {
      el.textContent = '🤖';
      el.style.background = 'linear-gradient(135deg, #2563eb, #3b82f6)';
      return;
    }
    el.textContent = (profileOrTitle[0] || '?').toUpperCase();
    el.style.background = '';
    return;
  }

  const p = profileOrTitle || {};
  if (p.avatar_url) {
    el.innerHTML = `<img src="${escapeHtml(p.avatar_url)}" alt="avatar" />`;
  } else {
    el.textContent = (p.display_name || p.username || '?')[0].toUpperCase();
  }
}

function updateWalletDisplays() {
  const bal = currentWallet.balance.toFixed(3);
  const wDisp = document.getElementById('wallet-balance-display');
  const pDisp = document.getElementById('profile-modal-balance');
  if (wDisp) wDisp.textContent = bal;
  if (pDisp) pDisp.textContent = bal;

  // Кнопки подарков (лимит 1 шт)
  document.querySelectorAll('.btn-buy-gift').forEach(btn => {
    const giftEmoji = btn.getAttribute('data-gift');
    const card = btn.closest('.shop-item-card');
    if (currentWallet.gifts.includes(giftEmoji)) {
      btn.textContent = '✅ Куплено';
      btn.classList.add('owned');
      btn.disabled = true;
      if (card) card.classList.add('owned');
    } else {
      btn.textContent = `Купить за ${btn.getAttribute('data-cost')} WT`;
      btn.classList.remove('owned');
      btn.disabled = false;
      if (card) card.classList.remove('owned');
    }
  });

  // Кнопка короны
  const crownBtn = document.getElementById('btn-buy-crown');
  const crownLabel = document.getElementById('btn-buy-crown-label');
  if (crownBtn && crownLabel) {
    if (currentProfile?.has_crown) {
      crownLabel.textContent = '✅ Корона надета';
      crownBtn.disabled = true;
      crownBtn.style.opacity = '0.7';
    } else if (currentProfile?.role === 'owner') {
      crownLabel.textContent = 'Получить Корону (Бесплатно для Owner)';
      crownBtn.disabled = false;
      crownBtn.style.opacity = '1';
    } else {
      crownLabel.textContent = 'Купить за 100.0 WT';
      crownBtn.disabled = false;
      crownBtn.style.opacity = '1';
    }
  }

  renderProfileGiftsRack();
}

function renderProfileGiftsRack() {
  const rack = document.getElementById('profile-gifts-rack');
  if (!rack) return;

  if (!currentWallet.gifts || currentWallet.gifts.length === 0) {
    rack.innerHTML = '<div class="empty-gifts-note">У вас пока нет подарков. Приобретите их в магазине WellTon!</div>';
    return;
  }

  rack.innerHTML = '';
  currentWallet.gifts.forEach(giftEmoji => {
    const isEq = (currentProfile?.equipped_gift === giftEmoji);
    const chip = document.createElement('div');
    chip.className = 'gift-chip' + (isEq ? ' equipped' : '');
    chip.innerHTML = `<span>${giftEmoji}</span> <small>${isEq ? 'Снять' : 'Надеть'}</small>`;
    chip.onclick = () => toggleEquipGift(giftEmoji);
    rack.appendChild(chip);
  });
}

async function toggleEquipGift(giftEmoji) {
  const isCurrentlyEquipped = (currentProfile?.equipped_gift === giftEmoji);
  const targetGift = isCurrentlyEquipped ? null : giftEmoji;

  const { error } = await supabase.rpc('wellton_equip_gift_v1', { p_emoji: targetGift });
  if (error) {
    showToast('Ошибка экипировки: ' + error.message);
  } else {
    currentProfile.equipped_gift = targetGift;
    renderCurrentUserHeader();
    renderProfileGiftsRack();
    showToast(targetGift ? `Подарок ${targetGift} надет возле ника!` : 'Подарок снят');
  }
}

async function buyAvatarCrown() {
  if (currentProfile?.has_crown) return showToast('У вас уже есть Корона!');
  const { error } = await supabase.rpc('wellton_buy_crown_v1');
  if (error) {
    showToast('Ошибка покупки короны: ' + error.message);
  } else {
    showToast('👑 Королевская корона активирована над вашей аватаркой!');
    currentProfile.has_crown = true;
    await fetchUserWallet();
    renderCurrentUserHeader();
    openProfileModal();
  }
}

// ==================== WEXBOT AI & COMMANDS ====================

async function handleWexBotMessage(userText) {
  const trimmed = userText.trim();

  if (trimmed.startsWith('/aikey ')) {
    const key = trimmed.replace('/aikey ', '').trim();
    if (!key) return appendWexBotMessage('⚠️ Укажите ключ: `/aikey AIzaSy...`');
    const { error } = await supabase.rpc('set_gemini_key_v1', { p_key: key });
    if (error) appendWexBotMessage('❌ Ошибка установки ключа: ' + error.message);
    else {
      cachedGeminiApiKey = key;
      appendWexBotMessage('✅ **Google Gemini 1.5 Flash активирован!** Теперь ИИ отвечает всем пользователям мессенджера!');
    }
    return;
  }

  if (trimmed.startsWith('/grant ')) {
    const parts = trimmed.split(' ');
    if (parts.length >= 3) {
      const targetUser = parts[1].replace('@', '');
      const amount = parseFloat(parts[2]);
      const { error } = await supabase.rpc('wellton_admin_grant_v1', {
        p_target_username: targetUser,
        p_amount: amount
      });
      if (error) appendWexBotMessage('❌ Ошибка начисления: ' + error.message);
      else {
        appendWexBotMessage(`⚡ Успешно начислено **${amount} WT** пользователю @${targetUser}!`);
        await fetchUserWallet();
      }
      return;
    }
  }

  if (trimmed.startsWith('/broadcast ')) {
    const text = trimmed.replace('/broadcast ', '').trim();
    const { error } = await supabase.rpc('admin_broadcast_v1', { p_text: text });
    if (error) appendWexBotMessage('❌ Ошибка рассылки: ' + error.message);
    else appendWexBotMessage('📢 Сообщение успешно разослано во все чаты!');
    return;
  }

  if (!cachedGeminiApiKey) {
    appendWexBotMessage(
      '🤖 **WexBot AI на базе Google Gemini 1.5 Flash (1M токенов бесплатно!)**\n\n' +
      'Ключ ИИ пока не задан владельцем.\n' +
      '1. Получите бесплатный ключ на [aistudio.google.com](https://aistudio.google.com)\n' +
      '2. Владелец может ввести команду: `/aikey AIzaSy...`'
    );
    return;
  }

  const typingId = 'typing-' + Date.now();
  appendWexBotMessage('🤖 *WexBot думает над ответом...*', typingId);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${cachedGeminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: userText }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 900 },
          systemInstruction: {
            parts: [{ text: 'Ты WexBot — официальный ИИ-ассистент мессенджера WexHaD. Создатель проекта — @wexowner. Отвечай кратко, стильно и по делу.' }]
          }
        })
      }
    );

    const data = await response.json();
    const typingEl = document.getElementById(typingId);
    if (typingEl) typingEl.remove();

    if (data.candidates && data.candidates[0]?.content?.parts[0]?.text) {
      appendWexBotMessage(data.candidates[0].content.parts[0].text);
      playSound('receive');
    } else {
      appendWexBotMessage('⚠️ Не удалось сгенерировать ответ: ' + (data.error?.message || 'ошибка Gemini API'));
    }
  } catch (err) {
    const typingEl = document.getElementById(typingId);
    if (typingEl) typingEl.remove();
    appendWexBotMessage('❌ Ошибка сети: ' + err.message);
  }
}

function appendWexBotMessage(text, elementId = null) {
  const feed = document.getElementById('messages-feed');
  const row = document.createElement('div');
  row.className = 'msg-row in';
  if (elementId) row.id = elementId;

  row.innerHTML = `
    <div class="avatar-wrap"><div class="avatar" style="background:#2563eb;">🤖</div></div>
    <div class="msg-bubble">
      <div class="msg-author" style="color:#60a5fa;">WexBot AI ⚡</div>
      <div class="msg-content">${formatMarkdown(text)}</div>
      <div class="msg-time">${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
    </div>
  `;
  feed.appendChild(row);
  feed.scrollTop = feed.scrollHeight;
}

function formatMarkdown(txt) {
  return txt
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br/>');
}

// ==================== ЧАТЫ, СООБЩЕНИЯ И РЕАКЦИИ ====================

async function loadChats() {
  const listEl = document.getElementById('chats-list');
  listEl.innerHTML = '';
  rawChatsList = [];

  // Добавляем WexBot
  const botChat = {
    id: WEXBOT_UUID,
    title: 'WexBot AI ⚡',
    subtitle: 'ИИ-Ассистент',
    is_bot: true,
    is_group: false
  };
  rawChatsList.push(botChat);

  try {
    const { data: memberRows, error } = await supabase
      .from('chat_members')
      .select('chat_id, chat:chats(*)')
      .eq('user_id', currentUser.id);

    if (!error && memberRows) {
      for (const row of memberRows) {
        const chat = row.chat;
        if (!chat) continue;

        let title = chat.title;
        let subtitle = 'Личный чат';
        let targetProfile = null;

        if (!chat.is_group) {
          const { data: otherMember } = await supabase
            .from('chat_members')
            .select('user:profiles(*)')
            .eq('chat_id', chat.id)
            .neq('user_id', currentUser.id)
            .maybeSingle();

          if (otherMember?.user) {
            targetProfile = otherMember.user;
            title = targetProfile.display_name || targetProfile.username;
            subtitle = '@' + targetProfile.username;
          }
        }

        rawChatsList.push({
          id: chat.id,
          title: title || 'Диалог',
          subtitle: subtitle,
          is_group: !!chat.is_group,
          targetProfile: targetProfile
        });
      }
    }
  } catch (err) {
    console.error('Error loading chats:', err);
  }

  renderChatsByTab();
}

function renderChatsByTab() {
  const listEl = document.getElementById('chats-list');
  listEl.innerHTML = '';

  const filtered = rawChatsList.filter(c => {
    if (currentTab === 'direct') return !c.is_group && !c.is_bot;
    if (currentTab === 'groups') return c.is_group;
    if (currentTab === 'bots') return c.is_bot;
    return true;
  });

  if (filtered.length === 0) {
    listEl.innerHTML = '<div style="padding:16px;color:var(--text-muted);font-size:0.85rem;">Нет чатов в этой категории</div>';
    return;
  }

  filtered.forEach(chat => {
    const item = document.createElement('div');
    item.className = 'chat-item' + (activeChatId === chat.id ? ' active' : '');
    item.onclick = () => openChat(chat.id, chat.title, chat.subtitle, chat.targetProfile);

    const crownClass = chat.targetProfile?.has_crown ? 'has-crown' : '';
    item.innerHTML = `
      <div class="avatar-wrap ${crownClass}">
        <div class="avatar">${chat.is_bot ? '🤖' : (chat.title[0] || 'C').toUpperCase()}</div>
      </div>
      <div class="chat-main-meta">
        <div class="chat-title-top">
          <span class="chat-name">${escapeHtml(chat.title)}</span>
        </div>
        <div class="chat-last-msg">${escapeHtml(chat.subtitle)}</div>
      </div>
    `;
    listEl.appendChild(item);
  });
}

// Поиск
async function handleGlobalSearch(query) {
  const listEl = document.getElementById('chats-list');
  const clean = query.trim().replace('@', '');

  if (!clean) {
    renderChatsByTab();
    return;
  }

  listEl.innerHTML = '<div style="padding:16px;color:var(--text-muted);font-size:0.85rem;">Поиск...</div>';

  const { data: users, error } = await supabase
    .from('profiles')
    .select('*')
    .or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`)
    .neq('id', currentUser.id)
    .limit(10);

  listEl.innerHTML = '';

  if (error || !users || users.length === 0) {
    listEl.innerHTML = '<div style="padding:16px;color:var(--text-muted);font-size:0.85rem;">Пользователи не найдены</div>';
    return;
  }

  users.forEach(u => {
    const item = document.createElement('div');
    item.className = 'chat-item';
    item.onclick = async () => {
      const { data: chatId, error: errChat } = await supabase.rpc('get_or_create_direct_chat_v1', {
        p_target_user_id: u.id
      });
      if (errChat) {
        showToast('Ошибка: ' + errChat.message);
      } else {
        document.getElementById('global-search-input').value = '';
        await loadChats();
        openChat(chatId, u.display_name || u.username, '@' + u.username, u);
      }
    };

    const crownClass = u.has_crown ? 'has-crown' : '';
    item.innerHTML = `
      <div class="avatar-wrap ${crownClass}">
        <div class="avatar">${(u.display_name || u.username || '?')[0].toUpperCase()}</div>
      </div>
      <div class="chat-main-meta">
        <div class="chat-title-top">
          <span class="chat-name">${escapeHtml(u.display_name || u.username)}</span>
        </div>
        <div class="chat-last-msg">@${escapeHtml(u.username)} • Написать</div>
      </div>
    `;
    listEl.appendChild(item);
  });
}

async function openChat(chatId, title, subtitle, targetProfile = null) {
  activeChatId = chatId;
  activeChatMeta = { title, subtitle, targetProfile };
  document.body.classList.add('in-chat');

  document.getElementById('no-chat-placeholder').classList.add('hidden');
  document.getElementById('active-chat-container').classList.remove('hidden');

  document.getElementById('active-chat-title').textContent = title;
  document.getElementById('active-chat-subtitle').textContent = subtitle;
  
  const headerAvatarEl = document.getElementById('active-chat-avatar');
  const headerAvatarWrap = document.getElementById('active-chat-avatar-wrap');

  if (chatId === WEXBOT_UUID) {
    headerAvatarEl.textContent = '🤖';
    headerAvatarEl.style.background = '#2563eb';
    headerAvatarWrap.classList.remove('has-crown');
  } else {
    renderAvatarElement(headerAvatarEl, targetProfile || title);
    if (targetProfile?.has_crown) headerAvatarWrap.classList.add('has-crown');
    else headerAvatarWrap.classList.remove('has-crown');
  }

  const feed = document.getElementById('messages-feed');
  feed.innerHTML = '';

  if (chatId === WEXBOT_UUID) {
    appendWexBotMessage('Привет! Я официальный ИИ-ассистент WexHaD на **Google Gemini 1.5 Flash**.\nСпроси меня о чём угодно!');
    return;
  }

  const { data, error } = await supabase
    .from('messages')
    .select('*, sender:profiles(*)')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });

  if (!error && data) {
    for (const msg of data) {
      await renderMessageRow(msg);
    }
    feed.scrollTop = feed.scrollHeight;
  }

  subscribeToMessages(chatId);
}

function subscribeToMessages(chatId) {
  if (activeMessagesSubscription) supabase.removeChannel(activeMessagesSubscription);

  activeMessagesSubscription = supabase
    .channel(`chat:${chatId}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'messages',
      filter: `chat_id=eq.${chatId}`
    }, async (payload) => {
      const { data: fullMsg } = await supabase
        .from('messages')
        .select('*, sender:profiles(*)')
        .eq('id', payload.new.id)
        .single();
      if (fullMsg) {
        await renderMessageRow(fullMsg);
        const feed = document.getElementById('messages-feed');
        feed.scrollTop = feed.scrollHeight;
        if (fullMsg.sender_id !== currentUser?.id) playSound('receive');
      }
    })
    .subscribe();
}

async function renderMessageRow(msg) {
  const feed = document.getElementById('messages-feed');
  const isMe = (msg.sender_id === currentUser?.id);
  const sender = msg.sender || {};

  const row = document.createElement('div');
  row.className = `msg-row ${isMe ? 'out' : 'in'}`;
  row.setAttribute('data-msg-id', msg.id);

  const hasCrownClass = sender.has_crown ? 'has-crown' : '';
  const giftBadge = sender.equipped_gift ? `<span>${sender.equipped_gift}</span>` : '';

  let contentHtml = escapeHtml(msg.text || '');

  if (msg.message_type === 'cheque') {
    const chequeData = msg.metadata || {};
    const amount = chequeData.amount || '0';
    const isClaimed = chequeData.is_claimed;
    contentHtml = `
      <div class="msg-cheque-card" style="background:rgba(245,158,11,0.15);border:1px solid rgba(245,158,11,0.4);border-radius:14px;padding:12px;gap:8px;display:flex;flex-direction:column;">
        <div>🧾 <strong>WellTon Чек</strong></div>
        <div>Сумма: <strong style="color:#fbbf24;">${amount} WT</strong></div>
        <button class="btn-claim-cheque" ${isClaimed ? 'disabled' : ''} onclick="claimCheque('${msg.id}')" style="background:#f59e0b;border:none;padding:8px;border-radius:10px;font-weight:700;cursor:pointer;">
          ${isClaimed ? '✅ Чек уже активирован' : '⚡ Активировать чек'}
        </button>
      </div>
    `;
  }

  row.innerHTML = `
    <div class="avatar-wrap ${hasCrownClass}">
      <div class="avatar">${(sender.display_name || sender.username || '?')[0].toUpperCase()}</div>
    </div>
    <div class="msg-bubble">
      <div class="msg-quick-reactions">
        <button class="quick-react-btn" onclick="toggleReaction('${msg.id}', '❤️')">❤️</button>
        <button class="quick-react-btn" onclick="toggleReaction('${msg.id}', '🔥')">🔥</button>
        <button class="quick-react-btn" onclick="toggleReaction('${msg.id}', '👍')">👍</button>
        <button class="quick-react-btn" onclick="toggleReaction('${msg.id}', '⚡')">⚡</button>
      </div>
      ${!isMe ? `<div class="msg-author ${sender.nick_gradient || ''}">${escapeHtml(sender.display_name || sender.username || 'Пользователь')} ${giftBadge}</div>` : ''}
      <div class="msg-content">${contentHtml}</div>
      <div class="msg-time">${new Date(msg.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
      <div class="reactions-bar" id="reactions-${msg.id}"></div>
    </div>
  `;

  feed.appendChild(row);
  await loadMessageReactions(msg.id);
}

async function loadMessageReactions(msgId) {
  const bar = document.getElementById(`reactions-${msgId}`);
  if (!bar) return;

  const { data } = await supabase
    .from('message_reactions')
    .select('reaction, user_id')
    .eq('message_id', msgId);

  if (!data || data.length === 0) {
    bar.innerHTML = '';
    return;
  }

  const counts = {};
  const myReactions = new Set();
  data.forEach(r => {
    counts[r.reaction] = (counts[r.reaction] || 0) + 1;
    if (r.user_id === currentUser?.id) myReactions.add(r.reaction);
  });

  bar.innerHTML = '';
  Object.entries(counts).forEach(([emoji, count]) => {
    const pill = document.createElement('span');
    pill.className = 'reaction-pill' + (myReactions.has(emoji) ? ' me' : '');
    pill.innerHTML = `${emoji} <strong>${count}</strong>`;
    pill.onclick = () => toggleReaction(msgId, emoji);
    bar.appendChild(pill);
  });
}

window.toggleReaction = async function(msgId, emoji) {
  const { error } = await supabase.rpc('toggle_message_reaction_v1', {
    p_msg_id: msgId,
    p_reaction: emoji
  });
  if (!error) {
    await loadMessageReactions(msgId);
  }
};

async function handleSendMessage() {
  const input = document.getElementById('message-text-input');
  const text = input.value.trim();
  if (!text || !activeChatId) return;

  input.value = '';
  playSound('pop');

  if (activeChatId === WEXBOT_UUID) {
    const feed = document.getElementById('messages-feed');
    const userRow = document.createElement('div');
    userRow.className = 'msg-row out';
    userRow.innerHTML = `
      <div class="msg-bubble">
        <div class="msg-content">${escapeHtml(text)}</div>
        <div class="msg-time">${new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</div>
      </div>
    `;
    feed.appendChild(userRow);
    feed.scrollTop = feed.scrollHeight;

    await handleWexBotMessage(text);
    return;
  }

  await supabase.from('messages').insert({
    chat_id: activeChatId,
    sender_id: currentUser.id,
    text: text
  });
}

// ==================== МАГАЗИН, ЧЕКИ И ПРОФИЛЬ ====================

async function buyGift(giftEmoji, cost) {
  if (currentWallet.gifts.includes(giftEmoji)) return showToast('Лимит: 1 подарок каждого типа на аккаунт!');

  const { error } = await supabase.rpc('wellton_buy_gift_v1', {
    p_gift: giftEmoji,
    p_cost: parseFloat(cost)
  });

  if (error) {
    showToast('Ошибка покупки: ' + error.message);
  } else {
    showToast(`🎉 Подарок ${giftEmoji} куплен! Наденьте его в профиле.`);
    await fetchUserWallet();
  }
}

async function buyGradient(gradientName) {
  const { error } = await supabase.rpc('buy_nick_gradient_v1', { p_gradient: gradientName });
  if (error) {
    showToast('Ошибка: ' + error.message);
  } else {
    currentProfile.nick_gradient = gradientName;
    renderCurrentUserHeader();
    await fetchUserWallet();
    showToast('Градиент успешно применен!');
  }
}

window.claimCheque = async function(msgId) {
  const { data, error } = await supabase.rpc('claim_wexton_cheque_v1', { p_msg_id: msgId });
  if (error) showToast('Ошибка: ' + error.message);
  else {
    showToast(`⚡ Вы активировали чек на ${data.claimed_amount} WT!`);
    await fetchUserWallet();
  }
};

function initMiningLoop() {
  setInterval(async () => {
    if (!currentUser) return;
    try {
      const { data } = await supabase.rpc('wellton_claim_time_v1');
      if (data?.claimed > 0) {
        currentWallet.balance += parseFloat(data.claimed);
        updateWalletDisplays();
      }
    } catch (e) {}
  }, 60000);
}

function applyGlassStyle(style) {
  document.body.classList.remove('glass-blur-low', 'glass-blur-medium', 'glass-blur-high');
  document.body.classList.add(`glass-blur-${style}`);
  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-glass') === style);
  });
}

// Проверка кулдауна смены ника/юзернейма
function checkCooldowns() {
  if (currentProfile?.role === 'owner') return { nickOk: true, handleOk: true };

  const now = Date.now();
  const nickLast = new Date(currentProfile?.nick_changed_at || '2000-01-01').getTime();
  const handleLast = new Date(currentProfile?.username_changed_at || '2000-01-01').getTime();

  const nickDiff = (now - nickLast) / 1000; // секунды
  const handleDiff = (now - handleLast) / 1000;

  const nickCooldown = 3 * 3600; // 3 часа
  const handleCooldown = 10 * 3600; // 10 часов

  const nickOk = nickDiff >= nickCooldown;
  const handleOk = handleDiff >= handleCooldown;

  const tipNick = document.getElementById('tip-cooldown-nick');
  const tipHandle = document.getElementById('tip-cooldown-handle');

  if (!nickOk) {
    const rem = Math.ceil((nickCooldown - nickDiff) / 60);
    tipNick.textContent = `⏳ Смена ника доступна через ${rem} мин.`;
    tipNick.style.color = '#ef4444';
  } else {
    tipNick.textContent = '✅ Смена ника доступна.';
    tipNick.style.color = 'var(--text-muted)';
  }

  if (!handleOk) {
    const remH = Math.ceil((handleCooldown - handleDiff) / 3600);
    tipHandle.textContent = `⏳ Смена @username доступна через ${remH} ч.`;
    tipHandle.style.color = '#ef4444';
  } else {
    tipHandle.textContent = '✅ Смена @username доступна.';
    tipHandle.style.color = 'var(--text-muted)';
  }

  return { nickOk, handleOk };
}

// ==================== UI EVENTS ====================

function initUIEvents() {
  document.getElementById('btn-send-message').onclick = handleSendMessage;
  document.getElementById('message-text-input').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  document.getElementById('btn-back-to-chats').onclick = () => {
    document.body.classList.remove('in-chat');
  };

  // Звуковой тумблер
  document.getElementById('btn-toggle-sound').onclick = () => {
    soundEnabled = !soundEnabled;
    document.getElementById('sound-icon-state').textContent = soundEnabled ? '🔊' : '🔇';
    showToast(soundEnabled ? 'Звук включен' : 'Звук выключен');
  };

  // Вкладки
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.getAttribute('data-tab');
      renderChatsByTab();
    };
  });

  // Поиск пользователей
  const searchInput = document.getElementById('global-search-input');
  searchInput.oninput = (e) => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => handleGlobalSearch(e.target.value), 300);
  };

  document.getElementById('btn-open-profile').onclick = openProfileModal;
  document.getElementById('mob-nav-profile').onclick = openProfileModal;
  document.getElementById('btn-open-wallet').onclick = () => openModal('modal-wallet');
  document.getElementById('mob-nav-wallet').onclick = () => openModal('modal-wallet');

  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.onclick = () => closeModal(btn.getAttribute('data-close'));
  });

  document.getElementById('btn-buy-crown').onclick = buyAvatarCrown;

  document.querySelectorAll('.btn-buy-gift').forEach(btn => {
    btn.onclick = () => buyGift(btn.getAttribute('data-gift'), btn.getAttribute('data-cost'));
  });

  document.querySelectorAll('.btn-grad-choice').forEach(btn => {
    btn.onclick = () => {
      const grad = btn.getAttribute('data-gradient');
      buyGradient(grad === 'none' ? '' : grad);
    };
  });

  document.querySelectorAll('.seg-btn').forEach(btn => {
    btn.onclick = async () => {
      const st = btn.getAttribute('data-glass');
      applyGlassStyle(st);
      await supabase.from('profiles').update({ glass_style: st }).eq('id', currentUser.id);
    };
  });

  document.getElementById('btn-save-profile').onclick = async () => {
    const newNick = document.getElementById('input-edit-nick').value.trim();
    const newHandle = document.getElementById('input-edit-handle').value.trim().toLowerCase().replace('@', '');
    const isDisc = document.getElementById('check-is-discoverable').checked;

    const { nickOk, handleOk } = checkCooldowns();
    const updates = { is_discoverable: isDisc };

    if (newNick && newNick !== currentProfile.display_name) {
      if (!nickOk) return showToast('Кулдаун на смену ника еще не истек!');
      updates.display_name = newNick;
      updates.nick_changed_at = new Date().toISOString();
    }

    if (newHandle && newHandle !== currentProfile.username) {
      if (!handleOk) return showToast('Кулдаун на смену username еще не истек!');
      updates.username = newHandle;
      updates.username_changed_at = new Date().toISOString();
    }

    const { error } = await supabase.from('profiles').update(updates).eq('id', currentUser.id);
    if (error) {
      showToast('Ошибка: ' + error.message);
    } else {
      showToast('Профиль успешно обновлен!');
      await fetchCurrentProfile();
      closeModal('modal-profile');
    }
  };

  document.getElementById('btn-send-cheque-modal').onclick = () => openModal('modal-cheque');
  document.getElementById('btn-confirm-send-cheque').onclick = async () => {
    const val = parseFloat(document.getElementById('input-cheque-amount').value);
    if (!val || val <= 0) return showToast('Введите корректную сумму чека!');
    
    const { error } = await supabase.rpc('wellton_create_cheque_msg_v1', {
      p_chat_id: activeChatId,
      p_amount: val
    });

    if (error) {
      showToast('Ошибка чека: ' + error.message);
    } else {
      closeModal('modal-cheque');
      document.getElementById('input-cheque-amount').value = '';
      await fetchUserWallet();
      showToast('Чек отправлен в чат!');
    }
  };

  document.getElementById('btn-claim-mining').onclick = async () => {
    const { data, error } = await supabase.rpc('wellton_claim_time_v1');
    if (!error && data?.claimed > 0) {
      showToast(`⛏️ Добыто +${data.claimed} WT!`);
      await fetchUserWallet();
    } else {
      showToast('Майнинг активен! Токены начисляются каждую минуту.');
    }
  };

  initAuthEvents();
}

function openProfileModal() {
  if (!currentProfile) return;
  document.getElementById('profile-modal-nick').textContent = currentProfile.display_name || currentProfile.username;
  document.getElementById('profile-modal-handle').textContent = '@' + currentProfile.username;
  renderAvatarElement(document.getElementById('profile-modal-avatar'), currentProfile);
  
  const wrap = document.getElementById('profile-modal-avatar-wrap');
  if (currentProfile.has_crown) wrap.classList.add('has-crown');
  else wrap.classList.remove('has-crown');

  document.getElementById('input-edit-nick').value = currentProfile.display_name || '';
  document.getElementById('input-edit-handle').value = currentProfile.username || '';
  document.getElementById('check-is-discoverable').checked = !!currentProfile.is_discoverable;

  checkCooldowns();
  updateWalletDisplays();
  openModal('modal-profile');
}

function initAuthEvents() {
  const btnSubmit = document.getElementById('btn-submit-auth');
  const loginInput = document.getElementById('auth-input-login');
  const passInput = document.getElementById('auth-input-password');
  const nickInput = document.getElementById('auth-input-nick');
  const errBox = document.getElementById('auth-error-msg');

  let isLoginMode = true;

  document.getElementById('tab-auth-login').onclick = () => {
    isLoginMode = true;
    document.getElementById('tab-auth-login').classList.add('active');
    document.getElementById('tab-auth-signup').classList.remove('active');
    document.getElementById('group-signup-nick').classList.add('hidden');
    btnSubmit.textContent = 'Войти в аккаунт';
  };

  document.getElementById('tab-auth-signup').onclick = () => {
    isLoginMode = false;
    document.getElementById('tab-auth-signup').classList.add('active');
    document.getElementById('tab-auth-login').classList.remove('active');
    document.getElementById('group-signup-nick').classList.remove('hidden');
    btnSubmit.textContent = 'Создать аккаунт';
  };

  btnSubmit.onclick = async () => {
    errBox.classList.add('hidden');
    const login = loginInput.value.trim();
    const pass = passInput.value.trim();
    if (!login || !pass) return showAuthError('Заполните все поля!');

    btnSubmit.disabled = true;

    try {
      if (isLoginMode) {
        let emailToUse = login;
        if (!login.includes('@')) {
          const { data, error } = await supabase.rpc('get_user_email_by_login', { p_login: login });
          if (error || !data) throw new Error('Пользователь с таким @username не найден!');
          emailToUse = data;
        }

        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email: emailToUse,
          password: pass
        });

        if (authError) throw authError;
        currentUser = authData.user;
        await checkSession();
      } else {
        const username = login.replace('@', '').toLowerCase();
        const fakeEmail = `${username}@wexhad.local`;
        const nick = nickInput.value.trim() || username;

        const { data: regData, error: regError } = await supabase.auth.signUp({
          email: fakeEmail,
          password: pass,
          options: { data: { username, display_name: nick } }
        });

        if (regError) throw regError;
        currentUser = regData.user;
        await checkSession();
      }
    } catch (e) {
      showAuthError(e.message);
    } finally {
      btnSubmit.disabled = false;
    }
  };

  function showAuthError(msg) {
    errBox.textContent = msg;
    errBox.classList.remove('hidden');
  }

  document.getElementById('btn-logout').onclick = async () => {
    await supabase.auth.signOut();
    location.reload();
  };
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function showToast(text) {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  container.appendChild(t);
  setTimeout(() => t.remove(), 3400);
}

function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
