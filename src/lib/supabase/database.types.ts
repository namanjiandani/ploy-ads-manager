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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ad_artifacts: {
        Row: {
          archived_at: string | null
          brand_id: string
          created_at: string
          goal: string | null
          goal_preset: string | null
          id: string
          ideas_count: number
          name: string
          offer: Json | null
          owner_id: string
          preferred_angles: Database["public"]["Enums"]["ad_angle"][]
          rules: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          brand_id: string
          created_at?: string
          goal?: string | null
          goal_preset?: string | null
          id?: string
          ideas_count?: number
          name: string
          offer?: Json | null
          owner_id?: string
          preferred_angles?: Database["public"]["Enums"]["ad_angle"][]
          rules?: string[]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          brand_id?: string
          created_at?: string
          goal?: string | null
          goal_preset?: string | null
          id?: string
          ideas_count?: number
          name?: string
          offer?: Json | null
          owner_id?: string
          preferred_angles?: Database["public"]["Enums"]["ad_angle"][]
          rules?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_artifacts_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_runs: {
        Row: {
          artifact_id: string | null
          brand_id: string
          created_at: string
          direction: string | null
          exclude_angles: Database["public"]["Enums"]["ad_angle"][]
          goal: string | null
          goal_preset: string | null
          id: string
          ideas_count: number
          offer: Json | null
          owner_id: string
          parent_run_id: string | null
          placement: string
          preferred_angles: Database["public"]["Enums"]["ad_angle"][]
          product_id: string
          reference_image_url: string | null
          rules: string[]
          status: Database["public"]["Enums"]["run_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artifact_id?: string | null
          brand_id: string
          created_at?: string
          direction?: string | null
          exclude_angles?: Database["public"]["Enums"]["ad_angle"][]
          goal?: string | null
          goal_preset?: string | null
          id?: string
          ideas_count?: number
          offer?: Json | null
          owner_id?: string
          parent_run_id?: string | null
          placement?: string
          preferred_angles?: Database["public"]["Enums"]["ad_angle"][]
          product_id: string
          reference_image_url?: string | null
          rules?: string[]
          status?: Database["public"]["Enums"]["run_status"]
          updated_at?: string
        }
        Update: {
          artifact_id?: string | null
          brand_id?: string
          created_at?: string
          direction?: string | null
          exclude_angles?: Database["public"]["Enums"]["ad_angle"][]
          goal?: string | null
          goal_preset?: string | null
          id?: string
          ideas_count?: number
          offer?: Json | null
          owner_id?: string
          parent_run_id?: string | null
          placement?: string
          preferred_angles?: Database["public"]["Enums"]["ad_angle"][]
          product_id?: string
          reference_image_url?: string | null
          rules?: string[]
          status?: Database["public"]["Enums"]["run_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_runs_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "ad_artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_runs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_runs_parent_run_id_fkey"
            columns: ["parent_run_id"]
            isOneToOne: false
            referencedRelation: "ad_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_runs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_versions: {
        Row: {
          ad_id: string
          brief_snapshot: NonNullable<Json>
          cost_usd: number | null
          created_at: string
          feedback_id: string | null
          height: number | null
          id: string
          image_path: string
          image_url: string
          instruction: string | null
          kind: Database["public"]["Enums"]["version_kind"]
          latency_ms: number | null
          model: string
          ocr: Json | null
          owner_id: string
          parent_version_id: string | null
          prompt: string
          version_no: number
          width: number | null
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          brief_snapshot: NonNullable<Json>
          cost_usd?: number | null
          created_at?: string
          feedback_id?: string | null
          height?: number | null
          id?: string
          image_path: string
          image_url: string
          instruction?: string | null
          kind: Database["public"]["Enums"]["version_kind"]
          latency_ms?: number | null
          model: string
          ocr?: Json | null
          owner_id?: string
          parent_version_id?: string | null
          prompt: string
          version_no: number
          width?: number | null
        }
        Update: {
          ad_id?: string
          brief_snapshot?: NonNullable<Json>
          cost_usd?: number | null
          created_at?: string
          feedback_id?: string | null
          height?: number | null
          id?: string
          image_path?: string
          image_url?: string
          instruction?: string | null
          kind?: Database["public"]["Enums"]["version_kind"]
          latency_ms?: number | null
          model?: string
          ocr?: Json | null
          owner_id?: string
          parent_version_id?: string | null
          prompt?: string
          version_no?: number
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_versions_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_versions_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "feedback"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_versions_parent_version_id_fkey"
            columns: ["parent_version_id"]
            isOneToOne: false
            referencedRelation: "ad_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      ads: {
        Row: {
          approved_at: string | null
          approved_version_id: string | null
          brand_id: string
          brief_id: string
          campaign_id: string | null
          created_at: string
          cta: string | null
          current_version_id: string | null
          error: string | null
          final_path: string | null
          final_url: string | null
          headline: string | null
          id: string
          layered: boolean
          owner_id: string
          product_id: string
          rejected_at: string | null
          run_id: string | null
          show_price: boolean
          status: Database["public"]["Enums"]["ad_status"]
          status_changed_at: string
          text_before: Json | null
          text_by_user: boolean
          text_font: string | null
          text_tone: string
          text_updating_at: string | null
          updated_at: string
          warning: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_version_id?: string | null
          brand_id: string
          brief_id: string
          campaign_id?: string | null
          created_at?: string
          cta?: string | null
          current_version_id?: string | null
          error?: string | null
          final_path?: string | null
          final_url?: string | null
          headline?: string | null
          id?: string
          layered?: boolean
          owner_id?: string
          product_id: string
          rejected_at?: string | null
          run_id?: string | null
          show_price?: boolean
          status?: Database["public"]["Enums"]["ad_status"]
          status_changed_at?: string
          text_before?: Json | null
          text_by_user?: boolean
          text_font?: string | null
          text_tone?: string
          text_updating_at?: string | null
          updated_at?: string
          warning?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_version_id?: string | null
          brand_id?: string
          brief_id?: string
          campaign_id?: string | null
          created_at?: string
          cta?: string | null
          current_version_id?: string | null
          error?: string | null
          final_path?: string | null
          final_url?: string | null
          headline?: string | null
          id?: string
          layered?: boolean
          owner_id?: string
          product_id?: string
          rejected_at?: string | null
          run_id?: string | null
          show_price?: boolean
          status?: Database["public"]["Enums"]["ad_status"]
          status_changed_at?: string
          text_before?: Json | null
          text_by_user?: boolean
          text_font?: string | null
          text_tone?: string
          text_updating_at?: string | null
          updated_at?: string
          warning?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ads_approved_version_id_fkey"
            columns: ["approved_version_id"]
            isOneToOne: false
            referencedRelation: "ad_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_brief_id_fkey"
            columns: ["brief_id"]
            isOneToOne: false
            referencedRelation: "briefs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_current_version_id_fkey"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "ad_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ads_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ad_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_calls: {
        Row: {
          ad_id: string | null
          brand_id: string | null
          cache_write_tokens: number | null
          cached_input_tokens: number | null
          campaign_id: string | null
          chat_id: string | null
          cost_usd: number | null
          created_at: string
          error: string | null
          generation_id: string | null
          id: string
          input_tokens: number | null
          job_id: string | null
          model: string
          model_requested: string
          ms: number
          ok: boolean
          output_tokens: number | null
          owner_id: string
          prompt_version: string
          provider: string | null
          run_id: string | null
          skill: string
          step: number | null
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          brand_id?: string | null
          cache_write_tokens?: number | null
          cached_input_tokens?: number | null
          campaign_id?: string | null
          chat_id?: string | null
          cost_usd?: number | null
          created_at?: string
          error?: string | null
          generation_id?: string | null
          id?: string
          input_tokens?: number | null
          job_id?: string | null
          model: string
          model_requested: string
          ms: number
          ok: boolean
          output_tokens?: number | null
          owner_id: string
          prompt_version: string
          provider?: string | null
          run_id?: string | null
          skill: string
          step?: number | null
        }
        Update: {
          ad_id?: string | null
          brand_id?: string | null
          cache_write_tokens?: number | null
          cached_input_tokens?: number | null
          campaign_id?: string | null
          chat_id?: string | null
          cost_usd?: number | null
          created_at?: string
          error?: string | null
          generation_id?: string | null
          id?: string
          input_tokens?: number | null
          job_id?: string | null
          model?: string
          model_requested?: string
          ms?: number
          ok?: boolean
          output_tokens?: number | null
          owner_id?: string
          prompt_version?: string
          provider?: string | null
          run_id?: string | null
          skill?: string
          step?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_calls_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_calls_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_calls_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_calls_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_calls_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_calls_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ad_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kits: {
        Row: {
          ad_font: Json | null
          audience: Json | null
          brand_id: string
          colors: Json | null
          confirmed_at: string | null
          created_at: string
          default_cta: string | null
          fonts: Json | null
          imagery_style: string | null
          kit_status: Database["public"]["Enums"]["kit_status"]
          kit_updated_at: string | null
          logo: Json | null
          name: string | null
          one_liner: string | null
          owner_id: string
          picture_style_changed_at: string | null
          proof_points: NonNullable<Json>
          provenance: NonNullable<Json>
          research_model: string | null
          set_aside: NonNullable<Json>
          sources: NonNullable<Json>
          updated_at: string
          voice: Json | null
        }
        ComputedFields: never
        Insert: {
          ad_font?: Json | null
          audience?: Json | null
          brand_id: string
          colors?: Json | null
          confirmed_at?: string | null
          created_at?: string
          default_cta?: string | null
          fonts?: Json | null
          imagery_style?: string | null
          kit_status?: Database["public"]["Enums"]["kit_status"]
          kit_updated_at?: string | null
          logo?: Json | null
          name?: string | null
          one_liner?: string | null
          owner_id?: string
          picture_style_changed_at?: string | null
          proof_points?: NonNullable<Json>
          provenance?: NonNullable<Json>
          research_model?: string | null
          set_aside?: NonNullable<Json>
          sources?: NonNullable<Json>
          updated_at?: string
          voice?: Json | null
        }
        Update: {
          ad_font?: Json | null
          audience?: Json | null
          brand_id?: string
          colors?: Json | null
          confirmed_at?: string | null
          created_at?: string
          default_cta?: string | null
          fonts?: Json | null
          imagery_style?: string | null
          kit_status?: Database["public"]["Enums"]["kit_status"]
          kit_updated_at?: string | null
          logo?: Json | null
          name?: string | null
          one_liner?: string | null
          owner_id?: string
          picture_style_changed_at?: string | null
          proof_points?: NonNullable<Json>
          provenance?: NonNullable<Json>
          research_model?: string | null
          set_aside?: NonNullable<Json>
          sources?: NonNullable<Json>
          updated_at?: string
          voice?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: true
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      brands: {
        Row: {
          catalog_synced_at: string | null
          created_at: string
          currency: string | null
          domain: string
          id: string
          owner_id: string
          platform: string
          research_claimed_at: string | null
          research_error: string | null
          research_status: Database["public"]["Enums"]["brand_status"]
          research_step: Database["public"]["Enums"]["research_step"]
          research_warnings: string[]
          screenshot_url: string | null
          starter_claimed_at: string | null
          store_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_synced_at?: string | null
          created_at?: string
          currency?: string | null
          domain: string
          id?: string
          owner_id?: string
          platform?: string
          research_claimed_at?: string | null
          research_error?: string | null
          research_status?: Database["public"]["Enums"]["brand_status"]
          research_step?: Database["public"]["Enums"]["research_step"]
          research_warnings?: string[]
          screenshot_url?: string | null
          starter_claimed_at?: string | null
          store_url: string
          updated_at?: string
        }
        Update: {
          catalog_synced_at?: string | null
          created_at?: string
          currency?: string | null
          domain?: string
          id?: string
          owner_id?: string
          platform?: string
          research_claimed_at?: string | null
          research_error?: string | null
          research_status?: Database["public"]["Enums"]["brand_status"]
          research_step?: Database["public"]["Enums"]["research_step"]
          research_warnings?: string[]
          screenshot_url?: string | null
          starter_claimed_at?: string | null
          store_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      briefs: {
        Row: {
          angle: Database["public"]["Enums"]["ad_angle"]
          brand_id: string
          campaign_id: string | null
          created_at: string
          cta: string
          headline: string
          id: string
          model: string | null
          owner_id: string
          product_id: string
          reference_image_url: string | null
          run_id: string | null
          scene: string
          set_no: number
          show_price: boolean
          status: Database["public"]["Enums"]["brief_status"]
          template: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          angle: Database["public"]["Enums"]["ad_angle"]
          brand_id: string
          campaign_id?: string | null
          created_at?: string
          cta: string
          headline: string
          id?: string
          model?: string | null
          owner_id?: string
          product_id: string
          reference_image_url?: string | null
          run_id?: string | null
          scene: string
          set_no?: number
          show_price?: boolean
          status?: Database["public"]["Enums"]["brief_status"]
          template?: string | null
          updated_at?: string
        }
        Update: {
          angle?: Database["public"]["Enums"]["ad_angle"]
          brand_id?: string
          campaign_id?: string | null
          created_at?: string
          cta?: string
          headline?: string
          id?: string
          model?: string | null
          owner_id?: string
          product_id?: string
          reference_image_url?: string | null
          run_id?: string | null
          scene?: string
          set_no?: number
          show_price?: boolean
          status?: Database["public"]["Enums"]["brief_status"]
          template?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "briefs_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "briefs_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "ad_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_styles: {
        Row: {
          brand_id: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          name: string
          owner_id: string
          removed_at: string | null
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          description: string
          id?: string
          image_url?: string | null
          name: string
          owner_id?: string
          removed_at?: string | null
        }
        Update: {
          brand_id?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          name?: string
          owner_id?: string
          removed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_styles_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_products: {
        Row: {
          campaign_id: string
          created_at: string
          owner_id: string
          position: number
          product_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          owner_id?: string
          position?: number
          product_id: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          owner_id?: string
          position?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_products_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          brand_id: string
          created_at: string
          description: string
          error: string | null
          goal: string | null
          id: string
          offer: Json | null
          origin: string
          owner_id: string
          placement: string
          position: number | null
          prompt: string | null
          rules: string[]
          status: Database["public"]["Enums"]["campaign_status"]
          templates: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          description?: string
          error?: string | null
          goal?: string | null
          id?: string
          offer?: Json | null
          origin?: string
          owner_id?: string
          placement?: string
          position?: number | null
          prompt?: string | null
          rules?: string[]
          status?: Database["public"]["Enums"]["campaign_status"]
          templates?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          description?: string
          error?: string | null
          goal?: string | null
          id?: string
          offer?: Json | null
          origin?: string
          owner_id?: string
          placement?: string
          position?: number | null
          prompt?: string | null
          rules?: string[]
          status?: Database["public"]["Enums"]["campaign_status"]
          templates?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          chat_id: string
          created_at: string
          id: string
          message_id: string
          metadata: Json | null
          owner_id: string
          parts: NonNullable<Json>
          role: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          created_at?: string
          id?: string
          message_id: string
          metadata?: Json | null
          owner_id?: string
          parts: NonNullable<Json>
          role: string
          updated_at?: string
        }
        Update: {
          chat_id?: string
          created_at?: string
          id?: string
          message_id?: string
          metadata?: Json | null
          owner_id?: string
          parts?: NonNullable<Json>
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          ad_id: string | null
          brand_id: string
          created_at: string
          id: string
          owner_id: string
          run_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          brand_id: string
          created_at?: string
          id?: string
          owner_id?: string
          run_id?: string | null
          updated_at?: string
        }
        Update: {
          ad_id?: string | null
          brand_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          run_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: true
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: true
            referencedRelation: "ad_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          ad_id: string | null
          brand_id: string
          created_at: string
          id: string
          owner_id: string
          route: Database["public"]["Enums"]["feedback_route"]
          source: string
          text: string
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          brand_id: string
          created_at?: string
          id?: string
          owner_id?: string
          route: Database["public"]["Enums"]["feedback_route"]
          source: string
          text: string
        }
        Update: {
          ad_id?: string | null
          brand_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          route?: Database["public"]["Enums"]["feedback_route"]
          source?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          ad_id: string
          attempts: NonNullable<Json>
          created_at: string
          error: string | null
          finished_at: string | null
          heartbeat_at: string | null
          id: string
          input: NonNullable<Json>
          kind: Database["public"]["Enums"]["job_kind"]
          owner_id: string
          result_version_id: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["job_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          attempts?: NonNullable<Json>
          created_at?: string
          error?: string | null
          finished_at?: string | null
          heartbeat_at?: string | null
          id?: string
          input?: NonNullable<Json>
          kind: Database["public"]["Enums"]["job_kind"]
          owner_id?: string
          result_version_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
        }
        Update: {
          ad_id?: string
          attempts?: NonNullable<Json>
          created_at?: string
          error?: string | null
          finished_at?: string | null
          heartbeat_at?: string | null
          id?: string
          input?: NonNullable<Json>
          kind?: Database["public"]["Enums"]["job_kind"]
          owner_id?: string
          result_version_id?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_result_version_id_fkey"
            columns: ["result_version_id"]
            isOneToOne: false
            referencedRelation: "ad_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          available: boolean
          brand_id: string
          compare_at_price: number | null
          created_at: string
          handle: string
          id: string
          images: NonNullable<Json>
          owner_id: string
          page_copy: Json | null
          price: number | null
          product_type: string | null
          published_at: string | null
          shopify_id: number
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          brand_id: string
          compare_at_price?: number | null
          created_at?: string
          handle: string
          id?: string
          images?: NonNullable<Json>
          owner_id?: string
          page_copy?: Json | null
          price?: number | null
          product_type?: string | null
          published_at?: string | null
          shopify_id: number
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          available?: boolean
          brand_id?: string
          compare_at_price?: number | null
          created_at?: string
          handle?: string
          id?: string
          images?: NonNullable<Json>
          owner_id?: string
          page_copy?: Json | null
          price?: number | null
          product_type?: string | null
          published_at?: string | null
          shopify_id?: number
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      standing_notes: {
        Row: {
          brand_id: string
          created_at: string
          feedback_id: string | null
          id: string
          kind: Database["public"]["Enums"]["note_kind"]
          owner_id: string
          status: Database["public"]["Enums"]["note_status"]
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          feedback_id?: string | null
          id?: string
          kind: Database["public"]["Enums"]["note_kind"]
          owner_id?: string
          status?: Database["public"]["Enums"]["note_status"]
          text: string
          updated_at?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          feedback_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["note_kind"]
          owner_id?: string
          status?: Database["public"]["Enums"]["note_status"]
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "standing_notes_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "standing_notes_feedback_id_fkey"
            columns: ["feedback_id"]
            isOneToOne: false
            referencedRelation: "feedback"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      r11_backfill: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      ad_angle:
        | "offer"
        | "problem-solution"
        | "social-proof"
        | "lifestyle"
        | "gift"
        | "feature"
      ad_status: "queued" | "generating" | "checking_text" | "ready" | "failed"
      brand_status:
        | "researching"
        | "needs_confirmation"
        | "ready"
        | "research_failed"
      brief_status: "proposed" | "approved" | "discarded"
      campaign_status: "writing" | "review" | "live" | "failed"
      feedback_route:
        | "edit"
        | "regenerate"
        | "standing_note"
        | "clarify"
        | "text"
      job_kind: "generate" | "edit" | "regenerate"
      job_status: "queued" | "running" | "succeeded" | "failed"
      kit_status: "draft" | "approved"
      note_kind: "avoid" | "rule"
      note_status: "active" | "archived"
      research_step:
        | "detect"
        | "catalog"
        | "branding"
        | "inferring"
        | "suggesting"
        | "done"
      run_status: "briefing" | "review" | "generated" | "cancelled"
      version_kind: "generate" | "edit" | "regenerate"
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
      ad_angle: [
        "offer",
        "problem-solution",
        "social-proof",
        "lifestyle",
        "gift",
        "feature",
      ],
      ad_status: ["queued", "generating", "checking_text", "ready", "failed"],
      brand_status: [
        "researching",
        "needs_confirmation",
        "ready",
        "research_failed",
      ],
      brief_status: ["proposed", "approved", "discarded"],
      campaign_status: ["writing", "review", "live", "failed"],
      feedback_route: [
        "edit",
        "regenerate",
        "standing_note",
        "clarify",
        "text",
      ],
      job_kind: ["generate", "edit", "regenerate"],
      job_status: ["queued", "running", "succeeded", "failed"],
      kit_status: ["draft", "approved"],
      note_kind: ["avoid", "rule"],
      note_status: ["active", "archived"],
      research_step: [
        "detect",
        "catalog",
        "branding",
        "inferring",
        "suggesting",
        "done",
      ],
      run_status: ["briefing", "review", "generated", "cancelled"],
      version_kind: ["generate", "edit", "regenerate"],
    },
  },
} as const
