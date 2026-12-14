import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  changeQueue,
  changeReleaseOrder,
  cleanNames,
  mondayOf,
  recordRelease,
  startTeam,
  takeReleaseTurn,
  takeTurn,
  todayIn,
  viewOf,
  weekOf,
} from '../src/rotation.js';

const releaseNames = (team) => viewOf(team, '2026-11-23').releases.queue.map(({ name }) => name);

describe('mondayOf', () => {
  it('Sunday belongs to the week that started the Monday before', () => {
    // Act
    const monday = mondayOf('2026-11-29');

    // Assert
    assert.equal(monday, '2026-11-23');
  });

  it('a Monday is its own week start', () => {
    // Act
    const monday = mondayOf('2026-11-23');

    // Assert
    assert.equal(monday, '2026-11-23');
  });
});

describe('todayIn', () => {
  it('half past midnight on Monday in Warsaw is Monday, though still Sunday in UTC', () => {
    // Act
    const today = todayIn('Europe/Warsaw', new Date('2026-11-22T23:30:00Z'));

    // Assert
    assert.equal(today, '2026-11-23');
  });
});

describe('weekOf', () => {
  it('numbers weeks as ISO 8601 does', () => {
    // Act
    const weeks = ['2026-11-23', '2025-12-29', '2026-12-28', '2027-01-04'].map((monday) => weekOf(monday).number);

    // Assert
    assert.deepEqual(weeks, [48, 1, 53, 1]);
  });
});

describe('viewOf', () => {
  it('new team: the first name presents this week, the others follow week by week', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const view = viewOf(team, '2026-11-23');

    // Assert
    assert.deepEqual(view.queue, [
      { name: 'Anna', week: { start: '2026-11-23', number: 48 }, turns: 1 },
      { name: 'Bartek', week: { start: '2026-11-30', number: 49 }, turns: 0 },
      { name: 'Celina', week: { start: '2026-12-07', number: 50 }, turns: 0 },
    ]);
  });

  it('five weeks in: the queue has moved on and counts every week so far', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-02');

    // Act
    const view = viewOf(team, '2026-11-30');

    // Assert
    assert.deepEqual(view.queue.map(({ name, turns }) => [name, turns]), [['Bartek', 2], ['Celina', 1], ['Anna', 2]]);
  });

  it('history lists every week, newest first, with who presented', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek'], '2026-11-09');

    // Act
    const view = viewOf(team, '2026-11-23');

    // Assert
    assert.deepEqual(view.history, [
      { week: { start: '2026-11-23', number: 48 }, name: 'Anna' },
      { week: { start: '2026-11-16', number: 47 }, name: 'Bartek' },
      { week: { start: '2026-11-09', number: 46 }, name: 'Anna' },
    ]);
  });
});

describe('changeQueue', () => {
  it('the first name of the new queue presents this week, and past weeks keep who presented', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-02');

    // Act
    const changed = changeQueue(team, ['Celina', 'Dawid', 'Anna'], '2026-11-16');

    // Assert
    const view = viewOf(changed, '2026-11-16');
    assert.deepEqual(view.history.map(({ name }) => name), ['Celina', 'Bartek', 'Anna']);
  });

  it('a newcomer starts at zero, people still in the queue keep their count, someone removed is left out', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-02');

    // Act
    const changed = changeQueue(team, ['Celina', 'Dawid', 'Anna'], '2026-11-16');

    // Assert
    const view = viewOf(changed, '2026-11-16');
    assert.deepEqual(view.queue.map(({ name, turns }) => [name, turns]), [['Celina', 1], ['Dawid', 0], ['Anna', 1]]);
  });

  it('a second change in the same week replaces the first one', () => {
    // Arrange
    const team = changeQueue(startTeam(['Anna', 'Bartek'], '2026-11-02'), ['Bartek', 'Anna'], '2026-11-16');

    // Act
    const changed = changeQueue(team, ['Anna', 'Bartek'], '2026-11-16');

    // Assert
    assert.deepEqual(changed.queues.map(({ from }) => from), ['2026-11-02', '2026-11-16']);
  });

  it('weeks after a change rotate through the new queue', () => {
    // Arrange
    const team = changeQueue(startTeam(['Anna', 'Bartek'], '2026-11-02'), ['Celina', 'Anna'], '2026-11-16');

    // Act
    const view = viewOf(team, '2026-11-30');

    // Assert
    assert.deepEqual(view.history.map(({ name }) => name), ['Celina', 'Anna', 'Celina', 'Bartek', 'Anna']);
  });
});

describe('takeTurn', () => {
  it('the person presents this week and whoever was due takes their turn, nobody else moves', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina', 'Dawid'], '2026-11-23');

    // Act
    const { team: changed } = takeTurn(team, 'Celina', '2026-11-23');

    // Assert
    assert.deepEqual(viewOf(changed, '2026-11-23').queue.map(({ name }) => name), ['Celina', 'Bartek', 'Anna', 'Dawid']);
  });

  it('this week shows who presents instead of whom', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-16');

    // Act
    const { team: changed } = takeTurn(team, 'Anna', '2026-11-23');

    // Assert
    assert.deepEqual(viewOf(changed, '2026-11-23').history[0], {
      week: { start: '2026-11-23', number: 48 },
      name: 'Anna',
      insteadOf: 'Bartek',
    });
  });

  it('a team started this week still shows who presents instead of whom', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const { team: changed } = takeTurn(team, 'Celina', '2026-11-23');

    // Assert
    assert.equal(viewOf(changed, '2026-11-23').history[0].insteadOf, 'Anna');
  });

  it('two takeovers in one week name who was due before both', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-16');
    const { team: taken } = takeTurn(team, 'Celina', '2026-11-23');

    // Act
    const { team: takenAgain } = takeTurn(taken, 'Anna', '2026-11-23');

    // Assert
    assert.equal(viewOf(takenAgain, '2026-11-23').history[0].insteadOf, 'Bartek');
  });

  it('the person who was due taking it back restores the queue', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina', 'Dawid'], '2026-11-16');
    const { team: taken } = takeTurn(team, 'Dawid', '2026-11-23');

    // Act
    const { team: takenBack } = takeTurn(taken, 'Bartek', '2026-11-23');

    // Assert
    const view = viewOf(takenBack, '2026-11-23');
    assert.deepEqual(view.queue.map(({ name }) => name), ['Bartek', 'Celina', 'Dawid', 'Anna']);
    assert.equal(view.history[0].insteadOf, undefined);
  });

  it('the person already presenting changes nothing', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek'], '2026-11-23');

    // Act
    const result = takeTurn(team, 'Anna', '2026-11-23');

    // Assert
    assert.equal(result.team, team);
  });

  it('someone no longer in the queue is refused', () => {
    // Act
    const result = takeTurn(startTeam(['Anna', 'Bartek'], '2026-11-23'), 'Celina', '2026-11-23');

    // Assert
    assert.deepEqual(result, { problem: '"Celina" is not in the queue any more.' });
  });
});

describe('releases', () => {
  it('new team: the release order starts as the team was typed, and the weeks going by leave it alone', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-02');

    // Act
    const view = viewOf(team, '2026-11-23');

    // Assert
    assert.deepEqual(view.releases, {
      queue: [{ name: 'Anna', turns: 0 }, { name: 'Bartek', turns: 0 }, { name: 'Celina', turns: 0 }],
      history: [],
    });
  });

  it('a team made before releases starts them in the order its queue was last saved', () => {
    // Arrange
    const team = { queues: [{ from: '2026-11-02', names: ['Anna', 'Bartek'] }, { from: '2026-11-16', names: ['Celina', 'Anna'] }] };

    // Act
    const names = releaseNames(team);

    // Assert
    assert.deepEqual(names, ['Celina', 'Anna']);
  });

  it('a release done moves the order on and is counted for who released', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const { team: released } = recordRelease(team, 'Anna', '2026-11-25');

    // Assert
    const { releases } = viewOf(released, '2026-11-23');
    assert.deepEqual(releases.queue, [
      { name: 'Bartek', turns: 0 }, { name: 'Celina', turns: 0 }, { name: 'Anna', turns: 1 },
    ]);
    assert.deepEqual(releases.history, [{ date: '2026-11-25', name: 'Anna' }]);
  });

  it('history lists releases newest first', () => {
    // Arrange
    const { team: first } = recordRelease(startTeam(['Anna', 'Bartek'], '2026-11-23'), 'Anna', '2026-11-24');

    // Act
    const { team: second } = recordRelease(first, 'Bartek', '2026-11-26');

    // Assert
    assert.deepEqual(viewOf(second, '2026-11-23').releases.history.map(({ name }) => name), ['Bartek', 'Anna']);
  });

  it('a release said to be done by someone who is not next is refused, so it is not recorded twice', () => {
    // Arrange
    const { team } = recordRelease(startTeam(['Anna', 'Bartek'], '2026-11-23'), 'Anna', '2026-11-25');

    // Act
    const result = recordRelease(team, 'Anna', '2026-11-25');

    // Assert
    assert.deepEqual(result, { problem: 'The next release is Bartek\'s now.' });
  });

  it('taking the next release swaps with whoever was due, and the release says instead of whom', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina', 'Dawid'], '2026-11-23');
    const { team: taken } = takeReleaseTurn(team, 'Celina');

    // Act
    const { team: released } = recordRelease(taken, 'Celina', '2026-11-25');

    // Assert
    assert.equal(viewOf(taken, '2026-11-23').releases.insteadOf, 'Anna');
    assert.deepEqual(releaseNames(released), ['Bartek', 'Anna', 'Dawid', 'Celina']);
    assert.deepEqual(viewOf(released, '2026-11-23').releases.history, [
      { date: '2026-11-25', name: 'Celina', insteadOf: 'Anna' },
    ]);
  });

  it('taking the next release leaves the weekly queue alone', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const { team: taken } = takeReleaseTurn(team, 'Celina');

    // Assert
    assert.equal(taken.queues, team.queues);
  });

  it('the person already doing the next release changes nothing', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek'], '2026-11-23');

    // Act
    const result = takeReleaseTurn(team, 'Anna');

    // Assert
    assert.equal(result.team, team);
  });

  it('someone no longer in the team cannot take the next release', () => {
    // Act
    const result = takeReleaseTurn(startTeam(['Anna', 'Bartek'], '2026-11-23'), 'Celina');

    // Assert
    assert.deepEqual(result, { problem: '"Celina" is not in the queue any more.' });
  });

  it('a new release order leaves the weekly queue alone while the people stay the same', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const changed = changeReleaseOrder(team, ['Celina', 'Anna', 'Bartek'], '2026-11-23');

    // Assert
    assert.deepEqual(releaseNames(changed), ['Celina', 'Anna', 'Bartek']);
    assert.equal(changed.queues, team.queues);
  });

  it('people added to the release order join the end of the weekly queue, people removed leave it', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-16');

    // Act
    const changed = changeReleaseOrder(team, ['Dawid', 'Celina', 'Anna'], '2026-11-23');

    // Assert
    assert.deepEqual(viewOf(changed, '2026-11-23').queue.map(({ name }) => name), ['Celina', 'Anna', 'Dawid']);
  });

  it('people added to the weekly queue join the end of the release order, people removed leave it', () => {
    // Arrange
    const team = changeReleaseOrder(startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23'), ['Celina', 'Bartek', 'Anna'], '2026-11-23');

    // Act
    const changed = changeQueue(team, ['Anna', 'Dawid', 'Celina'], '2026-11-23');

    // Assert
    assert.deepEqual(releaseNames(changed), ['Celina', 'Anna', 'Dawid']);
  });

  it('reordering the weekly queue leaves the release order alone', () => {
    // Arrange
    const team = startTeam(['Anna', 'Bartek', 'Celina'], '2026-11-23');

    // Act
    const changed = changeQueue(team, ['Celina', 'Bartek', 'Anna'], '2026-11-23');

    // Assert
    assert.deepEqual(releaseNames(changed), ['Anna', 'Bartek', 'Celina']);
  });

  it('a team made before releases keeps its release order once the weekly queue changes', () => {
    // Arrange
    const team = { queues: [{ from: '2026-11-16', names: ['Anna', 'Bartek', 'Celina'] }] };

    // Act
    const changed = changeQueue(team, ['Bartek', 'Celina', 'Anna'], '2026-11-23');

    // Assert
    assert.deepEqual(releaseNames(changed), ['Anna', 'Bartek', 'Celina']);
  });
});

describe('cleanNames', () => {
  it('trims names and drops empty lines', () => {
    // Act
    const result = cleanNames(['  Anna ', '', '   ', 'Bartek']);

    // Assert
    assert.deepEqual(result, { names: ['Anna', 'Bartek'] });
  });

  it('the same name twice, in any case, is refused', () => {
    // Act
    const result = cleanNames(['Anna', 'ANNA']);

    // Assert
    assert.deepEqual(result, { problem: '"ANNA" is on the list twice.' });
  });

  it('no names is refused', () => {
    // Act
    const result = cleanNames(['', ' ']);

    // Assert
    assert.deepEqual(result, { problem: 'Add at least one name.' });
  });

  it('a name over 40 characters is refused', () => {
    // Act
    const result = cleanNames(['A'.repeat(41)]);

    // Assert
    assert.ok(result.problem.endsWith('is longer than 40 characters.'));
  });

  it('anything but a list of text is refused', () => {
    // Act
    const results = [undefined, 'Anna', [1]].map(cleanNames);

    // Assert
    assert.ok(results.every(({ problem }) => problem === 'Names must be a list of text.'));
  });
});
