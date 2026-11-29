export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      anchor_photos: {
        Row: {
          anchor: string
          bird_id: string
          created_at: string
          id: string
          photo_path: string
          year: number
        }
        Insert: {
          anchor: string
          bird_id: string
          created_at?: string
          id?: string
          photo_path: string
          year: number
        }
        Update: {
          anchor?: string
          bird_id?: string
          created_at?: string
          id?: string
          photo_path?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "anchor_photos_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      bird_members: {
        Row: {
          bird_id: string
          created_at: string
          role: string
          user_id: string
        }
        Insert: {
          bird_id: string
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          bird_id?: string
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bird_members_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      birds: {
        Row: {
          acquired_on: string | null
          age: string | null
          band_number: string | null
          became_permanent_on: string | null
          birth_date: string | null
          created_at: string
          flight_status: string | null
          id: string
          intake_date: string | null
          intake_date_source: string | null
          is_foster: boolean
          lineage_notes: string | null
          medical_conditions: string | null
          medications: string | null
          microchip: string | null
          name: string
          normal_weight: number | null
          normal_weight_max: number | null
          normal_weight_min: number | null
          notes: string | null
          origin: string | null
          owner_edited_intro: string | null
          owner_id: string
          passed_at: string | null
          photo_position: string | null
          photo_url: string | null
          setup_complete: boolean
          setup_step: number
          sex: string | null
          sex_method: string | null
          sitter_intro: string | null
          species: string | null
          updated_at: string
        }
        Insert: {
          acquired_on?: string | null
          age?: string | null
          band_number?: string | null
          became_permanent_on?: string | null
          birth_date?: string | null
          created_at?: string
          flight_status?: string | null
          id?: string
          intake_date?: string | null
          intake_date_source?: string | null
          is_foster?: boolean
          lineage_notes?: string | null
          medical_conditions?: string | null
          medications?: string | null
          microchip?: string | null
          name: string
          normal_weight?: number | null
          normal_weight_max?: number | null
          normal_weight_min?: number | null
          notes?: string | null
          origin?: string | null
          owner_edited_intro?: string | null
          owner_id: string
          passed_at?: string | null
          photo_position?: string | null
          photo_url?: string | null
          setup_complete?: boolean
          setup_step?: number
          sex?: string | null
          sex_method?: string | null
          sitter_intro?: string | null
          species?: string | null
          updated_at?: string
        }
        Update: {
          acquired_on?: string | null
          age?: string | null
          band_number?: string | null
          became_permanent_on?: string | null
          birth_date?: string | null
          created_at?: string
          flight_status?: string | null
          id?: string
          intake_date?: string | null
          intake_date_source?: string | null
          is_foster?: boolean
          lineage_notes?: string | null
          medical_conditions?: string | null
          medications?: string | null
          microchip?: string | null
          name?: string
          normal_weight?: number | null
          normal_weight_max?: number | null
          normal_weight_min?: number | null
          notes?: string | null
          origin?: string | null
          owner_edited_intro?: string | null
          owner_id?: string
          passed_at?: string | null
          photo_position?: string | null
          photo_url?: string | null
          setup_complete?: boolean
          setup_step?: number
          sex?: string | null
          sex_method?: string | null
          sitter_intro?: string | null
          species?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      care_plans: {
        Row: {
          amount_unit: string | null
          amount_value: number | null
          baseline_clip_path: string | null
          baseline_droppings_path: string | null
          bird_id: string
          bite_risk: string | null
          cage_location: string | null
          cleaning_instructions: string | null
          clip_anything_else_path: string | null
          clip_bedtime_path: string | null
          clip_food_prep_path: string | null
          clip_food_water_path: string | null
          clip_locations_path: string | null
          clip_step_up_path: string | null
          clip_targeting_path: string | null
          clip_toys_foraging_path: string | null
          created_at: string
          diet_details: Json
          diet_other: string | null
          diet_types: string[]
          fears_triggers: string | null
          feeding_times: string[]
          food_bowl_wash_cadence: string
          food_brand: string | null
          food_hygiene_notes: string | null
          food_instructions: string | null
          food_storage: string | null
          foods_never_allowed: string | null
          fresh_food_removal: string | null
          fresh_food_removal_minutes: number
          fresh_foods: string[]
          fresh_foods_other: string | null
          handlers: string | null
          handling_rules: string | null
          hazards: string[]
          hazards_other: string | null
          id: string
          known_triggers: string | null
          likes: string | null
          medication_schedule: string | null
          medications_details: Json
          never_feed: string[]
          normal_activity: string | null
          normal_appetite: string | null
          normal_behavior_with_strangers: string | null
          normal_droppings: string | null
          normal_noise: string | null
          normal_sleep: string | null
          off_limits: string | null
          off_limits_rooms: string | null
          other_pets: string | null
          out_of_cage_mode: string | null
          out_of_cage_notes: string | null
          out_of_cage_rules: string | null
          safety_rules: string | null
          step_up: string | null
          step_up_notes: string | null
          treats_allowed: string | null
          treats_frequency: string | null
          treats_notes: string | null
          updated_at: string
          water_bowl_wash_cadence: string
          water_frequency: string | null
          water_instructions: string | null
          water_notes: string | null
          whats_normal: string | null
          when_to_call_owner: string | null
          when_to_call_vet: string | null
        }
        Insert: {
          amount_unit?: string | null
          amount_value?: number | null
          baseline_clip_path?: string | null
          baseline_droppings_path?: string | null
          bird_id: string
          bite_risk?: string | null
          cage_location?: string | null
          cleaning_instructions?: string | null
          clip_anything_else_path?: string | null
          clip_bedtime_path?: string | null
          clip_food_prep_path?: string | null
          clip_food_water_path?: string | null
          clip_locations_path?: string | null
          clip_step_up_path?: string | null
          clip_targeting_path?: string | null
          clip_toys_foraging_path?: string | null
          created_at?: string
          diet_details?: Json
          diet_other?: string | null
          diet_types?: string[]
          fears_triggers?: string | null
          feeding_times?: string[]
          food_bowl_wash_cadence?: string
          food_brand?: string | null
          food_hygiene_notes?: string | null
          food_instructions?: string | null
          food_storage?: string | null
          foods_never_allowed?: string | null
          fresh_food_removal?: string | null
          fresh_food_removal_minutes?: number
          fresh_foods?: string[]
          fresh_foods_other?: string | null
          handlers?: string | null
          handling_rules?: string | null
          hazards?: string[]
          hazards_other?: string | null
          id?: string
          known_triggers?: string | null
          likes?: string | null
          medication_schedule?: string | null
          medications_details?: Json
          never_feed?: string[]
          normal_activity?: string | null
          normal_appetite?: string | null
          normal_behavior_with_strangers?: string | null
          normal_droppings?: string | null
          normal_noise?: string | null
          normal_sleep?: string | null
          off_limits?: string | null
          off_limits_rooms?: string | null
          other_pets?: string | null
          out_of_cage_mode?: string | null
          out_of_cage_notes?: string | null
          out_of_cage_rules?: string | null
          safety_rules?: string | null
          step_up?: string | null
          step_up_notes?: string | null
          treats_allowed?: string | null
          treats_frequency?: string | null
          treats_notes?: string | null
          updated_at?: string
          water_bowl_wash_cadence?: string
          water_frequency?: string | null
          water_instructions?: string | null
          water_notes?: string | null
          whats_normal?: string | null
          when_to_call_owner?: string | null
          when_to_call_vet?: string | null
        }
        Update: {
          amount_unit?: string | null
          amount_value?: number | null
          baseline_clip_path?: string | null
          baseline_droppings_path?: string | null
          bird_id?: string
          bite_risk?: string | null
          cage_location?: string | null
          cleaning_instructions?: string | null
          clip_anything_else_path?: string | null
          clip_bedtime_path?: string | null
          clip_food_prep_path?: string | null
          clip_food_water_path?: string | null
          clip_locations_path?: string | null
          clip_step_up_path?: string | null
          clip_targeting_path?: string | null
          clip_toys_foraging_path?: string | null
          created_at?: string
          diet_details?: Json
          diet_other?: string | null
          diet_types?: string[]
          fears_triggers?: string | null
          feeding_times?: string[]
          food_bowl_wash_cadence?: string
          food_brand?: string | null
          food_hygiene_notes?: string | null
          food_instructions?: string | null
          food_storage?: string | null
          foods_never_allowed?: string | null
          fresh_food_removal?: string | null
          fresh_food_removal_minutes?: number
          fresh_foods?: string[]
          fresh_foods_other?: string | null
          handlers?: string | null
          handling_rules?: string | null
          hazards?: string[]
          hazards_other?: string | null
          id?: string
          known_triggers?: string | null
          likes?: string | null
          medication_schedule?: string | null
          medications_details?: Json
          never_feed?: string[]
          normal_activity?: string | null
          normal_appetite?: string | null
          normal_behavior_with_strangers?: string | null
          normal_droppings?: string | null
          normal_noise?: string | null
          normal_sleep?: string | null
          off_limits?: string | null
          off_limits_rooms?: string | null
          other_pets?: string | null
          out_of_cage_mode?: string | null
          out_of_cage_notes?: string | null
          out_of_cage_rules?: string | null
          safety_rules?: string | null
          step_up?: string | null
          step_up_notes?: string | null
          treats_allowed?: string | null
          treats_frequency?: string | null
          treats_notes?: string | null
          updated_at?: string
          water_bowl_wash_cadence?: string
          water_frequency?: string | null
          water_instructions?: string | null
          water_notes?: string | null
          whats_normal?: string | null
          when_to_call_owner?: string | null
          when_to_call_vet?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "care_plans_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: true
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      clip_assets: {
        Row: {
          bird_id: string
          created_at: string
          uid: string
        }
        Insert: {
          bird_id: string
          created_at?: string
          uid: string
        }
        Update: {
          bird_id?: string
          created_at?: string
          uid?: string
        }
        Relationships: [
          {
            foreignKeyName: "clip_assets_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          alertness_status: string | null
          behavior_status: string | null
          bird_id: string
          breathing_status: string | null
          created_at: string
          droppings_status: string | null
          energy_status: string | null
          exposure_status: string | null
          food_status: string | null
          id: string
          injury_status: string | null
          item_notes: Json | null
          kind: string | null
          log_date: string
          notes: string | null
          posture_status: string | null
          resolved_at: string | null
          run_by: string | null
          sit_id: string | null
          source: string
          triage_reason_codes: Json | null
          triage_reasons: string | null
          triage_status: string
          water_status: string | null
        }
        Insert: {
          alertness_status?: string | null
          behavior_status?: string | null
          bird_id: string
          breathing_status?: string | null
          created_at?: string
          droppings_status?: string | null
          energy_status?: string | null
          exposure_status?: string | null
          food_status?: string | null
          id?: string
          injury_status?: string | null
          item_notes?: Json | null
          kind?: string | null
          log_date?: string
          notes?: string | null
          posture_status?: string | null
          resolved_at?: string | null
          run_by?: string | null
          sit_id?: string | null
          source?: string
          triage_reason_codes?: Json | null
          triage_reasons?: string | null
          triage_status?: string
          water_status?: string | null
        }
        Update: {
          alertness_status?: string | null
          behavior_status?: string | null
          bird_id?: string
          breathing_status?: string | null
          created_at?: string
          droppings_status?: string | null
          energy_status?: string | null
          exposure_status?: string | null
          food_status?: string | null
          id?: string
          injury_status?: string | null
          item_notes?: Json | null
          kind?: string | null
          log_date?: string
          notes?: string | null
          posture_status?: string | null
          resolved_at?: string | null
          run_by?: string | null
          sit_id?: string | null
          source?: string
          triage_reason_codes?: Json | null
          triage_reasons?: string | null
          triage_status?: string
          water_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_logs_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_contacts: {
        Row: {
          avian_vet_address: string | null
          avian_vet_name: string | null
          avian_vet_phone: string | null
          backup_name: string | null
          backup_phone: string | null
          bird_id: string
          carrier_location: string | null
          emergency_authorization: string | null
          emergency_vet_address: string | null
          emergency_vet_name: string | null
          emergency_vet_phone: string | null
          first_aid_kit_location: string | null
          id: string
          owner_phone: string | null
          poison_control: string | null
          spending_limit: string | null
          updated_at: string
        }
        Insert: {
          avian_vet_address?: string | null
          avian_vet_name?: string | null
          avian_vet_phone?: string | null
          backup_name?: string | null
          backup_phone?: string | null
          bird_id: string
          carrier_location?: string | null
          emergency_authorization?: string | null
          emergency_vet_address?: string | null
          emergency_vet_name?: string | null
          emergency_vet_phone?: string | null
          first_aid_kit_location?: string | null
          id?: string
          owner_phone?: string | null
          poison_control?: string | null
          spending_limit?: string | null
          updated_at?: string
        }
        Update: {
          avian_vet_address?: string | null
          avian_vet_name?: string | null
          avian_vet_phone?: string | null
          backup_name?: string | null
          backup_phone?: string | null
          bird_id?: string
          carrier_location?: string | null
          emergency_authorization?: string | null
          emergency_vet_address?: string | null
          emergency_vet_name?: string | null
          emergency_vet_phone?: string | null
          first_aid_kit_location?: string | null
          id?: string
          owner_phone?: string | null
          poison_control?: string | null
          spending_limit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_contacts_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: true
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      entitlements: {
        Row: {
          created_at: string
          current_period_end: string | null
          external_ref: string | null
          founding_claim_id: string | null
          free_until: string | null
          gift_purchase_id: string | null
          granted_by: string | null
          id: string
          note: string | null
          plan: string
          source: string
          starts_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_period_end?: string | null
          external_ref?: string | null
          founding_claim_id?: string | null
          free_until?: string | null
          gift_purchase_id?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          plan: string
          source: string
          starts_at?: string | null
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          external_ref?: string | null
          founding_claim_id?: string | null
          free_until?: string | null
          gift_purchase_id?: string | null
          granted_by?: string | null
          id?: string
          note?: string | null
          plan?: string
          source?: string
          starts_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flock_profiles: {
        Row: {
          bio: string | null
          created_at: string
          display_name: string
          region_slug: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bio?: string | null
          created_at?: string
          display_name: string
          region_slug: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          display_name?: string
          region_slug?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flock_profiles_region_slug_fkey"
            columns: ["region_slug"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["slug"]
          },
        ]
      }
      founding_claims: {
        Row: {
          claimed_at: string
          id: string
          locked_price_cents: number
          region_slug: string
          source: string | null
          spot_number: number
          user_id: string
        }
        Insert: {
          claimed_at?: string
          id?: string
          locked_price_cents?: number
          region_slug: string
          source?: string | null
          spot_number: number
          user_id: string
        }
        Update: {
          claimed_at?: string
          id?: string
          locked_price_cents?: number
          region_slug?: string
          source?: string | null
          spot_number?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "founding_claims_region_slug_fkey"
            columns: ["region_slug"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["slug"]
          },
        ]
      }
      gift_purchases: {
        Row: {
          amount_paid_cents: number
          amount_refunded_cents: number
          buyer_email: string
          buyer_emailed_at: string | null
          buyer_name: string | null
          created_at: string
          gift_code: string
          giving_rate: number
          id: string
          message: string | null
          plan: string
          promo_code: string | null
          purchased_at: string
          recipient_email: string | null
          recipient_emailed_at: string | null
          recipient_name: string
          redeemed_at: string | null
          redeemed_by: string | null
          refunded_at: string | null
          send_on: string | null
          status: string
          stripe_checkout_session_id: string
          stripe_payment_intent_id: string | null
        }
        Insert: {
          amount_paid_cents: number
          amount_refunded_cents?: number
          buyer_email: string
          buyer_emailed_at?: string | null
          buyer_name?: string | null
          created_at?: string
          gift_code: string
          giving_rate?: number
          id?: string
          message?: string | null
          plan: string
          promo_code?: string | null
          purchased_at?: string
          recipient_email?: string | null
          recipient_emailed_at?: string | null
          recipient_name: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          refunded_at?: string | null
          send_on?: string | null
          status?: string
          stripe_checkout_session_id: string
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount_paid_cents?: number
          amount_refunded_cents?: number
          buyer_email?: string
          buyer_emailed_at?: string | null
          buyer_name?: string | null
          created_at?: string
          gift_code?: string
          giving_rate?: number
          id?: string
          message?: string | null
          plan?: string
          promo_code?: string | null
          purchased_at?: string
          recipient_email?: string | null
          recipient_emailed_at?: string | null
          recipient_name?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          refunded_at?: string | null
          send_on?: string | null
          status?: string
          stripe_checkout_session_id?: string
          stripe_payment_intent_id?: string | null
        }
        Relationships: []
      }
      guide_cards: {
        Row: {
          category: string
          created_at: string
          emergency_level: string
          id: string
          quick_answer: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          search_keywords: string | null
          slug: string
          title: string
          what_to_check: string | null
          what_to_do: string | null
          when_to_call_vet: string | null
        }
        Insert: {
          category: string
          created_at?: string
          emergency_level?: string
          id?: string
          quick_answer?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_keywords?: string | null
          slug: string
          title: string
          what_to_check?: string | null
          what_to_do?: string | null
          when_to_call_vet?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          emergency_level?: string
          id?: string
          quick_answer?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          search_keywords?: string | null
          slug?: string
          title?: string
          what_to_check?: string | null
          what_to_do?: string | null
          when_to_call_vet?: string | null
        }
        Relationships: []
      }
      handoffs: {
        Row: {
          accepted_user_id: string | null
          bird_id: string
          completed_at: string | null
          created_at: string
          expires_at: string
          id: string
          mode: string
          recipient_email: string | null
          recipient_name: string | null
          sender_user_id: string
          status: string
          token: string | null
        }
        Insert: {
          accepted_user_id?: string | null
          bird_id: string
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          mode: string
          recipient_email?: string | null
          recipient_name?: string | null
          sender_user_id: string
          status?: string
          token?: string | null
        }
        Update: {
          accepted_user_id?: string | null
          bird_id?: string
          completed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          mode?: string
          recipient_email?: string | null
          recipient_name?: string | null
          sender_user_id?: string
          status?: string
          token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "handoffs_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      household_invites: {
        Row: {
          accepted_user_id: string | null
          bird_ids: string[]
          created_at: string
          expires_at: string
          id: string
          invitee_email: string
          invitee_name: string | null
          owner_id: string
          preset: string
          status: string
          token: string
        }
        Insert: {
          accepted_user_id?: string | null
          bird_ids: string[]
          created_at?: string
          expires_at?: string
          id?: string
          invitee_email: string
          invitee_name?: string | null
          owner_id: string
          preset?: string
          status?: string
          token: string
        }
        Update: {
          accepted_user_id?: string | null
          bird_ids?: string[]
          created_at?: string
          expires_at?: string
          id?: string
          invitee_email?: string
          invitee_name?: string | null
          owner_id?: string
          preset?: string
          status?: string
          token?: string
        }
        Relationships: []
      }
      household_member_permissions: {
        Row: {
          capabilities: string[]
          created_at: string
          member_user_id: string
          owner_id: string
          preset: string
          updated_at: string
        }
        Insert: {
          capabilities?: string[]
          created_at?: string
          member_user_id: string
          owner_id: string
          preset?: string
          updated_at?: string
        }
        Update: {
          capabilities?: string[]
          created_at?: string
          member_user_id?: string
          owner_id?: string
          preset?: string
          updated_at?: string
        }
        Relationships: []
      }
      journal_attachments: {
        Row: {
          bird_id: string
          created_at: string
          file_name: string
          id: string
          journal_entry_id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          bird_id: string
          created_at?: string
          file_name: string
          id?: string
          journal_entry_id: string
          mime_type: string
          size_bytes: number
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          bird_id?: string
          created_at?: string
          file_name?: string
          id?: string
          journal_entry_id?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_attachments_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_attachments_journal_entry_id_fkey"
            columns: ["journal_entry_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          bird_id: string
          body: string | null
          created_at: string
          id: string
          kind: string
          logged_by: string | null
          occurred_on: string
          photo_path: string | null
          sit_id: string | null
          title: string | null
        }
        Insert: {
          bird_id: string
          body?: string | null
          created_at?: string
          id?: string
          kind: string
          logged_by?: string | null
          occurred_on: string
          photo_path?: string | null
          sit_id?: string | null
          title?: string | null
        }
        Update: {
          bird_id?: string
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          logged_by?: string | null
          occurred_on?: string
          photo_path?: string | null
          sit_id?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      moments: {
        Row: {
          auto_generated: boolean
          bird_id: string
          created_at: string
          flock_post_id: string | null
          id: string
          kind: string
          on_date: string | null
          photo_path: string | null
          recurs: boolean
          title: string | null
        }
        Insert: {
          auto_generated?: boolean
          bird_id: string
          created_at?: string
          flock_post_id?: string | null
          id?: string
          kind: string
          on_date?: string | null
          photo_path?: string | null
          recurs?: boolean
          title?: string | null
        }
        Update: {
          auto_generated?: boolean
          bird_id?: string
          created_at?: string
          flock_post_id?: string | null
          id?: string
          kind?: string
          on_date?: string | null
          photo_path?: string | null
          recurs?: boolean
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "moments_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          bird_id: string | null
          channel: string
          id: string
          ref_id: string | null
          sent_at: string
          type: string
          user_id: string
        }
        Insert: {
          bird_id?: string | null
          channel?: string
          id?: string
          ref_id?: string | null
          sent_at?: string
          type: string
          user_id: string
        }
        Update: {
          bird_id?: string | null
          channel?: string
          id?: string
          ref_id?: string | null
          sent_at?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_email_log: {
        Row: {
          sent_at: string
          stage: string
          user_id: string
        }
        Insert: {
          sent_at?: string
          stage: string
          user_id: string
        }
        Update: {
          sent_at?: string
          stage?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_emergency_defaults: {
        Row: {
          avian_vet_address: string | null
          avian_vet_name: string | null
          avian_vet_phone: string | null
          backup_name: string | null
          backup_phone: string | null
          carrier_location: string | null
          emergency_authorization: string | null
          emergency_vet_address: string | null
          emergency_vet_name: string | null
          emergency_vet_phone: string | null
          first_aid_kit_location: string | null
          owner_id: string
          owner_phone: string | null
          poison_control: string | null
          spending_limit: string | null
          updated_at: string
        }
        Insert: {
          avian_vet_address?: string | null
          avian_vet_name?: string | null
          avian_vet_phone?: string | null
          backup_name?: string | null
          backup_phone?: string | null
          carrier_location?: string | null
          emergency_authorization?: string | null
          emergency_vet_address?: string | null
          emergency_vet_name?: string | null
          emergency_vet_phone?: string | null
          first_aid_kit_location?: string | null
          owner_id: string
          owner_phone?: string | null
          poison_control?: string | null
          spending_limit?: string | null
          updated_at?: string
        }
        Update: {
          avian_vet_address?: string | null
          avian_vet_name?: string | null
          avian_vet_phone?: string | null
          backup_name?: string | null
          backup_phone?: string | null
          carrier_location?: string | null
          emergency_authorization?: string | null
          emergency_vet_address?: string | null
          emergency_vet_name?: string | null
          emergency_vet_phone?: string | null
          first_aid_kit_location?: string | null
          owner_id?: string
          owner_phone?: string | null
          poison_control?: string | null
          spending_limit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      owner_home_defaults: {
        Row: {
          cleaning_instructions: string | null
          hazards: string[]
          hazards_other: string | null
          off_limits: string | null
          other_pets: string | null
          owner_id: string
          updated_at: string
        }
        Insert: {
          cleaning_instructions?: string | null
          hazards?: string[]
          hazards_other?: string | null
          off_limits?: string | null
          other_pets?: string | null
          owner_id: string
          updated_at?: string
        }
        Update: {
          cleaning_instructions?: string | null
          hazards?: string[]
          hazards_other?: string | null
          off_limits?: string | null
          other_pets?: string | null
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      past_birds: {
        Row: {
          bird_name: string
          created_at: string
          departed_on: string
          id: string
          intake_date: string | null
          intake_date_source: string | null
          mode: string
          original_owner_id: string
          photo_thumb: string | null
          recipient_name: string | null
          species: string | null
          was_foster: boolean
        }
        Insert: {
          bird_name: string
          created_at?: string
          departed_on: string
          id?: string
          intake_date?: string | null
          intake_date_source?: string | null
          mode: string
          original_owner_id: string
          photo_thumb?: string | null
          recipient_name?: string | null
          species?: string | null
          was_foster?: boolean
        }
        Update: {
          bird_name?: string
          created_at?: string
          departed_on?: string
          id?: string
          intake_date?: string | null
          intake_date_source?: string | null
          mode?: string
          original_owner_id?: string
          photo_thumb?: string | null
          recipient_name?: string | null
          species?: string | null
          was_foster?: boolean
        }
        Relationships: []
      }
      photo_logs: {
        Row: {
          bird_id: string
          created_at: string
          daily_log_id: string | null
          id: string
          notes: string | null
          photo_type: string
          photo_url: string
          sit_id: string | null
        }
        Insert: {
          bird_id: string
          created_at?: string
          daily_log_id?: string | null
          id?: string
          notes?: string | null
          photo_type?: string
          photo_url: string
          sit_id?: string | null
        }
        Update: {
          bird_id?: string
          created_at?: string
          daily_log_id?: string | null
          id?: string
          notes?: string | null
          photo_type?: string
          photo_url?: string
          sit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_logs_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_logs_daily_log_id_fkey"
            columns: ["daily_log_id"]
            isOneToOne: false
            referencedRelation: "daily_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photo_logs_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          first_name: string | null
          full_name: string | null
          id: string
          locale: string | null
          marketing_opt_in: boolean
          notify_care_plan_reminder: boolean
          notify_sitter_log: boolean
          notify_sitter_opened: boolean
          push_care_plan_reminder: boolean
          push_checkin_reminder: boolean
          push_sitter_log: boolean
          push_sitter_opened: boolean
          push_weight_reminder: boolean
          signup_campaign: string | null
          signup_content: string | null
          signup_first_seen_at: string | null
          signup_landing_page: string | null
          signup_medium: string | null
          signup_platform: string | null
          signup_referrer: string | null
          signup_source: string | null
          signup_term: string | null
          time_zone: string | null
          updated_at: string
          welcome_seen_at: string | null
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id: string
          locale?: string | null
          marketing_opt_in?: boolean
          notify_care_plan_reminder?: boolean
          notify_sitter_log?: boolean
          notify_sitter_opened?: boolean
          push_care_plan_reminder?: boolean
          push_checkin_reminder?: boolean
          push_sitter_log?: boolean
          push_sitter_opened?: boolean
          push_weight_reminder?: boolean
          signup_campaign?: string | null
          signup_content?: string | null
          signup_first_seen_at?: string | null
          signup_landing_page?: string | null
          signup_medium?: string | null
          signup_platform?: string | null
          signup_referrer?: string | null
          signup_source?: string | null
          signup_term?: string | null
          time_zone?: string | null
          updated_at?: string
          welcome_seen_at?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          first_name?: string | null
          full_name?: string | null
          id?: string
          locale?: string | null
          marketing_opt_in?: boolean
          notify_care_plan_reminder?: boolean
          notify_sitter_log?: boolean
          notify_sitter_opened?: boolean
          push_care_plan_reminder?: boolean
          push_checkin_reminder?: boolean
          push_sitter_log?: boolean
          push_sitter_opened?: boolean
          push_weight_reminder?: boolean
          signup_campaign?: string | null
          signup_content?: string | null
          signup_first_seen_at?: string | null
          signup_landing_page?: string | null
          signup_medium?: string | null
          signup_platform?: string | null
          signup_referrer?: string | null
          signup_source?: string | null
          signup_term?: string | null
          time_zone?: string | null
          updated_at?: string
          welcome_seen_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          endpoint: string | null
          id: string
          last_used_at: string | null
          p256dh: string | null
          token: string | null
          transport: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth?: string | null
          created_at?: string
          endpoint?: string | null
          id?: string
          last_used_at?: string | null
          p256dh?: string | null
          token?: string | null
          transport?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string | null
          created_at?: string
          endpoint?: string | null
          id?: string
          last_used_at?: string | null
          p256dh?: string | null
          token?: string | null
          transport?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      regions: {
        Row: {
          name: string
          slug: string
          sort_order: number
          states: string[]
        }
        Insert: {
          name: string
          slug: string
          sort_order: number
          states?: string[]
        }
        Update: {
          name?: string
          slug?: string
          sort_order?: number
          states?: string[]
        }
        Relationships: []
      }
      routine_tasks: {
        Row: {
          care_plan_id: string
          category: string
          created_at: string
          derived: Json | null
          guide_card_id: string | null
          id: string
          instructions: string | null
          required: boolean
          sitter_completable: boolean
          sort_order: number
          time_of_day: string | null
          title: string
        }
        Insert: {
          care_plan_id: string
          category?: string
          created_at?: string
          derived?: Json | null
          guide_card_id?: string | null
          id?: string
          instructions?: string | null
          required?: boolean
          sitter_completable?: boolean
          sort_order?: number
          time_of_day?: string | null
          title: string
        }
        Update: {
          care_plan_id?: string
          category?: string
          created_at?: string
          derived?: Json | null
          guide_card_id?: string | null
          id?: string
          instructions?: string | null
          required?: boolean
          sitter_completable?: boolean
          sort_order?: number
          time_of_day?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_tasks_care_plan_id_fkey"
            columns: ["care_plan_id"]
            isOneToOne: false
            referencedRelation: "care_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      sit_birds: {
        Row: {
          bird_id: string
          created_at: string
          reminders_paused_at: string | null
          sit_id: string
        }
        Insert: {
          bird_id: string
          created_at?: string
          reminders_paused_at?: string | null
          sit_id: string
        }
        Update: {
          bird_id?: string
          created_at?: string
          reminders_paused_at?: string | null
          sit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sit_birds_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sit_birds_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      sit_checklist_items: {
        Row: {
          checked: boolean
          checked_at: string
          created_at: string
          custom_label: string | null
          id: string
          is_custom: boolean
          item_key: string
          sit_id: string
          tag: string
        }
        Insert: {
          checked?: boolean
          checked_at?: string
          created_at?: string
          custom_label?: string | null
          id?: string
          is_custom?: boolean
          item_key: string
          sit_id: string
          tag?: string
        }
        Update: {
          checked?: boolean
          checked_at?: string
          created_at?: string
          custom_label?: string | null
          id?: string
          is_custom?: boolean
          item_key?: string
          sit_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "sit_checklist_items_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      sit_open_events: {
        Row: {
          opened_at: string
          sit_id: string
        }
        Insert: {
          opened_at?: string
          sit_id: string
        }
        Update: {
          opened_at?: string
          sit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sit_open_events_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: true
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      sits: {
        Row: {
          caregiver_user_id: string | null
          created_at: string
          end_date: string
          id: string
          invite_token: string | null
          lead_user_id: string | null
          marked_ready_at: string | null
          notes: string | null
          owner_id: string
          revoked: boolean
          sitter_email: string | null
          sitter_name: string | null
          start_date: string
          status: string
          time_zone: string | null
          title: string | null
          token_expires_at: string | null
        }
        Insert: {
          caregiver_user_id?: string | null
          created_at?: string
          end_date: string
          id?: string
          invite_token?: string | null
          lead_user_id?: string | null
          marked_ready_at?: string | null
          notes?: string | null
          owner_id: string
          revoked?: boolean
          sitter_email?: string | null
          sitter_name?: string | null
          start_date: string
          status?: string
          time_zone?: string | null
          title?: string | null
          token_expires_at?: string | null
        }
        Update: {
          caregiver_user_id?: string | null
          created_at?: string
          end_date?: string
          id?: string
          invite_token?: string | null
          lead_user_id?: string | null
          marked_ready_at?: string | null
          notes?: string | null
          owner_id?: string
          revoked?: boolean
          sitter_email?: string | null
          sitter_name?: string | null
          start_date?: string
          status?: string
          time_zone?: string | null
          title?: string | null
          token_expires_at?: string | null
        }
        Relationships: []
      }
      task_completions: {
        Row: {
          completed_at: string
          completed_date: string
          id: string
          notes: string | null
          routine_task_id: string
          sit_id: string
        }
        Insert: {
          completed_at?: string
          completed_date?: string
          id?: string
          notes?: string | null
          routine_task_id: string
          sit_id: string
        }
        Update: {
          completed_at?: string
          completed_date?: string
          id?: string
          notes?: string | null
          routine_task_id?: string
          sit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_completions_routine_task_id_fkey"
            columns: ["routine_task_id"]
            isOneToOne: false
            referencedRelation: "routine_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_completions_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      weight_entries: {
        Row: {
          bird_id: string
          created_at: string
          grams: number
          id: string
          logged_by: string | null
          meal_relation: string | null
          measured_at: string
          note: string | null
          sit_id: string | null
          source: string
        }
        Insert: {
          bird_id: string
          created_at?: string
          grams: number
          id?: string
          logged_by?: string | null
          meal_relation?: string | null
          measured_at?: string
          note?: string | null
          sit_id?: string | null
          source?: string
        }
        Update: {
          bird_id?: string
          created_at?: string
          grams?: number
          id?: string
          logged_by?: string | null
          meal_relation?: string | null
          measured_at?: string
          note?: string | null
          sit_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "weight_entries_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weight_entries_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
      weight_logs: {
        Row: {
          bird_id: string
          id: string
          logged_at: string
          notes: string | null
          sit_id: string | null
          weight: number
        }
        Insert: {
          bird_id: string
          id?: string
          logged_at?: string
          notes?: string | null
          sit_id?: string | null
          weight: number
        }
        Update: {
          bird_id?: string
          id?: string
          logged_at?: string
          notes?: string | null
          sit_id?: string | null
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "weight_logs_bird_id_fkey"
            columns: ["bird_id"]
            isOneToOne: false
            referencedRelation: "birds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weight_logs_sit_id_fkey"
            columns: ["sit_id"]
            isOneToOne: false
            referencedRelation: "sits"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_founding_claims: {
        Args: never
        Returns: {
          claimed_at: string
          email: string
          name: string
          region_name: string
          region_slug: string
          source: string
          spot_number: number
        }[]
      }
      admin_grant_entitlement: {
        Args: {
          p_email: string
          p_note?: string
          p_period_end?: string
          p_plan: string
        }
        Returns: {
          created_at: string
          current_period_end: string | null
          external_ref: string | null
          granted_by: string | null
          id: string
          note: string | null
          plan: string
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "entitlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_founding_entitlements: {
        Args: never
        Returns: {
          ends_at: string | null
          entitlement_id: string | null
          free_until: string | null
          spot_number: number
          starts_at: string | null
          status: string | null
        }[]
      }
      admin_gift_entitlements: {
        Args: never
        Returns: {
          ends_at: string | null
          entitlement_id: string
          gift_id: string
          plan: string
          starts_at: string | null
          status: string
        }[]
      }
      admin_set_flock_opens_at: {
        Args: { p_opens_at: string | null }
        Returns: {
          flock_opens_at: string | null
          id: boolean
          ui_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
      }
      admin_set_flock_ui: {
        Args: { p_enabled: boolean }
        Returns: {
          flock_opens_at: string | null
          id: boolean
          ui_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
      }
      admin_revoke_entitlement: {
        Args: { p_email: string }
        Returns: {
          created_at: string
          current_period_end: string | null
          external_ref: string | null
          granted_by: string | null
          id: string
          note: string | null
          plan: string
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "entitlements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_founding_spot: {
        Args: { p_region_slug: string; p_source?: string }
        Returns: {
          claimed_at: string
          id: string
          locked_price_cents: number
          region_slug: string
          source: string | null
          spot_number: number
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "founding_claims"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      flock_enabled: { Args: never; Returns: boolean }
      flock_public_dates: {
        Args: never
        Returns: {
          free_season_ends_at: string | null
          opens_at: string | null
        }[]
      }
      founding_status: {
        Args: never
        Returns: {
          cap: number
          claimed: number
          open: boolean
        }[]
      }
      handoff_accept_transfer: {
        Args: {
          p_handoff_id: string
          p_new_owner: string
          p_photo_thumb?: string
        }
        Returns: undefined
      }
      is_admin: { Args: { p_user_id?: string }; Returns: boolean }
      is_flock_member: { Args: { p_user_id?: string }; Returns: boolean }
      record_gift_purchase: {
        Args: {
          p_amount_paid_cents: number
          p_buyer_email: string
          p_buyer_name: string | null
          p_checkout_session_id: string
          p_message: string | null
          p_payment_intent_id: string | null
          p_plan: string
          p_promo_code: string | null
          p_purchased_at: string
          p_recipient_email: string | null
          p_recipient_name: string
          p_send_on: string | null
        }
        Returns: {
          created: boolean
          gift_code: string
          id: string
        }[]
      }
      redeem_gift: {
        Args: { p_code: string }
        Returns: {
          ok: boolean
          plan: string
          reason: string
        }[]
      }
      safe_uuid: { Args: { t: string }; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
