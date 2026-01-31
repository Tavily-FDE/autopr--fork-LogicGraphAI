'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Plus, MessageSquare, X, Trash2 } from 'lucide-react';

export interface ChatSession {
  id: string;
  title: string;
  date: string;
  messages: any[];
}

interface SidebarProps {
  isOpen: boolean;
  chats: ChatSession[];
  currentChatId: string | null;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onDeleteChat: (id: string, e: React.MouseEvent) => void;
  onClearAll: () => void; // <--- New Prop
}

export function Sidebar({ 
  isOpen, 
  chats, 
  currentChatId, 
  onNewChat, 
  onSelectChat, 
  onDeleteChat,
  onClearAll // <--- Destructure it
}: SidebarProps) {
  return (
    <motion.div
      initial={{ x: -300 }}
      animate={{ x: isOpen ? 0 : -300 }}
      transition={{ duration: 0.3 }}
      className={`
        hidden md:flex w-64 flex-col border-r h-full z-20
        bg-sidebar text-sidebar-foreground border-sidebar-border
      `}
    >
      {/* New Chat Button */}
      <div className="p-4 border-b border-sidebar-border">
        <button
          onClick={onNewChat}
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
                onClick={() => onSelectChat(chat.id)}
                className={`
                  w-full text-left p-3 rounded-xl text-sm transition-all group relative border border-transparent
                  ${currentChatId === chat.id 
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-sm' 
                    : 'hover:bg-sidebar-accent/50 text-sidebar-foreground'}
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
                    <X className="w-3.5 h-3.5" />
                  </div>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Footer / Clear History - RESTORED */}
      <div className="p-4 border-t border-sidebar-border">
        <button 
          onClick={onClearAll}
          className="w-full flex items-center justify-center gap-2 text-muted-foreground hover:text-destructive py-2 px-4 rounded-lg hover:bg-destructive/10 transition-colors duration-200 text-sm font-medium"
        >
          <Trash2 className="w-4 h-4" />
          Clear history
        </button>
      </div>
    </motion.div>
  );
}