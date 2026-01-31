'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { X, Quote, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Dynamically import ForceGraph to avoid SSR issues
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
});

interface GraphViewProps {
  data: {
    nodes: any[];
    links: any[];
  };
  evidence?: any[]; 
  isDark: boolean;
}

export default function GraphView({ data, evidence = [], isDark }: GraphViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // --- FIX: Added null initial value ---
  const fgRef = useRef<any>(null);
  
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [selectedNode, setSelectedNode] = useState<any | null>(null);
  const [relatedEvidence, setRelatedEvidence] = useState<any[]>([]);

  // 1. Handle Responsive Resize
  useEffect(() => {
    const updateDims = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight
        });
      }
    };
    
    updateDims();
    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, []);

  // 2. Zoom to fit when data loads
  useEffect(() => {
    if (fgRef.current && data && data.nodes.length > 0) {
      setTimeout(() => {
        fgRef.current.d3Force('charge').strength(-100);
        fgRef.current.zoomToFit(400, 50);
      }, 500);
    }
  }, [data]);

  // 3. Handle Node Click (The "Truth" Action)
  const handleNodeClick = useCallback((node: any) => {
    setSelectedNode(node);
    
    if (evidence && evidence.length > 0) {
      const term = node.id.toLowerCase();
      const hits = evidence.filter(src => 
        (src.content && src.content.toLowerCase().includes(term)) || 
        (src.title && src.title.toLowerCase().includes(term))
      );
      setRelatedEvidence(hits.slice(0, 3)); 
    } else {
      setRelatedEvidence([]);
    }

    // Zoom and center
    if (fgRef.current) {
        fgRef.current.centerAt(node.x, node.y, 1000);
        fgRef.current.zoom(2.5, 1000);
    }
  }, [evidence]);

  const handleClose = () => {
    setSelectedNode(null);
    if (fgRef.current) {
        fgRef.current.zoomToFit(400); 
    }
  };

  // 4. Render
  if (!data || !data.nodes || data.nodes.length === 0) {
     return (
        <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground italic">
           Waiting for logic graph...
        </div>
     );
  }

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden bg-dot-pattern">
      
      {/* Interactive Graph */}
      <ForceGraph2D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={data}
        nodeLabel="id"
        nodeColor={(node: any) => {
            if (selectedNode && node.id === selectedNode.id) return '#ef4444'; 
            return isDark ? '#60a5fa' : '#2563eb'; 
        }}
        nodeRelSize={6}
        linkColor={() => isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'}
        onNodeClick={handleNodeClick}
        backgroundColor="rgba(0,0,0,0)" 
        enableNodeDrag={false} 
        cooldownTicks={100}
      />

      {/* The "Truth Card" Overlay */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="absolute top-2 right-2 bottom-2 w-64 md:w-80 bg-background/95 backdrop-blur-md border border-border shadow-2xl rounded-xl p-4 flex flex-col gap-3 overflow-hidden z-10"
          >
            <div className="flex justify-between items-start pb-2 border-b border-border">
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Verifying Entity</span>
                <h3 className="font-bold text-lg leading-tight text-primary break-words">{selectedNode.id}</h3>
              </div>
              <button onClick={handleClose} className="p-1 hover:bg-secondary rounded-full transition-colors">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin">
              {relatedEvidence.length > 0 ? (
                relatedEvidence.map((src, i) => (
                  <div key={i} className="bg-secondary/30 rounded-lg p-3 text-xs space-y-2 border border-border/50">
                    <div className="flex items-center gap-2 text-primary font-medium">
                      <FileText className="w-3 h-3 shrink-0" />
                      <span className="truncate">{src.title || "Unknown Source"}</span>
                    </div>
                    <div className="text-muted-foreground italic leading-relaxed border-l-2 border-primary/20 pl-2">
                      <Quote className="w-3 h-3 inline mr-1 opacity-50" />
                      {getSnippet(src.content, selectedNode.id)}
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-8 text-muted-foreground">
                  <p>No direct text match found in the summary sources.</p>
                  <p className="text-[10px] mt-1 opacity-70">(This connection might be inferred by the AI)</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function getSnippet(text: string, term: string) {
  if (!text) return "";
  const index = text.toLowerCase().indexOf(term.toLowerCase());
  
  if (index === -1) return text.substring(0, 120) + "...";
  
  const start = Math.max(0, index - 40);
  const end = Math.min(text.length, index + 120);
  return "..." + text.substring(start, end) + "...";
}