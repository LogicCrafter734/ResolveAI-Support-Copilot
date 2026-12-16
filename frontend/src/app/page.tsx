'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Headphones,
  User,
  ShieldCheck,
  Clock,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  ChevronDown,
  Palette,
  HelpCircle,
  Mic,
  MicOff,
  Volume2,
  Square,
  Globe,
  Paperclip,
  X,
  Sidebar,
  MessageSquare,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  Terminal,
} from 'lucide-react';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

interface SpeechRecognitionEventResult {
  transcript: string;
}

interface SpeechRecognitionEventResultList {
  length: number;
  [index: number]: {
    [index: number]: SpeechRecognitionEventResult;
  };
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionEventResultList;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

interface AttachmentPreview {
  name: string;
  size: string;
  dataUrl: string;
  type: string;
}

interface ChatMessage {
  id: string;
  sender: 'customer' | 'support';
  text: string;
  escalated?: boolean;
  timestamp: string;
  feedback?: 'up' | 'down' | null;
  feedbackTag?: string | null;
  attachment?: AttachmentPreview | null;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  status: 'Active' | 'Resolved' | 'Pending Review';
  messages: ChatMessage[];
}

type ThemeKey = 'cobalt' | 'emerald' | 'sunset' | 'rose' | 'daylight';
type LanguageKey = 'en' | 'hi' | 'hinglish';

const THEMES: Record<
  ThemeKey,
  {
    name: string;
    swatch: string;
    isDark: boolean;
    pageBg: string;
    glow: string;
    headerBg: string;
    sidebarBg: string;
    brandBadge: string;
    userBubble: string;
    botBubble: string;
    avatarCustomer: string;
    avatarBot: string;
    primaryBtn: string;
    accentText: string;
    inputBg: string;
  }
> = {
  cobalt: {
    name: 'Cobalt Midnight',
    swatch: 'bg-blue-500',
    isDark: true,
    pageBg: 'bg-[#090D16] text-slate-100',
    glow: 'bg-gradient-to-r from-blue-600/25 via-cyan-500/15 to-indigo-500/20',
    headerBg: 'border-slate-800/80 bg-[#0D1322]/90',
    sidebarBg: 'border-slate-800/80 bg-[#0B101D]',
    brandBadge: 'bg-blue-500/15 text-blue-400 border-blue-500/25',
    userBubble: 'bg-gradient-to-br from-blue-600 to-indigo-700 border-blue-500 text-white shadow-lg shadow-blue-600/15',
    botBubble: 'bg-[#111827]/95 border-slate-800 text-slate-100 shadow-xl',
    avatarCustomer: 'bg-gradient-to-br from-blue-600 to-indigo-600',
    avatarBot: 'bg-gradient-to-br from-cyan-500 to-blue-600',
    primaryBtn: 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 shadow-blue-600/20',
    accentText: 'text-blue-400',
    inputBg: 'border-slate-800 bg-slate-950 text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:ring-blue-500/20',
  },
  emerald: {
    name: 'Emerald Matrix',
    swatch: 'bg-emerald-500',
    isDark: true,
    pageBg: 'bg-[#07110E] text-emerald-50',
    glow: 'bg-gradient-to-r from-emerald-600/25 via-teal-500/15 to-green-500/20',
    headerBg: 'border-emerald-900/60 bg-[#0B1915]/90',
    sidebarBg: 'border-emerald-900/60 bg-[#081411]',
    brandBadge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    userBubble: 'bg-gradient-to-br from-emerald-600 to-teal-700 border-emerald-500 text-white shadow-lg shadow-emerald-600/15',
    botBubble: 'bg-[#0F1F1A]/95 border-emerald-900/60 text-emerald-50 shadow-xl',
    avatarCustomer: 'bg-gradient-to-br from-emerald-600 to-teal-600',
    avatarBot: 'bg-gradient-to-br from-teal-500 to-emerald-600',
    primaryBtn: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-600/20',
    accentText: 'text-emerald-400',
    inputBg: 'border-emerald-900/70 bg-[#060E0C] text-emerald-50 placeholder:text-emerald-700 focus:border-emerald-500 focus:ring-emerald-500/20',
  },
  sunset: {
    name: 'Amber Sunset',
    swatch: 'bg-amber-500',
    isDark: true,
    pageBg: 'bg-[#130D09] text-orange-50',
    glow: 'bg-gradient-to-r from-amber-600/25 via-orange-500/15 to-rose-500/20',
    headerBg: 'border-amber-900/50 bg-[#1B120C]/90',
    sidebarBg: 'border-amber-900/50 bg-[#160F0A]',
    brandBadge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    userBubble: 'bg-gradient-to-br from-amber-600 to-orange-700 border-amber-500 text-white shadow-lg shadow-amber-600/15',
    botBubble: 'bg-[#211610]/95 border-amber-900/50 text-orange-50 shadow-xl',
    avatarCustomer: 'bg-gradient-to-br from-amber-500 to-orange-600',
    avatarBot: 'bg-gradient-to-br from-orange-500 to-red-500',
    primaryBtn: 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-amber-600/20',
    accentText: 'text-amber-400',
    inputBg: 'border-amber-900/60 bg-[#0F0A07] text-orange-50 placeholder:text-amber-800 focus:border-amber-500 focus:ring-amber-500/20',
  },
  rose: {
    name: 'Crimson Velvet',
    swatch: 'bg-rose-500',
    isDark: true,
    pageBg: 'bg-[#130910] text-rose-50',
    glow: 'bg-gradient-to-r from-rose-600/25 via-pink-500/15 to-fuchsia-500/20',
    headerBg: 'border-rose-900/50 bg-[#1B0D17]/90',
    sidebarBg: 'border-rose-900/50 bg-[#160A13]',
    brandBadge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    userBubble: 'bg-gradient-to-br from-rose-600 to-pink-700 border-rose-500 text-white shadow-lg shadow-rose-600/15',
    botBubble: 'bg-[#22111D]/95 border-rose-900/50 text-rose-50 shadow-xl',
    avatarCustomer: 'bg-gradient-to-br from-rose-500 to-pink-600',
    avatarBot: 'bg-gradient-to-br from-pink-500 to-fuchsia-600',
    primaryBtn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 shadow-rose-600/20',
    accentText: 'text-rose-400',
    inputBg: 'border-rose-900/60 bg-[#0E060C] text-rose-50 placeholder:text-rose-800 focus:border-rose-500 focus:ring-rose-500/20',
  },
  daylight: {
    name: 'Crisp Daylight',
    swatch: 'bg-slate-200 border border-slate-400',
    isDark: false,
    pageBg: 'bg-[#F4F6FA] text-slate-900',
    glow: 'bg-gradient-to-r from-blue-400/20 via-sky-300/20 to-emerald-300/15',
    headerBg: 'border-slate-200/90 bg-white/90',
    sidebarBg: 'border-slate-200 bg-white',
    brandBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    userBubble: 'bg-gradient-to-br from-blue-600 to-indigo-600 border-blue-500 text-white shadow-md',
    botBubble: 'bg-white border-slate-200 text-slate-800 shadow-sm',
    avatarCustomer: 'bg-gradient-to-br from-blue-600 to-indigo-600',
    avatarBot: 'bg-gradient-to-br from-cyan-600 to-teal-600',
    primaryBtn: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-600/15',
    accentText: 'text-blue-600',
    inputBg: 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-blue-600/15',
  },
};

const LANGUAGES: Record<
  LanguageKey,
  {
    label: string;
    short: string;
    speechLocale: string;
    ui: {
      title: string;
      badge: string;
      subtitle: string;
      newChat: string;
      send: string;
      placeholder: string;
      checkingPolicies: string;
      welcome: string;
      privacyNote: string;
      commandHint: string;
      historyTitle: string;
      escalatedTitle: string;
      pendingBadge: string;
      escalatedBody: string;
      connectionError: string;
    };
    topics: { title: string; subtitle: string; query: string }[];
    commands: { cmd: string; title: string; description: string; prompt: string }[];
  }
> = {
  en: {
    label: 'English',
    short: 'EN',
    speechLocale: 'en-IN',
    ui: {
      title: 'Customer Support Center',
      badge: '24/7 Live Help',
      subtitle: 'End-to-end encrypted & privacy protected',
      newChat: 'New Chat',
      send: 'Send',
      placeholder: 'Write your message or type / for quick commands...',
      checkingPolicies: 'Support Copilot is checking policies...',
      welcome:
        'Hello! Welcome to Customer Support.\n\nHow can we help you today? Choose a topic below, attach a receipt/photo, or type "/" for instant commands.',
      privacyNote: 'Do not share sensitive passwords or payment PINs in chat.',
      commandHint: 'Type / for commands • Enter to send',
      historyTitle: 'Past Conversations',
      escalatedTitle: 'Routed to a Specialist',
      pendingBadge: 'Pending Review',
      escalatedBody: 'Your query has been routed to a specialist. Current status: Pending Review.',
      connectionError: 'We are currently unable to connect to our support service. Please try again in a moment.',
    },
    topics: [
      {
        title: 'Returns & Refunds',
        subtitle: 'Check eligibility, return windows, and refund timelines',
        query: 'What is your return policy and how long do refunds take to process?',
      },
      {
        title: 'Shipping & Delivery',
        subtitle: 'Compare standard and express shipping estimates',
        query: 'How long does standard vs. express shipping take?',
      },
      {
        title: 'Subscriptions & Billing',
        subtitle: 'Manage plans, cancellations, and billing cycles',
        query: 'Can I cancel my subscription mid-cycle and how does billing work?',
      },
      {
        title: 'Account & Security',
        subtitle: 'Password resets, security links, and account access',
        query: 'How do I reset my account password if I forgot it?',
      },
    ],
    commands: [
      {
        cmd: '/refund',
        title: 'Request Refund or Return',
        description: 'Check 30-day return eligibility & refund timeline',
        prompt: 'I would like to check my return eligibility and understand how long a refund takes.',
      },
      {
        cmd: '/status',
        title: 'Check Order & Delivery Status',
        description: 'View standard vs. express shipping delivery estimates',
        prompt: 'What are your delivery estimates for standard and express shipping?',
      },
      {
        cmd: '/billing',
        title: 'Subscription & Cancellation',
        description: 'Manage active plans, renewals, and mid-cycle cancellations',
        prompt: 'How do I cancel my subscription mid-cycle and how does billing work?',
      },
      {
        cmd: '/agent',
        title: 'Connect to Human Specialist',
        description: 'Route this conversation directly to a support specialist',
        prompt: 'Please connect me directly to a human customer support specialist for custom assistance.',
      },
    ],
  },
  hi: {
    label: 'हिन्दी (Hindi)',
    short: 'HI',
    speechLocale: 'hi-IN',
    ui: {
      title: 'ग्राहक सहायता केंद्र',
      badge: '24/7 लाइव सहायता',
      subtitle: 'एंड-टू-एंड एन्क्रिप्टेड और गोपनीयता सुरक्षित',
      newChat: 'नई चैट',
      send: 'भेजें',
      placeholder: 'अपना संदेश लिखें या कमांड के लिए / टाइप करें...',
      checkingPolicies: 'सपोर्ट कोपायलट नीतियों की जाँच कर रहा है...',
      welcome:
        'नमस्ते! ग्राहक सहायता केंद्र में आपका स्वागत है।\n\nआज हम आपकी क्या सहायता कर सकते हैं? नीचे कोई विषय चुनें, रसीद/फ़ोटो संलग्न करें, या त्वरित कमांड के लिए "/" टाइप करें।',
      privacyNote: 'चैट में पासवर्ड या भुगतान पिन साझा न करें।',
      commandHint: 'कमांड के लिए / टाइप करें • भेजने के लिए Enter दबाएं',
      historyTitle: 'पिछली बातचीत',
      escalatedTitle: 'विशेषज्ञ को भेजा गया',
      pendingBadge: 'समीक्षा लंबित',
      escalatedBody: 'आपकी क्वेरी एक विशेषज्ञ को भेज दी गई है। वर्तमान स्थिति: समीक्षा लंबित (Pending Review)।',
      connectionError: 'अभी हमारी सहायता सेवा से संपर्क नहीं हो पा रहा है। कृपया कुछ क्षण बाद पुनः प्रयास करें।',
    },
    topics: [
      {
        title: 'रिटर्न और रिफंड',
        subtitle: 'वापसी की पात्रता, समय-सीमा और रिफंड की जानकारी देखें',
        query: 'आपकी वापसी (रिटर्न) नीति क्या है और रिफंड आने में कितना समय लगता है?',
      },
      {
        title: 'शिपिंग और डिलीवरी',
        subtitle: 'स्टैंडर्ड और एक्सप्रेस डिलीवरी के समय की तुलना करें',
        query: 'स्टैंडर्ड और एक्सप्रेस शिपिंग में डिलीवरी के लिए कितना समय लगता है?',
      },
      {
        title: 'सब्सक्रिप्शन और बिलिंग',
        subtitle: 'प्लान, रद्दीकरण और बिलिंग चक्र प्रबंधित करें',
        query: 'क्या मैं बीच में अपना सब्सक्रिप्शन रद्द कर सकता हूँ और बिलिंग कैसे काम करती है?',
      },
      {
        title: 'खाता और सुरक्षा',
        subtitle: 'पासवर्ड रीसेट, सुरक्षा लिंक और खाता एक्सेस',
        query: 'यदि मैं अपना पासवर्ड भूल गया हूँ तो उसे कैसे रीसेट करूँ?',
      },
    ],
    commands: [
      {
        cmd: '/refund',
        title: 'रिफंड या रिटर्न का अनुरोध करें',
        description: '30-दिन की वापसी पात्रता और रिफंड समय-सीमा देखें',
        prompt: 'मैं अपनी वापसी पात्रता और रिफंड में लगने वाले समय के बारे में जानना चाहता हूँ।',
      },
      {
        cmd: '/status',
        title: 'डिलीवरी समय की जाँच करें',
        description: 'स्टैंडर्ड और एक्सप्रेस शिपिंग अनुमान देखें',
        prompt: 'स्टैंडर्ड और एक्सप्रेस शिपिंग के लिए डिलीवरी का अनुमानित समय क्या है?',
      },
      {
        cmd: '/billing',
        title: 'सब्सक्रिप्शन और रद्दीकरण',
        description: 'प्लान, नवीनीकरण और रद्दीकरण नियम प्रबंधित करें',
        prompt: 'मैं अपना सब्सक्रिप्शन कैसे रद्द कर सकता हूँ और बिलिंग कैसे काम करती है?',
      },
      {
        cmd: '/agent',
        title: 'मानव विशेषज्ञ से जुड़ें',
        description: 'इस बातचीत को सीधे सहायता विशेषज्ञ के पास भेजें',
        prompt: 'कृपया मुझे विशेष सहायता के लिए सीधे ग्राहक सहायता विशेषज्ञ से जोड़ें।',
      },
    ],
  },
  hinglish: {
    label: 'Hinglish',
    short: 'HINGLISH',
    speechLocale: 'en-IN',
    ui: {
      title: 'Customer Support Center',
      badge: '24/7 Live Help',
      subtitle: 'End-to-end encrypted & privacy protected',
      newChat: 'New Chat',
      send: 'Send',
      placeholder: 'Apna message likhein ya commands ke liye / type karein...',
      checkingPolicies: 'Support Copilot policies check kar raha hai...',
      welcome:
        'Namaste! Customer Support mein aapka swagat hai.\n\nAaj hum aapki kya help kar sakte hain? Neeche koi topic select karein, receipt/photo attach karein, ya instant commands ke liye "/" type karein.',
      privacyNote: 'Chat mein apna password ya payment PIN share na karein.',
      commandHint: 'Commands ke liye / type karein • Bhejne ke liye Enter dabayein',
      historyTitle: 'Pichli Baatcheet',
      escalatedTitle: 'Specialist ko Forward Kiya Gaya',
      pendingBadge: 'Pending Review',
      escalatedBody: 'Aapki query ek specialist ko bhej di gayi hai. Current status: Pending Review.',
      connectionError: 'Abhi support service se connect nahi ho pa raha hai. Kripya thodi der baad try karein.',
    },
    topics: [
      {
        title: 'Returns & Refunds',
        subtitle: 'Return eligibility, window aur refund timeline check karein',
        query: 'Aapki return policy kya hai aur refund process hone mein kitna time lagta hai?',
      },
      {
        title: 'Shipping & Delivery',
        subtitle: 'Standard aur express shipping delivery time compare karein',
        query: 'Standard aur express shipping mein delivery ke liye kitna time lagta hai?',
      },
      {
        title: 'Subscriptions & Billing',
        subtitle: 'Plans, cancellation aur billing cycles manage karein',
        query: 'Kya main mid-cycle mein subscription cancel kar sakta hoon aur billing kaise kaam karti hai?',
      },
      {
        title: 'Account & Security',
        subtitle: 'Password reset, security links aur account access',
        query: 'Agar main apna account password bhool gaya hoon toh reset kaise karoon?',
      },
    ],
    commands: [
      {
        cmd: '/refund',
        title: 'Refund ya Return Request Karein',
        description: '30-day return eligibility aur refund timeline dekhein',
        prompt: 'Mujhe apni return eligibility check karni hai aur refund mein kitna time lagta hai jaanna hai.',
      },
      {
        cmd: '/status',
        title: 'Delivery Time Check Karein',
        description: 'Standard vs. express shipping estimates dekhein',
        prompt: 'Standard aur express shipping ke delivery estimates kya hain?',
      },
      {
        cmd: '/billing',
        title: 'Subscription & Cancellation',
        description: 'Plans, renewals aur mid-cycle cancellations manage karein',
        prompt: 'Main apna subscription mid-cycle kaise cancel kar sakta hoon?',
      },
      {
        cmd: '/agent',
        title: 'Human Specialist se Connect Karein',
        description: 'Is conversation ko seedhe support specialist ko bhejein',
        prompt: 'Kripya mujhe custom help ke liye human support specialist se connect karein.',
      },
    ],
  },
};

const FEEDBACK_TAGS = ['Helpful', 'Accurate', 'Fast', 'Needs Human'];

export default function CustomerSupportPage() {
  const [language, setLanguage] = useState<LanguageKey>('en');
  const [activeTheme, setActiveTheme] = useState<ThemeKey>('cobalt');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('session_default');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'support',
      text: LANGUAGES.en.ui.welcome,
      timestamp: 'Online',
    },
  ]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  const [attachment, setAttachment] = useState<AttachmentPreview | null>(null);
  const [selectedSlashIndex, setSelectedSlashIndex] = useState(0);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTagPickerId, setActiveTagPickerId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const theme = THEMES[activeTheme];
  const langConfig = LANGUAGES[language];

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    const newId = `user_${Math.floor(1000 + Math.random() * 9000)}`;
    setCurrentSessionId(newId);

    try {
      const saved = window.localStorage.getItem('copilot_customer_sessions');
      if (saved) {
        const parsed: ChatSession[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (messages.length <= 1) return;
    const firstUserMsg = messages.find((m) => m.sender === 'customer');
    const lastMsg = messages[messages.length - 1];
    const derivedTitle = firstUserMsg
      ? firstUserMsg.text.slice(0, 36) + (firstUserMsg.text.length > 36 ? '...' : '')
      : 'Support Inquiry';
    const derivedStatus: ChatSession['status'] = lastMsg?.escalated
      ? 'Pending Review'
      : 'Resolved';

    setSessions((prev) => {
      const existingIdx = prev.findIndex((s) => s.id === currentSessionId);
      const updatedSession: ChatSession = {
        id: currentSessionId,
        title: derivedTitle,
        updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: derivedStatus,
        messages,
      };
      const next =
        existingIdx >= 0
          ? prev.map((s, idx) => (idx === existingIdx ? updatedSession : s))
          : [updatedSession, ...prev].slice(0, 15);
      try {
        window.localStorage.setItem('copilot_customer_sessions', JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, [messages, currentSessionId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setThemeMenuOpen(false);
      }
      if (langMenuRef.current && !langMenuRef.current.contains(event.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, isStreaming]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Switch language and immediately update the starting welcome bubble
  const handleSelectLanguage = (key: LanguageKey) => {
    setLanguage(key);
    setLangMenuOpen(false);
    setMessages((prev) =>
      prev.map((m, idx) =>
        idx === 0 && m.id.startsWith('welcome')
          ? { ...m, text: LANGUAGES[key].ui.welcome }
          : m
      )
    );
    showToast(`Language switched to ${LANGUAGES[key].label}`);
  };

  const toggleVoiceInput = () => {
    if (typeof window === 'undefined') return;
    const speechWindow = window as WindowWithSpeech;
    const SpeechRecognitionCtor =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      showToast('Voice input is not supported in this browser.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = langConfig.speechLocale;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInputQuery(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
      showToast('Microphone access denied or unavailable.');
    };

    recognition.onend = () => {
      setIsListening(false);
      inputRef.current?.focus();
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleSpeakMessage = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Text-to-speech is not supported in this browser.');
      return;
    }

    if (speakingMessageId === id) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langConfig.speechLocale;
    utterance.rate = 1.02;

    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Please select a file smaller than 5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      setAttachment({
        name: file.name,
        size: sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
        dataUrl: reader.result as string,
        type: file.type,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const streamResponseTokens = async (
    msgId: string,
    fullText: string,
    escalated: boolean
  ) => {
    const words = fullText.split(' ');
    setIsStreaming(true);

    setMessages((prev) => [
      ...prev,
      {
        id: msgId,
        sender: 'support',
        text: '',
        escalated,
        timestamp: getCurrentTime(),
        feedback: null,
        feedbackTag: null,
      },
    ]);

    let currentText = '';
    for (let i = 0; i < words.length; i++) {
      currentText += (i === 0 ? '' : ' ') + words[i];
      const snapshot = currentText;
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, text: snapshot } : m))
      );
      await new Promise((resolve) => setTimeout(resolve, 22));
    }

    setIsStreaming(false);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleFeedbackVote = (id: string, vote: 'up' | 'down') => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, feedback: m.feedback === vote ? null : vote } : m
      )
    );
    setActiveTagPickerId(id);
    showToast('Thanks! Your feedback improves our support memory.');
  };

  const handleSelectFeedbackTag = (id: string, tag: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, feedbackTag: tag } : m))
    );
    setActiveTagPickerId(null);
    showToast(`Tagged as "${tag}" — logged to support memory.`);
  };

  const handleNewConversation = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
    }
    const freshId = `user_${Math.floor(1000 + Math.random() * 9000)}`;
    setCurrentSessionId(freshId);
    setAttachment(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'support',
        text: langConfig.ui.welcome,
        timestamp: getCurrentTime(),
      },
    ]);
  };

  const handleLoadSession = (session: ChatSession) => {
    setCurrentSessionId(session.id);
    setMessages(session.messages);
    setSidebarOpen(false);
  };

  const handleDeleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== id);
      try {
        window.localStorage.setItem('copilot_customer_sessions', JSON.stringify(filtered));
      } catch {
        // Ignore
      }
      return filtered;
    });
    if (id === currentSessionId) {
      handleNewConversation();
    }
  };

  const submitQuery = async (queryText: string) => {
    const trimmed = queryText.trim();
    if ((!trimmed && !attachment) || loading || isStreaming) return;

    const displayQuery =
      trimmed || (attachment ? `Attached file: ${attachment.name}` : '');
    const currentAttachment = attachment;

    const userMessage: ChatMessage = {
      id: `cust-${Date.now()}`,
      sender: 'customer',
      text: displayQuery,
      attachment: currentAttachment,
      timestamp: getCurrentTime(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputQuery('');
    setAttachment(null);
    setLoading(true);

    const attachmentNote = currentAttachment
      ? ` [Customer attached screenshot/receipt: ${currentAttachment.name}]`
      : '';

    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets/create/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_id: currentSessionId,
          query: `${displayQuery}${attachmentNote}`,
          language: language,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      setLoading(false);

      await streamResponseTokens(
        data.ticket_id || `sup-${Date.now()}`,
        data.response,
        Boolean(data.escalated)
      );
    } catch (err) {
      console.error('Support request failed:', err);
      setLoading(false);
      await streamResponseTokens(
        `err-${Date.now()}`,
        langConfig.ui.connectionError,
        false
      );
    }
  };

  const filteredSlashCommands = inputQuery.startsWith('/')
    ? langConfig.commands.filter(
        (c) =>
          c.cmd.toLowerCase().includes(inputQuery.toLowerCase()) ||
          c.title.toLowerCase().includes(inputQuery.toLowerCase())
      )
    : [];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredSlashCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSlashIndex((prev) => (prev + 1) % filteredSlashCommands.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSlashIndex(
          (prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = filteredSlashCommands[selectedSlashIndex];
        if (chosen) {
          setInputQuery(chosen.prompt);
          setSelectedSlashIndex(0);
        }
      } else if (e.key === 'Escape') {
        setInputQuery('');
      }
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (filteredSlashCommands.length > 0) {
      const chosen = filteredSlashCommands[selectedSlashIndex];
      if (chosen) {
        setInputQuery(chosen.prompt);
        return;
      }
    }
    submitQuery(inputQuery);
  };

  return (
    <div
      className={`relative flex h-screen overflow-hidden font-sans transition-colors duration-300 ${theme.pageBg}`}
    >
      {/* Subtle Ambient Top Glow */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-64 blur-3xl opacity-35 transition-all duration-500 ${theme.glow}`}
      />

      {/* Micro-Feedback Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 flex items-center space-x-2 rounded-full border border-emerald-500/30 bg-slate-900/95 px-4 py-2 text-xs font-medium text-emerald-300 shadow-2xl backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Collapsible Persistent Session Sidebar */}
      <aside
        className={`relative z-30 flex flex-col border-r transition-all duration-300 overflow-hidden shrink-0 ${
          theme.sidebarBg
        } ${sidebarOpen ? 'w-72' : 'w-0 border-r-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-inherit px-4 shrink-0">
          <span className="text-xs font-bold uppercase tracking-wider opacity-75">
            {langConfig.ui.historyTitle}
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 opacity-70 hover:opacity-100 hover:bg-white/10 transition cursor-pointer"
            title="Close History"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3 shrink-0">
          <button
            type="button"
            onClick={handleNewConversation}
            className={`flex w-full items-center justify-center space-x-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white shadow transition cursor-pointer ${theme.primaryBtn}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{langConfig.ui.newChat}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5">
          {sessions.length === 0 ? (
            <div className="py-10 text-center text-xs opacity-50 px-4">
              Your past support conversations and resolved tickets will appear here.
            </div>
          ) : (
            sessions.map((sess) => {
              const isCurrent = sess.id === currentSessionId;
              return (
                <div
                  key={sess.id}
                  onClick={() => handleLoadSession(sess)}
                  className={`group flex items-start justify-between rounded-xl p-3 text-xs transition cursor-pointer border ${
                    isCurrent
                      ? theme.isDark
                        ? 'bg-white/10 border-white/15 font-medium'
                        : 'bg-slate-100 border-slate-300 font-medium'
                      : 'border-transparent hover:bg-white/5'
                  }`}
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center space-x-1.5 mb-1">
                      <MessageSquare className={`h-3.5 w-3.5 shrink-0 ${theme.accentText}`} />
                      <p className="truncate font-semibold">{sess.title}</p>
                    </div>
                    <div className="flex items-center space-x-2 text-[10px] opacity-65">
                      <span>{sess.updatedAt}</span>
                      <span>•</span>
                      <span
                        className={
                          sess.status === 'Pending Review'
                            ? 'text-amber-400 font-semibold'
                            : 'text-emerald-400'
                        }
                      >
                        {sess.status}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(e, sess.id)}
                    title="Delete thread"
                    className="opacity-0 group-hover:opacity-70 hover:!opacity-100 p-1 rounded hover:text-rose-400 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Clean Customer Support Header */}
        <header
          className={`relative z-20 border-b px-4 py-3.5 md:px-8 backdrop-blur-xl transition-colors duration-300 ${theme.headerBg}`}
        >
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              {/* Sidebar Toggle Button */}
              <button
                type="button"
                onClick={() => setSidebarOpen((prev) => !prev)}
                title="Conversation History"
                className={`rounded-xl border p-2.5 transition cursor-pointer ${
                  theme.isDark
                    ? 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Sidebar className="h-4 w-4" />
              </button>

              <div
                className={`relative flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg transition-all ${theme.avatarBot}`}
              >
                <Headphones className="h-5 w-5" />
                <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-slate-900" />
              </div>

              <div>
                <div className="flex items-center space-x-2">
                  <h1 className="text-base font-bold tracking-tight">
                    {langConfig.ui.title}
                  </h1>
                  <span
                    className={`hidden sm:inline-flex items-center space-x-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${theme.brandBadge}`}
                  >
                    <span>{langConfig.ui.badge}</span>
                  </span>
                </div>
                <p
                  className={`mt-0.5 flex items-center space-x-1.5 text-xs ${
                    theme.isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">{langConfig.ui.subtitle}</span>
                </p>
              </div>
            </div>

            {/* Right Controls: Language Selector, Theme Dropdown & New Chat */}
            <div className="flex items-center space-x-2">
              {/* Multilingual Selector */}
              <div className="relative" ref={langMenuRef}>
                <button
                  type="button"
                  onClick={() => setLangMenuOpen((prev) => !prev)}
                  className={`flex items-center space-x-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                    theme.isDark
                      ? 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  title="Select Language"
                >
                  <Globe className={`h-3.5 w-3.5 ${theme.accentText}`} />
                  <span>{langConfig.short}</span>
                  <ChevronDown
                    className={`h-3 w-3 opacity-70 transition-transform ${
                      langMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {langMenuOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-44 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-xl z-50 ${
                      theme.isDark
                        ? 'border-white/15 bg-slate-900/95 text-slate-100'
                        : 'border-slate-200 bg-white/95 text-slate-800'
                    }`}
                  >
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-50">
                      Language
                    </div>
                    {(Object.keys(LANGUAGES) as LanguageKey[]).map((key) => {
                      const item = LANGUAGES[key];
                      const isSelected = language === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleSelectLanguage(key)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                            isSelected
                              ? theme.isDark
                                ? 'bg-white/10 font-semibold'
                                : 'bg-slate-100 font-semibold'
                              : theme.isDark
                              ? 'hover:bg-white/5'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <span>{item.label}</span>
                          {isSelected && <Check className={`h-3.5 w-3.5 ${theme.accentText}`} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Theme Dropdown */}
              <div className="relative" ref={themeMenuRef}>
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((prev) => !prev)}
                  className={`flex items-center space-x-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                    theme.isDark
                      ? 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  title="Appearance"
                >
                  <Palette className={`h-3.5 w-3.5 ${theme.accentText}`} />
                  <span className="hidden md:inline">Theme</span>
                  <ChevronDown
                    className={`h-3 w-3 opacity-70 transition-transform ${
                      themeMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {themeMenuOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-48 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-xl z-50 ${
                      theme.isDark
                        ? 'border-white/15 bg-slate-900/95 text-slate-100'
                        : 'border-slate-200 bg-white/95 text-slate-800'
                    }`}
                  >
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-50">
                      Appearance
                    </div>
                    {(Object.keys(THEMES) as ThemeKey[]).map((key) => {
                      const item = THEMES[key];
                      const isSelected = activeTheme === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setActiveTheme(key);
                            setThemeMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                            isSelected
                              ? theme.isDark
                                ? 'bg-white/10 font-semibold'
                                : 'bg-slate-100 font-semibold'
                              : theme.isDark
                              ? 'hover:bg-white/5'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center space-x-2.5">
                            <span className={`h-3 w-3 rounded-full ${item.swatch}`} />
                            <span>{item.name}</span>
                          </span>
                          {isSelected && <Check className={`h-3.5 w-3.5 ${theme.accentText}`} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleNewConversation}
                title={langConfig.ui.newChat}
                className={`flex items-center space-x-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                  theme.isDark
                    ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{langConfig.ui.newChat}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Chat Feed */}
        <main className="relative z-10 flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Localized Quick Help Topic Cards */}
            {messages.length <= 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                {langConfig.topics.map((topic, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setInputQuery(topic.query);
                      inputRef.current?.focus();
                    }}
                    className={`group text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                      theme.isDark
                        ? `${theme.botBubble} hover:border-white/25 hover:scale-[1.01]`
                        : 'border-slate-200 bg-white hover:border-blue-400 hover:shadow-md'
                    }`}
                  >
                    <div className="flex items-center space-x-2 mb-1">
                      <HelpCircle className={`h-4 w-4 ${theme.accentText}`} />
                      <span className="text-xs font-bold tracking-tight">
                        {topic.title}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-relaxed ${
                        theme.isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      {topic.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {/* Messages */}
            {messages.map((msg) => {
              const isCustomer = msg.sender === 'customer';
              const isSpeaking = speakingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`flex max-w-xl items-start space-x-3 ${
                      isCustomer ? 'flex-row-reverse space-x-reverse' : 'flex-row'
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                        isCustomer ? theme.avatarCustomer : theme.avatarBot
                      }`}
                    >
                      {isCustomer ? (
                        <User className="h-4 w-4" />
                      ) : (
                        <Headphones className="h-4 w-4" />
                      )}
                    </div>

                    {/* Message Bubble */}
                    <div
                      className={`rounded-2xl px-5 py-4 border transition-all ${
                        isCustomer
                          ? `${theme.userBubble} rounded-tr-xs`
                          : `${theme.botBubble} rounded-tl-xs`
                      }`}
                    >
                      {/* Localized Specialist Routing Banner */}
                      {!isCustomer && msg.escalated && (
                        <div
                          className={`mb-3.5 rounded-xl p-3.5 text-xs border ${
                            theme.isDark
                              ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="flex items-center space-x-1.5 font-bold text-amber-400">
                              <Clock className="h-4 w-4" />
                              <span>{langConfig.ui.escalatedTitle}</span>
                            </span>
                            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                              {langConfig.ui.pendingBadge}
                            </span>
                          </div>
                          <p className={theme.isDark ? 'text-amber-100/85' : 'text-amber-800'}>
                            {langConfig.ui.escalatedBody}
                          </p>
                        </div>
                      )}

                      {/* Attached Image / Receipt Preview */}
                      {msg.attachment && (
                        <div className="mb-3 overflow-hidden rounded-xl border border-white/20 bg-black/20">
                          {msg.attachment.type.startsWith('image/') ? (
                            <img
                              src={msg.attachment.dataUrl}
                              alt={msg.attachment.name}
                              className="max-h-48 w-full object-cover"
                            />
                          ) : (
                            <div className="flex items-center space-x-2 p-3 text-xs">
                              <ImageIcon className="h-4 w-4" />
                              <span>{msg.attachment.name}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between px-3 py-1.5 text-[10px] bg-black/30">
                            <span className="truncate">{msg.attachment.name}</span>
                            <span className="opacity-75">{msg.attachment.size}</span>
                          </div>
                        </div>
                      )}

                      {/* Message Body */}
                      <div className="whitespace-pre-wrap text-sm leading-relaxed">
                        {msg.text}
                      </div>

                      {/* 1-Click Micro-Feedback Tag Selector */}
                      {!isCustomer && activeTagPickerId === msg.id && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-white/10">
                          <span className="text-[10px] opacity-60 mr-1">Tag response:</span>
                          {FEEDBACK_TAGS.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => handleSelectFeedbackTag(msg.id, tag)}
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium border transition cursor-pointer ${
                                msg.feedbackTag === tag
                                  ? theme.brandBadge
                                  : theme.isDark
                                  ? 'border-white/15 bg-white/5 hover:bg-white/10'
                                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                              }`}
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Footer: Timestamp, TTS Speaker, Feedback & Copy */}
                      <div
                        className={`mt-3 flex items-center justify-between text-[10px] ${
                          isCustomer ? 'text-white/75' : 'opacity-65'
                        }`}
                      >
                        <div className="flex items-center space-x-2">
                          <span>{msg.timestamp}</span>
                          {msg.feedbackTag && (
                            <span className={`rounded px-1.5 py-0.5 font-medium ${theme.brandBadge}`}>
                              {msg.feedbackTag}
                            </span>
                          )}
                        </div>

                        {!isCustomer && !msg.id.startsWith('welcome') && msg.text && (
                          <div className="flex items-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleFeedbackVote(msg.id, 'up')}
                              title="Helpful"
                              className={`p-1 rounded transition cursor-pointer ${
                                msg.feedback === 'up'
                                  ? 'text-emerald-400 bg-emerald-500/15'
                                  : 'hover:bg-white/10'
                              }`}
                            >
                              <ThumbsUp className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleFeedbackVote(msg.id, 'down')}
                              title="Not helpful"
                              className={`p-1 rounded transition cursor-pointer ${
                                msg.feedback === 'down'
                                  ? 'text-rose-400 bg-rose-500/15'
                                  : 'hover:bg-white/10'
                              }`}
                            >
                              <ThumbsDown className="h-3 w-3" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(msg.id, msg.text)}
                              title={isSpeaking ? 'Stop reading aloud' : 'Read response aloud'}
                              className={`flex items-center space-x-1 px-1.5 py-0.5 rounded transition cursor-pointer ${
                                isSpeaking
                                  ? 'text-emerald-400 bg-emerald-500/15'
                                  : 'hover:bg-white/10'
                              }`}
                            >
                              {isSpeaking ? (
                                <>
                                  <Square className="h-3 w-3 fill-current" />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <Volume2 className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              title="Copy message"
                              className="flex items-center space-x-1 px-1.5 py-0.5 rounded hover:bg-white/10 transition cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-400" />
                                  <span className="text-emerald-400">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Structured Skeleton Loader while checking policies */}
            {loading && (
              <div className="flex items-start space-x-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${theme.avatarBot}`}
                >
                  <Headphones className="h-4 w-4 animate-pulse" />
                </div>
                <div
                  className={`w-full max-w-md rounded-2xl rounded-tl-xs px-5 py-4 border space-y-3 ${theme.botBubble}`}
                >
                  <div className="flex items-center space-x-2 text-xs font-medium">
                    <Sparkles className={`h-3.5 w-3.5 animate-spin ${theme.accentText}`} />
                    <span>{langConfig.ui.checkingPolicies}</span>
                  </div>
                  <div className="space-y-2 animate-pulse">
                    <div className="h-2.5 w-5/6 rounded-full bg-current opacity-15" />
                    <div className="h-2.5 w-4/6 rounded-full bg-current opacity-10" />
                    <div className="h-2.5 w-3/6 rounded-full bg-current opacity-10" />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Bottom Message Input Dock */}
        <footer
          className={`relative z-20 border-t px-4 py-4 md:px-8 backdrop-blur-xl transition-colors duration-300 ${theme.headerBg}`}
        >
          <div className="mx-auto max-w-3xl space-y-2.5 relative">
            {/* Localized Slash Command Autocomplete Popover */}
            {filteredSlashCommands.length > 0 && (
              <div
                className={`absolute bottom-full left-0 right-0 mb-2 rounded-2xl border p-1.5 shadow-2xl backdrop-blur-xl z-40 ${
                  theme.isDark
                    ? 'border-white/15 bg-slate-900/95 text-slate-100'
                    : 'border-slate-200 bg-white/95 text-slate-800'
                }`}
              >
                <div className="flex items-center space-x-1.5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-55">
                  <Terminal className="h-3 w-3" />
                  <span>Quick Workflow Commands</span>
                </div>
                {filteredSlashCommands.map((item, idx) => (
                  <button
                    key={item.cmd}
                    type="button"
                    onClick={() => {
                      setInputQuery(item.prompt);
                      inputRef.current?.focus();
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition cursor-pointer ${
                      idx === selectedSlashIndex
                        ? theme.isDark
                          ? 'bg-white/10'
                          : 'bg-slate-100'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="font-semibold flex items-center space-x-2">
                        <span className={`font-mono ${theme.accentText}`}>{item.cmd}</span>
                        <span>— {item.title}</span>
                      </div>
                      <p className="text-[11px] opacity-65 mt-0.5">{item.description}</p>
                    </div>
                    <span className="text-[10px] opacity-50 font-mono">Enter</span>
                  </button>
                ))}
              </div>
            )}

            {/* Selected Attachment Preview Pill */}
            {attachment && (
              <div
                className={`inline-flex items-center space-x-2.5 rounded-xl border px-3 py-2 text-xs ${
                  theme.isDark
                    ? 'border-white/15 bg-white/5 text-slate-200'
                    : 'border-slate-200 bg-slate-100 text-slate-800'
                }`}
              >
                {attachment.type.startsWith('image/') ? (
                  <img
                    src={attachment.dataUrl}
                    alt="Preview"
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <ImageIcon className={`h-4 w-4 ${theme.accentText}`} />
                )}
                <div className="max-w-[200px]">
                  <p className="truncate font-medium">{attachment.name}</p>
                  <p className="text-[10px] opacity-60">{attachment.size}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="rounded-lg p-1 opacity-70 hover:opacity-100 hover:bg-white/10 transition cursor-pointer"
                  title="Remove attachment"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Input Bar */}
            <form onSubmit={handleFormSubmit} className="flex items-center space-x-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || isStreaming}
                title="Attach screenshot or receipt"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition cursor-pointer disabled:opacity-40 ${
                  theme.isDark
                    ? 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Paperclip className="h-4 w-4" />
              </button>

              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputQuery}
                  onChange={(e) => {
                    setInputQuery(e.target.value);
                    setSelectedSlashIndex(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    isListening ? 'Listening... speak now' : langConfig.ui.placeholder
                  }
                  disabled={loading || isStreaming}
                  className={`w-full rounded-2xl border pl-4 pr-12 py-3.5 text-sm transition focus:outline-none focus:ring-2 disabled:opacity-50 ${theme.inputBg}`}
                />

                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={loading || isStreaming}
                  title={isListening ? 'Stop listening' : 'Speak your query'}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl p-2 transition cursor-pointer ${
                    isListening
                      ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                      : 'opacity-65 hover:opacity-100 hover:bg-white/10'
                  }`}
                >
                  {isListening ? (
                    <MicOff className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || isStreaming || (!inputQuery.trim() && !attachment)}
                className={`flex items-center space-x-2 rounded-2xl px-6 py-3.5 text-sm font-semibold text-white shadow-lg active:scale-95 disabled:opacity-40 transition cursor-pointer ${theme.primaryBtn}`}
              >
                <span>{langConfig.ui.send}</span>
                <Send className="h-4 w-4" />
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] opacity-55 px-1">
              <span>{langConfig.ui.privacyNote}</span>
              <span className="hidden sm:inline">{langConfig.ui.commandHint}</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}