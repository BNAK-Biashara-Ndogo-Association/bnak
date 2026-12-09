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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agent_applications: {
        Row: {
          county: string
          created_at: string
          float_amount: string
          full_name: string
          id: string
          id_number: string
          location: string
          phone: string
          shop_type: string
          status: string
        }
        Insert: {
          county: string
          created_at?: string
          float_amount: string
          full_name: string
          id?: string
          id_number: string
          location: string
          phone: string
          shop_type: string
          status?: string
        }
        Update: {
          county?: string
          created_at?: string
          float_amount?: string
          full_name?: string
          id?: string
          id_number?: string
          location?: string
          phone?: string
          shop_type?: string
          status?: string
        }
        Relationships: []
      }
      assisted_kyc_drafts: {
        Row: {
          application_id: string
          helper_id: string
          step: number
          tier: string
          updated_at: string
          values: Json
        }
        Insert: {
          application_id: string
          helper_id: string
          step?: number
          tier: string
          updated_at?: string
          values?: Json
        }
        Update: {
          application_id?: string
          helper_id?: string
          step?: number
          tier?: string
          updated_at?: string
          values?: Json
        }
        Relationships: [
          {
            foreignKeyName: "assisted_kyc_drafts_helper_id_fkey"
            columns: ["helper_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      biashara_monday_materials: {
        Row: {
          created_at: string
          id: string
          kind: string
          session_id: string
          storage_path: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          session_id: string
          storage_path: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          session_id?: string
          storage_path?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "biashara_monday_materials_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "biashara_monday_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      biashara_monday_registrations: {
        Row: {
          attended: boolean
          attended_at: string | null
          created_at: string
          email: string
          fee: number
          full_name: string
          id: string
          paid_at: string | null
          payment_reference: string | null
          payment_status: string
          phone: string
          reference: string
          referral_input: string | null
          referrer_member_number: string | null
          referrer_user_id: string | null
          session_id: string
          user_id: string
        }
        Insert: {
          attended?: boolean
          attended_at?: string | null
          created_at?: string
          email: string
          fee?: number
          full_name: string
          id?: string
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone: string
          reference: string
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          attended?: boolean
          attended_at?: string | null
          created_at?: string
          email?: string
          fee?: number
          full_name?: string
          id?: string
          paid_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          reference?: string
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "biashara_monday_registrations_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "biashara_monday_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      biashara_monday_sessions: {
        Row: {
          created_at: string
          id: string
          published: boolean
          session_date: string
          summary: string
          topic: string
        }
        Insert: {
          created_at?: string
          id?: string
          published?: boolean
          session_date: string
          summary?: string
          topic: string
        }
        Update: {
          created_at?: string
          id?: string
          published?: boolean
          session_date?: string
          summary?: string
          topic?: string
        }
        Relationships: []
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          status: string
          subject: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          status?: string
          subject: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          status?: string
          subject?: string
        }
        Relationships: []
      }
      eac_kyc_applications: {
        Row: {
          admin_notes: string | null
          age_group: string | null
          branches: number
          business_name: string
          business_type: string
          created_at: string
          disclaimer_accepted: boolean
          documents: Json
          documents_missing: boolean
          documents_note: string | null
          email: string
          fee: number
          full_name: string
          gender: string | null
          id: string
          id_number: string | null
          id_type: string
          kenya_constituency: string | null
          kenya_county: string
          kenya_location: string
          kenya_ward: string | null
          nationality_country: string
          package: string
          payment_reference: string | null
          payment_status: string
          phone: string
          recommended_package: string
          reference: string
          region: string
          status: string
          town: string
          turnover_range: string | null
          updated_at: string
          user_id: string
          years_operating: number | null
        }
        Insert: {
          admin_notes?: string | null
          age_group?: string | null
          branches?: number
          business_name: string
          business_type: string
          created_at?: string
          disclaimer_accepted: boolean
          documents?: Json
          documents_missing?: boolean
          documents_note?: string | null
          email: string
          fee: number
          full_name: string
          gender?: string | null
          id?: string
          id_number?: string | null
          id_type: string
          kenya_constituency?: string | null
          kenya_county: string
          kenya_location: string
          kenya_ward?: string | null
          nationality_country: string
          package: string
          payment_reference?: string | null
          payment_status?: string
          phone: string
          recommended_package: string
          reference: string
          region: string
          status?: string
          town: string
          turnover_range?: string | null
          updated_at?: string
          user_id: string
          years_operating?: number | null
        }
        Update: {
          admin_notes?: string | null
          age_group?: string | null
          branches?: number
          business_name?: string
          business_type?: string
          created_at?: string
          disclaimer_accepted?: boolean
          documents?: Json
          documents_missing?: boolean
          documents_note?: string | null
          email?: string
          fee?: number
          full_name?: string
          gender?: string | null
          id?: string
          id_number?: string | null
          id_type?: string
          kenya_constituency?: string | null
          kenya_county?: string
          kenya_location?: string
          kenya_ward?: string | null
          nationality_country?: string
          package?: string
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          recommended_package?: string
          reference?: string
          region?: string
          status?: string
          town?: string
          turnover_range?: string | null
          updated_at?: string
          user_id?: string
          years_operating?: number | null
        }
        Relationships: []
      }
      event_fee_settings: {
        Row: {
          corporate_fee: number | null
          event_key: string
          group_fee: number | null
          individual_fee: number | null
          is_free: boolean
        }
        Insert: {
          corporate_fee?: number | null
          event_key: string
          group_fee?: number | null
          individual_fee?: number | null
          is_free?: boolean
        }
        Update: {
          corporate_fee?: number | null
          event_key?: string
          group_fee?: number | null
          individual_fee?: number | null
          is_free?: boolean
        }
        Relationships: []
      }
      event_locations: {
        Row: {
          event_key: string
          location: string
          updated_at: string
        }
        Insert: {
          event_key: string
          location: string
          updated_at?: string
        }
        Update: {
          event_key?: string
          location?: string
          updated_at?: string
        }
        Relationships: []
      }
      event_registrations: {
        Row: {
          age_bracket: string | null
          attendance_type: string | null
          attendees: number
          business_type: string | null
          category: string
          constituency: string | null
          county: string | null
          created_at: string
          email: string
          event_key: string
          fee: number
          full_name: string
          gender: string | null
          id: string
          is_bnak_member: boolean | null
          member_number: string | null
          organisation: string | null
          phone: string
          referral_input: string | null
          referrer_member_number: string | null
          referrer_user_id: string | null
          status: string
          terms_accepted: boolean
          updates_consent: boolean
          ward: string | null
        }
        Insert: {
          age_bracket?: string | null
          attendance_type?: string | null
          attendees?: number
          business_type?: string | null
          category: string
          constituency?: string | null
          county?: string | null
          created_at?: string
          email: string
          event_key: string
          fee?: number
          full_name: string
          gender?: string | null
          id?: string
          is_bnak_member?: boolean | null
          member_number?: string | null
          organisation?: string | null
          phone: string
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          status?: string
          terms_accepted?: boolean
          updates_consent?: boolean
          ward?: string | null
        }
        Update: {
          age_bracket?: string | null
          attendance_type?: string | null
          attendees?: number
          business_type?: string | null
          category?: string
          constituency?: string | null
          county?: string | null
          created_at?: string
          email?: string
          event_key?: string
          fee?: number
          full_name?: string
          gender?: string | null
          id?: string
          is_bnak_member?: boolean | null
          member_number?: string | null
          organisation?: string | null
          phone?: string
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          status?: string
          terms_accepted?: boolean
          updates_consent?: boolean
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_registrations_event_key_fkey"
            columns: ["event_key"]
            isOneToOne: false
            referencedRelation: "event_fee_settings"
            referencedColumns: ["event_key"]
          },
        ]
      }
      kazi_customer_referrals: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          id: string
          listing_id: string
          member_id: string
          note: string | null
          opportunity_id: string
          partner_user_id: string
        }
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          id?: string
          listing_id: string
          member_id: string
          note?: string | null
          opportunity_id: string
          partner_user_id: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          listing_id?: string
          member_id?: string
          note?: string | null
          opportunity_id?: string
          partner_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_customer_referrals_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kazi_customer_referrals_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "kazi_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_listing_history: {
        Row: {
          action: string
          changed_by: string | null
          changes: Json
          created_at: string
          id: number
          listing_id: string
          owner_id: string
          status: string
        }
        Insert: {
          action: string
          changed_by?: string | null
          changes?: Json
          created_at?: string
          id?: never
          listing_id: string
          owner_id: string
          status: string
        }
        Update: {
          action?: string
          changed_by?: string | null
          changes?: Json
          created_at?: string
          id?: never
          listing_id?: string
          owner_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_listing_history_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_listing_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          listing_id: string
          member_id: string
          partner_user_id: string
          sender_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          listing_id: string
          member_id: string
          partner_user_id: string
          sender_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          listing_id?: string
          member_id?: string
          partner_user_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_listing_messages_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_listings: {
        Row: {
          admin_notes: string | null
          availability: string | null
          commission_type: string
          commission_value: number
          contact_channels: Json
          county: string | null
          created_at: string
          description: string
          id: string
          image_path: string
          kind: string
          offers_commission: boolean
          partner_application_id: string
          payment_terms: string | null
          price: number
          price_unit: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sales_verification: string | null
          service_details: string | null
          status: string
          stock_quantity: number | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          admin_notes?: string | null
          availability?: string | null
          commission_type: string
          commission_value: number
          contact_channels?: Json
          county?: string | null
          created_at?: string
          description: string
          id: string
          image_path: string
          kind: string
          offers_commission?: boolean
          partner_application_id: string
          payment_terms?: string | null
          price: number
          price_unit?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_verification?: string | null
          service_details?: string | null
          status?: string
          stock_quantity?: number | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          availability?: string | null
          commission_type?: string
          commission_value?: number
          contact_channels?: Json
          county?: string | null
          created_at?: string
          description?: string
          id?: string
          image_path?: string
          kind?: string
          offers_commission?: boolean
          partner_application_id?: string
          payment_terms?: string | null
          price?: number
          price_unit?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sales_verification?: string | null
          service_details?: string | null
          status?: string
          stock_quantity?: number | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_listings_partner_application_id_fkey"
            columns: ["partner_application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_opportunities: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          listing_title: string
          member_id: string
          referral_code: string
        }
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          listing_title: string
          member_id: string
          referral_code: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          listing_title?: string
          member_id?: string
          referral_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_opportunities_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_referral_visits: {
        Row: {
          created_at: string
          id: number
          listing_id: string
          opportunity_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          listing_id: string
          opportunity_id: string
        }
        Update: {
          created_at?: string
          id?: never
          listing_id?: string
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_referral_visits_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kazi_referral_visits_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "kazi_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_sales: {
        Row: {
          commission_amount: number
          created_at: string
          id: string
          listing_id: string
          listing_title: string
          member_id: string
          opportunity_id: string
          partner_id: string
          sale_amount: number
          sale_reference: string
          status: string
          verified_at: string
          verified_by: string
        }
        Insert: {
          commission_amount: number
          created_at?: string
          id?: string
          listing_id: string
          listing_title: string
          member_id: string
          opportunity_id: string
          partner_id: string
          sale_amount: number
          sale_reference: string
          status?: string
          verified_at?: string
          verified_by: string
        }
        Update: {
          commission_amount?: number
          created_at?: string
          id?: string
          listing_id?: string
          listing_title?: string
          member_id?: string
          opportunity_id?: string
          partner_id?: string
          sale_amount?: number
          sale_reference?: string
          status?: string
          verified_at?: string
          verified_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_sales_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "kazi_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kazi_sales_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "kazi_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      kazi_subscriptions: {
        Row: {
          county: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          paid_at: string | null
          partner_application_id: string
          payment_reference: string | null
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        Insert: {
          county?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id: string
          paid_at?: string | null
          partner_application_id: string
          payment_reference?: string | null
          status?: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          county?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          paid_at?: string | null
          partner_application_id?: string
          payment_reference?: string | null
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kazi_subscriptions_partner_application_id_fkey"
            columns: ["partner_application_id"]
            isOneToOne: true
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      kenya_kyc_drafts: {
        Row: {
          application_id: string
          created_at: string
          step: number
          tier: string
          updated_at: string
          user_id: string
          values: Json
        }
        Insert: {
          application_id: string
          created_at?: string
          step?: number
          tier: string
          updated_at?: string
          user_id: string
          values?: Json
        }
        Update: {
          application_id?: string
          created_at?: string
          step?: number
          tier?: string
          updated_at?: string
          user_id?: string
          values?: Json
        }
        Relationships: [
          {
            foreignKeyName: "kenya_kyc_drafts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_applications: {
        Row: {
          amount: number
          application_reference: string | null
          business_name: string
          business_type: string | null
          consent: boolean | null
          consent_at: string | null
          constituency: string | null
          county: string
          created_at: string
          declaration: boolean | null
          email: string | null
          estate: string | null
          existing_monthly_repayments: number | null
          full_name: string
          id: string
          id_number: string
          member_number: string | null
          monthly_expenses: number | null
          monthly_sales: number
          months: number
          phone: string
          purpose: string
          repayment_source: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          supporting_documents: Json
          user_id: string | null
          ward: string | null
          years_operating: number | null
        }
        Insert: {
          amount: number
          application_reference?: string | null
          business_name: string
          business_type?: string | null
          consent?: boolean | null
          consent_at?: string | null
          constituency?: string | null
          county: string
          created_at?: string
          declaration?: boolean | null
          email?: string | null
          estate?: string | null
          existing_monthly_repayments?: number | null
          full_name: string
          id?: string
          id_number: string
          member_number?: string | null
          monthly_expenses?: number | null
          monthly_sales: number
          months: number
          phone: string
          purpose: string
          repayment_source?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          supporting_documents?: Json
          user_id?: string | null
          ward?: string | null
          years_operating?: number | null
        }
        Update: {
          amount?: number
          application_reference?: string | null
          business_name?: string
          business_type?: string | null
          consent?: boolean | null
          consent_at?: string | null
          constituency?: string | null
          county?: string
          created_at?: string
          declaration?: boolean | null
          email?: string | null
          estate?: string | null
          existing_monthly_repayments?: number | null
          full_name?: string
          id?: string
          id_number?: string
          member_number?: string | null
          monthly_expenses?: number | null
          monthly_sales?: number
          months?: number
          phone?: string
          purpose?: string
          repayment_source?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          supporting_documents?: Json
          user_id?: string | null
          ward?: string | null
          years_operating?: number | null
        }
        Relationships: []
      }
      membership_applications: {
        Row: {
          age_group: string | null
          bnak_member_number: string | null
          business_name: string | null
          business_type: string
          certificate_path: string | null
          constituency: string | null
          coordinator_area: string | null
          coordinator_expires_at: string | null
          coordinator_role: string | null
          coordinator_started_at: string | null
          country: string | null
          county: string
          created_at: string
          email: string | null
          estate: string | null
          farming_type: string | null
          full_name: string
          gender: string | null
          id: string
          id_back_path: string | null
          id_front_path: string | null
          id_number: string | null
          id_type: string | null
          interests: string[] | null
          is_coordinator: boolean
          member_number: number | null
          membership_expires_at: string | null
          membership_started_at: string | null
          membership_type: string
          message: string | null
          payment_amount: number | null
          payment_method: string | null
          payment_recorded_at: string | null
          payment_recorded_by: string | null
          payment_reference: string | null
          payment_status: string
          phone: string
          premises: string | null
          referral_input: string | null
          referrer_member_number: string | null
          referrer_user_id: string | null
          registered_business_name: string | null
          registered_by: string | null
          registered_by_member_number: string | null
          registration_number: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          turnover_range: string | null
          user_id: string | null
          ward: string | null
        }
        Insert: {
          age_group?: string | null
          bnak_member_number?: string | null
          business_name?: string | null
          business_type: string
          certificate_path?: string | null
          constituency?: string | null
          coordinator_area?: string | null
          coordinator_expires_at?: string | null
          coordinator_role?: string | null
          coordinator_started_at?: string | null
          country?: string | null
          county: string
          created_at?: string
          email?: string | null
          estate?: string | null
          farming_type?: string | null
          full_name: string
          gender?: string | null
          id?: string
          id_back_path?: string | null
          id_front_path?: string | null
          id_number?: string | null
          id_type?: string | null
          interests?: string[] | null
          is_coordinator?: boolean
          member_number?: number | null
          membership_expires_at?: string | null
          membership_started_at?: string | null
          membership_type?: string
          message?: string | null
          payment_amount?: number | null
          payment_method?: string | null
          payment_recorded_at?: string | null
          payment_recorded_by?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone: string
          premises?: string | null
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          registered_business_name?: string | null
          registered_by?: string | null
          registered_by_member_number?: string | null
          registration_number?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          turnover_range?: string | null
          user_id?: string | null
          ward?: string | null
        }
        Update: {
          age_group?: string | null
          bnak_member_number?: string | null
          business_name?: string | null
          business_type?: string
          certificate_path?: string | null
          constituency?: string | null
          coordinator_area?: string | null
          coordinator_expires_at?: string | null
          coordinator_role?: string | null
          coordinator_started_at?: string | null
          country?: string | null
          county?: string
          created_at?: string
          email?: string | null
          estate?: string | null
          farming_type?: string | null
          full_name?: string
          gender?: string | null
          id?: string
          id_back_path?: string | null
          id_front_path?: string | null
          id_number?: string | null
          id_type?: string | null
          interests?: string[] | null
          is_coordinator?: boolean
          member_number?: number | null
          membership_expires_at?: string | null
          membership_started_at?: string | null
          membership_type?: string
          message?: string | null
          payment_amount?: number | null
          payment_method?: string | null
          payment_recorded_at?: string | null
          payment_recorded_by?: string | null
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          premises?: string | null
          referral_input?: string | null
          referrer_member_number?: string | null
          referrer_user_id?: string | null
          registered_business_name?: string | null
          registered_by?: string | null
          registered_by_member_number?: string | null
          registration_number?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          turnover_range?: string | null
          user_id?: string | null
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_payments: {
        Row: {
          account_reference: string
          amount: number
          callback_token_hash: string
          checkout_request_id: string | null
          completed_at: string | null
          created_at: string
          eac_application_id: string | null
          event_registration_id: string | null
          id: string
          kazi_subscription_id: string | null
          kazi_target_tier: string | null
          membership_action: string
          membership_application_id: string | null
          merchant_request_id: string | null
          monday_registration_id: string | null
          mpesa_receipt_number: string | null
          partner_application_id: string | null
          phone: string
          provider_environment: string
          purpose: string
          result_code: number | null
          result_description: string | null
          status: string
          status_token_hash: string
          target_membership_type: string | null
          transaction_date: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          account_reference: string
          amount: number
          callback_token_hash: string
          checkout_request_id?: string | null
          completed_at?: string | null
          created_at?: string
          eac_application_id?: string | null
          event_registration_id?: string | null
          id?: string
          kazi_subscription_id?: string | null
          kazi_target_tier?: string | null
          membership_action?: string
          membership_application_id?: string | null
          merchant_request_id?: string | null
          monday_registration_id?: string | null
          mpesa_receipt_number?: string | null
          partner_application_id?: string | null
          phone: string
          provider_environment: string
          purpose: string
          result_code?: number | null
          result_description?: string | null
          status?: string
          status_token_hash: string
          target_membership_type?: string | null
          transaction_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          account_reference?: string
          amount?: number
          callback_token_hash?: string
          checkout_request_id?: string | null
          completed_at?: string | null
          created_at?: string
          eac_application_id?: string | null
          event_registration_id?: string | null
          id?: string
          kazi_subscription_id?: string | null
          kazi_target_tier?: string | null
          membership_action?: string
          membership_application_id?: string | null
          merchant_request_id?: string | null
          monday_registration_id?: string | null
          mpesa_receipt_number?: string | null
          partner_application_id?: string | null
          phone?: string
          provider_environment?: string
          purpose?: string
          result_code?: number | null
          result_description?: string | null
          status?: string
          status_token_hash?: string
          target_membership_type?: string | null
          transaction_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_payments_eac_application_id_fkey"
            columns: ["eac_application_id"]
            isOneToOne: false
            referencedRelation: "eac_kyc_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_payments_event_registration_id_fkey"
            columns: ["event_registration_id"]
            isOneToOne: false
            referencedRelation: "event_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_payments_kazi_subscription_id_fkey"
            columns: ["kazi_subscription_id"]
            isOneToOne: false
            referencedRelation: "kazi_subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_payments_membership_application_id_fkey"
            columns: ["membership_application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_payments_monday_registration_id_fkey"
            columns: ["monday_registration_id"]
            isOneToOne: false
            referencedRelation: "biashara_monday_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mpesa_payments_partner_application_id_fkey"
            columns: ["partner_application_id"]
            isOneToOne: false
            referencedRelation: "partner_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      parcel_agent_applications: {
        Row: {
          admin_notes: string | null
          business_name: string | null
          cash_authorization_reference: string | null
          cash_authorization_status: string
          cash_authorized_at: string | null
          cash_authorized_by: string | null
          cash_provider_name: string | null
          cash_service_type: string | null
          constituency: string
          county: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          location: string
          operating_hours: string
          phone: string
          premises_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          service_category: string
          service_type: string
          status: string
          updated_at: string
          ward: string
        }
        Insert: {
          admin_notes?: string | null
          business_name?: string | null
          cash_authorization_reference?: string | null
          cash_authorization_status?: string
          cash_authorized_at?: string | null
          cash_authorized_by?: string | null
          cash_provider_name?: string | null
          cash_service_type?: string | null
          constituency: string
          county: string
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          location: string
          operating_hours: string
          phone: string
          premises_type: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_category?: string
          service_type: string
          status?: string
          updated_at?: string
          ward: string
        }
        Update: {
          admin_notes?: string | null
          business_name?: string | null
          cash_authorization_reference?: string | null
          cash_authorization_status?: string
          cash_authorized_at?: string | null
          cash_authorized_by?: string | null
          cash_provider_name?: string | null
          cash_service_type?: string | null
          constituency?: string
          county?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          location?: string
          operating_hours?: string
          phone?: string
          premises_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          service_category?: string
          service_type?: string
          status?: string
          updated_at?: string
          ward?: string
        }
        Relationships: []
      }
      parcel_agent_notifications: {
        Row: {
          accepted_at: string | null
          application_id: string
          created_at: string
          delivered_at: string | null
          delivery_errors: Json
          error: string | null
          failed_at: string | null
          id: string
          provider_message_id: string | null
          read_at: string | null
          recipient_phone: string
          sent_at: string | null
          status: string
          template_name: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          application_id: string
          created_at?: string
          delivered_at?: string | null
          delivery_errors?: Json
          error?: string | null
          failed_at?: string | null
          id?: string
          provider_message_id?: string | null
          read_at?: string | null
          recipient_phone: string
          sent_at?: string | null
          status?: string
          template_name?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          application_id?: string
          created_at?: string
          delivered_at?: string | null
          delivery_errors?: Json
          error?: string | null
          failed_at?: string | null
          id?: string
          provider_message_id?: string | null
          read_at?: string | null
          recipient_phone?: string
          sent_at?: string | null
          status?: string
          template_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "parcel_agent_notifications_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "parcel_agent_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_applications: {
        Row: {
          commission_amount: number | null
          commission_conditions: string | null
          commission_customers: string | null
          commission_location: string | null
          commission_payment_arrangements: string | null
          commission_products: string | null
          commission_requested: boolean
          commission_review_notes: string | null
          commission_reviewed_at: string | null
          commission_reviewed_by: string | null
          commission_status: string
          commission_type: string | null
          commission_verification: string | null
          company_name: string
          contact_person: string
          contact_position: string
          county: string | null
          created_at: string
          email: string
          fee: number
          id: string
          organisation_type: string | null
          paid_at: string | null
          partnership_areas: string[]
          partnership_expires_at: string | null
          partnership_review_notes: string | null
          partnership_reviewed_at: string | null
          partnership_reviewed_by: string | null
          partnership_status: string
          payment_reference: string | null
          payment_status: string
          phone: string
          reference: string
          registration_number: string
          tier: string
          user_id: string
        }
        Insert: {
          commission_amount?: number | null
          commission_conditions?: string | null
          commission_customers?: string | null
          commission_location?: string | null
          commission_payment_arrangements?: string | null
          commission_products?: string | null
          commission_requested?: boolean
          commission_review_notes?: string | null
          commission_reviewed_at?: string | null
          commission_reviewed_by?: string | null
          commission_status?: string
          commission_type?: string | null
          commission_verification?: string | null
          company_name: string
          contact_person: string
          contact_position: string
          county?: string | null
          created_at?: string
          email: string
          fee: number
          id: string
          organisation_type?: string | null
          paid_at?: string | null
          partnership_areas: string[]
          partnership_expires_at?: string | null
          partnership_review_notes?: string | null
          partnership_reviewed_at?: string | null
          partnership_reviewed_by?: string | null
          partnership_status?: string
          payment_reference?: string | null
          payment_status?: string
          phone: string
          reference: string
          registration_number: string
          tier: string
          user_id: string
        }
        Update: {
          commission_amount?: number | null
          commission_conditions?: string | null
          commission_customers?: string | null
          commission_location?: string | null
          commission_payment_arrangements?: string | null
          commission_products?: string | null
          commission_requested?: boolean
          commission_review_notes?: string | null
          commission_reviewed_at?: string | null
          commission_reviewed_by?: string | null
          commission_status?: string
          commission_type?: string | null
          commission_verification?: string | null
          company_name?: string
          contact_person?: string
          contact_position?: string
          county?: string | null
          created_at?: string
          email?: string
          fee?: number
          id?: string
          organisation_type?: string | null
          paid_at?: string | null
          partnership_areas?: string[]
          partnership_expires_at?: string | null
          partnership_review_notes?: string | null
          partnership_reviewed_at?: string | null
          partnership_reviewed_by?: string | null
          partnership_status?: string
          payment_reference?: string | null
          payment_status?: string
          phone?: string
          reference?: string
          registration_number?: string
          tier?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bnak_member_number: string | null
          created_at: string
          full_name: string
          id: string
          phone: string
        }
        Insert: {
          bnak_member_number?: string | null
          created_at?: string
          full_name?: string
          id: string
          phone?: string
        }
        Update: {
          bnak_member_number?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string
        }
        Relationships: []
      }
      referral_commissions: {
        Row: {
          admin_notes: string | null
          approved_at: string | null
          base_amount: number
          commission_amount: number
          created_at: string
          description: string
          id: string
          kazi_sale_id: string | null
          member_id: string
          paid_at: string | null
          payment_id: string | null
          payout_reference: string | null
          programme: string
          rate_percent: number | null
          reviewed_by: string | null
          source_id: string
          status: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          admin_notes?: string | null
          approved_at?: string | null
          base_amount: number
          commission_amount: number
          created_at?: string
          description: string
          id?: string
          kazi_sale_id?: string | null
          member_id: string
          paid_at?: string | null
          payment_id?: string | null
          payout_reference?: string | null
          programme: string
          rate_percent?: number | null
          reviewed_by?: string | null
          source_id: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          approved_at?: string | null
          base_amount?: number
          commission_amount?: number
          created_at?: string
          description?: string
          id?: string
          kazi_sale_id?: string | null
          member_id?: string
          paid_at?: string | null
          payment_id?: string | null
          payout_reference?: string | null
          programme?: string
          rate_percent?: number | null
          reviewed_by?: string | null
          source_id?: string
          status?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_webhook_events: {
        Row: {
          attempt_count: number
          delivery_id: string
          event: string
          id: string
          next_attempt_at: string
          payload: Json
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        Insert: {
          attempt_count?: number
          delivery_id: string
          event: string
          id?: string
          next_attempt_at?: string
          payload: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          attempt_count?: number
          delivery_id?: string
          event?: string
          id?: string
          next_attempt_at?: string
          payload?: Json
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      advance_referral_commission: {
        Args: {
          p_id: string
          p_notes?: string
          p_reference?: string
          p_status: string
        }
        Returns: undefined
      }
      assisted_applicant_email_available: {
        Args: { p_email: string }
        Returns: boolean
      }
      find_signup_duplicate: {
        Args: { p_id_number?: string; p_email?: string }
        Returns: string | null
      }
      finalize_mpesa_payment: {
        Args: {
          p_checkout_request_id: string
          p_payment_id: string
          p_receipt?: string
          p_result_code: number
          p_result_description: string
          p_transaction_date?: string
        }
        Returns: boolean
      }
      get_buy_bnak_member_profile: {
        Args: { _member_number: string }
        Returns: {
          business_name: string
          constituency: string
          county: string
          estate: string
          member_number: string
          membership_status: string
          ward: string
        }[]
      }
      get_buy_bnak_profile: {
        Args: { _member_number: string }
        Returns: {
          business_name: string
          member_number: string
        }[]
      }
      get_kazi_partner_contact: {
        Args: { p_listing_id: string }
        Returns: {
          company_name: string
          contact_channels: Json
          contact_person: string
          contact_position: string
          email: string
          phone: string
        }[]
      }
      get_member_kazi_commissions: {
        Args: never
        Returns: {
          commission_type: string
          commission_value: number
          listing_id: string
          payment_terms: string
          sales_verification: string
        }[]
      }
      get_public_kazi_listings: {
        Args: never
        Returns: {
          availability: string
          county: string
          created_at: string
          description: string
          id: string
          image_path: string
          kind: string
          partner_name: string
          partner_tier: string
          price: number
          price_unit: string
          service_details: string
          stock_quantity: number
          title: string
        }[]
      }
      get_public_partners: {
        Args: never
        Returns: {
          area_of_partnership: string
          county: string
          id: string
          organisation_type: string
          partner_name: string
          partnership_level: string
        }[]
      }
      has_paid_monday_session: {
        Args: { _session_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_bnak_member: { Args: { _user_id: string }; Returns: boolean }
      is_valid_bnak_referrer: { Args: { p_input: string }; Returns: boolean }
      join_kazi_opportunity: { Args: { p_listing_id: string }; Returns: string }
      kazi_user_has_active_subscription: {
        Args: { _user_id: string }
        Returns: boolean
      }
      member_number_for: { Args: { _id: string }; Returns: number }
      membership_rank: { Args: { _type: string }; Returns: number }
      membership_status_for: {
        Args: { _application_id: string }
        Returns: string
      }
      record_kazi_referral: { Args: { p_code: string }; Returns: string }
      refer_kazi_customer: {
        Args: {
          p_listing_id: string
          p_name: string
          p_note?: string
          p_phone: string
        }
        Returns: string
      }
      resolve_bnak_referrer: {
        Args: { p_input: string }
        Returns: {
          member_number: string
          user_id: string
        }[]
      }
      review_partner_commission: {
        Args: { p_id: string; p_notes?: string; p_status: string }
        Returns: string
      }
      review_partner_directory: {
        Args: {
          p_expires_at: string
          p_id: string
          p_notes: string
          p_status: string
        }
        Returns: string
      }
      send_kazi_message: {
        Args: { p_body: string; p_listing_id: string; p_member_id: string }
        Returns: string
      }
      update_my_business_details: {
        Args: {
          _business_name: string
          _business_type: string
          _constituency: string
          _county: string
          _email: string
          _estate: string
          _phone: string
          _ward: string
        }
        Returns: undefined
      }
      verify_kazi_sale: {
        Args: {
          p_listing_id: string
          p_referral_code: string
          p_sale_amount: number
          p_sale_reference: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin"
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
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
