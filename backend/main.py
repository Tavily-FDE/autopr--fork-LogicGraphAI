from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
import networkx as nx
from src.graph_builder import GraphBuilder
from src.query_engine import QueryEngine
from src.web_agent import WebAgent
from google import genai
import os
from dotenv import load_dotenv
import json
from typing import List, Optional
from pypdf import PdfReader
import io

load_dotenv()

app = FastAPI()

# --- CORS CONFIGURATION ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- HELPER FUNCTIONS ---
def contextualize_query(user_input, history):
    """Rewrites follow-up questions to be standalone search queries."""
    if not history: return user_input
    try:
        client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        context_str = "\n".join([f"{msg['role']}: {msg['content']}" for msg in history[-2:]])
        
        prompt = f"""
        TASK: Rewrite the user's input to be a standalone Google Search query based on the chat history.
        CHAT HISTORY: {context_str}
        USER INPUT: "{user_input}"
        OUTPUT string ONLY.
        """
        response = client.models.generate_content(model="gemini-2.0-flash", contents=prompt)
        return response.text.strip()
    except Exception:
        return user_input

# --- MAIN ENDPOINT ---
@app.post("/api/investigate")
async def investigate(
    query: str = Form(...),
    deep_mode: bool = Form(True),
    history: str = Form("[]"), 
    files: Optional[List[UploadFile]] = File(None)
):
    print(f"Received Query: {query}")
    
    try:
        try:
            history_list = json.loads(history)
        except json.JSONDecodeError:
            history_list = []

        # 1. Process Files (PDF/Text Reading Logic)
        file_context = ""
        if files:
            print(f"Processing {len(files)} attached files...")
            file_contents = []
            
            for file in files:
                content = ""
                try:
                    # A. Handle PDFs
                    if file.content_type == "application/pdf":
                        file_bytes = await file.read()
                        pdf = PdfReader(io.BytesIO(file_bytes))
                        for page in pdf.pages:
                            text = page.extract_text()
                            if text: content += text + "\n"
                            
                    # B. Handle Text/Code Files
                    elif "text" in file.content_type or file.filename.endswith((".txt", ".md", ".py", ".js", ".json", ".csv")):
                        content_bytes = await file.read()
                        content = content_bytes.decode("utf-8")
                    
                    # C. Handle Images (Placeholder)
                    elif file.content_type.startswith("image/"):
                        content = f"[Image File: {file.filename} - Visual analysis skipped (Text-only mode)]"

                    if content:
                        # Limit to 6000 chars to avoid context window overflow
                        preview = content[:6000] 
                        file_contents.append(f"\n=== DOCUMENT CONTENT: {file.filename} ===\n{preview}\n=== END DOCUMENT ===\n")
                    else:
                        file_contents.append(f"[File: {file.filename} - Unreadable]")
                        
                except Exception as e:
                    print(f"Error reading {file.filename}: {e}")
                    file_contents.append(f"[Error reading file: {file.filename}]")

            file_context = "\n".join(file_contents)

        # 2. Context Strategy (CRITICAL FIX)
        if files:
            # IF FILES EXIST: Bypass the contextualizer. 
            # We want the Raw File + Raw Question.
            final_query = f"""
            SYSTEM INSTRUCTION: The user is asking a question based on the provided SOURCE MATERIAL. 
            Answer ONLY based on the facts found in these documents. 
            Do NOT hallucinate. Do NOT describe the document type (e.g. "slide deck") unless asked.
            Extract the specific answer requested.

            SOURCE MATERIAL:
            {file_context}

            USER QUESTION:
            {query}
            """
        else:
            # NO FILES: Use standard Web Search flow with History Rewriting
            core_query = contextualize_query(query, history_list)
            final_query = core_query

        print(f"Final Query Length: {len(final_query)} chars")

        # 3. Research/Analysis
        agent = WebAgent()
        limit = 12 if deep_mode else 5
        
        # Run the agent (It will process the file text as "content" found)
        evidence = agent.deep_research(final_query, max_sources=limit)
        
        if not evidence and not files:
             return {"error": "No results found. Try a different query."}

        # 4. Build Graph
        gb = GraphBuilder()
        for item in evidence:
            data = gb.extract_triples(item['content'], context_query=final_query)
            if data.get('triples'):
                gb.build_graph(data, source_url=item['url'])
        
        # 5. Neuro-Symbolic Verification
        qe = QueryEngine(gb.graph)
        result = qe.find_path(final_query)
        narrative = qe.generate_synthesis(final_query, result)

        # 6. Serialize Graph
        path = result.get('path', [])
        graph_data = nx.node_link_data(gb.graph)
        links_key = 'links' if 'links' in graph_data else 'edges'
        nodes_to_keep = set(path)
        if not path:
             nodes_to_keep = set(n for n, d in sorted(gb.graph.degree, key=lambda x: x[1], reverse=True)[:15])
            
        filtered_nodes = [n for n in graph_data.get('nodes', []) if n['id'] in nodes_to_keep]
        filtered_links = [l for l in graph_data.get(links_key, []) if l['source'] in nodes_to_keep and l['target'] in nodes_to_keep]

        return {
            "query": final_query,
            "narrative": narrative,
            "verdict": result['status'], 
            "evidence": evidence,
            "graph": {"nodes": filtered_nodes, "links": filtered_links}, 
            "raw_logic": result.get('answer', result.get('message'))
        }

    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        raise HTTPException(status_code=500, detail=f"Backend Processing Error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)