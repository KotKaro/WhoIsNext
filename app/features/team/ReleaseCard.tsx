import { useId } from 'react';
import { useRecordRelease } from '../../api/teams';
import type { ReleasesView } from '../../api/types';
import { confirmAction } from '../../platform/dialogs';
import { text } from '../../text';
import styles from './team.module.css';

interface ReleaseCardProps {
  teamId: string;
  releases: ReleasesView;
}

export function ReleaseCard({ teamId, releases }: ReleaseCardProps) {
  const recordRelease = useRecordRelease(teamId);
  const labelId = useId();
  const [current, upcoming] = releases.queue;
  if (!current) return null;

  const onReleased = () => {
    const next = upcoming ?? current;
    if (!confirmAction(text.releases.confirmDone(current.name, next.name))) return;
    recordRelease.mutate(current.name);
  };

  return (
    <section className="card" aria-labelledby={labelId}>
      <p id={labelId} className="muted small">{text.releases.next}</p>
      <p className={styles.releaser}>{current.name}</p>
      {releases.insteadOf && <p className="muted">{text.releases.insteadOf(releases.insteadOf)}</p>}
      <p className="muted">
        {upcoming ? text.releases.after(upcoming.name) : text.releases.againAfter(current.name)}
      </p>
      {recordRelease.error && <p className="error" role="alert">{recordRelease.error.message}</p>}
      <div className="actions">
        <button className="primary" type="button" disabled={recordRelease.isPending} onClick={onReleased}>
          {text.releases.done}
        </button>
      </div>
    </section>
  );
}
