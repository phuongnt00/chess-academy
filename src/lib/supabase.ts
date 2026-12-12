import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null khi chưa cấu hình Supabase → ứng dụng chạy ở chế độ cục bộ (localStorage). */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

export const isCloudEnabled = !!supabase;
