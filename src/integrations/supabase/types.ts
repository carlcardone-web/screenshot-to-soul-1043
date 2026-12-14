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
      career_consultations: {
        Row: {
          messages: NonNullable<Json>
          proposals: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          messages?: NonNullable<Json>
          proposals?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          messages?: NonNullable<Json>
          proposals?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      career_entries: {
        Row: {
          appearance_link: string | null
          appearance_role: string | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          id: string
          metric: string | null
          organisation: string | null
          period_end: string | null
          period_start: string | null
          publication_authors: string | null
          publication_date: string | null
          publication_link: string | null
          publication_venue: string | null
          sort_order: number
          tags: string[]
          title: string
          type: Database["public"]["Enums"]["career_entry_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appearance_link?: string | null
          appearance_role?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metric?: string | null
          organisation?: string | null
          period_end?: string | null
          period_start?: string | null
          publication_authors?: string | null
          publication_date?: string | null
          publication_link?: string | null
          publication_venue?: string | null
          sort_order?: number
          tags?: string[]
          title: string
          type?: Database["public"]["Enums"]["career_entry_type"]
          user_id: string
        }
        Update: {
          appearance_link?: string | null
          appearance_role?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          id?: string
          metric?: string | null
          organisation?: string | null
          period_end?: string | null
          period_start?: string | null
          publication_authors?: string | null
          publication_date?: string | null
          publication_link?: string | null
          publication_venue?: string | null
          sort_order?: number
          tags?: string[]
          title?: string
          type?: Database["public"]["Enums"]["career_entry_type"]
          user_id?: string
        }
        Relationships: []
      }
      cover_letters: {
        Row: {
          contact_id: string | null
          content_json: NonNullable<Json>
          created_at: string
          id: string
          job_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          content_json: NonNullable<Json>
          created_at?: string
          id?: string
          job_id: string
          user_id: string
          version?: number
        }
        Update: {
          contact_id?: string | null
          content_json?: NonNullable<Json>
          created_at?: string
          id?: string
          job_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cover_letters_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "job_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cover_letters_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      fit_analyses: {
        Row: {
          content_json: NonNullable<Json>
          created_at: string
          id: string
          inputs_hash: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_json: NonNullable<Json>
          created_at?: string
          id?: string
          inputs_hash: string
          job_id: string
          user_id: string
        }
        Update: {
          content_json?: NonNullable<Json>
          created_at?: string
          id?: string
          inputs_hash?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fit_analyses_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: true
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          job_id: string
          link: string | null
          name: string
          notes: string | null
          relationship: string
          role: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          job_id: string
          link?: string | null
          name: string
          notes?: string | null
          relationship?: string
          role?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          job_id?: string
          link?: string | null
          name?: string
          notes?: string | null
          relationship?: string
          role?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_contacts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_preferences: {
        Row: {
          created_at: string
          currency: string | null
          exclusions: string[]
          id: string
          industries: string[]
          regions: string[]
          remote_pref: Database["public"]["Enums"]["remote_pref"] | null
          salary_min: number | null
          seniority: string | null
          target_roles: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string | null
          exclusions?: string[]
          id?: string
          industries?: string[]
          regions?: string[]
          remote_pref?: Database["public"]["Enums"]["remote_pref"] | null
          salary_min?: number | null
          seniority?: string | null
          target_roles?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string | null
          exclusions?: string[]
          id?: string
          industries?: string[]
          regions?: string[]
          remote_pref?: Database["public"]["Enums"]["remote_pref"] | null
          salary_min?: number | null
          seniority?: string | null
          target_roles?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          apply_steps: string | null
          benefits: string[]
          company: string | null
          company_about: string | null
          company_themes: string[]
          company_values: string[]
          created_at: string
          deadline: string | null
          description_text: string | null
          employment_type: string | null
          id: string
          level: string | null
          location: string | null
          must_haves: string[]
          nice_to_haves: string[]
          notes: string | null
          posted_at: string | null
          posting_deadline: string | null
          referral_source: string | null
          requirements: string[]
          responsibilities: string[]
          salary_range: string | null
          salary_target: string | null
          skills: string[]
          source_url: string | null
          status: Database["public"]["Enums"]["job_status"]
          team: string | null
          title: string
          user_id: string
          work_style: string | null
        }
        ComputedFields: never
        Insert: {
          apply_steps?: string | null
          benefits?: string[]
          company?: string | null
          company_about?: string | null
          company_themes?: string[]
          company_values?: string[]
          created_at?: string
          deadline?: string | null
          description_text?: string | null
          employment_type?: string | null
          id?: string
          level?: string | null
          location?: string | null
          must_haves?: string[]
          nice_to_haves?: string[]
          notes?: string | null
          posted_at?: string | null
          posting_deadline?: string | null
          referral_source?: string | null
          requirements?: string[]
          responsibilities?: string[]
          salary_range?: string | null
          salary_target?: string | null
          skills?: string[]
          source_url?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          team?: string | null
          title: string
          user_id: string
          work_style?: string | null
        }
        Update: {
          apply_steps?: string | null
          benefits?: string[]
          company?: string | null
          company_about?: string | null
          company_themes?: string[]
          company_values?: string[]
          created_at?: string
          deadline?: string | null
          description_text?: string | null
          employment_type?: string | null
          id?: string
          level?: string | null
          location?: string | null
          must_haves?: string[]
          nice_to_haves?: string[]
          notes?: string | null
          posted_at?: string | null
          posting_deadline?: string | null
          referral_source?: string | null
          requirements?: string[]
          responsibilities?: string[]
          salary_range?: string | null
          salary_target?: string | null
          skills?: string[]
          source_url?: string | null
          status?: Database["public"]["Enums"]["job_status"]
          team?: string | null
          title?: string
          user_id?: string
          work_style?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          current_role: string | null
          headline: string | null
          id: string
          languages: string[]
          location: string | null
          onboarding_step: number
          summary: string | null
          updated_at: string
          user_id: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_role?: string | null
          headline?: string | null
          id?: string
          languages?: string[]
          location?: string | null
          onboarding_step?: number
          summary?: string | null
          updated_at?: string
          user_id: string
          years_experience?: number | null
        }
        Update: {
          created_at?: string
          current_role?: string | null
          headline?: string | null
          id?: string
          languages?: string[]
          location?: string | null
          onboarding_step?: number
          summary?: string | null
          updated_at?: string
          user_id?: string
          years_experience?: number | null
        }
        Relationships: []
      }
      resume_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      resumes: {
        Row: {
          content_json: NonNullable<Json>
          created_at: string
          edited: boolean
          folder_id: string | null
          id: string
          job_id: string
          label: string | null
          parent_id: string | null
          saved_at: string | null
          template: string | null
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          content_json: NonNullable<Json>
          created_at?: string
          edited?: boolean
          folder_id?: string | null
          id?: string
          job_id: string
          label?: string | null
          parent_id?: string | null
          saved_at?: string | null
          template?: string | null
          user_id: string
          version?: number
        }
        Update: {
          content_json?: NonNullable<Json>
          created_at?: string
          edited?: boolean
          folder_id?: string | null
          id?: string
          job_id?: string
          label?: string | null
          parent_id?: string | null
          saved_at?: string | null
          template?: string | null
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "resumes_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "resume_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resumes_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "resumes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          emphasis_themes: string[]
          notice_period: string | null
          pitch: string | null
          preferred_locations: string[]
          salary_target: string | null
          updated_at: string
          user_id: string
          work_style: string | null
        }
        ComputedFields: never
        Insert: {
          emphasis_themes?: string[]
          notice_period?: string | null
          pitch?: string | null
          preferred_locations?: string[]
          salary_target?: string | null
          updated_at?: string
          user_id: string
          work_style?: string | null
        }
        Update: {
          emphasis_themes?: string[]
          notice_period?: string | null
          pitch?: string | null
          preferred_locations?: string[]
          salary_target?: string | null
          updated_at?: string
          user_id?: string
          work_style?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_consultation_proposal: {
        Args: { edited_entry: Json; proposal_id: string }
        Returns: string
      }
    }
    Enums: {
      career_entry_type:
        | "role"
        | "achievement"
        | "education"
        | "skill"
        | "tool"
        | "certification"
        | "publication"
        | "appearance"
        | "volunteer"
      job_status:
        | "saved"
        | "applied"
        | "outreach"
        | "reply"
        | "interview"
        | "offer"
        | "closed"
      remote_pref: "onsite" | "hybrid" | "remote"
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
      career_entry_type: [
        "role",
        "achievement",
        "education",
        "skill",
        "tool",
        "certification",
        "publication",
        "appearance",
        "volunteer",
      ],
      job_status: [
        "saved",
        "applied",
        "outreach",
        "reply",
        "interview",
        "offer",
        "closed",
      ],
      remote_pref: ["onsite", "hybrid", "remote"],
    },
  },
} as const
