export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      citas: {
        Row: {
          clienta_id: string | null
          clienta_nombre: string
          clienta_telefono: string | null
          created_at: string
          duracion_min: number
          estado: string
          fecha: string
          gcal_error: string | null
          gcal_estado: string
          gcal_event_id: string | null
          hora: string
          id: string
          notas: string | null
          recordatorios_activos: boolean
          servicio: string | null
          updated_at: string
        }
        Insert: {
          clienta_id?: string | null
          clienta_nombre: string
          clienta_telefono?: string | null
          created_at?: string
          duracion_min?: number
          estado?: string
          fecha: string
          gcal_error?: string | null
          gcal_estado?: string
          gcal_event_id?: string | null
          hora: string
          id?: string
          notas?: string | null
          recordatorios_activos?: boolean
          servicio?: string | null
          updated_at?: string
        }
        Update: {
          clienta_id?: string | null
          clienta_nombre?: string
          clienta_telefono?: string | null
          created_at?: string
          duracion_min?: number
          estado?: string
          fecha?: string
          gcal_error?: string | null
          gcal_estado?: string
          gcal_event_id?: string | null
          hora?: string
          id?: string
          notas?: string | null
          recordatorios_activos?: boolean
          servicio?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "citas_clienta_id_fkey"
            columns: ["clienta_id"]
            isOneToOne: false
            referencedRelation: "clientas"
            referencedColumns: ["id"]
          },
        ]
      }
      clientas: {
        Row: {
          alergias: string | null
          apellido: string
          correo: string | null
          created_at: string
          distrito: string | null
          dni: string | null
          enfermedades: string | null
          fecha_nacimiento: string | null
          fecha_registro: string
          id: string
          lugar_nacimiento: string | null
          medicamentos: string | null
          nombre: string
          notas: string | null
          servicio_ingreso: string | null
          telefono: string | null
          updated_at: string
        }
        Insert: {
          alergias?: string | null
          apellido?: string
          correo?: string | null
          created_at?: string
          distrito?: string | null
          dni?: string | null
          enfermedades?: string | null
          fecha_nacimiento?: string | null
          fecha_registro?: string
          id?: string
          lugar_nacimiento?: string | null
          medicamentos?: string | null
          nombre: string
          notas?: string | null
          servicio_ingreso?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          alergias?: string | null
          apellido?: string
          correo?: string | null
          created_at?: string
          distrito?: string | null
          dni?: string | null
          enfermedades?: string | null
          fecha_nacimiento?: string | null
          fecha_registro?: string
          id?: string
          lugar_nacimiento?: string | null
          medicamentos?: string | null
          nombre?: string
          notas?: string | null
          servicio_ingreso?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      config_negocio: {
        Row: {
          correlativo_electronica: number
          correlativo_interna: number
          created_at: string
          direccion: string
          fila_unica: boolean
          id: string
          razon_social: string
          ruc: string
          serie_boleta: string
          serie_interna: string
          texto_consentimiento: string
          updated_at: string
        }
        Insert: {
          correlativo_electronica?: number
          correlativo_interna?: number
          created_at?: string
          direccion?: string
          fila_unica?: boolean
          id?: string
          razon_social?: string
          ruc?: string
          serie_boleta?: string
          serie_interna?: string
          texto_consentimiento?: string
          updated_at?: string
        }
        Update: {
          correlativo_electronica?: number
          correlativo_interna?: number
          created_at?: string
          direccion?: string
          fila_unica?: boolean
          id?: string
          razon_social?: string
          ruc?: string
          serie_boleta?: string
          serie_interna?: string
          texto_consentimiento?: string
          updated_at?: string
        }
        Relationships: []
      }
      consentimientos: {
        Row: {
          clienta_dni: string | null
          clienta_id: string
          clienta_nombre: string
          created_at: string
          fecha: string
          firma_path: string
          id: string
          texto: string
          updated_at: string
          usuario_id: string | null
        }
        Insert: {
          clienta_dni?: string | null
          clienta_id: string
          clienta_nombre?: string
          created_at?: string
          fecha?: string
          firma_path: string
          id?: string
          texto: string
          updated_at?: string
          usuario_id?: string | null
        }
        Update: {
          clienta_dni?: string | null
          clienta_id?: string
          clienta_nombre?: string
          created_at?: string
          fecha?: string
          firma_path?: string
          id?: string
          texto?: string
          updated_at?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consentimientos_clienta_id_fkey"
            columns: ["clienta_id"]
            isOneToOne: false
            referencedRelation: "clientas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consentimientos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      evolucion_fotos: {
        Row: {
          created_at: string
          evolucion_id: string
          id: string
          storage_path: string
          tipo: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          evolucion_id: string
          id?: string
          storage_path: string
          tipo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          evolucion_id?: string
          id?: string
          storage_path?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evolucion_fotos_evolucion_id_fkey"
            columns: ["evolucion_id"]
            isOneToOne: false
            referencedRelation: "evoluciones"
            referencedColumns: ["id"]
          },
        ]
      }
      evoluciones: {
        Row: {
          clienta_id: string
          created_at: string
          detalle: string
          fecha: string
          id: string
          observaciones: string | null
          presupuesto: number | null
          productos: string | null
          updated_at: string
          venta_id: string | null
        }
        Insert: {
          clienta_id: string
          created_at?: string
          detalle?: string
          fecha?: string
          id?: string
          observaciones?: string | null
          presupuesto?: number | null
          productos?: string | null
          updated_at?: string
          venta_id?: string | null
        }
        Update: {
          clienta_id?: string
          created_at?: string
          detalle?: string
          fecha?: string
          id?: string
          observaciones?: string | null
          presupuesto?: number | null
          productos?: string | null
          updated_at?: string
          venta_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "evoluciones_clienta_id_fkey"
            columns: ["clienta_id"]
            isOneToOne: false
            referencedRelation: "clientas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evoluciones_venta_id_fkey"
            columns: ["venta_id"]
            isOneToOne: false
            referencedRelation: "ventas"
            referencedColumns: ["id"]
          },
        ]
      }
      insumos: {
        Row: {
          activo: boolean
          categoria: string | null
          created_at: string
          id: string
          nombre: string
          stock: number
          stock_minimo: number
          unidad: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nombre: string
          stock?: number
          stock_minimo?: number
          unidad?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          categoria?: string | null
          created_at?: string
          id?: string
          nombre?: string
          stock?: number
          stock_minimo?: number
          unidad?: string
          updated_at?: string
        }
        Relationships: []
      }
      movimientos_insumo: {
        Row: {
          cantidad: number
          created_at: string
          fecha: string
          id: string
          insumo_id: string
          lote: string | null
          motivo: string | null
          stock_resultante: number | null
          tipo: string
          updated_at: string
          usuario_id: string | null
          vencimiento: string | null
          venta_id: string | null
        }
        Insert: {
          cantidad: number
          created_at?: string
          fecha?: string
          id?: string
          insumo_id: string
          lote?: string | null
          motivo?: string | null
          stock_resultante?: number | null
          tipo: string
          updated_at?: string
          usuario_id?: string | null
          vencimiento?: string | null
          venta_id?: string | null
        }
        Update: {
          cantidad?: number
          created_at?: string
          fecha?: string
          id?: string
          insumo_id?: string
          lote?: string | null
          motivo?: string | null
          stock_resultante?: number | null
          tipo?: string
          updated_at?: string
          usuario_id?: string | null
          vencimiento?: string | null
          venta_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_insumo_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_insumo_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_insumo_venta_id_fkey"
            columns: ["venta_id"]
            isOneToOne: false
            referencedRelation: "ventas"
            referencedColumns: ["id"]
          },
        ]
      }
      paquete_consumos: {
        Row: {
          cita_id: string | null
          created_at: string
          fecha: string
          id: string
          nota: string | null
          paquete_id: string
          updated_at: string
        }
        Insert: {
          cita_id?: string | null
          created_at?: string
          fecha?: string
          id?: string
          nota?: string | null
          paquete_id: string
          updated_at?: string
        }
        Update: {
          cita_id?: string | null
          created_at?: string
          fecha?: string
          id?: string
          nota?: string | null
          paquete_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "paquete_consumos_cita_id_fkey"
            columns: ["cita_id"]
            isOneToOne: false
            referencedRelation: "citas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paquete_consumos_paquete_id_fkey"
            columns: ["paquete_id"]
            isOneToOne: false
            referencedRelation: "paquetes"
            referencedColumns: ["id"]
          },
        ]
      }
      paquetes: {
        Row: {
          clienta_id: string
          created_at: string
          estado: string
          fecha_compra: string
          id: string
          nombre: string
          servicio_id: string | null
          sesiones_total: number
          sesiones_usadas: number
          updated_at: string
          vencimiento: string | null
          venta_id: string | null
        }
        Insert: {
          clienta_id: string
          created_at?: string
          estado?: string
          fecha_compra?: string
          id?: string
          nombre: string
          servicio_id?: string | null
          sesiones_total: number
          sesiones_usadas?: number
          updated_at?: string
          vencimiento?: string | null
          venta_id?: string | null
        }
        Update: {
          clienta_id?: string
          created_at?: string
          estado?: string
          fecha_compra?: string
          id?: string
          nombre?: string
          servicio_id?: string | null
          sesiones_total?: number
          sesiones_usadas?: number
          updated_at?: string
          vencimiento?: string | null
          venta_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "paquetes_clienta_id_fkey"
            columns: ["clienta_id"]
            isOneToOne: false
            referencedRelation: "clientas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paquetes_servicio_id_fkey"
            columns: ["servicio_id"]
            isOneToOne: false
            referencedRelation: "servicios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "paquetes_venta_id_fkey"
            columns: ["venta_id"]
            isOneToOne: false
            referencedRelation: "ventas"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles: {
        Row: {
          activo: boolean
          created_at: string
          id: string
          nombre: string
          rol: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          created_at?: string
          id: string
          nombre?: string
          rol?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          id?: string
          nombre?: string
          rol?: string
          updated_at?: string
        }
        Relationships: []
      }
      recordatorios: {
        Row: {
          cita_id: string
          created_at: string
          enviado_at: string | null
          error: string | null
          estado: string
          id: string
          programado_para: string
          tipo: string
          updated_at: string
          wa_message_id: string | null
        }
        Insert: {
          cita_id: string
          created_at?: string
          enviado_at?: string | null
          error?: string | null
          estado?: string
          id?: string
          programado_para: string
          tipo: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Update: {
          cita_id?: string
          created_at?: string
          enviado_at?: string | null
          error?: string | null
          estado?: string
          id?: string
          programado_para?: string
          tipo?: string
          updated_at?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recordatorios_cita_id_fkey"
            columns: ["cita_id"]
            isOneToOne: false
            referencedRelation: "citas"
            referencedColumns: ["id"]
          },
        ]
      }
      servicios: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string
          descripcion: string
          id: string
          precio: number
          tipo: string
          updated_at: string
        }
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string
          descripcion: string
          id?: string
          precio: number
          tipo: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string
          descripcion?: string
          id?: string
          precio?: number
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      venta_items: {
        Row: {
          cantidad: number
          created_at: string
          descripcion: string
          id: string
          precio: number
          servicio_id: string | null
          subtotal: number
          updated_at: string
          venta_id: string
        }
        Insert: {
          cantidad?: number
          created_at?: string
          descripcion: string
          id?: string
          precio: number
          servicio_id?: string | null
          subtotal: number
          updated_at?: string
          venta_id: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          descripcion?: string
          id?: string
          precio?: number
          servicio_id?: string | null
          subtotal?: number
          updated_at?: string
          venta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venta_items_servicio_id_fkey"
            columns: ["servicio_id"]
            isOneToOne: false
            referencedRelation: "servicios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venta_items_venta_id_fkey"
            columns: ["venta_id"]
            isOneToOne: false
            referencedRelation: "ventas"
            referencedColumns: ["id"]
          },
        ]
      }
      ventas: {
        Row: {
          adelanto: number
          anulada_at: string | null
          anulada_por: string | null
          cdr_ref: string | null
          clienta_dni: string | null
          clienta_id: string | null
          clienta_nombre: string
          corrige_venta_id: string | null
          created_at: string
          descuento: number
          estado_sunat: string
          fecha: string
          id: string
          metodo_pago: string
          motivo_anulacion: string | null
          notas: string | null
          numero: number
          saldo: number
          serie: string
          subtotal: number
          sunat_error: string | null
          tipo_comprobante: string
          total: number
          updated_at: string
          usuario_id: string | null
        }
        Insert: {
          adelanto?: number
          anulada_at?: string | null
          anulada_por?: string | null
          cdr_ref?: string | null
          clienta_dni?: string | null
          clienta_id?: string | null
          clienta_nombre: string
          corrige_venta_id?: string | null
          created_at?: string
          descuento?: number
          estado_sunat?: string
          fecha?: string
          id?: string
          metodo_pago: string
          motivo_anulacion?: string | null
          notas?: string | null
          numero: number
          saldo: number
          serie: string
          subtotal: number
          sunat_error?: string | null
          tipo_comprobante: string
          total: number
          updated_at?: string
          usuario_id?: string | null
        }
        Update: {
          adelanto?: number
          anulada_at?: string | null
          anulada_por?: string | null
          cdr_ref?: string | null
          clienta_dni?: string | null
          clienta_id?: string | null
          clienta_nombre?: string
          corrige_venta_id?: string | null
          created_at?: string
          descuento?: number
          estado_sunat?: string
          fecha?: string
          id?: string
          metodo_pago?: string
          motivo_anulacion?: string | null
          notas?: string | null
          numero?: number
          saldo?: number
          serie?: string
          subtotal?: number
          sunat_error?: string | null
          tipo_comprobante?: string
          total?: number
          updated_at?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ventas_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ventas_clienta_id_fkey"
            columns: ["clienta_id"]
            isOneToOne: false
            referencedRelation: "clientas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ventas_corrige_venta_id_fkey"
            columns: ["corrige_venta_id"]
            isOneToOne: true
            referencedRelation: "ventas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ventas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      anular_venta: {
        Args: { p_motivo: string; p_venta_id: string }
        Returns: {
          adelanto: number
          anulada_at: string | null
          anulada_por: string | null
          cdr_ref: string | null
          clienta_dni: string | null
          clienta_id: string | null
          clienta_nombre: string
          corrige_venta_id: string | null
          created_at: string
          descuento: number
          estado_sunat: string
          fecha: string
          id: string
          metodo_pago: string
          motivo_anulacion: string | null
          notas: string | null
          numero: number
          saldo: number
          serie: string
          subtotal: number
          sunat_error: string | null
          tipo_comprobante: string
          total: number
          updated_at: string
          usuario_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ventas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      celular_de_cita: {
        Args: { p_cita: Database["public"]["Tables"]["citas"]["Row"] }
        Returns: string
      }
      es_staff_activo: { Args: never; Returns: boolean }
      invocar_procesar_citas: { Args: never; Returns: undefined }
      numero_comprobante: {
        Args: { p_numero: number; p_serie: string }
        Returns: string
      }
      registrar_movimiento: {
        Args: {
          p_cantidad: number
          p_insumo_id: string
          p_lote?: string
          p_motivo?: string
          p_tipo: string
          p_vencimiento?: string
        }
        Returns: {
          activo: boolean
          categoria: string | null
          created_at: string
          id: string
          nombre: string
          stock: number
          stock_minimo: number
          unidad: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "insumos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_venta: {
        Args: { p_items: Json; p_venta: Json }
        Returns: {
          adelanto: number
          anulada_at: string | null
          anulada_por: string | null
          cdr_ref: string | null
          clienta_dni: string | null
          clienta_id: string | null
          clienta_nombre: string
          corrige_venta_id: string | null
          created_at: string
          descuento: number
          estado_sunat: string
          fecha: string
          id: string
          metodo_pago: string
          motivo_anulacion: string | null
          notas: string | null
          numero: number
          saldo: number
          serie: string
          subtotal: number
          sunat_error: string | null
          tipo_comprobante: string
          total: number
          updated_at: string
          usuario_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "ventas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      tomar_recordatorios: {
        Args: { p_limite?: number }
        Returns: {
          clienta_nombre: string
          fecha: string
          hora: string
          id: string
          servicio: string
          telefono: string
          tipo: string
        }[]
      }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

