'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Sparkles, Share2, Download, Check, TriangleAlert, ArrowRight } from 'lucide-react'; 
import GraphView from '@/components/GraphView'; 
import { ThinkingIndicator } from '@/components/thinking-indicator';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Message {
  role: string;
  content: string;
  data?: any;
}

interface ChatAreaProps {
  messages: Message[];
  isLoading: boolean;
  isDark: boolean;
  // --- NEW: Prop to handle chip clicks ---
  onSuggestionClick: (query: string) => void;
}

export function ChatArea({ messages, isLoading, isDark, onSuggestionClick }: ChatAreaProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(index);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const handleShare = async (text: string) => {
    if (navigator.share) {
      try { await navigator.share({ title: 'Investigation Analysis', text: text }); } 
      catch (err) { console.error('Share failed:', err); }
    } else {
      navigator.clipboard.writeText(text);
      alert("Analysis copied to clipboard.");
    }
  };

  const handleDownload = (msg: Message) => {
    if (!msg.data) return;
    const { query, evidence, conflict } = msg.data;
    const date = new Date().toLocaleDateString();

    let md = `# Investigation Report\n**Date:** ${date}\n\n`;
    if (conflict?.has_conflict) md += `> **⚠️ CONFLICT DETECTED:** ${conflict.conflict_description}\n\n`;
    md += `## Query\n_${query || "User Query"}_\n\n## Verified Answer\n${msg.content}\n\n`;

    if (evidence?.length > 0) {
        md += `## Sources & Citations\n`;
        evidence.forEach((src: any, i: number) => {
            md += `${i + 1}. **[${src.title || "Unknown Source"}](${src.url})**\n`;
            if (src.content) md += `   > "${src.content.replace(/\n/g, ' ').substring(0, 150)}..."\n\n`;
            else md += `\n`;
        });
    }
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `investigation-report-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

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
                  className={`px-6 py-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
                    message.role === 'user'
                      ? 'bg-secondary text-secondary-foreground rounded-br-sm'
                      : 'bg-card border border-border text-card-foreground rounded-bl-sm'
                  }`}
                >
                  {message.role === 'user' ? (
                     <p className="whitespace-pre-wrap">{message.content}</p>
                  ) : (
                     <div className="prose dark:prose-invert max-w-none text-sm break-words">
                        <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            components={{
                                p: ({node, ...props}) => <p className="mb-3 last:mb-0" {...props} />,
                                strong: ({node, ...props}) => <span className="font-bold text-primary" {...props} />,
                                ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-3 space-y-1" {...props} />,
                                ol: ({node, ...props}) => <ol className="list-decimal pl-4 mb-3 space-y-1" {...props} />,
                                li: ({node, ...props}) => <li className="pl-1" {...props} />,
                                a: ({node, ...props}) => <a className="text-blue-500 hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
                                blockquote: ({node, ...props}) => <blockquote className="border-l-2 border-primary/50 pl-3 italic text-muted-foreground my-2" {...props} />,
                            }}
                        >
                            {message.content}
                        </ReactMarkdown>
                     </div>
                  )}
                </div>

                {message.data && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="mt-2 border border-border bg-card rounded-xl overflow-hidden shadow-sm"
                  >
                    <div className="px-4 py-2 border-b border-border bg-muted/40 flex justify-between items-center gap-2">
                       <div className="flex items-center gap-2">
                           <span className="text-xs font-bold uppercase text-muted-foreground tracking-wider">Logic Graph</span>
                           <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              message.data.verdict?.includes('Tier 1') ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400'
                           }`}>{message.data.verdict}</span>
                       </div>
                       {message.data.conflict?.has_conflict && (
                           <div className="flex items-center gap-1.5 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-2 py-1 rounded text-[10px] font-bold uppercase border border-red-200 dark:border-red-800 cursor-help" title={message.data.conflict.conflict_description}>
                               <TriangleAlert className="w-3 h-3" /><span>Conflict</span>
                           </div>
                       )}
                    </div>
                    
                    <div className="h-64 w-full relative bg-card border-b border-border">
                       <GraphView data={message.data.graph} evidence={message.data.evidence} isDark={isDark} />
                    </div>

                    {message.data.conflict?.has_conflict && (
                        <div className="px-4 py-2 bg-red-50/50 dark:bg-red-900/10 border-b border-red-100 dark:border-red-900/30">
                            <p className="text-[11px] text-red-600 dark:text-red-400 font-medium"><TriangleAlert className="w-3 h-3 inline mr-1 -mt-0.5" />{message.data.conflict.conflict_description}</p>
                        </div>
                    )}

                    <div className="px-4 py-3 bg-card">
                       <p className="text-xs font-semibold text-muted-foreground mb-2">Sources</p>
                       <div className="flex flex-wrap gap-2">
                          {message.data.evidence?.slice(0, 3).map((src: any, i: number) => (
                             <a key={i} href={src.url} target="_blank" className="text-[10px] px-2 py-1 bg-secondary hover:bg-muted rounded border border-border truncate max-w-[150px] transition-colors text-foreground">{src.title}</a>
                          ))}
                       </div>
                    </div>
                  </motion.div>
                )}

                {/* Assistant Footer Actions */}
                {message.role === 'assistant' && (
                  <div className="space-y-3">
                      {/* Action Buttons */}
                      <div className="flex gap-2 pl-2">
                        <button onClick={() => handleCopy(message.content, index)} className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground">
                          {copiedId === index ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => handleShare(message.content)} className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground">
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        {message.data && (
                            <button onClick={() => handleDownload(message)} className="p-1.5 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground flex items-center gap-1.5 group">
                              <Download className="w-3.5 h-3.5 group-hover:text-blue-500 transition-colors" />
                              <span className="text-[10px] font-medium hidden sm:inline group-hover:text-blue-500 transition-colors">Export</span>
                            </button>
                        )}
                      </div>

                      {/* --- NEW: Follow-up Question Chips --- */}
                      {message.data?.followups && message.data.followups.length > 0 && (
                          <div className="flex flex-wrap gap-2 pl-1 animate-in fade-in slide-in-from-top-2">
                              {message.data.followups.map((q: string, i: number) => (
                                  <button
                                      key={i}
                                      onClick={() => onSuggestionClick(q)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary/50 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-xs font-medium text-foreground rounded-full border border-border hover:border-blue-300 dark:hover:border-blue-700 transition-all text-left"
                                  >
                                      {q}
                                      <ArrowRight className="w-3 h-3 opacity-50" />
                                  </button>
                              ))}
                          </div>
                      )}
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {isLoading && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start gap-4">
               <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden"><ThinkingIndicator /></div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div ref={messagesEndRef} />
    </div>
  );
}