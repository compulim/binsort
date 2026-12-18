import { scenario } from '@testduet/given-when-then';
import assert from 'node:assert';
// eslint-disable-next-line import/no-namespace
import * as NodeTest from 'node:test';
import { getKey } from './getKey.ts';
import { BinSort } from './BinSort.ts';

function toArrays<T>(binSort: BinSort<T>): T[][] {
  return binSort.values().map(bin => Array.from(bin));
}

/** Adds the value and returns the keys before the value is added. */
function addAndSnapshotKeys<T>(binSort: BinSort<T>, value: T): { binKeys: readonly object[]; key: object } {
  const snapshot = { binKeys: binSort.values().map(bin => getKey(bin)), key: getKey(binSort.values()) };

  binSort.add(value);

  return snapshot;
}

function createBinSortOf30(): BinSort<number> {
  const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 12 });

  // Builds 3 bins of 10 values: [0...9], [10...19], [20...29].
  for (const value of [
    // 13 values in a single bin, overflow and split into [0...5, 9] and [10...14, 19].
    ...[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14, 19],
    // Fill up [0...9].
    ...[6, 7, 8],
    // 13 values in the second bin, overflow and split into [10...15, 19] and [20...25].
    ...[15, 20, 21, 22, 23, 24, 25],
    // Fill up [10...19] and [20...29].
    ...[16, 17, 18, 26, 27, 28, 29]
  ]) {
    binSort.add(value);
  }

  return binSort;
}

scenario(
  'Golden stories of BinSort from DESIGN.md',
  bdd => {
    bdd
      .given('a BinSort of 0...29 with max quorum of 12', createBinSortOf30)
      .when('it is read', () => {})
      .then('should have 3 bins of 10 values', binSort =>
        assert.deepEqual(toArrays(binSort), [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
          [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        ])
      )
      .and('flat() should return flattened', binSort => {
        assert.deepEqual(
          binSort.values().flat(),
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        );
      })
      .and('Array.prototype.flat() should return flattened', binSort => {
        assert.deepEqual(
          Array.prototype.flat.call(binSort.values()),
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        );
      });

    bdd
      .given('a BinSort of 0...29 with max quorum of 12', createBinSortOf30)
      .when('14.5 is added', binSort => addAndSnapshotKeys(binSort, 14.5))
      .then('should have 11 values in the second bin', binSort =>
        assert.deepEqual(toArrays(binSort), [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [10, 11, 12, 13, 14, 14.5, 15, 16, 17, 18, 19],
          [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        ])
      )
      .and('should change the key', (binSort, { key }) => assert.notEqual(getKey(binSort.values()), key))
      .and('should change the key of the parent, same as the key', (binSort, { key }) =>
        assert.notEqual(getKey(binSort.values()), key)
      )
      .and('should only change the key of the second bin', (binSort, { binKeys }) =>
        assert.deepEqual(
          binSort.values().map((bin, index) => getKey(bin) === binKeys[index]),
          [true, false, true]
        )
      )
      .when('15.5 is added', binSort => addAndSnapshotKeys(binSort, 15.5))
      .then('should have 12 values in the second bin', binSort =>
        assert.deepEqual(toArrays(binSort), [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [10, 11, 12, 13, 14, 14.5, 15, 15.5, 16, 17, 18, 19],
          [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        ])
      )
      .and('should change the key', (binSort, { key }) => assert.notEqual(getKey(binSort.values()), key))
      .and('should change the key of the parent, same as the key', (binSort, { key }) =>
        assert.notEqual(getKey(binSort.values()), key)
      )
      .and('should only change the key of the second bin', (binSort, { binKeys }) =>
        assert.deepEqual(
          binSort.values().map((bin, index) => getKey(bin) === binKeys[index]),
          [true, false, true]
        )
      )
      .when('10.5 is added', binSort => addAndSnapshotKeys(binSort, 10.5))
      .then('should split the second bin into 2 bins of similar size', binSort =>
        assert.deepEqual(toArrays(binSort), [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [10, 10.5, 11, 12, 13, 14, 14.5],
          [15, 15.5, 16, 17, 18, 19],
          [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
        ])
      )
      .and('should change the key', (binSort, { key }) => assert.notEqual(getKey(binSort.values()), key))
      .and('should only keep the keys of the first and the last bins', (binSort, { binKeys }) =>
        assert.deepEqual(
          binSort.values().map(bin => binKeys.includes(getKey(bin))),
          [true, false, false, true]
        )
      )
      .and('should keep the keys of the first and the last bins at their positions', (binSort, { binKeys }) => {
        assert.equal(getKey(binSort.values()[0] ?? []), binKeys[0]);
        assert.equal(getKey(binSort.values()[3] ?? []), binKeys[2]);
      });

    bdd
      .given('a BinSort of 0...9 with max quorum of 9', () => {
        const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 9 });

        for (let value = 0; value < 10; value++) {
          binSort.add(value);
        }

        return binSort;
      })
      .when('it is read', () => {})
      .then('should have 2 bins of 5 values', binSort =>
        assert.deepEqual(toArrays(binSort), [
          [0, 1, 2, 3, 4],
          [5, 6, 7, 8, 9]
        ])
      )
      .when('5...9 are deleted', binSort => [5, 6, 7, 8, 9].map(value => binSort.delete(value)))
      .then('should return true', (_, outcome) => assert.deepEqual(outcome, [true, true, true, true, true]))
      .and('should remove the empty bin', binSort => assert.deepEqual(toArrays(binSort), [[0, 1, 2, 3, 4]]));
  },
  NodeTest
);

scenario(
  'mapper feature',
  bdd => {
    type Entry = { value: number };
    type Mapped = number;

    // Mapper is optional, it maps the entry into mapped value which will be retrieved via values().
    // Mapper is called once when the value is added to the BinSort.
    // Mapper should not be called during delete() and must not be called during values().

    bdd
      .given('a BinSort with a mapper', () => {
        const mapper = NodeTest.mock.fn((entry: Entry): Mapped => entry.value);
        const binSort = new BinSort<Entry, Mapped>((x, y) => x.value - y.value, {
          mapper: mapper as (entry: Entry) => Mapped
        });

        // Delete requires the original object (Object.is equal).
        const entryToBeRemoved = { value: 3 };

        return { entryToBeRemoved, mapper, binSort };
      })
      .when('prepopulated', precondition => {
        precondition.binSort.add({ value: 5 });
        precondition.binSort.add({ value: 1 });
        precondition.binSort.add({ value: 4 });
        precondition.binSort.add({ value: 2 });
        precondition.binSort.add(precondition.entryToBeRemoved);

        return precondition;
      })
      .then('should have called mapper once for each element', precondition =>
        assert.equal(precondition.mapper.mock.callCount(), 5)
      )
      .and('should return', (_, outcome) => assert.deepEqual(outcome.binSort.values().flat(), [1, 2, 3, 4, 5]))
      .when('an entry is deleted', precondition => {
        precondition.mapper.mock.resetCalls();

        const isDeleted = precondition.binSort.delete(precondition.entryToBeRemoved);

        return { isDeleted, values: precondition.binSort.values() };
      })
      .then('should have deleted the entry', (_, outcome) => assert.equal(outcome.isDeleted, true))
      .and('should return without the deleted entry', (_, outcome) =>
        assert.deepEqual(outcome.values.flat(), [1, 2, 4, 5])
      )
      .and('should not call mapper for deletion and values()', precondition =>
        assert.equal(precondition.mapper.mock.callCount(), 0)
      );
  },
  NodeTest
);

scenario(
  'split bin',
  bdd => {
    bdd
      .given('a BinSort', () => {
        const binSort = new BinSort<number>((x, y) => x - y, { maxQuorum: 2 });

        return { binSort };
      })
      .when('prepopulated', precondition => {
        precondition.binSort.add(1);
        precondition.binSort.add(2);
        precondition.binSort.add(3);
      })
      .then('should have split', precondition => assert.deepEqual(precondition.binSort.values(), [[1, 2], [3]]))
      .when('an element is added', precondition => {
        precondition.binSort.add(4);
      })
      .then('should match', precondition =>
        assert.deepEqual(precondition.binSort.values(), [
          [1, 2],
          [3, 4]
        ])
      );
  },
  NodeTest
);
