import requests
import json
import os
from google import genai
from tavily import TavilyClient
from dotenv import load_dotenv

load_dotenv()

# Global Configuration
MODEL_ID = "gemini-flash-latest"

class WebAgent:
    def __init__(self):
        self.serper_key = os.getenv("SERPER_API_KEY")
        self.gemini_key = os.getenv("GOOGLE_API_KEY")
        self.search_provider = os.getenv("SEARCH_PROVIDER", "serper").lower()

        if self.search_provider == "tavily":
            tavily_key = os.getenv("TAVILY_API_KEY")
            if not tavily_key:
                raise ValueError("Missing TAVILY_API_KEY in .env file. Get one at app.tavily.com")
            self.tavily_client = TavilyClient(api_key=tavily_key)
        else:
            if not self.serper_key:
                raise ValueError("Missing SERPER_API_KEY in .env file. Get one at serper.dev")

        self.client = genai.Client(api_key=self.gemini_key)

    def generate_sub_queries(self, original_query: str):
        """
        Uses Gemini to break a broad question into specific search vectors.
        """
        prompt = f"""
        You are a Research Architect. The user asked: "{original_query}"
        
        GOAL: Generate 3 specific Google search queries to gather evidence.
        
        CRITICAL RULES:
        1. **Disambiguate:** Add context (e.g., "Artemis III NASA mission" vs "Artemis goddess").
        2. **Fact Check Mode:** If the query sounds like a rumor (e.g. "Did X buy Y?"), add keywords like "official announcement", "press release", or "fact check".
        3. **Format:** Return ONLY a JSON array of strings.
        
        Example: ["Artemis II launch date", "SpaceX Starship progress report", "NASA moon mission delays"]
        """
        
        try:
            response = self.client.models.generate_content(
                model=MODEL_ID,
                contents=prompt,
                config={'response_mime_type': 'application/json'}
            )
            return json.loads(response.text)
        except:
            return [original_query, f"{original_query} news", f"{original_query} analysis"]

    def is_trusted_source(self, url: str) -> bool:
        """
        The Credibility Firewall. 
        Blocks social media, forums, and known low-quality domains.
        """
        # 1. The "Auto-Trash" List
        blocked_domains = [
            "facebook.com", "twitter.com", "x.com", "instagram.com", "tiktok.com",
            "reddit.com", "youtube.com", "pinterest.com", "linkedin.com",
            "quora.com", "tumblr.com", "9gag.com", "ifunny.co", "theonion.com", "babylonbee.com"
        ]
        
        # Check against blacklist
        for domain in blocked_domains:
            if domain in url.lower():
                print(f"Blocked Low-Credibility Source: {url}")
                return False
                
        return True

    def search_google(self, query):
        """
        Uses Serper.dev to get official Google Search results.
        """
        url = "https://google.serper.dev/search"
        payload = json.dumps({
            "q": query,
            "num": 8, # Get more results so we can filter out the bad ones
            "tbs": "qdr:y" 
        })
        headers = {
            'X-API-KEY': self.serper_key,
            'Content-Type': 'application/json'
        }

        try:
            response = requests.post(url, headers=headers, data=payload)
            return response.json().get("organic", [])
        except Exception as e:
            print(f"Error searching Google: {e}")
            return []

    def search_tavily(self, query):
        """
        Uses Tavily API to get search results.
        """
        try:
            response = self.tavily_client.search(
                query=query,
                max_results=8,
                search_depth="advanced",
                include_raw_content=False,
            )
            return response.get("results", [])
        except Exception as e:
            print(f"Error searching Tavily: {e}")
            return []

    def deep_research(self, query: str, max_sources=15):
        print(f"Brainstorming research angles for: '{query}'...")
        sub_queries = self.generate_sub_queries(query)
        print(f"Research Plan: {sub_queries}")
        
        all_results = []
        seen_urls = set()
        
        for sq in sub_queries:
            if self.search_provider == "tavily":
                print(f"Tavily Search: {sq}...")
                results = self.search_tavily(sq)

                for r in results:
                    link = r.get('url')

                    if link and link not in seen_urls and self.is_trusted_source(link):
                        seen_urls.add(link)

                        content = r.get('content', '')
                        title = r.get('title', 'Source')

                        if content:
                            all_results.append({
                                "url": link,
                                "title": title,
                                "content": content,
                                "query_context": sq
                            })
            else:
                print(f"Serper Search: {sq}...")
                results = self.search_google(sq)

                for r in results:
                    link = r.get('link')

                    # --- APPLY THE FIREWALL ---
                    if link not in seen_urls and self.is_trusted_source(link):
                        seen_urls.add(link)

                        content = r.get('snippet', '')
                        title = r.get('title', 'Source')

                        if content:
                            all_results.append({
                                "url": link,
                                "title": title,
                                "content": content,
                                "query_context": sq
                            })

        print(f"Retrieved {len(all_results)} VALID sources (filtered for credibility).")
        return all_results[:max_sources]