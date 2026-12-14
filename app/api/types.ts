// What the Worker (src/worker.js, src/rotation.js) sends back for a team.
export interface Week {
  start: string;
  number: number;
}

export interface QueuedPerson {
  name: string;
  week: Week;
  turns: number;
}

export interface WeekRecord {
  week: Week;
  name: string;
  insteadOf?: string;
}

export interface ReleaseQueuedPerson {
  name: string;
  turns: number;
}

export interface ReleaseRecord {
  date: string;
  name: string;
  insteadOf?: string;
}

// The first in the queue does the next release; `insteadOf` is who was due for it.
export interface ReleasesView {
  queue: ReleaseQueuedPerson[];
  insteadOf?: string;
  history: ReleaseRecord[];
}

export interface TeamView {
  id: string;
  queue: QueuedPerson[];
  history: WeekRecord[];
  releases: ReleasesView;
}
