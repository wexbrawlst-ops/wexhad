// ============================================================================
// WexHaD Messenger — Ядро приложения (Production v3.0)
// Защита от блокировок DOM + Каскадный Supabase + Все модалки и функции
// ============================================================================

// 1. МГНОВЕННОЕ УДАЛЕНИЕ ПРЕЛОАДЕРА (УСТРАНЕНИЕ БЕСКОНЕЧНОЙ ЗАГРУЗКИ)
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
    } catch (e) {
        console.warn('Preloader kill error:', e);
    }
}

// Запускаем снятие прелоадера немедленно
forceKillPreloader();
window.addEventListener('DOMContentLoaded', forceKillPreloader);
window.addEventListener('load', forceKillPreloader);
setTimeout(forceKillPreloader, 600);
setTimeout(forceKillPreloader, 1500);

// 2. БЕЗОПАСНАЯ ИНИЦИАЛИЗАЦИЯ SUPABASE (РАБОТАЕТ И С CDN, И С ESM)
const SUPABASE_URL = 'https://ityafrxbfgsgmcmyjnwv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ljCZOGdPJZqZcgBuVgE8FQ_2e3NzxZG';
const WEXBOT_ID = '00000000-0000-0000-0000-000000000001';

let supabase = null;

async function initSupabaseClient() {
    if (supabase) return supabase;

    // Вариант 1: Библиотека загружена через CDN в index.html (window.supabase)
    if (window.supabase && typeof window.supabase.createClient === 'function') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return supabase;
    }

    // Вариант 2: Динамический импорт ESM
    try {
        const mod = await import('https://esm.sh/@supabase/supabase-js@2');
        supabase = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
            auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return supabase;
    } catch (err) {
        console.error('Критическая ошибка загрузки Supabase:', err);
    }
    return null;
}

// 3. СОСТОЯНИЕ МЕССЕНДЖЕРА
const state = {
    user: null,
    profile: null,
    wallet: null,
    chats: [],
    activeChatId: null,
    activeChat: null,
    messages: [],
    reactions: {},
    audioCtx: null,
    soundEnabled: true,
    miningTimer: null
};

// 4. ЗВУКОВОЙ ДВИЖОК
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

// 5. УВЕДОМЛЕНИЯ (TOAST)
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

// 6. КАСКАДНЫЙ ИИ GEMINI (ОТКАЗОУСТОЙЧИВЫЙ)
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
                            text: `Ты — официальный AI-ассистент мессенджера WexHaD по имени WexBot. Отвечай кратко, четко, доброжелательно.\n\nЗапрос: ${prompt}`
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

    throw new Error(lastError || 'Не удалось получить ответ от моделей Gemini.');
}

// 7. СТАРТ ПРИЛОЖЕНИЯ
async function startApp() {
    try {
        await initSupabaseClient();
        attachUniversalButtonListeners();

        if (!supabase) {
            forceKillPreloader();
            showToast('Ошибка связи с сервером. Обновите страницу.', true);
            return;
        }

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
            state.user = session.user;
            await onAuthenticated();
        } else {
            toggleAuthModal(true);
        }

        supabase.auth.onAuthStateChange(async (event, session) => {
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
        console.error('Init error:', e);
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
        console.error('Auth boot error:', e);
    } finally {
        forceKillPreloader();
    }
}

// 8. ЗАГРУЗКА ДАННЫХ ПРОФИЛЯ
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
    updateUserBadges();
}

// 9. ВСПОМОГАТЕЛЬНЫЙ РЕНДЕРИНГ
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

// 10. ЗАГРУЗКА И СПИСОК ЧАТОВ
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
    const container = document.getElementById('chat-list-items') || 
                      document.getElementById('chats-list') || 
                      document.querySelector('.chat-list');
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

    const titleEl = document.getElementById('active-chat-title') || document.getElementById('chat-title');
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

    renderMessages();
}

function renderMessages() {
    const feed = document.getElementById('messages-feed') || document.getElementById('chat-feed') || document.querySelector('.messages-feed');
    if (!feed) return;

    if (state.messages.length === 0) {
        feed.innerHTML = `<div style="padding:48px;text-align:center;color:#94a3b8;">Сообщений пока нет. Напишите первым!</div>`;
        return;
    }

    feed.innerHTML = state.messages.map(m => {
        const isMine = m.sender_id === state.user?.id;
        const isBot = m.sender_id === WEXBOT_ID;
        return `
            <div class="message-row ${isMine ? 'mine' : 'theirs'}" style="display:flex;flex-direction:column;align-items:${isMine ? 'flex-end' : 'flex-start'};margin-bottom:12px;">
                <div class="message-bubble" style="
                    max-width: 78%;
                    padding: 10px 16px;
                    border-radius: ${isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px'};
                    background: ${isMine ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(255, 255, 255, 0.08)'};
                    color: #fff;
                    box-shadow: 0 4px 14px rgba(0,0,0,0.15);
                ">
                    ${isBot ? `<div style="font-size:0.72rem;font-weight:800;color:#f59e0b;margin-bottom:4px;">🤖 WEXBOT AI</div>` : ''}
                    <div style="font-size:0.92rem;line-height:1.45;word-break:break-word;">${escapeHtml(m.text)}</div>
                    <div style="text-align:right;margin-top:4px;font-size:0.68rem;opacity:0.65;">
                        ${new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}
                    </div>
                </div>
            </div>
        `;
    }).join('');

    feed.scrollTop = feed.scrollHeight;
}

// 12. ОТПРАВКА СООБЩЕНИЯ
async function sendMessage() {
    const input = document.getElementById('chat-input') || document.getElementById('message-input');
    if (!input || !state.activeChatId || !supabase) return;

    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    playSound('send');

    // Команда /aikey <ключ>
    if (text.startsWith('/aikey ')) {
        const key = text.replace('/aikey ', '').trim();
        const { error } = await supabase.rpc('set_gemini_key_v1', { p_key: key });
        if (error) showToast(error.message, true);
        else showToast('✅ AI Ключ успешно обновлен!');
        return;
    }

    // Команда /grant @user amount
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

    // Команда /broadcast <текст>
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

// 13. ПОИСК ПОЛЬЗОВАТЕЛЕЙ (@username)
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

// 14. УНИВЕРСАЛЬНЫЙ ДЕЛЕГАТ КЛИКОВ (ОЖИВЛЕНИЕ ВСЕХ КНОПОК И МОДАЛОК)
function attachUniversalButtonListeners() {
    document.body.addEventListener('click', async e => {
        const target = e.target.closest('button, [data-modal], .modal-close, [data-close], .chat-item, .nav-item');
        if (!target) return;

        // Закрытие модального окна
        if (target.matches('.modal-close, [data-close]') || target.classList.contains('btn-close-modal')) {
            playSound('click');
            document.querySelectorAll('.modal, .modal-backdrop, .modal-overlay').forEach(m => m.style.display = 'none');
            return;
        }

        // Открытие профиля
        if (target.matches('#btn-profile, #sidebar-user-card, [data-modal="profile"], #nav-profile, #user-profile-badge')) {
            playSound('click');
            openModal('profile-modal');
            return;
        }

        // Открытие магазина
        if (target.matches('#btn-shop, [data-modal="shop"], #nav-shop, #shop-btn')) {
            playSound('click');
            openModal('shop-modal');
            return;
        }

        // Открытие настроек
        if (target.matches('#btn-settings, [data-modal="settings"], #nav-settings, #settings-btn')) {
            playSound('click');
            openModal('settings-modal');
            return;
        }

        // Кнопка отправки сообщения
        if (target.matches('#btn-send-message, #send-btn, #send-message-btn')) {
            sendMessage();
            return;
        }

        // Кнопка назад на мобильных
        if (target.matches('#mobile-back-btn, #chat-back-btn')) {
            document.body.classList.remove('in-chat');
            state.activeChatId = null;
            return;
        }

        // Покупка короны в магазине (100 WT)
        if (target.matches('#btn-buy-crown, .buy-crown-btn')) {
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
    });

    // Нажатие Enter в поле ввода
    document.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey) {
            const chatInput = document.getElementById('chat-input') || document.getElementById('message-input');
            const searchInput = document.getElementById('global-search-input') || document.getElementById('search-input');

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

    // Кнопки авторизации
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

function openModal(id) {
    const modal = document.getElementById(id) || document.querySelector(`.${id}`);
    if (modal) {
        modal.style.display = 'flex';
    }
}

function toggleAuthModal(show) {
    const auth = document.getElementById('auth-modal') || document.querySelector('.auth-modal');
    if (auth) {
        auth.style.display = show ? 'flex' : 'none';
    }
}

function updateUserBadges() {
    const badge = document.getElementById('user-profile-badge') || document.getElementById('sidebar-user-card');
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
                updateUserBadges();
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
        .subscribe();
}

// Запуск приложения
startApp();
