'use client';

import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';

interface ThemeToggleProps {
  isDark: boolean;
  onToggle: () => void;
}

export function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      onClick={onToggle}
      // UPDATE: Used 'bg-card', 'border-border', and 'text-foreground'
      // This ensures it uses the same CSS variables as the rest of your app
      className={`
        fixed bottom-6 right-6 z-50 p-3 rounded-full 
        shadow-xl transition-colors duration-300
        border border-border
        bg-card hover:bg-secondary 
        text-foreground
      `}
      aria-label="Toggle Theme"
    >
      {/* Logic:
         If Dark Mode is ON -> Show Sun (Yellow)
         If Light Mode is ON -> Show Moon (Slate)
      */}
      {isDark ? (
        <Sun className="w-6 h-6 text-yellow-500 fill-yellow-500/20" />
      ) : (
        <Moon className="w-6 h-6 text-slate-700 fill-slate-700/20" />
      )}
    </motion.button>
  );
}