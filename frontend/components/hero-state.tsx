'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Mic, Send, Rocket, PenTool, Calendar, PartyPopper, X, FileText, Image as ImageIcon, Zap, Layers } from 'lucide-react';

interface HeroStateProps {
  onSendMessage: (message: string, files?: File[]) => void;
  // --- NEW: Added props for the toggle ---
  isDeepMode: boolean;
  setIsDeepMode: (mode: boolean) => void;
}

// Premium Card Data
const inspirationCards = [
  { 
    icon: Rocket, 
    label: 'Space Tech', 
    prompt: 'How ISRO makes big missions on tight budgets',
    color: 'from-blue-500 to-cyan-500'
  },
  { 
    icon: PenTool, 
    label: 'History', 
    prompt: 'Who was the youngest signer of the Indian Constitution?',
    color: 'from-orange-500 to-red-500'
  },
  { 
    icon: Calendar, 
    label: 'Republic Day', 
    prompt: 'What is the theme of Republic Day 2026?',
    color: 'from-purple-500 to-pink-500'
  },
  { 
    icon: PartyPopper, 
    label: 'Fun Facts', 
    prompt: 'Tell me fun facts about the Republic Day parade',
    color: 'from-green-500 to-emerald-500'
  },
];

export function HeroState({ onSendMessage, isDeepMode, setIsDeepMode }: HeroStateProps) {
  const [inputValue, setInputValue] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isListening, setIsListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Handlers ---

  const handleSend = () => {
    if (inputValue.trim() || selectedFiles.length > 0) {
      onSendMessage(inputValue, selectedFiles);
      setInputValue('');
      setSelectedFiles([]);
    }
  };

  const handleCardClick = (prompt: string) => {
    onSendMessage(prompt, []); // No files for card clicks
    setInputValue('');
  };

  // File Handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return <ImageIcon className="w-3 h-3" />;
    return <FileText className="w-3 h-3" />;
  };

  // Voice Handler
  const handleVoiceInput = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Voice input is not supported in this browser.");
      return;
    }

    if (isListening) return;

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;

    setIsListening(true);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputValue(prev => prev + (prev ? ' ' : '') + transcript);
      setIsListening(false);
    };

    recognition.onerror = (event: any) => {
      console.error("Speech error", event.error);
      setIsListening(false);
    };

    recognition.onend = () => setIsListening(false);

    recognition.start();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex-1 flex flex-col items-center justify-center px-4 pb-20 w-full max-w-5xl mx-auto"
    >
      {/* Greeting */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="mb-10 text-center"
      >
        <h1 className="text-5xl md:text-6xl font-bold mb-3 bg-gradient-to-r from-blue-600 via-purple-600 to-red-600 dark:from-blue-400 dark:via-purple-400 dark:to-red-400 bg-clip-text text-transparent tracking-tight">
          What can I help with?
        </h1>
        <p className="text-muted-foreground text-lg font-medium">
          Get instant answers, verified logic, and visual proof.
        </p>
      </motion.div>

      {/* Main Input Box */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="w-full max-w-2xl mb-12 space-y-4"
      >
        {/* File Previews */}
        <AnimatePresence>
          {selectedFiles.length > 0 && (
            <motion.div 
               initial={{ opacity: 0, y: 10 }} 
               animate={{ opacity: 1, y: 0 }} 
               exit={{ opacity: 0 }}
               className="flex flex-wrap gap-2 justify-center"
            >
              {selectedFiles.map((file, i) => (
                <div key={i} className="flex items-center gap-2 bg-secondary px-3 py-1.5 rounded-full text-xs font-medium text-foreground border border-border animate-in fade-in slide-in-from-bottom-2">
                  {getFileIcon(file)}
                  <span className="truncate max-w-[150px]">{file.name}</span>
                  <button onClick={() => removeFile(i)} className="hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative group">
          {/* Glowing background effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 rounded-full opacity-0 group-hover:opacity-20 blur-xl transition-opacity duration-500" />
          
          <div className="relative flex items-center bg-card border border-border rounded-full px-4 py-3 shadow-lg hover:shadow-xl transition-all duration-300">
            {/* Hidden File Input */}
            <input 
                type="file" 
                multiple 
                className="hidden" 
                ref={fileInputRef} 
                onChange={handleFileSelect}
                accept=".pdf,.doc,.docx,.txt,image/*" 
            />

            {/* Plus Button */}
            <button 
                onClick={() => fileInputRef.current?.click()}
                className="text-muted-foreground hover:text-foreground hover:bg-secondary rounded-full p-2 transition-all mr-1"
                title="Upload files"
            >
              <Plus className="w-5 h-5" />
            </button>

            {/* --- NEW: Fast/Deep Toggle --- */}
            <button
              onClick={() => setIsDeepMode(!isDeepMode)}
              className={`
                flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all mr-2
                ${isDeepMode 
                  ? 'bg-blue-600 text-white shadow-md' 
                  : 'bg-secondary text-muted-foreground hover:bg-secondary/80'}
              `}
            >
              {isDeepMode ? <Layers className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isDeepMode ? "Deep" : "Fast"}</span>
            </button>

            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask anything..."
              className="flex-1 bg-transparent outline-none text-lg text-foreground placeholder-muted-foreground min-w-0"
              autoFocus
            />
            
            <div className="flex items-center gap-2 ml-2">
              <button 
                onClick={handleVoiceInput}
                className={`p-2 rounded-full transition-colors duration-200 ${isListening ? 'bg-red-500/10 text-red-500 animate-pulse' : 'hover:bg-secondary text-muted-foreground hover:text-foreground'}`}
                title="Voice input"
              >
                <Mic className="w-5 h-5" />
              </button>
              
              {(inputValue.trim() || selectedFiles.length > 0) && (
                <button
                  onClick={handleSend}
                  className="p-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full transition-all duration-200 shadow-md animate-in zoom-in"
                >
                  <Send className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Inspiration Cards */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4, duration: 0.5 }}
        className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-3xl"
      >
        {inspirationCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={index}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleCardClick(card.prompt)}
              className="group p-4 bg-card hover:bg-secondary/50 border border-border rounded-2xl text-left transition-all duration-200 hover:shadow-md flex items-center gap-4"
            >
              <div className={`p-3 bg-gradient-to-br ${card.color} rounded-xl shadow-sm group-hover:shadow-md transition-all duration-200`}>
                <Icon className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-foreground text-sm mb-0.5">{card.label}</p>
                <p className="text-xs text-muted-foreground line-clamp-1">{card.prompt}</p>
              </div>
            </motion.button>
          );
        })}
      </motion.div>
    </motion.div>
  );
}