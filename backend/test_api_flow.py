import asyncio
import httpx

async def test_full_flow():
    async with httpx.AsyncClient(timeout=120.0) as client:
        # Create a business
        r = await client.post('http://127.0.0.1:8000/api/v1/businesses', json={
            'name': 'Test Business',
            'website': 'https://test.com',
            'industry': 'E-commerce',
            'location': 'San Francisco, CA'
        })
        print(f'Create Business: {r.status_code} - {r.json()}')
        business_id = r.json()['id']
        
        # Discover competitors
        r = await client.post('http://127.0.0.1:8000/api/v1/competitors/discover', json={
            'query': 'bookstore',
            'limit': 5
        })
        data = r.json()
        print(f'Discover Competitors: {r.status_code} - found {len(data["result"]["links"])} results')
        
        # Run scan
        r = await client.post('http://127.0.0.1:8000/api/v1/scans/run', json={
            'business_id': business_id
        })
        print(f'Run Scan: {r.status_code} - {r.json()}')

asyncio.run(test_full_flow())