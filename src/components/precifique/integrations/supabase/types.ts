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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      clientes: {
        Row: {
          cidade: string | null
          created_at: string
          data_nascimento: string | null
          email: string | null
          endereco: string | null
          id: string
          logo_url: string | null
          nome: string
          outras_informacoes: string | null
          telefone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cidade?: string | null
          created_at?: string
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          logo_url?: string | null
          nome: string
          outras_informacoes?: string | null
          telefone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cidade?: string | null
          created_at?: string
          data_nascimento?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          logo_url?: string | null
          nome?: string
          outras_informacoes?: string | null
          telefone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      materiais: {
        Row: {
          area_pacote_papel: number | null
          comprimento: number | null
          created_at: string
          custo_calculado: number
          custo_kit_tinta: number | null
          custo_pacote_papel: number | null
          custo_simples: number | null
          custo_total_area: number | null
          gasto_energia_m: number | null
          id: string
          largura: number | null
          nome: string
          observacoes: string | null
          producao_mensal_m: number | null
          rendimento_tinta: number | null
          tipo: string
          unidade: string
          unidade_simples: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          area_pacote_papel?: number | null
          comprimento?: number | null
          created_at?: string
          custo_calculado?: number
          custo_kit_tinta?: number | null
          custo_pacote_papel?: number | null
          custo_simples?: number | null
          custo_total_area?: number | null
          gasto_energia_m?: number | null
          id?: string
          largura?: number | null
          nome: string
          observacoes?: string | null
          producao_mensal_m?: number | null
          rendimento_tinta?: number | null
          tipo: string
          unidade: string
          unidade_simples?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          area_pacote_papel?: number | null
          comprimento?: number | null
          created_at?: string
          custo_calculado?: number
          custo_kit_tinta?: number | null
          custo_pacote_papel?: number | null
          custo_simples?: number | null
          custo_total_area?: number | null
          gasto_energia_m?: number | null
          id?: string
          largura?: number | null
          nome?: string
          observacoes?: string | null
          producao_mensal_m?: number | null
          rendimento_tinta?: number | null
          tipo?: string
          unidade?: string
          unidade_simples?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      orcamentos: {
        Row: {
          cliente_email: string | null
          cliente_nome: string
          cliente_telefone: string | null
          cores: string | null
          created_at: string
          data_entrega: string | null
          descricao: string | null
          forma_pagamento: string | null
          id: string
          medidas: string | null
          observacoes: string | null
          personalizacao: string | null
          updated_at: string
          user_id: string
          valor_total: number
        }
        Insert: {
          cliente_email?: string | null
          cliente_nome: string
          cliente_telefone?: string | null
          cores?: string | null
          created_at?: string
          data_entrega?: string | null
          descricao?: string | null
          forma_pagamento?: string | null
          id?: string
          medidas?: string | null
          observacoes?: string | null
          personalizacao?: string | null
          updated_at?: string
          user_id: string
          valor_total?: number
        }
        Update: {
          cliente_email?: string | null
          cliente_nome?: string
          cliente_telefone?: string | null
          cores?: string | null
          created_at?: string
          data_entrega?: string | null
          descricao?: string | null
          forma_pagamento?: string | null
          id?: string
          medidas?: string | null
          observacoes?: string | null
          personalizacao?: string | null
          updated_at?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: []
      }
      produtos: {
        Row: {
          altura: number
          componentes: Json
          comprimento: number
          created_at: string
          custo_total: number
          descricao: string
          foto_url: string
          horas_prod: number
          id: string
          largura: number
          nome: string
          peso: number
          updated_at: string
          user_id: string
        }
        Insert: {
          altura?: number
          componentes?: Json
          comprimento?: number
          created_at?: string
          custo_total?: number
          descricao?: string
          foto_url?: string
          horas_prod?: number
          id?: string
          largura?: number
          nome: string
          peso?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          altura?: number
          componentes?: Json
          comprimento?: number
          created_at?: string
          custo_total?: number
          descricao?: string
          foto_url?: string
          horas_prod?: number
          id?: string
          largura?: number
          nome?: string
          peso?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          nome: string | null
          telefone: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          nome?: string | null
          telefone?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          nome?: string | null
          telefone?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          payment_id: string | null
          plano: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          payment_id?: string | null
          plano: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          payment_id?: string | null
          plano?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tutorial_videos: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          id: string
          ordem: number
          titulo: string
          updated_at: string
          youtube_url: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo: string
          updated_at?: string
          youtube_url: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          ordem?: number
          titulo?: string
          updated_at?: string
          youtube_url?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          cnpj_cpf: string | null
          created_at: string
          dias_semana: number | null
          endereco: string | null
          equipamentos: number | null
          frete: number | null
          horas_dia: number | null
          id: string
          logo_url: string | null
          mei: number | null
          nome_atelie: string | null
          outros: number | null
          percentual_13: number | null
          percentual_custo_fixo: number | null
          percentual_ferias: number | null
          salario_desejado: number | null
          semanas_mes: number | null
          software: number | null
          updated_at: string
          usar_padrao_encargos: boolean | null
          user_id: string
          valor_investido: number | null
          vida_util_anos: number | null
        }
        Insert: {
          cnpj_cpf?: string | null
          created_at?: string
          dias_semana?: number | null
          endereco?: string | null
          equipamentos?: number | null
          frete?: number | null
          horas_dia?: number | null
          id?: string
          logo_url?: string | null
          mei?: number | null
          nome_atelie?: string | null
          outros?: number | null
          percentual_13?: number | null
          percentual_custo_fixo?: number | null
          percentual_ferias?: number | null
          salario_desejado?: number | null
          semanas_mes?: number | null
          software?: number | null
          updated_at?: string
          usar_padrao_encargos?: boolean | null
          user_id: string
          valor_investido?: number | null
          vida_util_anos?: number | null
        }
        Update: {
          cnpj_cpf?: string | null
          created_at?: string
          dias_semana?: number | null
          endereco?: string | null
          equipamentos?: number | null
          frete?: number | null
          horas_dia?: number | null
          id?: string
          logo_url?: string | null
          mei?: number | null
          nome_atelie?: string | null
          outros?: number | null
          percentual_13?: number | null
          percentual_custo_fixo?: number | null
          percentual_ferias?: number | null
          salario_desejado?: number | null
          semanas_mes?: number | null
          software?: number | null
          updated_at?: string
          usar_padrao_encargos?: boolean | null
          user_id?: string
          valor_investido?: number | null
          vida_util_anos?: number | null
        }
        Relationships: []
      }
      vendas: {
        Row: {
          cliente_nome: string
          created_at: string
          custo_total: number
          data_venda: string
          forma_pagamento: string
          id: string
          lucro: number
          margem_lucro: number | null
          observacoes: string | null
          produto_id: string | null
          produto_nome: string
          quantidade: number
          status_pagamento: string
          updated_at: string
          user_id: string
          valor_total: number
        }
        Insert: {
          cliente_nome?: string
          created_at?: string
          custo_total?: number
          data_venda?: string
          forma_pagamento?: string
          id?: string
          lucro?: number
          margem_lucro?: number | null
          observacoes?: string | null
          produto_id?: string | null
          produto_nome: string
          quantidade?: number
          status_pagamento?: string
          updated_at?: string
          user_id: string
          valor_total?: number
        }
        Update: {
          cliente_nome?: string
          created_at?: string
          custo_total?: number
          data_venda?: string
          forma_pagamento?: string
          id?: string
          lucro?: number
          margem_lucro?: number | null
          observacoes?: string | null
          produto_id?: string | null
          produto_nome?: string
          quantidade?: number
          status_pagamento?: string
          updated_at?: string
          user_id?: string
          valor_total?: number
        }
        Relationships: []
      }
      vip_users: {
        Row: {
          created_at: string | null
          created_by: string | null
          email: string
          id: string
          nome: string
          telefone: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          email: string
          id?: string
          nome: string
          telefone?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          email?: string
          id?: string
          nome?: string
          telefone?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_email_vip: { Args: { _email: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
