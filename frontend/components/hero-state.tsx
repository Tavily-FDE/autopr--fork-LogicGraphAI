'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Mic, Send, Rocket, PenTool, Calendar, PartyPopper } from 'lucide-react';

interface HeroStateProps {
  onSendMessage: (message: string) => void;
}

// Updated with your specific reference prompts, using the premium v0 Card layout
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

export function HeroState({ onSendMessage }: HeroStateProps) {
  const [inputValue, setInputValue] = useState('');

  const handleSend = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue);
      setInputValue('');
    }
  };

  const handleCardClick = (prompt: string) => {
    onSendMessage(prompt);
    setInputValue('');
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
        className="w-full max-w-2xl mb-12"
      >
        <div className="relative group">
          {/* Glowing background effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-red-500 rounded-full opacity-0 group-hover:opacity-20 blur-xl transition-opacity duration-500" />
          
          <div className="relative flex items-center bg-card border border-border rounded-full px-6 py-4 shadow-lg hover:shadow-xl transition-all duration-300">
            <Plus className="w-6 h-6 text-muted-foreground mr-4" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask anything..."
              className="flex-1 bg-transparent outline-none text-lg text-foreground placeholder-muted-foreground"
              autoFocus
            />
            <div className="flex items-center gap-3">
              <button className="p-2 hover:bg-secondary rounded-full transition-colors duration-200 text-muted-foreground hover:text-foreground">
                <Mic className="w-5 h-5" />
              </button>
              {inputValue.trim() && (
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

      {/* Inspiration Cards (User Reference + v0 Design) */}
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