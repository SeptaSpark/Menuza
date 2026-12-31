import type { BusinessStatus, CateringMode, FoodType, Language, OpeningHours, Theme, TicketCategory, TicketPriority, TicketStatus } from '../../types';

/** Mirrors supabase/migrations. Type aliases, not interfaces: supabase-js needs the implicit index signature. */
export type BusinessRow = {
  id: string; owner_id: string; slug: string; name: string; description: string; description_ta: string;
  address: string; phone: string; whatsapp: string; opening_hours: OpeningHours;
  logo_path: string | null; cover_path: string | null; default_language: Language; theme: Theme;
  brand_color: string | null; template: string | null; allowed_templates: string[]; google_review_url: string;
  catering: CateringMode; catering_min_guests: number; catering_notice_days: number; suspended_at: string | null; listed: boolean;
  status: BusinessStatus; created_at: string; updated_at: string;
};
export type CategoryRow = {
  id: string; business_id: string; name_en: string; name_ta: string; position: number; enabled: boolean;
  created_at: string; updated_at: string;
};
export type ItemRow = {
  id: string; business_id: string; category_id: string; name_en: string; name_ta: string;
  description_en: string; description_ta: string; price: number; guest_price: number | null; on_menu: boolean; food_type: FoodType; available: boolean;
  image_path: string | null; ingredients: string; allergens: string; serving_g: number | null;
  calories: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; fibre_g: number | null; sodium_mg: number | null;
  position: number; created_at: string; updated_at: string;
};
export type ComboRow = {
  id: string; business_id: string; name_en: string; name_ta: string; price: number; item_ids: string[]; enabled: boolean;
  created_at: string; updated_at: string;
};
export type PackageRow = {
  id: string; business_id: string; name_en: string; name_ta: string; about_en: string; about_ta: string; price: number; item_ids: string[]; enabled: boolean;
  created_at: string; updated_at: string;
};
export type TableRow = { id: string; business_id: string; code: string; created_at: string };

export type PublicMenuJson = {
  business: Omit<BusinessRow, 'owner_id' | 'suspended_at' | 'created_at' | 'updated_at'>;
  categories: Pick<CategoryRow, 'id' | 'name_en' | 'name_ta'>[];
  items: Omit<ItemRow, 'business_id' | 'position' | 'created_at' | 'updated_at'>[];
  combos: Pick<ComboRow, 'id' | 'name_en' | 'name_ta' | 'price' | 'item_ids'>[];
  packages: Omit<PackageRow, 'business_id' | 'enabled' | 'created_at' | 'updated_at'>[];
};
export type TicketRow = {
  id: string; business_id: string; owner_id: string; subject: string; category: TicketCategory; priority: TicketPriority; message: string;
  status: TicketStatus; admin_reply: string; resolved_at: string | null; created_at: string; updated_at: string;
};
export type DirectoryJson = Pick<BusinessRow,
  'slug' | 'name' | 'description' | 'description_ta' | 'address' | 'opening_hours' | 'logo_path' | 'cover_path' | 'theme' | 'brand_color' | 'catering'>[];
export type TicketStateJson = Pick<TicketRow, 'status' | 'admin_reply' | 'resolved_at' | 'updated_at'>;
export type AdminJson = {
  businesses: {
    id: string; slug: string; name: string; phone: string; status: BusinessStatus; suspended: boolean; created_at: string;
    template: string | null; allowed_templates: string[]; logo_path: string | null; theme: Theme; brand_color: string | null; tables: string[]; owner_name: string; owner_email: string; dishes: number; menu_opens: number; whatsapp_clicks: number;
  }[];
  waiting: { id: string; name: string; email: string; created_at: string }[];
  problems: { id: string; kind: 'crash' | 'service'; message: string; page: string; count: number; last_seen: string }[];
  tickets: (Omit<TicketRow, 'owner_id'> & { business_name: string; phone: string; owner_name: string; owner_email: string })[];
};
export type AnalyticsJson = {
  menu_opens: number; item_views: number; whatsapp_clicks: number;
  opened_in: Record<Language, number>; switched_to: Record<Language, number>;
  series: { bucket: string; opens: number }[];
  top_items: { item_id: string; name_en: string; views: number }[];
  tables: { code: string; opens: number; whatsapp_clicks: number }[];
};

type Generated = 'id' | 'created_at' | 'updated_at';
type TableOf<Row, Optional extends keyof Row> = {
  Row: Row;
  Insert: Omit<Row, Optional> & Partial<Pick<Row, Optional>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      businesses: TableOf<BusinessRow, Generated | 'owner_id' | 'suspended_at' | 'listed'>;
      menu_categories: TableOf<CategoryRow, Generated | 'position'>;
      menu_items: TableOf<ItemRow, Generated | 'position'>;
      menu_combos: TableOf<ComboRow, Generated>;
      catering_packages: TableOf<PackageRow, Generated>;
      support_tickets: TableOf<TicketRow, Generated | 'owner_id' | 'status' | 'admin_reply' | 'resolved_at'>;
      restaurant_tables: TableOf<TableRow, 'id' | 'created_at'>;
    };
    Views: Record<never, never>;
    Functions: {
      get_public_menu: { Args: { p_slug: string }; Returns: PublicMenuJson | null };
      get_public_directory: { Args: Record<never, never>; Returns: DirectoryJson };
      track_event: {
        Args: { p_business_id: string; p_event_type: string; p_language: string; p_item_id?: string; p_table_code?: string };
        Returns: undefined;
      };
      get_analytics: { Args: { p_business_id: string; p_days?: number }; Returns: AnalyticsJson };
      is_slug_available: { Args: { p_slug: string }; Returns: boolean };
      delete_category: { Args: { p_category_id: string; p_move_to?: string; p_dish_count?: number }; Returns: undefined };
      reorder_categories: { Args: { p_ids: string[] }; Returns: undefined };
      reorder_items: { Args: { p_ids: string[] }; Returns: undefined };
      is_platform_admin: { Args: Record<never, never>; Returns: boolean };
      admin_overview: { Args: Record<never, never>; Returns: AdminJson };
      report_problem: { Args: { p_kind: string; p_message: string; p_page: string }; Returns: undefined };
      admin_clear_problem: { Args: { p_id: string }; Returns: undefined };
      admin_set_templates: { Args: { p_business_id: string; p_templates: string[] }; Returns: undefined };
      admin_update_ticket: { Args: { p_ticket_id: string; p_status?: TicketStatus; p_admin_reply?: string }; Returns: TicketStateJson };
      admin_set_suspended: { Args: { p_business_id: string; p_suspended: boolean }; Returns: undefined };
    };
  };
};
