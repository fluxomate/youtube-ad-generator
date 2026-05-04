import type { AspectRatio } from './utils';

export interface Client {
  id: string;
  owner_id: string;
  name: string;
  niche: string | null;
  tagline: string | null;
  audience: string | null;
  tone: string | null;
  brand_colors: string[];
  fonts: string[];
  logo_path: string | null;
  photography_style: string | null;
  learned_notes: string;
  created_at: string;
  updated_at: string;
}

export interface ClientReferenceImage {
  id: string;
  client_id: string;
  storage_path: string;
  label: string | null;
  created_at: string;
}

export interface AdProject {
  id: string;
  client_id: string;
  owner_id: string;
  title: string;
  brief: string;
  master_aspect_ratio: AspectRatio;
  approved_version_id: string | null;
  status: 'draft' | 'approved' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface AdVersion {
  id: string;
  project_id: string;
  parent_version_id: string | null;
  version_number: number;
  user_feedback: string | null;
  enhanced_prompt: string;
  fal_request_id: string | null;
  image_storage_path: string | null;
  thumbnail_path: string | null;
  width: number | null;
  height: number | null;
  aspect_ratio: AspectRatio;
  is_master: boolean;
  thumbs_up: boolean | null;
  feedback_note: string | null;
  variation_group: string;
  variation_index: number;
  created_at: string;
}

export interface AdRender {
  id: string;
  project_id: string;
  source_version_id: string;
  aspect_ratio: AspectRatio;
  width: number;
  height: number;
  storage_path: string;
  thumbnail_path: string | null;
  fal_request_id: string | null;
  status: 'pending' | 'completed' | 'failed';
  error: string | null;
  created_at: string;
}

export interface ClientWithReferences extends Client {
  references: ClientReferenceImage[];
}

export interface ProjectFull {
  project: AdProject;
  versions: AdVersion[];
  renders: AdRender[];
}

export interface ClientResearchResult {
  niche: string | null;
  tagline: string | null;
  audience: string | null;
  tone: string | null;
  photography_style: string | null;
  brand_colors: string[];
  notes: string | null;
}

export interface ClientResearchPayload {
  research: ClientResearchResult;
  /** Storage path of the downloaded logo, or null if none could be fetched. */
  logo_path: string | null;
  /** Storage paths of downloaded reference images. */
  reference_paths: string[];
  /** Pre-signed URLs for the review UI to display the images directly. */
  signed_urls: {
    logo: string | null;
    references: string[];
  };
}
