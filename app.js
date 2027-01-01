// ============================================================================
// WexHaD Messenger — Полный клиентский модуль (Production v3.1)
// Все функции, модалки, чеки, реакции, кулдауны и золото Создателя
// ============================================================================

// 1. СНЯТИЕ ПРЕЛОАДЕРА
function forceKillPreloader() {
    try {
        const loaders = document.querySelectorAll(
            '#app-preloader, #preloader, #app-loader, .preloader, .app-loader, .loading-screen, #loading-screen'
        );
        loaders.forEach(el => {
            el.classList.add('hidden');
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            setTimeout(() => el.remove(), 200);
        });
        document.body.classList.remove('loading', 'is-loading');
    } catch (e) {}
}

forceKillPreloader();
window.addEventListener('DOMContentLoaded', forceKillPreloader);
window.addEventListener('load', forceKillPreloader);
setTimeout(forceKillPreloader, 500);
setTimeout(forceKillPreloader, 1500);

// 2. SUPABASE КЛИЕНТ
const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';
const WEXBOT_ID = '00000000-0000-0000-0000-000000000001';

let supabase = null;

async function getSupabase() {
    if (supabase) return supabase;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return supabase;
    }
    try {
        const mod = await import('https://esm.sh/@supabase/supabase-js@2');
        supabase = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return supabase;
    } catch (err) {
        console.error('Supabase init error:', err);
    }
    return null;
}

// 3. СОСТОЯНИЕ
const state = {
    user: null,
    profile: null,
    wallet: null,
    chats: [],
    activeChatId: null,
    activeChat: null,
    messages: [],
    reactions: {},
    profilesMap: {},
    audioCtx: null,
    soundEnabled: localStorage.getItem('wex_sound') !== 'false',
    miningTimer: null,
    catalogGifts: [
        { emoji: '🚬', title: 'Сигара', cost: 50 },
        { emoji: '💎', title: 'Бриллиант', cost: 120 },
        { emoji: '🏎', title: 'Суперкар', cost: 250 },
        { emoji: '🚀', title: 'Ракета', cost: 500 }
    ]
};

// 4. ЗВУКИ
function playSound(type) {
    if (!state.soundEnabled) return;
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!state.audioCtx) state.audioCtx = new AudioContext();
        if (state.audioCtx.state === 'suspended') state.audioCtx.resume();

        const ctx = state.audioCtx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'send') {
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'receive') {
            osc.frequency.setValueAtTime(650, now);
            osc.frequency.exponentialRampToValueAtTime(450, now + 0.15);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.15);
        } else if (type === 'coin') {
            osc.frequency.setValueAtTime(900, now);
            osc.frequency.setValueAtTime(1300, now + 0.08);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
            osc.start(now);
            osc.stop(now + 0.25);
        } else {
            osc.frequency.setValueAtTime(300, now);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        }
    } catch (e) {}
}

// 5. TOAST
function showToast(message, isError = false) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:999999;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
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
        backdrop-filter: blur(10px);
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

// 6. ИИ GEMINI (КАСКАД)
async function callGeminiCascade(prompt, apiKey) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) {
        throw new Error('API ключ не установлен. Создатель может задать его: /aikey <ключ>');
    }

    const endpoints = [
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${cleanKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${cleanKey}`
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
                            text: `Ты — официальный ИИ-ассистент WexBot в мессенджере WexHaD. Отвечай коротко, четко, доброжелательно.\n\nЗапрос: ${prompt}`
                        }]
                    }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 1000 }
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
    throw new Error(lastError || 'Все модели Gemini временно недоступны.');
}

// 7. СТАРТ ПРИЛОЖЕНИЯ
async function startApp() {
    try {
        const client = await getSupabase();
        attachDomListeners();

        if (!client) {
            forceKillPreloader();
            showToast('Не удалось подключиться к Supabase', true);
            return;
        }

        const { data: { session } } = await client.auth.getSession();
        if (session?.user) {
            state.user = session.user;
            toggleAuthModal(false);
            await onAuthenticated();
        } else {
            toggleAuthModal(true);
        }

        client.auth.onAuthStateChange(async (event, session) => {
            if (event === 'SIGNED_IN' && session?.user) {
                state.user = session.user;
                toggleAuthModal(false);
                await onAuthenticated();
            } else if (event === 'SIGNED_OUT') {
                state.user = null;
                state.profile = null;
                state.wallet = null;
                if (state.miningTimer) clearInterval(state.miningTimer);
                toggleAuthModal(true);
            }
        });
    } catch (e) {
        console.error('App start error:', e);
    } finally {
        forceKillPreloader();
    }
}

async function onAuthenticated() {
    try {
        await fetchProfileAndWallet();
        await loadChats();
        setupRealtime();
        startMining();
    } catch (e) {
        console.error('onAuthenticated error:', e);
    } finally {
        forceKillPreloader();
    }
}

// 8. ДАННЫЕ ПРОФИЛЯ И КОШЕЛЬКА
async function fetchProfileAndWallet() {
    if (!state.user || !supabase) return;

    let { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', state.user.id)
        .maybeSingle();

    if (!profile) {
        const defaultNick = state.user.email ? state.user.email.split('@')[0] : 'User';
        const defaultUname = 'user_' + state.user.id.substring(0, 6);
        const { data: newP } = await supabase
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
        profile = newP;
    }

    if (['wex', 'wexowner'].includes((profile?.username || '').toLowerCase())) {
        profile.role = 'owner';
        profile.has_crown = true;
    }

    state.profile = profile;
    state.profilesMap[profile.id] = profile;

    let { data: wallet } = await supabase
        .from('wellton_wallets')
        .select('*')
        .eq('user_id', state.user.id)
        .maybeSingle();

    if (!wallet) {
        const { data: newW } = await supabase
            .from('wellton_wallets')
            .insert({ user_id: state.user.id, balance: 100, gifts: [] })
            .select()
            .single();
        wallet = newW;
    }

    state.wallet = wallet;
    updateSidebarUserBadge();
    renderShopModal();
}

// 9. ВСПОМОГАТЕЛЬНЫЙ РЕНДЕР АВАТАРА И НИКА
function renderAvatar(item, isUser = true) {
    const isOwner = isUser && (item?.has_crown || item?.role === 'owner');
    const url = item?.avatar_url || `https://api.dicebear.com/7.x/identicon/svg?seed=${item?.id || 'wex'}`;

    return `
        <div class="profile-avatar-wrapper" style="position:relative;display:inline-block;overflow:visible;">
            ${isOwner ? `<div class="avatar-crown-3d">👑</div>` : ''}
            <img src="${url}" class="avatar-img" style="width:44px;height:44px;border-radius:50%;object-fit:cover;display:block;">
        </div>
    `;
}

function renderNickname(profile) {
    if (!profile) return 'Пользователь';
    const isOwner = profile.role === 'owner' || ['wex', 'wexowner'].includes((profile.username || '').toLowerCase());
    const nick = profile.nickname || profile.username || 'User';

    let html = isOwner 
        ? `<span class="owner-nick grad-gold">${escapeHtml(nick)}</span>`
        : `<span>${escapeHtml(nick)}</span>`;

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
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}

// 10. ЧАТЫ
async function loadChats() {
    if (!state.user || !supabase) return;

    const { data: memberRows } = await supabase
        .from('chat_members')
        .select('chat_id, role, chats(*)')
        .eq('user_id', state.user.id);

    let list = (memberRows || []).map(m => m.chats).filter(Boolean);

    if (list.length === 0) {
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
            list.push(generalChat);
        }
    }

    state.chats = list;
    renderChats();

    if (list.length > 0 && !state.activeChatId) {
        openChat(list[0].id);
    }
}

function renderChats() {
    const container = document.getElementById('chat-list-items');
    if (!container) return;

    if (state.chats.length === 0) {
        container.innerHTML = `<div style="padding:24px;text-align:center;color:#94a3b8;font-size:0.88rem;">Нет активных чатов</div>`;
        return;
    }

    container.innerHTML = state.chats.map(c => {
        const isActive = c.id === state.activeChatId;
        const title = c.title || (c.is_group ? 'Группа' : 'Личный диалог');
        return `
            <div class="chat-item ${isActive ? 'active' : ''}" data-chat-id="${c.id}" style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;cursor:pointer;transition:all 0.18s;margin-bottom:4px;background:${isActive ? 'rgba(255,255,255,0.08)' : 'transparent'};">
                ${renderAvatar(c, false)}
                <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;font-size:0.94rem;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        ${escapeHtml(title)}
                    </div>
                    <div style="font-size:0.8rem;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        Нажмите для общения
                    </div>
                </div>
            </div>
        `;
    }).join('');

    container.querySelectorAll('.chat-item').forEach(el => {
        el.addEventListener('click', () => {
            playSound('click');
            openChat(el.dataset.chatId);
        });
    });
}

// 11. ОТКРЫТИЕ ЧАТА И СООБЩЕНИЯ
async function openChat(chatId) {
    state.activeChatId = chatId;
    state.activeChat = state.chats.find(c => c.id === chatId) || null;
    document.body.classList.add('in-chat');

    renderChats();

    const titleEl = document.getElementById('active-chat-title');
    if (titleEl && state.activeChat) {
        titleEl.innerHTML = `
            <div style="display:flex;align-items:center;gap:12px;">
                ${renderAvatar(state.activeChat, false)}
                <div>
                    <div style="font-weight:800;font-size:1.05rem;color:#fff;">${escapeHtml(state.activeChat.title || 'Диалог')}</div>
                    <div style="font-size:0.75rem;color:#94a3b8;">Онлайн</div>
                </div>
            </div>
        `;
    }

    await loadMessages(chatId);
}

async function loadMessages(chatId) {
    if (!supabase) return;

    const { data: messages } = await supabase
        .from('messages')
        .select('*')
        .eq('chat_id', chatId)
        .order('created_at', { ascending: true });

    state.messages = messages || [];

    // Загрузка профилей авторов для корректного отображения бейджей
    const senderIds = [...new Set(state.messages.map(m => m.sender_id).filter(id => id && !state.profilesMap[id]))];
    if (senderIds.length > 0) {
        const { data: profs } = await supabase.from('profiles').select('*').in('id', senderIds);
        (profs || []).forEach(p => { state.profilesMap[p.id] = p; });
    }

    // Загрузка реакций
    const msgIds = state.messages.map(m => m.id);
    if (msgIds.length > 0) {
        const { data: rx } = await supabase.from('message_reactions').select('*').in('message_id', msgIds);
        state.reactions = {};
        (rx || []).forEach(r => {
            if (!state.reactions[r.message_id]) state.reactions[r.message_id] = [];
            state.reactions[r.message_id].push(r);
        });
    }

    renderMessages();
}

function renderMessages() {
    const feed = document.getElementById('messages-feed');
    if (!feed) return;

    if (state.messages.length === 0) {
        feed.innerHTML = `<div style="padding:48px;text-align:center;color:#94a3b8;">Сообщений пока нет. Напишите первым!</div>`;
        return;
    }

    feed.innerHTML = state.messages.map(m => {
        const isMine = m.sender_id === state.user?.id;
        const isBot = m.sender_id === WEXBOT_ID;
        const senderProfile = state.profilesMap[m.sender_id];
        const reactions = state.reactions[m.id] || [];

        return `
            <div class="message-row ${isMine ? 'mine' : 'theirs'}" data-msg-id="${m.id}" style="display:flex;flex-direction:column;align-items:${isMine ? 'flex-end' : 'flex-start'};margin-bottom:12px;">
                <div class="message-bubble" style="
                    max-width: 78%;
                    padding: 10px 16px;
                    border-radius: ${isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px'};
                    background: ${isMine ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(255, 255, 255, 0.08)'};
                    color: #fff;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.15);
                ">
                    <!-- Линия отправителя (с золотым ником и OWNER бейджем) -->
                    ${!isMine ? `
                        <div class="msg-sender-line">
                            ${isBot ? `<span style="color:#f59e0b;">🤖 WexBot AI</span>` : renderNickname(senderProfile)}
                        </div>
                    ` : ''}

                    <!-- Тело: чек или текст -->
                    ${m.is_cheque ? renderChequeCard(m) : `<div style="font-size:0.92rem;line-height:1.45;word-break:break-word;">${escapeHtml(m.text)}</div>`}

                    <div style="text-align:right;margin-top:4px;font-size:0.68rem;opacity:0.65;">
                        ${new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                    </div>
                </div>

                <!-- Реакции под сообщением -->
                ${renderReactionsBar(m.id, reactions)}

                <!-- Быстрый выбор реакций при наведении -->
                <div class="rx-picker" data-msg-id="${m.id}">
                    <button class="rx-pick-btn" data-rx="👍">👍</button>
                    <button class="rx-pick-btn" data-rx="❤️">❤️</button>
                    <button class="rx-pick-btn" data-rx="🔥">🔥</button>
                    <button class="rx-pick-btn" data-rx="💎">💎</button>
                    <button class="rx-pick-btn" data-rx="👑">👑</button>
                </div>
            </div>
        `;
    }).join('');

    feed.scrollTop = feed.scrollHeight;
    attachMessageActions();
}

function renderChequeCard(m) {
    const isClaimed = m.cheque_claimed;
    return `
        <div class="cheque-card">
            <div class="cheque-header">🎟 Чек WellTon: ${m.cheque_amount} WT</div>
            <div class="cheque-status">${isClaimed ? '✅ Чек уже обналичен' : 'Нажмите, чтобы забрать WT!'}</div>
            ${!isClaimed ? `
                <button class="claim-cheque-btn" data-cheque-id="${m.id}">Забрать ${m.cheque_amount} WT</button>
            ` : ''}
        </div>
    `;
}

function renderReactionsBar(msgId, reactions) {
    if (!reactions || reactions.length === 0) return '';
    const counts = {};
    reactions.forEach(r => { counts[r.reaction] = (counts[r.reaction] || 0) + 1; });

    return `
        <div class="rx-bar">
            ${Object.entries(counts).map(([emoji, count]) => `
                <div class="rx-tag" data-msg-id="${msgId}" data-rx="${emoji}">
                    ${emoji} ${count}
                </div>
            `).join('')}
        </div>
    `;
}

// 12. ОТПРАВКА СООБЩЕНИЯ И КОМАНДЫ
async function sendMessage() {
    const input = document.getElementById('chat-input');
    if (!input || !state.activeChatId || !supabase) return;

    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    playSound('send');

    // /aikey <ключ>
    if (text.startsWith('/aikey ')) {
        const key = text.replace('/aikey ', '').trim();
        const { error } = await supabase.rpc('set_gemini_key_v1', { p_key: key });
        if (error) showToast(error.message, true);
        else showToast('✅ AI Ключ сохранен!');
        return;
    }

    // /grant @user amount
    if (text.startsWith('/grant ')) {
        const parts = text.split(' ');
        if (parts.length >= 3) {
            const { error } = await supabase.rpc('wellton_admin_grant_v1', {
                p_target_username: parts[1],
                p_amount: parseFloat(parts[2])
            });
            if (error) showToast(error.message, true);
            else {
                showToast(`✅ Выдано ${parts[2]} WT пользователю ${parts[1]}`);
                playSound('coin');
            }
            return;
        }
    }

    // /broadcast <текст>
    if (text.startsWith('/broadcast ')) {
        const bText = text.replace('/broadcast ', '').trim();
        const { error } = await supabase.rpc('admin_broadcast_v1', { p_text: bText });
        if (error) showToast(error.message, true);
        else showToast('📢 Рассылка отправлена во все чаты!');
        return;
    }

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
        showToast(error.message, true);
        return;
    }

    state.messages.push(newMsg);
    renderMessages();

    if (text.startsWith('/ai ') || text.toLowerCase().includes('бот')) {
        const prompt = text.replace('/ai ', '').trim();
        handleBotAnswer(prompt, state.activeChatId);
    }
}

async function handleBotAnswer(prompt, chatId) {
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
            renderMessages();
            playSound('receive');
        }
    } catch (e) {
        await supabase.from('messages').insert({
            chat_id: chatId,
            sender_id: WEXBOT_ID,
            text: `⚠️ Ошибка ИИ: ${e.message}`
        });
    }
}

// 13. ПОИСК ПОЛЬЗОВАТЕЛЕЙ ПО @username
async function searchUser(rawQuery) {
    const clean = rawQuery.replace('@', '').trim().toLowerCase();
    if (!clean || !supabase) return;

    showToast(`Поиск @${clean}...`);

    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', clean)
        .maybeSingle();

    if (!profile) {
        showToast(`Пользователь @${clean} не найден`, true);
        return;
    }

    if (profile.id === state.user.id) {
        showToast('Нельзя создать диалог с самим собой', true);
        return;
    }

    const { data: chatId, error } = await supabase.rpc('get_or_create_direct_chat_v1', {
        p_target_user_id: profile.id
    });

    if (error) {
        showToast(error.message, true);
        return;
    }

    await loadChats();
    openChat(chatId);
    showToast(`Диалог с @${clean} открыт!`);
}

// 14. МОДАЛЬНЫЕ ОКНА И ДЕЙСТВИЯ (МАГАЗИН, ПРОФИЛЬ, ЧЕКИ)
function populateProfileModal() {
    if (!state.profile) return;
    const avatarEl = document.getElementById('modal-profile-avatar');
    const nickEl = document.getElementById('modal-profile-nick-preview');
    const userEl = document.getElementById('modal-profile-user-preview');
    const balEl = document.getElementById('modal-profile-balance');
    const roleEl = document.getElementById('modal-profile-role');
    const nickInput = document.getElementById('edit-nickname-input');
    const userInput = document.getElementById('edit-username-input');

    if (avatarEl) avatarEl.innerHTML = renderAvatar(state.profile, true);
    if (nickEl) nickEl.innerHTML = renderNickname(state.profile);
    if (userEl) userEl.textContent = `@${state.profile.username || 'user'}`;
    if (balEl) balEl.textContent = `${state.wallet?.balance || 0} WT`;
    if (roleEl) roleEl.textContent = state.profile.role === 'owner' ? '👑 Создатель (Owner)' : 'Участник';
    if (nickInput) nickInput.value = state.profile.nickname || '';
    if (userInput) userInput.value = state.profile.username || '';
}

async function saveProfileEdits() {
    const nick = document.getElementById('edit-nickname-input')?.value.trim();
    const uname = document.getElementById('edit-username-input')?.value.trim();
    if (!nick || !uname) return showToast('Заполните никнейм и юзернейм', true);

    const { data, error } = await supabase.rpc('update_profile_v1', {
        p_nickname: nick,
        p_username: uname,
        p_bio: state.profile.bio || ''
    });

    if (error) {
        showToast(error.message, true);
    } else {
        showToast('✅ Профиль обновлен!');
        playSound('coin');
        await fetchProfileAndWallet();
        populateProfileModal();
    }
}

function renderShopModal() {
    const container = document.getElementById('shop-gifts-container');
    if (!container) return;

    const ownedGifts = state.wallet?.gifts || [];
    const equipped = state.profile?.equipped_gift || null;

    container.innerHTML = state.catalogGifts.map(g => {
        const isOwned = ownedGifts.includes(g.emoji);
        const isEquipped = equipped === g.emoji;

        let btnHtml = '';
        if (!isOwned) {
            btnHtml = `<button class="gift-card-btn btn-buy-gift" data-buy-gift="${g.emoji}" data-cost="${g.cost}">Купить за ${g.cost} WT</button>`;
        } else if (isEquipped) {
            btnHtml = `<button class="gift-card-btn btn-unequip-gift" data-unequip-gift>Снять</button>`;
        } else {
            btnHtml = `<button class="gift-card-btn btn-equip-gift" data-equip-gift="${g.emoji}">Надеть</button>`;
        }

        return `
            <div class="gift-card">
                <div class="gift-card-emoji ${isEquipped ? 'gold-gift' : ''}">${g.emoji}</div>
                <div class="gift-card-title">${g.title}</div>
                <div class="gift-card-price">${isOwned ? 'В наличии (Лимит 1/1)' : `${g.cost} WT`}</div>
                ${btnHtml}
            </div>
        `;
    }).join('');

    container.querySelectorAll('[data-buy-gift]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const emoji = btn.dataset.buyGift;
            const cost = parseFloat(btn.dataset.cost);
            btn.disabled = true;
            const { data, error } = await supabase.rpc('wellton_buy_gift_v1', { p_gift: emoji, p_cost: cost });
            if (error) {
                showToast(error.message, true);
                btn.disabled = false;
            } else {
                playSound('coin');
                showToast('🎉 Подарок куплен!');
                await fetchProfileAndWallet();
            }
        });
    });

    container.querySelectorAll('[data-equip-gift]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const emoji = btn.dataset.equipGift;
            const { error } = await supabase.rpc('wellton_equip_gift_v1', { p_emoji: emoji });
            if (error) showToast(error.message, true);
            else {
                playSound('coin');
                showToast(`Эмодзи ${emoji} надет!`);
                await fetchProfileAndWallet();
            }
        });
    });

    container.querySelectorAll('[data-unequip-gift]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const { error } = await supabase.rpc('wellton_equip_gift_v1', { p_emoji: '' });
            if (error) showToast(error.message, true);
            else {
                showToast('Подарок снят');
                await fetchProfileAndWallet();
            }
        });
    });
}

// 15. СЛУШАТЕЛИ СОБЫТИЙ DOM
function attachDomListeners() {
    document.body.addEventListener('click', async e => {
        const target = e.target.closest('button, [data-modal], .modal-close, [data-close], .nav-tab');
        if (!target) return;

        // Закрытие модалок
        if (target.matches('.modal-close, [data-close]')) {
            playSound('click');
            document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
            return;
        }

        // Профиль
        if (target.matches('#user-profile-badge, [data-modal="profile"], #nav-profile')) {
            playSound('click');
            populateProfileModal();
            openModal('profile-modal');
            return;
        }

        // Магазин
        if (target.matches('#btn-shop, [data-modal="shop"], #nav-shop')) {
            playSound('click');
            renderShopModal();
            openModal('shop-modal');
            return;
        }

        // Настройки
        if (target.matches('#btn-settings, [data-modal="settings"], #nav-settings')) {
            playSound('click');
            openModal('settings-modal');
            return;
        }

        // Выписка чека
        if (target.matches('#btn-create-cheque')) {
            if (!state.activeChatId) return showToast('Выберите чат для выписки чека', true);
            playSound('click');
            openModal('cheque-modal');
            return;
        }

        // Подтверждение создания чека
        if (target.matches('#btn-confirm-cheque')) {
            const amountInput = document.getElementById('cheque-amount-input');
            const amount = parseFloat(amountInput?.value);
            if (!amount || amount <= 0) return showToast('Введите корректную сумму', true);

            const { data, error } = await supabase.rpc('wellton_create_cheque_msg_v1', {
                p_chat_id: state.activeChatId,
                p_amount: amount
            });

            if (error) {
                showToast(error.message, true);
            } else {
                playSound('coin');
                showToast('🎟 Чек опубликован в чат!');
                document.getElementById('cheque-modal').style.display = 'none';
                if (amountInput) amountInput.value = '';
                await fetchProfileAndWallet();
                await loadMessages(state.activeChatId);
            }
            return;
        }

        // Сохранить профиль
        if (target.matches('#btn-save-profile')) {
            saveProfileEdits();
            return;
        }

        // Покупка короны
        if (target.matches('#btn-buy-crown')) {
            playSound('click');
            const { data, error } = await supabase.rpc('wellton_buy_crown_v1');
            if (error) showToast(error.message, true);
            else {
                playSound('coin');
                showToast(data.message || 'Корона надета!');
                await fetchProfileAndWallet();
            }
            return;
        }

        // Кнопка назад на мобильных
        if (target.matches('#mobile-back-btn, #nav-chats')) {
            document.body.classList.remove('in-chat');
            state.activeChatId = null;
            return;
        }

        // Выход из аккаунта
        if (target.matches('#btn-logout')) {
            await supabase.auth.signOut();
            location.reload();
            return;
        }
    });

    // Enter в чате и поиске
    document.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            const chatInput = document.getElementById('chat-input');
            const searchInput = document.getElementById('global-search-input');

            if (document.activeElement === chatInput) {
                e.preventDefault();
                sendMessage();
            } else if (document.activeElement === searchInput) {
                e.preventDefault();
                searchUser(searchInput.value);
                searchInput.value = '';
            }
        }
    });

    document.getElementById('btn-send-message')?.addEventListener('click', sendMessage);

    // Тумблер звука
    const soundToggle = document.getElementById('toggle-sound');
    if (soundToggle) {
        soundToggle.checked = state.soundEnabled;
        soundToggle.addEventListener('change', () => {
            state.soundEnabled = soundToggle.checked;
            localStorage.setItem('wex_sound', state.soundEnabled ? 'true' : 'false');
        });
    }

    // Авторизация
    document.getElementById('btn-login')?.addEventListener('click', async () => {
        const email = document.getElementById('auth-email')?.value.trim();
        const password = document.getElementById('auth-password')?.value.trim();
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) showToast(error.message, true);
    });

    document.getElementById('btn-register')?.addEventListener('click', async () => {
        const email = document.getElementById('auth-email')?.value.trim();
        const password = document.getElementById('auth-password')?.value.trim();
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) showToast(error.message, true);
        else showToast('Успешно! Проверьте почту или войдите.');
    });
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
                btn.textContent = 'Забрать WT';
            } else {
                playSound('coin');
                showToast(`🎉 Получено ${data.amount} WT!`);
                await fetchProfileAndWallet();
                if (state.activeChatId) loadMessages(state.activeChatId);
            }
        });
    });

    // Клик по существующей реакции
    document.querySelectorAll('.rx-tag').forEach(tag => {
        tag.addEventListener('click', async () => {
            const msgId = tag.dataset.msgId;
            const rx = tag.dataset.rx;
            await supabase.rpc('toggle_message_reaction_v1', { p_msg_id: msgId, p_reaction: rx });
            if (state.activeChatId) loadMessages(state.activeChatId);
        });
    });

    // Клик по пикеру реакций
    document.querySelectorAll('.rx-pick-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const picker = btn.closest('.rx-picker');
            const msgId = picker?.dataset.msgId;
            const rx = btn.dataset.rx;
            if (msgId && rx) {
                await supabase.rpc('toggle_message_reaction_v1', { p_msg_id: msgId, p_reaction: rx });
                if (state.activeChatId) loadMessages(state.activeChatId);
            }
        });
    });
}

function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.style.display = 'flex';
}

function toggleAuthModal(show) {
    const auth = document.getElementById('auth-modal');
    if (auth) auth.style.display = show ? 'flex' : 'none';
}

function updateSidebarUserBadge() {
    const badge = document.getElementById('user-profile-badge');
    if (!badge || !state.profile) return;

    badge.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;padding:8px 12px;width:100%;">
            ${renderAvatar(state.profile, true)}
            <div style="flex:1;min-width:0;">
                <div style="font-weight:800;font-size:0.95rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;">
                    ${renderNickname(state.profile)}
                </div>
                <div style="font-size:0.75rem;color:#f59e0b;font-weight:700;">
                    🪙 ${state.wallet ? state.wallet.balance : 0} WT
                </div>
            </div>
        </div>
    `;
}

function startMining() {
    if (state.miningTimer) clearInterval(state.miningTimer);
    state.miningTimer = setInterval(async () => {
        if (!state.user || !supabase) return;
        try {
            const { data } = await supabase.rpc('wellton_claim_time_v1');
            if (data?.success && state.wallet) {
                state.wallet.balance = data.balance;
                updateSidebarUserBadge();
            }
        } catch (e) {}
    }, 60000);
}

function setupRealtime() {
    if (!supabase) return;
    supabase.channel('wexhad-live')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
            const msg = payload.new;
            if (msg.chat_id === state.activeChatId && msg.sender_id !== state.user?.id) {
                state.messages.push(msg);
                renderMessages();
                playSound('receive');
            }
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages' }, () => {
            if (state.activeChatId) loadMessages(state.activeChatId);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions' }, () => {
            if (state.activeChatId) loadMessages(state.activeChatId);
        })
        .subscribe();
}

startApp();
