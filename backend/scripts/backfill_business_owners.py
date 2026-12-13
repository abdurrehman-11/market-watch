"""Assign pre-auth businesses (owner_id IS NULL) to one registered user.

Run from the backend directory after the users migration and after the
target account has signed up:

    python scripts/backfill_business_owners.py --email owner@example.com
    python scripts/backfill_business_owners.py --email owner@example.com --dry-run

Only businesses with owner_id IS NULL are touched, so the script is
idempotent and never reassigns a business that already has an owner.
NULL-owned businesses are invisible to every user until backfilled.
"""

import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func, select, update  # noqa: E402

from app.db.session import async_session  # noqa: E402
from app.models.base import Business, User, normalize_email  # noqa: E402


async def backfill(email: str, dry_run: bool) -> int:
    normalized = normalize_email(email)
    async with async_session() as session:
        result = await session.execute(select(User).where(User.email == normalized))
        user = result.scalar_one_or_none()
        if user is None:
            print(
                f"ERROR: no registered user with email {normalized!r}. "
                "Sign up with that email first (POST /api/v1/auth/signup), then re-run.",
                file=sys.stderr,
            )
            return 1

        count_result = await session.execute(
            select(func.count()).select_from(Business).where(Business.owner_id.is_(None))
        )
        orphaned = count_result.scalar_one()

        if dry_run:
            print(f"DRY RUN: {orphaned} unowned business(es) would be assigned to {normalized}")
            return 0

        await session.execute(
            update(Business).where(Business.owner_id.is_(None)).values(owner_id=user.id)
        )
        await session.commit()
        print(f"Assigned {orphaned} unowned business(es) to {normalized}")
        return 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--email", required=True, help="Email of an already-registered user")
    parser.add_argument("--dry-run", action="store_true", help="Report the count without writing")
    args = parser.parse_args()
    sys.exit(asyncio.run(backfill(args.email, args.dry_run)))


if __name__ == "__main__":
    main()
