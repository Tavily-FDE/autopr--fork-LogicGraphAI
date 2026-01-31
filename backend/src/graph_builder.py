import networkx as nx
from google import genai
from google.genai import types
import json
import os
from dotenv import load_dotenv

load_dotenv()

# Global Configuration
MODEL_ID = "gemini-flash-latest"

class GraphBuilder:
    def __init__(self):
        self.api_key = os.getenv("GOOGLE_API_KEY")
        if not self.api_key:
            raise ValueError("GOOGLE_API_KEY not found in .env")
            
        self.client = genai.Client(api_key=self.api_key)
        self.graph = nx.DiGraph() # Directed Graph

    def clear(self):
        """Resets the graph for a new query."""
        self.graph.clear()

    def extract_triples(self, text_chunk: str, context_query: str = None):
        """
        Uses Gemini to parse web text into strict (Subject, Predicate, Object) JSON.
        UPDATED: Enforces 'Atomic Entities' to prevent sentence-long nodes.
        """
        
        system_instruction = f"""
        You are a Logic Extraction Engine.
        
        CONTEXT: The user asked: "{context_query if context_query else 'General Knowledge'}"
        GOAL: Extract atomic facts relevant to the user's question.
        
        CRITICAL RULES:
        1. **Relevance Filter:** If a sentence is not related to "{context_query}", IGNORE IT completely.
        2. **Atomic Entities:** Head and Tail must be SHORT noun phrases (Max 3-5 words). 
           - BAD: "Albert Einstein was not awarded the prize for relativity"
           - GOOD: "Albert Einstein", "Nobel Prize", "Theory of Relativity"
        3. **Break Down Facts:** Split complex sentences into multiple triples.
           - Input: "Einstein won the Nobel for Photoelectric Effect, not Relativity."
           - Output: 
              (Albert Einstein, won, Nobel Prize)
              (Nobel Prize, awarded for, Photoelectric Effect)
              (Nobel Prize, NOT awarded for, Theory of Relativity)
        4. **Language:** Output ALL triples in English.
        5. **Ignore Noise:** Skip navigational text, ads, or vague marketing fluff.
        6. **Structure:** Return JSON: {{"triples": [{{"head": "Subject", "relation": "Predicate", "tail": "Object"}}]}}
        """

        prompt = f"Analyze this text and extract knowledge triples relevant to '{context_query}':\n\n{text_chunk}"

        try:
            # We force JSON response for easier parsing
            response = self.client.models.generate_content(
                model=MODEL_ID,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json"
                )
            )
            
            return json.loads(response.text)
        except Exception as e:
            # print(f"Error extracting triples: {e}") # Silence errors for cleaner logs
            return {"triples": []}

    def build_graph(self, triples_data, source_url: str = "Unknown"):
        """
        Takes the JSON list and updates the NetworkX graph.
        Handles Multi-Source Consensus by appending sources to a list.
        """
        for item in triples_data.get("triples", []):
            head = item.get("head")
            relation = item.get("relation")
            tail = item.get("tail")
            
            if head and relation and tail:
                # Check if the edge already exists
                if self.graph.has_edge(head, tail):
                    existing_data = self.graph.get_edge_data(head, tail)
                    existing_sources = existing_data.get('sources', [])
                    
                    # Add new source if not already present
                    if source_url not in existing_sources:
                        existing_sources.append(source_url)
                    
                    # Update edge attributes
                    nx.set_edge_attributes(self.graph, {(head, tail): {'sources': existing_sources}})
                else:
                    # Create new edge with a list containing the single source
                    self.graph.add_edge(head, tail, relation=relation, sources=[source_url])

    def get_graph_stats(self):
        return {
            "nodes": self.graph.number_of_nodes(),
            "edges": self.graph.number_of_edges()
        }

# --- TEST BLOCK ---
if __name__ == "__main__":
    print("Testing GraphBuilder (Atomic Entities & Relevance)...")
    gb = GraphBuilder()
    
    # Simulation: A text with relevant info AND noise
    noisy_text = """
    SOURCE: ScienceDaily
    Albert Einstein was awarded the 1921 Nobel Prize in Physics for his discovery of the photoelectric effect.
    He did not receive it for the Theory of Relativity.
    In other news, the Australian Government has released new tax guidelines.
    """
    
    query_context = "Why did Einstein win the Nobel Prize?"
    
    print(f"Context: {query_context}")
    print("Extracting Logic...")
    
    data = gb.extract_triples(noisy_text, context_query=query_context)
    print(f"Raw Data: {data}")
    
    # Validation
    str_data = str(data)
    if "Australian" not in str_data and "photoelectric effect" in str_data.lower():
        print("SUCCESS: Noise filtered out.")
    else:
        print("FAILURE: Relevance filter failed.")
        
    # Check for atomic entities
    for t in data.get('triples', []):
        if len(t['head'].split()) > 6 or len(t['tail'].split()) > 6:
             print(f"WARNING: Long entity detected: {t}")
        else:
             print(f"Atomic Entity: {t['head']} -> {t['tail']}")