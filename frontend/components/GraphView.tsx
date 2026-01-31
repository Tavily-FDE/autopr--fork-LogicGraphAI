'use client';
import dynamic from 'next/dynamic';

// Dynamic import to prevent SSR issues with the canvas
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), { ssr: false });

interface GraphViewProps {
  data: any;
  isDark?: boolean; // Optional prop
}

export default function GraphView({ data, isDark = false }: GraphViewProps) {
  // Determine colors based on theme
  const linkColor = isDark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.2)";
  const nodeColor = isDark ? "#60a5fa" : "#2563eb"; 

  return (
    <div className="w-full h-full flex items-center justify-center">
       {!data || !data.nodes || data.nodes.length === 0 ? (
          <div className="text-xs text-gray-500 italic">No graph data.</div>
       ) : (
          <ForceGraph2D
            graphData={data}
            nodeLabel="id"
            nodeColor={() => nodeColor}
            nodeRelSize={6}
            linkColor={() => linkColor}
            linkDirectionalArrowLength={3.5}
            linkDirectionalArrowRelPos={1}
            backgroundColor="rgba(0,0,0,0)"
            d3AlphaDecay={0.05}
            width={500}
            height={250}
          />
       )}
    </div>
  );
}