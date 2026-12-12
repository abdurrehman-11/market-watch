#!/usr/bin/env python3
"""
Helper script to retrieve the Telegram chat ID from bot updates.
Run from the backend directory: python scripts/get_telegram_chat_id.py
"""

import os
import sys
from pathlib import Path

import httpx
from dotenv import load_dotenv


def main():
    # Load .env from backend directory
    backend_dir = Path(__file__).parent.parent
    env_path = backend_dir / ".env"
    
    if not env_path.exists():
        print(f"Error: .env file not found at {env_path}")
        sys.exit(1)
    
    load_dotenv(env_path)
    
    bot_token = os.getenv("TELEGRAM_BOT_TOKEN")
    if not bot_token:
        print("Error: TELEGRAM_BOT_TOKEN not set in .env")
        print("Add TELEGRAM_BOT_TOKEN=<your_bot_token> to backend/.env")
        sys.exit(1)
    
    url = f"https://api.telegram.org/bot{bot_token}/getUpdates"
    
    try:
        response = httpx.get(url, timeout=10.0)
        response.raise_for_status()
    except httpx.TimeoutException:
        print("Error: Request to Telegram API timed out")
        sys.exit(1)
    except httpx.RequestError as e:
        print(f"Error: Network request failed - {e}")
        sys.exit(1)
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 401:
            print("Error: Invalid bot token")
        else:
            print(f"Error: Telegram API returned {e.response.status_code}")
        sys.exit(1)
    
    data = response.json()
    
    if not data.get("ok"):
        print(f"Error: Telegram API error - {data.get('description', 'Unknown error')}")
        sys.exit(1)
    
    updates = data.get("result", [])
    if not updates:
        print("No updates found. Send a message (e.g. /start) to your bot first, then run this script again.")
        sys.exit(1)
    
    # Get the latest update with a message
    for update in reversed(updates):
        message = update.get("message") or update.get("edited_message")
        if message and message.get("chat"):
            chat_id = message["chat"]["id"]
            print(chat_id)
            return
    
    print("No valid chat message found in updates. Send a message to your bot first.")
    sys.exit(1)


if __name__ == "__main__":
    main()