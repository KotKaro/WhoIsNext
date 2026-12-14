import { useId, useState } from 'react';
import type { ReleaseRecord } from '../../api/types';
import { text } from '../../text';
import styles from './team.module.css';
import { dayOf } from './weeks';

const recentReleases = 8;

// The latest releases first; older ones on request, and they stay shown through refreshes.
export function ReleaseHistoryCard({ history }: { history: ReleaseRecord[] }) {
  const [showingAll, setShowingAll] = useState(false);
  const titleId = useId();
  const shown = showingAll ? history : history.slice(0, recentReleases);
  return (
    <div className="card">
      <h2 id={titleId}>{text.releases.historyTitle}</h2>
      {history.length === 0
        ? <p className="muted">{text.releases.noneYet}</p>
        : (
          <table aria-labelledby={titleId}>
            <thead>
              <tr>
                <th>{text.releases.date}</th>
                <th>{text.releases.releasedBy}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((release, index) => (
                // Counted from the oldest, so a new release does not shift the keys of the others.
                <tr key={history.length - index}>
                  <td className={`muted ${styles.dates}`}>{dayOf(release.date)}</td>
                  <td>
                    <div className={styles.name}>{release.name}</div>
                    {release.insteadOf && <div className="muted small">{text.history.insteadOf(release.insteadOf)}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      {!showingAll && history.length > recentReleases && (
        <div className="actions">
          <button type="button" onClick={() => setShowingAll(true)}>{text.releases.showAll(history.length)}</button>
        </div>
      )}
    </div>
  );
}
