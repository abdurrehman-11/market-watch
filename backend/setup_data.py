import asyncio
import sys
sys.path.insert(0, '.')
from app.db.session import get_session
from app.models.base import Business, Competitor

async def setup():
    async for session in get_session():
        business = Business(name='Test Business', website='https://test.com')
        session.add(business)
        await session.commit()
        await session.refresh(business)
        
        competitor = Competitor(business_id=business.id, name='Test Competitor', website='https://books.toscrape.com')
        session.add(competitor)
        await session.commit()
        await session.refresh(competitor)
        
        print(f'Business ID: {business.id}')
        print(f'Competitor ID: {competitor.id}')
        return business.id, competitor.id

business_id, competitor_id = asyncio.run(setup())
print('Setup done')