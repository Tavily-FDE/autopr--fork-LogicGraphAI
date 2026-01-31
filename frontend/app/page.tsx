'use client';

import { useState, useEffect, useRef } from 'react';
import { Sidebar, ChatSession } from '@/components/sidebar';
import { ChatArea } from '@/components/chat-area';
import { HeroState } from '@/components/hero-state';
import { ThemeToggle } from '@/components/theme-toggle';
// --- NEW: Import Menu icon ---
import { Send, Zap, Layers, Plus, X, FileText, Image as ImageIcon, Menu } from 'lucide-react';

export default function Home() {
  const [isDark, setIsDark] = useState(false);
  
  // --- Sidebar State ---
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  const [isLoading, setIsLoading] = useState(false);
  const [input, setInput] = useState('');
  
  // --- Deep Mode State ---
  const [isDeepMode, setIsDeepMode] = useState(false);

  // --- File Handling State ---
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- STATE: The "Real" Chat History ---
  const [chatHistory, setChatHistory] = useState<ChatSession[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);

  // 1. Load History & Theme on Mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') { 
        setIsDark(true); 
        document.documentElement.classList.add('dark'); 
    }
    const savedChats = localStorage.getItem('chatHistory');
    if (savedChats) {
       try { setChatHistory(JSON.parse(savedChats)); } catch (e) { console.error(e); }
    }

    // --- NEW: Auto-close sidebar on mobile load ---
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setSidebarOpen(false);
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
    document.documentElement.classList.toggle('dark', newVal);
    localStorage.setItem('theme', newVal ? 'dark' : 'light');
  };

  // --- Chat Management Actions ---
  const handleNewChat = () => { 
      setCurrentChatId(null); 
      setSelectedFiles([]); 
      setInput(''); 
  };

  const handleSelectChat = (id: string) => { 
      setCurrentChatId(id); 
      setSelectedFiles([]); 
  };

  const handleDeleteChat = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = chatHistory.filter(c => c.id !== id);
    setChatHistory(updated);
    localStorage.setItem('chatHistory', JSON.stringify(updated));
    if (currentChatId === id) setCurrentChatId(null);
  };

  const handleClearAll = () => {
    if (window.confirm("Are you sure you want to delete all chat history?")) {
        setChatHistory([]);
        localStorage.removeItem('chatHistory');
        setCurrentChatId(null);
        setSelectedFiles([]);
    }
  };

  // --- File Input Handlers ---
  const handlePlusClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (indexToRemove: number) => {
    setSelectedFiles(prev => prev.filter((_, index) => index !== indexToRemove));
  };

  const getFileIcon = (file: File) => {
      if (file.type.startsWith('image/')) return <ImageIcon className="w-3 h-3" />;
      return <FileText className="w-3 h-3" />;
  };

  // --- The Core Logic: Sending & Saving Messages ---
  const handleSendMessage = async (text: string, incomingFiles?: File[]) => {
    // Capture the files to send into a local variable
    const filesToSend = incomingFiles && incomingFiles.length > 0 ? incomingFiles : selectedFiles;

    // Don't send if empty AND no files selected
    if ((!text.trim() && filesToSend.length === 0) || isLoading) return;
    
    // Clear inputs IMMEDIATELY for responsiveness
    setInput('');
    setSelectedFiles([]);
    setIsLoading(true);

    let activeChatId = currentChatId;

    // A. Create NEW chat session if needed
    if (!activeChatId) {
       const now = new Date();
       const day = now.getDate();
       const month = now.toLocaleString('default', { month: 'short' });
       const year = now.getFullYear();
       const suffix = (d: number) => { if (d > 3 && d < 21) return 'th'; switch (d % 10) { case 1: return "st"; case 2: return "nd"; case 3: return "rd"; default: return "th"; } };
       const formattedDate = `${day}${suffix(day)} ${month} ${year}`;

       // Generate title
       let titleText = text;
       if (!titleText.trim() && filesToSend.length > 0) {
           titleText = `File Analysis (${filesToSend.length})`;
       }

       const newId = Date.now().toString();
       const newSession: ChatSession = {
          id: newId,
          title: titleText.length > 30 ? titleText.substring(0, 30) + "..." : titleText,
          date: formattedDate,
          messages: []
       };
       setChatHistory(prev => [newSession, ...prev]);
       setCurrentChatId(newId);
       activeChatId = newId;
    }

    // B. Optimistically add User Message
    let userContent = text;
    if (filesToSend.length > 0) {
        const fileNames = filesToSend.map(f => `[Attached: ${f.name}]`).join('\n');
        userContent = text ? `${text}\n\n${fileNames}` : fileNames;
    }

    const userMsg = { role: 'user', content: userContent };
    
    setChatHistory(prev => prev.map(chat => {
       if (chat.id === activeChatId) {
          return { ...chat, messages: [...chat.messages, userMsg] };
       }
       return chat;
    }));

    try {
      // C. Prepare Backend Payload
      const currentChat = chatHistory.find(c => c.id === activeChatId);
      const prevMessages = currentChat ? currentChat.messages : [];
      const historyForBackend = [...prevMessages, userMsg].map(m => ({ role: m.role, content: m.content }));

      const formData = new FormData();
      formData.append('query', text);
      formData.append('deep_mode', isDeepMode.toString());
      formData.append('history', JSON.stringify(historyForBackend)); 
      
      // Append all selected files
      filesToSend.forEach(file => {
          formData.append('files', file);
      });

      // --- FIX: Use Env Var for Production ---
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
      const res = await fetch(`${apiUrl}/api/investigate`, {
        method: 'POST',
        body: formData, 
      });
      
      const data = await res.json();
      if (data.error) throw new Error(data.error);

      // D. Add Bot Response
      const botMsg = { role: 'assistant', content: data.narrative, data: data };
      setChatHistory(prev => prev.map(chat => chat.id === activeChatId ? { ...chat, messages: [...chat.messages, botMsg] } : chat));

    } catch (err: any) {
       const errorMsg = { role: 'assistant', content: `⚠️ Error: ${err.message || "Connection failed."}` };
       setChatHistory(prev => prev.map(chat => chat.id === activeChatId ? { ...chat, messages: [...chat.messages, errorMsg] } : chat));
    } finally {
      setIsLoading(false);
    }
  };

  const activeMessages = currentChatId ? chatHistory.find(c => c.id === currentChatId)?.messages || [] : [];

  return (
    <div className={`flex h-screen bg-background text-foreground transition-colors duration-300 ${isDark ? 'dark' : ''}`}>
      <Sidebar 
         isOpen={sidebarOpen} 
         setIsOpen={setSidebarOpen} // --- Pass Setter for Mobile ---
         chats={chatHistory} 
         currentChatId={currentChatId}
         onNewChat={handleNewChat}
         onSelectChat={handleSelectChat}
         onDeleteChat={handleDeleteChat}
         onClearAll={handleClearAll}
      />
      
      <div className="flex-1 flex flex-col relative overflow-hidden w-full">
        {/* --- NEW: Mobile Header & Theme Toggle Wrapper --- */}
        <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        </div>

        {/* --- NEW: Mobile Menu Button (Visible only on mobile) --- */}
        <div className="absolute top-4 left-4 z-30 md:hidden">
            <button 
                onClick={() => setSidebarOpen(true)}
                className="p-2 bg-background/80 backdrop-blur-md border border-border rounded-lg shadow-sm hover:bg-secondary transition-colors"
            >
                <Menu className="w-5 h-5 text-foreground" />
            </button>
        </div>

        {!currentChatId ? (
          <HeroState 
             onSendMessage={handleSendMessage} 
             isDeepMode={isDeepMode}
             setIsDeepMode={setIsDeepMode}
          />
        ) : (
          <div className="flex flex-col h-full overflow-hidden">
            <div className="flex-1 min-h-0 relative">
               <ChatArea 
                  messages={activeMessages} 
                  isLoading={isLoading} 
                  isDark={isDark}
                  onSuggestionClick={(query) => handleSendMessage(query)} 
               />
            </div>
            
            {/* Input Container */}
            <div className="p-4 bg-background border-t border-border z-20 flex flex-col gap-2 shrink-0">
               
               {/* File Preview Area */}
               {selectedFiles.length > 0 && (
                 <div className="flex flex-wrap gap-2 px-4">
                    {selectedFiles.map((file, index) => (
                      <div key={index} className="flex items-center gap-2 bg-secondary/50 pl-2 pr-1 py-1 rounded-md text-xs text-muted-foreground animate-in fade-in slide-in-from-bottom-2">
                         {getFileIcon(file)}
                         <span className="truncate max-w-[150px]">{file.name}</span>
                         <button onClick={() => removeFile(index)} className="p-0.5 hover:bg-destructive/20 hover:text-destructive rounded">
                            <X className="w-3 h-3" />
                         </button>
                      </div>
                    ))}
                 </div>
               )}

               {/* Input Bar */}
               <div className={`
                 max-w-4xl w-full mx-auto relative flex items-end gap-2
                 bg-secondary/30 border border-input rounded-3xl p-2 shadow-sm 
                 focus-within:shadow-md focus-within:border-primary/50 transition-all duration-300
               `}>
                  
                  {/* Hidden Input & Trigger Button */}
                  <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileSelect} 
                      className="hidden" 
                      multiple 
                      accept=".pdf,.doc,.docx,.txt,image/*"
                  />

                  <button
                    onClick={handlePlusClick}
                    disabled={isLoading}
                    className={`
                      p-2.5 mb-0.5 rounded-full transition-colors bg-secondary hover:bg-secondary/80 text-muted-foreground
                    `}
                    title="Attach files"
                  >
                    <Plus className="w-4 h-4" />
                  </button>

                  {/* Deep Mode Toggle */}
                  <button
                    onClick={() => setIsDeepMode(!isDeepMode)}
                    className={`
                      flex items-center gap-2 px-3 py-2 mb-0.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all
                      ${isDeepMode ? 'bg-blue-600 text-white shadow-md' : 'bg-transparent text-muted-foreground hover:bg-secondary'}
                    `}
                    title={isDeepMode ? "Deep Search Active" : "Fast Search Active"}
                  >
                    {isDeepMode ? <Layers className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                    <span className="hidden sm:inline">{isDeepMode ? "Deep" : "Fast"}</span>
                  </button>

                  {/* Text Input */}
                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if(e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendMessage(input);
                        }
                    }}
                    placeholder={isDeepMode ? "Ask a complex question..." : "Ask anything..."}
                    className="flex-1 max-h-[200px] min-h-[40px] py-2 bg-transparent border-none focus:outline-none px-2 text-foreground placeholder-muted-foreground text-sm sm:text-base resize-none overflow-y-auto scrollbar-hide"
                    rows={1}
                    onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = 'auto';
                        target.style.height = `${target.scrollHeight}px`;
                    }}
                  />
                  
                  {/* Send Button */}
                  <button 
                     onClick={() => handleSendMessage(input)} 
                     disabled={isLoading || (!input.trim() && selectedFiles.length === 0)}
                     className={`
                       p-2.5 mb-0.5 rounded-full transition-all duration-200
                       ${(isLoading || (!input.trim() && selectedFiles.length === 0))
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