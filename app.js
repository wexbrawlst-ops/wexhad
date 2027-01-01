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
let typingTimeout = null;
let mediaRecorder = null;
let audioChunks = [];
let voiceTimerInterval = null;

/* --- СИНТЕЗАТОР ЗВУКОВЫХ ЭФФЕКТОВ (Web Audio API) --- */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  if (!myProfile || myProfile.sound_enabled === false) return;
  try {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    if (type === 'send') {
      // Мягкий щелчок отправки сообщения в стиле iOS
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
      // Хрустальный звон стеклянного мессенджера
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
      // Золотой перезвон монет WellTon
      [0, 0.08].forEach((delay, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx 
