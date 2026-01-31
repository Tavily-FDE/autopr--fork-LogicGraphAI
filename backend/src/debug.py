import os
from dotenv import load_dotenv
from google import genai

load_dotenv()

def debug_connection():
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        print("CRITICAL: GOOGLE_API_KEY is missing from .env")
        return

    print(f"API Key found (starts with): {api_key[:5]}...")
    
    try:
        client = genai.Client(api_key=api_key)
        print("\n--- 1. Listing Available Models ---")
        # We will just print the raw names to avoid attribute errors
        for m in client.models.list():
            # In some versions it's m.name, in others m.display_name
            # We'll try to print the object string representation
            print(f"Found model: {m.name}")

        print("\n--- 2. Brute Force Connection Test ---")
        candidates = [
            "gemini-1.5-flash",
            "gemini-1.5-flash-001",
            "gemini-1.5-pro",
            "gemini-1.0-pro"
        ]

        for model_id in candidates:
            print(f"Testing: {model_id}...", end=" ")
            try:
                client.models.generate_content(
                    model=model_id, 
                    contents="Ping"
                )
                print("Works")
                print(f"USE THIS MODEL ID: {model_id}")
                return
            except Exception as e:
                print("Didn't work")
                # print(e) # Uncomment to see full error if needed

    except Exception as e:
        print(f"\nClient Initialization Failed: {e}")

if __name__ == "__main__":
    debug_connection()