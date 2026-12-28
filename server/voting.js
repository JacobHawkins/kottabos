import { randomInt } from 'node:crypto';

// Draw without replacement. At the boundary, exclude the last draw once.
export function shuffleBag(choices, pick = randomInt) {
  let bag = [], previous;
  return () => {
    if (!bag.length) {
      bag = [...choices];
      const index = bag.indexOf(previous);
      if (index >= 0) [bag[index], bag[0]] = [bag[0], previous];
    }
    const offset = bag.length > 1 && bag[0] === previous ? 1 : 0;
    previous = bag.splice(offset + pick(bag.length - offset), 1)[0];
    return previous;
  };
}

export function winningChoice(players, choices, pick = randomInt) {
  const counts = new Map(choices.map(choice => [choice, 0]));
  for (const { vote } of players) {
    if (counts.has(vote)) counts.set(vote, counts.get(vote) + 1);
  }
  const most = Math.max(...counts.values());
  if (!most) return null;
  const leaders = choices.filter(choice => counts.get(choice) === most);
  return leaders[pick(leaders.length)];
}
