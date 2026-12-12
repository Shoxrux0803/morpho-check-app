"""Create the frozen initial schema on a fresh database.

Existing stamped installations keep their revision. Missing tables are created
for legacy, unversioned installations without dropping their data.
"""

import sqlalchemy as sa

from alembic import op

revision = "e345db41c05e"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    existing = set(sa.inspect(op.get_bind()).get_table_names())
    if "blocked_ips" not in existing:
        op.create_table(
            "blocked_ips",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("ip_address", sa.String(length=64), nullable=False),
            sa.Column("reason", sa.String(length=255), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_blocked_ips_id"), "blocked_ips", ["id"], unique=False)
        op.create_index(
            op.f("ix_blocked_ips_ip_address"),
            "blocked_ips",
            ["ip_address"],
            unique=True,
        )
    if "clinical_settings" not in existing:
        op.create_table(
            "clinical_settings",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("key", sa.String(length=100), nullable=False),
            sa.Column("category", sa.String(length=100), nullable=False),
            sa.Column("label", sa.String(length=255), nullable=True),
            sa.Column("value_json", sa.JSON(), nullable=False),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_clinical_settings_category"),
            "clinical_settings",
            ["category"],
            unique=False,
        )
        op.create_index(
            op.f("ix_clinical_settings_id"), "clinical_settings", ["id"], unique=False
        )
        op.create_index(
            op.f("ix_clinical_settings_key"), "clinical_settings", ["key"], unique=True
        )
    if "role_settings" not in existing:
        op.create_table(
            "role_settings",
            sa.Column("role_name", sa.String(length=50), nullable=False),
            sa.Column("ai_chat_enabled", sa.Boolean(), nullable=True),
            sa.Column("internal_chat_enabled", sa.Boolean(), nullable=True),
            sa.Column(
                "updated_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.PrimaryKeyConstraint("role_name"),
        )
        op.create_index(
            op.f("ix_role_settings_role_name"),
            "role_settings",
            ["role_name"],
            unique=False,
        )
    if "security_events" not in existing:
        op.create_table(
            "security_events",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("event_type", sa.String(length=60), nullable=False),
            sa.Column("severity", sa.String(length=20), nullable=False),
            sa.Column("status", sa.String(length=20), nullable=False),
            sa.Column("email", sa.String(length=120), nullable=True),
            sa.Column("ip_address", sa.String(length=64), nullable=True),
            sa.Column("user_agent", sa.String(length=255), nullable=True),
            sa.Column("method", sa.String(length=12), nullable=True),
            sa.Column("path", sa.String(length=255), nullable=True),
            sa.Column("details", sa.Text(), nullable=True),
            sa.Column("threat_type", sa.String(length=80), nullable=True),
            sa.Column("risk_score", sa.Integer(), nullable=False),
            sa.Column("action_taken", sa.String(length=80), nullable=True),
            sa.Column("matched_signals", sa.Text(), nullable=True),
            sa.Column("attempts", sa.Integer(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.Column("read_at", sa.DateTime(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_security_events_created_at"),
            "security_events",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_email"), "security_events", ["email"], unique=False
        )
        op.create_index(
            "ix_security_events_email_created",
            "security_events",
            ["email", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_event_type"),
            "security_events",
            ["event_type"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_id"), "security_events", ["id"], unique=False
        )
        op.create_index(
            op.f("ix_security_events_ip_address"),
            "security_events",
            ["ip_address"],
            unique=False,
        )
        op.create_index(
            "ix_security_events_ip_created",
            "security_events",
            ["ip_address", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_read_at"),
            "security_events",
            ["read_at"],
            unique=False,
        )
        op.create_index(
            "ix_security_events_risk_created",
            "security_events",
            ["risk_score", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_risk_score"),
            "security_events",
            ["risk_score"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_severity"),
            "security_events",
            ["severity"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_status"),
            "security_events",
            ["status"],
            unique=False,
        )
        op.create_index(
            "ix_security_events_status_created",
            "security_events",
            ["status", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_security_events_threat_created",
            "security_events",
            ["threat_type", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_security_events_threat_type"),
            "security_events",
            ["threat_type"],
            unique=False,
        )
        op.create_index(
            "ix_security_events_type_created",
            "security_events",
            ["event_type", "created_at"],
            unique=False,
        )
    if "users" not in existing:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("email", sa.String(length=120), nullable=True),
            sa.Column("hashed_password", sa.String(length=255), nullable=True),
            sa.Column("region", sa.String(length=100), nullable=True),
            sa.Column("district", sa.String(length=100), nullable=True),
            sa.Column("mahalla", sa.String(length=150), nullable=True),
            sa.Column("address", sa.String(length=255), nullable=True),
            sa.Column("latitude", sa.Float(), nullable=True),
            sa.Column("longitude", sa.Float(), nullable=True),
            sa.Column("phone", sa.String(length=50), nullable=True),
            sa.Column("research_topic", sa.String(length=500), nullable=True),
            sa.Column("research_type", sa.String(length=100), nullable=True),
            sa.Column("research_area", sa.String(length=255), nullable=True),
            sa.Column("scientific_supervisor", sa.String(length=200), nullable=True),
            sa.Column("role", sa.String(length=30), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.Column("last_active_at", sa.DateTime(), nullable=True),
            sa.Column("last_form_open_at", sa.DateTime(), nullable=True),
            sa.Column("total_entry_time_seconds", sa.Integer(), nullable=True),
            sa.Column("completed_entries_count", sa.Integer(), nullable=True),
            sa.Column("is_deleted", sa.Integer(), nullable=True),
            sa.Column("deleted_at", sa.DateTime(), nullable=True),
            sa.Column("deleted_by_id", sa.Integer(), nullable=True),
            sa.Column("is_restricted", sa.Integer(), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            "ix_users_deleted_deleted_at",
            "users",
            ["is_deleted", "deleted_at"],
            unique=False,
        )
        op.create_index(op.f("ix_users_district"), "users", ["district"], unique=False)
        op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
        op.create_index(
            op.f("ix_users_is_deleted"), "users", ["is_deleted"], unique=False
        )
        op.create_index(
            op.f("ix_users_is_restricted"), "users", ["is_restricted"], unique=False
        )
        op.create_index(
            op.f("ix_users_last_active_at"), "users", ["last_active_at"], unique=False
        )
        op.create_index(op.f("ix_users_mahalla"), "users", ["mahalla"], unique=False)
        op.create_index(op.f("ix_users_region"), "users", ["region"], unique=False)
        op.create_index(op.f("ix_users_role"), "users", ["role"], unique=False)
        op.create_index(
            "ix_users_role_active", "users", ["role", "is_deleted"], unique=False
        )
    if "audit_logs" not in existing:
        op.create_table(
            "audit_logs",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=True),
            sa.Column("action", sa.String(length=50), nullable=False),
            sa.Column("target_type", sa.String(length=50), nullable=True),
            sa.Column("target_id", sa.Integer(), nullable=True),
            sa.Column("details", sa.Text(), nullable=True),
            sa.Column("ip_address", sa.String(length=45), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_audit_logs_action"), "audit_logs", ["action"], unique=False
        )
        op.create_index(
            "ix_audit_logs_action_created",
            "audit_logs",
            ["action", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_audit_logs_created_at"), "audit_logs", ["created_at"], unique=False
        )
        op.create_index(op.f("ix_audit_logs_id"), "audit_logs", ["id"], unique=False)
        op.create_index(
            "ix_audit_logs_target",
            "audit_logs",
            ["target_type", "target_id"],
            unique=False,
        )
        op.create_index(
            op.f("ix_audit_logs_target_id"), "audit_logs", ["target_id"], unique=False
        )
        op.create_index(
            op.f("ix_audit_logs_target_type"),
            "audit_logs",
            ["target_type"],
            unique=False,
        )
        op.create_index(
            "ix_audit_logs_user_created",
            "audit_logs",
            ["user_id", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_audit_logs_user_id"), "audit_logs", ["user_id"], unique=False
        )
    if "chat_messages" not in existing:
        op.create_table(
            "chat_messages",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("sender_id", sa.Integer(), nullable=False),
            sa.Column("recipient_id", sa.Integer(), nullable=True),
            sa.Column("reply_to_id", sa.Integer(), nullable=True),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("file_url", sa.Text(), nullable=True),
            sa.Column("message_type", sa.String(length=50), nullable=True),
            sa.Column("is_read", sa.Boolean(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.ForeignKeyConstraint(
                ["recipient_id"],
                ["users.id"],
            ),
            sa.ForeignKeyConstraint(
                ["reply_to_id"],
                ["chat_messages.id"],
            ),
            sa.ForeignKeyConstraint(
                ["sender_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_chat_messages_created_at"),
            "chat_messages",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_chat_messages_is_read"), "chat_messages", ["is_read"], unique=False
        )
        op.create_index(
            op.f("ix_chat_messages_message_type"),
            "chat_messages",
            ["message_type"],
            unique=False,
        )
        op.create_index(
            op.f("ix_chat_messages_recipient_id"),
            "chat_messages",
            ["recipient_id"],
            unique=False,
        )
        op.create_index(
            "ix_chat_messages_recipient_sender_read",
            "chat_messages",
            ["recipient_id", "sender_id", "is_read"],
            unique=False,
        )
        op.create_index(
            op.f("ix_chat_messages_sender_id"),
            "chat_messages",
            ["sender_id"],
            unique=False,
        )
        op.create_index(
            "ix_chat_messages_sender_recipient_created",
            "chat_messages",
            ["sender_id", "recipient_id", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_chat_messages_type_created",
            "chat_messages",
            ["message_type", "created_at"],
            unique=False,
        )
    if "login_verification_codes" not in existing:
        op.create_table(
            "login_verification_codes",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("device_id_hash", sa.String(length=64), nullable=False),
            sa.Column("code_hash", sa.String(length=255), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=True),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_login_verification_codes_device_id_hash"),
            "login_verification_codes",
            ["device_id_hash"],
            unique=False,
        )
        op.create_index(
            op.f("ix_login_verification_codes_expires_at"),
            "login_verification_codes",
            ["expires_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_login_verification_codes_user_id"),
            "login_verification_codes",
            ["user_id"],
            unique=False,
        )
    if "patient_analysis" not in existing:
        op.create_table(
            "patient_analysis",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("id_code", sa.String(length=50), nullable=True),
            sa.Column("name", sa.String(length=100), nullable=False),
            sa.Column("region", sa.String(length=100), nullable=True),
            sa.Column("district", sa.String(length=100), nullable=True),
            sa.Column("mahalla", sa.String(length=150), nullable=True),
            sa.Column("address", sa.String(length=255), nullable=True),
            sa.Column("examination_date", sa.String(length=50), nullable=True),
            sa.Column("birth_date", sa.String(length=50), nullable=True),
            sa.Column("preschool_institution", sa.String(length=255), nullable=True),
            sa.Column("gender", sa.String(length=10), nullable=False),
            sa.Column("age", sa.Integer(), nullable=False),
            sa.Column("age_months", sa.Integer(), nullable=True),
            sa.Column("age_days", sa.Integer(), nullable=True),
            sa.Column("height", sa.Float(), nullable=False),
            sa.Column("weight", sa.Float(), nullable=False),
            sa.Column("chest", sa.Float(), nullable=False),
            sa.Column("waist", sa.Float(), nullable=False),
            sa.Column("hip", sa.Float(), nullable=False),
            sa.Column("head", sa.Float(), nullable=False),
            sa.Column("shoulder_length", sa.Float(), nullable=True),
            sa.Column("shoulder_breadth", sa.Float(), nullable=True),
            sa.Column("shoulder_circumference", sa.Float(), nullable=True),
            sa.Column("arm_elbow_length", sa.Float(), nullable=True),
            sa.Column("hand_length", sa.Float(), nullable=True),
            sa.Column("thigh_length", sa.Float(), nullable=True),
            sa.Column("thigh_circumference", sa.Float(), nullable=True),
            sa.Column("calf_length", sa.Float(), nullable=True),
            sa.Column("calf_circumference", sa.Float(), nullable=True),
            sa.Column("foot_length", sa.Float(), nullable=True),
            sa.Column("body_length", sa.Float(), nullable=True),
            sa.Column("father_height", sa.Float(), nullable=True),
            sa.Column("mother_height", sa.Float(), nullable=True),
            sa.Column("parents_phone", sa.String(length=50), nullable=True),
            sa.Column("bmi", sa.Float(), nullable=False),
            sa.Column("z_score", sa.Float(), nullable=False),
            sa.Column("somatotype", sa.String(length=50), nullable=False),
            sa.Column("total_body_water", sa.Float(), nullable=True),
            sa.Column("fat_percent", sa.Float(), nullable=True),
            sa.Column("fat_mass", sa.Float(), nullable=True),
            sa.Column("muscle_mass", sa.Float(), nullable=True),
            sa.Column("bone_mass", sa.Float(), nullable=True),
            sa.Column("acm", sa.Float(), nullable=True),
            sa.Column("visceral_fat", sa.Float(), nullable=True),
            sa.Column("recommendations", sa.Text(), nullable=False),
            sa.Column("ai_recommendations", sa.Text(), nullable=True),
            sa.Column("doctor_note", sa.Text(), nullable=True),
            sa.Column("consent_confirmed", sa.Integer(), nullable=False),
            sa.Column("consent_guardian_name", sa.String(length=255), nullable=True),
            sa.Column(
                "consent_guardian_relationship", sa.String(length=100), nullable=True
            ),
            sa.Column("consent_guardian_phone", sa.String(length=50), nullable=True),
            sa.Column("consent_confirmed_at", sa.DateTime(), nullable=True),
            sa.Column("consent_policy_version", sa.String(length=50), nullable=True),
            sa.Column("created_by_id", sa.Integer(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.Column("is_deleted", sa.Integer(), nullable=False),
            sa.Column("deleted_by_id", sa.Integer(), nullable=True),
            sa.Column("deleted_at", sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(
                ["created_by_id"],
                ["users.id"],
            ),
            sa.ForeignKeyConstraint(
                ["deleted_by_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            op.f("ix_patient_analysis_age"), "patient_analysis", ["age"], unique=False
        )
        op.create_index(
            "ix_patient_analysis_child_history",
            "patient_analysis",
            ["name", "birth_date", "gender", "is_deleted", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_consent_confirmed"),
            "patient_analysis",
            ["consent_confirmed"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_created_at"),
            "patient_analysis",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_created_by_id"),
            "patient_analysis",
            ["created_by_id"],
            unique=False,
        )
        op.create_index(
            "ix_patient_analysis_deleted_created",
            "patient_analysis",
            ["is_deleted", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_patient_analysis_deleted_deleted_at",
            "patient_analysis",
            ["is_deleted", "deleted_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_district"),
            "patient_analysis",
            ["district"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_examination_date"),
            "patient_analysis",
            ["examination_date"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_gender"),
            "patient_analysis",
            ["gender"],
            unique=False,
        )
        op.create_index(
            "ix_patient_analysis_gender_age_active",
            "patient_analysis",
            ["gender", "age", "is_deleted"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_id_code"),
            "patient_analysis",
            ["id_code"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_is_deleted"),
            "patient_analysis",
            ["is_deleted"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_mahalla"),
            "patient_analysis",
            ["mahalla"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_name"), "patient_analysis", ["name"], unique=False
        )
        op.create_index(
            "ix_patient_analysis_owner_active_created",
            "patient_analysis",
            ["created_by_id", "is_deleted", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_patient_analysis_region"),
            "patient_analysis",
            ["region"],
            unique=False,
        )
        op.create_index(
            "ix_patient_analysis_region_active_created",
            "patient_analysis",
            ["region", "is_deleted", "created_at"],
            unique=False,
        )
    if "payments" not in existing:
        op.create_table(
            "payments",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=True),
            sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
            sa.Column("currency", sa.String(length=10), nullable=True),
            sa.Column("method", sa.String(length=30), nullable=True),
            sa.Column("status", sa.String(length=30), nullable=True),
            sa.Column("description", sa.String(length=255), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(op.f("ix_payments_id"), "payments", ["id"], unique=False)
        op.create_index(
            op.f("ix_payments_status"), "payments", ["status"], unique=False
        )
        op.create_index(
            "ix_payments_status_created",
            "payments",
            ["status", "created_at"],
            unique=False,
        )
        op.create_index(
            "ix_payments_user_created",
            "payments",
            ["user_id", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_payments_user_id"), "payments", ["user_id"], unique=False
        )
    if "research_records" not in existing:
        op.create_table(
            "research_records",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("created_by_id", sa.Integer(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.Column("full_name", sa.String(length=255), nullable=True),
            sa.Column("school_name", sa.String(length=255), nullable=True),
            sa.Column("settlement", sa.String(length=255), nullable=True),
            sa.Column("birth_place", sa.String(length=255), nullable=True),
            sa.Column("birth_date", sa.String(length=50), nullable=True),
            sa.Column("gender", sa.String(length=20), nullable=True),
            sa.Column("father_nationality", sa.String(length=100), nullable=True),
            sa.Column("mother_nationality", sa.String(length=100), nullable=True),
            sa.Column("living_since", sa.String(length=100), nullable=True),
            sa.Column("enrolled_date", sa.String(length=100), nullable=True),
            sa.Column("living_conditions", sa.String(length=255), nullable=True),
            sa.Column("labor_regime", sa.String(length=255), nullable=True),
            sa.Column("past_illnesses", sa.String(length=255), nullable=True),
            sa.Column("children_count", sa.Integer(), nullable=True),
            sa.Column("child_order", sa.Integer(), nullable=True),
            sa.Column("feeding_type", sa.String(length=100), nullable=True),
            sa.Column("parents_marriage", sa.String(length=100), nullable=True),
            sa.Column("mother_health_status", sa.String(length=255), nullable=True),
            sa.Column("parents_phone", sa.String(length=50), nullable=True),
            sa.Column("consent_confirmed", sa.Integer(), nullable=False),
            sa.Column("consent_guardian_name", sa.String(length=255), nullable=True),
            sa.Column(
                "consent_guardian_relationship", sa.String(length=100), nullable=True
            ),
            sa.Column("consent_guardian_phone", sa.String(length=50), nullable=True),
            sa.Column("consent_confirmed_at", sa.DateTime(), nullable=True),
            sa.Column("consent_policy_version", sa.String(length=50), nullable=True),
            sa.Column("examination_date", sa.String(length=50), nullable=True),
            sa.Column("lower_leg_total", sa.Float(), nullable=True),
            sa.Column("lower_leg_spina_iliaca", sa.Float(), nullable=True),
            sa.Column("lower_leg_symphysion", sa.Float(), nullable=True),
            sa.Column("lower_leg_length", sa.Float(), nullable=True),
            sa.Column("tibiale_height", sa.Float(), nullable=True),
            sa.Column("pelvic_width", sa.Float(), nullable=True),
            sa.Column("thigh_length", sa.Float(), nullable=True),
            sa.Column("thigh_circumference", sa.Float(), nullable=True),
            sa.Column("calf_length", sa.Float(), nullable=True),
            sa.Column("calf_circumference", sa.Float(), nullable=True),
            sa.Column("foot_length", sa.Float(), nullable=True),
            sa.Column("teeth_count", sa.Integer(), nullable=True),
            sa.Column("menstruation_start", sa.String(length=50), nullable=True),
            sa.Column("skull_longitudinal", sa.Float(), nullable=True),
            sa.Column("skull_transverse", sa.Float(), nullable=True),
            sa.Column("head_circumference", sa.Float(), nullable=True),
            sa.Column("forehead_transverse", sa.Float(), nullable=True),
            sa.Column("skull_height", sa.Float(), nullable=True),
            sa.Column("skull_base_length", sa.Float(), nullable=True),
            sa.Column("skull_base_width", sa.Float(), nullable=True),
            sa.Column("face_bizygomatic", sa.Float(), nullable=True),
            sa.Column("face_bigonial", sa.Float(), nullable=True),
            sa.Column("face_morphological_height", sa.Float(), nullable=True),
            sa.Column("face_physiognomic_height", sa.Float(), nullable=True),
            sa.Column("nose_height", sa.Float(), nullable=True),
            sa.Column("nose_width", sa.Float(), nullable=True),
            sa.Column("outer_canthal_width", sa.Float(), nullable=True),
            sa.Column("inner_canthal_width", sa.Float(), nullable=True),
            sa.Column("lips_mucosa_height", sa.Float(), nullable=True),
            sa.Column("mouth_width", sa.Float(), nullable=True),
            sa.Column("chest_standing_height", sa.Float(), nullable=True),
            sa.Column("chest_sitting_height", sa.Float(), nullable=True),
            sa.Column("weight", sa.Float(), nullable=True),
            sa.Column("trunk_length", sa.Float(), nullable=True),
            sa.Column("torso_length", sa.Float(), nullable=True),
            sa.Column("chest_circumference_pause", sa.Float(), nullable=True),
            sa.Column("chest_circumference_inhale", sa.Float(), nullable=True),
            sa.Column("chest_circumference_exhale", sa.Float(), nullable=True),
            sa.Column("waist_circumference", sa.Float(), nullable=True),
            sa.Column("abdomen_circumference", sa.Float(), nullable=True),
            sa.Column("upper_segment_length", sa.Float(), nullable=True),
            sa.Column("chest_transverse_diameter", sa.Float(), nullable=True),
            sa.Column("chest_anteroposterior_diameter", sa.Float(), nullable=True),
            sa.Column("chest_height", sa.Float(), nullable=True),
            sa.Column("arm_length", sa.Float(), nullable=True),
            sa.Column("shoulder_length", sa.Float(), nullable=True),
            sa.Column("shoulder_width", sa.Float(), nullable=True),
            sa.Column("arm_circumference_total", sa.Float(), nullable=True),
            sa.Column("shoulder_circumference_rest", sa.Float(), nullable=True),
            sa.Column("shoulder_circumference_flexed", sa.Float(), nullable=True),
            sa.Column("forearm_length", sa.Float(), nullable=True),
            sa.Column("hand_length", sa.Float(), nullable=True),
            sa.Column("dynamometry", sa.Float(), nullable=True),
            sa.Column("fat_triceps", sa.Float(), nullable=True),
            sa.Column("fat_biceps", sa.Float(), nullable=True),
            sa.Column("fat_subscapular", sa.Float(), nullable=True),
            sa.Column("fat_iliac", sa.Float(), nullable=True),
            sa.Column("fat_popliteal", sa.Float(), nullable=True),
            sa.Column("father_height", sa.Float(), nullable=True),
            sa.Column("mother_height", sa.Float(), nullable=True),
            sa.Column("is_deleted", sa.Integer(), nullable=False),
            sa.Column("deleted_by_id", sa.Integer(), nullable=True),
            sa.Column("deleted_at", sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(
                ["created_by_id"],
                ["users.id"],
            ),
            sa.ForeignKeyConstraint(
                ["deleted_by_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index(
            "ix_research_records_active_exam_id",
            "research_records",
            ["is_deleted", "examination_date", "id"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_birth_date"),
            "research_records",
            ["birth_date"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_consent_confirmed"),
            "research_records",
            ["consent_confirmed"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_created_at"),
            "research_records",
            ["created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_created_by_id"),
            "research_records",
            ["created_by_id"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_deleted_created",
            "research_records",
            ["is_deleted", "created_at"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_examination_date"),
            "research_records",
            ["examination_date"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_feeding_active",
            "research_records",
            ["feeding_type", "is_deleted"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_full_name"),
            "research_records",
            ["full_name"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_gender"),
            "research_records",
            ["gender"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_gender_active",
            "research_records",
            ["gender", "is_deleted"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_is_deleted"),
            "research_records",
            ["is_deleted"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_marriage_active",
            "research_records",
            ["parents_marriage", "is_deleted"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_owner_active_id",
            "research_records",
            ["created_by_id", "is_deleted", "id"],
            unique=False,
        )
        op.create_index(
            "ix_research_records_owner_exam",
            "research_records",
            ["created_by_id", "examination_date"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_school_name"),
            "research_records",
            ["school_name"],
            unique=False,
        )
        op.create_index(
            op.f("ix_research_records_settlement"),
            "research_records",
            ["settlement"],
            unique=False,
        )
    if "trusted_login_devices" not in existing:
        op.create_table(
            "trusted_login_devices",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("user_id", sa.Integer(), nullable=False),
            sa.Column("device_id_hash", sa.String(length=64), nullable=False),
            sa.Column("user_agent", sa.String(length=255), nullable=True),
            sa.Column("ip_address", sa.String(length=64), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(),
                server_default=sa.text("now()"),
                nullable=True,
            ),
            sa.Column("last_used_at", sa.DateTime(), nullable=True),
            sa.ForeignKeyConstraint(
                ["user_id"],
                ["users.id"],
            ),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint(
                "user_id", "device_id_hash", name="uq_trusted_device_user_hash"
            ),
        )
        op.create_index(
            op.f("ix_trusted_login_devices_device_id_hash"),
            "trusted_login_devices",
            ["device_id_hash"],
            unique=False,
        )
        op.create_index(
            op.f("ix_trusted_login_devices_user_id"),
            "trusted_login_devices",
            ["user_id"],
            unique=False,
        )


def downgrade():
    op.drop_table("trusted_login_devices")
    op.drop_table("research_records")
    op.drop_table("payments")
    op.drop_table("patient_analysis")
    op.drop_table("login_verification_codes")
    op.drop_table("chat_messages")
    op.drop_table("audit_logs")
    op.drop_table("users")
    op.drop_table("security_events")
    op.drop_table("role_settings")
    op.drop_table("clinical_settings")
    op.drop_table("blocked_ips")
