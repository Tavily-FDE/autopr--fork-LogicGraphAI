'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Plus, MessageSquare, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export interface ChatSession {
  id: string;
  title: string;
  date: string;
  messages: any[];
}

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void; // Added setter for mobile close logic
  chats: ChatSession[];
  currentChatId: string | null;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string, e: React.MouseEvent) => void;
  onClearAll: () => void;
}

export function Sidebar({ 
  isOpen, 
  setIsOpen,
  chats, 
  currentChatId, 
  onNewChat, 
  onSelectChat, 
  onDeleteChat,
  onClearAll 
}: SidebarProps) {
  const [isMobile, setIsMobile] = useState(false);

  // Detect screen size to handle mobile state
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Define sidebar classes based on mobile/desktop state
  const sidebarClasses = `
    flex flex-col h-full bg-card border-r border-border transition-all duration-300 ease-in-out z-40
    ${isMobile ? 'fixed inset-y-0 left-0 w-[280px] shadow-2xl' : 'relative w-64'}
    ${!isOpen && !isMobile ? 'hidden' : ''} 
    ${!isOpen && isMobile ? '-translate-x-full' : 'translate-x-0'}
  `;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <AnimatePresence>
        {isMobile && isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-30 md:hidden"
          />
        )}
      </AnimatePresence>

      <div className={sidebarClasses}>
        {/* Header (Logo + Mobile Close) */}
        <div className="p-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-foreground">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
                L
                </div>
                <span>LogicGraph</span>
            </div>
            {/* Close button (Mobile Only) */}
            <button onClick={() => setIsOpen(false)} className="md:hidden p-2 hover:bg-secondary rounded-lg text-muted-foreground">
                <X className="w-5 h-5" />
            </button>
        </div>

        {/* New Chat Button */}
        <div className="p-4 border-b border-border">
          <button
            onClick={() => {
              onNewChat();
              if (isMobile) setIsOpen(false); // Auto-close on mobile
            }}
            className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-4 py-3 font-medium transition-all shadow-md hover:shadow-lg active:scale-95"
          >
            <Plus className="w-5 h-5" />
            <span>New chat</span>
          </button>
        </div>

        {/* Real Chat History List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          <h3 className="px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Your History
          </h3>
          
          {chats.length === 0 ? (
             <div className="text-center py-10">
                <p className="text-xs text-muted-foreground">No chats yet.</p>
             </div>
          ) : (
            <AnimatePresence initial={false}>
              {chats.map((chat) => (
                <motion.button
                  key={chat.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  onClick={() => {
                      onSelectChat(chat.id);
                      if (isMobile) setIsOpen(false);
                  }}
                  className={`
                    w-full text-left p-3 rounded-xl text-sm transition-all group relative border border-transparent
                    ${currentChatId === chat.id 
                      ? 'bg-secondary text-foreground font-medium shadow-sm' 
                      : 'hover:bg-secondary/50 text-muted-foreground hover:text-foreground'}
                  `}
                >
                  <div className="flex items-start gap-3">
                    <MessageSquare className={`w-4 h-4 mt-0.5 ${currentChatId === chat.id ? 'text-primary' : 'text-muted-foreground'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate">
                        {chat.title}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">{chat.date}</p>
                    </div>
                    
                    {/* Delete Button */}
                    <div 
                      onClick={(e) => onDeleteChat(chat.id, e)}
                      className="absolute right-2 top-3 opacity-0 group-hover:opacity-100 p-1 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Footer / Clear History */}
        <div className="p-4 border-t border-border">
          <button 
            onClick={onClearAll}
            className="w-full flex items-center justify-center gap-2 text-muted-foreground hover:text-destructive py-2 px-4 rounded-lg hover:bg-destructive/10 transition-colors duration-200 text-sm font-medium"
          >
            <Trash2 className="w-4 h-4" />
            Clear history
          </button>
        </div>
      </div>
    </>
  );
}