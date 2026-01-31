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
# Note: Origins usually do NOT have a trailing slash
origins = [
    "http://localhost:3000",
    "https://logigraphai.vercel.app" 
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- HELPER: Contextualizer ---
def contextualize_query(user_input, history):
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

# --- HELPER: Conflict Detector ---
def analyze_conflicts(query, evidence_list):
    """
    Checks if the gathered evidence contains contradictory facts.
    """
    if not evidence_list or len(evidence_list) < 2:
        return None
    
    try:
        client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        
        # Prepare a mini-digest of the evidence
        sources_text = ""
        for i, item in enumerate(evidence_list[:5]): # Check top 5 sources
            sources_text += f"Source {i+1}: {item['content'][:300]}...\n"

        prompt = f"""
        TASK: Analyze these sources for DIRECT FACTUAL CONTRADICTIONS regarding the query: "{query}".
        
        RULES:
        1. Look for mismatched numbers, dates, names, or opposite conclusions (e.g., "Source A says safe" vs "Source B says dangerous").
        2. Ignore minor wording differences or complementary details.
        3. If a conflict exists, describe it in 1 short sentence.
        
        SOURCES:
        {sources_text}
        
        OUTPUT FORMAT (JSON ONLY):
        {{
            "has_conflict": true/false,
            "conflict_description": "Brief explanation of the disagreement..."
        }}
        """
        
        response = client.models.generate_content(
            model="gemini-2.0-flash", 
            contents=prompt,
            config={'response_mime_type': 'application/json'}
        )
        
        return json.loads(response.text)
    except Exception as e:
        print(f"Conflict Check Error: {e}")
        return None

# --- NEW HELPER: Follow-up Generator ---
def generate_followups(query, narrative):
    try:
        client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
        prompt = f"""
        TASK: Generate 3 brief, curious follow-up questions based on this answer.
        
        USER QUERY: "{query}"
        ANSWER SUMMARY: "{narrative[:1000]}..."
        
        RULES:
        1. Questions must be short (max 12 words).
        2. They should explore related implications, deeper details, or "why/how".
        3. Do not just repeat the query.
        
        OUTPUT FORMAT (JSON ONLY):
        ["Question 1?", "Question 2?", "Question 3?"]
        """
        response = client.models.generate_content(
            model="gemini-2.0-flash", 
            contents=prompt,
            config={'response_mime_type': 'application/json'}
        )
        return json.loads(response.text)
    except Exception:
        return []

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

        # 1. Process Files
        file_context = ""
        if files:
            print(f"Processing {len(files)} attached files...")
            file_contents = []
            for file in files:
                content = ""
                try:
                    if file.content_type == "application/pdf":
                        file_bytes = await file.read()
                        pdf = PdfReader(io.BytesIO(file_bytes))
                        for page in pdf.pages:
                            text = page.extract_text()
                            if text: content += text + "\n"
                    elif "text" in file.content_type or file.filename.endswith((".txt", ".md", ".py", ".js", ".json", ".csv")):
                        content_bytes = await file.read()
                        content = content_bytes.decode("utf-8")
                    elif file.content_type.startswith("image/"):
                        content = f"[Image File: {file.filename} - Visual analysis skipped (Text-only mode)]"

                    if content:
                        preview = content[:6000] 
                        file_contents.append(f"\n=== DOCUMENT CONTENT: {file.filename} ===\n{preview}\n=== END DOCUMENT ===\n")
                    else:
                        file_contents.append(f"[File: {file.filename} - Unreadable]")
                except Exception as e:
                    print(f"Error reading {file.filename}: {e}")
                    file_contents.append(f"[Error reading file: {file.filename}]")
            file_context = "\n".join(file_contents)

        # 2. Context Strategy
        if files:
            final_query = f"""
            SYSTEM INSTRUCTION: The user is asking a question based on the provided SOURCE MATERIAL. 
            Answer ONLY based on the facts found in these documents. 
            Do NOT hallucinate. Do NOT describe the document type unless asked.
            Extract the specific answer requested.

            SOURCE MATERIAL:
            {file_context}

            USER QUESTION:
            {query}
            """
        else:
            core_query = contextualize_query(query, history_list)
            final_query = core_query

        # 3. Research/Analysis
        agent = WebAgent()
        limit = 12 if deep_mode else 5
        evidence = agent.deep_research(final_query, max_sources=limit)
        
        if not evidence and not files:
             return {"error": "No results found. Try a different query."}

        # --- Run Conflict Detection ---
        conflict_data = analyze_conflicts(query, evidence)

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

        # --- Run Follow-up Generator ---
        followups = generate_followups(query, narrative)

        # 6. Serialize Graph (VISUAL FIX)
        path = result.get('path', [])
        graph_data = nx.node_link_data(gb.graph)
        links_key = 'links' if 'links' in graph_data else 'edges'
        
        # --- SMART CONTEXT LOGIC ---
        if path:
            # Case A: Found a Logic Path. Keep path nodes + their immediate neighbors.
            nodes_to_keep = set(path)
            for node in path:
                if gb.graph.has_node(node):
                    nodes_to_keep.update(gb.graph.neighbors(node))
        else:
            # Case B: Exploration Mode. Keep the Largest Connected Component.
            # This prevents "floating dots" by forcing us to pick a cluster that is actually linked.
            try:
                undirected = gb.graph.to_undirected()
                if len(undirected) > 0:
                    largest_cc = max(nx.connected_components(undirected), key=len)
                    subgraph = undirected.subgraph(largest_cc)
                    # Pick top 25 most important nodes from this connected cluster
                    nodes_to_keep = set(n for n, d in sorted(subgraph.degree, key=lambda x: x[1], reverse=True)[:25])
                else:
                    nodes_to_keep = set()
            except Exception as e:
                # Safety fallback
                nodes_to_keep = set(n for n, d in sorted(gb.graph.degree, key=lambda x: x[1], reverse=True)[:15])

        filtered_nodes = [n for n in graph_data.get('nodes', []) if n['id'] in nodes_to_keep]
        filtered_links = [l for l in graph_data.get(links_key, []) if l['source'] in nodes_to_keep and l['target'] in nodes_to_keep]

        return {
            "query": final_query,
            "narrative": narrative,
            "verdict": result['status'], 
            "evidence": evidence,
            "conflict": conflict_data,
            "followups": followups, 
            "graph": {"nodes": filtered_nodes, "links": filtered_links}, 
            "raw_logic": result.get('answer', result.get('message'))
        }

    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        raise HTTPException(status_code=500, detail=f"Backend Processing Error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)