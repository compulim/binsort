# `binsort`

A binned insertion-sorted list for high performance UI need.

See [`DESIGN.md`](./DESIGN.md) for details.

## How to use?

```ts
import { getKey, BinSort } from 'binsort';

const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 100 }); // Maximum quorum default to 100.

binSort.add(2);
binSort.add(1);
binSort.delete(2); // true

const bins = binSort.values(); // Live, read-only array of bins, each bin is a live, read-only array of values.

bins; // [[1]]
bins.flat(); // [1]
```

### Equality check

```ts
getKey(binSort.values()); // A new object is returned after any value is added or deleted.
getKey(binSort.values()[0]); // A new object is returned after the bin has changed.
```

### Splitting bins

When number of items are larger than `maxQuorum`, the bin will be split into half:

```ts
const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 2 });

binSort.add(1); // [[1]]
binSort.add(2); // [[1, 2]]
binSort.add(3); // Bin split into half: [[1, 2], [3]]

const parentBinKey = getKey(binSort.values());
const firstBinKey = getKey(binSort.values()[0]);
const secondBinKey = getKey(binSort.values()[1]);

binSort.add(4); // [[1, 2], [3, 4]]

assert.notEqual(parentBinKey, getKey(binSort.values())); // [[1, 2], [3]] -> [[1, 2], [3, 4]].
assert.equal(firstBinKey, getKey(binSort.values()[0])); // [1, 2] -> no change, key stay the same.
assert.notEqual(secondBinKey, getKey(binSort.values()[1])); // [3] -> [3, 4].
```

### Emptying bins

When bins are emptied, it will be removed:

```ts
const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 2 });

binSort.add(1); // [[1]]
binSort.add(2); // [[1, 2]]
binSort.add(3); // [[1, 2], [3]]
binSort.delete(3); // [[1, 2]]
```

### Mapper

```ts
type Entry = { id: string; order: number };

const binSort = new BinSort<Entry, string>((x, y) => x.order - y.order, { mapper: ({ id }) => id });
const entry = { id: 'a', order: 1 };

binSort.add(entry); // Mapper is called once here.
binSort.values().flat(); // ['a']
binSort.delete(entry); // Requires the original value, mapper is not called.
```

## Performance Notes

- `add()` is `O(log N)` (insertion sort via binary search)
- `delete()` is `O(log N)` (binary search)
- `mapper` is called once per add

## Notes

- `maxQuorum` defaults to 100
- `mapper` is optional, it is called once on `add()`, never on `delete()` or `values()`; it is required when the mapped type `U` is specified, i.e. `new BinSort<T, U>()`
- When a bin has more than `maxQuorum` values, it is split into 2 bins of similar size locally, other bins are not touched
- Values compared equal are kept in the order they were added
- `delete()` uses `Object.is()` and only searches values compared equal to the value, do not mutate the sort key of an added value; delete it, mutate, then add it back
- Arrays returned by `values()` are live views; modifying them throws `TypeError`
- Arrays returned by `values()` work with every function of `Array.prototype` the same as a frozen array, e.g. `flat()`; however, they are not frozen and cannot be frozen

## Benchmark

Run `npm run benchmark -w packages/binsort` from the repository root. Set `BENCHMARK_DURATION_MS` and `BENCHMARK_SIZES` (comma-separated) environment variables to customize.

## Contributions

Like us? [Star](https://github.com/compulim/binsort/stargazers) us.

Want to make it better? [File](https://github.com/compulim/binsort/issues) us an issue.

Don't like something you see? [Submit](https://github.com/compulim/binsort/pulls) a pull request.
