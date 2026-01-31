'use client';

import { motion } from 'framer-motion';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

const thinkingSteps = [
  "Initializing Truth Engine...",
  "Scanning trusted sources...",
  "Extracting logic pathways...",
  "Verifying claims against evidence...",
  "Constructing knowledge graph...",
  "Finalizing verdict..."
];

export function ThinkingIndicator() {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStep((prev) => {
        // Stop at the last step (don't loop back to 0)
        if (prev >= thinkingSteps.length - 1) {
          return prev; 
        }
        return prev + 1;
      });
    }, 3500); // Increased duration to 3.5s for a more "thoughtful" pace

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-center gap-3 p-4">
      <div className="relative flex items-center justify-center">
        <div className="absolute w-8 h-8 rounded-full border-2 border-blue-500/20 animate-ping" />
        <div className="w-6 h-6 rounded-full bg-gradient-to-r from-blue-600 to-purple-600 flex items-center justify-center shadow-lg animate-spin-slow">
           <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
        </div>
      </div>
      
      <div className="flex flex-col">
        <motion.span 
          key={step}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
          className="text-sm font-medium bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400"
        >
          {thinkingSteps[step]}
        </motion.span>
        
        {/* Added a pulsing dot animation to show it's still alive even if text stops changing */}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
            Neuro-Symbolic Processing
          </span>
          <span className="flex gap-0.5">
            <motion.span 
              animate={{ opacity: [0.4, 1, 0.4] }} 
              transition={{ repeat: Infinity, duration: 1.5, delay: 0 }} 
              className="w-0.5 h-0.5 rounded-full bg-muted-foreground" 
            />
            <motion.span 
              animate={{ opacity: [0.4, 1, 0.4] }} 
              transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} 
              className="w-0.5 h-0.5 rounded-full bg-muted-foreground" 
            />
            <motion.span 
              animate={{ opacity: [0.4, 1, 0.4] }} 
              transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} 
              className="w-0.5 h-0.5 rounded-full bg-muted-foreground" 
            />
          </span>
        </div>
      </div>
    </div>
  );
}