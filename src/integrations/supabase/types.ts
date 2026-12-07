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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_activity_logs: {
        Row: {
          action: string
          admin_email: string
          admin_user_id: string
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          ip_address: unknown
          target_id: string | null
          target_table: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_email: string
          admin_user_id: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          ip_address?: unknown
          target_id?: string | null
          target_table?: string | null
        }
        Update: {
          action?: string
          admin_email?: string
          admin_user_id?: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          ip_address?: unknown
          target_id?: string | null
          target_table?: string | null
        }
        Relationships: []
      }
      admin_notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          message: string | null
          metadata: Json | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          metadata?: Json | null
          title: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          message?: string | null
          metadata?: Json | null
          title?: string
          type?: string
        }
        Relationships: []
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          commission_amount: number
          commission_rate: number
          created_at: string
          id: string
          order_id: string
          order_total: number
          payout_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          commission_amount: number
          commission_rate: number
          created_at?: string
          id?: string
          order_id: string
          order_total: number
          payout_id?: string | null
          status?: string
        }
        Update: {
          affiliate_id?: string
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          id?: string
          order_id?: string
          order_total?: number
          payout_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_payout_id_fkey"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "affiliate_payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_payouts: {
        Row: {
          admin_note: string | null
          affiliate_id: string
          amount: number
          id: string
          mpesa_phone: string
          mpesa_receipt: string | null
          processed_at: string | null
          processed_by: string | null
          requested_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          affiliate_id: string
          amount: number
          id?: string
          mpesa_phone: string
          mpesa_receipt?: string | null
          processed_at?: string | null
          processed_by?: string | null
          requested_at?: string
          status?: string
        }
        Update: {
          admin_note?: string | null
          affiliate_id?: string
          amount?: number
          id?: string
          mpesa_phone?: string
          mpesa_receipt?: string | null
          processed_at?: string | null
          processed_by?: string | null
          requested_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_payouts_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliates: {
        Row: {
          admin_note: string | null
          application_note: string | null
          applied_at: string
          business_name: string | null
          code: string | null
          commission_rate: number
          created_at: string
          id: string
          mpesa_phone: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          application_note?: string | null
          applied_at?: string
          business_name?: string | null
          code?: string | null
          commission_rate?: number
          created_at?: string
          id?: string
          mpesa_phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          application_note?: string | null
          applied_at?: string
          business_name?: string | null
          code?: string | null
          commission_rate?: number
          created_at?: string
          id?: string
          mpesa_phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      career_applications: {
        Row: {
          cover_letter: string | null
          created_at: string
          cv_url: string | null
          email: string
          full_name: string
          id: string
          job_position_id: string | null
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          email: string
          full_name: string
          id?: string
          job_position_id?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          email?: string
          full_name?: string
          id?: string
          job_position_id?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_applications_job_position_id_fkey"
            columns: ["job_position_id"]
            isOneToOne: false
            referencedRelation: "job_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      cart_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          updated_at: string
          user_id: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          updated_at?: string
          user_id: string
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          updated_at?: string
          user_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string | null
          email: string
          id: string
          message: string
          name: string
          phone: string | null
          read: boolean | null
          replied: boolean | null
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          message: string
          name: string
          phone?: string | null
          read?: boolean | null
          replied?: boolean | null
          topic?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string | null
          read?: boolean | null
          replied?: boolean | null
          topic?: string | null
        }
        Relationships: []
      }
      coupons: {
        Row: {
          code: string
          created_at: string
          current_uses: number
          discount_type: string
          discount_value: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          min_order_amount: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_uses?: number
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_amount?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          current_uses?: number
          discount_type?: string
          discount_value?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_amount?: number | null
        }
        Relationships: []
      }
      custom_orders: {
        Row: {
          admin_notes: string | null
          city: string
          created_at: string | null
          delivery_address: string
          deposit_amount: number | null
          deposit_paid: boolean | null
          deposit_receipt: string | null
          email: string | null
          full_name: string
          id: string
          mpesa_checkout_request_id: string | null
          mpesa_receipt_number: string | null
          notes: string | null
          payment_status: string | null
          phone: string
          phone_number: string | null
          product_id: string | null
          product_name: string
          quantity: number
          status: string | null
          unit: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          city: string
          created_at?: string | null
          delivery_address: string
          deposit_amount?: number | null
          deposit_paid?: boolean | null
          deposit_receipt?: string | null
          email?: string | null
          full_name: string
          id?: string
          mpesa_checkout_request_id?: string | null
          mpesa_receipt_number?: string | null
          notes?: string | null
          payment_status?: string | null
          phone: string
          phone_number?: string | null
          product_id?: string | null
          product_name: string
          quantity?: number
          status?: string | null
          unit?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          city?: string
          created_at?: string | null
          delivery_address?: string
          deposit_amount?: number | null
          deposit_paid?: boolean | null
          deposit_receipt?: string | null
          email?: string | null
          full_name?: string
          id?: string
          mpesa_checkout_request_id?: string | null
          mpesa_receipt_number?: string | null
          notes?: string | null
          payment_status?: string | null
          phone?: string
          phone_number?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          status?: string | null
          unit?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      distributor_applications: {
        Row: {
          admin_notes: string | null
          applicant_type: string
          business_name: string | null
          business_reg_cert_url: string | null
          business_reg_number: string | null
          confirmation_sent_at: string | null
          county: string
          created_at: string | null
          email: string
          expected_monthly_volume: string | null
          full_name: string
          has_storage_facility: boolean | null
          id: string
          kra_pin: string | null
          motivation: string
          phone: string
          portal_account_created: boolean | null
          products_interest: string[] | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string | null
          storage_capacity: string | null
          temp_password_sent: boolean | null
          town: string | null
          updated_at: string | null
          user_id: string | null
          years_in_business: number | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          applicant_type: string
          business_name?: string | null
          business_reg_cert_url?: string | null
          business_reg_number?: string | null
          confirmation_sent_at?: string | null
          county: string
          created_at?: string | null
          email: string
          expected_monthly_volume?: string | null
          full_name: string
          has_storage_facility?: boolean | null
          id?: string
          kra_pin?: string | null
          motivation: string
          phone: string
          portal_account_created?: boolean | null
          products_interest?: string[] | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          storage_capacity?: string | null
          temp_password_sent?: boolean | null
          town?: string | null
          updated_at?: string | null
          user_id?: string | null
          years_in_business?: number | null
        }
        Update: {
          admin_notes?: string | null
          applicant_type?: string
          business_name?: string | null
          business_reg_cert_url?: string | null
          business_reg_number?: string | null
          confirmation_sent_at?: string | null
          county?: string
          created_at?: string | null
          email?: string
          expected_monthly_volume?: string | null
          full_name?: string
          has_storage_facility?: boolean | null
          id?: string
          kra_pin?: string | null
          motivation?: string
          phone?: string
          portal_account_created?: boolean | null
          products_interest?: string[] | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string | null
          storage_capacity?: string | null
          temp_password_sent?: boolean | null
          town?: string | null
          updated_at?: string | null
          user_id?: string | null
          years_in_business?: number | null
        }
        Relationships: []
      }
      distributor_stock: {
        Row: {
          created_at: string
          id: string
          quantity: number
          reorder_level: number
          updated_at: string
          user_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quantity?: number
          reorder_level?: number
          updated_at?: string
          user_id: string
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          quantity?: number
          reorder_level?: number
          updated_at?: string
          user_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "distributor_stock_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      esg_reports: {
        Row: {
          created_at: string | null
          description: string | null
          file_url: string
          id: string
          published: boolean | null
          title: string
          updated_at: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          file_url: string
          id?: string
          published?: boolean | null
          title: string
          updated_at?: string | null
          year: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          file_url?: string
          id?: string
          published?: boolean | null
          title?: string
          updated_at?: string | null
          year?: number
        }
        Relationships: []
      }
      impact_awards: {
        Row: {
          awarded_date: string
          created_at: string | null
          id: string
          image_url: string | null
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          awarded_date: string
          created_at?: string | null
          id?: string
          image_url?: string | null
          name: string
          updated_at?: string | null
        }
        Update: {
          awarded_date?: string
          created_at?: string | null
          id?: string
          image_url?: string | null
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      impact_metrics: {
        Row: {
          created_at: string | null
          icon: string
          id: string
          label: string
          sort_order: number | null
          updated_at: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          icon?: string
          id?: string
          label: string
          sort_order?: number | null
          updated_at?: string | null
          value: string
        }
        Update: {
          created_at?: string | null
          icon?: string
          id?: string
          label?: string
          sort_order?: number | null
          updated_at?: string | null
          value?: string
        }
        Relationships: []
      }
      job_positions: {
        Row: {
          created_at: string
          department: string | null
          description: string | null
          id: string
          is_active: boolean
          location: string | null
          requirements: string | null
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          requirements?: string | null
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          requirements?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      learn_articles: {
        Row: {
          author: string | null
          category_id: string | null
          content: string
          created_at: string | null
          excerpt: string | null
          featured_image: string | null
          id: string
          meta_description: string | null
          meta_title: string | null
          published: boolean | null
          slug: string
          tags: string[] | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category_id?: string | null
          content: string
          created_at?: string | null
          excerpt?: string | null
          featured_image?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean | null
          slug: string
          tags?: string[] | null
          title: string
          updated_at?: string | null
        }
        Update: {
          author?: string | null
          category_id?: string | null
          content?: string
          created_at?: string | null
          excerpt?: string | null
          featured_image?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published?: boolean | null
          slug?: string
          tags?: string[] | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learn_articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "learn_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      learn_categories: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          slug: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          slug: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      loyalty_points: {
        Row: {
          created_at: string
          description: string | null
          expires_at: string | null
          id: string
          order_id: string | null
          points: number
          referred_user_id: string | null
          review_id: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          order_id?: string | null
          points: number
          referred_user_id?: string | null
          review_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          order_id?: string | null
          points?: number
          referred_user_id?: string | null
          review_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_points_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_points_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "product_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_assets: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          published: boolean
          size_bytes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          published?: boolean
          size_bytes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          published?: boolean
          size_bytes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          pack_size_liters: number | null
          product_id: string | null
          product_name: string
          quantity: number
          total_price: number
          unit_price: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          pack_size_liters?: number | null
          product_id?: string | null
          product_name: string
          quantity?: number
          total_price: number
          unit_price: number
          variant_id?: string | null
        }
        Update: {
          id?: string
          order_id?: string
          pack_size_liters?: number | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          total_price?: number
          unit_price?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_notifications: {
        Row: {
          created_at: string | null
          id: string
          message: string
          order_id: string | null
          order_type: string | null
          read: boolean | null
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          order_id?: string | null
          order_type?: string | null
          read?: boolean | null
          type: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          order_id?: string | null
          order_type?: string | null
          read?: boolean | null
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          affiliate_id: string | null
          coupon_id: string | null
          created_at: string
          delivered_at: string | null
          delivery_fee: number
          delivery_partner: string | null
          discount_amount: number | null
          email: string | null
          id: string
          mpesa_checkout_request_id: string | null
          mpesa_receipt_number: string | null
          notes: string | null
          order_type: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string | null
          phone_number: string | null
          points_discount: number | null
          points_redeemed: number | null
          shipping_address: Json | null
          status: Database["public"]["Enums"]["order_status"]
          total_amount: number
          tracking_number: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          affiliate_id?: string | null
          coupon_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_partner?: string | null
          discount_amount?: number | null
          email?: string | null
          id?: string
          mpesa_checkout_request_id?: string | null
          mpesa_receipt_number?: string | null
          notes?: string | null
          order_type?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          phone_number?: string | null
          points_discount?: number | null
          points_redeemed?: number | null
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total_amount?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          affiliate_id?: string | null
          coupon_id?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_fee?: number
          delivery_partner?: string | null
          discount_amount?: number | null
          email?: string | null
          id?: string
          mpesa_checkout_request_id?: string | null
          mpesa_receipt_number?: string | null
          notes?: string | null
          order_type?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          phone_number?: string | null
          points_discount?: number | null
          points_redeemed?: number | null
          shipping_address?: Json | null
          status?: Database["public"]["Enums"]["order_status"]
          total_amount?: number
          tracking_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_profiles: {
        Row: {
          address: string | null
          application_id: string | null
          county: string | null
          cover_url: string | null
          created_at: string | null
          description: string | null
          display_name: string
          email: string | null
          facebook_url: string | null
          featured: boolean | null
          id: string
          instagram_url: string | null
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          partner_type: string | null
          phone: string | null
          products: string[] | null
          published: boolean | null
          tagline: string | null
          town: string | null
          twitter_url: string | null
          updated_at: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          application_id?: string | null
          county?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          display_name: string
          email?: string | null
          facebook_url?: string | null
          featured?: boolean | null
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          partner_type?: string | null
          phone?: string | null
          products?: string[] | null
          published?: boolean | null
          tagline?: string | null
          town?: string | null
          twitter_url?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          application_id?: string | null
          county?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          display_name?: string
          email?: string | null
          facebook_url?: string | null
          featured?: boolean | null
          id?: string
          instagram_url?: string | null
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          partner_type?: string | null
          phone?: string | null
          products?: string[] | null
          published?: boolean | null
          tagline?: string | null
          town?: string | null
          twitter_url?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_profiles_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "distributor_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      product_questions: {
        Row: {
          answer: string | null
          answered_at: string | null
          answered_by: string | null
          author_name: string
          created_at: string
          id: string
          product_id: string
          question: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          author_name: string
          created_at?: string
          id?: string
          product_id: string
          question: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          answered_by?: string | null
          author_name?: string
          created_at?: string
          id?: string
          product_id?: string
          question?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_questions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          image_url: string | null
          is_verified_purchase: boolean | null
          order_item_id: string | null
          product_id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_verified_purchase?: boolean | null
          order_item_id?: string | null
          product_id: string
          rating: number
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          is_verified_purchase?: boolean | null
          order_item_id?: string | null
          product_id?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          is_active: boolean
          price: number
          product_id: string
          size_liters: number
          sku: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          price: number
          product_id: string
          size_liters: number
          sku?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          price?: number
          product_id?: string
          size_liters?: number
          sku?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          average_rating: number | null
          category_id: string | null
          compare_at_price: number | null
          created_at: string
          environmental_rating: number | null
          id: string
          images: string[] | null
          is_featured: boolean | null
          is_published: boolean
          long_description: string | null
          low_stock_threshold: number
          name: string
          price: number
          review_count: number | null
          safety_sheet_url: string | null
          short_description: string | null
          sku: string | null
          slug: string
          specifications: Json | null
          stock_quantity: number
          unit: string
          updated_at: string
          usage_instructions: string | null
        }
        ComputedFields: never
        Insert: {
          average_rating?: number | null
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          environmental_rating?: number | null
          id?: string
          images?: string[] | null
          is_featured?: boolean | null
          is_published?: boolean
          long_description?: string | null
          low_stock_threshold?: number
          name: string
          price?: number
          review_count?: number | null
          safety_sheet_url?: string | null
          short_description?: string | null
          sku?: string | null
          slug: string
          specifications?: Json | null
          stock_quantity?: number
          unit?: string
          updated_at?: string
          usage_instructions?: string | null
        }
        Update: {
          average_rating?: number | null
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          environmental_rating?: number | null
          id?: string
          images?: string[] | null
          is_featured?: boolean | null
          is_published?: boolean
          long_description?: string | null
          low_stock_threshold?: number
          name?: string
          price?: number
          review_count?: number | null
          safety_sheet_url?: string | null
          short_description?: string | null
          sku?: string | null
          slug?: string
          specifications?: Json | null
          stock_quantity?: number
          unit?: string
          updated_at?: string
          usage_instructions?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          business_location: string | null
          business_name: string | null
          coverage_area: string | null
          created_at: string
          crop_types: string[] | null
          farm_location: string | null
          farm_size_hectares: number | null
          full_name: string | null
          id: string
          must_change_password: boolean
          phone: string | null
          referred_by_user_id: string | null
          status: string
          updated_at: string
          user_id: string
          years_in_business: number | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          business_location?: string | null
          business_name?: string | null
          coverage_area?: string | null
          created_at?: string
          crop_types?: string[] | null
          farm_location?: string | null
          farm_size_hectares?: number | null
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          phone?: string | null
          referred_by_user_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
          years_in_business?: number | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          business_location?: string | null
          business_name?: string | null
          coverage_area?: string | null
          created_at?: string
          crop_types?: string[] | null
          farm_location?: string | null
          farm_size_hectares?: number | null
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          phone?: string | null
          referred_by_user_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          years_in_business?: number | null
        }
        Relationships: []
      }
      saved_addresses: {
        Row: {
          address: string
          city: string
          created_at: string
          full_name: string
          id: string
          is_default: boolean
          label: string
          phone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city: string
          created_at?: string
          full_name: string
          id?: string
          is_default?: boolean
          label?: string
          phone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          full_name?: string
          id?: string
          is_default?: boolean
          label?: string
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          author_location: string | null
          author_name: string
          author_role: string | null
          content: string
          created_at: string
          featured: boolean
          id: string
          product_id: string | null
          rating: number
          rejection_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author_location?: string | null
          author_name: string
          author_role?: string | null
          content: string
          created_at?: string
          featured?: boolean
          id?: string
          product_id?: string | null
          rating: number
          rejection_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          author_location?: string | null
          author_name?: string
          author_role?: string | null
          content?: string
          created_at?: string
          featured?: boolean
          id?: string
          product_id?: string | null
          rating?: number
          rejection_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "testimonials_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          created_at: string
          granted: boolean
          granted_by: string | null
          id: string
          permission_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted?: boolean
          granted_by?: string | null
          id?: string
          permission_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted?: boolean
          granted_by?: string | null
          id?: string
          permission_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      variant_price_tiers: {
        Row: {
          created_at: string
          id: string
          min_quantity: number
          unit_price: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          min_quantity: number
          unit_price: number
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          min_quantity?: number
          unit_price?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "variant_price_tiers_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlists: {
        Row: {
          created_at: string
          id: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlists_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_guest_order_status: {
        Args: { _order_id: string }
        Returns: {
          mpesa_receipt_number: string
          payment_status: string
          status: string
          total_amount: number
        }[]
      }
      has_permission: {
        Args: { _permission: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_super: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_or_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_privileged_request: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_user_active: { Args: { _user_id: string }; Returns: boolean }
      lookup_application_status: {
        Args: { _email: string }
        Returns: {
          created_at: string
          id: string
          status: string
          updated_at: string
        }[]
      }
      partner_products_in_stock: {
        Args: Record<PropertyKey, never>
        Returns: {
          partner_profile_id: string
          product_id: string
        }[]
      }
      resolve_affiliate_code: { Args: { _code: string }; Returns: string }
      resolve_referral_code: { Args: { _code: string }; Returns: string }
      tier_unit_price: {
        Args: { _base: number; _quantity: number; _variant_id: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "super_admin" | "admin" | "farmer" | "distributor"
      order_status:
        | "received"
        | "processing"
        | "confirmed"
        | "dispatched"
        | "out_for_delivery"
        | "delivered"
        | "cancelled"
        | "refunded"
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
      app_role: ["super_admin", "admin", "farmer", "distributor"],
      order_status: [
        "received",
        "processing",
        "confirmed",
        "dispatched",
        "out_for_delivery",
        "delivered",
        "cancelled",
        "refunded",
      ],
    },
  },
} as const
