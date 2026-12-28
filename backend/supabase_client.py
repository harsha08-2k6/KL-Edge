import os
import threading
import time
from supabase import create_client, Client
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()

# Initialize Supabase client
supabase: Client = None
init_error = None
_supabase_lock = threading.Lock()

if SUPABASE_URL and SUPABASE_KEY:
    try:
        supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    except Exception as e:
        init_error = str(e)
        print(f"Failed to initialize Supabase client: {e}")
else:
    init_error = f"Missing env vars. URL present: {bool(SUPABASE_URL)}, Key present: {bool(SUPABASE_KEY)}"

def get_supabase():
    return supabase

def get_init_error():
    return init_error


def execute_supabase_safe(fn, retries: int = 2):
    """Serialize synchronous supabase-py calls across threads and retry transient socket errors."""
    last_exc = None
    for attempt in range(retries + 1):
        try:
            with _supabase_lock:
                return fn()
        except Exception as exc:
            last_exc = exc
            msg = str(exc)
            is_transient = (
                isinstance(exc, OSError)
                or "10035" in msg
                or "non-blocking socket" in msg.lower()
                or "timeout" in msg.lower()
                or "reset by peer" in msg.lower()
            )
            if is_transient and attempt < retries:
                time.sleep(0.05 * (attempt + 1))
                continue
            raise
    raise last_exc
