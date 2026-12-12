import asyncio
import sys
sys.path.insert(0, '.')
from app.db.session import engine
from app.db.base import Base

async def create_tables():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print('Tables created')
    
    # Check tables
    import sqlite3
    conn = sqlite3.connect('market_watch.db')
    cursor = conn.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    tables = cursor.fetchall()
    print('Tables:', tables)
    conn.close()

asyncio.run(create_tables())