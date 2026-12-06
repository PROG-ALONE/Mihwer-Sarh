// Generated from the isolated local Supabase schema on 2026-12-05.
// Source: supabase gen types typescript --db-url <isolated-local-db> --schema public
// Do not hand-edit; regenerate after approved migrations.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activation_codes": {
                  Row: {
                    "code_hash": string,"created_at": string,"created_by": string,"disabled_at": string | null,"duration_days": number,"id": string,"max_uses": number,"use_count": number,"valid_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"created_by": string,"disabled_at"?: string | null,"duration_days": number,"id"?: string,"max_uses": number,"use_count"?: number,"valid_until"?: string | null
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"created_by"?: string,"disabled_at"?: string | null,"duration_days"?: number,"id"?: string,"max_uses"?: number,"use_count"?: number,"valid_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "activation_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"activation_redemptions": {
                  Row: {
                    "activation_expires_at": string,"code_id": string,"owner_id": string,"redeemed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activation_expires_at": string,"code_id": string,"owner_id": string,"redeemed_at"?: string
                  }
                  Update: {
                    "activation_expires_at"?: string,"code_id"?: string,"owner_id"?: string,"redeemed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activation_redemptions_code_id_fkey"
      columns: ["code_id"]
isOneToOne: false
      referencedRelation: "activation_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activation_redemptions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_sessions": {
                  Row: {
                    "activity_type": string,"created_at": string,"duration_minutes": number | null,"ended_at": string | null,"id": string,"journey_id": string,"notes": string | null,"owner_id": string,"started_at": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_type": string,"created_at"?: string,"duration_minutes"?: number | null,"ended_at"?: string | null,"id"?: string,"journey_id": string,"notes"?: string | null,"owner_id": string,"started_at": string,"time_zone": string
                  }
                  Update: {
                    "activity_type"?: string,"created_at"?: string,"duration_minutes"?: number | null,"ended_at"?: string | null,"id"?: string,"journey_id"?: string,"notes"?: string | null,"owner_id"?: string,"started_at"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_sessions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_sessions_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"admin_audit_events": {
                  Row: {
                    "action": string,"actor_id": string,"id": number,"occurred_at": string,"safe_metadata": NonNullable<Json>,"target_id": string | null,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id": string,"id"?: never,"occurred_at"?: string,"safe_metadata"?: NonNullable<Json>,"target_id"?: string | null,"target_type": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string,"id"?: never,"occurred_at"?: string,"safe_metadata"?: NonNullable<Json>,"target_id"?: string | null,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_audit_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"attachment_links": {
                  Row: {
                    "attachment_id": string,"created_at": string,"id": string,"note_id": string | null,"owner_id": string,"project_id": string | null,"station_id": string | null,"task_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_id": string,"created_at"?: string,"id"?: string,"note_id"?: string | null,"owner_id": string,"project_id"?: string | null,"station_id"?: string | null,"task_id"?: string | null
                  }
                  Update: {
                    "attachment_id"?: string,"created_at"?: string,"id"?: string,"note_id"?: string | null,"owner_id"?: string,"project_id"?: string | null,"station_id"?: string | null,"task_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachment_links_owner_id_attachment_id_fkey"
      columns: ["owner_id","attachment_id"]
isOneToOne: false
      referencedRelation: "attachments"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "attachment_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attachment_links_owner_id_note_id_fkey"
      columns: ["owner_id","note_id"]
isOneToOne: false
      referencedRelation: "notes"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "attachment_links_owner_id_project_id_fkey"
      columns: ["owner_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "attachment_links_owner_id_station_id_fkey"
      columns: ["owner_id","station_id"]
isOneToOne: false
      referencedRelation: "stations"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "attachment_links_owner_id_task_id_fkey"
      columns: ["owner_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"attachments": {
                  Row: {
                    "byte_size": number,"checksum": string,"content_type": string,"created_at": string,"deleted_at": string | null,"id": string,"object_key": string,"owner_id": string,"state": string
                  }
                  ComputedFields: never
                  Insert: {
                    "byte_size": number,"checksum": string,"content_type": string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"object_key": string,"owner_id": string,"state"?: string
                  }
                  Update: {
                    "byte_size"?: number,"checksum"?: string,"content_type"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"object_key"?: string,"owner_id"?: string,"state"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attachments_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"entity_id": string | null,"entity_type": string,"id": number,"occurred_at": string,"owner_id": string,"request_id": string | null,"safe_metadata": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"entity_id"?: string | null,"entity_type": string,"id"?: never,"occurred_at"?: string,"owner_id": string,"request_id"?: string | null,"safe_metadata"?: NonNullable<Json>
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"occurred_at"?: string,"owner_id"?: string,"request_id"?: string | null,"safe_metadata"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_category_limits": {
                  Row: {
                    "amount_limit": number,"budget_id": string,"category_id": string,"id": string,"owner_id": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_limit": number,"budget_id": string,"category_id": string,"id"?: string,"owner_id": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "amount_limit"?: number,"budget_id"?: string,"category_id"?: string,"id"?: string,"owner_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_category_limits_owner_id_budget_id_fkey"
      columns: ["owner_id","budget_id"]
isOneToOne: false
      referencedRelation: "budgets"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "budget_category_limits_owner_id_category_id_fkey"
      columns: ["owner_id","category_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "budget_category_limits_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "created_at": string,"currency": string,"deleted_at": string | null,"end_date": string | null,"id": string,"name": string,"owner_id": string,"period_kind": string,"start_date": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency": string,"deleted_at"?: string | null,"end_date"?: string | null,"id"?: string,"name": string,"owner_id": string,"period_kind": string,"start_date": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"end_date"?: string | null,"id"?: string,"name"?: string,"owner_id"?: string,"period_kind"?: string,"start_date"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_events": {
                  Row: {
                    "all_day_end": string | null,"all_day_start": string | null,"created_at": string,"deleted_at": string | null,"details": string | null,"end_at": string,"id": string,"journey_id": string,"owner_id": string,"recurrence_rule": string | null,"start_at": string,"time_zone": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day_end"?: string | null,"all_day_start"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"details"?: string | null,"end_at": string,"id"?: string,"journey_id": string,"owner_id": string,"recurrence_rule"?: string | null,"start_at": string,"time_zone": string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "all_day_end"?: string | null,"all_day_start"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"details"?: string | null,"end_at"?: string,"id"?: string,"journey_id"?: string,"owner_id"?: string,"recurrence_rule"?: string | null,"start_at"?: string,"time_zone"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_events_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "calendar_events_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"daily_reflections": {
                  Row: {
                    "created_at": string,"id": string,"intention": string | null,"journey_id": string,"local_date": string,"mood": string | null,"note": string | null,"owner_id": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"intention"?: string | null,"journey_id": string,"local_date": string,"mood"?: string | null,"note"?: string | null,"owner_id": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"intention"?: string | null,"journey_id"?: string,"local_date"?: string,"mood"?: string | null,"note"?: string | null,"owner_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_reflections_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "daily_reflections_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"discount_code_uses": {
                  Row: {
                    "code_id": string,"id": string,"owner_id": string,"payment_reference": string | null,"used_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code_id": string,"id"?: string,"owner_id": string,"payment_reference"?: string | null,"used_at"?: string
                  }
                  Update: {
                    "code_id"?: string,"id"?: string,"owner_id"?: string,"payment_reference"?: string | null,"used_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "discount_code_uses_code_id_fkey"
      columns: ["code_id"]
isOneToOne: false
      referencedRelation: "discount_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "discount_code_uses_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"discount_codes": {
                  Row: {
                    "amount": number,"code_hash": string,"created_at": string,"created_by": string,"currency": string | null,"disabled_at": string | null,"discount_kind": string,"ends_at": string | null,"id": string,"label": string,"max_uses": number,"per_user_limit": number,"starts_at": string | null,"use_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"code_hash": string,"created_at"?: string,"created_by": string,"currency"?: string | null,"disabled_at"?: string | null,"discount_kind": string,"ends_at"?: string | null,"id"?: string,"label": string,"max_uses": number,"per_user_limit"?: number,"starts_at"?: string | null,"use_count"?: number
                  }
                  Update: {
                    "amount"?: number,"code_hash"?: string,"created_at"?: string,"created_by"?: string,"currency"?: string | null,"disabled_at"?: string | null,"discount_kind"?: string,"ends_at"?: string | null,"id"?: string,"label"?: string,"max_uses"?: number,"per_user_limit"?: number,"starts_at"?: string | null,"use_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "discount_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"finance_categories": {
                  Row: {
                    "archived_at": string | null,"id": string,"name": string,"owner_id": string,"transaction_kind": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"id"?: string,"name": string,"owner_id": string,"transaction_kind": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"id"?: string,"name"?: string,"owner_id"?: string,"transaction_kind"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "finance_categories_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"financial_accounts": {
                  Row: {
                    "created_at": string,"currency": string,"deleted_at": string | null,"id": string,"name": string,"opening_balance": number,"owner_id": string,"status": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency": string,"deleted_at"?: string | null,"id"?: string,"name": string,"opening_balance"?: number,"owner_id": string,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"name"?: string,"opening_balance"?: number,"owner_id"?: string,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_accounts_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"financial_transactions": {
                  Row: {
                    "account_id": string,"amount": number,"category_id": string | null,"counter_account_id": string | null,"created_at": string,"currency": string,"id": string,"kind": string,"occurred_at": string,"owner_id": string,"reversal_of": string | null,"shopping_item_id": string | null,"subscription_occurrence_id": string | null,"time_zone": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount": number,"category_id"?: string | null,"counter_account_id"?: string | null,"created_at"?: string,"currency": string,"id"?: string,"kind": string,"occurred_at": string,"owner_id": string,"reversal_of"?: string | null,"shopping_item_id"?: string | null,"subscription_occurrence_id"?: string | null,"time_zone": string,"version"?: number
                  }
                  Update: {
                    "account_id"?: string,"amount"?: number,"category_id"?: string | null,"counter_account_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"kind"?: string,"occurred_at"?: string,"owner_id"?: string,"reversal_of"?: string | null,"shopping_item_id"?: string | null,"subscription_occurrence_id"?: string | null,"time_zone"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_transactions_owner_id_account_id_fkey"
      columns: ["owner_id","account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_category_id_fkey"
      columns: ["owner_id","category_id"]
isOneToOne: false
      referencedRelation: "finance_categories"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_counter_account_id_fkey"
      columns: ["owner_id","counter_account_id"]
isOneToOne: false
      referencedRelation: "financial_accounts"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_reversal_of_fkey"
      columns: ["owner_id","reversal_of"]
isOneToOne: false
      referencedRelation: "financial_transactions"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_shopping_item_id_fkey"
      columns: ["owner_id","shopping_item_id"]
isOneToOne: false
      referencedRelation: "shopping_items"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "financial_transactions_owner_id_subscription_occurrence_id_fkey"
      columns: ["owner_id","subscription_occurrence_id"]
isOneToOne: false
      referencedRelation: "subscription_occurrences"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"goal_habit_links": {
                  Row: {
                    "created_at": string,"goal_id": string,"habit_id": string,"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"goal_id": string,"habit_id": string,"owner_id": string
                  }
                  Update: {
                    "created_at"?: string,"goal_id"?: string,"habit_id"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_habit_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_habit_links_owner_id_goal_id_fkey"
      columns: ["owner_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "goal_habit_links_owner_id_habit_id_fkey"
      columns: ["owner_id","habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"goal_project_links": {
                  Row: {
                    "created_at": string,"goal_id": string,"owner_id": string,"project_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"goal_id": string,"owner_id": string,"project_id": string
                  }
                  Update: {
                    "created_at"?: string,"goal_id"?: string,"owner_id"?: string,"project_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_project_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_project_links_owner_id_goal_id_fkey"
      columns: ["owner_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "goal_project_links_owner_id_project_id_fkey"
      columns: ["owner_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"goal_task_links": {
                  Row: {
                    "created_at": string,"goal_id": string,"owner_id": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"goal_id": string,"owner_id": string,"task_id": string
                  }
                  Update: {
                    "created_at"?: string,"goal_id"?: string,"owner_id"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_task_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "goal_task_links_owner_id_goal_id_fkey"
      columns: ["owner_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "goal_task_links_owner_id_task_id_fkey"
      columns: ["owner_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"owner_id": string,"start_date": string,"status": string,"target_date": string | null,"time_horizon": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"owner_id": string,"start_date": string,"status"?: string,"target_date"?: string | null,"time_horizon": string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"owner_id"?: string,"start_date"?: string,"status"?: string,"target_date"?: string | null,"time_horizon"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "goals_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"habit_records": {
                  Row: {
                    "amount": number | null,"habit_id": string,"id": string,"local_date": string,"owner_id": string,"recorded_at": string,"status": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"habit_id": string,"id"?: string,"local_date": string,"owner_id": string,"recorded_at"?: string,"status": string,"version"?: number
                  }
                  Update: {
                    "amount"?: number | null,"habit_id"?: string,"id"?: string,"local_date"?: string,"owner_id"?: string,"recorded_at"?: string,"status"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "habit_records_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "habit_records_owner_id_habit_id_fkey"
      columns: ["owner_id","habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"habit_revisions": {
                  Row: {
                    "created_at": string,"days": (number)[],"effective_date": string,"frequency": string,"habit_id": string,"id": string,"owner_id": string,"target": number,"unit": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days": (number)[],"effective_date": string,"frequency": string,"habit_id": string,"id"?: string,"owner_id": string,"target": number,"unit": string
                  }
                  Update: {
                    "created_at"?: string,"days"?: (number)[],"effective_date"?: string,"frequency"?: string,"habit_id"?: string,"id"?: string,"owner_id"?: string,"target"?: number,"unit"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "habit_revisions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "habit_revisions_owner_id_habit_id_fkey"
      columns: ["owner_id","habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"habits": {
                  Row: {
                    "created_at": string,"days": (number)[],"deleted_at": string | null,"end_date": string | null,"frequency": string,"id": string,"journey_id": string,"name": string,"owner_id": string,"path_id": string | null,"start_date": string,"status": string,"target": number,"unit": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days"?: (number)[],"deleted_at"?: string | null,"end_date"?: string | null,"frequency"?: string,"id"?: string,"journey_id": string,"name": string,"owner_id": string,"path_id"?: string | null,"start_date": string,"status"?: string,"target"?: number,"unit"?: string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"days"?: (number)[],"deleted_at"?: string | null,"end_date"?: string | null,"frequency"?: string,"id"?: string,"journey_id"?: string,"name"?: string,"owner_id"?: string,"path_id"?: string | null,"start_date"?: string,"status"?: string,"target"?: number,"unit"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "habits_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "habits_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "habits_owner_id_path_id_fkey"
      columns: ["owner_id","path_id"]
isOneToOne: false
      referencedRelation: "paths"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"idempotency_keys": {
                  Row: {
                    "created_at": string,"expires_at": string,"idempotency_key": string,"operation_scope": string,"owner_id": string,"request_hash": string,"result_code": string,"result_entity_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"idempotency_key": string,"operation_scope": string,"owner_id": string,"request_hash": string,"result_code": string,"result_entity_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"idempotency_key"?: string,"operation_scope"?: string,"owner_id"?: string,"request_hash"?: string,"result_code"?: string,"result_entity_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "idempotency_keys_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"journal_entries": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"issuer": string,"kind": string,"subject": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"issuer": string,"kind": string,"subject": string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"issuer"?: string,"kind"?: string,"subject"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"journeys": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"owner_id": string,"status": string,"time_zone": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"owner_id": string,"status"?: string,"time_zone": string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"owner_id"?: string,"status"?: string,"time_zone"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "journeys_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"locations": {
                  Row: {
                    "consented_at": string | null,"created_at": string,"deleted_at": string | null,"id": string,"is_default": boolean,"journey_id": string,"label": string,"latitude": number,"longitude": number,"owner_id": string,"time_zone": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "consented_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_default"?: boolean,"journey_id": string,"label": string,"latitude": number,"longitude": number,"owner_id": string,"time_zone": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "consented_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"is_default"?: boolean,"journey_id"?: string,"label"?: string,"latitude"?: number,"longitude"?: number,"owner_id"?: string,"time_zone"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "locations_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "locations_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"meal_logs": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"description": string,"id": string,"journey_id": string,"meal_type": string,"occurred_at": string,"owner_id": string,"time_zone": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"description": string,"id"?: string,"journey_id": string,"meal_type": string,"occurred_at": string,"owner_id": string,"time_zone": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string,"id"?: string,"journey_id"?: string,"meal_type"?: string,"occurred_at"?: string,"owner_id"?: string,"time_zone"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_logs_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meal_logs_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"mihwer_users": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"note_goal_links": {
                  Row: {
                    "goal_id": string,"note_id": string,"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "goal_id": string,"note_id": string,"owner_id": string
                  }
                  Update: {
                    "goal_id"?: string,"note_id"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "note_goal_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "note_goal_links_owner_id_goal_id_fkey"
      columns: ["owner_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "note_goal_links_owner_id_note_id_fkey"
      columns: ["owner_id","note_id"]
isOneToOne: false
      referencedRelation: "notes"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"note_project_links": {
                  Row: {
                    "note_id": string,"owner_id": string,"project_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "note_id": string,"owner_id": string,"project_id": string
                  }
                  Update: {
                    "note_id"?: string,"owner_id"?: string,"project_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "note_project_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "note_project_links_owner_id_note_id_fkey"
      columns: ["owner_id","note_id"]
isOneToOne: false
      referencedRelation: "notes"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "note_project_links_owner_id_project_id_fkey"
      columns: ["owner_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"note_task_links": {
                  Row: {
                    "note_id": string,"owner_id": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "note_id": string,"owner_id": string,"task_id": string
                  }
                  Update: {
                    "note_id"?: string,"owner_id"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "note_task_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "note_task_links_owner_id_note_id_fkey"
      columns: ["owner_id","note_id"]
isOneToOne: false
      referencedRelation: "notes"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "note_task_links_owner_id_task_id_fkey"
      columns: ["owner_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "body": string,"created_at": string,"deleted_at": string | null,"id": string,"journey_id": string | null,"kind": string,"note_date": string | null,"owner_id": string,"title": string | null,"updated_at": string,"url": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"journey_id"?: string | null,"kind": string,"note_date"?: string | null,"owner_id": string,"title"?: string | null,"updated_at"?: string,"url"?: string | null,"version"?: number
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"journey_id"?: string | null,"kind"?: string,"note_date"?: string | null,"owner_id"?: string,"title"?: string | null,"updated_at"?: string,"url"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notes_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"notification_outbox": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string,"id": string,"last_error_code": string | null,"owner_id": string,"rule_id": string,"scheduled_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key": string,"id"?: string,"last_error_code"?: string | null,"owner_id": string,"rule_id": string,"scheduled_at": string,"status"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string,"id"?: string,"last_error_code"?: string | null,"owner_id"?: string,"rule_id"?: string,"scheduled_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_outbox_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_outbox_owner_id_rule_id_fkey"
      columns: ["owner_id","rule_id"]
isOneToOne: false
      referencedRelation: "reminder_rules"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"paths": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"description": string | null,"id": string,"journey_id": string,"owner_id": string,"slug": string,"sort_order": number,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"journey_id": string,"owner_id": string,"slug": string,"sort_order"?: number,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"journey_id"?: string,"owner_id"?: string,"slug"?: string,"sort_order"?: number,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "paths_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paths_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"prayer_records": {
                  Row: {
                    "after_units": number,"before_units": number,"fard_units": number,"id": string,"journey_id": string,"local_date": string,"owner_id": string,"prayer_key": string,"recorded_at": string,"target_after": number,"target_before": number,"target_fard": number,"time_zone": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "after_units"?: number,"before_units"?: number,"fard_units"?: number,"id"?: string,"journey_id": string,"local_date": string,"owner_id": string,"prayer_key": string,"recorded_at"?: string,"target_after"?: number,"target_before"?: number,"target_fard"?: number,"time_zone": string,"version"?: number
                  }
                  Update: {
                    "after_units"?: number,"before_units"?: number,"fard_units"?: number,"id"?: string,"journey_id"?: string,"local_date"?: string,"owner_id"?: string,"prayer_key"?: string,"recorded_at"?: string,"target_after"?: number,"target_before"?: number,"target_fard"?: number,"time_zone"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "prayer_records_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "prayer_records_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"project_milestones": {
                  Row: {
                    "completed_at": string | null,"due_date": string | null,"id": string,"owner_id": string,"project_id": string,"sort_order": number,"status": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"due_date"?: string | null,"id"?: string,"owner_id": string,"project_id": string,"sort_order"?: number,"status"?: string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "completed_at"?: string | null,"due_date"?: string | null,"id"?: string,"owner_id"?: string,"project_id"?: string,"sort_order"?: number,"status"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_milestones_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_milestones_owner_id_project_id_fkey"
      columns: ["owner_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"journey_id": string | null,"owner_id": string,"start_date": string | null,"status": string,"target_date": string | null,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"journey_id"?: string | null,"owner_id": string,"start_date"?: string | null,"status"?: string,"target_date"?: string | null,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"journey_id"?: string | null,"owner_id"?: string,"start_date"?: string | null,"status"?: string,"target_date"?: string | null,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"purchase_checklist_items": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"deleted_at": string | null,"id": string,"owner_id": string,"position": number,"shopping_list_id": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"owner_id": string,"position"?: number,"shopping_list_id": string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"deleted_at"?: string | null,"id"?: string,"owner_id"?: string,"position"?: number,"shopping_list_id"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_checklist_items_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_checklist_items_owner_id_shopping_list_id_fkey"
      columns: ["owner_id","shopping_list_id"]
isOneToOne: false
      referencedRelation: "shopping_lists"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"reminder_rules": {
                  Row: {
                    "channel": string,"consented_at": string | null,"created_at": string,"enabled": boolean,"id": string,"offset_minutes": number,"owner_id": string,"source_calendar_event_id": string | null,"source_task_occurrence_id": string | null,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": string,"consented_at"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"offset_minutes": number,"owner_id": string,"source_calendar_event_id"?: string | null,"source_task_occurrence_id"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "channel"?: string,"consented_at"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"offset_minutes"?: number,"owner_id"?: string,"source_calendar_event_id"?: string | null,"source_task_occurrence_id"?: string | null,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminder_rules_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reminder_rules_owner_id_source_calendar_event_id_fkey"
      columns: ["owner_id","source_calendar_event_id"]
isOneToOne: false
      referencedRelation: "calendar_events"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "reminder_rules_owner_id_source_task_occurrence_id_fkey"
      columns: ["owner_id","source_task_occurrence_id"]
isOneToOne: false
      referencedRelation: "task_occurrences"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"sarh_identity_links": {
                  Row: {
                    "issuer": string,"linked_at": string,"owner_id": string,"revoked_at": string | null,"subject": string
                  }
                  ComputedFields: never
                  Insert: {
                    "issuer": string,"linked_at"?: string,"owner_id": string,"revoked_at"?: string | null,"subject": string
                  }
                  Update: {
                    "issuer"?: string,"linked_at"?: string,"owner_id"?: string,"revoked_at"?: string | null,"subject"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sarh_identity_links_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"sarh_linked_access": {
                  Row: {
                    "owner_id": string,"sarh_user_id": string,"status": string,"trial_started_at": string,"verified_at": string,"verified_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "owner_id": string,"sarh_user_id": string,"status": string,"trial_started_at": string,"verified_at": string,"verified_until": string
                  }
                  Update: {
                    "owner_id"?: string,"sarh_user_id"?: string,"status"?: string,"trial_started_at"?: string,"verified_at"?: string,"verified_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sarh_linked_access_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"shopping_items": {
                  Row: {
                    "archived_at": string | null,"checked_at": string | null,"created_at": string,"id": string,"list_id": string,"name": string,"owner_id": string,"price_currency": string | null,"quantity": string | null,"unit_price": number | null,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"checked_at"?: string | null,"created_at"?: string,"id"?: string,"list_id": string,"name": string,"owner_id": string,"price_currency"?: string | null,"quantity"?: string | null,"unit_price"?: number | null,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"checked_at"?: string | null,"created_at"?: string,"id"?: string,"list_id"?: string,"name"?: string,"owner_id"?: string,"price_currency"?: string | null,"quantity"?: string | null,"unit_price"?: number | null,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "shopping_items_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shopping_items_owner_id_list_id_fkey"
      columns: ["owner_id","list_id"]
isOneToOne: false
      referencedRelation: "shopping_lists"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"shopping_lists": {
                  Row: {
                    "amount": number | null,"created_at": string,"currency": string | null,"deleted_at": string | null,"id": string,"notes": string | null,"owner_id": string,"purchase_date": string | null,"purchase_status": string,"status": string,"title": string,"updated_at": string,"vendor": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"created_at"?: string,"currency"?: string | null,"deleted_at"?: string | null,"id"?: string,"notes"?: string | null,"owner_id": string,"purchase_date"?: string | null,"purchase_status"?: string,"status"?: string,"title": string,"updated_at"?: string,"vendor"?: string | null,"version"?: number
                  }
                  Update: {
                    "amount"?: number | null,"created_at"?: string,"currency"?: string | null,"deleted_at"?: string | null,"id"?: string,"notes"?: string | null,"owner_id"?: string,"purchase_date"?: string | null,"purchase_status"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"vendor"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "shopping_lists_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"sleep_records": {
                  Row: {
                    "created_at": string,"id": string,"journey_id": string,"nap_end_at": string | null,"nap_start_at": string | null,"notes": string | null,"owner_id": string,"sleep_start_at": string,"time_zone": string,"updated_at": string,"version": number,"wake_at": string,"wake_local_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"journey_id": string,"nap_end_at"?: string | null,"nap_start_at"?: string | null,"notes"?: string | null,"owner_id": string,"sleep_start_at": string,"time_zone": string,"updated_at"?: string,"version"?: number,"wake_at": string,"wake_local_date": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"journey_id"?: string,"nap_end_at"?: string | null,"nap_start_at"?: string | null,"notes"?: string | null,"owner_id"?: string,"sleep_start_at"?: string,"time_zone"?: string,"updated_at"?: string,"version"?: number,"wake_at"?: string,"wake_local_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sleep_records_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sleep_records_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"stations": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"description": string | null,"id": string,"journey_id": string,"owner_id": string,"path_id": string | null,"sort_order": number,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"journey_id": string,"owner_id": string,"path_id"?: string | null,"sort_order"?: number,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"description"?: string | null,"id"?: string,"journey_id"?: string,"owner_id"?: string,"path_id"?: string | null,"sort_order"?: number,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "stations_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stations_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "stations_owner_id_path_id_fkey"
      columns: ["owner_id","path_id"]
isOneToOne: false
      referencedRelation: "paths"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"study_courses": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"journey_id": string | null,"owner_id": string,"provider": string | null,"status": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"journey_id"?: string | null,"owner_id": string,"provider"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"journey_id"?: string | null,"owner_id"?: string,"provider"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_courses_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_courses_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"study_lessons": {
                  Row: {
                    "course_id": string,"created_at": string,"id": string,"owner_id": string,"sort_order": number,"status": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"id"?: string,"owner_id": string,"sort_order"?: number,"status"?: string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"id"?: string,"owner_id"?: string,"sort_order"?: number,"status"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_lessons_owner_id_course_id_fkey"
      columns: ["owner_id","course_id"]
isOneToOne: false
      referencedRelation: "study_courses"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "study_lessons_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"study_sessions": {
                  Row: {
                    "created_at": string,"ended_at": string | null,"focus_minutes": number | null,"id": string,"journey_id": string,"lesson_id": string | null,"notes": string | null,"owner_id": string,"started_at": string,"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"ended_at"?: string | null,"focus_minutes"?: number | null,"id"?: string,"journey_id": string,"lesson_id"?: string | null,"notes"?: string | null,"owner_id": string,"started_at": string,"time_zone": string
                  }
                  Update: {
                    "created_at"?: string,"ended_at"?: string | null,"focus_minutes"?: number | null,"id"?: string,"journey_id"?: string,"lesson_id"?: string | null,"notes"?: string | null,"owner_id"?: string,"started_at"?: string,"time_zone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "study_sessions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "study_sessions_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "study_sessions_owner_id_lesson_id_fkey"
      columns: ["owner_id","lesson_id"]
isOneToOne: false
      referencedRelation: "study_lessons"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"subscription_occurrences": {
                  Row: {
                    "created_at": string,"due_date": string,"id": string,"owner_id": string,"period_start": string,"status": string,"subscription_id": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_date": string,"id"?: string,"owner_id": string,"period_start": string,"status"?: string,"subscription_id": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"due_date"?: string,"id"?: string,"owner_id"?: string,"period_start"?: string,"status"?: string,"subscription_id"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_occurrences_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subscription_occurrences_owner_id_subscription_id_fkey"
      columns: ["owner_id","subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "amount": number,"cadence": string,"created_at": string,"currency": string,"deleted_at": string | null,"id": string,"name": string,"next_due_date": string,"notes": string | null,"owner_id": string,"provider": string | null,"start_date": string | null,"status": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"cadence": string,"created_at"?: string,"currency": string,"deleted_at"?: string | null,"id"?: string,"name": string,"next_due_date": string,"notes"?: string | null,"owner_id": string,"provider"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "amount"?: number,"cadence"?: string,"created_at"?: string,"currency"?: string,"deleted_at"?: string | null,"id"?: string,"name"?: string,"next_due_date"?: string,"notes"?: string | null,"owner_id"?: string,"provider"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"task_occurrences": {
                  Row: {
                    "actual_minutes": number | null,"completed_at": string | null,"created_at": string,"duration_minutes": number | null,"id": string,"local_date": string,"occurrence_key": string,"owner_id": string,"start_local_time": string | null,"status": string,"task_id": string,"time_zone": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_minutes"?: number | null,"completed_at"?: string | null,"created_at"?: string,"duration_minutes"?: number | null,"id"?: string,"local_date": string,"occurrence_key": string,"owner_id": string,"start_local_time"?: string | null,"status"?: string,"task_id": string,"time_zone": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "actual_minutes"?: number | null,"completed_at"?: string | null,"created_at"?: string,"duration_minutes"?: number | null,"id"?: string,"local_date"?: string,"occurrence_key"?: string,"owner_id"?: string,"start_local_time"?: string | null,"status"?: string,"task_id"?: string,"time_zone"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_occurrences_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_occurrences_owner_id_task_id_fkey"
      columns: ["owner_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"task_subtasks": {
                  Row: {
                    "archived_at": string | null,"cancelled_at": string | null,"completed_at": string | null,"created_at": string,"due_date": string | null,"id": string,"owner_id": string,"sort_order": number,"status": string,"task_id": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"owner_id": string,"sort_order"?: number,"status"?: string,"task_id": string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"cancelled_at"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"owner_id"?: string,"sort_order"?: number,"status"?: string,"task_id"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_subtasks_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_subtasks_owner_id_task_id_fkey"
      columns: ["owner_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"details": string | null,"due_date": string | null,"estimate_minutes": number | null,"id": string,"journey_id": string,"owner_id": string,"priority": number,"project_id": string | null,"recurrence_rule": string | null,"shopping_list_id": string | null,"start_date": string,"station_id": string | null,"status": string,"subscription_id": string | null,"task_kind": string,"title": string,"updated_at": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"details"?: string | null,"due_date"?: string | null,"estimate_minutes"?: number | null,"id"?: string,"journey_id": string,"owner_id": string,"priority"?: number,"project_id"?: string | null,"recurrence_rule"?: string | null,"shopping_list_id"?: string | null,"start_date": string,"station_id"?: string | null,"status"?: string,"subscription_id"?: string | null,"task_kind"?: string,"title": string,"updated_at"?: string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"details"?: string | null,"due_date"?: string | null,"estimate_minutes"?: number | null,"id"?: string,"journey_id"?: string,"owner_id"?: string,"priority"?: number,"project_id"?: string | null,"recurrence_rule"?: string | null,"shopping_list_id"?: string | null,"start_date"?: string,"station_id"?: string | null,"status"?: string,"subscription_id"?: string | null,"task_kind"?: string,"title"?: string,"updated_at"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_owner_id_journey_id_fkey"
      columns: ["owner_id","journey_id"]
isOneToOne: false
      referencedRelation: "journeys"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "tasks_owner_id_project_id_fkey"
      columns: ["owner_id","project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "tasks_owner_id_station_id_fkey"
      columns: ["owner_id","station_id"]
isOneToOne: false
      referencedRelation: "stations"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "tasks_shopping_list_link"
      columns: ["owner_id","shopping_list_id"]
isOneToOne: false
      referencedRelation: "shopping_lists"
      referencedColumns: ["owner_id","id"]
    },{
      foreignKeyName: "tasks_subscription_link"
      columns: ["owner_id","subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["owner_id","id"]
    }
                  ]
                },"user_access": {
                  Row: {
                    "activated_until": string | null,"owner_id": string,"suspended_at": string | null,"trial_started_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_until"?: string | null,"owner_id": string,"suspended_at"?: string | null,"trial_started_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "activated_until"?: string | null,"owner_id"?: string,"suspended_at"?: string | null,"trial_started_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_access_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                },"user_preferences": {
                  Row: {
                    "asr_method": string | null,"calendar_kind": string,"health_data_consent_at": string | null,"locale": string,"owner_id": string,"prayer_asr_adjustment": number,"prayer_city": string | null,"prayer_country": string | null,"prayer_dhuhr_adjustment": number,"prayer_fajr_adjustment": number,"prayer_isha_adjustment": number,"prayer_maghrib_adjustment": number,"prayer_method": string | null,"prayer_recording_consent_at": string | null,"prayer_sunrise_adjustment": number,"preferred_sleep_time": string | null,"preferred_wake_time": string | null,"story_display_name": string | null,"story_step": number | null,"time_zone": string,"updated_at": string,"version": number,"week_starts_on": number
                  }
                  ComputedFields: never
                  Insert: {
                    "asr_method"?: string | null,"calendar_kind"?: string,"health_data_consent_at"?: string | null,"locale"?: string,"owner_id": string,"prayer_asr_adjustment"?: number,"prayer_city"?: string | null,"prayer_country"?: string | null,"prayer_dhuhr_adjustment"?: number,"prayer_fajr_adjustment"?: number,"prayer_isha_adjustment"?: number,"prayer_maghrib_adjustment"?: number,"prayer_method"?: string | null,"prayer_recording_consent_at"?: string | null,"prayer_sunrise_adjustment"?: number,"preferred_sleep_time"?: string | null,"preferred_wake_time"?: string | null,"story_display_name"?: string | null,"story_step"?: number | null,"time_zone"?: string,"updated_at"?: string,"version"?: number,"week_starts_on"?: number
                  }
                  Update: {
                    "asr_method"?: string | null,"calendar_kind"?: string,"health_data_consent_at"?: string | null,"locale"?: string,"owner_id"?: string,"prayer_asr_adjustment"?: number,"prayer_city"?: string | null,"prayer_country"?: string | null,"prayer_dhuhr_adjustment"?: number,"prayer_fajr_adjustment"?: number,"prayer_isha_adjustment"?: number,"prayer_maghrib_adjustment"?: number,"prayer_method"?: string | null,"prayer_recording_consent_at"?: string | null,"prayer_sunrise_adjustment"?: number,"preferred_sleep_time"?: string | null,"preferred_wake_time"?: string | null,"story_display_name"?: string | null,"story_step"?: number | null,"time_zone"?: string,"updated_at"?: string,"version"?: number,"week_starts_on"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_preferences_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "mihwer_users"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_access_overview":
{ Args: { "p_limit"?: number }; Returns: {
              "activated_until": string,"owner_id": string,"status": string,"suspended_at": string,"trial_started_at": string
            }[]
                           },
"admin_disable_activation_code":
{ Args: { "p_code_id": string }; Returns: Json
                           },
"admin_disable_discount_code":
{ Args: { "p_code_id": string }; Returns: Json
                           },
"admin_grant_access":
{ Args: { "p_days": number,"p_owner": string }; Returns: Json
                           },
"admin_issue_activation_code":
{ Args: { "p_duration_days": number,"p_max_uses": number,"p_valid_until"?: string }; Returns: Json
                           },
"admin_issue_discount_code":
{ Args: { "p_amount": number,"p_currency": string,"p_ends_at": string,"p_kind": string,"p_label": string,"p_max_uses": number,"p_per_user_limit"?: number,"p_starts_at": string }; Returns: Json
                           },
"admin_list_activation_codes":
{ Args: { "p_limit"?: number,"p_status"?: string }; Returns: {
              "created_at": string,"disabled_at": string,"duration_days": number,"id": string,"max_uses": number,"status": string,"use_count": number,"valid_until": string
            }[]
                           },
"admin_list_audit_events":
{ Args: { "p_limit"?: number }; Returns: {
              "action": string,"actor_id": string,"id": number,"occurred_at": string,"safe_metadata": Json,"target_id": string,"target_type": string
            }[]
                           },
"admin_list_discount_codes":
{ Args: { "p_limit"?: number }; Returns: {
              "amount": number,"created_at": string,"currency": string,"disabled_at": string,"discount_kind": string,"ends_at": string,"id": string,"label": string,"max_uses": number,"per_user_limit": number,"starts_at": string,"status": string,"use_count": number
            }[]
                           },
"admin_list_redemptions":
{ Args: { "p_code_id"?: string,"p_limit"?: number }; Returns: {
              "activation_expires_at": string,"code_id": string,"owner_id": string,"redeemed_at": string
            }[]
                           },
"admin_set_suspension":
{ Args: { "p_owner": string,"p_suspended": boolean }; Returns: Json
                           },
"create_habit_record":
{ Args: { "p_amount"?: number,"p_habit_id": string,"p_local_date": string,"p_status": string }; Returns: {
              "amount": number | null,
"habit_id": string,
"id": string,
"local_date": string,
"owner_id": string,
"recorded_at": string,
"status": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "habit_records"
        isOneToOne: false
        isSetofReturn: true
      } },
"create_own_subscription_occurrence":
{ Args: { "p_subscription_id": string }; Returns: {
              "created_at": string,
"due_date": string,
"id": string,
"owner_id": string,
"period_start": string,
"status": string,
"subscription_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "subscription_occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"delete_own_health_records":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"delete_own_prayer_records":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_own_access_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_own_owner_status":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"redeem_activation_code":
{ Args: { "p_code_hash": string }; Returns: Json
                           },
"save_journal_entry":
{ Args: { "p_body": string,"p_expected_version": number,"p_id": string,"p_kind": string,"p_request_key": string,"p_title": string }; Returns: Json
                           },
"start_own_trial":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"sync_sarh_linked_access":
{ Args: { "p_owner": string,"p_sarh_user": string,"p_status": string,"p_trial_started": string,"p_verified": string }; Returns: Json
                           },
"transition_own_subscription_occurrence":
{ Args: { "p_expected_version": number,"p_occurrence_id": string,"p_status": string }; Returns: {
              "created_at": string,
"due_date": string,
"id": string,
"owner_id": string,
"period_start": string,
"status": string,
"subscription_id": string,
"updated_at": string,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "subscription_occurrences"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_habit_record":
{ Args: { "p_amount": number,"p_expected_version": number,"p_record_id": string,"p_set_amount": boolean,"p_set_status": boolean,"p_status": string }; Returns: {
              "amount": number | null,
"habit_id": string,
"id": string,
"local_date": string,
"owner_id": string,
"recorded_at": string,
"status": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "habit_records"
        isOneToOne: false
        isSetofReturn: true
      } }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
