import { useId, useState } from 'react';
import { useTakeReleaseTurn } from '../../api/teams';
import type { ReleaseQueuedPerson, ReleasesView } from '../../api/types';
import { confirmAction } from '../../platform/dialogs';
import { text } from '../../text';
import { EditPeopleForm } from './EditPeopleForm';
import styles from './team.module.css';

interface ReleaseQueueCardProps {
  teamId: string;
  releases: ReleasesView;
}

export function ReleaseQueueCard({ teamId, releases }: ReleaseQueueCardProps) {
  const [editing, setEditing] = useState(false);
  const takeTurn = useTakeReleaseTurn(teamId);
  const titleId = useId();
  const current = releases.queue[0];

  function onTakeTurn(person: ReleaseQueuedPerson) {
    if (!current) return;
    if (!confirmAction(text.releases.confirmTurn(person.name, current.name))) return;
    takeTurn.mutate(person.name);
  }

  return (
    <div className="card">
      <h2 id={titleId}>{text.releases.queueTitle}</h2>
      <table aria-labelledby={titleId}>
        <thead>
          <tr>
            <th>{text.queue.name}</th>
            <th className={styles.number}>{text.releases.times}</th>
            <th aria-label={text.queue.turn}></th>
          </tr>
        </thead>
        <tbody>
          {releases.queue.map((person, offset) => (
            <ReleaseQueueRow key={person.name} person={person} isCurrent={offset === 0} onTakeTurn={onTakeTurn} />
          ))}
        </tbody>
      </table>
      <p className="muted small">{text.releases.timesHint}</p>
      {takeTurn.error && <p className="error" role="alert">{takeTurn.error.message}</p>}
      {editing
        ? (
          <EditPeopleForm
            teamId={teamId}
            queue="releases"
            legend={text.releases.editLegend}
            names={releases.queue.map((person) => person.name)}
            onClose={() => setEditing(false)}
          />
        )
        : (
          <div className="actions">
            <button type="button" onClick={() => setEditing(true)}>{text.releases.edit}</button>
          </div>
        )}
    </div>
  );
}

interface ReleaseQueueRowProps {
  person: ReleaseQueuedPerson;
  isCurrent: boolean;
  onTakeTurn: (person: ReleaseQueuedPerson) => void;
}

function ReleaseQueueRow({ person, isCurrent, onTakeTurn }: ReleaseQueueRowProps) {
  return (
    <tr className={isCurrent ? styles.current : undefined}>
      <td>
        <div className={styles.name}>{person.name}</div>
        {isCurrent && <div className="muted small">{text.releases.next}</div>}
      </td>
      <td className={styles.number}>{person.turns}</td>
      <td className={styles.action}>
        {isCurrent
          ? <div className={styles.presenting}>{text.releases.upNext}</div>
          : (
            <button type="button" aria-label={text.releases.myTurnLabel(person.name)} onClick={() => onTakeTurn(person)}>
              {text.releases.myTurn}
            </button>
          )}
      </td>
    </tr>
  );
}
