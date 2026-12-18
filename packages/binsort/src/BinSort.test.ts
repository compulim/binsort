import { scenario } from '@testduet/given-when-then';
import { expect } from 'expect';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { getKey } from './getKey.ts';
import { BinSort, type BinSortInit } from './BinSort.ts';

const facility = { afterEach, beforeEach, describe, it };

type Item = { readonly id: string; readonly order: number };

const compareNumber = (x: number, y: number): number => x - y;
const compareItem = (x: Item, y: Item): number => x.order - y.order;

function flatten<T>(binSort: BinSort<T>): T[] {
  return binSort.values().flat();
}

function catchError(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }

  return undefined;
}

scenario(
  'BinSort with default max quorum',
  bdd => {
    bdd
      .given('an empty BinSort', () => new BinSort<number>(compareNumber))
      .when('it is read', () => {})
      .then('should have no bins', binSort => expect(binSort.values()).toEqual([]))
      .and('should have a key', binSort => expect(typeof getKey(binSort.values())).toBe('object'))
      .and('should return the same array on every call', binSort => expect(binSort.values()).toBe(binSort.values()))
      .and('should return an array', binSort => expect(Array.isArray(binSort.values())).toBe(true))
      .when('values are added out of order', binSort => {
        binSort.add(3);
        binSort.add(1);
        binSort.add(2);
      })
      .then('should be sorted', binSort => expect(flatten(binSort)).toEqual([1, 2, 3]))
      .and('should have a single bin', binSort => expect(binSort.values()).toHaveLength(1));

    bdd
      .given('a BinSort with values', () => {
        const binSort = new BinSort<number>(compareNumber);

        binSort.add(1);
        binSort.add(2);

        return { bins: binSort.values(), key: getKey(binSort.values()), binSort };
      })
      .when('a value is added', ({ binSort }) => binSort.add(3))
      .then('should change the key', ({ key, binSort }) => expect(getKey(binSort.values())).not.toBe(key))
      .and('should change the key of the previously returned array', ({ bins, key }) =>
        expect(getKey(bins)).not.toBe(key)
      )
      .and('should have the same key from getKey() and the key property', ({ bins, binSort }) =>
        expect(getKey(bins)).toBe(getKey(binSort.values()))
      )
      .and('should reflect the change on the previously returned array', ({ bins }) =>
        expect(Array.from(bins[0] ?? [])).toEqual([1, 2, 3])
      );

    bdd
      .given('a plain array', () => [1, 2, 3])
      .when('getKey() is called', array => catchError(() => getKey(array)))
      .then('should throw TypeError', (_, outcome) => expect(outcome).toBeInstanceOf(TypeError));

    bdd
      .given('a BinSort with values', () => {
        const binSort = new BinSort<number>(compareNumber);

        binSort.add(1);
        binSort.add(2);

        return { binKey: getKey(binSort.values()[0] ?? []), key: getKey(binSort.values()), binSort };
      })
      .when('a value not in the BinSort is deleted', ({ binSort }) => binSort.delete(3))
      .then('should return false', (_, outcome) => expect(outcome).toBe(false))
      .and('should not change the key', ({ key, binSort }) => expect(getKey(binSort.values())).toBe(key))
      .and('should not change the key of the bin', ({ binKey, binSort }) =>
        expect(getKey(binSort.values()[0] ?? [])).toBe(binKey)
      )
      .when('a value in the BinSort is deleted', ({ binSort: sortedBin }) => sortedBin.delete(1))
      .then('should return true', (_, outcome) => expect(outcome).toBe(true))
      .and('should change the key', ({ key, binSort: sortedBin }) => expect(getKey(sortedBin.values())).not.toBe(key))
      .and('should change the key of the bin', ({ binKey, binSort: sortedBin }) =>
        expect(getKey(sortedBin.values()[0] ?? [])).not.toBe(binKey)
      )
      .and('should remove the value', ({ binSort: sortedBin }) => expect(flatten(sortedBin)).toEqual([2]))
      .when('the last value is deleted', ({ binSort: sortedBin }) => sortedBin.delete(2))
      .then('should remove the bin', ({ binSort: sortedBin }) => expect(sortedBin.values()).toEqual([]));

    bdd
      .given('an empty BinSort', () => new BinSort<number>(compareNumber))
      .when('deleting a value', sortedBin => sortedBin.delete(1))
      .then('should return false', (_, outcome) => expect(outcome).toBe(false));
  },
  facility
);

scenario(
  'SortedBin with values compared equal',
  bdd => {
    const a: Item = { id: 'a', order: 1 };
    const b: Item = { id: 'b', order: 1 };
    const c: Item = { id: 'c', order: 1 };
    const d: Item = { id: 'd', order: 0 };
    const e: Item = { id: 'e', order: 2 };

    bdd
      .given('a BinSort with max quorum of 2', () => new BinSort<Item>(compareItem, { maxQuorum: 2 }))
      .when('values are added', binSort => {
        binSort.add(e);
        binSort.add(a);
        binSort.add(b);
        binSort.add(d);
        binSort.add(c);
      })
      .then('should keep values compared equal in the order they were added', binSort =>
        expect(flatten(binSort).map(({ id }) => id)).toEqual(['d', 'a', 'b', 'c', 'e'])
      )
      .and('should be chunked into bins', binSort =>
        expect(binSort.values().map(bin => bin.map(({ id }) => id))).toEqual([['d', 'a'], ['b'], ['c', 'e']])
      )
      .when('deleting a value which compare equal but not the same', binSort => binSort.delete({ id: 'x', order: 1 }))
      .then('should return false', (_, outcome) => expect(outcome).toBe(false))
      .and('should not delete anything', binSort => expect(flatten(binSort)).toHaveLength(5))
      .when('deleting a value in the next bin among values compared equal', binSort => binSort.delete(c))
      .then('should return true', (_, outcome) => expect(outcome).toBe(true))
      .and('should delete the value', binSort =>
        expect(flatten(binSort).map(({ id }) => id)).toEqual(['d', 'a', 'b', 'e'])
      )
      .when('deleting the same value again', binSort => binSort.delete(c))
      .then('should return false', (_, outcome) => expect(outcome).toBe(false));
  },
  facility
);

scenario(
  'Read-only arrays',
  bdd => {
    bdd
      .given('a BinSort with values', () => {
        const binSort = new BinSort<number>(compareNumber);

        binSort.add(1);
        binSort.add(2);

        return binSort;
      })
      .when('it is read', () => {})
      .then('modifying bins should throw', binSort => {
        const bins = binSort.values() as unknown as unknown[];

        expect(() => bins.push(1)).toThrow(TypeError);
        expect(() => bins.pop()).toThrow(TypeError);
        expect(() => (bins[0] = 1)).toThrow(TypeError);
        expect(() => (bins.length = 0)).toThrow(TypeError);
        expect(() => delete bins[0]).toThrow(TypeError);
        expect(() => Object.freeze(bins)).toThrow(TypeError);
        expect(() => Object.setPrototypeOf(bins, null)).toThrow(TypeError);
      })
      .and('modifying values of a bin should throw', binSort => {
        const values = binSort.values()[0] as unknown as number[];

        expect(() => values.push(3)).toThrow(TypeError);
        expect(() => values.sort((x, y) => y - x)).toThrow(TypeError);
        expect(() => values.reverse()).toThrow(TypeError);
        expect(() => values.splice(0, 1)).toThrow(TypeError);
        expect(() => (values[0] = 0)).toThrow(TypeError);
        expect(() => Object.defineProperty(values, 0, { value: 0 })).toThrow(TypeError);
      })
      .and('should not be modified', binSort => {
        expect(binSort.values()).toHaveLength(1);
        expect(flatten(binSort)).toEqual([1, 2]);
      })
      .and('should support non-mutating array methods', binSort => {
        const values = binSort.values()[0];

        expect(values?.map(value => value * 10)).toEqual([10, 20]);
        expect(values?.indexOf(2)).toBe(1);
        expect(values?.slice()).toEqual([1, 2]);
        expect([...(values ?? [])]).toEqual([1, 2]);
      });
  },
  facility
);

scenario(
  'compareFn throwing',
  bdd => {
    bdd
      .given('a BinSort which compareFn throws on 999', () => {
        const binSort = new BinSort<number>((x, y) => {
          if (x === 999 || y === 999) {
            throw new Error('Artificial');
          }

          return x - y;
        });

        binSort.add(1);
        binSort.add(2);

        return { key: getKey(binSort.values()), binSort };
      })
      .when('999 is added', ({ binSort }) => catchError(() => binSort.add(999)))
      .then('should throw', (_, outcome) => expect(outcome).toEqual(new Error('Artificial')))
      .and('should not change the key', ({ key, binSort }) => expect(getKey(binSort.values())).toBe(key))
      .and('should not change the values', ({ binSort }) => expect(flatten(binSort)).toEqual([1, 2]));
  },
  facility
);

scenario(
  'Constructor validation',
  bdd => {
    bdd
      .given('nothing', () => ({}))
      .when('constructed with invalid arguments', () => [
        catchError(() => new BinSort(undefined as unknown as () => number)),
        catchError(() => new BinSort(compareNumber, { maxQuorum: 0 })),
        catchError(() => new BinSort(compareNumber, { maxQuorum: 1.5 }))
      ])
      .then('should throw', (_, outcome) => {
        expect(outcome[0]).toBeInstanceOf(TypeError);
        expect(outcome[1]).toBeInstanceOf(RangeError);
        expect(outcome[2]).toBeInstanceOf(RangeError);
      })
      .when('constructed with max quorum of 1', () => catchError(() => new BinSort(compareNumber, { maxQuorum: 1 })))
      .then('should not throw', (_, outcome) => expect(outcome).toBeUndefined());
  },
  facility
);

scenario(
  'Randomized operations',
  bdd => {
    bdd
      .given('a BinSort with max quorum of 8', () => {
        let seed = 1;
        const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

        return {
          binSort: new BinSort<Item>(compareItem, { maxQuorum: 8 }),
          random,
          reference: [] as Item[]
        };
      })
      .when('values are randomly added and deleted', ({ binSort, random, reference }) => {
        const keys = new Set<object>();
        let numKeyUnchanged = 0;
        let numBinChangedWithoutKeyChange = 0;

        for (let index = 0; index < 2_000; index++) {
          const key = getKey(binSort.values());
          const binKeys = binSort.values().map(bin => getKey(bin));

          if (reference.length && random() < 0.4) {
            const [item] = reference.splice(Math.floor(random() * reference.length), 1) as [Item];

            expect(binSort.delete(item)).toBe(true);
          } else {
            const item = { id: `${index}`, order: Math.floor(random() * 50) };

            // Stable: inserts after all values compared equal.
            const position = reference.findIndex(value => compareItem(item, value) < 0);

            reference.splice(position === -1 ? reference.length : position, 0, item);
            binSort.add(item);
          }

          const nextBinKeys = binSort.values().map(bin => getKey(bin));
          const isBinChanged =
            nextBinKeys.length !== binKeys.length || nextBinKeys.some((binKey, index) => binKey !== binKeys[index]);

          getKey(binSort.values()) === key && numKeyUnchanged++;
          isBinChanged && getKey(binSort.values()) === key && numBinChangedWithoutKeyChange++;
          keys.add(getKey(binSort.values()));

          expect(flatten(binSort)).toEqual(reference);

          for (const bin of binSort.values()) {
            expect(bin.length).toBeGreaterThan(0);
            expect(bin.length).toBeLessThanOrEqual(8);
          }
        }

        return { keys, numBinChangedWithoutKeyChange, numKeyUnchanged };
      })
      .then('should change key on every operation', (_, { keys, numKeyUnchanged }) => {
        expect(numKeyUnchanged).toBe(0);
        expect(keys.size).toBe(2_000);
      })
      .and('should change key whenever any bin is changed', (_, { numBinChangedWithoutKeyChange }) =>
        expect(numBinChangedWithoutKeyChange).toBe(0)
      );
  },
  facility
);

scenario(
  'SortedBin with mapper',
  bdd => {
    bdd
      .given('a BinSort with a mapper and max quorum of 2', () => {
        const items: Item[] = [
          { id: 'a', order: 1 },
          { id: 'b', order: 2 },
          { id: 'c', order: 3 },
          { id: 'd', order: 2 }
        ];

        return {
          items,
          sortedBin: new BinSort<Item, string>(compareItem, { mapper: ({ id }) => id, maxQuorum: 2 })
        };
      })
      .when('items are added', ({ items, sortedBin }) => {
        for (const item of items) {
          sortedBin.add(item);
        }
      })
      .then('should split bins with mapped values', ({ sortedBin }) =>
        expect(sortedBin.values()).toEqual([
          ['a', 'b'],
          ['d', 'c']
        ])
      )
      .when('an item is deleted', ({ items, sortedBin }) => sortedBin.delete(items[1] as Item))
      .then('should return true', (_, outcome) => expect(outcome).toBe(true))
      .and('should delete the mapped value', ({ sortedBin }) => expect(sortedBin.values()).toEqual([['a'], ['d', 'c']]))
      .when('a mapped value is deleted', ({ sortedBin }) => (sortedBin as unknown as BinSort<unknown>).delete('a'))
      .then('should return false', (_, outcome) => expect(outcome).toBe(false));

    bdd
      .given('a BinSort with a throwing mapper', () => {
        const binSort = new BinSort<number, number>(compareNumber, {
          mapper: () => {
            throw new Error('Artificial');
          }
        });

        return { binSort, key: getKey(binSort.values()) };
      })
      .when('a value is added', ({ binSort }) => catchError(() => binSort.add(1)))
      .then('should throw', (_, error) => expect(error).toEqual(new Error('Artificial')))
      .and('should not add the value', ({ binSort }) => expect(binSort.values()).toEqual([]))
      .and('should not change the key', ({ binSort, key }) => expect(getKey(binSort.values())).toBe(key));

    bdd
      .given('a mapper which is not a function', () => 1)
      .when('a BinSort is constructed', mapper =>
        catchError(
          () =>
            new BinSort<number, number>(compareNumber, {
              mapper
            } as unknown as BinSortInit & { mapper: (value: number) => number })
        )
      )
      .then('should throw TypeError', (_, error) => expect(error).toBeInstanceOf(TypeError));
  },
  facility
);

scenario(
  'BinSort typings',
  bdd => {
    bdd
      .given('a non-generic init without mapper', (): BinSortInit => ({ maxQuorum: 2 }))
      .when('a BinSort is constructed without mapper', init => new BinSort<number>(compareNumber, init))
      .then('should have values of the same type', (_, binSort) => {
        const values: readonly (readonly number[])[] = binSort.values();

        expect(values).toEqual([]);
      });

    bdd
      .given(
        'a mapper',
        () =>
          (item: Item): string =>
            item.id
      )
      .when(
        'a BinSort is constructed with mapper without type arguments',
        mapper => new BinSort(compareItem, { mapper })
      )
      .then('should infer the mapped type', (_, binSort) => {
        const values: readonly (readonly string[])[] = binSort.values();

        expect(values).toEqual([]);
      });

    bdd
      .given('an init with mapper in a variable', () => ({ maxQuorum: 2, mapper: (item: Item): string => item.id }))
      .when('a BinSort is constructed with the variable', init => {
        const sortedBin = new BinSort(compareItem, init);

        sortedBin.add({ id: 'a', order: 1 });

        return sortedBin;
      })
      .then('should infer the mapped type', (_, binSort) => {
        const values: readonly (readonly string[])[] = binSort.values();

        expect(values).toEqual([['a']]);
      });

    bdd
      .given('nothing', () => {})
      .when('a BinSort is constructed with incorrect typings', () => [
        // @ts-expect-error: mapper is required when the mapped type is specified.
        new BinSort<number, string>(compareNumber),
        // @ts-expect-error: mapper is not allowed when the mapped type is not specified.
        new BinSort<number>(compareNumber, { mapper: (value: number) => value })
      ])
      .then('should construct', (_, binSorts) => expect(binSorts).toHaveLength(2));
  },
  facility
);
