"""Add versioned morphology snapshots and measured research BIA, without backfill."""

import sqlalchemy as sa

from alembic import op

revision = "a83f17c2d901"
down_revision = "e72e10b2c5d1"
branch_labels = None
depends_on = None


def upgrade():
    for table, columns in {
        "patient_analysis": ["morphology_indices"],
        "research_records": ["body_composition_raw", "morphology_indices"],
    }.items():
        existing = {c["name"] for c in sa.inspect(op.get_bind()).get_columns(table)}
        for name in columns:
            if name not in existing:
                op.add_column(table, sa.Column(name, sa.JSON(), nullable=True))


def downgrade():
    for table, columns in {
        "patient_analysis": ["morphology_indices"],
        "research_records": ["morphology_indices", "body_composition_raw"],
    }.items():
        with op.batch_alter_table(table) as batch:
            for name in columns:
                batch.drop_column(name)
