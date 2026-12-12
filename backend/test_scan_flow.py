import asyncio
import httpx

async def test_with_existing_business():
    async with httpx.AsyncClient(timeout=120.0) as client:
        # First check what businesses exist
        r = await client.get('http://127.0.0.1:8000/api/v1/businesses')
        print(f'Businesses: {r.status_code} - {r.json()}')
        
        # If none, we need to check the database directly
        # Let's test the scan endpoint with a dummy business ID
        r = await client.post('http://127.0.0.1:8000/api/v1/scans/run', json={
            'business_id': '51616dff-5822-446b-8913-424b974277c8'
        })
        print(f'Run Scan: {r.status_code} - {r.json()}')

asyncio.run(test_with_existing_business())