'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Sparkles, Share2 } from 'lucide-react';
import GraphView from '@/components/GraphView'; 

interface Message {
  role: string;
  content: string;
  data?: any;
}

interface ChatAreaProps {
  messages: Message[];
  isLoading: boolean;
  isDark: boolean; 
}

export function ChatArea({ messages, isLoading, isDark }: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  return (
    <div className="flex flex-col h-full relative">
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8 md:py-8 space-y-8 pb-32 scrollbar-hide">
        <AnimatePresence mode="popLayout">
          {messages.map((message, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex gap-4 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <div className="shrink-0 mt-1">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                </div>
              )}

              <div className={`flex flex-col max-w-[85%] md:max-w-2xl space-y-2`}>
                <div
                  className={`px-6 py-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                    message.role === 'user'
                      // Light mode: Light Gray bubble. Dark mode: Dark Gray bubble.
                      ? 'bg-secondary text-secondary-foreground rounded-br-sm'
                      // Light mode: White Card. Dark mode: Darker Card.
                      : 'bg-card border border-border text-card-foreground rounded-bl-sm'
                  }`}
                >
                  {message.content}
                </div>

                {/* Graph Data Card */}
                {message.data && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 border border-border bg-card rounded-xl overflow-hidden shadow-sm"
                  >
                    <div className="px-4 py-2 border-b border-border bg-muted/40 flex justify-between items-center">
                       <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">
                         Logic Graph
                       </span>
                       <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          message.data.verdict?.includes('Tier 1') 
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400' 
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400'
                       }`}>
                         {message.data.verdict}
                       </span>
                    </div>
                    
                    {/* Graph Visualization */}
                    <div className="h-64 w-full relative bg-card border-b border-border">
                       <GraphView data={message.data.graph} isDark={isDark} />
                    </div>

                    <div className="px-4 py-3 bg-card">
                       <p className="text-xs font-semibold text-muted-foreground mb-2">Sources</p>
                       <div className="flex flex-wrap gap-2">
                          {message.data.evidence?.slice(0, 3).map((src: any, i: number) => (
                             <a key={i} href={src.url} target="_blank" className="text-[10px] px-2 py-1 bg-secondary hover:bg-muted rounded border border-border truncate max-w-[150px] transition-colors text-foreground">
                                {src.title}
                             </a>
                          ))}
                       </div>
                    </div>
                  </motion.div>
                )}

                {/* Bot Actions */}
                {message.role === 'assistant' && (
                  <div className="flex gap-2 pl-2">
                    <button className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground">
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start gap-4"
            >
               <div className="shrink-0 mt-1">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md animate-pulse">
                    <div className="w-2 h-2 bg-white rounded-full" />
                  </div>
                </div>
                <div className="bg-card border border-border px-6 py-4 rounded-2xl rounded-bl-sm shadow-sm">
                   <div className="flex gap-1.5">
                      <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}/>
                      <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}/>
                      <span className="w-1.5 h-1.5 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}/>
                   </div>
                </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}