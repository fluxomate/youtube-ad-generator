'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ASPECT_LABELS } from '@/lib/utils';
import type {
  AdProject,
  AdRender,
  AdVersion,
  Client,
} from '@/lib/types';
import { CurrentImage } from './current-image';
import { VersionTree } from './version-tree';
import { FeedbackBox } from './feedback-box';
import { RendersPanel } from './renders-panel';
import { PostApprovalPanel } from './post-approval-panel';

interface Props {
  client: Client;
  initialProject: AdProject;
  initialVersions: AdVersion[];
  initialRenders: AdRender[];
}

export function AdWorkspace({
  client,
  initialProject,
  initialVersions,
  initialRenders,
}: Props) {
  const [project, setProject] = useState(initialProject);
  const [versions, setVersions] = useState<AdVersion[]>(initialVersions);
  const [renders, setRenders] = useState<AdRender[]>(initialRenders);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    initialVersions[initialVersions.length - 1]?.id ?? null
  );
  const [iterating, setIterating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [generatingMore, setGeneratingMore] = useState(false);
  const [fanningOut, setFanningOut] = useState(false);

  const approvedVersion = useMemo(
    () =>
      project.approved_version_id
        ? versions.find((v) => v.id === project.approved_version_id) ?? null
        : null,
    [versions, project.approved_version_id]
  );

  const fanOutRenderCount = useMemo(
    () => renders.filter((r) => r.aspect_ratio !== project.master_aspect_ratio).length,
    [renders, project.master_aspect_ratio]
  );

  const selected = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) ?? null,
    [versions, selectedVersionId]
  );

  async function iterate(feedback: string, refPaths: string[], variations: number) {
    if (!selected || iterating) return;
    setIterating(true);
    toast.loading('Refining prompt…', { id: 'iter' });

    try {
      const res = await fetch(`/api/projects/${project.id}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parent_version_id: selected.id,
          feedback,
          ad_reference_paths: refPaths,
          num_variations: variations,
        }),
      });
      if (!res.ok || !res.body) {
        throw new Error(await res.text());
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let event = 'message';
          let data = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7).trim();
            else if (line.startsWith('data: ')) data += line.slice(6);
          }
          if (!data) continue;
          try {
            const payload = JSON.parse(data);
            if (event === 'status') {
              toast.loading(stageLabel(payload.stage), { id: 'iter' });
            } else if (event === 'done') {
              const newVersions = (payload.versions as AdVersion[]) ?? [];
              if (newVersions.length > 0) {
                setVersions((prev) => [...prev, ...newVersions]);
                setSelectedVersionId(newVersions[0].id);
                const n = newVersions.length;
                toast.success(
                  n === 1
                    ? `Version ${newVersions[0].version_number} ready`
                    : `Version ${newVersions[0].version_number} ready (${n} variations)`,
                  { id: 'iter' }
                );
              }
            } else if (event === 'error') {
              toast.error(payload.message || 'Failed', { id: 'iter' });
            }
          } catch {
            // ignore
          }
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed', { id: 'iter' });
    } finally {
      setIterating(false);
    }
  }

  async function rate(thumbsUp: boolean, note: string | null) {
    if (!selected) return;
    const res = await fetch(`/api/projects/${project.id}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        version_id: selected.id,
        thumbs_up: thumbsUp,
        note,
      }),
    });
    if (!res.ok) {
      toast.error('Failed to save feedback');
      return;
    }
    const { learning_added, version } = (await res.json()) as {
      learning_added: string | null;
      version: AdVersion;
    };
    setVersions((prev) => prev.map((v) => (v.id === version.id ? version : v)));
    if (learning_added) {
      toast.success(`Memory updated: ${learning_added}`);
    } else {
      toast.success(thumbsUp ? 'Thumbs up saved' : 'Thumbs down saved');
    }
  }

  async function approve() {
    if (!selected || approving) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version_id: selected.id }),
      });
      if (!res.ok) throw new Error(await res.text());
      const { project: updated } = (await res.json()) as { project: AdProject };
      setProject(updated);
      // Reflect the master entry in the renders panel optimistically.
      if (selected.image_storage_path) {
        setRenders((prev) => {
          const without = prev.filter(
            (r) => r.aspect_ratio !== selected.aspect_ratio
          );
          return [
            ...without,
            {
              id: `master-${selected.id}`,
              project_id: project.id,
              source_version_id: selected.id,
              aspect_ratio: selected.aspect_ratio,
              width: selected.width ?? 0,
              height: selected.height ?? 0,
              storage_path: selected.image_storage_path!,
              thumbnail_path: null,
              fal_request_id: null,
              status: 'completed',
              error: null,
              created_at: new Date().toISOString(),
            } as AdRender,
          ];
        });
      }
      toast.success('Approved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setApproving(false);
    }
  }

  async function moreLikeThis(count: number) {
    if (generatingMore || !project.approved_version_id) return;
    setGeneratingMore(true);
    toast.loading(`Generating ${count} more…`, { id: 'mlt' });
    try {
      const res = await fetch(`/api/projects/${project.id}/more-like-this`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ count }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let event = 'message';
          let data = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event: ')) event = line.slice(7).trim();
            else if (line.startsWith('data: ')) data += line.slice(6);
          }
          if (!data) continue;
          try {
            const payload = JSON.parse(data);
            if (event === 'status') {
              const stage = payload.stage as string;
              const label =
                stage === 'preparing'
                  ? 'Preparing…'
                  : stage === 'generating_image'
                  ? `Generating ${count} images…`
                  : stage === 'saving'
                  ? 'Saving…'
                  : 'Working…';
              toast.loading(label, { id: 'mlt' });
            } else if (event === 'done') {
              const newVersions = (payload.versions as AdVersion[]) ?? [];
              if (newVersions.length > 0) {
                setVersions((prev) => [...prev, ...newVersions]);
                setSelectedVersionId(newVersions[0].id);
                toast.success(`${newVersions.length} new variation${newVersions.length === 1 ? '' : 's'} ready`, { id: 'mlt' });
              }
            } else if (event === 'error') {
              toast.error(payload.message || 'Failed', { id: 'mlt' });
            }
          } catch {
            // ignore
          }
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed', { id: 'mlt' });
    } finally {
      setGeneratingMore(false);
    }
  }

  async function fanOut() {
    if (fanningOut || !project.approved_version_id) return;
    setFanningOut(true);
    toast.loading('Generating other aspect ratios… (~30–90s)', { id: 'fanout' });
    try {
      const res = await fetch(`/api/projects/${project.id}/fan-out`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error(await res.text());
      const { renders: newRenders } = (await res.json()) as { renders: AdRender[] };
      setRenders(newRenders);
      const failed = newRenders.filter((r) => r.status === 'failed').length;
      if (failed > 0) {
        toast.warning(`Done — ${failed} ratio(s) failed. See the renders panel.`, { id: 'fanout' });
      } else {
        toast.success('All sizes generated', { id: 'fanout' });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Fan-out failed', { id: 'fanout' });
    } finally {
      setFanningOut(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_280px] gap-4">
      {/* Left: brief panel */}
      <div className="space-y-4 lg:order-1 order-2">
        <Card>
          <CardContent className="space-y-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-txt-tertiary mb-1">
                Master format
              </p>
              <Badge variant="info">
                {project.master_aspect_ratio} — {ASPECT_LABELS[project.master_aspect_ratio]}
              </Badge>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-txt-tertiary mb-1">
                Brief
              </p>
              <p className="text-xs text-txt-secondary whitespace-pre-wrap">
                {project.brief}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-txt-tertiary mb-1">
                Status
              </p>
              <Badge variant={project.status === 'approved' ? 'success' : 'default'}>
                {project.status}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {project.status === 'approved' && approvedVersion && (
          <PostApprovalPanel
            approvedVersion={approvedVersion}
            onMoreLikeThis={moreLikeThis}
            onFanOut={fanOut}
            generatingMore={generatingMore}
            fanningOut={fanningOut}
            hasFanOutRenders={fanOutRenderCount > 0}
          />
        )}

        {project.status === 'approved' && renders.length > 0 && (
          <RendersPanel renders={renders} />
        )}
      </div>

      {/* Center: current image + feedback */}
      <div className="space-y-4 lg:order-2 order-1">
        <CurrentImage
          version={selected}
          projectId={project.id}
          onUpscaled={(next) =>
            setVersions((prev) => prev.map((v) => (v.id === next.id ? next : v)))
          }
        />
        <FeedbackBox
          disabled={iterating}
          version={selected}
          onIterate={iterate}
          onRate={rate}
          onApprove={approve}
          approving={approving}
          approved={project.status === 'approved'}
        />
        {selected?.enhanced_prompt && (
          <Card>
            <CardContent>
              <p className="text-[10px] uppercase tracking-wider text-txt-tertiary mb-2">
                Enhanced prompt (v{selected.version_number})
              </p>
              <p className="text-xs text-txt-secondary whitespace-pre-wrap leading-relaxed">
                {selected.enhanced_prompt}
              </p>
              {selected.user_feedback && (
                <>
                  <div className="my-3 border-t border-border" />
                  <p className="text-[10px] uppercase tracking-wider text-txt-tertiary mb-2">
                    Your feedback for this version
                  </p>
                  <p className="text-xs text-txt-secondary whitespace-pre-wrap">
                    {selected.user_feedback}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: version tree */}
      <div className="lg:order-3 order-3">
        <VersionTree
          versions={versions}
          selectedId={selectedVersionId}
          onSelect={setSelectedVersionId}
          approvedId={project.approved_version_id}
        />
      </div>
    </div>
  );
}

function stageLabel(stage: string): string {
  switch (stage) {
    case 'refining_prompt':
      return 'Refining prompt with feedback…';
    case 'preparing_anchor':
      return 'Preparing source image…';
    case 'generating_image':
      return 'Generating new version (5–30s)…';
    case 'saving':
      return 'Saving…';
    default:
      return 'Working…';
  }
}
