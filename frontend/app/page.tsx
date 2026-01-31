'use client';

import { useState, useEffect } from 'react';
import { Sidebar, ChatSession } from '@/components/sidebar';
import { ChatArea } from '@/components/chat-area';
import { HeroState } from '@/components/hero-state';
import { ThemeToggle } from '@/components/theme-toggle';
import { Send, Zap, Layers } from 'lucide-react'; // <--- Imported new icons

export default function Home() {
  const [isDark, setIsDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [input, setInput] = useState('');
  
  // --- NEW: Deep Mode State ---
  const [isDeepMode, setIsDeepMode] = useState(false);

  // --- STATE: The "Real" Chat History ---
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // 1. Load History & Theme on Mount
  useEffect(() => {
    // Load Theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') { 
        setIsDark(true); 
        document.documentElement.classList.add('dark'); 
    }

    // Load Chats
    const savedChats = localStorage.getItem('chatHistory');
    if (savedChats) {
       try {
          const parsed = JSON.parse(savedChats);
          setChatHistory(parsed);
       } catch (e) {
          console.error("Failed to load chats", e);
       }
    }
  }, []);

  // 2. Save History whenever it changes
  useEffect(() => {
     if (chatHistory.length > 0) {
        localStorage.setItem('chatHistory', JSON.stringify(chatHistory));
     }
  }, [chatHistory]);

  const toggleTheme = () => {
    const newVal = !isDark;
    setIsDark(newVal);
    if (newVal) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  // --- Chat Management Actions ---

  const handleNewChat = () => {
    setCurrentChatId(null); // Go to Hero State
  };

  const handleSelectChat = (id: string) => {
    setCurrentChatId(id);
  };

  const handleDeleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering selectChat
    const updated = chatHistory.filter(c => c.id !== id);
    setChatHistory(updated);
    localStorage.setItem('chatHistory', JSON.stringify(updated)); // Force save immediately
    if (currentChatId === id) setCurrentChatId(null);
  };

  // --- Handle Clear All History ---
  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to delete all chat history?")) {
        setChatHistory([]);
        localStorage.removeItem('chatHistory');
        setCurrentChatId(null);
    }
  };

  // --- The Core Logic: Sending & Saving Messages ---
  
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;
    setIsLoading(true);

    let activeChatId = currentChatId;

    // A. If we are in "Hero Mode", create a NEW chat session first
    if (!activeChatId) {
       // --- NEW: Custom Date Formatting ---
       const now = new Date();
       const day = now.getDate();
       const month = now.toLocaleString('default', { month: 'short' });
       const year = now.getFullYear();
       
       const suffix = (d: number) => {
         if (d > 3 && d < 21) return 'th';
         switch (d % 10) {
           case 1: return "st";
           case 2: return "nd";
           case 3: return "rd";
           default: return "th";
         }
       };
       const formattedDate = `${day}${suffix(day)} ${month} ${year}`;

       const newId = Date.now().toString();
       const newSession: ChatSession = {
          id: newId,
          title: text.length > 30 ? text.substring(0, 30) + "..." : text, // Auto-title
          date: formattedDate, // <--- Using the pretty date
          messages: []
       };
       // Add to history immediately
       setChatHistory(prev => [newSession, ...prev]);
       setCurrentChatId(newId);
       activeChatId = newId;
    }

    // B. Optimistically add User Message to the active chat
    const userMsg = { role: 'user', content: text };
    
    setChatHistory(prev => prev.map(chat => {
       if (chat.id === activeChatId) {
          return { ...chat, messages: [...chat.messages, userMsg] };
       }
       return chat;
    }));

    try {
      // C. Call Backend
      // We need to fetch the *latest* messages for context (including the one we just added)
      const currentChat = chatHistory.find(c => c.id === activeChatId);
      const prevMessages = currentChat ? currentChat.messages : [];
      const historyForBackend = [...prevMessages, userMsg].map(m => ({ role: m.role, content: m.content }));

      const res = await fetch('http://localhost:8000/api/investigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          query: text, 
          history: historyForBackend,
          deep_mode: isDeepMode // <--- NEW: Connected to backend
        }),
      });
      
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      // D. Add Bot Response to the active chat
      const botMsg = { 
        role: 'assistant', 
        content: data.narrative, 
        data: data 
      };

      setChatHistory(prev => prev.map(chat => {
        if (chat.id === activeChatId) {
           return { ...chat, messages: [...chat.messages, botMsg] };
        }
        return chat;
     }));

    } catch (err: any) {
       // Error State
       const errorMsg = { role: 'assistant', content: `⚠️ Error: ${err.message || "Connection failed."}` };
       setChatHistory(prev => prev.map(chat => {
          if (chat.id === activeChatId) {
             return { ...chat, messages: [...chat.messages, errorMsg] };
          }
          return chat;
       }));
    } finally {
      setIsLoading(false);
    }
  };

  // Helper: Get messages for the current view
  const activeMessages = currentChatId 
     ? chatHistory.find(c => c.id === currentChatId)?.messages || [] 
     : [];

  return (
    <div className={`flex h-screen bg-background text-foreground transition-colors duration-300 ${isDark ? 'dark' : ''}`}>
      
      <Sidebar 
         isOpen={sidebarOpen} 
         chats={chatHistory} 
         currentChatId={currentChatId}
         onNewChat={handleNewChat}
         onSelectChat={handleSelectChat}
         onDeleteChat={handleDeleteChat}
         onClearAll={handleClearAll}
      />
      
      <div className="flex-1 flex flex-col relative overflow-hidden">
        <ThemeToggle isDark={isDark} onToggle={toggleTheme} />

        {!currentChatId ? (
          <HeroState onSendMessage={handleSendMessage} />
        ) : (
          <div className="flex flex-col h-full">
            <ChatArea 
                messages={activeMessages} 
                isLoading={isLoading} 
                isDark={isDark} 
            />
            
            {/* Input Bar with Deep Search Toggle */}
            <div className="p-4 bg-background border-t border-border z-20">
               <div className={`
                 max-w-4xl mx-auto relative flex items-center gap-2
                 bg-secondary/30 border border-input rounded-3xl p-2 shadow-sm 
                 focus-within:shadow-md focus-within:border-primary/50 transition-all duration-300
               `}>
                  
                  {/* NEW: Toggle Button */}
                  <button
                    onClick={() => setIsDeepMode(!isDeepMode)}
                    className={`
                      flex items-center gap-2 px-3 py-2 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all
                      ${isDeepMode 
                        ? 'bg-blue-600 text-white shadow-md' 
                        : 'bg-transparent text-muted-foreground hover:bg-secondary'}
                    `}
                    title={isDeepMode ? "Deep Search Active" : "Fast Search Active"}
                  >
                    {isDeepMode ? <Layers className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                    <span className="hidden sm:inline">{isDeepMode ? "Deep" : "Fast"}</span>
                  </button>

                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (handleSendMessage(input), setInput(''))}
                    placeholder={isDeepMode ? "Ask a complex question..." : "Ask anything..."}
                    className="flex-1 bg-transparent border-none focus:outline-none px-2 text-foreground placeholder-muted-foreground text-sm sm:text-base"
                  />
                  
                  <button 
                     onClick={() => (handleSendMessage(input), setInput(''))} 
                     disabled={!input.trim() || isLoading}
                     className={`
                       p-2.5 rounded-full transition-all duration-200
                       ${!input.trim() || isLoading 
                          ? 'bg-muted text-muted-foreground opacity-50 cursor-not-allowed' 
                          : 'bg-primary text-primary-foreground hover:scale-105 shadow-md'}
                     `}
                  >
                    <Send className="w-4 h-4" />
                  </button>
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}