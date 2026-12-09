const _ = verquire('utils/under-dash');
const util = require('util');

describe('under-dash', () => {
  describe('deepMerge', () => {
    afterEach(() => {
      delete Object.prototype.exceljsPolluted;
    });

    ['__proto__', 'constructor', 'prototype'].forEach(key => {
      [
        {name: 'direct objects', wrap: value => value, select: value => value},
        {
          name: 'nested objects',
          wrap: value => ({nested: value}),
          select: value => value.nested,
        },
        {
          name: 'array elements',
          wrap: value => ({array: [value]}),
          select: value => value.array[0],
        },
      ].forEach(({name, wrap, select}) => {
        it(`ignores ${key} in ${name}`, () => {
          const source = wrap(JSON.parse(`{"${key}": {"exceljsPolluted": true}, "safe": true}`));
          const target = {};
          const result = _.deepMerge(target, source);

          expect({}.exceljsPolluted).to.equal(undefined);
          expect(result).to.equal(target);
          expect(Object.getPrototypeOf(target)).to.equal(Object.prototype);
          expect(Object.getPrototypeOf(select(result))).to.equal(Object.prototype);
          expect(result).to.deep.equal(wrap({safe: true}));
        });
      });

      it(`does not read an inherited ${key} on the target`, () => {
        const prototype = Object.create(null);
        Object.defineProperty(prototype, key, {
          get() {
            throw new Error(`Read unsafe key ${key}`);
          },
        });
        const target = Object.create(prototype);

        expect(_.deepMerge(target, JSON.parse(`{"${key}": {}}`))).to.equal(target);
        expect(Object.getPrototypeOf(target)).to.equal(prototype);
        expect(Object.keys(target)).to.deep.equal([]);
      });

      it(`ignores named ${key} properties on source arrays`, () => {
        const source = [{safe: true}];
        Object.defineProperty(source, key, {
          value: {exceljsPolluted: true},
          enumerable: true,
        });
        const target = [];

        expect(_.deepMerge(target, source)).to.equal(target);
        expect(target).to.deep.equal([{safe: true}]);
        expect(Object.getPrototypeOf(target)).to.equal(Array.prototype);
        expect({}.exceljsPolluted).to.equal(undefined);
      });
    });

    [null, []].forEach(value => {
      it(`does not replace the target prototype with ${JSON.stringify(value)}`, () => {
        const target = {};
        const source = JSON.parse(`{"__proto__": ${JSON.stringify(value)}}`);

        expect(_.deepMerge(target, source)).to.equal(target);
        expect(Object.getPrototypeOf(target)).to.equal(Object.prototype);
        expect(Object.keys(target)).to.deep.equal([]);
      });
    });

    it('ignores a constructor.prototype payload', () => {
      const source = JSON.parse('{"constructor": {"prototype": {"exceljsPolluted": true}}}');
      const target = {};

      expect(_.deepMerge(target, source)).to.equal(target);
      expect(target.hasOwnProperty('constructor')).to.equal(false);
      expect({}.exceljsPolluted).to.equal(undefined);
    });

    it('preserves normal recursive merges, arrays and defined scalar values', () => {
      const target = {
        nested: {existing: true, keep: 'value'},
        array: [{existing: 1}, 'retained'],
      };
      const source = {
        nested: {added: 2, keep: undefined},
        array: [{added: 3}],
        zero: 0,
        flag: false,
        empty: null,
      };

      expect(_.deepMerge(target, source, {nested: {last: 'value'}})).to.equal(target);
      expect(target).to.deep.equal({
        nested: {existing: true, keep: 'value', added: 2, last: 'value'},
        array: [{existing: 1, added: 3}, 'retained'],
        zero: 0,
        flag: false,
        empty: null,
      });
      expect(source.nested).to.deep.equal({added: 2, keep: undefined});
      expect(source.array).to.deep.equal([{added: 3}]);
    });
  });

  describe('isEqual', () => {
    const values = [
      0,
      1,
      true,
      false,
      'string',
      'foobar',
      'other string',
      [],
      ['array'],
      ['array', 'foobar'],
      ['array2'],
      ['array2', 'foobar'],
      {},
      {object: 1},
      {object: 2},
      {object: 1, foobar: 'quux'},
      {object: 2, foobar: 'quux'},
      null,
      undefined,
      () => {},
      () => {},
      Symbol('foo'),
      Symbol('foo'),
      Symbol('bar'),
    ];

    function showVal(o) {
      return util.inspect(o, {compact: true});
    }

    it('works on simple values', () => {
      for (let i = 0; i < values.length; i++) {
        for (let j = 0; j < values.length; j++) {
          const a = values[i];
          const b = values[j];

          const assertion = `${showVal(a)} ${i === j ? '==' : '!='} ${showVal(
            b
          )}`;
          expect(_.isEqual(a, b)).to.equal(i === j, `expected ${assertion}`);
        }
      }
    });

    it('works on complex arrays', () => {
      for (let i = 0; i < values.length; i++) {
        for (let j = 0; j < values.length; j++) {
          const a = [values[i]];
          const b = [values[j]];

          const assertion = `${showVal(a)} ${i === j ? '==' : '!='} ${showVal(
            b
          )}`;
          expect(_.isEqual(a, b)).to.equal(i === j, `expected ${assertion}`);
        }
      }
    });

    it('works on complex objects', () => {
      for (let i = 0; i < values.length; i++) {
        for (let j = 0; j < values.length; j++) {
          const a = {key: values[i]};
          const b = {key: values[j]};

          const assertion = `${showVal(a)} ${i === j ? '==' : '!='} ${showVal(
            b
          )}`;
          expect(_.isEqual(a, b)).to.equal(i === j, `expected ${assertion}`);
        }
      }
    });
  });
});
