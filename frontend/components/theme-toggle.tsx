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
      // Fixed position: Bottom-6 (24px) Right-6 (24px) from the corner
      // z-50 ensures it floats above everything else
      className="fixed bottom-6 right-6 z-50 p-3 rounded-full bg-white dark:bg-[#1e1e1e] shadow-xl border border-gray-200 dark:border-[#333] text-gray-800 dark:text-gray-200 transition-colors"
      aria-label="Toggle Theme"
    >
      {/* Logic:
         If Dark Mode is ON -> Show Sun (to switch to Light)
         If Light Mode is ON -> Show Moon (to switch to Dark)
      */}
      {isDark ? (
        <Sun className="w-6 h-6 text-yellow-500 fill-yellow-500/20" />
      ) : (
        <Moon className="w-6 h-6 text-slate-700 fill-slate-700/20" />
      )}
    </motion.button>
  );
}