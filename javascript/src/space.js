import { MAX_LENGTH } from './options.js';
import { randomBelow } from './random.js';

const UUID_SPACE = 1n << 122n;

// Interpret the shortest decimal representation of the public option exactly.
function makeQuota(ratio) {
  const [mantissa, exponent = '0'] = String(ratio).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const numerator = BigInt(whole + fraction);
  const denominator = 10n ** BigInt(fraction.length - Number(exponent));
  return n => {
    // A supplied fraction such as 1/3 should permit one final at length 3.
    const nearest = Math.round(n * ratio);
    if (nearest / n === ratio) return nearest;
    return Number(BigInt(n) * numerator / denominator);
  };
}

function transitionsFor(entries, o, blocked) {
  const finals = [...new Set(['', ...entries.map(e => e.f)])];
  return finals.map(prev => {
    const groups = finals.map(() => []);
    for (const { i, f, forms } of entries) {
      if (prev && f && !o.allowConsecutiveFinals) continue;
      if (!blocked(prev, i)) groups[finals.indexOf(f)].push(forms);
    }
    return groups.map((letters, next) => ({
      letters, next, cost: Number(next !== 0), weight: BigInt(letters.length),
    })).filter(group => group.letters.length);
  });
}

// Row b contains counts indexed by preceding final, with at most b finals left.
// When no quota can bind, store just one column for every suffix length.
function counter(groups, o) {
  const quota = makeQuota(o.maxFinalRatio);
  const unlimited = o.maxFinalRatio >= (o.allowConsecutiveFinals ? 1 : 0.5);
  const limit = n => unlimited ? 0 : quota(n);
  const base = [groups.map(() => 1n)];
  const openEnd = n => !o.allowConsecutiveFinals && n % 2 === 1;

  function advance(previous, max, forceOpen) {
    const row = [];
    for (let b = 0; b <= max; b++) {
      const open = previous[Math.min(b, previous.length - 1)];
      const closed = unlimited ? open : previous[b - 1];
      row.push(groups.map(edges => {
        let sum = 0n;
        for (const { next, cost, weight } of edges) {
          const counts = cost ? (forceOpen ? null : closed) : open;
          if (counts) sum += weight * counts[next];
        }
        return sum;
      }));
    }
    return row;
  }

  function build(n) {
    const rows = [base];
    const budget = limit(n);
    for (let left = 1; left <= n; left++) {
      rows.push(advance(rows[left - 1], Math.min(left, budget), left === 1 && openEnd(n)));
    }
    return {
      size: rows[n][budget][0],
      budget,
      suffix(left, remaining, edge) {
        if (left === 1 && openEnd(n) && edge.cost) return 0n;
        const b = unlimited ? 0 : remaining - edge.cost;
        const row = rows[left - 1];
        return b < 0 ? 0n : row[Math.min(b, row.length - 1)][edge.next];
      },
    };
  }

  // For recommendations keep only the last row per possible ending rule.
  function recommend() {
    let any = base;
    let open = base;
    for (let n = 1; n <= MAX_LENGTH; n++) {
      const max = Math.min(n, limit(MAX_LENGTH));
      any = advance(any, max, false);
      if (!o.allowConsecutiveFinals) open = advance(open, max, n === 1);
      if ((openEnd(n) ? open : any)[limit(n)][0] >= UUID_SPACE) return n;
    }
    return null;
  }
  return { build, recommend };
}

export function makeSpace(entries, o, blocked) {
  const groups = transitionsFor(entries, o, blocked);
  const openOnly = groups.length === 1;
  const radix = BigInt(entries.length);
  const { build, recommend } = counter(groups, o);
  const table = openOnly ? null : build(o.length);
  const size = openOnly ? radix ** BigInt(o.length) : table.size;
  if (!size) throw new RangeError('이 설정으로 생성할 수 있는 코드가 없습니다.');

  function unrank(rank) {
    if (rank < 0n || rank >= size) throw new RangeError('순번이 범위를 벗어났습니다.');
    const result = [];
    let prev = 0;
    let budget = table?.budget;
    let place = size;
    for (let left = o.length; left > 0; left--) {
      if (openOnly) place /= radix;
      for (const edge of groups[prev]) {
        const suffixes = openOnly ? place : table.suffix(left, budget, edge);
        const span = edge.weight * suffixes;
        if (rank >= span) {
          rank -= span;
          continue;
        }
        result.push(edge.letters[Number(rank / suffixes)]);
        rank %= suffixes;
        prev = edge.next;
        if (table) budget -= edge.cost;
        break;
      }
    }
    return result;
  }

  function draw() {
    return unrank(randomBelow(size)).map(forms => forms[Number(randomBelow(BigInt(forms.length)))]);
  }

  let metadata;
  function info() {
    if (!metadata) {
      const shift = Math.max(0, size.toString(2).length - 53);
      const entropyBits = shift + Math.log2(Number(size >> BigInt(shift)));
      const recommendedLengthForUUID = openOnly
        ? (radix === 1n ? null : Math.ceil(122 / Math.log2(Number(radix))))
        : recommend();
      metadata = { combinationCount: size.toString(), entropyBits, recommendedLengthForUUID };
    }
    return { ...metadata };
  }
  return { draw, info, unrank };
}
