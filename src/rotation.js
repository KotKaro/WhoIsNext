// A team is a list of queues, oldest first: { queues: [{ from: '2026-11-23', names: ['Anna', 'Bartek'] }] }.
// Each week from a queue's Monday on, the next name presents, until a newer queue takes over.
// Changing the queue adds a queue from this week, so past weeks keep who actually presented;
// it also notes who was due that week (`due`), for "Celina, instead of Anna".
//
// The same people take turns at releases, in an order of their own that moves on with each release, not each week:
// { releases: { names: ['Celina', 'Bartek', 'Anna'], done: [{ date: '2026-11-25', name: 'Anna' }], due: 'Bartek' } }.
// The first name does the next release; `due` is who was first when the last release was done, for "instead of".
// Teams made before releases have no `releases` yet: they start in the order the weekly queue was last saved.

export const maxNames = 50;
export const maxNameLength = 40;

const dayInMilliseconds = 24 * 60 * 60 * 1000;
const weekInMilliseconds = 7 * dayInMilliseconds;

const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time) => new Date(time).toISOString().slice(0, 10);

export function todayIn(timeZone, now) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(now);
}

export function mondayOf(date) {
  const time = toTime(date);
  const daysSinceMonday = (new Date(time).getUTCDay() + 6) % 7;
  return toDate(time - daysSinceMonday * dayInMilliseconds);
}

export function weekOf(monday) {
  const thursday = toTime(monday) + 3 * dayInMilliseconds;
  const januaryFirst = Date.UTC(new Date(thursday).getUTCFullYear(), 0, 1);
  return { start: monday, number: Math.floor((thursday - januaryFirst) / weekInMilliseconds) + 1 };
}

const addWeeks = (monday, weeks) => toDate(toTime(monday) + weeks * weekInMilliseconds);
const weeksBetween = (fromMonday, toMonday) => Math.round((toTime(toMonday) - toTime(fromMonday)) / weekInMilliseconds);

const activeQueue = (queues, monday) => queues.findLast((candidate) => candidate.from <= monday) ?? queues[0];

// The names in order from the given week on: the first one presents that week.
function queueOn(queues, monday) {
  const queue = activeQueue(queues, monday);
  const position = Math.max(0, weeksBetween(queue.from, monday)) % queue.names.length;
  return queue.names.map((_, offset) => queue.names[(position + offset) % queue.names.length]);
}

// A week whose queue was changed that week says who was due before the change.
function recordOf(queues, monday) {
  const queue = activeQueue(queues, monday);
  const name = queueOn(queues, monday)[0];
  const due = queue.from === monday ? queue.due : undefined;
  return due && due !== name ? { week: weekOf(monday), name, insteadOf: due } : { week: weekOf(monday), name };
}

const releasesOf = (team) => team.releases ?? { names: team.queues.at(-1).names, done: [] };

const sameOrder = (names, others) => names.length === others.length && names.every((name, index) => name === others[index]);

// The order as it was, without people who left and with newcomers at the end.
function withPeopleOf(order, names) {
  const kept = order.filter((name) => names.includes(name));
  return [...kept, ...names.filter((name) => !kept.includes(name))];
}

function queuesWith(queues, names, monday) {
  const thisWeek = recordOf(queues, monday);
  return [
    ...queues.filter((queue) => queue.from < monday),
    { from: monday, names, due: thisWeek.insteadOf ?? thisWeek.name },
  ];
}

// Who was first before the order changed is kept until the next release, for "instead of".
function releasesWith(releases, names) {
  if (sameOrder(releases.names, names)) {
    return releases;
  }
  return { ...releases, names, due: releases.due ?? releases.names[0] };
}

// The person goes first and whoever was first takes their place; nobody else moves.
function swapToFront(names, name) {
  const position = names.indexOf(name);
  if (position === -1) {
    return { problem: `"${name}" is not in the queue any more.` };
  }
  const swapped = [...names];
  [swapped[0], swapped[position]] = [swapped[position], swapped[0]];
  return { names: swapped, moved: position > 0 };
}

function countTurns(records) {
  const turns = new Map();
  for (const record of records) {
    turns.set(record.name, (turns.get(record.name) ?? 0) + 1);
  }
  return turns;
}

export function startTeam(names, monday) {
  return { queues: [{ from: monday, names }], releases: { names, done: [] } };
}

// The new names are in order from this week on: the first one presents this week.
// A change replaces any earlier change this week, so it carries over who was due before them.
// Newcomers join the end of the release order and people removed leave it.
export function changeQueue(team, names, monday) {
  const releases = releasesOf(team);
  return {
    ...team,
    queues: queuesWith(team.queues, names, monday),
    releases: releasesWith(releases, withPeopleOf(releases.names, names)),
  };
}

// The person presents this week and whoever was presenting takes their turn; nobody else moves.
export function takeTurn(team, name, monday) {
  const { names, moved, problem } = swapToFront(queueOn(team.queues, monday), name);
  if (problem) {
    return { problem };
  }
  return { team: moved ? changeQueue(team, names, monday) : team };
}

// The new names are the release order from now on: the first one does the next release.
// Newcomers join the end of the weekly queue and people removed leave it.
export function changeReleaseOrder(team, names, monday) {
  const thisWeek = queueOn(team.queues, monday);
  const weekly = withPeopleOf(thisWeek, names);
  return {
    ...team,
    queues: sameOrder(thisWeek, weekly) ? team.queues : queuesWith(team.queues, weekly, monday),
    releases: releasesWith(releasesOf(team), names),
  };
}

// The person does the next release and whoever was due takes their place; nobody else moves.
export function takeReleaseTurn(team, name) {
  const releases = releasesOf(team);
  const { names, moved, problem } = swapToFront(releases.names, name);
  if (problem) {
    return { problem };
  }
  return { team: moved ? { ...team, releases: releasesWith(releases, names) } : team };
}

// The first in the release order has released today and goes to the end; the next one does the next release.
// The caller says who released, so two people pressing at once record one release, not two.
export function recordRelease(team, name, today) {
  const { names, done, due } = releasesOf(team);
  if (names[0] !== name) {
    return { problem: `The next release is ${names[0]}'s now.` };
  }
  const release = due && due !== name ? { date: today, name, insteadOf: due } : { date: today, name };
  return { team: { ...team, releases: { names: [...names.slice(1), name], done: [...done, release] } } };
}

export function viewOf(team, monday) {
  const history = [];
  for (let week = team.queues[0].from; week <= monday; week = addWeeks(week, 1)) {
    history.push(recordOf(team.queues, week));
  }
  history.reverse();
  const turns = countTurns(history);

  return {
    queue: queueOn(team.queues, monday).map((name, offset) => (
      { name, week: weekOf(addWeeks(monday, offset)), turns: turns.get(name) ?? 0 }
    )),
    history,
    releases: releasesViewOf(releasesOf(team)),
  };
}

function releasesViewOf({ names, done, due }) {
  const turns = countTurns(done);
  return {
    queue: names.map((name) => ({ name, turns: turns.get(name) ?? 0 })),
    ...(due && due !== names[0] ? { insteadOf: due } : {}),
    history: done.toReversed(),
  };
}

export function cleanNames(value) {
  if (!Array.isArray(value) || value.some((name) => typeof name !== 'string')) {
    return { problem: 'Names must be a list of text.' };
  }

  const names = value.map((name) => name.trim()).filter((name) => name.length > 0);
  if (names.length === 0) {
    return { problem: 'Add at least one name.' };
  }
  if (names.length > maxNames) {
    return { problem: `At most ${maxNames} names.` };
  }

  const tooLong = names.find((name) => name.length > maxNameLength);
  if (tooLong) {
    return { problem: `"${tooLong}" is longer than ${maxNameLength} characters.` };
  }

  const seen = new Set();
  for (const name of names) {
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) {
      return { problem: `"${name}" is on the list twice.` };
    }
    seen.add(key);
  }

  return { names };
}
