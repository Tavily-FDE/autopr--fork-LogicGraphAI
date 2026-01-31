from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
import networkx as nx
from src.graph_builder import GraphBuilder
from src.query_engine import QueryEngine
from src.web_agent import WebAgent
from google import genai
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = FastAPI()

# --- CORS CONFIGURATION ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- REQUEST MODEL ---
class QueryRequest(BaseModel):
    query: str
    history: list = []
    deep_mode: bool = True

# --- HELPER FUNCTIONS ---
def contextualize_query(user_input, history):
    """Rewrites follow-up questions to be standalone search queries."""
    if not history: return user_input
    try:
        client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        context_str = "\n".join([f"{msg['role']}: {msg['content']}" for msg in history[-2:]])
        
        prompt = f"""
        TASK: Rewrite the user's input to be a standalone Google Search query based on the chat history.
        
        CHAT HISTORY:
        {context_str}
        
        USER INPUT: "{user_input}"
        
        RULES:
        1. Replace pronouns (he, it, they) with specific names from history.
        2. Keep the query concise (max 10 words).
        3. If the input is already standalone, return it exactly as is.
        
        OUTPUT string ONLY.
        """
        response = client.models.generate_content(model="gemini-2.0-flash", contents=prompt)
        return response.text.strip()
    except Exception as e:
        print(f"Contextualizer Error: {e}")
        return user_input

# --- MAIN ENDPOINT ---
@app.post("/api/investigate")
async def investigate(req: QueryRequest):
    print(f"Received Query: {req.query}")
    try:
        # 1. Contextualize
        final_query = contextualize_query(req.query, req.history)
        print(f"Contextualized to: {final_query}")
        
        # 2. Research Agent
        agent = WebAgent()
        limit = 12 if req.deep_mode else 5
        evidence = agent.deep_research(final_query, max_sources=limit)
        
        if not evidence:
            return {"error": "The research agent returned 0 results. Try a different query."}

        # 3. Build Logic Graph
        gb = GraphBuilder()
        for item in evidence:
            data = gb.extract_triples(item['content'], context_query=final_query)
            if data.get('triples'):
                gb.build_graph(data, source_url=item['url'])
        
        # 4. Neuro-Symbolic Verification
        qe = QueryEngine(gb.graph)
        result = qe.find_path(final_query)
        narrative = qe.generate_synthesis(final_query, result)

        # 5. Serialize Graph for Frontend Visualization
        path = result.get('path', [])
        graph_data = nx.node_link_data(gb.graph)
        
        # --- FIX: Handle both 'links' and 'edges' keys ---
        # NetworkX versions vary on whether they return 'links' or 'edges'
        links_key = 'links' if 'links' in graph_data else 'edges'
        
        nodes_to_keep = set(path)
        if not path:
            # Fallback: Top 15 nodes by degree if no path found
            nodes_to_keep = set(n for n, d in sorted(gb.graph.degree, key=lambda x: x[1], reverse=True)[:15])
            
        filtered_nodes = [n for n in graph_data.get('nodes', []) if n['id'] in nodes_to_keep]
        filtered_links = [l for l in graph_data.get(links_key, []) if l['source'] in nodes_to_keep and l['target'] in nodes_to_keep]

        response_payload = {
            "query": final_query,
            "narrative": narrative,
            "verdict": result['status'], 
            "evidence": evidence,
            "graph": {"nodes": filtered_nodes, "links": filtered_links}, # Frontend expects 'links'
            "raw_logic": result.get('answer', result.get('message'))
        }
        
        return response_payload

    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        # Detailed error for debugging, safe error for frontend
        raise HTTPException(status_code=500, detail=f"Backend Processing Error: {str(e)}")

# --- DEV SERVER ---
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)