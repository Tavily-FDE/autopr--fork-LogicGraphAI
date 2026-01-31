import networkx as nx
from google import genai
from google.genai import types
import json
import os
from dotenv import load_dotenv

load_dotenv()

MODEL_ID = "gemini-flash-latest" 

class QueryEngine:
    def __init__(self, graph):
        self.graph = graph
        self.api_key = os.getenv("GOOGLE_API_KEY")
        if not self.api_key:
            raise ValueError("GOOGLE_API_KEY not found in .env")
        self.client = genai.Client(api_key=self.api_key)

    def find_path(self, user_query: str):
        """
        Executes the Neuro-Symbolic Logic Verification.
        """
        
        # --- Step A: Strict Entity Mapping ---
        all_nodes = list(self.graph.nodes())
        if not all_nodes:
            return {"status": "Tier 3", "message": "The Knowledge Graph is empty. Please search for a topic first."}

        # We use a strict prompt to prevent "Helpful Hallucinations"
        prompt = f"""
        Map the user's query to the most likely Start Node and End Node from this list: {all_nodes}.
        Query: "{user_query}"
        
        CRITICAL RULES:
        1. Exact conceptual matches only. 
        2. If the user asks about "London" and the list only has "Paris", return null for the End Node.
        3. Do not map to proxies or 'close enough' values.
        
        Return JSON with keys: "start_node", "end_node".
        """

        try:
            response = self.client.models.generate_content(
                model=MODEL_ID,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json")
            )
            entities = json.loads(response.text)
        except Exception:
            return {"status": "Tier 3", "message": "I couldn't understand the entities in your query."}

        start = entities.get("start_node")
        end = entities.get("end_node")

        # Handle Missing Entities
        if not start or not end:
            missing = []
            if not start: missing.append("Subject")
            if not end: missing.append("Object (Target)")
            return {
                "status": "Tier 3", 
                "message": f"**Missing Entities:** I found the Subject, but I could not find the {' or '.join(missing)} in the gathered evidence. This implies the specific connection you asked about does not exist in the verified sources."
            }

        # --- Step B: Pathfinding & Logic Check ---
        try:
            path = nx.shortest_path(self.graph, source=start, target=end)
            
            # Build Proof Chain
            proof_chain = []
            sources_used = []
            
            for i in range(len(path) - 1):
                u = path[i]
                v = path[i+1]
                edge_data = self.graph.get_edge_data(u, v)
                relation = edge_data.get('relation', 'connected to')
                
                # Robustly handle source lists
                edge_sources = edge_data.get('sources', [])
                if not edge_sources: edge_sources = ['Unknown Source']

                # Track sources
                step_indices = []
                for src in edge_sources:
                    if src not in sources_used: sources_used.append(src)
                    step_indices.append(sources_used.index(src) + 1)
                
                citation_str = ",".join(map(str, step_indices))
                proof_chain.append(f"**({u})** --[{relation}]--> **({v})** ⁽{citation_str}⁾")

            # Format Bibliography
            biblio = "\n\n**Sources:**\n" + "\n".join([f"{i}. {src}" for i, src in enumerate(sources_used, 1)])
            full_proof = " ".join(proof_chain)

            # --- Step C: The LLM Judge (The "Supreme Court") ---
            # We ask Gemini to interpret the path instead of using simple keywords.
            # This fixes issues where "gave a nod to" was misinterpreted as "Acquired".
            verdict_status = self._determine_verdict(user_query, full_proof)
            
            return {
                "status": verdict_status, 
                "answer": f"**Logic Path:**\n\n{full_proof}" + biblio, 
                "path": path
            }

        except nx.NetworkXNoPath:
            # --- Step D: Smart Gap Analysis ---
            explanation = self._explain_gap_smart(start, end)
            return {"status": "Tier 2", "message": explanation}

    def _determine_verdict(self, query, proof_chain):
        """
        Asks the LLM to decide if the found path CONFIRMS or DEBUNKS the user's specific question.
        This provides semantic understanding of the graph edges.
        """
        prompt = f"""
        You are the "Supreme Court" of a Logic Engine.
        
        USER QUESTION: "{query}"
        FOUND LOGIC PATH: "{proof_chain}"
        
        TASK: Compare the Question to the Logic Path. Determine the final verdict.
        
        OPTIONS:
        - "Tier 1": The path CONFIRMS the user's premise is TRUE. (e.g. Q: Did X buy Y? Path: X bought Y)
        - "Tier 1 Negative": The path CONFIRMS the user's premise is FALSE/DEBUNKED. (e.g. Q: Did X buy Y? Path: X gave a nod to Y / X did NOT buy Y)
        - "Tier 2": The path is related but UNVERIFIED, WEAK, or THEORETICAL. (e.g. Path: X rumored to buy Y)
        
        CRITICAL: 
        - If the user asks "Did he buy it?" and the path says "gave a nod" or "praised", that is "Tier 1 Negative" (False).
        - If the path contains "not", "refused", "denied", it is "Tier 1 Negative".
        
        Return ONLY the string: "Tier 1", "Tier 1 Negative", or "Tier 2".
        """
        try:
            response = self.client.models.generate_content(model=MODEL_ID, contents=prompt)
            # Sanitize output
            verdict = response.text.strip().replace('"', '').replace("'", "")
            if verdict not in ["Tier 1", "Tier 1 Negative", "Tier 2"]:
                return "Tier 2" # Default to caution
            return verdict
        except:
            return "Tier 2"

    def _explain_gap_smart(self, start, end):
        """
        If a direct path is missing, this function looks at the Start Node's 
        neighbors to provide a context-aware explanation.
        """
        # 1. Check Directionality (A->B vs B->A)
        try:
            nx.shortest_path(self.graph, source=end, target=start)
            return f"**Directionality Mismatch:** I found a path from **{end}** to **{start}**, but logic flows one way. LogicGraph enforces strict causality."
        except:
            pass

        # 2. Contextual Analysis
        neighbors = []
        try:
            for n in self.graph.neighbors(start):
                edge_data = self.graph.get_edge_data(start, n)
                neighbors.append(f"{start} --[{edge_data.get('relation')}]--> {n}")
        except:
            pass

        if not neighbors:
             return f"**Evidence Gap:** I found the entity **{start}**, but I have zero verified facts connecting it to anything else in the current graph."

        # 3. Ask Gemini for the Nuance
        context_str = "\n".join(neighbors[:15]) # Feed top 15 facts
        
        prompt = f"""
        The user asked to connect "{start}" to "{end}".
        I searched the knowledge graph but found NO direct path.
        
        However, I DO have these verified facts about "{start}":
        {context_str}
        
        Task: Write a helpful, 1-2 sentence explanation for the user. 
        - If the user's premise contradicts the facts (e.g. they asked about Einstein & Relativity, but facts say Photoelectric Effect), correct them politely.
        - If the facts are unrelated, just state that no connection was found.
        """
        
        try:
            response = self.client.models.generate_content(
                model=MODEL_ID,
                contents=prompt
            )
            return f"**Evidence Gap:** {response.text}"
        except:
            return f"**Evidence Gap:** I found detailed info about **{start}**, but no verified link to **{end}**."

    def generate_synthesis(self, query, result):
        """
        Takes the dry logic result and turns it into a comprehensive, 
        authoritative answer using the graph as the 'Source of Truth'.
        """
        status = result['status']
        path_info = result.get('answer', result.get('message', 'No info'))
        
        prompt = f"""
        You are an Investigative Journalist for the "Truth Engine". 
        
        USER QUERY: "{query}"
        VERIFIED LOGIC PATH:
        {path_info}
        
        TASK: Write a comprehensive, engaging answer (2-3 paragraphs).
        
        RULES:
        1. **Source of Truth:** You must ONLY use the facts present in the 'Verified Logic Path'. Do not bring in outside knowledge unless it explains the context of the verified facts.
        2. **Tone:** Authoritative, nuanced, and precise.
        3. **Handling Gaps:** If the logic path shows a misconception (e.g. Einstein/Relativity), explain *why* the misconception exists and what the truth is.
        4. **Citations:** Refer to the sources implicitly (e.g. "According to verified records...").
        """
        
        try:
            response = self.client.models.generate_content(
                model=MODEL_ID,
                contents=prompt
            )
            return response.text
        except:
            return "Could not generate narrative."