# LogicGraphAI 🧠🔍

**A Neuro-Symbolic Truth Engine & Investigative Agent**

LogicGraphAI is an autonomous research system that goes beyond simple RAG (Retrieval-Augmented Generation). Instead of just retrieving text chunks, it builds dynamic **Knowledge Graphs** from live web searches and documents, using deterministic logic to verify facts and eliminate hallucinations.

## Core Philosophy: "Neuro-Symbolic" AI

Most AI models "guess" the next word. LogicGraphAI builds a **logic structure** first.

1. **Neural (LLM):** creative extraction of entities and relationships from text.
2. **Symbolic (Graph):** deterministic pathfinding (A  B  C) to verify if a connection actually exists.

If the graph cannot find a path between "Einstein" and "Relativity" based *only* on the verified evidence, the system refuses to confirm the connection—preventing confident hallucinations.

---

## Key Features

### 1. Autonomous Deep Research (`web_agent.py`)

* **Query Expansion:** Breaks complex user questions into multiple specific search vectors.
* **Credibility Firewall:** Automatically blocks low-quality sources (social media, forums, tabloids) to ensure high-fidelity data.
* **Live Web Access:** Uses Serper.dev (Google Search API) to fetch real-time information.

### 2. Dynamic Graph Construction (`graph_builder.py`)

* **Atomic Extraction:** Parses unstructured text into strict `(Subject, Predicate, Object)` triples using Gemini 2.0 Flash.
* **Context-Aware:** Filters out noise (ads, navigational text) by keeping only facts relevant to the user's specific query.
* **Multi-Source Consensus:** Merges identical edges from different sources, strengthening the confidence of confirmed facts.

### 3. Logic Verification Engine (`query_engine.py`)

* **Pathfinding:** Uses NetworkX to find the shortest logical path between the query's subject and object.
* **"The Supreme Court":** A specialized LLM step acts as a judge, analyzing the found path to issue a verdict:
* **Tier 1:** Confirmed Truth.
* **Tier 1 Negative:** Confirmed Falsehood (Debunked).
* **Tier 2:** Plausible but Unverified (Gap in evidence).


* **Gap Analysis:** If no path is found, the system explains *why* (e.g., "I found facts about X, but no link to Y").

### 4. Advanced Analysis Tools (`main.py`)

* **Conflict Detection:** Analyzes multiple sources to flag contradictions (e.g., Source A says "Safe," Source B says "Dangerous") and alerts the user.
* **Follow-up Generator:** Suggests 3 relevant, curiosity-driven questions based on the findings to guide further research.

### 5. Document Ingestion (`ingestion.py`)

* **Universal Loader:** Seamlessly ingests PDFs (via PyMuPDF) and URLs (via LangChain).
* **Smart Cleaning:** Standardizes text while preserving paragraph structure for better graph extraction.

---

## Architecture Overview

The system follows a strict pipeline to ensure accuracy:

1. **User Input:** The user asks a question or uploads a PDF.
2. **Contextualization:** The input is rewritten into a standalone search query based on chat history.
3. **Data Gathering:**
* **Web Mode:** The `WebAgent` searches Google, filters results, and downloads content.
* **File Mode:** `ingestion.py` extracts text from uploaded documents.


4. **Graph Extraction:** `GraphBuilder` converts the raw text into a Directed Graph (NetworkX).
5. **Logic Execution:**
* `QueryEngine` identifies the Start and End nodes of the query.
* It attempts to find a connected path in the graph.
* It passes the path to the "Supreme Court" LLM for a verdict.


6. **Synthesis:** The final answer is generated *only* using the facts present in the verified graph path.

---

## Tech Stack

* **Backend:** Python 3.11+, FastAPI, Uvicorn
* **AI Models:** Google Gemini 2.0 Flash (`google-genai`)
* **Graph Theory:** NetworkX
* **Search:** Serper.dev API
* **Data Processing:** LangChain, PyMuPDF, Beautiful Soup

---

## Getting Started

### Prerequisites

* Python 3.10 or higher
* A Google Gemini API Key (AI Studio)
* A Serper.dev API Key (Google Search)

### Installation

1. **Clone the repository:**
```bash
git clone https://github.com/yourusername/LogicGraphAI.git
cd LogicGraphAI/backend

```


2. **Create a Virtual Environment:**
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

```


3. **Install Dependencies:**
```bash
pip install -r requirements.txt

```


4. **Configure Environment:**
Create a `.env` file in the `backend` folder:
```env
GOOGLE_API_KEY=your_gemini_key_here
SERPER_API_KEY=your_serper_key_here

```


5. **Run the Server:**
```bash
uvicorn main:app --reload

```


The API will be live at `http://localhost:8000`.

---

## Project Structure

```
LogicGraphAI/
├── backend/
│   ├── main.py              # API Entry point & Orchestration
│   ├── src/
│   │   ├── web_agent.py     # Search & Credibility Filtering
│   │   ├── graph_builder.py # LLM-to-Graph Extraction
│   │   ├── query_engine.py  # Pathfinding & Logic Verification
│   │   └── ingestion.py     # PDF & URL Loading
│   └── requirements.txt     # Dependencies
└── frontend/                # (Next.js Project Folder)

```
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request
