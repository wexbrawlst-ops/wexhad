/* =========================================================
   WexHaD Messenger - Modern Glass UI & Responsiveness
   ========================================================= */

:root {
  --bg-main: #0c0d14;
  --bg-sidebar: #121420;
  --bg-rail: #0a0b10;
  --bg-card: #181b2a;
  --bg-input: #1f2337;
  --border-color: rgba(255, 255, 255, 0.08);
  --border-focus: #7b2cbf;
  
  --primary: #7b2cbf;
  --primary-hover: #9d4edd;
  --accent: #3a0ca3;
  --accent-gold: #f59e0b;
  --accent-gold-glow: rgba(245, 158, 11, 0.35);
  --danger: #ef4444;
  --success: #10b981;

  --text-main: #f8fafc;
  --text-muted: #94a3b8;
  --text-dim: #64748b;

  --font-sans: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', monospace;

  /* Custom Message Bubble Defaults */
  --my-bubble-bg: linear-gradient(135deg, #7b2cbf 0%, #3a0ca3 100%);
  --my-bubble-color: #ffffff;
  --my-bubble-radius: 18px;
  --my-bubble-shadow: 0 4px 15px rgba(123, 44, 191, 0.3);
}

/* UI GLASS THEMES */
body.glass-liquid .auth-card,
body.glass-liquid .modal-card,
body.glass-liquid .sidebar-chats,
body.glass-liquid .chat-header,
body.glass-liquid .chat-composer {
  background: rgba(18, 20, 32, 0.65) !important;
  backdrop-filter: blur(28px) saturate(180%) !important;
  -webkit-backdrop-filter: blur(28px) saturate(180%) !important;
  border-color: rgba(255, 255, 255, 0.12) !important;
}

body.glass-matte .auth-card,
body.glass-matte .modal-card,
body.glass-matte .sidebar-chats,
body.glass-matte .chat-header,
body.glass-matte .chat-composer {
  background: rgba(18, 20, 32, 0.88) !important;
  backdrop-filter: blur(10px) !important;
  border-color: rgba(255, 255, 255, 0.06) !important;
}

body.glass-solid .auth-card,
body.glass-solid .modal-card,
body.glass-solid .sidebar-chats,
body.glass-solid .chat-header,
body.glass-solid .chat-composer {
  background: #121420 !important;
  backdrop-filter: none !important;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  -webkit-tap-highlight-color: transparent;
}

body, html {
  width: 100%;
  height: 100%;
  background-color: var(--bg-main);
  color: var(--text-main);
  font-family: var(--font-sans);
  overflow: hidden;
}

button, input, textarea {
  font-family: inherit;
  color: inherit;
}

button {
  cursor: pointer;
  border: none;
  background: none;
  outline: none;
  transition: all 0.2s ease;
}

/* =========================================================
   VIP OWNER BADGE
   ========================================================= */
.owner-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%);
  color: #000;
  font-weight: 800;
  font-size: 10px;
  letter-spacing: 0.8px;
  padding: 2px 8px;
  border-radius: 8px;
  box-shadow: 0 0 12px rgba(245, 158, 11, 0.55);
  animation: ownerGlow 2.5s infinite alternate;
  vertical-align: middle;
}

@keyframes ownerGlow {
  from { filter: drop-shadow(0 0 3px rgba(245, 158, 11, 0.4)); }
  to { filter: drop-shadow(0 0 8px rgba(245, 158, 11, 0.9)); }
}

.chat-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* AUTH SCREEN */
.auth-wrapper {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 30%, #1c1438 0%, #0a0b10 100%);
  z-index: 1000;
  padding: 20px;
}

.auth-glow {
  position: absolute;
  width: 450px;
  height: 450px;
  background: radial-gradient(circle, rgba(123, 44, 191, 0.3) 0%, transparent 70%);
  pointer-events: none;
}

.auth-card {
  position: relative;
  width: 100%;
  max-width: 420px;
  border: 1px solid var(--border-color);
  border-radius: 24px;
  padding: 36px 32px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
}

.auth-logo {
  text-align: center;
  margin-bottom: 28px;
}

.logo-circle {
  width: 60px;
  height: 60px;
  margin: 0 auto 12px;
  background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%);
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 24px rgba(123, 44, 191, 0.4);
}

.logo-letter {
  font-size: 30px;
  font-weight: 800;
  color: #fff;
}

.auth-logo h1 {
  font-size: 26px;
  font-weight: 800;
}

.auth-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  margin-top: 4px;
}

.auth-tabs {
  display: flex;
  background: var(--bg-input);
  border-radius: 12px;
  padding: 4px;
  margin-bottom: 24px;
}

.auth-tab {
  flex: 1;
  padding: 10px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-muted);
}

.auth-tab.active {
  background: var(--primary);
  color: #fff;
  box-shadow: 0 4px 12px rgba(123, 44, 191, 0.3);
}

.input-group {
  margin-bottom: 16px;
}

.input-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.cooldown-pill {
  font-size: 10px;
  color: #f59e0b;
  font-weight: 600;
}

.input-group label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.input-group input {
  width: 100%;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 14px;
  color: #fff;
}

.input-group input:focus {
  border-color: var(--border-focus);
  box-shadow: 0 0 0 3px rgba(123, 44, 191, 0.25);
  outline: none;
}

.username-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.at-prefix {
  position: absolute;
  left: 14px;
  color: var(--text-muted);
  font-weight: 600;
}

.username-input-wrap input {
  padding-left: 32px;
}

.btn-primary {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(135deg, var(--primary) 0%, #5a189a 100%);
  color: #fff;
  font-weight: 600;
  border-radius: 12px;
  padding: 12px 20px;
  box-shadow: 0 6px 18px rgba(123, 44, 191, 0.35);
}

.auth-btn {
  width: 100%;
  margin-top: 10px;
  padding: 14px;
}

.error-text {
  color: var(--danger);
  font-size: 13px;
  margin-bottom: 12px;
  text-align: center;
}

.success-text {
  color: var(--success);
  font-size: 13px;
  margin-bottom: 12px;
  text-align: center;
}

/* MESSENGER LAYOUT */
.messenger-layout {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
}

.folders-rail {
  width: 72px;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  z-index: 10;
}

.app-mini-brand {
  width: 44px;
  height: 44px;
  background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%);
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 20px;
  color: #fff;
  margin-bottom: 24px;
}

.rail-top, .rail-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.folder-btn {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.folder-btn.active {
  color: #fff;
  background: var(--primary);
  box-shadow: 0 4px 16px rgba(123, 44, 191, 0.4);
}

.wt-icon-gold {
  font-size: 22px;
  filter: drop-shadow(0 0 6px var(--accent-gold-glow));
}

.rail-avatar-wrap {
  position: relative;
  width: 42px;
  height: 42px;
}

.rail-avatar-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.user-status-dot {
  position: absolute;
  bottom: -1px;
  right: -1px;
  width: 10px;
  height: 10px;
  background: #64748b;
  border: 2px solid var(--bg-rail);
  border-radius: 50%;
}

.user-status-dot.online {
  background: var(--success);
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.6);
}

/* SIDEBAR CHATS */
.sidebar-chats {
  width: 340px;
  background: var(--bg-sidebar);
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 16px 16px 12px;
  border-bottom: 1px solid var(--border-color);
}

.header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.brand-and-profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mobile-profile-avatar-trigger {
  display: none;
  width: 36px;
  height: 36px;
  cursor: pointer;
}

.mobile-profile-avatar-trigger img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.sidebar-title {
  font-size: 20px;
  font-weight: 800;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wt-mobile-btn {
  display: none;
}

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.04);
}

.search-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 8px 12px;
}

.search-wrap input {
  background: none;
  border: none;
  width: 100%;
  font-size: 13px;
  color: #fff;
  outline: none;
}

.chats-scroll-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.chat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 14px;
  cursor: pointer;
  margin-bottom: 4px;
}

.chat-item:hover {
  background: rgba(255, 255, 255, 0.04);
}

.chat-item.active {
  background: rgba(123, 44, 191, 0.2);
  border: 1px solid rgba(123, 44, 191, 0.3);
}

.chat-item.wexbot-item {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.chat-item-avatar {
  position: relative;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
}

.chat-item-avatar img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  background: #1e2235;
}

.chat-item-info {
  flex: 1;
  min-width: 0;
}

.chat-item-top {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 4px;
}

.chat-item-name {
  font-size: 14px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chat-item-lastmsg {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mobile-bottom-nav {
  display: none;
}

/* CHAT MAIN */
.chat-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: var(--bg-main);
  position: relative;
}

.chat-header {
  height: 64px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
  z-index: 5;
}

.header-left-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.btn-back-mobile {
  display: none;
}

.chat-info-area {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 12px;
}

.chat-avatar-wrap {
  position: relative;
  width: 42px;
  height: 42px;
}

.chat-avatar-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.chat-titles h3 {
  font-size: 15px;
  font-weight: 700;
}

.chat-substatus {
  font-size: 11px;
  color: var(--text-muted);
}

.chat-substatus.online-text {
  color: var(--success);
}

.chat-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* PINNED BAR */
.pinned-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 18px;
  background: rgba(31, 35, 55, 0.7);
  border-bottom: 1px solid var(--border-color);
}

.pinned-icon {
  color: var(--primary);
}

.pinned-content {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.pinned-label {
  font-size: 10px;
  font-weight: 700;
  color: var(--primary-hover);
  text-transform: uppercase;
}

.pinned-preview {
  font-size: 12px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-close-pinned {
  color: var(--text-dim);
  font-size: 14px;
}

/* MESSAGES CONTAINER WITH DYNAMIC WALLPAPER */
.messages-container {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background-size: cover !important;
  background-position: center !important;
  background-repeat: no-repeat !important;
}

.chat-empty-splash {
  margin: auto;
  text-align: center;
  max-width: 300px;
  color: var(--text-muted);
}

.empty-icon-wrap {
  font-size: 44px;
  margin-bottom: 8px;
}

.chat-empty-splash h3 {
  color: #fff;
  font-size: 17px;
  margin-bottom: 4px;
}

.chat-empty-splash p {
  font-size: 13px;
  line-height: 1.4;
}

/* BUBBLES */
.msg {
  display: flex;
  gap: 8px;
  max-width: 78%;
}

.msg.other {
  align-self: flex-start;
}

.msg.my {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.msg-sender-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  margin-top: 4px;
  cursor: pointer;
}

.msg-bubble {
  position: relative;
  padding: 10px 14px;
  font-size: 14px;
  line-height: 1.45;
  word-break: break-word;
}

.msg.other .msg-bubble {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  border-radius: 16px;
  border-bottom-left-radius: 4px;
}

.msg.my .msg-bubble {
  background: var(--my-bubble-bg);
  color: var(--my-bubble-color);
  border-radius: var(--my-bubble-radius);
  border-bottom-right-radius: 4px;
  box-shadow: var(--my-bubble-shadow);
}

.msg-photo-attachment {
  max-width: 100%;
  max-height: 220px;
  border-radius: 12px;
  margin-top: 6px;
  display: block;
}

.msg-meta {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  margin-top: 4px;
  font-size: 10px;
  color: rgba(255, 255, 255, 0.6);
}

.msg-edited-badge {
  font-style: italic;
  opacity: 0.8;
}

.msg-ticks {
  font-weight: 700;
}

/* TRANSFER CARD */
.transfer-card {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(245, 158, 11, 0.15);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 12px;
  padding: 8px 12px;
}

.transfer-icon {
  font-size: 22px;
}

.transfer-info strong {
  font-size: 14px;
  color: #f59e0b;
}

.transfer-info p {
  font-size: 11px;
  color: var(--text-muted);
}

/* VOICE PLAYER */
.voice-player {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 170px;
  padding: 2px 0;
}

.btn-voice-play {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.voice-waveform-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.voice-progress-bar {
  width: 100%;
  height: 4px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
  overflow: hidden;
}

.voice-progress-fill {
  width: 0%;
  height: 100%;
  background: #fff;
}

.voice-time {
  font-size: 10px;
  opacity: 0.7;
  font-family: var(--font-mono);
}

/* TYPING INDICATOR */
.typing-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 20px;
  font-size: 11px;
  color: var(--text-muted);
}

.typing-dots {
  display: flex;
  gap: 3px;
}

.typing-dots span {
  width: 4px;
  height: 4px;
  background: var(--text-muted);
  border-radius: 50%;
  animation: typingBounce 1.2s infinite ease-in-out;
}

.typing-dots span:nth-child(2) { animation-delay: 0.2s; }
.typing-dots span:nth-child(3) { animation-delay: 0.4s; }

@keyframes typingBounce {
  0%, 80%, 100% { transform: translateY(0); }
  40% { transform: translateY(-3px); }
}

/* EDIT BAR */
.edit-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 18px;
  background: rgba(31, 35, 55, 0.9);
  border-top: 1px solid var(--border-color);
}

.edit-info {
  flex: 1;
  min-width: 0;
}

.edit-title {
  font-size: 10px;
  font-weight: 700;
  color: var(--primary-hover);
}

.edit-text {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* COMPOSER */
.chat-composer {
  padding: 10px 16px;
  border-top: 1px solid var(--border-color);
  position: relative;
}

.composer-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 4px 10px;
}

.composer-tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  padding: 6px;
  border-radius: 10px;
}

.composer-wrap textarea {
  flex: 1;
  background: none;
  border: none;
  resize: none;
  color: #fff;
  font-size: 14px;
  outline: none;
  max-height: 100px;
  line-height: 1.4;
  padding: 6px 0;
}

.btn-send-msg {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

/* RECORDING OVERLAY */
.recording-bar {
  position: absolute;
  inset: 10px 16px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  display: flex;
  align-items: center;
  padding: 0 14px;
  gap: 10px;
  z-index: 10;
}

.rec-pulsing-dot {
  width: 8px;
  height: 8px;
  background: var(--danger);
  border-radius: 50%;
  animation: recPulse 1s infinite alternate;
}

@keyframes recPulse {
  from { opacity: 0.4; transform: scale(0.8); }
  to { opacity: 1; transform: scale(1.2); }
}

.rec-timer {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  color: var(--danger);
}

.rec-label {
  font-size: 12px;
  color: var(--text-muted);
  flex: 1;
}

.rec-actions {
  display: flex;
  gap: 6px;
}

.btn-rec-cancel {
  font-size: 12px;
  color: var(--text-muted);
  padding: 6px 10px;
}

.btn-rec-send {
  background: var(--primary);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 8px;
}

/* MODALS */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 480px;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
  display: flex;
  flex-direction: column;
  max-height: 90vh;
}

.modal-header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-header h3 {
  font-size: 16px;
  font-weight: 700;
}

.transparent-header {
  border-bottom: none;
  justify-content: flex-end;
  padding-bottom: 0;
}

.btn-modal-close {
  color: var(--text-dim);
  font-size: 16px;
}

.modal-body {
  padding: 18px;
  overflow-y: auto;
}

.modal-footer {
  padding: 12px 18px;
  border-top: 1px solid var(--border-color);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.full-btn {
  width: 100%;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.08);
  color: #fff;
  font-weight: 600;
  border-radius: 12px;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.btn-danger-outline {
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: var(--danger);
  font-weight: 600;
  border-radius: 12px;
  padding: 10px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

/* GLASS STYLE PICKER */
.glass-style-picker {
  display: flex;
  gap: 8px;
}

.glass-opt-btn {
  flex: 1;
  padding: 8px;
  border-radius: 10px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.glass-opt-btn.active {
  background: var(--primary);
  border-color: var(--primary-hover);
  color: #fff;
}

/* EXACT USERNAME SEARCH BOX */
.exact-search-box {
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 12px;
}

.exact-search-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

/* CHAT SETTINGS & DANGER ACTIONS */
.chat-danger-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 14px;
}

/* WEXBOT MODAL */
.wexbot-brand-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wexbot-desc {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 14px;
}

/* SWITCHES */
.settings-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 12px 14px;
  margin-bottom: 14px;
}

.toggle-label {
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  display: block;
  margin-bottom: 2px;
}

.toggle-desc {
  font-size: 11px;
  color: var(--text-muted);
}

.switch-ui {
  position: relative;
  display: inline-block;
  width: 48px;
  height: 26px;
  flex-shrink: 0;
}

.switch-ui input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider-round {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background-color: #334155;
  transition: 0.3s;
  border-radius: 34px;
}

.slider-round:before {
  position: absolute;
  content: "";
  height: 20px;
  width: 20px;
  left: 3px;
  bottom: 3px;
  background-color: white;
  transition: 0.3s;
  border-radius: 50%;
}

.switch-ui input:checked + .slider-round {
  background-color: var(--primary);
}

.switch-ui input:checked + .slider-round:before {
  transform: translateX(22px);
}

.settings-action-row {
  margin-bottom: 14px;
}

.password-change-box {
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 12px;
}

.password-change-box h4 {
  font-size: 12px;
  margin-bottom: 8px;
  color: var(--text-muted);
  text-transform: uppercase;
}

.profile-avatar-edit-section {
  text-align: center;
  margin-bottom: 16px;
}

.profile-preview-avatar-wrap {
  position: relative;
  width: 80px;
  height: 80px;
  margin: 0 auto 8px;
}

.profile-preview-avatar-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.btn-change-avatar {
  position: absolute;
  bottom: -2px;
  right: -2px;
  width: 28px;
  height: 28px;
  background: var(--primary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.avatar-hint {
  font-size: 11px;
  color: var(--text-dim);
}

/* USER PROFILE MODAL */
.view-profile-card {
  max-width: 360px;
}

.user-profile-details {
  text-align: center;
  padding: 0 20px 20px;
}

.user-big-avatar-box {
  position: relative;
  display: inline-block;
  margin-bottom: 12px;
}

.user-view-glow-wrap {
  position: relative;
  width: 90px;
  height: 90px;
  margin: 0 auto;
  border-radius: 50%;
  padding: 3px;
}

.user-view-glow-wrap img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.user-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 20px;
  padding: 4px 10px;
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 8px;
}

.status-indicator-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #64748b;
}

.status-indicator-dot.online {
  background: var(--success);
}

.view-user-head-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 2px;
}

.view-user-nick {
  font-size: 18px;
  font-weight: 800;
}

.view-user-username {
  font-size: 13px;
  color: var(--primary-hover);
  margin-bottom: 14px;
}

.view-profile-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* BUBBLE CUSTOMIZER */
.customizer-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bubble-live-preview {
  position: relative;
  background: #08090d;
  border: 1px solid var(--border-color);
  border-radius: 14px;
  padding: 14px;
}

.preview-badge {
  position: absolute;
  top: 6px;
  right: 10px;
  font-size: 9px;
  text-transform: uppercase;
  color: var(--text-dim);
  font-weight: 700;
}

.preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.preset-chip {
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 11px;
  color: var(--text-main);
}

.customizer-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.control-row {
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.control-row label {
  font-size: 11px;
  color: var(--text-muted);
}

.control-row input[type="color"] {
  width: 100%;
  height: 32px;
  border: none;
  background: none;
  cursor: pointer;
}

/* WELLTON MODAL */
.wt-balance-banner {
  background: linear-gradient(135deg, #2a1f0a 0%, #161205 100%);
  border: 1px solid rgba(245, 158, 11, 0.3);
  border-radius: 14px;
  padding: 14px 18px;
  margin-bottom: 14px;
}

.banner-lbl {
  font-size: 10px;
  text-transform: uppercase;
  color: #f59e0b;
  font-weight: 700;
}

.banner-sum {
  font-size: 28px;
  font-weight: 800;
  color: #fff;
  margin: 2px 0;
}

.wt-cur {
  color: #f59e0b;
  font-size: 16px;
}

.banner-desc {
  font-size: 11px;
  color: var(--text-muted);
}

.wt-claim-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 10px 14px;
  margin-bottom: 14px;
}

.claim-title {
  font-size: 12px;
  font-weight: 700;
}

.claim-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.btn-gold-claim {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #000;
  font-weight: 700;
  font-size: 11px;
  padding: 8px 14px;
  border-radius: 8px;
}

.wt-nav-tabs {
  display: flex;
  gap: 8px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 14px;
}

.wt-tab-btn {
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  border-bottom: 2px solid transparent;
}

.wt-tab-btn.active {
  color: #f59e0b;
  border-bottom-color: #f59e0b;
}

.wt-tab-content {
  display: none;
}

.wt-tab-content.active {
  display: block;
}

.gifts-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.gift-card {
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 10px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.gift-icon {
  font-size: 28px;
}

.gift-title {
  font-size: 12px;
  font-weight: 700;
}

.gift-price {
  font-size: 11px;
  color: #f59e0b;
  font-weight: 600;
}

.btn-gift-action {
  width: 100%;
  margin-top: 4px;
  padding: 6px 0;
  font-size: 11px;
  font-weight: 600;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
}

.btn-gift-action.equipped {
  background: var(--success);
  color: #fff;
}

/* USER PICK ROW */
.user-select-scroll {
  max-height: 200px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.user-pick-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.03);
  cursor: pointer;
}

.user-pick-row img {
  width: 34px;
  height: 34px;
  border-radius: 50%;
}

.user-pick-nick {
  font-size: 13px;
  font-weight: 600;
}

.user-pick-user {
  font-size: 11px;
  color: var(--text-muted);
}

.chat-type-selector {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}

.type-opt-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: var(--bg-input);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 10px 6px;
  color: var(--text-muted);
}

.type-opt-btn.active {
  border-color: var(--primary);
  background: rgba(123, 44, 191, 0.15);
  color: #fff;
}

.spinner {
  width: 22px;
  height: 22px;
  border: 2px solid rgba(255, 255, 255, 0.1);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-placeholder {
  padding: 24px;
  text-align: center;
  color: var(--text-dim);
  font-size: 13px;
}

/* MOBILE RESPONSIVENESS */
@media (max-width: 768px) {
  .folders-rail {
    display: none !important;
  }

  .mobile-profile-avatar-trigger {
    display: block !important;
  }
  .wt-mobile-btn {
    display: flex !important;
  }

  .mobile-bottom-nav {
    display: flex !important;
    height: 60px;
    background: #0a0b10;
    border-top: 1px solid var(--border-color);
    justify-content: space-around;
    align-items: center;
    padding-bottom: env(safe-area-inset-bottom);
    z-index: 10;
  }

  .m-nav-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    color: var(--text-muted);
    font-size: 10px;
    flex: 1;
    height: 100%;
  }

  .m-nav-btn.active {
    color: var(--primary-hover);
  }

  .sidebar-chats {
    width: 100% !important;
    height: 100%;
  }

  .chat-main {
    display: none;
    width: 100vw;
    height: 100vh;
  }

  .chat-main.mobile-active {
    display: flex !important;
    position: fixed;
    inset: 0;
    z-index: 100;
    background: var(--bg-main);
  }

  .btn-back-mobile {
    display: flex !important;
    margin-right: 4px;
  }

  .chat-composer {
    padding-bottom: max(10px, env(safe-area-inset-bottom));
  }
}
