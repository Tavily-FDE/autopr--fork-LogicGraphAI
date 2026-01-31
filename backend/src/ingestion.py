import os
import tempfile
import fitz  # PyMuPDF
import re
from dotenv import load_dotenv

# --- CONFIGURATION ---
# Set User Agent BEFORE importing LangChain
os.environ["USER_AGENT"] = "LogiGraphAI/1.0"
from langchain_community.document_loaders import WebBaseLoader
from google import genai

# Load environment variables
load_dotenv()

# Global Configuration
MODEL_ID = "gemini-flash-latest"

def get_gemini_client():
    """
    Initializes the Google GenAI Client.
    """
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise ValueError("GOOGLE_API_KEY not found in environment variables.")
    
    return genai.Client(api_key=api_key)

def clean_text(text: str) -> str:
    """
    Standardizes text while PRESERVING structure.
    - Removes excessive whitespace but keeps paragraph breaks.
    - Fixes common scraping artifacts.
    """
    if not text:
        return ""
        
    # Replace multiple newlines with a unique marker, then clean spaces, then restore marker
    # This ensures we don't lose the distinction between headers/paragraphs
    text = re.sub(r'\n\s*\n', ' <PARAGRAPH> ', text) 
    text = " ".join(text.split()) # Collapse multiple spaces/tabs
    text = text.replace(' <PARAGRAPH> ', '\n\n') # Restore paragraphs
    
    return text.strip()

def ingest_pdf(uploaded_file) -> str:
    """
    Handles Streamlit UploadedFile objects (RAM-based).
    """
    text_content = []
    
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp_file:
        tmp_file.write(uploaded_file.read())
        tmp_path = tmp_file.name

    try:
        doc = fitz.open(tmp_path)
        for page in doc:
            # We add a newline per page to separate context
            text_content.append(page.get_text() + "\n")
        doc.close()
    except Exception as e:
        return f"Error reading PDF: {e}"
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    return clean_text("".join(text_content))

def ingest_url(url: str) -> str:
    """
    Scrapes clean text from a URL using LangChain.
    """
    try:
        loader = WebBaseLoader(url)
        docs = loader.load()
        # Combine all docs (usually just one for a URL)
        full_text = "\n\n".join([d.page_content for d in docs])
        cleaned = clean_text(full_text)
        
        # Fallback if scraping failed to get substantial text
        if len(cleaned) < 50: 
            return f"[Warning: No readable text found at {url}]"
            
        return cleaned
    except Exception as e:
        return f"[Error scraping {url}: {str(e)}]"

def master_ingest(source, source_type: str) -> str:
    """
    Central Router.
    """
    if source_type == 'pdf':
        return ingest_pdf(source)
    elif source_type == 'url':
        return ingest_url(source)
    else:
        raise ValueError(f"Unsupported source type: {source_type}")

# --- CONNECTIVITY CHECK ---
if __name__ == "__main__":
    print(f"LogiGraphAI Ingestion Module Loaded.")
    print(f"Testing connection to model: {MODEL_ID}...")
    
    try:
        client = get_gemini_client()
        response = client.models.generate_content(
            model=MODEL_ID, 
            contents="Confirm system readiness."
        )
        print(f"SYSTEM READY. Response: {response.text}")
    except Exception as e:
        print(f"CONNECTION ERROR: {e}")