'use client';

import { useState } from 'react';
import { ThumbsUp, ThumbsDown, Sparkles, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { AdVersion } from '@/lib/types';
import { AdRefPicker } from './ad-ref-picker';

interface Props {
  disabled: boolean;
  version: AdVersion | null;
  onIterate: (feedback: string, refPaths: string[], variations: number) => void;
  onRate: (thumbsUp: boolean, note: string | null) => void;
  onApprove: () => void;
  approving: boolean;
  approved: boolean;
}

export function FeedbackBox({
  disabled,
  version,
  onIterate,
  onRate,
  onApprove,
  approving,
  approved,
}: Props) {
  const [feedback, setFeedback] = useState('');
  const [refPaths, setRefPaths] = useState<string[]>([]);
  const [variations, setVariations] = useState(1);

  function submit() {
    const trimmed = feedback.trim();
    if (!trimmed) return;
    onIterate(trimmed, refPaths, variations);
    setFeedback('');
    setRefPaths([]);
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <Textarea
          rows={3}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Tell the model what to change. e.g. 'Make the cup ceramic, add steam, warmer light, move the product right.' (⌘/Ctrl+Enter to submit)"
          disabled={disabled || !version}
        />
        <div>
          <p className="text-xs text-txt-tertiary mb-1.5">
            Reference images (optional, inspiration only — not copied)
          </p>
          <AdRefPicker
            paths={refPaths}
            onChange={setRefPaths}
            max={4}
            disabled={disabled || !version}
            compact
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-txt-tertiary mr-1">Variations</span>
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setVariations(n)}
              disabled={disabled || !version}
              className={`px-2 py-0.5 rounded text-xs border transition-colors disabled:opacity-50 ${
                variations === n
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:border-primary/40'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || !version}
              leftIcon={<ThumbsUp className="h-4 w-4" />}
              onClick={() => onRate(true, feedback.trim() || null)}
            >
              Like
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || !version}
              leftIcon={<ThumbsDown className="h-4 w-4" />}
              onClick={() => onRate(false, feedback.trim() || null)}
            >
              Dislike
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={disabled || !version || !feedback.trim()}
              leftIcon={<Sparkles className="h-4 w-4" />}
              onClick={submit}
              loading={disabled}
            >
              Iterate
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!version || approving}
              loading={approving}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={onApprove}
            >
              {approved ? 'Approve this instead' : 'Approve'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
