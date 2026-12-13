"""add users table and businesses.owner_id

Revision ID: add7b7ad0634
Revises: ba1d822f2f4a
Create Date: 2026-12-13

Existing businesses keep owner_id = NULL after this migration. NULL-owned
businesses are invisible to all authenticated users until an operator
explicitly backfills them to a registered account (see
backend/scripts/backfill_business_owners.py).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'add7b7ad0634'
down_revision: Union[str, None] = 'ba1d822f2f4a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'users',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('name', sa.String(length=200), nullable=False),
        sa.Column('email', sa.String(length=320), nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
    )
    op.create_index('ix_users_email', 'users', ['email'], unique=False)

    # batch mode so the new foreign key also works on SQLite.
    with op.batch_alter_table('businesses') as batch_op:
        batch_op.add_column(
            sa.Column('owner_id', sa.UUID(), nullable=True)
        )
        batch_op.create_foreign_key(
            'fk_businesses_owner_id_users', 'users', ['owner_id'], ['id'], ondelete='SET NULL'
        )
        batch_op.create_index('ix_businesses_owner_id', ['owner_id'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('businesses') as batch_op:
        batch_op.drop_index('ix_businesses_owner_id')
        batch_op.drop_constraint('fk_businesses_owner_id_users', type_='foreignkey')
        batch_op.drop_column('owner_id')

    op.drop_index('ix_users_email', table_name='users')
    op.drop_table('users')
