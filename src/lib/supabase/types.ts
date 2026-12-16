
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "landing_settings": {
                  Row: {
                    "singleton": boolean,"published": boolean,"form_id": string | null,"texts": Json,"courses": Json,"teachers": Json,"results": Json,"phone": string | null,"telegram": string | null,"instagram": string | null,"latitude": number | null,"longitude": number | null,"updated_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "singleton"?: boolean,"published"?: boolean,"form_id"?: string | null,"texts"?: Json,"courses"?: Json,"teachers"?: Json,"results"?: Json,"phone"?: string | null,"telegram"?: string | null,"instagram"?: string | null,"latitude"?: number | null,"longitude"?: number | null,"updated_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "singleton"?: boolean,"published"?: boolean,"form_id"?: string | null,"texts"?: Json,"courses"?: Json,"teachers"?: Json,"results"?: Json,"phone"?: string | null,"telegram"?: string | null,"instagram"?: string | null,"latitude"?: number | null,"longitude"?: number | null,"updated_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: []
                },
            "app_login_settings": {
                  Row: {
                    "id": boolean,"shared_password": string | null,"updated_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"shared_password"?: string | null,"updated_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "id"?: boolean,"shared_password"?: string | null,"updated_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: []
                },
            "deleted_app_accounts": {
                  Row: {
                    "profile_id": string,"deleted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "profile_id": string,"deleted_at"?: string
                  }
                  Update: {
                    "profile_id"?: string,"deleted_at"?: string
                  }
                  Relationships: []
                },"notifications": {
                  Row: {
                    "id": string,"profile_id": string,"type": Database["public"]['Enums']["message_type"],"title": string,"body": string,"data": Json,"read_at": string | null,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"profile_id": string,"type": Database["public"]['Enums']["message_type"],"title": string,"body": string,"data"?: Json,"read_at"?: string | null,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"profile_id"?: string,"type"?: Database["public"]['Enums']["message_type"],"title"?: string,"body"?: string,"data"?: Json,"read_at"?: string | null,"created_at"?: string
                  }
                  Relationships: [{
      foreignKeyName: "notifications_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }]
                },"device_tokens": {
                  Row: {
                    "id": string,"profile_id": string,"token": string,"platform": Database["public"]['Enums']["device_platform"],"app_version": string | null,"last_seen": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"profile_id": string,"token": string,"platform": Database["public"]['Enums']["device_platform"],"app_version"?: string | null,"last_seen"?: string
                  }
                  Update: {
                    "id"?: string,"profile_id"?: string,"token"?: string,"platform"?: Database["public"]['Enums']["device_platform"],"app_version"?: string | null,"last_seen"?: string
                  }
                  Relationships: [{
      foreignKeyName: "device_tokens_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }]
                },"visits": {
                  Row: {
                    "id": string,"student_id": string,"kind": Database["public"]['Enums']["visit_kind"],"at": string,"method": Database["public"]['Enums']["visit_method"],"scanned_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"student_id": string,"kind": Database["public"]['Enums']["visit_kind"],"at"?: string,"method": Database["public"]['Enums']["visit_method"],"scanned_by"?: string | null
                  }
                  Update: {
                    "id"?: string,"student_id"?: string,"kind"?: Database["public"]['Enums']["visit_kind"],"at"?: string,"method"?: Database["public"]['Enums']["visit_method"],"scanned_by"?: string | null
                  }
                  Relationships: []
                },"reward_variants": {
                  Row: {
                    "id": string,"reward_id": string,"name": Json,"stock": number | null,"created_at": string,"archived_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"reward_id": string,"name": Json,"stock"?: number | null,"created_at"?: string,"archived_at"?: string | null
                  }
                  Update: {
                    "id"?: string,"reward_id"?: string,"name"?: Json,"stock"?: number | null,"created_at"?: string,"archived_at"?: string | null
                  }
                  Relationships: [{
      foreignKeyName: "reward_variants_reward_id_fkey"
      columns: ["reward_id"]
isOneToOne: false
      referencedRelation: "rewards"
      referencedColumns: ["id"]
    }]
                },"locked_coins": {
                  Row: {
                    "id": string,"profile_id": string,"amount": number,"exam_attempt_id": string | null,"created_at": string,"moved_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"profile_id": string,"amount": number,"exam_attempt_id"?: string | null,"created_at"?: string,"moved_at"?: string | null
                  }
                  Update: {
                    "id"?: string,"profile_id"?: string,"amount"?: number,"exam_attempt_id"?: string | null,"created_at"?: string,"moved_at"?: string | null
                  }
                  Relationships: [{
      foreignKeyName: "locked_coins_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }]
                },"attendance": {
                  Row: {
                    "created_at": string,"id": string,"lesson_id": string,"marked_at": string,"marked_by": string | null,"note": string | null,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"lesson_id": string,"marked_at"?: string,"marked_by"?: string | null,"note"?: string | null,"status": Database["public"]['Enums']["attendance_status"],"student_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"lesson_id"?: string,"marked_at"?: string,"marked_by"?: string | null,"note"?: string | null,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_marked_by_fkey"
      columns: ["marked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "attendance_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"centre_settings": {
                  Row: {
                    "absence_alerts": boolean,"payment_upcoming_alerts": boolean,"sms_absence": boolean,"sms_payment_due": boolean,"sms_payment_overdue": boolean,"sms_payment_upcoming": boolean,"sms_visits": boolean,"payment_upcoming_days": number[],"centre_phone": string | null,"centre_address": string | null,"centre_social": string | null,"billing_day": number,"centre_name": string,"created_at": string,"due_day": number,"id": string,"lesson_reminder_hours": number,"quiet_from": string,"quiet_to": string,"reminders_enabled": boolean,"singleton": boolean,"telegram_bot_username": string | null,"updated_at": string,"about": Json,"privacy_policy": Json,"parent_visit_alerts": boolean,"payment_card": Json | null,"payment_instructions": Json
                  }
                  ComputedFields: never
                  Insert: {
                    "absence_alerts"?: boolean,"payment_upcoming_alerts"?: boolean,"sms_absence"?: boolean,"sms_payment_due"?: boolean,"sms_payment_overdue"?: boolean,"sms_payment_upcoming"?: boolean,"sms_visits"?: boolean,"payment_upcoming_days"?: number[],"centre_phone"?: string | null,"centre_address"?: string | null,"centre_social"?: string | null,"billing_day"?: number,"centre_name": string,"created_at"?: string,"due_day"?: number,"id"?: string,"lesson_reminder_hours"?: number,"quiet_from"?: string,"quiet_to"?: string,"reminders_enabled"?: boolean,"singleton"?: boolean,"telegram_bot_username"?: string | null,"updated_at"?: string,"about"?: Json,"privacy_policy"?: Json,"parent_visit_alerts"?: boolean,"payment_card"?: Json | null,"payment_instructions"?: Json
                  }
                  Update: {
                    "absence_alerts"?: boolean,"payment_upcoming_alerts"?: boolean,"sms_absence"?: boolean,"sms_payment_due"?: boolean,"sms_payment_overdue"?: boolean,"sms_payment_upcoming"?: boolean,"sms_visits"?: boolean,"payment_upcoming_days"?: number[],"centre_phone"?: string | null,"centre_address"?: string | null,"centre_social"?: string | null,"billing_day"?: number,"centre_name"?: string,"created_at"?: string,"due_day"?: number,"id"?: string,"lesson_reminder_hours"?: number,"quiet_from"?: string,"quiet_to"?: string,"reminders_enabled"?: boolean,"singleton"?: boolean,"telegram_bot_username"?: string | null,"updated_at"?: string,"about"?: Json,"privacy_policy"?: Json,"parent_visit_alerts"?: boolean,"payment_card"?: Json | null,"payment_instructions"?: Json
                  }
                  Relationships: [
                    
                  ]
                },"charges": {
                  Row: {
                    "amount": number,"archived_at": string | null,"base_amount": number,"billing_month": string,"created_at": string,"created_by": string | null,"discount_amount": number,"enrollment_id": string | null,"group_id": string | null,"id": string,"is_prorated": boolean,"lessons_counted": number | null,"lessons_in_month": number | null,"note": string | null,"student_id": string,"type": Database["public"]['Enums']["charge_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"archived_at"?: string | null,"base_amount"?: number,"billing_month": string,"created_at"?: string,"created_by"?: string | null,"discount_amount"?: number,"enrollment_id"?: string | null,"group_id"?: string | null,"id"?: string,"is_prorated"?: boolean,"lessons_counted"?: number | null,"lessons_in_month"?: number | null,"note"?: string | null,"student_id": string,"type": Database["public"]['Enums']["charge_type"]
                  }
                  Update: {
                    "amount"?: number,"archived_at"?: string | null,"base_amount"?: number,"billing_month"?: string,"created_at"?: string,"created_by"?: string | null,"discount_amount"?: number,"enrollment_id"?: string | null,"group_id"?: string | null,"id"?: string,"is_prorated"?: boolean,"lessons_counted"?: number | null,"lessons_in_month"?: number | null,"note"?: string | null,"student_id"?: string,"type"?: Database["public"]['Enums']["charge_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "charges_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "charges_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "charges_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "charges_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "charges_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "charges_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "charges_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"coin_transactions": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string | null,"group_id": string | null,"id": string,"reason": string | null,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string | null,"group_id"?: string | null,"id"?: string,"reason"?: string | null,"student_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string | null,"group_id"?: string | null,"id"?: string,"reason"?: string | null,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coin_transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coin_transactions_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coin_transactions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "coin_transactions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coin_transactions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "coin_transactions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"enrollments": {
                  Row: {
                    "created_at": string,"discount_kind": string | null,"discount_value": number | null,"group_id": string,"id": string,"joined_on": string,"left_on": string | null,"note": string | null,"status": Database["public"]['Enums']["enrollment_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"discount_kind"?: string | null,"discount_value"?: number | null,"group_id": string,"id"?: string,"joined_on": string,"left_on"?: string | null,"note"?: string | null,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"discount_kind"?: string | null,"discount_value"?: number | null,"group_id"?: string,"id"?: string,"joined_on"?: string,"left_on"?: string | null,"note"?: string | null,"status"?: Database["public"]['Enums']["enrollment_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"archived_at": string | null,"category": Database["public"]['Enums']["expense_category"],"created_at": string,"created_by": string | null,"id": string,"note": string | null,"spent_on": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"archived_at"?: string | null,"category": Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"spent_on": string,"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"archived_at"?: string | null,"category"?: Database["public"]['Enums']["expense_category"],"created_at"?: string,"created_by"?: string | null,"id"?: string,"note"?: string | null,"spent_on"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"form_assets": {
                  Row: {
                    "created_at": string,"form_id": string,"height": number | null,"id": string,"kind": string,"path": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"form_id": string,"height"?: number | null,"id"?: string,"kind": string,"path": string,"width"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"form_id"?: string,"height"?: number | null,"id"?: string,"kind"?: string,"path"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "form_assets_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    }
                  ]
                },"form_daily_stats": {
                  Row: {
                    "day": string,"form_id": string,"submissions": number,"views": number
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"form_id": string,"submissions"?: number,"views"?: number
                  }
                  Update: {
                    "day"?: string,"form_id"?: string,"submissions"?: number,"views"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "form_daily_stats_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    }
                  ]
                },"group_fee_history": {
                  Row: {
                    "created_at": string,"created_by": string | null,"effective_month": string,"group_id": string,"id": string,"monthly_fee": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"effective_month": string,"group_id": string,"id"?: string,"monthly_fee": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"effective_month"?: string,"group_id"?: string,"id"?: string,"monthly_fee"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_fee_history_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_fee_history_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "archived_at": string | null,"capacity": number | null,"created_at": string,"days": (number)[],"duration_min": number,"end_date": string | null,"id": string,"level": string | null,"monthly_fee": number,"name": string,"room_id": string | null,"start_date": string,"start_time": string,"status": Database["public"]['Enums']["group_status"],"subject": string,"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"capacity"?: number | null,"created_at"?: string,"days": (number)[],"duration_min"?: number,"end_date"?: string | null,"id"?: string,"level"?: string | null,"monthly_fee": number,"name": string,"room_id"?: string | null,"start_date": string,"start_time": string,"status"?: Database["public"]['Enums']["group_status"],"subject": string,"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"capacity"?: number | null,"created_at"?: string,"days"?: (number)[],"duration_min"?: number,"end_date"?: string | null,"id"?: string,"level"?: string | null,"monthly_fee"?: number,"name"?: string,"room_id"?: string | null,"start_date"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["group_status"],"subject"?: string,"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_room_id_fkey"
      columns: ["room_id"]
isOneToOne: false
      referencedRelation: "rooms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "groups_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"intake_log": {
                  Row: {
                    "channel": Database["public"]['Enums']["intake_channel"],"detail": string | null,"external_id": string | null,"form_id": string | null,"id": string,"ip_hash": string | null,"lead_id": string | null,"outcome": Database["public"]['Enums']["intake_outcome"],"received_at": string,"source_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": Database["public"]['Enums']["intake_channel"],"detail"?: string | null,"external_id"?: string | null,"form_id"?: string | null,"id"?: string,"ip_hash"?: string | null,"lead_id"?: string | null,"outcome": Database["public"]['Enums']["intake_outcome"],"received_at"?: string,"source_id"?: string | null
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["intake_channel"],"detail"?: string | null,"external_id"?: string | null,"form_id"?: string | null,"id"?: string,"ip_hash"?: string | null,"lead_id"?: string | null,"outcome"?: Database["public"]['Enums']["intake_outcome"],"received_at"?: string,"source_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "intake_log_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "intake_log_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "intake_log_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "intake_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"intake_sources": {
                  Row: {
                    "created_at": string,"created_by": string | null,"field_map": NonNullable<Json>,"form_id": string | null,"id": string,"is_active": boolean,"key_hash": string,"key_prefix": string,"last_used_at": string | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"field_map"?: NonNullable<Json>,"form_id"?: string | null,"id"?: string,"is_active"?: boolean,"key_hash": string,"key_prefix": string,"last_used_at"?: string | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"field_map"?: NonNullable<Json>,"form_id"?: string | null,"id"?: string,"is_active"?: boolean,"key_hash"?: string,"key_prefix"?: string,"last_used_at"?: string | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intake_sources_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "intake_sources_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_activities": {
                  Row: {
                    "body": string | null,"created_at": string,"created_by": string | null,"from_status": Database["public"]['Enums']["lead_status"] | null,"id": string,"kind": string,"lead_id": string,"to_status": Database["public"]['Enums']["lead_status"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_status"?: Database["public"]['Enums']["lead_status"] | null,"id"?: string,"kind": string,"lead_id": string,"to_status"?: Database["public"]['Enums']["lead_status"] | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"created_by"?: string | null,"from_status"?: Database["public"]['Enums']["lead_status"] | null,"id"?: string,"kind"?: string,"lead_id"?: string,"to_status"?: Database["public"]['Enums']["lead_status"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_activities_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_activities_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_form_versions": {
                  Row: {
                    "content": NonNullable<Json>,"form_id": string,"id": string,"published_at": string,"published_by": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "content": NonNullable<Json>,"form_id": string,"id"?: string,"published_at"?: string,"published_by"?: string | null,"version": number
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"form_id"?: string,"id"?: string,"published_at"?: string,"published_by"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_form_versions_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_form_versions_published_by_fkey"
      columns: ["published_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"lead_forms": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"created_by": string | null,"draft": NonNullable<Json>,"id": string,"name": string,"published": Json | null,"published_at": string | null,"published_version": number,"slug": string,"source_tag": string | null,"status": Database["public"]['Enums']["form_status"],"subject": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"draft": NonNullable<Json>,"id"?: string,"name": string,"published"?: Json | null,"published_at"?: string | null,"published_version"?: number,"slug": string,"source_tag"?: string | null,"status"?: Database["public"]['Enums']["form_status"],"subject"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"created_by"?: string | null,"draft"?: NonNullable<Json>,"id"?: string,"name"?: string,"published"?: Json | null,"published_at"?: string | null,"published_version"?: number,"slug"?: string,"source_tag"?: string | null,"status"?: Database["public"]['Enums']["form_status"],"subject"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_forms_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lead_forms_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "answers": Json | null,"archived_at": string | null,"assigned_to": string | null,"converted_student_id": string | null,"created_at": string,"created_by": string | null,"external_id": string | null,"form_id": string | null,"full_name": string,"id": string,"inbox_since": string | null,"lost_reason": string | null,"next_contact_at": string | null,"notes": string | null,"phone": string,"preferred_time": string | null,"referred_by_student_id": string | null,"source": Database["public"]['Enums']["lead_source"],"status": Database["public"]['Enums']["lead_status"],"subject_interest": string | null,"submitted_language": Database["public"]['Enums']["app_language"] | null,"tags": (string)[],"taken_at": string | null,"trial_date": string | null,"trial_group_id": string | null,"trial_open_lesson_slot_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: Json | null,"archived_at"?: string | null,"assigned_to"?: string | null,"converted_student_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"external_id"?: string | null,"form_id"?: string | null,"full_name": string,"id"?: string,"inbox_since"?: string | null,"lost_reason"?: string | null,"next_contact_at"?: string | null,"notes"?: string | null,"phone": string,"preferred_time"?: string | null,"referred_by_student_id"?: string | null,"source": Database["public"]['Enums']["lead_source"],"status"?: Database["public"]['Enums']["lead_status"],"subject_interest"?: string | null,"submitted_language"?: Database["public"]['Enums']["app_language"] | null,"tags"?: (string)[],"taken_at"?: string | null,"trial_date"?: string | null,"trial_group_id"?: string | null,"trial_open_lesson_slot_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "answers"?: Json | null,"archived_at"?: string | null,"assigned_to"?: string | null,"converted_student_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"external_id"?: string | null,"form_id"?: string | null,"full_name"?: string,"id"?: string,"inbox_since"?: string | null,"lost_reason"?: string | null,"next_contact_at"?: string | null,"notes"?: string | null,"phone"?: string,"preferred_time"?: string | null,"referred_by_student_id"?: string | null,"source"?: Database["public"]['Enums']["lead_source"],"status"?: Database["public"]['Enums']["lead_status"],"subject_interest"?: string | null,"submitted_language"?: Database["public"]['Enums']["app_language"] | null,"tags"?: (string)[],"taken_at"?: string | null,"trial_date"?: string | null,"trial_group_id"?: string | null,"trial_open_lesson_slot_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leads_assigned_to_fkey"
      columns: ["assigned_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_converted_student_id_fkey"
      columns: ["converted_student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "leads_converted_student_id_fkey"
      columns: ["converted_student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_converted_student_id_fkey"
      columns: ["converted_student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "leads_converted_student_id_fkey"
      columns: ["converted_student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_referred_by_student_id_fkey"
      columns: ["referred_by_student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "leads_referred_by_student_id_fkey"
      columns: ["referred_by_student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_referred_by_student_id_fkey"
      columns: ["referred_by_student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "leads_referred_by_student_id_fkey"
      columns: ["referred_by_student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leads_trial_group_id_fkey"
      columns: ["trial_group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"lessons": {
                  Row: {
                    "cancel_reason": string | null,"created_at": string,"group_id": string,"id": string,"lesson_date": string,"start_time": string,"status": Database["public"]['Enums']["lesson_status"],"teacher_id": string,"updated_at": string,"kind": Database["public"]['Enums']["lesson_kind"],"exam_title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_reason"?: string | null,"created_at"?: string,"group_id": string,"id"?: string,"lesson_date": string,"start_time": string,"status"?: Database["public"]['Enums']["lesson_status"],"teacher_id": string,"updated_at"?: string,"kind"?: Database["public"]['Enums']["lesson_kind"],"exam_title"?: string | null
                  }
                  Update: {
                    "cancel_reason"?: string | null,"created_at"?: string,"group_id"?: string,"id"?: string,"lesson_date"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["lesson_status"],"teacher_id"?: string,"updated_at"?: string,"kind"?: Database["public"]['Enums']["lesson_kind"],"exam_title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "lessons_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lessons_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"message_templates": {
                  Row: {
                    "body": string,"channel": Database["public"]['Enums']["message_channel"],"created_at": string,"id": string,"language": Database["public"]['Enums']["app_language"],"type": Database["public"]['Enums']["message_type"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"channel": Database["public"]['Enums']["message_channel"],"created_at"?: string,"id"?: string,"language": Database["public"]['Enums']["app_language"],"type": Database["public"]['Enums']["message_type"],"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"channel"?: Database["public"]['Enums']["message_channel"],"created_at"?: string,"id"?: string,"language"?: Database["public"]['Enums']["app_language"],"type"?: Database["public"]['Enums']["message_type"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "body": string,"broadcast_id": string | null,"channel": Database["public"]['Enums']["message_channel"],"claimed_at": string | null,"created_at": string,"dedupe_key": string | null,"delivered_at": string | null,"provider_id": string | null,"error": string | null,"id": string,"lead_id": string | null,"recipient": string,"sent_at": string | null,"staff_id": string | null,"status": Database["public"]['Enums']["message_status"],"student_id": string | null,"type": Database["public"]['Enums']["message_type"]
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"broadcast_id"?: string | null,"channel": Database["public"]['Enums']["message_channel"],"claimed_at"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"delivered_at"?: string | null,"provider_id"?: string | null,"error"?: string | null,"id"?: string,"lead_id"?: string | null,"recipient": string,"sent_at"?: string | null,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"type": Database["public"]['Enums']["message_type"]
                  }
                  Update: {
                    "body"?: string,"broadcast_id"?: string | null,"channel"?: Database["public"]['Enums']["message_channel"],"claimed_at"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"delivered_at"?: string | null,"provider_id"?: string | null,"error"?: string | null,"id"?: string,"lead_id"?: string | null,"recipient"?: string,"sent_at"?: string | null,"staff_id"?: string | null,"status"?: Database["public"]['Enums']["message_status"],"student_id"?: string | null,"type"?: Database["public"]['Enums']["message_type"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "messages_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"meta_connections": {
                  Row: {
                    "connected_at": string,"connected_by": string | null,"created_at": string,"id": string,"last_lead_at": string | null,"page_id": string,"page_name": string,"status": string,"status_detail": string | null,"token_secret_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "connected_at"?: string,"connected_by"?: string | null,"created_at"?: string,"id"?: string,"last_lead_at"?: string | null,"page_id": string,"page_name": string,"status"?: string,"status_detail"?: string | null,"token_secret_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "connected_at"?: string,"connected_by"?: string | null,"created_at"?: string,"id"?: string,"last_lead_at"?: string | null,"page_id"?: string,"page_name"?: string,"status"?: string,"status_detail"?: string | null,"token_secret_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meta_connections_connected_by_fkey"
      columns: ["connected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meta_form_links": {
                  Row: {
                    "created_at": string,"form_id": string | null,"id": string,"meta_form_id": string,"meta_form_name": string,"page_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"form_id"?: string | null,"id"?: string,"meta_form_id": string,"meta_form_name": string,"page_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"form_id"?: string | null,"id"?: string,"meta_form_id"?: string,"meta_form_name"?: string,"page_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meta_form_links_form_id_fkey"
      columns: ["form_id"]
isOneToOne: false
      referencedRelation: "lead_forms"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meta_form_links_page_id_fkey"
      columns: ["page_id"]
isOneToOne: false
      referencedRelation: "meta_connections"
      referencedColumns: ["page_id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"archived_at": string | null,"created_at": string,"group_id": string,"id": string,"method": Database["public"]['Enums']["payment_method"],"note": string | null,"paid_at": string,"receipt_no": number,"received_by": string | null,"student_id": string,"void_reason": string | null,"voided_at": string | null,"voided_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"archived_at"?: string | null,"created_at"?: string,"group_id": string,"id"?: string,"method": Database["public"]['Enums']["payment_method"],"note"?: string | null,"paid_at"?: string,"receipt_no"?: never,"received_by"?: string | null,"student_id": string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Update: {
                    "amount"?: number,"archived_at"?: string | null,"created_at"?: string,"group_id"?: string,"id"?: string,"method"?: Database["public"]['Enums']["payment_method"],"note"?: string | null,"paid_at"?: string,"receipt_no"?: never,"received_by"?: string | null,"student_id"?: string,"void_reason"?: string | null,"voided_at"?: string | null,"voided_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "payments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_voided_by_fkey"
      columns: ["voided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"point_presets": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"is_active": boolean,"kind": Database["public"]['Enums']["preset_kind"],"label_en": string,"label_ru": string,"label_uz": string,"points": number,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind": Database["public"]['Enums']["preset_kind"],"label_en": string,"label_ru": string,"label_uz": string,"points": number,"sort"?: number
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"is_active"?: boolean,"kind"?: Database["public"]['Enums']["preset_kind"],"label_en"?: string,"label_ru"?: string,"label_uz"?: string,"points"?: number,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"points_ledger": {
                  Row: {
                    "created_at": string,"created_by": string | null,"dedupe_key": string | null,"delta": number,"group_id": string | null,"id": string,"lesson_id": string | null,"preset_id": string | null,"reason": string | null,"redemption_id": string | null,"source": Database["public"]['Enums']["points_source"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"dedupe_key"?: string | null,"delta": number,"group_id"?: string | null,"id"?: string,"lesson_id"?: string | null,"preset_id"?: string | null,"reason"?: string | null,"redemption_id"?: string | null,"source": Database["public"]['Enums']["points_source"],"student_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"dedupe_key"?: string | null,"delta"?: number,"group_id"?: string | null,"id"?: string,"lesson_id"?: string | null,"preset_id"?: string | null,"reason"?: string | null,"redemption_id"?: string | null,"source"?: Database["public"]['Enums']["points_source"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "points_ledger_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_lesson_id_fkey"
      columns: ["lesson_id"]
isOneToOne: false
      referencedRelation: "lessons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_preset_id_fkey"
      columns: ["preset_id"]
isOneToOne: false
      referencedRelation: "point_presets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_redemption_id_fkey"
      columns: ["redemption_id"]
isOneToOne: false
      referencedRelation: "redemptions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "points_ledger_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "points_ledger_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "points_ledger_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"points_settings": {
                  Row: {
                    "created_at": string,"enabled": boolean,"id": string,"late": number,"max_per_action": number,"on_time": number,"perfect_month": number,"perfect_month_min_lessons": number,"test_coins_per_correct": number,"test_questions": number,"test_seconds_per_question": number,"present": number,"referral": number,"singleton": boolean,"started_at": string,"teacher_daily_cap": number,"tv_language": Database["public"]['Enums']["app_language"],"tv_token": string,"updated_at": string,"weekly_day": number,"weekly_time": string,"game_win_coins": number,"game_daily_rewarded_wins": number,"game_pair_daily_cap": number,"game_min_questions": number,"exam_coins_per_correct": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"late"?: number,"max_per_action"?: number,"on_time"?: number,"perfect_month"?: number,"perfect_month_min_lessons"?: number,"test_coins_per_correct"?: number,"test_questions"?: number,"test_seconds_per_question"?: number,"present"?: number,"referral"?: number,"singleton"?: boolean,"started_at"?: string,"teacher_daily_cap"?: number,"tv_language"?: Database["public"]['Enums']["app_language"],"tv_token"?: string,"updated_at"?: string,"weekly_day"?: number,"weekly_time"?: string,"game_win_coins"?: number,"game_daily_rewarded_wins"?: number,"game_pair_daily_cap"?: number,"game_min_questions"?: number,"exam_coins_per_correct"?: number
                  }
                  Update: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"late"?: number,"max_per_action"?: number,"on_time"?: number,"perfect_month"?: number,"perfect_month_min_lessons"?: number,"test_coins_per_correct"?: number,"test_questions"?: number,"test_seconds_per_question"?: number,"present"?: number,"referral"?: number,"singleton"?: boolean,"started_at"?: string,"teacher_daily_cap"?: number,"tv_language"?: Database["public"]['Enums']["app_language"],"tv_token"?: string,"updated_at"?: string,"weekly_day"?: number,"weekly_time"?: string,"game_win_coins"?: number,"game_daily_rewarded_wins"?: number,"game_pair_daily_cap"?: number,"game_min_questions"?: number,"exam_coins_per_correct"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "alert_sound": boolean,"alerts_on": boolean,"created_at": string,"full_name": string,"id": string,"is_active": boolean,"language": Database["public"]['Enums']["ui_language"],"role": Database["public"]['Enums']["user_role"],"staff_link_code": string,"teacher_id": string | null,"telegram_chat_id": number | null,"updated_at": string,"student_id": string | null,"lead_id": string | null,"phone": string | null,"korean_level": Database["public"]['Enums']["korean_level"] | null,"avatar_path": string | null,"theme": Database["public"]['Enums']["app_theme"],"linked_at": string | null,"must_change_password": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "alert_sound"?: boolean,"alerts_on"?: boolean,"created_at"?: string,"full_name": string,"id": string,"is_active"?: boolean,"language"?: Database["public"]['Enums']["ui_language"],"role"?: Database["public"]['Enums']["user_role"],"staff_link_code"?: string,"teacher_id"?: string | null,"telegram_chat_id"?: number | null,"updated_at"?: string,"student_id"?: string | null,"lead_id"?: string | null,"phone"?: string | null,"korean_level"?: Database["public"]['Enums']["korean_level"] | null,"avatar_path"?: string | null,"theme"?: Database["public"]['Enums']["app_theme"],"linked_at"?: string | null,"must_change_password"?: boolean
                  }
                  Update: {
                    "alert_sound"?: boolean,"alerts_on"?: boolean,"created_at"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"language"?: Database["public"]['Enums']["ui_language"],"role"?: Database["public"]['Enums']["user_role"],"staff_link_code"?: string,"teacher_id"?: string | null,"telegram_chat_id"?: number | null,"updated_at"?: string,"student_id"?: string | null,"lead_id"?: string | null,"phone"?: string | null,"korean_level"?: Database["public"]['Enums']["korean_level"] | null,"avatar_path"?: string | null,"theme"?: Database["public"]['Enums']["app_theme"],"linked_at"?: string | null,"must_change_password"?: boolean
                  }
                  Relationships: [{
      foreignKeyName: "profiles_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    },
                    {
      foreignKeyName: "profiles_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"redemptions": {
                  Row: {
                    "cost": number,"created_at": string,"created_by": string | null,"handled_at": string | null,"handled_by": string | null,"id": string,"note": string | null,"request_key": string | null,"requested_by": string,"reward_id": string,"status": Database["public"]['Enums']["redemption_status"],"student_id": string,"took_stock": boolean,"via": string,"variant_id": string | null,"ready_at": string | null,"ready_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cost": number,"created_at"?: string,"created_by"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"note"?: string | null,"request_key"?: string | null,"requested_by": string,"reward_id": string,"status"?: Database["public"]['Enums']["redemption_status"],"student_id": string,"took_stock"?: boolean,"via": string,"variant_id"?: string | null,"ready_at"?: string | null,"ready_by"?: string | null
                  }
                  Update: {
                    "cost"?: number,"created_at"?: string,"created_by"?: string | null,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"note"?: string | null,"request_key"?: string | null,"requested_by"?: string,"reward_id"?: string,"status"?: Database["public"]['Enums']["redemption_status"],"student_id"?: string,"took_stock"?: boolean,"via"?: string,"variant_id"?: string | null,"ready_at"?: string | null,"ready_by"?: string | null
                  }
                  Relationships: [{
      foreignKeyName: "redemptions_variant_id_fkey"
      columns: ["variant_id"]
isOneToOne: false
      referencedRelation: "reward_variants"
      referencedColumns: ["id"]
    },
                    {
      foreignKeyName: "redemptions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "redemptions_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "redemptions_reward_id_fkey"
      columns: ["reward_id"]
isOneToOne: false
      referencedRelation: "rewards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "redemptions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "redemptions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "redemptions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "redemptions_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "id": string,"subject": string,"level": string,"language": string,"text": string,"image_path": string | null,"options": Json,"correct_option_id": string,"explanation": string | null,"difficulty": number,"is_active": boolean,"times_used": number,"times_correct": number,"created_by": string | null,"archived_at": string | null,"created_at": string,"updated_at": string,"topic_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"subject": string,"level"?: string,"language"?: string,"text": string,"image_path"?: string | null,"options": Json,"correct_option_id": string,"explanation"?: string | null,"difficulty"?: number,"is_active"?: boolean,"times_used"?: number,"times_correct"?: number,"created_by"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string,"topic_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"subject"?: string,"level"?: string,"language"?: string,"text"?: string,"image_path"?: string | null,"options"?: Json,"correct_option_id"?: string,"explanation"?: string | null,"difficulty"?: number,"is_active"?: boolean,"times_used"?: number,"times_correct"?: number,"created_by"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string,"topic_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"books": {
                  Row: {
                    "id": string,"code": string,"position": number,"is_active": boolean,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"code": string,"position": number,"is_active"?: boolean,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"code"?: string,"position"?: number,"is_active"?: boolean,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"topics": {
                  Row: {
                    "id": string,"book_id": string,"position": number,"title": string,"is_active": boolean,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"book_id": string,"position": number,"title": string,"is_active"?: boolean,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"book_id"?: string,"position"?: number,"title"?: string,"is_active"?: boolean,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vocab_words": {
                  Row: {
                    "id": string,"topic_id": string,"korean": string,"meaning_uz": string,"meaning_ru": string | null,"meaning_en": string | null,"is_active": boolean,"created_by": string | null,"archived_at": string | null,"created_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"topic_id": string,"korean": string,"meaning_uz": string,"meaning_ru"?: string | null,"meaning_en"?: string | null,"is_active"?: boolean,"created_by"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"topic_id"?: string,"korean"?: string,"meaning_uz"?: string,"meaning_ru"?: string | null,"meaning_en"?: string | null,"is_active"?: boolean,"created_by"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"topic_tests": {
                  Row: {
                    "id": string,"group_id": string,"topic_id": string,"kind": Database["public"]['Enums']["test_kind"],"mode": Database["public"]['Enums']["test_mode"],"question_count": number,"time_limit_sec": number,"coins_per_correct": number,"starts_at": string,"due_at": string,"status": Database["public"]['Enums']["test_status"],"closed_at": string | null,"created_by": string | null,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"group_id": string,"topic_id": string,"kind": Database["public"]['Enums']["test_kind"],"mode": Database["public"]['Enums']["test_mode"],"question_count": number,"time_limit_sec": number,"coins_per_correct": number,"starts_at"?: string,"due_at": string,"status"?: Database["public"]['Enums']["test_status"],"closed_at"?: string | null,"created_by"?: string | null,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"group_id"?: string,"topic_id"?: string,"kind"?: Database["public"]['Enums']["test_kind"],"mode"?: Database["public"]['Enums']["test_mode"],"question_count"?: number,"time_limit_sec"?: number,"coins_per_correct"?: number,"starts_at"?: string,"due_at"?: string,"status"?: Database["public"]['Enums']["test_status"],"closed_at"?: string | null,"created_by"?: string | null,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"topic_test_attempts": {
                  Row: {
                    "id": string,"test_id": string | null,"profile_id": string,"student_id": string | null,"topic_id": string,"kind": Database["public"]['Enums']["test_kind"],"status": "in_progress" | "submitted" | "expired","started_at": string,"deadline": string,"submitted_at": string | null,"correct": number | null,"coins": number
                  }
                  ComputedFields: never
                  Insert: never
                  Update: never
                  Relationships: [
                    
                  ]
                },"question_imports": {
                  Row: {
                    "id": string,"file_name": string,"rows": number,"created": number,"errors": Json,"imported_by": string | null,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"file_name": string,"rows": number,"created": number,"errors"?: Json,"imported_by"?: string | null,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"file_name"?: string,"rows"?: number,"created"?: number,"errors"?: Json,"imported_by"?: string | null,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"match_invites": {
                  Row: {
                    "id": string,"from_profile": string,"to_profile": string,"subject": string,"level": string,"group_id": string,"expires_at": string,"status": string,"match_id": string | null,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"from_profile": string,"to_profile": string,"subject": string,"level": string,"group_id": string,"expires_at": string,"status"?: string,"match_id"?: string | null,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"from_profile"?: string,"to_profile"?: string,"subject"?: string,"level"?: string,"group_id"?: string,"expires_at"?: string,"status"?: string,"match_id"?: string | null,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"exams": {
                  Row: {
                    "id": string,"title": string,"level": "topik1" | "topik2","audio_max_plays": number,"coins_per_correct": number | null,"level_thresholds": Json | null,"status": "draft" | "published","created_by": string | null,"published_by": string | null,"published_at": string | null,"archived_at": string | null,"created_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"title": string,"level": "topik1" | "topik2","audio_max_plays"?: number,"coins_per_correct"?: number | null,"level_thresholds"?: Json | null,"status"?: "draft" | "published","created_by"?: string | null,"published_by"?: string | null,"published_at"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"title"?: string,"level"?: "topik1" | "topik2","audio_max_plays"?: number,"coins_per_correct"?: number | null,"level_thresholds"?: Json | null,"status"?: "draft" | "published","created_by"?: string | null,"published_by"?: string | null,"published_at"?: string | null,"archived_at"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"voucher_settings": {
                  Row: {
                    "id": boolean,"percent_enabled": boolean,"percent_weight": number,"percent_value": number,"fixed_enabled": boolean,"fixed_weight": number,"fixed_value": number,"trial_enabled": boolean,"trial_weight": number,"trial_value": number,"valid_days": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"percent_enabled"?: boolean,"percent_weight"?: number,"percent_value"?: number,"fixed_enabled"?: boolean,"fixed_weight"?: number,"fixed_value"?: number,"trial_enabled"?: boolean,"trial_weight"?: number,"trial_value"?: number,"valid_days"?: number,"updated_at"?: string
                  }
                  Update: {
                    "id"?: boolean,"percent_enabled"?: boolean,"percent_weight"?: number,"percent_value"?: number,"fixed_enabled"?: boolean,"fixed_weight"?: number,"fixed_value"?: number,"trial_enabled"?: boolean,"trial_weight"?: number,"trial_value"?: number,"valid_days"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"vouchers": {
                  Row: {
                    "id": string,"code": string,"profile_id": string | null,"lead_id": string | null,"type": "percent" | "fixed" | "trial_week","value": number,"issued_at": string,"expires_at": string,"status": "issued" | "redeemed" | "expired","redeemed_at": string | null,"redeemed_by": string | null,"enrollment_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"code": string,"profile_id"?: string | null,"lead_id"?: string | null,"type": "percent" | "fixed" | "trial_week","value": number,"issued_at"?: string,"expires_at": string,"status"?: "issued" | "redeemed" | "expired","redeemed_at"?: string | null,"redeemed_by"?: string | null,"enrollment_id"?: string | null
                  }
                  Update: {
                    "id"?: string,"code"?: string,"profile_id"?: string | null,"lead_id"?: string | null,"type"?: "percent" | "fixed" | "trial_week","value"?: number,"issued_at"?: string,"expires_at"?: string,"status"?: "issued" | "redeemed" | "expired","redeemed_at"?: string | null,"redeemed_by"?: string | null,"enrollment_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"open_lesson_slots": {
                  Row: {
                    "id": string,"title": string,"korean_level": Database["public"]['Enums']["korean_level"] | null,"weekday": number,"start_time": string,"duration_min": number,"room": string | null,"teacher_id": string | null,"seats": number,"is_active": boolean,"archived_at": string | null,"created_by": string | null,"created_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"title": string,"korean_level"?: Database["public"]['Enums']["korean_level"] | null,"weekday": number,"start_time": string,"duration_min"?: number,"room"?: string | null,"teacher_id"?: string | null,"seats": number,"is_active"?: boolean,"archived_at"?: string | null,"created_by"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"title"?: string,"korean_level"?: Database["public"]['Enums']["korean_level"] | null,"weekday"?: number,"start_time"?: string,"duration_min"?: number,"room"?: string | null,"teacher_id"?: string | null,"seats"?: number,"is_active"?: boolean,"archived_at"?: string | null,"created_by"?: string | null,"created_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"open_lesson_bookings": {
                  Row: {
                    "id": string,"slot_id": string,"session_date": string,"profile_id": string,"lead_id": string | null,"status": "booked" | "cancelled" | "came" | "no_show","booked_at": string,"marked_by": string | null,"marked_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"slot_id": string,"session_date": string,"profile_id": string,"lead_id"?: string | null,"status"?: "booked" | "cancelled" | "came" | "no_show","booked_at"?: string,"marked_by"?: string | null,"marked_at"?: string | null
                  }
                  Update: {
                    "id"?: string,"slot_id"?: string,"session_date"?: string,"profile_id"?: string,"lead_id"?: string | null,"status"?: "booked" | "cancelled" | "came" | "no_show","booked_at"?: string,"marked_by"?: string | null,"marked_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"payment_receipts": {
                  Row: {
                    "id": string,"student_id": string,"profile_id": string | null,"group_id": string,"amount": number,"paid_on": string,"file_path": string,"file_type": string,"file_hash": string,"comment": string | null,"status": "pending" | "approved" | "rejected","reject_reason": string | null,"payment_id": string | null,"reviewed_by": string | null,"reviewed_at": string | null,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"student_id": string,"profile_id"?: string | null,"group_id": string,"amount": number,"paid_on": string,"file_path": string,"file_type": string,"file_hash": string,"comment"?: string | null,"status"?: "pending" | "approved" | "rejected","reject_reason"?: string | null,"payment_id"?: string | null,"reviewed_by"?: string | null,"reviewed_at"?: string | null,"created_at"?: string
                  }
                  Update: {
                    "id"?: string,"student_id"?: string,"profile_id"?: string | null,"group_id"?: string,"amount"?: number,"paid_on"?: string,"file_path"?: string,"file_type"?: string,"file_hash"?: string,"comment"?: string | null,"status"?: "pending" | "approved" | "rejected","reject_reason"?: string | null,"payment_id"?: string | null,"reviewed_by"?: string | null,"reviewed_at"?: string | null,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sms_templates": {
                  Row: {
                    "archived_at": string | null,"body_en": string | null,"body_ru": string | null,"body_uz": string,"created_at": string,"created_by": string | null,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"body_en"?: string | null,"body_ru"?: string | null,"body_uz": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"body_en"?: string | null,"body_ru"?: string | null,"body_uz"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: []
                },"sms_broadcasts": {
                  Row: {
                    "created_at": string,"created_by": string | null,"group_ids": string[] | null,"id": string,"recipients": number,"template_id": string,"template_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"group_ids"?: string[] | null,"id"?: string,"recipients": number,"template_id": string,"template_name": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"group_ids"?: string[] | null,"id"?: string,"recipients"?: number,"template_id"?: string,"template_name"?: string
                  }
                  Relationships: []
                },"teacher_visits": {
                  Row: {
                    "at": string,"id": string,"kind": Database["public"]['Enums']["visit_kind"],"late_minutes": number | null,"method": Database["public"]['Enums']["visit_method"],"scanned_by": string | null,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"id"?: string,"kind": Database["public"]['Enums']["visit_kind"],"late_minutes"?: number | null,"method": Database["public"]['Enums']["visit_method"],"scanned_by"?: string | null,"teacher_id": string
                  }
                  Update: {
                    "at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["visit_kind"],"late_minutes"?: number | null,"method"?: Database["public"]['Enums']["visit_method"],"scanned_by"?: string | null,"teacher_id"?: string
                  }
                  Relationships: []
                },"exam_sections": {
                  Row: {
                    "id": string,"exam_id": string,"kind": "listening" | "reading","position": number,"time_limit_sec": number,"question_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"exam_id": string,"kind": "listening" | "reading","position": number,"time_limit_sec": number,"question_count": number
                  }
                  Update: {
                    "id"?: string,"exam_id"?: string,"kind"?: "listening" | "reading","position"?: number,"time_limit_sec"?: number,"question_count"?: number
                  }
                  Relationships: [
                    
                  ]
                },"exam_passages": {
                  Row: {
                    "id": string,"exam_id": string,"section_id": string,"kind": "text" | "audio","text": string | null,"image_path": string | null,"audio_path": string | null,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"exam_id": string,"section_id": string,"kind": "text" | "audio","text"?: string | null,"image_path"?: string | null,"audio_path"?: string | null,"position": number
                  }
                  Update: {
                    "id"?: string,"exam_id"?: string,"section_id"?: string,"kind"?: "text" | "audio","text"?: string | null,"image_path"?: string | null,"audio_path"?: string | null,"position"?: number
                  }
                  Relationships: [
                    
                  ]
                },"exam_questions": {
                  Row: {
                    "id": string,"section_id": string,"passage_id": string | null,"position": number,"prompt": string,"options": Json,"correct_option_id": string,"explanation": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"section_id": string,"passage_id"?: string | null,"position": number,"prompt": string,"options": Json,"correct_option_id": string,"explanation"?: string | null
                  }
                  Update: {
                    "id"?: string,"section_id"?: string,"passage_id"?: string | null,"position"?: number,"prompt"?: string,"options"?: Json,"correct_option_id"?: string,"explanation"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"rewards": {
                  Row: {
                    "archived_at": string | null,"cost": number,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"name": string,"photo_path": string | null,"stock": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"cost": number,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"photo_path"?: string | null,"stock"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"cost"?: number,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"photo_path"?: string | null,"stock"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rooms": {
                  Row: {
                    "archived_at": string | null,"capacity": number,"created_at": string,"id": string,"is_active": boolean,"name": string | null,"number": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"capacity": number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string | null,"number": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"capacity"?: number,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string | null,"number"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"students": {
                  Row: {
                    "archived_at": string | null,"birth_date": string | null,"created_at": string,"full_name": string,"id": string,"language": Database["public"]['Enums']["app_language"],"lead_id": string | null,"leaderboard_hidden": boolean,"notes": string | null,"parent_link_code": string,"parent_name": string | null,"parent_phone": string | null,"phone": string,"status": Database["public"]['Enums']["student_status"],"student_link_code": string,"updated_at": string,"qr_secret_id": string | null,"badge_secret_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"birth_date"?: string | null,"created_at"?: string,"full_name": string,"id"?: string,"language"?: Database["public"]['Enums']["app_language"],"lead_id"?: string | null,"leaderboard_hidden"?: boolean,"notes"?: string | null,"parent_link_code"?: string,"parent_name"?: string | null,"parent_phone"?: string | null,"phone": string,"status"?: Database["public"]['Enums']["student_status"],"student_link_code"?: string,"updated_at"?: string,"qr_secret_id"?: string | null,"badge_secret_id"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"birth_date"?: string | null,"created_at"?: string,"full_name"?: string,"id"?: string,"language"?: Database["public"]['Enums']["app_language"],"lead_id"?: string | null,"leaderboard_hidden"?: boolean,"notes"?: string | null,"parent_link_code"?: string,"parent_name"?: string | null,"parent_phone"?: string | null,"phone"?: string,"status"?: Database["public"]['Enums']["student_status"],"student_link_code"?: string,"updated_at"?: string,"qr_secret_id"?: string | null,"badge_secret_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "students_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_pay_rates": {
                  Row: {
                    "amount": number | null,"created_at": string,"effective_from": string,"id": string,"pay_type": Database["public"]['Enums']["pay_type"],"percent": number | null,"teacher_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"created_at"?: string,"effective_from": string,"id"?: string,"pay_type": Database["public"]['Enums']["pay_type"],"percent"?: number | null,"teacher_id": string
                  }
                  Update: {
                    "amount"?: number | null,"created_at"?: string,"effective_from"?: string,"id"?: string,"pay_type"?: Database["public"]['Enums']["pay_type"],"percent"?: number | null,"teacher_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_pay_rates_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_payouts": {
                  Row: {
                    "archived_at": string | null,"basis": number,"bonus": number,"breakdown": NonNullable<Json>,"calculated": number,"created_at": string,"deduction": number,"final_amount": number,"id": string,"month": string,"note": string | null,"paid_at": string | null,"paid_by": string | null,"pay_type": Database["public"]['Enums']["pay_type"],"rate": number,"status": Database["public"]['Enums']["payout_status"],"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"basis"?: number,"bonus"?: number,"breakdown"?: NonNullable<Json>,"calculated"?: number,"created_at"?: string,"deduction"?: number,"final_amount": number,"id"?: string,"month": string,"note"?: string | null,"paid_at"?: string | null,"paid_by"?: string | null,"pay_type": Database["public"]['Enums']["pay_type"],"rate": number,"status"?: Database["public"]['Enums']["payout_status"],"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"basis"?: number,"bonus"?: number,"breakdown"?: NonNullable<Json>,"calculated"?: number,"created_at"?: string,"deduction"?: number,"final_amount"?: number,"id"?: string,"month"?: string,"note"?: string | null,"paid_at"?: string | null,"paid_by"?: string | null,"pay_type"?: Database["public"]['Enums']["pay_type"],"rate"?: number,"status"?: Database["public"]['Enums']["payout_status"],"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_payouts_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_payouts_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "teachers"
      referencedColumns: ["id"]
    }
                  ]
                },"teachers": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"full_name": string,"hired_on": string | null,"id": string,"is_active": boolean,"notes": string | null,"phone": string,"qr_secret_id": string | null,"subjects": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"full_name": string,"hired_on"?: string | null,"id"?: string,"is_active"?: boolean,"notes"?: string | null,"phone": string,"qr_secret_id"?: string | null,"subjects"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"full_name"?: string,"hired_on"?: string | null,"id"?: string,"is_active"?: boolean,"notes"?: string | null,"phone"?: string,"qr_secret_id"?: string | null,"subjects"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"telegram_links": {
                  Row: {
                    "chat_id": number,"id": string,"language": Database["public"]['Enums']["app_language"],"linked_at": string,"role": Database["public"]['Enums']["link_role"],"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chat_id": number,"id"?: string,"language"?: Database["public"]['Enums']["app_language"],"linked_at"?: string,"role": Database["public"]['Enums']["link_role"],"student_id": string
                  }
                  Update: {
                    "chat_id"?: number,"id"?: string,"language"?: Database["public"]['Enums']["app_language"],"linked_at"?: string,"role"?: Database["public"]['Enums']["link_role"],"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "telegram_links_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_balances"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "telegram_links_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_overview"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "telegram_links_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "student_points"
      referencedColumns: ["student_id"]
    },{
      foreignKeyName: "telegram_links_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "student_balances": {
                  Row: {
                    "balance": number | null,"charged": number | null,"oldest_unpaid_month": string | null,"paid": number | null,"student_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"student_overview": {
                  Row: {
                    "archived_at": string | null,"balance": number | null,"birth_date": string | null,"charged": number | null,"created_at": string,"full_name": string,"id": string,"language": Database["public"]['Enums']["app_language"],"lead_id": string | null,"leaderboard_hidden": boolean,"notes": string | null,"oldest_unpaid_month": string | null,"paid": number | null,"parent_link_code": string,"parent_name": string | null,"parent_phone": string | null,"phone": string,"status": Database["public"]['Enums']["student_status"],"student_link_code": string,"telegram_linked": boolean | null,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "students_lead_id_fkey"
      columns: ["lead_id"]
isOneToOne: false
      referencedRelation: "leads"
      referencedColumns: ["id"]
    }
                  ]
                },"student_points": {
                  Row: {
                    "balance": number | null,"earned_all_time": number | null,"earned_this_month": number | null,"student_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "activate_started_groups":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"add_coins":
{ Args: { "p_amount": number,"p_group_id": string,"p_reason"?: string,"p_student_id": string }; Returns: number
                           },
"adjust_points":
{ Args: { "p_delta": number,"p_group_id"?: string,"p_reason": string,"p_student_id": string }; Returns: number
                           },
"app_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"attendance_is_editable":
{ Args: { "p_lesson_id": string }; Returns: boolean
                           },
"award_points":
{ Args: { "p_group_id": string,"p_lesson_id"?: string,"p_points": number,"p_preset_id"?: string,"p_reason"?: string,"p_student_id": string }; Returns: {
              "applied": number,"balance": number,"ledger_id": string
            }[]
                           },
"bot_top":
{ Args: { "p_student_id": string }; Returns: Json
                           },
"calculate_teacher_payouts":
{ Args: { "p_month": string }; Returns: number
                           },
"call_meta_backfill_job":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"call_reminders_job":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"centre_name":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"convert_lead_to_student":
{ Args: { "p_birth_date"?: string,"p_full_name": string,"p_language"?: Database["public"]['Enums']["app_language"],"p_lead_id": string,"p_notes"?: string,"p_parent_name"?: string,"p_parent_phone"?: string,"p_phone": string }; Returns: string
                           },
"discount_amount":
{ Args: { "p_fee": number,"p_kind": string,"p_value": number }; Returns: number
                           },
"enrol_student":
{ Args: { "p_charge_mode"?: string,"p_charge_note"?: string,"p_custom_amount"?: number,"p_discount_kind"?: string,"p_discount_value"?: number,"p_group_id": string,"p_joined_on": string,"p_note"?: string,"p_student_id": string,"p_voucher_code"?: string }; Returns: string
                           },
"finance_month_summary":
{ Args: { "p_month": string }; Returns: {
              "billed": number,"collected": number,"debt": number,"expenses": number,"paid": number,"unpaid": number
            }[]
                           },
"form_count_view":
{ Args: { "p_form_id": string }; Returns: undefined
                           },
"generate_all_lessons":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"generate_lessons":
{ Args: { "p_from": string,"p_group_id": string,"p_to": string }; Returns: number
                           },
"generate_link_code":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_monthly_charges":
{ Args: { "p_month": string }; Returns: number
                           },
"group_badge_codes":
{ Args: { "p_group_id": string }; Returns: {
              "code": string,"full_name": string,"student_id": string
            }[]
                           },
"group_coins":
{ Args: { "p_group_id": string }; Returns: {
              "balance": number,"earned": number,"full_name": string,"rank": number,"student_id": string
            }[]
                           },
"group_fee_for":
{ Args: { "p_group_id": string,"p_month": string }; Returns: number
                           },
"group_month_points":
{ Args: { "p_group_id": string }; Returns: {
              "points": number,"student_id": string
            }[]
                           },
"group_uses_room":
{ Args: { "p_archived_at": string,"p_status": Database["public"]['Enums']["group_status"] }; Returns: boolean
                           },
"handle_redemption":
{ Args: { "p_action": string,"p_id": string,"p_note"?: string }; Returns: Database["public"]['Enums']["redemption_status"]
                           },
"intake_reject":
{ Args: { "p_channel": Database["public"]['Enums']["intake_channel"],"p_detail": string,"p_external_id"?: string,"p_form_id": string,"p_ip_hash": string,"p_outcome": Database["public"]['Enums']["intake_outcome"],"p_source_id"?: string }; Returns: undefined
                           },
"intake_source_check":
{ Args: { "p_key_hash": string }; Returns: {
              "field_map": Json,"form_id": string,"id": string,"limited": boolean,"name": string
            }[]
                           },
"intake_source_log":
{ Args: { "p_source_id": string }; Returns: {
              "detail": string,"id": string,"lead_id": string,"lead_name": string,"outcome": Database["public"]['Enums']["intake_outcome"],"received_at": string
            }[]
                           },
"intake_submit":
{ Args: { "p_answers"?: Json,"p_channel": Database["public"]['Enums']["intake_channel"],"p_external_id"?: string,"p_form_id": string,"p_full_name": string,"p_ip_hash": string,"p_language"?: Database["public"]['Enums']["app_language"],"p_notes"?: string,"p_phone": string,"p_preferred_time"?: string,"p_source_id"?: string,"p_subject"?: string }; Returns: {
              "lead_id": string,"outcome": Database["public"]['Enums']["intake_outcome"]
            }[]
                           },
"is_api_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_user_request":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"lead_forms_overview":
{ Args: Record<PropertyKey, never>; Returns: {
              "conversion": number,"has_changes": boolean,"id": string,"leads": number,"name": string,"slug": string,"status": Database["public"]['Enums']["form_status"],"updated_at": string,"updated_by_name": string,"views": number,"won": number
            }[]
                           },
"lead_inbox":
{ Args: Record<PropertyKey, never>; Returns: {
              "answers": Json,"form_id": string,"form_name": string,"full_name": string,"id": string,"inbox_since": string,"phone": string,"submitted_language": Database["public"]['Enums']["app_language"]
            }[]
                           },
"leaderboard":
{ Args: { "p_group_id"?: string,"p_month"?: string,"p_period"?: string,"p_scope": string }; Returns: {
              "display_name": string,"hidden": boolean,"points": number,"rank": number,"student_id": string
            }[]
                           },
"leaderboard_rows":
{ Args: { "p_group_id": string,"p_month": string,"p_period": string,"p_scope": string }; Returns: {
              "full_name": string,"hidden": boolean,"points": number,"rank": number,"student_id": string
            }[]
                           },
"leave_group":
{ Args: { "p_credit_amount"?: number,"p_credit_note"?: string,"p_enrollment_id": string,"p_left_on": string }; Returns: undefined
                           },
"lesson_horizon":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"list_adjustments":
{ Args: { "p_limit"?: number,"p_month": string,"p_offset"?: number }; Returns: {
              "amount": number,"by_name": string,"group_name": string,"happened_at": string,"kind": string,"reason": string,"receipt_no": number,"student_id": string,"student_name": string,"total": number
            }[]
                           },
"list_debtors":
{ Args: { "p_limit"?: number,"p_offset"?: number }; Returns: {
              "balance": number,"full_name": string,"groups": Json,"last_payment_at": string,"oldest_unpaid_month": string,"phone": string,"student_id": string,"total": number
            }[]
                           },
"mark_student_graduated":
{ Args: { "p_student_id": string }; Returns: undefined
                           },
"mark_student_left":
{ Args: { "p_student_id": string }; Returns: undefined
                           },
"meta_known_leads":
{ Args: { "p_ids": (string)[] }; Returns: string[]
                           },
"meta_mark_reconnect":
{ Args: { "p_detail": string,"p_page_id": string }; Returns: boolean
                           },
"meta_page_token":
{ Args: { "p_page_id": string }; Returns: string
                           },
"meta_pending_token":
{ Args: { "p_user": string }; Returns: string
                           },
"meta_save_connection":
{ Args: { "p_page_id": string,"p_page_name": string,"p_token": string,"p_user": string }; Returns: string
                           },
"meta_set_pending":
{ Args: { "p_token": string,"p_user": string }; Returns: undefined
                           },
"my_teacher_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_telegram_link":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"linked": boolean
            }[]
                           },
"notify_absences":
{ Args: { "p_day": string }; Returns: {
              "lesson_id": string,"group_name": string,"marked_at": string,"student_id": string,"full_name": string,"parent_name": string | null,"language": Database["public"]['Enums']["app_language"],"parent_chat_id": number | null,"parent_chat_language": Database["public"]['Enums']["app_language"] | null,"parent_phone": string | null,"phone": string
            }[]
                           },
"notify_upcoming_payers":
{ Args: Record<PropertyKey, never>; Returns: {
              "student_id": string,"full_name": string,"parent_name": string | null,"language": Database["public"]['Enums']["app_language"],"parent_chat_id": number | null,"parent_chat_language": Database["public"]['Enums']["app_language"] | null,"parent_phone": string | null,"phone": string,"group_names": string | null
            }[]
                           },
"notify_debtors":
{ Args: Record<PropertyKey, never>; Returns: {
              "charged_months": (string)[],"debt": number,"full_name": string,"parent_name": string | null,"group_names": string | null,"language": Database["public"]['Enums']["app_language"],"parent_chat_id": number | null,"parent_chat_language": Database["public"]['Enums']["app_language"] | null,"parent_phone": string | null,"phone": string,"student_id": string
            }[]
                           },
"notify_lessons":
{ Args: { "p_days": (string)[] }; Returns: {
              "full_name": string,"group_name": string,"language": Database["public"]['Enums']["app_language"],"lesson_date": string,"lesson_id": string,"parent_chat_id": number,"parent_chat_language": Database["public"]['Enums']["app_language"],"start_time": string,"student_chat_id": number,"student_chat_language": Database["public"]['Enums']["app_language"],"student_id": string
            }[]
                           },
"payout_group_facts":
{ Args: { "p_month": string }; Returns: {
              "discount_total": number,"discounted": number,"group_id": string,"paid_students": number,"students": number
            }[]
                           },
"points_daily":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"points_enabled":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"points_post_on_time":
{ Args: { "p_month": string }; Returns: number
                           },
"points_post_perfect_month":
{ Args: { "p_month": string }; Returns: number
                           },
"points_summary":
{ Args: { "p_month"?: string,"p_student_id": string }; Returns: Json
                           },
"points_sync_attendance":
{ Args: { "p_lesson_id": string,"p_student_id": string }; Returns: undefined
                           },
"points_tv_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"preview_monthly_charges":
{ Args: { "p_month": string }; Returns: {
              "amount": number,"base_amount": number,"discount_amount": number,"enrollment_id": string,"group_id": string,"group_name": string,"student_id": string,"student_name": string
            }[]
                           },
"preview_monthly_charges_summary":
{ Args: { "p_month": string }; Returns: {
              "charges": number,"total": number
            }[]
                           },
"propose_voucher_charge":
{ Args: { "p_group_id": string,"p_joined_on": string,"p_discount_kind"?: string,"p_discount_value"?: number,"p_code": string,"p_charge_mode"?: string }; Returns: {
              "code": string | null,"type": "percent" | "fixed" | "trial_week" | null,"value": number | null,"problem": string | null,"before_voucher": number,"voucher_discount": number,"amount": number,"is_prorated": boolean,"lessons_counted": number,"paid_from": string | null,"next_month": string | null,"next_amount": number | null,"next_lessons_counted": number | null,"next_lessons_in_month": number | null
            }[]
                           },
"mark_open_lesson":
{ Args: { "p_booking_id": string,"p_status": "booked" | "cancelled" | "came" | "no_show" }; Returns: undefined
                           },
"app_report":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"reissue_student_badge":
{ Args: { "p_student_id": string }; Returns: string
                           },
"student_badge_code":
{ Args: { "p_student_id": string }; Returns: string
                           },
"voucher_report":
{ Args: { "p_from": string,"p_to": string }; Returns: { "type": "percent" | "fixed" | "trial_week","issued": number,"redeemed": number,"expired": number }[]
                           },
"submit_receipt":
{ Args: { "p_profile_id": string,"p_group_id": string | null,"p_amount": number,"p_paid_on": string,"p_file_path": string,"p_file_type": string,"p_file_hash": string,"p_comment"?: string | null }; Returns: string
                           },
"receipts_for_review":
{ Args: { "p_status"?: "pending" | "approved" | "rejected","p_limit"?: number }; Returns: {
              "id": string,"student_id": string,"student_name": string,"group_id": string,"group_name": string,"amount": number,"paid_on": string,"file_path": string,"file_type": string,"comment": string | null,"status": "pending" | "approved" | "rejected","reject_reason": string | null,"payment_id": string | null,"receipt_no": number | null,"created_at": string,"reviewed_at": string | null,"reviewed_by_name": string | null,"same_file": boolean,"same_amount_date": boolean
            }[]
                           },
"review_receipt":
{ Args: { "p_id": string,"p_action": string,"p_reason"?: string,"p_group_id"?: string,"p_amount"?: number,"p_paid_at"?: string,"p_note"?: string }; Returns: string | null
                           },
"bulk_sms_bodies":
{ Args: { "p_template_id": string,"p_group_ids"?: string[] | null }; Returns: { "student_id": string,"recipient": string,"body": string }[]
                           },
"start_bulk_sms":
{ Args: { "p_template_id": string,"p_group_ids"?: string[] | null }; Returns: { "broadcast_id": string,"recipients": number }[]
                           },
"claim_bulk_sms":
{ Args: { "p_broadcast_id": string,"p_limit"?: number }; Returns: { "id": string,"recipient": string,"body": string }[]
                           },
"bulk_sms_history":
{ Args: { "p_limit"?: number }; Returns: { "id": string,"created_at": string,"template_name": string,"group_names": string[] | null,"sender": string | null,"recipients": number,"sent": number,"delivered": number,"failed": number,"waiting": number }[]
                           },
"teacher_badge_code":
{ Args: { "p_teacher_id": string }; Returns: string
                           },
"reissue_teacher_badge":
{ Args: { "p_teacher_id": string }; Returns: string
                           },
"preview_enrolment_discount":
{ Args: { "p_enrollment_id": string,"p_kind"?: string,"p_value"?: number }; Returns: {
              "billing_month": string,"by_hand": boolean,"charge_id": string,"new_amount": number,"new_discount_amount": number,"old_amount": number
            }[]
                           },
"start_group_test":
{ Args: { "p_due_at"?: string,"p_group_id": string,"p_kind": Database["public"]['Enums']["test_kind"],"p_mode"?: Database["public"]['Enums']["test_mode"],"p_question_count"?: number,"p_time_limit_sec"?: number,"p_topic_id": string }; Returns: string
                           },
"group_tests":
{ Args: { "p_group_id": string }; Returns: {
              "average_correct": number | null,"book": string,"due_at": string,"finished": number,"id": string,"kind": Database["public"]['Enums']["test_kind"],"mode": Database["public"]['Enums']["test_mode"],"question_count": number,"starts_at": string,"status": Database["public"]['Enums']["test_status"],"students": number,"time_limit_sec": number,"topic": string
            }[]
                           },
"test_results":
{ Args: { "p_test_id": string }; Returns: {
              "coins": number | null,"correct": number | null,"full_name": string,"state": string,"student_id": string,"submitted_at": string | null,"total": number
            }[]
                           },
"propose_first_charge":
{ Args: { "p_discount_kind"?: string,"p_discount_value"?: number,"p_group_id": string,"p_joined_on": string }; Returns: {
              "amount": number,"base_amount": number,"billing_month": string,"discount_amount": number,"full_amount": number,"is_prorated": boolean,"lessons_counted": number,"lessons_in_month": number
            }[]
                           },
"public_form":
{ Args: { "p_slug": string }; Returns: Json
                           },
"publish_lead_form":
{ Args: { "p_id": string }; Returns: number
                           },
"rebuild_future_lessons":
{ Args: { "p_group_id": string }; Returns: number
                           },
"refresh_drafts_for":
{ Args: { "p_day": string }; Returns: undefined
                           },
"refresh_teacher_payouts":
{ Args: { "p_month": string }; Returns: number
                           },
"regenerate_tv_token":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"report_active_students":
{ Args: { "p_day": string }; Returns: number
                           },
"report_attendance":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "absent": number,"excused": number,"group_id": string,"group_name": string,"late": number,"present": number,"rate": number
            }[]
                           },
"report_check_period":
{ Args: { "p_from": string,"p_to": string }; Returns: undefined
                           },
"report_collected_vs_expenses":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "collected": number,"costs": number,"expenses": number,"month": string,"salaries": number
            }[]
                           },
"report_debt_age":
{ Args: Record<PropertyKey, never>; Returns: {
              "amount": number,"bucket": string,"students": number
            }[]
                           },
"report_ends":
{ Args: { "p_to": string }; Returns: string
                           },
"report_kpis":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "active_students": number,"attendance_rate": number,"collected": number,"costs": number,"expenses": number,"lead_conversion": number,"new_leads": number,"profit": number,"salaries": number,"total_debt": number,"won_leads": number
            }[]
                           },
"report_lead_forms":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "conversion": number,"form_id": string,"form_name": string,"leads": number,"median_take_minutes": number,"taken": number,"views": number,"won": number
            }[]
                           },
"report_lead_funnel":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "dimension": string,"key": string,"leads": number,"won": number
            }[]
                           },
"report_points_by_group":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "average": number,"group_id": string,"group_name": string,"points": number,"students": number
            }[]
                           },
"report_points_by_source":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "month": string,"points": number,"source": Database["public"]['Enums']["points_source"]
            }[]
                           },
"report_points_by_teacher":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "awards": number,"deductions": number,"teacher_name": string,"user_id": string
            }[]
                           },
"report_points_kpis":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "deducted": number,"earned": number,"rewards_given": number,"spent": number,"students_without_points": number,"unspent": number
            }[]
                           },
"report_points_rows":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "created_at": string,"created_by": string,"delta": number,"group_id": string,"id": string,"kind": string,"source": Database["public"]['Enums']["points_source"],"student_id": string
            }[]
                           },
"report_points_students":
{ Args: Record<PropertyKey, never>; Returns: {
              "full_name": string,"student_id": string
            }[]
                           },
"report_points_top_students":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "points": number,"student_id": string,"student_name": string
            }[]
                           },
"report_revenue":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "collected": number,"dimension": string,"name": string
            }[]
                           },
"report_rewards_given":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "given": number,"points": number,"reward_name": string
            }[]
                           },
"report_starts":
{ Args: { "p_from": string }; Returns: string
                           },
"report_students":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "active": number,"joined": number,"left_count": number,"month": string
            }[]
                           },
"set_enrolment_discount":
{ Args: { "p_enrollment_id": string,"p_kind"?: string,"p_value"?: number }; Returns: number
                           },
"verify_checkin":
{ Args: { "p_code": string }; Returns: Json
                           },
"manual_checkin":
{ Args: { "p_student_id": string }; Returns: Json
                           },
"checkin_search":
{ Args: { "p_query": string }; Returns: { "student_id": string,"full_name": string,"groups": string | null }[]
                           },
"game_banks":
{ Args: Record<PropertyKey, never>; Returns: { "subject": string,"level": string,"active_questions": number }[]
                           },
"publish_exam":
{ Args: { "p_exam_id": string }; Returns: undefined
                           },
"unpublish_exam":
{ Args: { "p_exam_id": string }; Returns: undefined
                           },
"save_exam_settings":
{ Args: { "p_exam_id": string,"p_title": string,"p_level": "topik1" | "topik2","p_audio_max_plays": number,"p_coins_per_correct": number | null,"p_thresholds": Json | null,"p_listening_questions": number,"p_listening_seconds": number,"p_reading_questions": number,"p_reading_seconds": number }; Returns: undefined
                           },
"import_exam":
{ Args: { "p_exam_id": string,"p_passages": Json,"p_questions": Json }; Returns: number
                           },
"landing_page":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"app_login_candidates":
{ Args: Record<PropertyKey, never>; Returns: { "student_id": string,"full_name": string,"phone": string | null,"language": string,"state": string,"profile_id": string | null }[]
                           },
"exam_stats":
{ Args: Record<PropertyKey, never>; Returns: { "exam_id": string,"attempts": number,"players": number,"average_correct": number | null }[]
                           },
"request_reward":
{ Args: { "p_request_key"?: string,"p_requested_by"?: string,"p_reward_id": string,"p_student_id": string,"p_via"?: string,"p_variant_id"?: string }; Returns: string
                           },
"restore_lesson":
{ Args: { "p_lesson_id": string }; Returns: undefined
                           },
"room_clashes":
{ Args: { "p_days": (number)[],"p_duration_min": number,"p_except_group"?: string,"p_room_id": string,"p_start_time": string }; Returns: {
              "group_id": string,"group_name": string
            }[]
                           },
"round_to_thousand":
{ Args: { "denominator"?: number,"numerator": number }; Returns: number
                           },
"run_billing_day":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"save_attendance":
{ Args: { "p_lesson_id": string,"p_marks": Json }; Returns: undefined
                           },
"take_lead":
{ Args: { "p_for"?: string,"p_lead_id": string }; Returns: {
              "assigned_name": string,"assigned_to": string,"taken": boolean,"taken_at": string
            }[]
                           },
"tashkent_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"teacher_groups":
{ Args: Record<PropertyKey, never>; Returns: {
              "days": (number)[],"duration_min": number,"id": string,"level": string,"name": string,"room_name": string,"room_number": string,"start_time": string,"status": Database["public"]['Enums']["group_status"],"students": number,"subject": string
            }[]
                           },
"teacher_lesson":
{ Args: { "p_lesson_id": string }; Returns: {
              "can_mark": boolean,"group_id": string,"lesson_date": string,"start_time": string,"status": Database["public"]['Enums']["lesson_status"]
            }[]
                           },
"teacher_lesson_sheet":
{ Args: { "p_lesson_id": string }; Returns: {
              "full_name": string,"mark": Database["public"]['Enums']["attendance_status"],"student_id": string
            }[]
                           },
"teacher_lessons":
{ Args: { "p_group_id": string }; Returns: {
              "can_mark": boolean,"id": string,"lesson_date": string,"marked": number,"start_time": string,"status": Database["public"]['Enums']["lesson_status"],"kind": Database["public"]['Enums']["lesson_kind"],"exam_title": string | null
            }[]
                           },
"teacher_lessons_this_month":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"teacher_owns_group":
{ Args: { "p_group_id": string }; Returns: boolean
                           },
"teacher_points_history":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"delta": number,"group_name": string,"id": string,"is_undo": boolean,"preset_id": string,"reason": string,"student_name": string
            }[]
                           },
"teacher_save_attendance":
{ Args: { "p_lesson_id": string,"p_marks": Json }; Returns: undefined
                           },
"transfer_student":
{ Args: { "p_charge_mode"?: string,"p_charge_note"?: string,"p_credit_amount"?: number,"p_credit_note"?: string,"p_custom_amount"?: number,"p_discount_kind"?: string,"p_discount_value"?: number,"p_enrollment_id": string,"p_on": string,"p_to_group_id": string }; Returns: string
                           },
"tv_board":
{ Args: { "p_token": string }; Returns: Json
                           },
"tv_name":
{ Args: { "p_full_name": string }; Returns: string
                           },
"tv_token_ok":
{ Args: { "p_token": string }; Returns: boolean
                           },
"undo_points":
{ Args: { "p_ledger_id": string }; Returns: number
                           },
"unlink_app_account":
{ Args: { "p_student_id": string }; Returns: undefined
                           },
"link_app_account":
{ Args: { "p_student_id": string }; Returns: undefined
                           },
"teacher_set_lesson_exam":
{ Args: { "p_lesson_id": string,"p_is_exam": boolean,"p_title"?: string }; Returns: undefined
                           },
"sms_code_allowed":
{ Args: { "p_phone": string }; Returns: boolean
                           },
"link_or_lead":
{ Args: { "p_profile_id": string,"p_make_lead"?: boolean }; Returns: string
                           },
"student_home":
{ Args: { "p_group_id"?: string }; Returns: Json
                           },
"app_centre_info":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"sms_code_release":
{ Args: { "p_phone": string }; Returns: undefined
                           },
"my_attendance":
{ Args: Record<PropertyKey, never>; Returns: {
              "lesson_id": string,"group_id": string,"lesson_date": string,"start_time": string,"status": Database["public"]['Enums']["attendance_status"]
            }[]
                           },
"my_charges":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"group_id": string | null,"billing_month": string,"type": Database["public"]['Enums']["charge_type"],"base_amount": number,"discount_amount": number,"amount": number,"is_prorated": boolean,"created_at": string
            }[]
                           },
"my_payments":
{ Args: Record<PropertyKey, never>; Returns: {
              "id": string,"group_id": string,"amount": number,"method": Database["public"]['Enums']["payment_method"],"paid_at": string,"receipt_no": number,"voided_at": string | null
            }[]
                           },
"unlink_my_telegram":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           }
          }
          Enums: {
            "test_kind": "topic"|"vocabulary","test_mode": "live"|"homework","test_status": "open"|"closed","korean_level": "beginner"|"topik1"|"topik2","app_theme": "system"|"light"|"dark","lesson_kind": "lesson"|"exam","visit_kind": "arrived"|"left","visit_method": "qr"|"manual","device_platform": "ios"|"android","app_language": "uz"|"ru"|"en","attendance_status": "present"|"late"|"absent"|"excused","charge_type": "monthly_fee"|"adjustment","enrollment_status": "active"|"left","expense_category": "rent"|"utilities"|"marketing"|"supplies"|"other","form_status": "draft"|"live"|"closed","group_status": "forming"|"active"|"finished","intake_channel": "form"|"api"|"meta","intake_outcome": "created"|"merged"|"spam"|"rate_limited"|"invalid"|"test"|"error","lead_source": "instagram"|"telegram"|"phone_call"|"walk_in"|"referral"|"website"|"other"|"facebook"|"web_form"|"mobile_app","lead_status": "new"|"contacted"|"trial"|"won"|"lost","lesson_status": "scheduled"|"held"|"cancelled","link_role": "student"|"parent","message_channel": "telegram"|"sms","message_status": "queued"|"sent"|"failed"|"skipped","message_type": "payment_due"|"payment_overdue"|"lesson_reminder"|"custom"|"points_weekly"|"points_deduction"|"points_month_result"|"reward_update"|"staff_new_lead"|"staff_lead_reminder"|"staff_integration_alert"|"visit_arrived"|"visit_left"|"account_linked"|"game_invite"|"voucher_expiring"|"open_lesson_reminder"|"receipt_approved"|"receipt_rejected"|"staff_new_receipt"|"absence"|"payment_upcoming"|"test_assigned"|"test_result"|"staff_test_finished","pay_type": "fixed_monthly"|"percent_of_revenue"|"per_lesson","payment_method": "cash"|"card"|"transfer","payout_status": "draft"|"paid","points_source": "attendance"|"perfect_month"|"on_time_payment"|"referral"|"teacher_award"|"teacher_deduction"|"owner_adjustment"|"reward_hold"|"reward_return"|"game_win"|"exam"|"test","preset_kind": "award"|"deduction","redemption_status": "requested"|"given"|"rejected"|"cancelled"|"ready","student_status": "active"|"paused"|"left"|"graduated","ui_language": "uz"|"ru"|"en"|"ko","user_role": "owner"|"manager"|"teacher"|"student"|"app_user"|"kiosk"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "test_kind": ["topic", "vocabulary"],"test_mode": ["live", "homework"],"test_status": ["open", "closed"],"korean_level": ["beginner", "topik1", "topik2"],"app_theme": ["system", "light", "dark"],"lesson_kind": ["lesson", "exam"],"visit_kind": ["arrived", "left"],"visit_method": ["qr", "manual"],"device_platform": ["ios", "android"],"app_language": ["uz", "ru", "en"],"attendance_status": ["present", "late", "absent", "excused"],"charge_type": ["monthly_fee", "adjustment"],"enrollment_status": ["active", "left"],"expense_category": ["rent", "utilities", "marketing", "supplies", "other"],"form_status": ["draft", "live", "closed"],"group_status": ["forming", "active", "finished"],"intake_channel": ["form", "api", "meta"],"intake_outcome": ["created", "merged", "spam", "rate_limited", "invalid", "test", "error"],"lead_source": ["instagram", "telegram", "phone_call", "walk_in", "referral", "website", "other", "facebook", "web_form", "mobile_app"],"lead_status": ["new", "contacted", "trial", "won", "lost"],"lesson_status": ["scheduled", "held", "cancelled"],"link_role": ["student", "parent"],"message_channel": ["telegram", "sms"],"message_status": ["queued", "sent", "failed", "skipped"],"message_type": ["payment_due", "payment_overdue", "lesson_reminder", "custom", "points_weekly", "points_deduction", "points_month_result", "reward_update", "staff_new_lead", "staff_lead_reminder", "staff_integration_alert", "visit_arrived", "visit_left", "account_linked", "game_invite", "voucher_expiring", "open_lesson_reminder", "receipt_approved", "receipt_rejected", "staff_new_receipt", "absence", "payment_upcoming", "test_assigned", "test_result", "staff_test_finished"],"pay_type": ["fixed_monthly", "percent_of_revenue", "per_lesson"],"payment_method": ["cash", "card", "transfer"],"payout_status": ["draft", "paid"],"points_source": ["attendance", "perfect_month", "on_time_payment", "referral", "teacher_award", "teacher_deduction", "owner_adjustment", "reward_hold", "reward_return", "game_win", "exam", "test"],"preset_kind": ["award", "deduction"],"redemption_status": ["requested", "given", "rejected", "cancelled", "ready"],"student_status": ["active", "paused", "left", "graduated"],"ui_language": ["uz", "ru", "en", "ko"],"user_role": ["owner", "manager", "teacher", "student", "app_user", "kiosk"]
          }
        }
} as const
