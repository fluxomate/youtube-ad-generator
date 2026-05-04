import { createClient } from '@/lib/supabase/server';
import type { Client, ClientReferenceImage } from '@/lib/types';

export async function listClients(): Promise<Client[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Client[];
}

export async function getClient(id: string): Promise<Client | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as Client) ?? null;
}

export async function getClientReferences(clientId: string): Promise<ClientReferenceImage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('client_reference_images')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ClientReferenceImage[];
}
