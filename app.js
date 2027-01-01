// ============================================================================
// WexHaD Messenger — Полный клиентский модуль (Production Ready v2.9.0)
// Устранена бесконечная загрузка + Адаптивные селекторы DOM + Прелоадер
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// 1. КОНФИГУРАЦИЯ SUPABASE
const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';
const WEXBOT_ID = '00000000-0000-0000-0000-000000000001';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

// 2. ГЛОБАЛЬНОЕ СОСТОЯНИЕ
const state = {
    user: null,
    profile: null,
    wallet: null,
    chats: [],
    activeChatId: null,
    activeChat: null,
    messages: [],
    reactions: {},
    audioContext: null,
    settings: {
        sound: true,
        blur: 'mid'
    },
    miningTimer: null
};

// 3. АВАРИЙНОЕ СНЯТИЕ ПРЕЛОАДЕРА (УСТРАНЯЕТ БЕСКОНЕЧНУЮ ЗАГРУЗКУ)
function dismissPreloader() {
    const loaders = document.querySelectorAll('#app-preloader, #preloader, #app-loader, .preloader, .app-loader, .loading-screen, #loading-screen');
    loaders.forEach(el => {
        el.style.transition = 'opacity 0.35s ease, visibility 0.35s ease';
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        setTimeout(() => el.remove(), 400);
    });
    document.body.classList.remove('loading', 'is-loading');
}

// Защитный аварийный таймер: прелоадер пропадет максимум через 1.8 секунды
setTimeout(dismissPreloader, 1800);

// 4. СИНТЕЗ ЗВУКОВ ЧЕРЕЗ WEB AUDIO API
function playSfx(type) {
    if (!state.settings.sound) return;
    try {
        if (!state.audioContext) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            state.audioContext = new AudioCtx();
        }
        if (state.audioContext.state === 'suspended') {
            state.audioContext.resume();
        }

        const ctx = state.audioContext;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'send') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
            osc.start(now);
            osc.stop(now + 0.12);
        } else if (type === 'receive') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(620, now);
            osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
            gain.gain.setValueAtTime(0.18, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
            osc.start(now);
            osc.stop(now + 0.16);
        } else if (type === 'coin') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(980, now);
            osc.frequency.setValueAtTime(1320, now + 0.08);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
            osc.start(now);
            osc.stop(now + 0.25);
        } else if (type === 'click') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(320, now);
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);
            osc.start(now);
            osc.stop(now + 0.04);
        }
    } catch (e) {
        console.warn('Audio playback error:', e);
    }
}

// 5. ВСПЛЫВАЮЩИЕ УВЕДОМЛЕНИЯ (TOAST)
function showToast(message, isError = false) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.style.cssText = `
        padding: 12px 20px;
        border-radius: 12px;
        background: ${isError ? 'rgba(239, 68, 68, 0.95)' : 'rgba(34, 197, 94, 0.95)'};
        color: #fff;
        font-weight: 700;
        font-size: 0.9rem;
        box-shadow: 0 8px 24px rgba(0,0,0,0.3);
        backdrop-filter: blur(8px);
        transform: translateY(20px);
        opacity: 0;
        transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: auto;
    `;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.transform = 'translateY(0)';
        toast.style.opacity = '1';
    });

    setTimeout(() => {
        toast.style.transform = 'translateY(10px)';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 250);
    }, 3200);
}

// 6. ОТКАЗОУСТОЙЧИВЫЙ ИИ-КАСКАД GEMINI
async function callGeminiCascade(prompt, apiKey) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) {
        throw new Error('API ключ Gemini не установлен. Владелец может задать его командой /aikey <ключ>');
    }

    const endpoints = [
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${cleanKey}`
    ];

    let lastError = '';

    for (const url of endpoints) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{
                        parts: [{
                            text: `Ты — официальный ИИ-ассистент мессенджера WexHaD по имени WexBot. Отвечай кратко, четко, доброжелательно.\n\nЗапрос пользователя: ${prompt}`
                        }]
                    }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1000
                    }
                })
            });

            const data = await res.json();
            if (res.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
                return data.candidates[0].content.parts[0].text.trim();
            }
            if (data.error?.message) lastError = data.error.message;
        } catch (e) {
            lastError = e.message;
        }
    }

    throw new Error(lastError || 'Все модели Gemini недоступны. Проверьте API-ключ.');
}

// 7. ИНИЦИАЛИЗАЦИЯ ПРИЛОЖЕНИЯ
async function initApp() {
    try {
        setupDomListeners();

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
            state.user = session.user;
            await onUserAuthenticated();
        } else {
            showAuthModal(true);
        }

        supabase.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_IN' && session?.user) {
                state.user = session.user;
                showAuthModal(false);
                await onUserAuthenticated();
            } else if (event === 'SIGNED_OUT') {
                state.user = null;
                state.profile = null;
                state.wallet = null;
                if (state.miningTimer) clearInterval(state.miningTimer);
                showAuthModal(true);
            }
        });
    } catch (err) {
        console.error('Initialization error:', err);
    } finally {
        dismissPreloader();
    }
}

async function onUserAuthenticated() {
    try {
        await fetchProfileAndWallet();
        await loadChats();
        setupGlobalRealtime();
        startMiningTimer();
    } catch (e) {
        console.error('onUserAuthenticated error:', e);
    } finally {
        dismissPreloader();
    }
}

// 8. ЗАГРУЗКА ПРОФИЛЯ И КОШЕЛЬКА
async function fetchProfileAndWallet() {
    if (!state.user) return;

    // 1. Профиль
    let { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', state.user.id)
        .maybeSingle();

    if (!profile) {
        const defaultNick = state.user.email ? state.user.email.split('@')[0] : 'User';
        const defaultUname = 'user_' + state.user.id.substring(0, 6);
        const { data: newProf } = await supabase
            .from('profiles')
            .insert({
                id: state.user.id,
                username: defaultUname,
                nickname: defaultNick,
                avatar_url: `https://api.dicebear.com/7.x/identicon/svg?seed=${state.user.id}`,
                role: 'member'
            })
            .select()
            .single();
        profile = newProf;
    }

    // Автоматическая проверка роли Создателя
    if (['wex', 'wexowner'].includes((profile?.username || '').toLowerCase())) {
        profile.role = 'owner';
        profile.has_crown = true;
    }

    state.profile = profile;

    // 2. Кошелек
    let { data: wallet } = await supabase
        .from('wellton_wallets')
        .select('*')
        .eq('user_id', state.user.id)
        .maybeSingle();

    if (!wallet) {
        const { data: newWal } = await supabase
            .from('wellton_wallets')
            .insert({ user_id: state.user.id, balance: 100, gifts: [] })
            .select()
            .single();
        wallet = newWal;
    }

    state.wallet = wallet;
    updateSidebarUserBadge();
}

// 9. РЕНДЕРИНГ ЭЛЕМЕНТОВ (АВАТАР, НИКНЕЙМ, БЕЙДЖИ)
function renderAvatarHtml(profileOrChat, isUser = true) {
    const hasCrown = isUser && (profileOrChat?.has_crown || profileOrChat?.role === 'owner');
    const avatarUrl = profileOrChat?.avatar_url || `https://api.dicebear.com/7.x/identicon/svg?seed=${profileOrChat?.id || 'wex'}`;

    return `
        <div class="profile-avatar-wrapper" style="position:relative;display:inline-block;overflow:visible;">
            ${hasCrown ? `<div class="avatar-crown-3d">👑</div>` : ''}
            <img src="${avatarUrl}" alt="Avatar" class="avatar-img" style="width:44px;height:44px;border-radius:50%;object-fit:cover;display:block;">
        </div>
    `;
}

function renderNicknameHtml(profile) {
    if (!profile) return 'Неизвестный';
    const isOwner = profile.role === 'owner' || ['wex', 'wexowner'].includes((profile.username || '').toLowerCase());
    const nickText = profile.nickname || profile.username || 'User';

    let html = isOwner 
        ? `<span class="owner-nick grad-gold">${escapeHtml(nickText)}</span>`
        : `<span>${escapeHtml(nickText)}</span>`;

    if (isOwner) {
        html += `<span class="owner-badge">👑 OWNER</span>`;
    }

    if (profile.equipped_gift) {
        html += `<span class="gold-gift" title="Подарок">${profile.equipped_gift}</span>`;
    }

    return html;
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, tag => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    }[tag] || tag));
}

// 10. ЗАГРУЗКА И ОТОБРАЖЕНИЕ СПИСКА ЧАТОВ
async function loadChats() {
    try {
        if (!state.user) return;

        const { data: memberRows, error } = await supabase
            .from('chat_members')
            .select('chat_id, role, chats(*)')
            .eq('user_id', state.user.id);

        let chatList = (memberRows || []).map(m => m.chats).filter(Boolean);

        // Если чатов еще нет, подключаем пользователя к Общему чату
        if (chatList.length === 0) {
            const { data: generalChat } = await supabase
                .from('chats')
                .select('*')
                .eq('title', '🌍 Общий чат WexHaD')
                .maybeSingle();

            if (generalChat) {
                await supabase.from('chat_members').upsert({
                    chat_id: generalChat.id,
                    user_id: state.user.id,
                    role: 'member'
                });
                chatList.push(generalChat);
            }
        }

        state.chats = chatList;
        renderChatsList();

        // Автооткрытие первого чата
        if (chatList.length > 0 && !state.activeChatId) {
            openChat(chatList[0].id);
        }
    } catch (e) {
        console.error('loadChats failed:', e);
    }
}

function renderChatsList() {
    const listEl = document.getElementById('chat-list-items') || 
                   document.getElementById('chats-list') || 
                   document.getElementById('chat-list') || 
                   document.querySelector('.chat-list');
    if (!listEl) return;

    if (state.chats.length === 0) {
        listEl.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted, #94a3b8);font-size:0.88rem;">Нет активных чатов</div>`;
        return;
    }

    listEl.innerHTML = state.chats.map(chat => {
        const isActive = chat.id === state.activeChatId;
        const title = chat.title || (chat.is_group ? 'Группа' : 'Личный диалог');
        return `
            <div class="chat-item ${isActive ? 'active' : ''}" data-chat-id="${chat.id}" style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;cursor:pointer;transition:all 0.18s;margin-bottom:4px;background:${isActive ? 'rgba(255,255,255,0.08)' : 'transparent'};">
                ${renderAvatarHtml(chat, false)}
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;font-size:0.94rem;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        ${escapeHtml(title)}
                    </div>
                    <div style="font-size:0.8rem;color:var(--text-muted, #94a3b8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        Нажмите, чтобы войти
                    </div>
                </div>
            </div>
        `;
    }).join('');

    listEl.querySelectorAll('.chat-item').forEach(el => {
        el.addEventListener('click', () => {
            playSfx('click');
            openChat(el.dataset.chatId);
        });
    });
}

// 11. ОТКРЫТИЕ ЧАТА И СООБЩЕНИЯ
async function openChat(chatId) {
    state.activeChatId = chatId;
    state.activeChat = state.chats.find(c => c.id === chatId) || null;
    document.body.classList.add('in-chat');

    renderChatsList();
    renderChatHeader();

    const feed = getMessagesFeedElement();
    if (feed) feed.innerHTML = `<div style="padding:32px;text-align:center;color:var(--text-muted, #94a3b8);">Загрузка сообщений...</div>`;

    await loadMessages(chatId);
}

function getMessagesFeedElement() {
    return document.getElementById('messages-feed') || 
           document.getElementById('chat-feed') || 
           document.getElementById('messages-container') || 
           document.querySelector('.messages-feed');
}

function getChatInputElement() {
    return document.getElementById('chat-input') || 
           document.getElementById('message-input') || 
           document.querySelector('.chat-input');
}

async function loadMessages(chatId) {
    const { data: messages, error } = await supabase
        .from('messages')
        .select('*')
        .eq('chat_id', chatId)
        .order('created_at', { ascending: true });

    if (error) {
        console.error('Error loading messages:', error);
        return;
    }

    state.messages = messages || [];

    // Загрузка реакций
    const msgIds = state.messages.map(m => m.id);
    if (msgIds.length > 0) {
        const { data: rx } = await supabase
            .from('message_reactions')
            .select('*')
            .in('message_id', msgIds);
        
        state.reactions = {};
        (rx || []).forEach(r => {
            if (!state.reactions[r.message_id]) state.reactions[r.message_id] = [];
            state.reactions[r.message_id].push(r);
        });
    }

    renderMessagesFeed();
}

function renderChatHeader() {
    const headerTitle = document.getElementById('active-chat-title') || 
                        document.getElementById('chat-header-title') || 
                        document.getElementById('chat-title');
    if (!headerTitle) return;

    if (!state.activeChat) {
        headerTitle.textContent = 'Чат';
        return;
    }

    headerTitle.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;">
            ${renderAvatarHtml(state.activeChat, false)}
            <div>
                <div style="font-weight:800;font-size:1.05rem;color:#fff;">${escapeHtml(state.activeChat.title || 'Диалог')}</div>
                <div style="font-size:0.75rem;color:var(--text-muted, #94a3b8);">Онлайн</div>
            </div>
        </div>
    `;
}

function renderMessagesFeed() {
    const feed = getMessagesFeedElement();
    if (!feed) return;

    if (state.messages.length === 0) {
        feed.innerHTML = `<div style="padding:48px;text-align:center;color:var(--text-muted, #94a3b8);">Сообщений пока нет. Напишите первым!</div>`;
        return;
    }

    feed.innerHTML = state.messages.map(msg => {
        const isMine = msg.sender_id === state.user?.id;
        const isBot = msg.sender_id === WEXBOT_ID;
        const reactions = state.reactions[msg.id] || [];

        return `
            <div class="message-row ${isMine ? 'mine' : 'theirs'}" data-msg-id="${msg.id}" style="display:flex;flex-direction:column;align-items:${isMine ? 'flex-end' : 'flex-start'};margin-bottom:12px;">
                <div class="message-bubble" style="
                    max-width: 78%;
                    padding: 10px 16px;
                    border-radius: ${isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px'};
                    background: ${isMine ? 'var(--accent-grad, linear-gradient(135deg, #6366f1, #4f46e5))' : 'rgba(255, 255, 255, 0.08)'};
                    color: #fff;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.15);
                    position: relative;
                ">
                    ${isBot ? `<div style="font-size:0.72rem;font-weight:800;color:#f59e0b;margin-bottom:4px;">🤖 WEXBOT AI</div>` : ''}
                    
                    ${msg.is_cheque ? renderChequeBody(msg) : `<div style="font-size:0.92rem;line-height:1.45;word-break:break-word;">${escapeHtml(msg.text)}</div>`}
                    
                    <div style="display:flex;align-items:center;justify-content:flex-end;gap:6px;margin-top:4px;font-size:0.68rem;opacity:0.65;">
                        <span>${new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    </div>
                </div>

                ${renderReactionsBar(msg.id, reactions)}
            </div>
        `;
    }).join('');

    feed.scrollTop = feed.scrollHeight;
    attachMessageActions();
}

function renderChequeBody(msg) {
    const isClaimed = msg.cheque_claimed;
    return `
        <div style="background:rgba(245,158,11,0.15);border:1px solid rgba(245,158,11,0.4);border-radius:12px;padding:12px;margin:4px 0;">
            <div style="font-weight:800;font-size:1.1rem;color:#f59e0b;display:flex;align-items:center;gap:6px;">
                🎟 Чек WellTon: ${msg.cheque_amount} WT
            </div>
            <div style="font-size:0.8rem;color:#e5e7eb;margin:6px 0;">
                ${isClaimed ? '✅ Чек уже обналичен' : 'Нажмите кнопку ниже, чтобы забрать WT!'}
            </div>
            ${!isClaimed ? `
                <button class="claim-cheque-btn" data-cheque-id="${msg.id}" style="
                    background:#f59e0b;color:#000;font-weight:800;border:none;border-radius:8px;padding:6px 14px;cursor:pointer;margin-top:4px;font-size:0.85rem;
                ">Обналичить чек</button>
            ` : ''}
        </div>
    `;
}

function renderReactionsBar(msgId, reactions) {
    if (!reactions || reactions.length === 0) return '';
    const counts = {};
    reactions.forEach(r => {
        counts[r.reaction] = (counts[r.reaction] || 0) + 1;
    });

    return `
        <div class="rx-bar" style="display:flex;gap:4px;margin-top:4px;">
            ${Object.entries(counts).map(([emoji, count]) => `
                <div class="rx-tag" data-msg-id="${msgId}" data-rx="${emoji}" style="
                    background:rgba(255,255,255,0.12);padding:2px 8px;border-radius:12px;font-size:0.75rem;cursor:pointer;display:inline-flex;align-items:center;gap:3px;
                ">
                    ${emoji} ${count}
                </div>
            `).join('')}
        </div>
    `;
}

// 12. ОТПРАВКА СООБЩЕНИЙ И КОМАНД
async function sendMessage() {
    const input = getChatInputElement();
    if (!input || !state.activeChatId) return;

    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    playSfx('send');

    // Команда /aikey <ключ>
    if (text.startsWith('/aikey ')) {
        const key = text.replace('/aikey ', '').trim();
        const { error } = await supabase.rpc('set_gemini_key_v1', { p_key: key });
        if (error) showToast(error.message, true);
        else showToast('✅ AI Ключ сохранен!');
        return;
    }

    // Команда /grant @username amount
    if (text.startsWith('/grant ')) {
        const parts = text.split(' ');
        if (parts.length >= 3) {
            const targetUname = parts[1];
            const amount = parseFloat(parts[2]);
            const { error } = await supabase.rpc('wellton_admin_grant_v1', {
                p_target_username: targetUname,
                p_amount: amount
            });
            if (error) showToast(error.message, true);
            else {
                showToast(`✅ Выдано ${amount} WT пользователю ${targetUname}`);
                playSfx('coin');
            }
            return;
        }
    }

    // Команда /broadcast <текст>
    if (text.startsWith('/broadcast ')) {
        const bText = text.replace('/broadcast ', '').trim();
        const { error } = await supabase.rpc('admin_broadcast_v1', { p_text: bText });
        if (error) showToast(error.message, true);
        else showToast('📢 Рассылка отправлена во все чаты!');
        return;
    }

    // Обычная отправка
    const { data: newMsg, error } = await supabase
        .from('messages')
        .insert({
            chat_id: state.activeChatId,
            sender_id: state.user.id,
            text: text
        })
        .select()
        .single();

    if (error) {
        showToast('Ошибка отправки: ' + error.message, true);
        return;
    }

    state.messages.push(newMsg);
    renderMessagesFeed();

    // Ответ ИИ
    if (text.startsWith('/ai ') || text.toLowerCase().includes('бот')) {
        const prompt = text.replace('/ai ', '').trim();
        handleWexBotResponse(prompt, state.activeChatId);
    }
}

async function handleWexBotResponse(prompt, chatId) {
    try {
        const { data: keyVal } = await supabase.rpc('get_gemini_key_v1');
        const reply = await callGeminiCascade(prompt, keyVal);

        const { data: botMsg } = await supabase
            .from('messages')
            .insert({
                chat_id: chatId,
                sender_id: WEXBOT_ID,
                text: reply
            })
            .select()
            .single();

        if (botMsg && state.activeChatId === chatId) {
            state.messages.push(botMsg);
            renderMessagesFeed();
            playSfx('receive');
        }
    } catch (e) {
        console.error('WexBot Error:', e);
        await supabase.from('messages').insert({
            chat_id: chatId,
            sender_id: WEXBOT_ID,
            text: `⚠️ Ошибка ИИ: ${e.message}`
        });
    }
}

// 13. ПОИСК ПОЛЬЗОВАТЕЛЕЙ ПО @username
async function searchUserAndOpenChat(rawQuery) {
    const clean = rawQuery.replace('@', '').trim().toLowerCase();
    if (!clean) return;

    showToast(`Поиск @${clean}...`);

    const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', clean)
        .maybeSingle();

    if (error || !profile) {
        showToast(`Пользователь @${clean} не найден`, true);
        return;
    }

    if (profile.id === state.user.id) {
        showToast('Нельзя создать диалог с самим собой', true);
        return;
    }

    const { data: chatId, error: cErr } = await supabase.rpc('get_or_create_direct_chat_v1', {
        p_target_user_id: profile.id
    });

    if (cErr) {
        showToast('Ошибка создания чата: ' + cErr.message, true);
        return;
    }

    await loadChats();
    openChat(chatId);
    showToast(`Диалог с @${clean} открыт!`);
}

// 14. МАЙНИНГ WELLTON
function startMiningTimer() {
    if (state.miningTimer) clearInterval(state.miningTimer);
    state.miningTimer = setInterval(async () => {
        if (!state.user) return;
        try {
            const { data } = await supabase.rpc('wellton_claim_time_v1');
            if (data?.success && state.wallet) {
                state.wallet.balance = data.balance;
                updateSidebarUserBadge();
            }
        } catch (e) {
            console.warn('Mining error:', e);
        }
    }, 60000);
}

// 15. REALTIME ПОДПИСКА
function setupGlobalRealtime() {
    supabase.channel('wexhad-realtime')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
            const newMsg = payload.new;
            if (newMsg.chat_id === state.activeChatId && newMsg.sender_id !== state.user?.id) {
                state.messages.push(newMsg);
                renderMessagesFeed();
                playSfx('receive');
            }
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'message_reactions' }, () => {
            if (state.activeChatId) loadMessages(state.activeChatId);
        })
        .subscribe();
}

// 16. ОБРАБОТЧИКИ СОБЫТИЙ И АВТОРИЗАЦИЯ
function setupDomListeners() {
    // Отправка по Enter
    document.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            const input = getChatInputElement();
            if (document.activeElement === input) {
                e.preventDefault();
                sendMessage();
            }
        }
    });

    // Кнопка отправки
    const sendBtn = document.getElementById('btn-send-message') || 
                    document.getElementById('send-message-btn') || 
                    document.getElementById('send-btn') || 
                    document.querySelector('.btn-send');
    sendBtn?.addEventListener('click', sendMessage);

    // Кнопка выхода из чата на мобильных
    const backBtn = document.getElementById('mobile-back-btn') || 
                    document.getElementById('back-to-chats-btn') || 
                    document.getElementById('chat-back-btn');
    backBtn?.addEventListener('click', () => {
        document.body.classList.remove('in-chat');
        state.activeChatId = null;
    });

    // Поиск
    const searchInput = document.getElementById('global-search-input') || 
                        document.getElementById('search-input') || 
                        document.getElementById('user-search');
    searchInput?.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
            e.preventDefault();
            searchUserAndOpenChat(searchInput.value);
            searchInput.value = '';
        }
    });

    // Кнопки авторизации
    document.getElementById('btn-login')?.addEventListener('click', handleLogin);
    document.getElementById('btn-register')?.addEventListener('click', handleRegister);
}

async function handleLogin() {
    const email = document.getElementById('auth-email')?.value.trim();
    const password = document.getElementById('auth-password')?.value.trim();
    if (!email || !password) return showToast('Заполните Email и Пароль', true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) showToast(error.message, true);
    else showToast('Успешный вход!');
}

async function handleRegister() {
    const email = document.getElementById('auth-email')?.value.trim();
    const password = document.getElementById('auth-password')?.value.trim();
    if (!email || !password) return showToast('Заполните Email и Пароль', true);

    const { error } = await supabase.auth.signUp({ email, password });
    if (error) showToast(error.message, true);
    else showToast('Успешная регистрация! Проверьте почту или войдите.');
}

function showAuthModal(show) {
    const authModal = document.getElementById('auth-modal') || document.querySelector('.auth-modal');
    if (authModal) {
        authModal.style.display = show ? 'flex' : 'none';
    }
}

function attachMessageActions() {
    // Чеки
    document.querySelectorAll('.claim-cheque-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const msgId = btn.dataset.chequeId;
            btn.disabled = true;
            btn.textContent = 'Обналичиваем...';

            const { data, error } = await supabase.rpc('claim_wexton_cheque_v1', { p_msg_id: msgId });
            if (error) {
                showToast(error.message, true);
                btn.disabled = false;
                btn.textContent = 'Обналичить чек';
            } else {
                playSfx('coin');
                showToast(`🎉 Получено ${data.amount} WT!`);
                await fetchProfileAndWallet();
                if (state.activeChatId) loadMessages(state.activeChatId);
            }
        });
    });

    // Реакции
    document.querySelectorAll('.rx-tag').forEach(tag => {
        tag.addEventListener('click', async () => {
            const msgId = tag.dataset.msgId;
            const rx = tag.dataset.rx;
            await supabase.rpc('toggle_message_reaction_v1', { p_msg_id: msgId, p_reaction: rx });
            if (state.activeChatId) loadMessages(state.activeChatId);
        });
    });
}

function updateSidebarUserBadge() {
    const badgeEl = document.getElementById('user-profile-badge') || 
                    document.getElementById('my-profile-btn') || 
                    document.getElementById('sidebar-user-card');
    if (!badgeEl || !state.profile) return;

    badgeEl.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;padding:8px 12px;width:100%;">
            ${renderAvatarHtml(state.profile, true)}
            <div style="flex:1;min-width:0;">
                <div style="font-weight:800;font-size:0.95rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;">
                    ${renderNicknameHtml(state.profile)}
                </div>
                <div style="font-size:0.75rem;color:#f59e0b;font-weight:700;">
                    🪙 ${state.wallet ? state.wallet.balance : 0} WT
                </div>
            </div>
        </div>
    `;
}

// Запуск при загрузке документа
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
